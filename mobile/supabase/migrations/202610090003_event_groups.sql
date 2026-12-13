-- Groundwork, not hosted activation. Event publication is the existing public boundary.
create table public.event_groups (
  event_id uuid primary key references public.events(id),
  created_at timestamptz not null default now()
);
create table public.event_group_members (
  event_id uuid not null references public.event_groups(event_id),
  profile_id uuid not null references public.profiles(id),
  status text not null default 'active' check (status in ('active', 'left', 'removed')),
  joined_at timestamptz not null default now(),
  last_read_seq bigint not null default 0 check (last_read_seq >= 0),
  primary key(event_id, profile_id)
);
create index event_group_members_owner on public.event_group_members(profile_id, event_id) where status = 'active';
create table public.event_group_messages (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity unique,
  event_id uuid not null references public.event_groups(event_id),
  sender_id uuid not null references public.profiles(id),
  client_token uuid not null,
  body text not null check (body = btrim(body) and char_length(body) between 1 and 3000),
  created_at timestamptz not null default now(),
  unique(sender_id, client_token)
);
create index event_group_messages_history on public.event_group_messages(event_id, seq desc);
create table public.event_group_reports (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.event_groups(event_id),
  reporter_id uuid not null references public.profiles(id),
  message_id uuid references public.event_group_messages(id),
  client_token uuid not null,
  reason text not null check (reason = btrim(reason) and char_length(reason) between 1 and 500),
  status text not null default 'submitted' check (status in ('submitted', 'reviewed')),
  created_at timestamptz not null default now(),
  unique(reporter_id, client_token)
);

create function public.event_group_access(p_event_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (
    select 1 from public.event_group_members m join public.events e on e.id = m.event_id
    join public.profiles p on p.id = m.profile_id
    where m.event_id = p_event_id and m.profile_id = auth.uid() and m.status = 'active'
      and p.status = 'active' and e.status = 'published');
$$;
revoke all on function public.event_group_access(uuid) from public, anon;
grant execute on function public.event_group_access(uuid) to authenticated;

alter table public.event_groups enable row level security;
alter table public.event_group_members enable row level security;
alter table public.event_group_messages enable row level security;
alter table public.event_group_reports enable row level security;
revoke all on public.event_groups, public.event_group_members, public.event_group_messages, public.event_group_reports from public, anon, authenticated;
grant select on public.event_groups, public.event_group_messages, public.event_group_reports to authenticated;
grant select(event_id, profile_id, status, joined_at) on public.event_group_members to authenticated;
create policy "members read group" on public.event_groups for select to authenticated using (public.event_group_access(event_id));
create policy "members read active members" on public.event_group_members for select to authenticated using (status = 'active' and public.event_group_access(event_id));
create policy "members read history" on public.event_group_messages for select to authenticated using (public.event_group_access(event_id));
create policy "reporter reads own report" on public.event_group_reports for select to authenticated using (reporter_id = auth.uid());

-- The same group-row lock serializes membership, send, read and report writes.
-- Direct-message blocks are deliberately not consulted: shared-group visibility differs.
create function public.event_group_action(p_event_id uuid, p_action text, p_payload jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); organizer uuid; member_status text; target uuid;
  token uuid; body text; message uuid; row_message public.event_group_messages; row_report public.event_group_reports;
begin
  perform 1 from public.profiles where id = actor and status = 'active' for share;
  if not found then raise exception 'Active account required' using errcode = '42501'; end if;
  select created_by into organizer from public.events where id = p_event_id and status = 'published' for share;
  if not found then raise exception 'Published event required' using errcode = '42501'; end if;
  if p_action = 'enable' then
    if organizer <> actor then raise exception 'Organizer required' using errcode = '42501'; end if;
    -- A unique event PK and conflict wait handle concurrent first enable attempts.
    insert into public.event_groups(event_id) values(p_event_id) on conflict do nothing;
  end if;
  perform 1 from public.event_groups where event_id = p_event_id for update;
  if not found then raise exception 'Group not enabled' using errcode = '42501'; end if;
  select status into member_status from public.event_group_members where event_id = p_event_id and profile_id = actor;
  if p_action in ('join', 'enable') then
    if member_status = 'removed' then raise exception 'Removed member cannot rejoin' using errcode = '42501'; end if;
    insert into public.event_group_members(event_id, profile_id) values(p_event_id, actor)
    on conflict(event_id, profile_id) do update set status = 'active';
    return jsonb_build_object('ok', true);
  end if;
  if p_action = 'leave' and member_status = 'left' then return jsonb_build_object('ok', true); end if;
  if member_status is distinct from 'active' then raise exception 'Membership required' using errcode = '42501'; end if;
  if p_action = 'leave' then
    update public.event_group_members set status = 'left' where event_id = p_event_id and profile_id = actor;
  elsif p_action = 'remove' then
    target := (p_payload->>'profile_id')::uuid;
    if organizer <> actor or target is null or target = actor then raise exception 'Organizer removal required' using errcode = '42501'; end if;
    -- Tombstone even a member who just left, so removal cannot race a rejoin.
    update public.event_group_members set status = 'removed' where event_id = p_event_id and profile_id = target;
    if not found then raise exception 'Member not found' using errcode = '22023'; end if;
  elsif p_action = 'send' then
    token := (p_payload->>'token')::uuid; body := btrim(p_payload->>'body');
    if token is null or body is null or char_length(body) not between 1 and 3000 then raise exception 'Invalid message' using errcode = '22023'; end if;
    select * into row_message from public.event_group_messages where sender_id = actor and client_token = token;
    if found then
      if row_message.event_id <> p_event_id or row_message.body <> body then raise exception 'Intent mismatch' using errcode = '22023'; end if;
    else
      if (select count(*) from public.event_group_messages where sender_id = actor and event_id = p_event_id and created_at > now() - interval '1 minute') >= 30 then raise exception 'Rate limit' using errcode = 'P0001'; end if;
      insert into public.event_group_messages(event_id, sender_id, client_token, body) values(p_event_id, actor, token, body) returning * into row_message;
    end if;
    return jsonb_build_object('id', row_message.id, 'seq', row_message.seq::text, 'thread_id', p_event_id,
      'sender_id', actor, 'client_token', token, 'body', body, 'created_at', row_message.created_at);
  elsif p_action = 'read' then
    message := (p_payload->>'message_id')::uuid;
    select * into row_message from public.event_group_messages where id = message and event_id = p_event_id;
    if not found then raise exception 'Message not in group' using errcode = '22023'; end if;
    update public.event_group_members set last_read_seq = greatest(last_read_seq, row_message.seq) where event_id = p_event_id and profile_id = actor;
  elsif p_action = 'report' then
    token := (p_payload->>'token')::uuid; body := btrim(p_payload->>'reason');
    message := (p_payload->>'message_id')::uuid;
    if token is null or body is null or char_length(body) not between 1 and 500 then raise exception 'Invalid report' using errcode = '22023'; end if;
    if message is not null and not exists(select 1 from public.event_group_messages where id = message and event_id = p_event_id and sender_id <> actor) then raise exception 'Invalid reported message' using errcode = '22023'; end if;
    select * into row_report from public.event_group_reports where reporter_id = actor and client_token = token;
    if found then
      if row_report.event_id <> p_event_id or row_report.reason <> body or row_report.message_id is distinct from message then raise exception 'Report intent mismatch' using errcode = '22023'; end if;
    else
      insert into public.event_group_reports(event_id, reporter_id, message_id, client_token, reason)
      values(p_event_id, actor, message, token, body) returning * into row_report;
    end if;
    return jsonb_build_object('id', row_report.id);
  else raise exception 'Invalid action' using errcode = '22023';
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.event_group_action(uuid,text,jsonb) from public, anon;
grant execute on function public.event_group_action(uuid,text,jsonb) to authenticated;

create function public.event_group_snapshot(p_event_id uuid, p_before uuid default null, p_after uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare event_row public.events; member_status text; rows jsonb := '[]'::jsonb; boundary bigint; older boolean := false; newer boolean := false;
begin
  if not exists(select 1 from public.profiles where id = auth.uid() and status = 'active') then raise exception 'Active account required' using errcode = '42501'; end if;
  select * into event_row from public.events where id = p_event_id and status = 'published';
  if not found then raise exception 'Event unavailable' using errcode = '42501'; end if;
  select status into member_status from public.event_group_members where event_id = p_event_id and profile_id = auth.uid();
  if member_status = 'active' then
    if p_before is not null and p_after is not null then raise exception 'Invalid cursor' using errcode = '22023'; end if;
    if p_before is not null or p_after is not null then
      select seq into boundary from public.event_group_messages where event_id = p_event_id and id = coalesce(p_before, p_after);
      if not found then raise exception 'Invalid cursor' using errcode = '22023'; end if;
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'seq', m.seq::text, 'thread_id', m.event_id,
      'sender_id', m.sender_id, 'client_token', m.client_token, 'body', m.body, 'created_at', m.created_at,
      'sender_name', coalesce(p.display_name, 'momo')) order by m.seq), '[]'::jsonb) into rows
    from (select * from public.event_group_messages where event_id = p_event_id
      and (p_before is null or seq < boundary) and (p_after is null or seq > boundary)
      order by case when p_after is not null then seq end asc, seq desc limit 50) m
    left join public.profiles p on p.id = m.sender_id and p.status = 'active';
    if jsonb_array_length(rows) > 0 then
      select exists(select 1 from public.event_group_messages where event_id = p_event_id and seq < (rows->0->>'seq')::bigint) into older;
      select exists(select 1 from public.event_group_messages where event_id = p_event_id and seq > (rows->-1->>'seq')::bigint) into newer;
    end if;
  end if;
  return jsonb_build_object('event_id', p_event_id, 'title', event_row.title, 'organizer_id', event_row.created_by,
    'enabled', exists(select 1 from public.event_groups where event_id = p_event_id), 'membership', member_status,
    'page', jsonb_build_object('messages', rows, 'has_older', older), 'has_newer', newer);
end $$;
revoke all on function public.event_group_snapshot(uuid,uuid,uuid) from public, anon;
grant execute on function public.event_group_snapshot(uuid,uuid,uuid) to authenticated;

create function public.event_group_member_page(p_event_id uuid, p_after uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare rows jsonb;
begin
  if not public.event_group_access(p_event_id) then raise exception 'Membership required' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('profile_id', m.profile_id, 'name', coalesce(p.display_name, 'momo')) order by m.profile_id), '[]'::jsonb) into rows
  from (select profile_id from public.event_group_members where event_id = p_event_id and status = 'active'
    and (p_after is null or profile_id > p_after) order by profile_id limit 50) m
  left join public.profiles p on p.id = m.profile_id and p.status = 'active';
  return jsonb_build_object('members', rows, 'has_more', exists(select 1 from public.event_group_members
    where event_id = p_event_id and status = 'active' and profile_id > (rows->-1->>'profile_id')::uuid));
end $$;
revoke all on function public.event_group_member_page(uuid,uuid) from public, anon;
grant execute on function public.event_group_member_page(uuid,uuid) to authenticated;

create function public.event_group_inbox(p_before uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare rows jsonb;
begin
  if not exists(select 1 from public.profiles where id = auth.uid() and status = 'active') then raise exception 'Active account required' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('event_id', e.id, 'title', e.title, 'preview', coalesce(last.body, '还没有消息'),
    'unread', (select count(*) from public.event_group_messages x where x.event_id = e.id and x.seq > m.last_read_seq and x.sender_id <> auth.uid())) order by e.id desc), '[]'::jsonb) into rows
  from (select * from public.event_group_members where profile_id = auth.uid() and status = 'active'
    and (p_before is null or event_id < p_before) and exists(select 1 from public.events e where e.id = event_id and e.status = 'published')
    order by event_id desc limit 50) m
  join public.events e on e.id = m.event_id
  left join lateral (select body from public.event_group_messages where event_id = e.id order by seq desc limit 1) last on true;
  return jsonb_build_object('entries', rows, 'has_more', exists(select 1 from public.event_group_members m join public.events e on e.id = m.event_id
    where m.profile_id = auth.uid() and m.status = 'active' and e.status = 'published' and m.event_id < (rows->-1->>'event_id')::uuid));
end $$;
revoke all on function public.event_group_inbox(uuid) from public, anon;
grant execute on function public.event_group_inbox(uuid) to authenticated;

-- Realtime is a refresh hint, not an authorization mechanism. Membership is
-- revalidated on focus/foreground/poll; RLS rejects revoked access immediately.
alter publication supabase_realtime add table public.event_group_messages, public.event_group_members;
