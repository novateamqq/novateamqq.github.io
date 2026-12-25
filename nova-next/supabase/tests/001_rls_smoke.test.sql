-- NOVA NEXT RLS and public projection smoke tests.
-- Run after applying database/001_core_schema.sql in a disposable Supabase project:
--   supabase test db
-- This file intentionally rolls back all fixtures.

begin;

do $$
declare
  v_public_member uuid := '00000000-0000-0000-0000-000000000101';
  v_private_member uuid := '00000000-0000-0000-0000-000000000102';
  v_archived_member uuid := '00000000-0000-0000-0000-000000000103';
  v_public_artifact text := 'AR-TEST-PUBLIC';
  v_draft_artifact text := 'AR-TEST-DRAFT';
  v_count integer;
begin
  if has_table_privilege('anon', 'public.nova_public_members', 'SELECT')
     or has_table_privilege('authenticated', 'public.nova_public_members', 'SELECT') then
    raise exception 'member profile projection must remain closed until guest/member identity separation exists';
  end if;
  if has_table_privilege('anon', 'public.nova_public_artifact_assignments', 'SELECT')
     or has_table_privilege('authenticated', 'public.nova_public_artifact_assignments', 'SELECT') then
    raise exception 'artifact assignment projection must not be public or guest-readable';
  end if;
  if has_table_privilege('anon', 'public.nova_members', 'SELECT')
     or has_table_privilege('anon', 'public.nova_member_nicknames', 'SELECT')
     or has_table_privilege('anon', 'public.nova_member_rank_history', 'SELECT')
     or has_table_privilege('anon', 'public.nova_artifact_assignments', 'SELECT')
     or has_table_privilege('anon', 'public.nova_member_awards', 'SELECT') then
    raise exception 'anonymous clients must not directly query member or ownership tables';
  end if;
  if has_column_privilege('anon', 'public.nova_members', 'joined_at', 'SELECT') then
    raise exception 'join date must never be exposed to anonymous clients';
  end if;
  if has_table_privilege('anon', 'public.nova_contributions', 'SELECT') then
    raise exception 'anon must not be able to read individual contributions';
  end if;
  if has_column_privilege('anon', 'public.nova_members', 'private_notes', 'SELECT') then
    raise exception 'anon must not be able to read private member notes';
  end if;
  if has_table_privilege('authenticated', 'public.nova_audit_log', 'INSERT') then
    raise exception 'authenticated clients must not write audit rows directly';
  end if;
  if has_sequence_privilege('anon', 'public.nova_member_code_seq', 'USAGE') then
    raise exception 'anon must not consume member code sequence values';
  end if;
  if has_function_privilege('anon', 'public.nova_has_permission(text)', 'EXECUTE') then
    raise exception 'anon must not call the admin permission helper';
  end if;
  if not has_function_privilege('authenticated', 'public.nova_has_permission(text)', 'EXECUTE') then
    raise exception 'authenticated sessions must be able to evaluate their own permissions';
  end if;
end;
$$;

insert into public.nova_members (member_id, member_code, status, is_public)
values
  ('00000000-0000-0000-0000-000000000101', 'NOVA-TEST-SEC-PUBLIC', 'active', true),
  ('00000000-0000-0000-0000-000000000102', 'NOVA-TEST-SEC-PRIVATE', 'active', false),
  ('00000000-0000-0000-0000-000000000103', 'NOVA-TEST-SEC-ARCHIVED', 'archived', true);

insert into public.nova_member_nicknames (member_id, nickname, is_current)
values
  ('00000000-0000-0000-0000-000000000101', 'NOVA_Test_Public', true),
  ('00000000-0000-0000-0000-000000000102', 'NOVA_Test_Private', true),
  ('00000000-0000-0000-0000-000000000103', 'NOVA_Test_Archived', true);

insert into public.nova_artifacts (artifact_id, name, lifecycle_state, is_public)
values
  ('AR-TEST-PUBLIC', 'Test public artifact', 'published', true),
  ('AR-TEST-DRAFT', 'Test draft artifact', 'draft', false);

insert into public.nova_artifact_assignments (artifact_id, member_id, assignment_path, assignment_status)
values
  ('AR-TEST-PUBLIC', '00000000-0000-0000-0000-000000000101', 'individual', 'active'),
  ('AR-TEST-PUBLIC', '00000000-0000-0000-0000-000000000102', 'shared', 'active'),
  ('AR-TEST-DRAFT', '00000000-0000-0000-0000-000000000101', 'special', 'active');

insert into public.nova_budget_entries (entry_type, category, amount, currency_code, is_public, status)
values
  ('income', 'NOVA test public', 100, 'TST', true, 'confirmed'),
  ('income', 'NOVA test private', 200, 'TST', false, 'confirmed'),
  ('income', 'NOVA test cancelled', 300, 'TST', true, 'cancelled');

insert into public.nova_journal_entries (slug, title, body_markdown, lifecycle_state, is_public, published_at)
values
  ('nova-test-public', 'NOVA test public update', 'Visible to visitors', 'published', true, now()),
  ('nova-test-draft', 'NOVA test draft update', 'Not visible to visitors', 'draft', false, null);

set local role anon;

do $$
declare
  v_count integer;
  v_income numeric;
begin
  -- Member profiles and assignments are unavailable to anonymous visitors.
  -- They remain closed to authenticated non-admins until identity mapping
  -- can distinguish members from guests.

  select count(*) into v_count
  from public.nova_public_artifacts
  where artifact_id like 'AR-TEST-%';
  if v_count <> 1 then
    raise exception 'Public artifact projection should expose exactly one published test artifact; got %', v_count;
  end if;

  -- Artifact assignment/ownership data is internal and must never be
  -- exposed through an anonymous projection. Guest-safe catalogue data
  -- is tested separately through an authenticated guest-facing API.

  select total_income into v_income
  from public.nova_public_budget_summary
  where currency_code = 'TST';
  if v_income <> 100 then
    raise exception 'Public budget summary should include only confirmed public entries; got %', v_income;
  end if;

  select count(*) into v_count
  from public.nova_public_journal
  where slug like 'nova-test-%';
  if v_count <> 1 then
    raise exception 'Public journal should expose only published public entries; got %', v_count;
  end if;

  begin
    perform private_notes from public.nova_members where member_code = 'NOVA-TEST-SEC-PUBLIC';
    raise exception 'anon unexpectedly read private member notes';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform contribution_id from public.nova_contributions;
    raise exception 'anon unexpectedly read individual contributions';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;

reset role;
rollback;
