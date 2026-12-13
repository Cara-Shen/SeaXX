-- D-049: only nickname defaults; preserve signatures, security modes and grants.
-- No existing profiles, identities, credentials or messages are updated.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), 'xx'));
  return new;
end;
$$;

create or replace function public.dm_thread(p_thread_id uuid default null, p_peer_id uuid default null) returns jsonb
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
    'name', case when peer.is_public then peer.display_name else 'xx' end,
    'role', case when peer.is_public then peer.role_title else null end,
    'own_block', own_block, 'can_send', not blocked and peer.status = 'active',
    'page', public._dm_page(t.id));
end $$;

create or replace function public.dm_inbox(p_before bigint default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  with candidates as (
    select latest.seq last_seq, jsonb_build_object('thread_id', t.id, 'peer_id', p.id,
      'last_seq', latest.seq::text,
      'name', case when p.is_public then p.display_name else 'xx' end,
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

create or replace function public.event_group_snapshot(p_event_id uuid, p_before uuid default null, p_after uuid default null) returns jsonb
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
      'sender_name', coalesce(p.display_name, 'xx')) order by m.seq), '[]'::jsonb) into rows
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

create or replace function public.event_group_member_page(p_event_id uuid, p_after uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare rows jsonb;
begin
  if not public.event_group_access(p_event_id) then raise exception 'Membership required' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('profile_id', m.profile_id, 'name', coalesce(p.display_name, 'xx')) order by m.profile_id), '[]'::jsonb) into rows
  from (select profile_id from public.event_group_members where event_id = p_event_id and status = 'active'
    and (p_after is null or profile_id > p_after) order by profile_id limit 50) m
  left join public.profiles p on p.id = m.profile_id and p.status = 'active';
  return jsonb_build_object('members', rows, 'has_more', exists(select 1 from public.event_group_members
    where event_id = p_event_id and status = 'active' and profile_id > (rows->-1->>'profile_id')::uuid));
end $$;
