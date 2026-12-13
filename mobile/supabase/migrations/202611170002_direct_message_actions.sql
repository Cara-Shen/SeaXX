-- Local preparation. Existing conversations, blocks, send receipts and personal
-- clear watermarks remain authoritative. No physical message/file deletion.
create table public.dm_message_hides (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  message_id uuid not null references public.dm_messages(id) on delete cascade,
  primary key(profile_id,message_id)
);
create table public.dm_message_recalls (
  message_id uuid primary key references public.dm_messages(id) on delete cascade,
  recalled_at timestamptz not null default clock_timestamp()
);
create table public.dm_message_contexts (
  message_id uuid primary key references public.dm_messages(id) on delete cascade,
  quote_id uuid references public.dm_messages(id) on delete set null,
  forward_id uuid references public.dm_messages(id) on delete set null
);
alter table public.dm_message_hides enable row level security;
alter table public.dm_message_recalls enable row level security;
alter table public.dm_message_contexts enable row level security;
revoke all on public.dm_message_hides,public.dm_message_recalls,public.dm_message_contexts from public,anon,authenticated;

create function public.dm_actions_version() returns text
language sql stable security invoker set search_path='' as $$ select 'direct-message-actions-v1'::text $$;

create function public.dm_original_visible(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.dm_messages m where m.id=p_id and public.dm_can_read_thread(m.thread_id)
   and m.seq>public.chat_cleared_seq('direct',m.thread_id)
   and not exists(select 1 from public.dm_message_hides h where h.message_id=m.id and h.profile_id=auth.uid())
   and not exists(select 1 from public.dm_message_recalls r where r.message_id=m.id))
$$;
revoke all on function public.dm_original_visible(uuid) from public,anon,authenticated;
grant execute on function public.dm_original_visible(uuid) to authenticated;
alter policy dm_message_members on public.dm_messages using(public.dm_original_visible(id));

-- Only existing checked definer readers can access this projection. Filtering
-- stays before paging/counts, and uses the indexed underlying message columns.
create view public.dm_display_messages as
 select m.id,m.seq,m.thread_id,m.sender_id,m.client_token,
   case when r.message_id is not null then '消息已撤回' else m.body end as body,m.created_at,m as original
 from public.dm_messages m left join public.dm_message_recalls r on r.message_id=m.id
 where not exists(select 1 from public.dm_message_hides h where h.profile_id=auth.uid() and h.message_id=m.id);
revoke all on public.dm_display_messages from public,anon,authenticated;

create or replace function public._dm_message_json(p_message public.dm_messages) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',p_message.id,'seq',p_message.seq::text,'thread_id',p_message.thread_id,
   'sender_id',p_message.sender_id,'client_token',p_message.client_token,
   'body',case when exists(select 1 from public.dm_message_recalls where message_id=p_message.id) then '消息已撤回' else p_message.body end,
   'created_at',p_message.created_at,'recalled',exists(select 1 from public.dm_message_recalls where message_id=p_message.id),
   'quote',(select case when public.dm_original_visible(c.quote_id) and q.thread_id=p_message.thread_id
      then jsonb_build_object('id',q.id,'body',left(q.body,400)) else jsonb_build_object('id',c.quote_id,'unavailable',true) end
      from public.dm_message_contexts c left join public.dm_messages q on q.id=c.quote_id
      where c.message_id=p_message.id and c.quote_id is not null
        and not exists(select 1 from public.dm_message_recalls where message_id=p_message.id)))
$$;
revoke all on function public._dm_message_json(public.dm_messages) from public,anon,authenticated;

do $readers$
declare signature text;definition text;patched text;
begin
 foreach signature in array array['_dm_page(uuid,bigint)','dm_updates(uuid,uuid)','dm_inbox(bigint)','chat_inbox_rows()'] loop
   definition:=pg_get_functiondef(to_regprocedure('public.'||signature));
   if definition is null or position('from public.dm_messages' in definition)=0 or position('dm_display_messages' in definition)>0 then raise exception 'Unexpected direct reader %',signature;end if;
   patched:=replace(definition,'from public.dm_messages','from public.dm_display_messages');
   patched:=replace(patched,'public._dm_message_json(p)','public._dm_message_json(p.original)');
   -- An immutable sequence cursor is usable even after personal deletion.
   patched:=replace(patched,'select seq into anchor from public.dm_display_messages','select seq into anchor from public.dm_messages');
   execute patched;
 end loop;
end $readers$;

create function public.dm_message_states(p_thread_id uuid,p_ids uuid[]) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.dm_can_read_thread(p_thread_id) then raise exception 'Membership required' using errcode='42501';end if;
 if p_ids is null or cardinality(p_ids)>100 then raise exception 'Bounded messages required' using errcode='22023';end if;
 return coalesce((select jsonb_agg(case when exists(select 1 from public.dm_message_hides h where h.message_id=m.id and h.profile_id=auth.uid())
   then jsonb_build_object('id',m.id,'hidden',true) else public._dm_message_json(m) end order by m.seq)
   from public.dm_messages m where m.thread_id=p_thread_id and m.id=any(p_ids) and m.seq>public.chat_cleared_seq('direct',p_thread_id)),'[]'::jsonb);
end $$;

create function public.dm_message_action(p_message_id uuid,p_action text,p_expected_owner uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare m public.dm_messages; peer uuid;
begin
 if p_expected_owner is null or auth.uid() is distinct from p_expected_owner then raise exception 'Account changed' using errcode='42501';end if;
 select * into m from public.dm_messages where id=p_message_id;
 if not found or not public.dm_can_read_thread(m.thread_id) or m.seq<=public.chat_cleared_seq('direct',m.thread_id) then raise exception 'Message unavailable' using errcode='42501';end if;
 select case when person_a=auth.uid() then person_b else person_a end into peer from public.dm_threads where id=m.thread_id;
 perform public._dm_lock_pair(peer);
 perform pg_advisory_xact_lock(hashtextextended('dm-source:'||m.id::text,0));
 if p_action='delete' then
   insert into public.dm_message_hides values(auth.uid(),m.id) on conflict do nothing;
 elsif p_action='recall' then
   if m.sender_id<>auth.uid() then raise exception 'Only sender may recall' using errcode='42501';end if;
   if not exists(select 1 from public.dm_message_recalls where message_id=m.id) then
     if m.created_at<clock_timestamp()-interval '5 minutes' or m.created_at>clock_timestamp() then raise exception 'Recall window expired' using errcode='22023';end if;
     insert into public.dm_message_recalls(message_id) values(m.id) on conflict do nothing;
   end if;
 else raise exception 'Invalid message action' using errcode='22023';end if;
 -- Existing member subscriptions deliver a bounded re-read, with no push or
 -- changes to read markers, recipient identities or message sequence numbers.
 update public.dm_members set last_read_seq=last_read_seq where thread_id=m.thread_id and (p_action='recall' or profile_id=auth.uid());
 return jsonb_build_object('id',m.id,'hidden',exists(select 1 from public.dm_message_hides where profile_id=auth.uid() and message_id=m.id),
   'recalled',exists(select 1 from public.dm_message_recalls where message_id=m.id));
end $$;

create function public.validate_shared_direct_content() returns trigger
language plpgsql security definer set search_path='' as $$
declare parts text[];target uuid;
begin
 if new.body like 'seaxx://post/%' then
   parts:=regexp_match(new.body,'^seaxx://post/([0-9a-f-]{36})$','i');
   if parts is null then raise exception 'Invalid shared post' using errcode='22023';end if;
   target:=parts[1]::uuid;
 elsif new.body like 'seaxx://comment/%' then
   parts:=regexp_match(new.body,'^seaxx://comment/([0-9a-f-]{36})/([0-9a-f-]{36})$','i');
   if parts is null or not public.comment_visible(parts[2]::uuid) or not exists(select 1 from public.comments where id=parts[2]::uuid and post_id=parts[1]::uuid) then raise exception 'Comment unavailable' using errcode='42501';end if;
   target:=parts[1]::uuid;
 end if;
 if target is not null and not exists(select 1 from public.posts p join public.profiles a on a.id=p.author_id where p.id=target and p.status='published' and p.published_at<=now() and a.is_public and a.status='active') then raise exception 'Public post required' using errcode='42501';end if;
 return new;
end $$;
revoke all on function public.validate_shared_direct_content() from public,anon,authenticated;
create trigger validate_shared_direct_content before insert on public.dm_messages for each row execute function public.validate_shared_direct_content();

create function public.dm_send_context(p_peer_id uuid,p_client_token uuid,p_body text,p_quote_id uuid default null,p_forward_id uuid default null,p_expected_owner uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare source public.dm_messages;prior public.dm_messages;context public.dm_message_contexts;result jsonb;
begin
 if p_expected_owner is null or auth.uid() is distinct from p_expected_owner then raise exception 'Account changed' using errcode='42501';end if;
 perform public._dm_lock_pair(p_peer_id);
 select * into prior from public.dm_messages where sender_id=auth.uid() and client_token=p_client_token;
 if found then
   select * into context from public.dm_message_contexts where message_id=prior.id;
   if context.quote_id is distinct from p_quote_id or context.forward_id is distinct from p_forward_id then raise exception 'Context receipt mismatch' using errcode='22023';end if;
   return public.dm_send(p_peer_id,p_client_token,p_body);
 end if;
 if p_quote_id is not null and p_forward_id is not null then raise exception 'Choose quote or forward' using errcode='22023';end if;
 if p_quote_id is not null or p_forward_id is not null then
   select * into source from public.dm_messages where id=coalesce(p_quote_id,p_forward_id);
   if not found then raise exception 'Source message unavailable' using errcode='42501';end if;
   -- Serialize with recall/hide of the source pair as well as the send pair.
   -- Deterministic lock ordering is handled below through try-lock to avoid
   -- cross-conversation forwarding deadlocks; an explicit retry is safe.
   if not pg_try_advisory_xact_lock(hashtextextended('dm-source:'||source.id::text,0)) then raise exception 'Source busy' using errcode='40001';end if;
   if not public.dm_original_visible(source.id) then raise exception 'Source message unavailable' using errcode='42501';end if;
   if p_quote_id is not null and not exists(select 1 from public.dm_threads t where t.id=source.thread_id and least(auth.uid(),p_peer_id)=t.person_a and greatest(auth.uid(),p_peer_id)=t.person_b) then raise exception 'Same-conversation quote required' using errcode='42501';end if;
   if p_forward_id is not null and not (source.body=btrim(p_body) or source.body like 'seaxx://dm-image/%' and p_body like 'seaxx://dm-image/'||auth.uid()::text||'/%') then raise exception 'Forwarded content mismatch' using errcode='22023';end if;
 end if;
 result:=public.dm_send(p_peer_id,p_client_token,p_body);
 if p_quote_id is not null or p_forward_id is not null then insert into public.dm_message_contexts(message_id,quote_id,forward_id) values((result->>'id')::uuid,p_quote_id,p_forward_id);end if;
 select * into prior from public.dm_messages where id=(result->>'id')::uuid;
 return public._dm_message_json(prior);
end $$;

create function public.dm_delivery_receipt(p_peer_id uuid,p_client_token uuid,p_body text) returns boolean
language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then raise exception 'Active account required' using errcode='42501';end if;
 return exists(select 1 from public.dm_messages m join public.dm_threads t on t.id=m.thread_id
   where m.sender_id=auth.uid() and m.client_token=p_client_token and m.body=btrim(p_body)
     and t.person_a=least(auth.uid(),p_peer_id) and t.person_b=greatest(auth.uid(),p_peer_id));
end $$;

revoke all on function public.dm_actions_version(),public.dm_message_states(uuid,uuid[]),public.dm_message_action(uuid,text,uuid),public.dm_send_context(uuid,uuid,text,uuid,uuid,uuid),public.dm_delivery_receipt(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.dm_actions_version(),public.dm_message_states(uuid,uuid[]),public.dm_message_action(uuid,text,uuid),public.dm_send_context(uuid,uuid,text,uuid,uuid,uuid),public.dm_delivery_receipt(uuid,uuid,text) to authenticated;
