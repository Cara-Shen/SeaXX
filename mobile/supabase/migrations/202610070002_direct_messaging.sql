-- Direct text messaging only. No group, follow, push or retention policy is added.
-- Apply as one reviewed transaction. All client writes go through checked RPCs.
create table public.dm_threads (
  id uuid primary key default gen_random_uuid(),
  person_a uuid not null references public.profiles(id),
  person_b uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique(person_a, person_b), check (person_a < person_b)
);
create table public.dm_members (
  thread_id uuid not null references public.dm_threads(id) on delete cascade,
  profile_id uuid not null references public.profiles(id),
  last_read_seq bigint not null default 0 check (last_read_seq >= 0),
  primary key(thread_id, profile_id)
);
create table public.dm_messages (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity unique,
  thread_id uuid not null references public.dm_threads(id) on delete cascade,
  sender_id uuid not null references public.profiles(id),
  client_token uuid not null,
  body text not null check (char_length(btrim(body)) between 1 and 3000),
  created_at timestamptz not null default clock_timestamp(),
  unique(sender_id, client_token),
  foreign key(thread_id, sender_id) references public.dm_members(thread_id, profile_id)
);
create index dm_messages_page_idx on public.dm_messages(thread_id, seq desc);
create index dm_members_owner_idx on public.dm_members(profile_id, thread_id);
create table public.dm_blocks (
  blocker_id uuid not null references public.profiles(id),
  target_id uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  primary key(blocker_id, target_id), check (blocker_id <> target_id)
);
create table public.dm_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id),
  thread_id uuid not null references public.dm_threads(id),
  message_id uuid references public.dm_messages(id),
  client_token uuid not null,
  reason text not null check (char_length(btrim(reason)) between 1 and 500),
  status text not null default 'submitted' check (status in ('submitted','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now(),
  unique(reporter_id, client_token)
);

alter table public.dm_threads enable row level security;
alter table public.dm_members enable row level security;
alter table public.dm_messages enable row level security;
alter table public.dm_blocks enable row level security;
alter table public.dm_reports enable row level security;
revoke all on public.dm_threads, public.dm_members, public.dm_messages, public.dm_blocks, public.dm_reports from public, anon, authenticated;
revoke all on sequence public.dm_messages_seq_seq from public, anon, authenticated;

-- Definer helper avoids recursive member-table policies. No caller-supplied identity.
create function public.dm_can_read_thread(p_thread_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
    and exists(select 1 from public.profiles where id = auth.uid() and status = 'active')
    and exists(select 1 from public.dm_members where thread_id = p_thread_id and profile_id = auth.uid())
$$;
revoke all on function public.dm_can_read_thread(uuid) from public, anon;
grant execute on function public.dm_can_read_thread(uuid) to authenticated;
create policy dm_message_members on public.dm_messages for select to authenticated using (public.dm_can_read_thread(thread_id));
create policy dm_own_read_marker on public.dm_members for select to authenticated using (profile_id = auth.uid() and public.dm_can_read_thread(thread_id));
create policy dm_own_blocks on public.dm_blocks for select to authenticated using (blocker_id = auth.uid());
create policy dm_own_reports on public.dm_reports for select to authenticated using (reporter_id = auth.uid());
grant select on public.dm_messages, public.dm_members, public.dm_blocks, public.dm_reports to authenticated;

-- Serialize first send, send/read, and block/unblock for the same pair. This
-- closes race windows; one pair cannot create duplicate threads concurrently.
create function public._dm_lock_pair(p_peer_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_peer_id is null or auth.uid() = p_peer_id
    or not exists(select 1 from public.profiles where id = auth.uid() and status = 'active') then
    raise exception 'Chat unavailable' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(least(auth.uid(),p_peer_id)::text || greatest(auth.uid(),p_peer_id)::text, 0));
end $$;
revoke all on function public._dm_lock_pair(uuid) from public, anon, authenticated;

create function public._dm_message_json(p_message public.dm_messages) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p_message.id, 'seq', p_message.seq::text,
    'thread_id', p_message.thread_id, 'sender_id', p_message.sender_id,
    'client_token', p_message.client_token, 'body', p_message.body, 'created_at', p_message.created_at)
$$;
revoke all on function public._dm_message_json(public.dm_messages) from public, anon, authenticated;

create function public._dm_page(p_thread_id uuid, p_before bigint default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  with page as (
    select * from public.dm_messages where thread_id = p_thread_id and (p_before is null or seq < p_before)
      order by seq desc limit 50
  ) select jsonb_build_object('messages', coalesce((select jsonb_agg(public._dm_message_json(p) order by p.seq) from page p), '[]'::jsonb),
    'has_older', exists(select 1 from public.dm_messages where thread_id = p_thread_id and seq < (select min(seq) from page)))
$$;
revoke all on function public._dm_page(uuid,bigint) from public, anon, authenticated;

create function public.dm_thread(p_thread_id uuid default null, p_peer_id uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare t public.dm_threads; peer public.profiles; own_block boolean; blocked boolean;
begin
  if auth.uid() is null or not exists(select 1 from public.profiles where id = auth.uid() and status = 'active') then
    raise exception 'Chat unavailable' using errcode = '42501';
  end if;
  if p_thread_id is not null then
    if p_peer_id is not null or not public.dm_can_read_thread(p_thread_id) then raise exception 'Chat unavailable' using errcode = '42501'; end if;
    select * into t from public.dm_threads where id = p_thread_id;
    p_peer_id := case when t.person_a = auth.uid() then t.person_b else t.person_a end;
  else
    if p_peer_id is null or p_peer_id = auth.uid() then raise exception 'Chat unavailable' using errcode = '42501'; end if;
    select * into t from public.dm_threads where person_a = least(auth.uid(),p_peer_id) and person_b = greatest(auth.uid(),p_peer_id);
  end if;
  select * into peer from public.profiles where id = p_peer_id;
  if peer.id is null or (t.id is null and (not peer.is_public or peer.status <> 'active')) then raise exception 'Chat unavailable' using errcode = '42501'; end if;
  own_block := exists(select 1 from public.dm_blocks where blocker_id = auth.uid() and target_id = p_peer_id);
  blocked := own_block or exists(select 1 from public.dm_blocks where blocker_id = p_peer_id and target_id = auth.uid());
  return jsonb_build_object('thread_id', t.id, 'peer_id', peer.id,
    'name', case when peer.is_public then peer.display_name else 'momo' end,
    'role', case when peer.is_public then peer.role_title else null end,
    'own_block', own_block, 'can_send', not blocked and peer.status = 'active',
    'page', public._dm_page(t.id));
end $$;

create function public.dm_inbox(p_before bigint default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  with candidates as (
    select latest.seq last_seq, jsonb_build_object('thread_id', t.id, 'peer_id', p.id,
      'last_seq', latest.seq::text,
      'name', case when p.is_public then p.display_name else 'momo' end,
      'role', case when p.is_public then p.role_title else null end,
      'preview', latest.body, 'created_at', latest.created_at,
      'unread', (select count(*) from public.dm_messages where thread_id = t.id and sender_id <> auth.uid() and seq > own.last_read_seq)) item
    from public.dm_members own join public.dm_threads t on t.id = own.thread_id
    join public.profiles p on p.id = case when t.person_a = auth.uid() then t.person_b else t.person_a end
    cross join lateral (select * from public.dm_messages where thread_id = t.id order by seq desc limit 1) latest
    where own.profile_id = auth.uid() and public.dm_can_read_thread(t.id) and (p_before is null or latest.seq < p_before)
    order by latest.seq desc limit 51
  ), page as (select * from candidates order by last_seq desc limit 50)
  select jsonb_build_object('entries',coalesce((select jsonb_agg(item order by last_seq desc) from page),'[]'::jsonb),
    'has_older',(select count(*) > 50 from candidates))
$$;

create function public.dm_history(p_thread_id uuid, p_before_message uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare anchor bigint;
begin
  if not public.dm_can_read_thread(p_thread_id) then raise exception 'Chat unavailable' using errcode = '42501'; end if;
  select seq into anchor from public.dm_messages where thread_id = p_thread_id and id = p_before_message;
  if anchor is null then raise exception 'Invalid cursor' using errcode = '22023'; end if;
  return public._dm_page(p_thread_id, anchor);
end $$;

create function public.dm_send(p_peer_id uuid, p_client_token uuid, p_body text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t public.dm_threads; m public.dm_messages; clean text := btrim(p_body);
begin
  perform public._dm_lock_pair(p_peer_id);
  if p_client_token is null or clean is null or char_length(clean) not between 1 and 3000 then raise exception 'Invalid message' using errcode = '22023'; end if;
  select * into t from public.dm_threads where person_a = least(auth.uid(),p_peer_id) and person_b = greatest(auth.uid(),p_peer_id);
  -- A deliberate retry confirms an already committed message, even after a block.
  select * into m from public.dm_messages where sender_id = auth.uid() and client_token = p_client_token;
  if m.id is not null then
    if t.id is distinct from m.thread_id or m.body <> clean then raise exception 'Message token mismatch' using errcode = '22023'; end if;
    return public._dm_message_json(m);
  end if;
  if not exists(select 1 from public.profiles where id = p_peer_id and status = 'active' and (is_public or t.id is not null))
    or exists(select 1 from public.dm_blocks where (blocker_id = auth.uid() and target_id = p_peer_id) or (blocker_id = p_peer_id and target_id = auth.uid())) then
    raise exception 'Chat unavailable' using errcode = '42501';
  end if;
  if t.id is null then
    insert into public.dm_threads(person_a,person_b) values(least(auth.uid(),p_peer_id),greatest(auth.uid(),p_peer_id)) returning * into t;
    insert into public.dm_members(thread_id,profile_id) values(t.id,t.person_a),(t.id,t.person_b);
  end if;
  -- Small dev safeguard, not a substitute for public-release abuse protection.
  if (select count(*) from public.dm_messages where sender_id = auth.uid() and created_at > clock_timestamp() - interval '1 minute') >= 20 then
    raise exception 'Too many messages' using errcode = 'P0001';
  end if;
  insert into public.dm_messages(thread_id,sender_id,client_token,body) values(t.id,auth.uid(),p_client_token,clean) returning * into m;
  return public._dm_message_json(m);
end $$;

create function public.dm_updates(p_thread_id uuid, p_after_message uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare anchor bigint; result jsonb;
begin
  if not public.dm_can_read_thread(p_thread_id) then raise exception 'Chat unavailable' using errcode = '42501'; end if;
  select seq into anchor from public.dm_messages where thread_id = p_thread_id and id = p_after_message;
  if anchor is null then raise exception 'Invalid cursor' using errcode = '22023'; end if;
  with page as (select * from public.dm_messages where thread_id = p_thread_id and seq > anchor order by seq limit 50)
  select jsonb_build_object('messages', coalesce((select jsonb_agg(public._dm_message_json(p) order by p.seq) from page p), '[]'::jsonb),
    'has_newer', exists(select 1 from public.dm_messages where thread_id = p_thread_id and seq > (select coalesce(max(seq),anchor) from page))) into result;
  return result;
end $$;

create function public.dm_mark_read(p_thread_id uuid, p_seen_message uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare peer uuid; seen bigint;
begin
  if not public.dm_can_read_thread(p_thread_id) then raise exception 'Chat unavailable' using errcode = '42501'; end if;
  select case when person_a = auth.uid() then person_b else person_a end into peer from public.dm_threads where id = p_thread_id;
  perform public._dm_lock_pair(peer);
  select seq into seen from public.dm_messages where thread_id = p_thread_id and id = p_seen_message;
  if seen is null then raise exception 'Invalid cursor' using errcode = '22023'; end if;
  update public.dm_members set last_read_seq = greatest(last_read_seq, seen) where thread_id = p_thread_id and profile_id = auth.uid();
end $$;

create function public.dm_set_block(p_peer_id uuid, p_blocked boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public._dm_lock_pair(p_peer_id);
  if p_blocked is null or not exists(select 1 from public.profiles where id = p_peer_id) then raise exception 'Chat unavailable' using errcode = '42501'; end if;
  if p_blocked then insert into public.dm_blocks(blocker_id,target_id) values(auth.uid(),p_peer_id) on conflict do nothing;
  else delete from public.dm_blocks where blocker_id = auth.uid() and target_id = p_peer_id; end if;
end $$;

create function public.dm_report(p_thread_id uuid, p_message_id uuid, p_client_token uuid, p_reason text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare report public.dm_reports; clean text := btrim(p_reason);
begin
  if not public.dm_can_read_thread(p_thread_id) then raise exception 'Chat unavailable' using errcode = '42501'; end if;
  if clean is null or char_length(clean) not between 1 and 500 or p_client_token is null then raise exception 'Invalid report' using errcode = '22023'; end if;
  if p_message_id is not null and not exists(select 1 from public.dm_messages where id = p_message_id and thread_id = p_thread_id and sender_id <> auth.uid()) then
    raise exception 'Invalid report target' using errcode = '22023';
  end if;
  insert into public.dm_reports(reporter_id,thread_id,message_id,client_token,reason) values(auth.uid(),p_thread_id,p_message_id,p_client_token,clean)
    on conflict(reporter_id,client_token) do nothing;
  select * into report from public.dm_reports where reporter_id = auth.uid() and client_token = p_client_token;
  if report.thread_id <> p_thread_id or report.message_id is distinct from p_message_id or report.reason <> clean then raise exception 'Report token mismatch' using errcode = '22023'; end if;
  return report.id;
end $$;

revoke all on function public.dm_thread(uuid,uuid), public.dm_inbox(bigint), public.dm_history(uuid,uuid), public.dm_updates(uuid,uuid), public.dm_send(uuid,uuid,text), public.dm_mark_read(uuid,uuid), public.dm_set_block(uuid,boolean), public.dm_report(uuid,uuid,uuid,text) from public, anon;
grant execute on function public.dm_thread(uuid,uuid), public.dm_inbox(bigint), public.dm_history(uuid,uuid), public.dm_updates(uuid,uuid), public.dm_send(uuid,uuid,text), public.dm_mark_read(uuid,uuid), public.dm_set_block(uuid,boolean), public.dm_report(uuid,uuid,uuid,text) to authenticated;

-- RLS still governs delivery. No anonymous channel or private-message search index.
do $$ begin
  if exists(select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.dm_messages, public.dm_members, public.dm_blocks;
  end if;
end $$;
