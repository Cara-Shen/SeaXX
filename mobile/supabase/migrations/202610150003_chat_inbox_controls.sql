-- Personal presentation/clear watermarks, NOT message recall or physical erasure.
-- No existing message, media, membership or read-marker is rewritten.
create table public.chat_preferences (
  profile_id uuid not null references public.profiles(id),
  kind text not null check (kind in ('direct','group')),
  conversation_id uuid not null,
  pinned boolean not null default false,
  cleared_seq bigint not null default 0 check (cleared_seq >= 0),
  hidden boolean not null default false,
  primary key(profile_id,kind,conversation_id)
);
alter table public.chat_preferences enable row level security;
revoke all on public.chat_preferences from public,anon,authenticated;
grant select on public.chat_preferences to authenticated;
create policy own_chat_preferences on public.chat_preferences for select to authenticated
  using(profile_id=auth.uid() and exists(select 1 from public.profiles where id=auth.uid() and status='active'));

create function public.chat_cleared_seq(p_kind text,p_id uuid) returns bigint
language sql stable security definer set search_path='' as $$
 select coalesce((select cleared_seq from public.chat_preferences
   where profile_id=auth.uid() and kind=p_kind and conversation_id=p_id),0)
$$;
revoke all on function public.chat_cleared_seq(text,uuid) from public,anon;
grant execute on function public.chat_cleared_seq(text,uuid) to authenticated;

create function public.chat_preference(p_kind text,p_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare state public.chat_preferences;
begin
 if p_kind is null or p_kind not in ('direct','group') or p_id is null then raise exception 'Invalid conversation' using errcode='22023'; end if;
 if (p_kind='direct' and not public.dm_can_read_thread(p_id)) or (p_kind='group' and not public.event_group_access(p_id)) then raise exception 'Membership required' using errcode='42501'; end if;
 select * into state from public.chat_preferences where profile_id=auth.uid() and kind=p_kind and conversation_id=p_id;
 return jsonb_build_object('kind',p_kind,'id',p_id,'pinned',coalesce(state.pinned,false),'cleared_seq',coalesce(state.cleared_seq,0)::text,'hidden',coalesce(state.hidden,false));
end $$;

create function public.chat_manage(p_kind text,p_id uuid,p_action text,p_through_seq bigint default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare peer uuid; latest bigint;
begin
 -- Same serialization as sending. Clear only the explicitly selected watermark;
 -- exact retries cannot consume a new message arriving during a lost response.
 perform public.chat_preference(p_kind,p_id);
 if p_action is null or p_action not in ('pin','unpin','clear') or (p_action<>'clear' and p_through_seq is not null) then raise exception 'Invalid action' using errcode='22023'; end if;
 if p_kind='direct' then
   select case when person_a=auth.uid() then person_b else person_a end into peer from public.dm_threads where id=p_id;
   perform public._dm_lock_pair(peer);
   select coalesce(max(seq),0) into latest from public.dm_messages where thread_id=p_id;
 else
   perform 1 from public.profiles where id=auth.uid() and status='active' for share;
   perform 1 from public.events where id=p_id and status='published' for share;
   perform 1 from public.event_groups where event_id=p_id for update;
   select coalesce(max(seq),0) into latest from public.event_group_messages where event_id=p_id;
 end if;
 perform public.chat_preference(p_kind,p_id);
 if p_action='clear' and (p_through_seq is null or p_through_seq<0 or p_through_seq>latest
   or (p_through_seq>0 and not(case when p_kind='direct' then exists(select 1 from public.dm_messages where thread_id=p_id and seq=p_through_seq)
     else exists(select 1 from public.event_group_messages where event_id=p_id and seq=p_through_seq) end))) then raise exception 'Invalid clear boundary' using errcode='22023'; end if;
 insert into public.chat_preferences(profile_id,kind,conversation_id,pinned,cleared_seq,hidden)
 values(auth.uid(),p_kind,p_id,p_action='pin',case when p_action='clear' then p_through_seq else 0 end,p_action='clear')
 on conflict(profile_id,kind,conversation_id) do update set
   pinned=case when p_action='clear' then false else p_action='pin' end,
   cleared_seq=greatest(public.chat_preferences.cleared_seq,excluded.cleared_seq),
   hidden=case when p_action='clear' then true else public.chat_preferences.hidden end;
 return public.chat_preference(p_kind,p_id);
end $$;

-- Owner-derived unified rows permit correct pinning across both types/pages.
create function public.chat_inbox_rows() returns table(kind text,id uuid,peer_id uuid,name text,preview text,created_at timestamptz,last_seq bigint,unread bigint,pinned boolean)
language sql stable security definer set search_path='' as $$
 select 'direct',t.id,p.id,case when p.is_public then p.display_name else 'xx' end,
   latest.body,latest.created_at,latest.seq,
   (select count(*) from public.dm_messages x where x.thread_id=t.id and x.sender_id<>auth.uid() and x.seq>greatest(own.last_read_seq,coalesce(pref.cleared_seq,0))),coalesce(pref.pinned,false)
 from public.dm_members own join public.dm_threads t on t.id=own.thread_id
 join public.profiles p on p.id=case when t.person_a=auth.uid() then t.person_b else t.person_a end
 left join public.chat_preferences pref on pref.profile_id=auth.uid() and pref.kind='direct' and pref.conversation_id=t.id
 cross join lateral(select * from public.dm_messages where thread_id=t.id and seq>coalesce(pref.cleared_seq,0) order by seq desc limit 1) latest
 where own.profile_id=auth.uid() and public.dm_can_read_thread(t.id)
 union all
 select 'group',e.id,null::uuid,e.title,coalesce(latest.body,'还没有消息'),coalesce(latest.created_at,g.created_at),coalesce(latest.seq,0),
   (select count(*) from public.event_group_messages x where x.event_id=e.id and x.sender_id<>auth.uid() and x.seq>greatest(own.last_read_seq,coalesce(pref.cleared_seq,0))),coalesce(pref.pinned,false)
 from public.event_group_members own join public.events e on e.id=own.event_id join public.event_groups g on g.event_id=e.id
 left join public.chat_preferences pref on pref.profile_id=auth.uid() and pref.kind='group' and pref.conversation_id=e.id
 left join lateral(select * from public.event_group_messages where event_id=e.id and seq>coalesce(pref.cleared_seq,0) order by seq desc limit 1) latest on true
 where own.profile_id=auth.uid() and public.event_group_access(e.id) and (not coalesce(pref.hidden,false) or latest.seq is not null)
$$;
revoke all on function public.chat_inbox_rows() from public,anon,authenticated;

create function public.chat_inbox(p_view text default 'all',p_cursor jsonb default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare rows jsonb; after_pin boolean; after_time timestamptz; after_id uuid; after_kind text;
begin
 if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then raise exception 'Active account required' using errcode='42501'; end if;
 if p_view is null or p_view not in ('all','direct','groups') then raise exception 'Invalid view' using errcode='22023'; end if;
 if p_cursor is not null then
   if jsonb_typeof(p_cursor)<>'object' or jsonb_typeof(p_cursor->'pinned') is distinct from 'boolean' or p_cursor->>'created_at' is null or p_cursor->>'id' is null or p_cursor->>'kind' is null or p_cursor->>'kind' not in ('direct','group') then raise exception 'Invalid cursor' using errcode='22023'; end if;
   after_pin:=(p_cursor->>'pinned')::boolean; after_time:=(p_cursor->>'created_at')::timestamptz; after_id:=(p_cursor->>'id')::uuid; after_kind:=p_cursor->>'kind';
 end if;
 select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('last_seq',r.last_seq::text) order by r.pinned desc,r.created_at desc,r.id desc,r.kind desc),'[]'::jsonb) into rows
 from(select * from public.chat_inbox_rows() x where (p_view='all' or (p_view='direct' and x.kind='direct') or (p_view='groups' and x.kind='group'))
 and (p_cursor is null or (x.pinned,x.created_at,x.id,x.kind)<(after_pin,after_time,after_id,after_kind))
 order by x.pinned desc,x.created_at desc,x.id desc,x.kind desc limit 31) r;
 return jsonb_build_object('entries',case when jsonb_array_length(rows)>30 then rows-'30'::int else rows end,
 'has_more',jsonb_array_length(rows)>30,'cursor',case when jsonb_array_length(rows)>30 then (rows->29)-'last_seq'-'unread'-'name'-'peer_id'-'preview' else null end);
end $$;

revoke all on function public.chat_preference(text,uuid),public.chat_manage(text,uuid,text,bigint),public.chat_inbox(text,jsonb) from public,anon;
grant execute on function public.chat_preference(text,uuid),public.chat_manage(text,uuid,text,bigint),public.chat_inbox(text,jsonb) to authenticated;

create or replace function public._dm_page(p_thread_id uuid,p_before bigint default null) returns jsonb
language sql stable security definer set search_path='' as $$
 with page as(select * from public.dm_messages where thread_id=p_thread_id and seq>public.chat_cleared_seq('direct',p_thread_id) and (p_before is null or seq<p_before) order by seq desc limit 50)
 select jsonb_build_object('messages',coalesce((select jsonb_agg(public._dm_message_json(p) order by p.seq) from page p),'[]'::jsonb),
 'has_older',exists(select 1 from public.dm_messages where thread_id=p_thread_id and seq>public.chat_cleared_seq('direct',p_thread_id) and seq<(select min(seq) from page)))
$$;

-- Exact, checked source substitutions preserve the activated nickname and other
-- existing semantics. Abort if a previous migration changed a required preimage.
do $patch$
declare definition text; patched text; name text; before_text text; after_text text;
begin
 for name,before_text,after_text in values
 ('dm_thread(uuid,uuid)', '''page'', public._dm_page(t.id)', '''cleared_seq'', public.chat_cleared_seq(''direct'',t.id)::text, ''page'', public._dm_page(t.id)'),
 ('dm_updates(uuid,uuid)', 'seq > anchor order by seq limit 50', 'seq > greatest(anchor,public.chat_cleared_seq(''direct'',p_thread_id)) order by seq limit 50'),
 ('dm_updates(uuid,uuid)', 'seq > (select coalesce(max(seq),anchor) from page)', 'seq > greatest(public.chat_cleared_seq(''direct'',p_thread_id),(select coalesce(max(seq),anchor) from page))'),
 ('dm_inbox(bigint)', 'where thread_id = t.id order by seq desc limit 1', 'where thread_id = t.id and seq > public.chat_cleared_seq(''direct'',t.id) order by seq desc limit 1'),
 ('dm_inbox(bigint)', 'seq > own.last_read_seq', 'seq > greatest(own.last_read_seq,public.chat_cleared_seq(''direct'',t.id))'),
 ('event_group_snapshot(uuid,uuid,uuid)', 'and (p_before is null or seq < boundary)', 'and seq > public.chat_cleared_seq(''group'',p_event_id) and (p_before is null or seq < boundary)'),
 ('event_group_snapshot(uuid,uuid,uuid)', 'and seq < (rows->0->>''seq'')::bigint', 'and seq > public.chat_cleared_seq(''group'',p_event_id) and seq < (rows->0->>''seq'')::bigint'),
 ('event_group_snapshot(uuid,uuid,uuid)', '''page'', jsonb_build_object', '''cleared_seq'', public.chat_cleared_seq(''group'',p_event_id)::text, ''page'', jsonb_build_object'),
 ('event_group_inbox(uuid)', 'x.seq > m.last_read_seq', 'x.seq > greatest(m.last_read_seq,public.chat_cleared_seq(''group'',e.id))'),
 ('event_group_inbox(uuid)', 'where event_id = e.id order by seq desc limit 1', 'where event_id = e.id and seq > public.chat_cleared_seq(''group'',e.id) order by seq desc limit 1')
 loop
   definition:=pg_get_functiondef(('public.'||name)::regprocedure);
   if (length(definition)-length(replace(definition,before_text,'')))/length(before_text)<>1 then raise exception 'Unexpected preimage for %',name; end if;
   patched:=replace(definition,before_text,after_text); execute patched;
 end loop;
end $patch$;

-- Raw client history must respect the same personal clear boundary.
alter policy dm_message_members on public.dm_messages using(public.dm_can_read_thread(thread_id) and seq>public.chat_cleared_seq('direct',thread_id));
alter policy "members read history" on public.event_group_messages using(public.event_group_access(event_id) and seq>public.chat_cleared_seq('group',event_id));
-- Legacy group list remains readable but must not resurrect a cleared row.
-- Its older-cursor has_more can require one final empty page after filtering.
do $patch$
declare definition text;
begin
 definition:=pg_get_functiondef('public.event_group_inbox(uuid)'::regprocedure);
 definition:=replace(definition,'select * from public.event_group_members where profile_id','select * from public.event_group_members own_m where profile_id');
 if position('and (p_before is null or event_id < p_before)' in definition)=0 then raise exception 'Unexpected group inbox'; end if;
 execute replace(definition,'and (p_before is null or event_id < p_before)',
 'and (not exists(select 1 from public.chat_preferences pref where pref.profile_id=auth.uid() and pref.kind=''group'' and pref.conversation_id=own_m.event_id and pref.hidden) or exists(select 1 from public.event_group_messages x where x.event_id=own_m.event_id and x.seq>public.chat_cleared_seq(''group'',own_m.event_id))) and (p_before is null or event_id < p_before)');
end $patch$;

alter publication supabase_realtime add table public.chat_preferences;
