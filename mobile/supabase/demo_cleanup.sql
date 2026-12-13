-- Remove only the deterministic SeaXX demo dataset.
-- DESTRUCTIVE LEGACY DEV SCRIPT: deleting posts cascades to comments/saves;
-- deleting Auth users cascades to profiles and may affect later relationships.
-- Exact demo parent IDs do NOT protect real interactions attached to those parents.
-- Do not use after real participation or as public-launch cleanup. First inventory
-- dependencies, back up, and obtain a separately scoped retirement plan/approval.
-- This script does not cover content/cold-start-20261012.json and was not executed
-- during preparation of that new local-only content pack.
begin;

delete from public.comments where id in (
  'd5000000-0000-4000-8000-000000000001',
  'd5000000-0000-4000-8000-000000000002',
  'd5000000-0000-4000-8000-000000000003',
  'd5000000-0000-4000-8000-000000000004'
);

delete from public.posts where id between
  'd4000000-0000-4000-8000-000000000001'::uuid and
  'd4000000-0000-4000-8000-000000000014'::uuid;

delete from public.events where id = 'd3000000-0000-4000-8000-000000000001';
delete from public.tools where id in (
  'd2000000-0000-4000-8000-000000000001',
  'd2000000-0000-4000-8000-000000000002'
);
delete from public.organizations where id between
  'd1000000-0000-4000-8000-000000000001'::uuid and
  'd1000000-0000-4000-8000-000000000004'::uuid;

delete from auth.users where id between
  'd0000000-0000-4000-8000-000000000001'::uuid and
  'd0000000-0000-4000-8000-000000000005'::uuid;

commit;
