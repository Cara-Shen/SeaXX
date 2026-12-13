-- Prepared locally only. Apply to SeaXX Dev only after separate approval.
-- Reuse the original reports table; no public report list or automatic penalty.
create function public.post_reports_enabled() returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists(select 1 from public.profiles where id = auth.uid() and status = 'active') then
    raise exception 'Active account required' using errcode = '42501';
  end if;
  return true;
end $$;

create function public.submit_post_report(p_post_id uuid, p_report_id uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); clean text := btrim(p_reason); receipt public.reports;
begin
  if actor is null or not exists(select 1 from public.profiles where id = actor and status = 'active') then
    raise exception 'Active account required' using errcode = '42501';
  end if;
  if p_post_id is null or p_report_id is null or clean is null or char_length(clean) not between 1 and 500 then
    raise exception 'Invalid report' using errcode = '22023';
  end if;
  -- Exact retries may recover an existing private receipt even if the post was
  -- subsequently unpublished. They never create a new row or change its reason.
  select * into receipt from public.reports where id = p_report_id;
  if found then
    if receipt.reporter_id <> actor or receipt.post_id is distinct from p_post_id
      or receipt.reason_code <> 'community_post' or receipt.details is distinct from clean then
      raise exception 'Report intent mismatch' using errcode = '22023';
    end if;
  else
    if not exists(select 1 from public.posts p join public.profiles a on a.id = p.author_id
      where p.id = p_post_id and p.status = 'published' and a.status = 'active' and a.is_public) then
      raise exception 'Public post required' using errcode = '42501';
    end if;
    insert into public.reports(id, reporter_id, post_id, reason_code, details)
      values(p_report_id, actor, p_post_id, 'community_post', clean)
      on conflict(id) do nothing;
    select * into receipt from public.reports where id = p_report_id;
    if receipt.reporter_id <> actor or receipt.post_id is distinct from p_post_id
      or receipt.reason_code <> 'community_post' or receipt.details is distinct from clean then
      raise exception 'Report intent mismatch' using errcode = '22023';
    end if;
  end if;
  return jsonb_build_object('id', receipt.id, 'reporter_id', receipt.reporter_id, 'post_id', receipt.post_id,
    'reason_code', receipt.reason_code, 'details', receipt.details, 'status', receipt.status, 'created_at', receipt.created_at);
end $$;

create function public.read_post_report(p_report_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare receipt public.reports;
begin
  if not exists(select 1 from public.profiles where id = auth.uid() and status = 'active') then
    raise exception 'Active account required' using errcode = '42501';
  end if;
  select * into receipt from public.reports where id = p_report_id and reporter_id = auth.uid() and reason_code = 'community_post';
  if not found then return null; end if;
  return jsonb_build_object('id', receipt.id, 'reporter_id', receipt.reporter_id, 'post_id', receipt.post_id,
    'reason_code', receipt.reason_code, 'details', receipt.details, 'status', receipt.status, 'created_at', receipt.created_at);
end $$;

-- Older clients cannot bypass fixed target/status/reason/retry validation.
-- Existing reporter-only SELECT/RLS and privileged manual review are retained.
revoke insert, update, delete on public.reports from public, anon, authenticated;
revoke all on function public.post_reports_enabled(), public.submit_post_report(uuid,uuid,text), public.read_post_report(uuid) from public, anon;
grant execute on function public.post_reports_enabled(), public.submit_post_report(uuid,uuid,text), public.read_post_report(uuid) to authenticated;
