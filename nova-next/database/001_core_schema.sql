-- NOVA NEXT / PostgreSQL core schema
-- Draft migration. It has NOT been applied to any Supabase project.
-- Apply only after review in a disposable development project.
-- Baseline: 398ca8424911eca040a7ae19abe3c2fcdc2647d4

begin;

create sequence if not exists public.nova_member_code_seq;

create or replace function public.nova_set_member_code()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.member_code is null or btrim(new.member_code) = '' then
    new.member_code := 'NOVA-M-' || lpad(nextval('public.nova_member_code_seq')::text, 6, '0');
  end if;
  return new;
end;
$$;

create table if not exists public.nova_members (
  member_id uuid primary key default gen_random_uuid(),
  member_code text unique,
  status text not null default 'active'
    check (status in ('active', 'temporarily_inactive', 'archived')),
  joined_at date,
  public_bio text,
  private_notes text,
  is_public boolean not null default true,
  source_system text,
  source_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists nova_members_set_code on public.nova_members;
create trigger nova_members_set_code
before insert on public.nova_members
for each row execute function public.nova_set_member_code();

create table if not exists public.nova_member_nicknames (
  nickname_id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.nova_members(member_id) on delete restrict,
  nickname text not null,
  valid_from timestamptz not null default now(),
  valid_until timestamptz,
  is_current boolean not null default true,
  source_label text,
  created_at timestamptz not null default now(),
  check (valid_until is null or valid_until >= valid_from)
);

create unique index if not exists nova_one_current_nickname_per_member
  on public.nova_member_nicknames(member_id) where is_current;
create unique index if not exists nova_current_nickname_unique_ci
  on public.nova_member_nicknames(lower(nickname)) where is_current;

create table if not exists public.nova_ranks (
  rank_code text primary key,
  rank_name text not null,
  sort_order integer not null unique,
  description text,
  is_active boolean not null default true
);

insert into public.nova_ranks (rank_code, rank_name, sort_order, description, is_active)
values
  ('01-iskra', 'Іскра', 1, 'Перший подих у темряві', true),
  ('02-zirochka', 'Зірочка', 2, 'Перший промінь для іншого', true),
  ('03-kometa', 'Комета', 3, 'Політ крізь шторм', true),
  ('04-zirka', 'Зірка', 4, 'Коли кожен голос має значення', true),
  ('05-meteor', 'Метеор', 5, 'Вогонь, що запалює інших', true),
  ('06-suzirya', 'Сузір''я', 6, 'Нитки, що єднають серця', true),
  ('07-suputnyk', 'Супутник', 7, 'Орбіта довіри', true),
  ('08-planeta', 'Планета', 8, 'Вісь, на якій усе тримається', true),
  ('09-sonce', 'Сонце', 9, 'Тепло, яке не потребує нагород', true),
  ('10-kosmos', 'Космос', 10, 'Нескінченний фрактал буття', true)
on conflict (rank_code) do nothing;

create table if not exists public.nova_member_rank_history (
  rank_history_id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.nova_members(member_id) on delete restrict,
  rank_code text references public.nova_ranks(rank_code) on delete restrict,
  assigned_at timestamptz not null default now(),
  valid_until timestamptz,
  is_current boolean not null default true,
  decision_type text not null default 'manual'
    check (decision_type in ('manual', 'rule_suggested', 'imported')),
  reason text,
  assigned_by uuid references auth.users(id) on delete set null,
  rank_at_source text,
  source_batch_id uuid,
  created_at timestamptz not null default now(),
  check (valid_until is null or valid_until >= assigned_at)
);

create unique index if not exists nova_one_current_rank_per_member
  on public.nova_member_rank_history(member_id) where is_current;

create table if not exists public.nova_contribution_categories (
  category_key text primary key,
  label text not null,
  description text,
  unit_kind text not null default 'count'
    check (unit_kind in ('currency', 'count', 'hours', 'people', 'events', 'mixed')),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.nova_contribution_categories (category_key, label, description, unit_kind, sort_order)
values
  ('financial_aid', 'Грошова допомога', 'Фінансова допомога NOVA або безпосередньо учаснику; напрямок фіксується окремо.', 'currency', 10),
  ('repair_technical', 'Ремонт і технічна допомога', 'Матеріали, ремонт, налаштування та технічні роботи.', 'mixed', 20),
  ('food_resources', 'Їжа та ресурси', 'Допомога продуктами та іншими потрібними ресурсами.', 'mixed', 30),
  ('medical_aid', 'Аптечки та медична допомога', 'Медичні матеріали та допомога.', 'mixed', 40),
  ('recruitment', 'Залучення новачків', 'Запрошення та адаптація нових учасників.', 'people', 50),
  ('games', 'Проведення ігор', 'Організація та проведення ігрових активностей.', 'events', 60),
  ('events', 'Організація івентів', 'Підготовка та проведення командних подій.', 'events', 70),
  ('mentoring', 'Навчання та наставництво', 'Пояснення, навчання, підтримка та передавання досвіду.', 'hours', 80),
  ('team_support', 'Допомога команді', 'Важливі завдання, вирішення проблем та підтримка NOVA.', 'mixed', 90),
  ('special_contribution', 'Особливий внесок', 'Інші значущі внески, які не підходять до стандартних категорій.', 'mixed', 100)
on conflict (category_key) do nothing;

create table if not exists public.nova_contributions (
  contribution_id uuid primary key default gen_random_uuid(),
  member_id uuid references public.nova_members(member_id) on delete restrict,
  category_key text references public.nova_contribution_categories(category_key) on delete set null,
  category_label_snapshot text not null,
  recipient_member_id uuid references public.nova_members(member_id) on delete restrict,
  recipient_nickname_snapshot text,
  destination text not null default 'unknown'
    check (destination in ('nova_budget', 'direct_to_player', 'not_financial', 'unknown')),
  amount numeric(18,2),
  currency_code text,
  quantity numeric(18,3),
  unit_label text,
  occurred_at timestamptz,
  description text,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'cancelled')),
  is_hall_visible boolean not null default true,
  confirmed_by uuid references auth.users(id) on delete set null,
  confirmed_at timestamptz,
  rank_at_time text,
  legacy_nickname_snapshot text,
  source_system text,
  source_file text,
  source_row_number integer,
  source_record_key text,
  legacy_payload jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (amount is null or amount >= 0),
  check (quantity is null or quantity >= 0),
  check (
    destination not in ('nova_budget', 'direct_to_player')
    or (amount is not null and currency_code is not null)
  )
);

create index if not exists nova_contributions_member_date_idx
  on public.nova_contributions(member_id, occurred_at desc);
create index if not exists nova_contributions_category_status_idx
  on public.nova_contributions(category_key, status, occurred_at desc);
create unique index if not exists nova_contributions_source_key_unique
  on public.nova_contributions(source_system, source_record_key)
  where source_system is not null and source_record_key is not null;

create table if not exists public.nova_artifacts (
  artifact_id text primary key,
  catalog_order bigint generated by default as identity unique,
  name text not null,
  artifact_type text,
  origin_text text,
  short_story text,
  legend text,
  rarity text,
  lifecycle_state text not null default 'draft'
    check (lifecycle_state in ('draft', 'published', 'archived')),
  is_public boolean not null default false,
  properties jsonb not null default '{}'::jsonb,
  visual_design jsonb not null default '{}'::jsonb,
  animation_profile jsonb not null default '{}'::jsonb,
  acquisition_rules jsonb not null default '{}'::jsonb,
  assignment_rules jsonb not null default '{}'::jsonb,
  unknowns jsonb not null default '[]'::jsonb,
  legacy_source_id text,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.nova_artifact_versions (
  artifact_version_id uuid primary key default gen_random_uuid(),
  artifact_id text not null references public.nova_artifacts(artifact_id) on delete restrict,
  version_number integer not null,
  snapshot jsonb not null,
  change_reason text,
  changed_by uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now(),
  unique (artifact_id, version_number)
);

create table if not exists public.nova_artifact_tags (
  artifact_id text not null references public.nova_artifacts(artifact_id) on delete cascade,
  tag text not null,
  tag_kind text not null default 'theme'
    check (tag_kind in ('theme', 'mechanic', 'symbol', 'mood', 'origin')),
  primary key (artifact_id, tag, tag_kind)
);

create table if not exists public.nova_artifact_relations (
  relation_id uuid primary key default gen_random_uuid(),
  from_artifact_id text not null references public.nova_artifacts(artifact_id) on delete restrict,
  to_artifact_id text not null references public.nova_artifacts(artifact_id) on delete restrict,
  relation_type text not null,
  evidence_status text not null default 'unresolved'
    check (evidence_status in ('confirmed', 'hypothesis', 'unresolved')),
  evidence_note text,
  is_public boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (from_artifact_id <> to_artifact_id),
  unique (from_artifact_id, to_artifact_id, relation_type)
);

create table if not exists public.nova_artifact_assignments (
  assignment_id uuid primary key default gen_random_uuid(),
  artifact_id text not null references public.nova_artifacts(artifact_id) on delete restrict,
  member_id uuid not null references public.nova_members(member_id) on delete restrict,
  assignment_path text not null default 'individual'
    check (assignment_path in ('individual', 'shared', 'special')),
  assignment_status text not null default 'active'
    check (assignment_status in ('active', 'returned', 'revoked')),
  assigned_at timestamptz not null default now(),
  ended_at timestamptz,
  reason text,
  assigned_by uuid references auth.users(id) on delete set null,
  legacy_nickname_snapshot text,
  source_batch_id uuid,
  created_at timestamptz not null default now(),
  check (ended_at is null or ended_at >= assigned_at)
);

create unique index if not exists nova_active_artifact_assignment_unique
  on public.nova_artifact_assignments(artifact_id, member_id)
  where assignment_status = 'active';
create index if not exists nova_artifact_assignments_member_idx
  on public.nova_artifact_assignments(member_id, assigned_at desc);

create table if not exists public.nova_awards (
  award_id text primary key,
  name text not null,
  description text,
  award_kind text not null default 'manual'
    check (award_kind in ('automatic', 'manual', 'special')),
  is_public boolean not null default true,
  rule_definition jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.nova_member_awards (
  member_award_id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.nova_members(member_id) on delete restrict,
  award_id text not null references public.nova_awards(award_id) on delete restrict,
  granted_at timestamptz not null default now(),
  reason text,
  evidence jsonb not null default '{}'::jsonb,
  status text not null default 'active'
    check (status in ('active', 'revoked')),
  revoked_at timestamptz,
  granted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.nova_events (
  event_id uuid primary key default gen_random_uuid(),
  event_key text unique,
  title text not null,
  description text,
  event_type text not null
    check (event_type in ('event', 'contest', 'game', 'expedition')),
  lifecycle_state text not null default 'draft'
    check (lifecycle_state in ('draft', 'published', 'active', 'completed', 'cancelled')),
  is_hidden boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  eligibility_rules jsonb not null default '{}'::jsonb,
  completion_rules jsonb not null default '{}'::jsonb,
  reward_rules jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at >= starts_at)
);

create table if not exists public.nova_event_participants (
  event_participant_id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.nova_events(event_id) on delete restrict,
  member_id uuid not null references public.nova_members(member_id) on delete restrict,
  participation_status text not null default 'registered'
    check (participation_status in ('registered', 'participating', 'completed', 'not_completed', 'withdrawn')),
  result_note text,
  confirmed_at timestamptz,
  confirmed_by uuid references auth.users(id) on delete set null,
  reward_snapshot jsonb not null default '{}'::jsonb,
  unique (event_id, member_id)
);

create table if not exists public.nova_budget_entries (
  budget_entry_id uuid primary key default gen_random_uuid(),
  entry_type text not null check (entry_type in ('income', 'expense', 'transfer', 'adjustment')),
  category text not null,
  amount numeric(18,2) not null check (amount >= 0),
  currency_code text not null,
  occurred_at timestamptz not null default now(),
  description text,
  is_public boolean not null default true,
  status text not null default 'confirmed'
    check (status in ('pending', 'confirmed', 'cancelled')),
  source_contribution_id uuid references public.nova_contributions(contribution_id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.nova_import_batches (
  import_batch_id uuid primary key default gen_random_uuid(),
  batch_label text not null,
  source_system text not null,
  source_files jsonb not null default '[]'::jsonb,
  lifecycle_state text not null default 'preview'
    check (lifecycle_state in ('preview', 'validated', 'committed', 'failed', 'rolled_back')),
  summary jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  committed_at timestamptz
);

create table if not exists public.nova_import_rows (
  import_row_id uuid primary key default gen_random_uuid(),
  import_batch_id uuid not null references public.nova_import_batches(import_batch_id) on delete restrict,
  source_file text not null,
  source_row_number integer,
  source_record_key text,
  raw_payload jsonb not null,
  normalized_payload jsonb,
  validation_state text not null default 'unreviewed'
    check (validation_state in ('unreviewed', 'valid', 'warning', 'duplicate', 'rejected', 'imported')),
  validation_messages jsonb not null default '[]'::jsonb,
  matched_member_id uuid references public.nova_members(member_id) on delete set null,
  created_at timestamptz not null default now()
);


create table if not exists public.nova_journal_entries (
  journal_entry_id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  excerpt text,
  body_markdown text not null default '',
  lifecycle_state text not null default 'draft'
    check (lifecycle_state in ('draft', 'published', 'archived')),
  is_public boolean not null default false,
  published_at timestamptz,
  sort_order integer not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.nova_admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('primary_admin', 'deputy')),
  permissions jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.nova_audit_log (
  audit_id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  before_data jsonb,
  after_data jsonb,
  reason text,
  request_id text,
  created_at timestamptz not null default now()
);

create index if not exists nova_audit_log_entity_idx
  on public.nova_audit_log(entity_type, entity_id, created_at desc);
create index if not exists nova_audit_log_actor_idx
  on public.nova_audit_log(actor_id, created_at desc);

create or replace function public.nova_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.nova_admin_users a
    where a.user_id = auth.uid()
      and a.is_active = true
  );
$$;

create or replace function public.nova_has_permission(permission_key text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.nova_admin_users a
    where a.user_id = auth.uid()
      and a.is_active = true
      and (
        a.role = 'primary_admin'
        or a.permissions @> jsonb_build_object(permission_key, true)
      )
  );
$$;

revoke all on function public.nova_is_admin() from public, anon;
revoke all on function public.nova_has_permission(text) from public, anon;
grant execute on function public.nova_is_admin() to authenticated;
grant execute on function public.nova_has_permission(text) to authenticated;

alter table public.nova_members enable row level security;
alter table public.nova_member_nicknames enable row level security;
alter table public.nova_ranks enable row level security;
alter table public.nova_member_rank_history enable row level security;
alter table public.nova_contribution_categories enable row level security;
alter table public.nova_contributions enable row level security;
alter table public.nova_artifacts enable row level security;
alter table public.nova_artifact_versions enable row level security;
alter table public.nova_artifact_tags enable row level security;
alter table public.nova_artifact_relations enable row level security;
alter table public.nova_artifact_assignments enable row level security;
alter table public.nova_awards enable row level security;
alter table public.nova_member_awards enable row level security;
alter table public.nova_events enable row level security;
alter table public.nova_event_participants enable row level security;
alter table public.nova_budget_entries enable row level security;
alter table public.nova_import_batches enable row level security;
alter table public.nova_import_rows enable row level security;
alter table public.nova_journal_entries enable row level security;
alter table public.nova_admin_users enable row level security;
alter table public.nova_audit_log enable row level security;

-- Public pages receive only explicitly approved rows. Sensitive tables remain admin-only.
drop policy if exists nova_members_public_read on public.nova_members;
create policy nova_members_public_read on public.nova_members
for select to anon, authenticated
using (is_public = true and status = 'active');

drop policy if exists nova_members_admin_manage on public.nova_members;
create policy nova_members_admin_manage on public.nova_members
for all to authenticated
using (public.nova_has_permission('members.manage'))
with check (public.nova_has_permission('members.manage'));

drop policy if exists nova_nicknames_public_read on public.nova_member_nicknames;
create policy nova_nicknames_public_read on public.nova_member_nicknames
for select to anon, authenticated
using (exists (
  select 1 from public.nova_members m
  where m.member_id = nova_member_nicknames.member_id
    and m.is_public = true and m.status = 'active'
));

drop policy if exists nova_nicknames_admin_manage on public.nova_member_nicknames;
create policy nova_nicknames_admin_manage on public.nova_member_nicknames
for all to authenticated
using (public.nova_has_permission('members.manage'))
with check (public.nova_has_permission('members.manage'));

drop policy if exists nova_ranks_public_read on public.nova_ranks;
create policy nova_ranks_public_read on public.nova_ranks
for select to anon, authenticated using (is_active = true);

drop policy if exists nova_ranks_admin_manage on public.nova_ranks;
create policy nova_ranks_admin_manage on public.nova_ranks
for all to authenticated
using (public.nova_has_permission('ranks.manage'))
with check (public.nova_has_permission('ranks.manage'));

drop policy if exists nova_rank_history_public_read on public.nova_member_rank_history;
create policy nova_rank_history_public_read on public.nova_member_rank_history
for select to anon, authenticated
using (exists (
  select 1 from public.nova_members m
  where m.member_id = nova_member_rank_history.member_id
    and m.is_public = true and m.status = 'active'
));

drop policy if exists nova_rank_history_admin_manage on public.nova_member_rank_history;
create policy nova_rank_history_admin_manage on public.nova_member_rank_history
for all to authenticated
using (public.nova_has_permission('ranks.manage'))
with check (public.nova_has_permission('ranks.manage'));

drop policy if exists nova_categories_public_read on public.nova_contribution_categories;
create policy nova_categories_public_read on public.nova_contribution_categories
for select to anon, authenticated using (is_active = true);

drop policy if exists nova_categories_admin_manage on public.nova_contribution_categories;
create policy nova_categories_admin_manage on public.nova_contribution_categories
for all to authenticated
using (public.nova_has_permission('contributions.manage'))
with check (public.nova_has_permission('contributions.manage'));

drop policy if exists nova_contributions_hall_read on public.nova_contributions;
create policy nova_contributions_hall_read on public.nova_contributions
for select to anon, authenticated
using (status = 'confirmed' and is_hall_visible = true);

drop policy if exists nova_contributions_admin_manage on public.nova_contributions;
create policy nova_contributions_admin_manage on public.nova_contributions
for all to authenticated
using (public.nova_has_permission('contributions.manage'))
with check (public.nova_has_permission('contributions.manage'));

drop policy if exists nova_artifacts_public_read on public.nova_artifacts;
create policy nova_artifacts_public_read on public.nova_artifacts
for select to anon, authenticated
using (is_public = true and lifecycle_state = 'published');

drop policy if exists nova_artifacts_admin_manage on public.nova_artifacts;
create policy nova_artifacts_admin_manage on public.nova_artifacts
for all to authenticated
using (public.nova_has_permission('artifacts.manage'))
with check (public.nova_has_permission('artifacts.manage'));

drop policy if exists nova_artifact_versions_admin_manage on public.nova_artifact_versions;
create policy nova_artifact_versions_admin_manage on public.nova_artifact_versions
for all to authenticated
using (public.nova_has_permission('artifacts.manage'))
with check (public.nova_has_permission('artifacts.manage'));

drop policy if exists nova_artifact_tags_public_read on public.nova_artifact_tags;
create policy nova_artifact_tags_public_read on public.nova_artifact_tags
for select to anon, authenticated
using (exists (
  select 1 from public.nova_artifacts a
  where a.artifact_id = nova_artifact_tags.artifact_id
    and a.is_public = true and a.lifecycle_state = 'published'
));

drop policy if exists nova_artifact_tags_admin_manage on public.nova_artifact_tags;
create policy nova_artifact_tags_admin_manage on public.nova_artifact_tags
for all to authenticated
using (public.nova_has_permission('artifacts.manage'))
with check (public.nova_has_permission('artifacts.manage'));

drop policy if exists nova_artifact_relations_public_read on public.nova_artifact_relations;
create policy nova_artifact_relations_public_read on public.nova_artifact_relations
for select to anon, authenticated
using (is_public = true and evidence_status = 'confirmed');

drop policy if exists nova_artifact_relations_admin_manage on public.nova_artifact_relations;
create policy nova_artifact_relations_admin_manage on public.nova_artifact_relations
for all to authenticated
using (public.nova_has_permission('artifacts.manage'))
with check (public.nova_has_permission('artifacts.manage'));

drop policy if exists nova_artifact_assignments_public_read on public.nova_artifact_assignments;
create policy nova_artifact_assignments_public_read on public.nova_artifact_assignments
for select to anon, authenticated
using (
  assignment_status = 'active'
  and exists (
    select 1 from public.nova_members m
    where m.member_id = nova_artifact_assignments.member_id
      and m.is_public = true and m.status = 'active'
  )
  and exists (
    select 1 from public.nova_artifacts a
    where a.artifact_id = nova_artifact_assignments.artifact_id
      and a.is_public = true and a.lifecycle_state = 'published'
  )
);

drop policy if exists nova_artifact_assignments_admin_manage on public.nova_artifact_assignments;
create policy nova_artifact_assignments_admin_manage on public.nova_artifact_assignments
for all to authenticated
using (public.nova_has_permission('artifacts.manage'))
with check (public.nova_has_permission('artifacts.manage'));

drop policy if exists nova_awards_public_read on public.nova_awards;
create policy nova_awards_public_read on public.nova_awards
for select to anon, authenticated using (is_public = true);

drop policy if exists nova_awards_admin_manage on public.nova_awards;
create policy nova_awards_admin_manage on public.nova_awards
for all to authenticated
using (public.nova_has_permission('awards.manage'))
with check (public.nova_has_permission('awards.manage'));

drop policy if exists nova_member_awards_public_read on public.nova_member_awards;
create policy nova_member_awards_public_read on public.nova_member_awards
for select to anon, authenticated
using (
  status = 'active'
  and exists (
    select 1 from public.nova_members m
    where m.member_id = nova_member_awards.member_id
      and m.is_public = true and m.status = 'active'
  )
  and exists (
    select 1 from public.nova_awards a
    where a.award_id = nova_member_awards.award_id and a.is_public = true
  )
);

drop policy if exists nova_member_awards_admin_manage on public.nova_member_awards;
create policy nova_member_awards_admin_manage on public.nova_member_awards
for all to authenticated
using (public.nova_has_permission('awards.manage'))
with check (public.nova_has_permission('awards.manage'));

drop policy if exists nova_events_public_read on public.nova_events;
create policy nova_events_public_read on public.nova_events
for select to anon, authenticated
using (is_hidden = false and lifecycle_state in ('published', 'active', 'completed'));

drop policy if exists nova_events_admin_manage on public.nova_events;
create policy nova_events_admin_manage on public.nova_events
for all to authenticated
using (public.nova_has_permission('events.manage'))
with check (public.nova_has_permission('events.manage'));

drop policy if exists nova_event_participants_public_read on public.nova_event_participants;
create policy nova_event_participants_public_read on public.nova_event_participants
for select to anon, authenticated
using (
  exists (
    select 1 from public.nova_events e
    where e.event_id = nova_event_participants.event_id
      and e.is_hidden = false and e.lifecycle_state in ('published', 'active', 'completed')
  )
  and exists (
    select 1 from public.nova_members m
    where m.member_id = nova_event_participants.member_id
      and m.is_public = true and m.status = 'active'
  )
);

drop policy if exists nova_event_participants_admin_manage on public.nova_event_participants;
create policy nova_event_participants_admin_manage on public.nova_event_participants
for all to authenticated
using (public.nova_has_permission('events.manage'))
with check (public.nova_has_permission('events.manage'));

drop policy if exists nova_budget_public_read on public.nova_budget_entries;
create policy nova_budget_public_read on public.nova_budget_entries
for select to anon, authenticated
using (is_public = true and status = 'confirmed');

drop policy if exists nova_budget_admin_manage on public.nova_budget_entries;
create policy nova_budget_admin_manage on public.nova_budget_entries
for all to authenticated
using (public.nova_has_permission('budget.manage'))
with check (public.nova_has_permission('budget.manage'));

drop policy if exists nova_import_batches_admin_manage on public.nova_import_batches;
create policy nova_import_batches_admin_manage on public.nova_import_batches
for all to authenticated
using (public.nova_has_permission('imports.manage'))
with check (public.nova_has_permission('imports.manage'));

drop policy if exists nova_import_rows_admin_manage on public.nova_import_rows;
create policy nova_import_rows_admin_manage on public.nova_import_rows
for all to authenticated
using (public.nova_has_permission('imports.manage'))
with check (public.nova_has_permission('imports.manage'));


drop policy if exists nova_journal_public_read on public.nova_journal_entries;
create policy nova_journal_public_read on public.nova_journal_entries
for select to anon, authenticated
using (is_public = true and lifecycle_state = 'published');

drop policy if exists nova_journal_admin_manage on public.nova_journal_entries;
create policy nova_journal_admin_manage on public.nova_journal_entries
for all to authenticated
using (public.nova_has_permission('journal.manage'))
with check (public.nova_has_permission('journal.manage'));

drop policy if exists nova_admin_users_self_read on public.nova_admin_users;
create policy nova_admin_users_self_read on public.nova_admin_users
for select to authenticated
using (user_id = auth.uid() or public.nova_has_permission('admins.manage'));

drop policy if exists nova_admin_users_primary_manage on public.nova_admin_users;
create policy nova_admin_users_primary_manage on public.nova_admin_users
for all to authenticated
using (public.nova_has_permission('admins.manage'))
with check (public.nova_has_permission('admins.manage'));

drop policy if exists nova_audit_log_admin_read on public.nova_audit_log;
create policy nova_audit_log_admin_read on public.nova_audit_log
for select to authenticated
using (public.nova_has_permission('audit.read'));

drop policy if exists nova_audit_log_admin_insert on public.nova_audit_log;
create policy nova_audit_log_admin_insert on public.nova_audit_log
for insert to authenticated
with check (public.nova_has_permission('audit.write'));

-- Safe projections for the existing public-facing pages.
-- These views intentionally expose only fields needed for public rendering.
create or replace view public.nova_public_members
with (security_invoker = true)
as
select
  m.member_code,
  n.nickname as current_nickname,
  m.status,
  m.joined_at,
  m.public_bio,
  rh.rank_code,
  r.rank_name,
  rh.assigned_at as current_rank_since
from public.nova_members m
left join public.nova_member_nicknames n
  on n.member_id = m.member_id and n.is_current = true
left join public.nova_member_rank_history rh
  on rh.member_id = m.member_id and rh.is_current = true
left join public.nova_ranks r
  on r.rank_code = rh.rank_code
where m.is_public = true and m.status = 'active';

create or replace view public.nova_public_artifacts
with (security_invoker = true)
as
select
  artifact_id, name, artifact_type, origin_text, short_story, legend,
  rarity, properties, visual_design, animation_profile, catalog_order, updated_at
from public.nova_artifacts
where is_public = true and lifecycle_state = 'published';

create or replace view public.nova_public_artifact_assignments
with (security_invoker = true)
as
select
  aa.assignment_id,
  aa.artifact_id,
  a.name as artifact_name,
  m.member_code,
  n.nickname as current_nickname,
  aa.assignment_path,
  aa.assigned_at,
  a.artifact_type,
  a.origin_text,
  a.short_story,
  a.legend,
  a.rarity,
  a.visual_design,
  a.animation_profile
from public.nova_artifact_assignments aa
join public.nova_artifacts a on a.artifact_id = aa.artifact_id
join public.nova_members m on m.member_id = aa.member_id
left join public.nova_member_nicknames n
  on n.member_id = m.member_id and n.is_current = true
where aa.assignment_status = 'active'
  and a.is_public = true and a.lifecycle_state = 'published'
  and m.is_public = true and m.status = 'active';

create or replace view public.nova_public_contributions
with (security_invoker = true)
as
select
  c.contribution_id,
  m.member_code as contributor_member_code,
  n.nickname as current_contributor_nickname,
  c.category_label_snapshot,
  c.destination,
  c.amount,
  c.currency_code,
  c.quantity,
  c.unit_label,
  c.occurred_at,
  c.description,
  c.rank_at_time,
  c.legacy_nickname_snapshot
from public.nova_contributions c
left join public.nova_members m on m.member_id = c.member_id
  and m.is_public = true and m.status = 'active'
left join public.nova_member_nicknames n on n.member_id = c.member_id and n.is_current = true
where c.status = 'confirmed' and c.is_hall_visible = true
  and (c.member_id is null or m.member_id is not null);

create or replace view public.nova_public_rank_history
with (security_invoker = true)
as
select
  m.member_code,
  h.rank_code,
  r.rank_name,
  r.sort_order,
  h.assigned_at,
  h.valid_until,
  h.is_current,
  h.decision_type
from public.nova_member_rank_history h
join public.nova_members m on m.member_id = h.member_id
join public.nova_ranks r on r.rank_code = h.rank_code
where m.is_public = true and m.status = 'active';

create or replace view public.nova_public_member_awards
with (security_invoker = true)
as
select
  m.member_code,
  a.award_id,
  a.name as award_name,
  a.description,
  a.award_kind,
  ma.granted_at
from public.nova_member_awards ma
join public.nova_members m on m.member_id = ma.member_id
join public.nova_awards a on a.award_id = ma.award_id
where ma.status = 'active'
  and m.is_public = true and m.status = 'active'
  and a.is_public = true;

create or replace view public.nova_public_events
with (security_invoker = true)
as
select event_id, event_key, title, description, event_type, lifecycle_state, starts_at, ends_at
from public.nova_events
where is_hidden = false and lifecycle_state in ('published', 'active', 'completed');


create or replace view public.nova_public_budget_summary
with (security_invoker = true)
as
select
  currency_code,
  coalesce(sum(amount) filter (where entry_type = 'income'), 0) as total_income,
  coalesce(sum(amount) filter (where entry_type = 'expense'), 0) as total_expenses,
  coalesce(sum(amount) filter (where entry_type = 'transfer'), 0) as total_transfers,
  coalesce(sum(case when entry_type = 'income' then amount
                    when entry_type = 'expense' then -amount
                    else 0 end), 0) as net_balance
from public.nova_budget_entries
where is_public = true and status = 'confirmed'
group by currency_code;

create or replace view public.nova_public_journal
with (security_invoker = true)
as
select journal_entry_id, slug, title, excerpt, body_markdown, published_at, sort_order
from public.nova_journal_entries
where is_public = true and lifecycle_state = 'published';

-- Column-level grants keep private columns inaccessible to anonymous clients.
-- Remove any default anonymous table grants before exposing safe projections.
revoke all on sequence public.nova_member_code_seq from public, anon, authenticated;
revoke all on table
  public.nova_members,
  public.nova_member_nicknames,
  public.nova_ranks,
  public.nova_member_rank_history,
  public.nova_contribution_categories,
  public.nova_contributions,
  public.nova_artifacts,
  public.nova_artifact_versions,
  public.nova_artifact_tags,
  public.nova_artifact_relations,
  public.nova_artifact_assignments,
  public.nova_awards,
  public.nova_member_awards,
  public.nova_events,
  public.nova_event_participants,
  public.nova_budget_entries,
  public.nova_import_batches,
  public.nova_import_rows,
  public.nova_admin_users,
  public.nova_audit_log,
  public.nova_journal_entries
from public, anon;

grant usage on schema public to anon, authenticated;
grant select on public.nova_public_members, public.nova_public_artifacts,
  public.nova_public_artifact_assignments, public.nova_public_events,
  public.nova_public_budget_summary, public.nova_public_journal,
  public.nova_public_contributions, public.nova_public_rank_history,
  public.nova_public_member_awards
  to anon, authenticated;

grant select (member_id, member_code, status, joined_at, public_bio, is_public)
  on public.nova_members to anon, authenticated;
grant select (member_id, nickname, is_current)
  on public.nova_member_nicknames to anon, authenticated;
grant select (member_id, rank_code, assigned_at, valid_until, is_current, decision_type)
  on public.nova_member_rank_history to anon, authenticated;
grant select (rank_code, rank_name, sort_order, is_active)
  on public.nova_ranks to anon, authenticated;
grant select (member_id, award_id, granted_at, status)
  on public.nova_member_awards to anon, authenticated;
grant select (award_id, name, description, award_kind, is_public)
  on public.nova_awards to anon, authenticated;
grant select (rank_code, rank_name, is_active)
  on public.nova_ranks to anon, authenticated;
grant select (member_id, rank_code, assigned_at, is_current)
  on public.nova_member_rank_history to anon, authenticated;
grant select (artifact_id, name, artifact_type, origin_text, short_story, legend, rarity, properties, visual_design, animation_profile, catalog_order, updated_at, lifecycle_state, is_public)
  on public.nova_artifacts to anon, authenticated;
grant select (assignment_id, artifact_id, member_id, assignment_path, assignment_status, assigned_at)
  on public.nova_artifact_assignments to anon, authenticated;
grant select (event_id, event_key, title, description, event_type, lifecycle_state, is_hidden, starts_at, ends_at)
  on public.nova_events to anon, authenticated;
grant select (award_id, is_public) on public.nova_awards to anon, authenticated;
grant select (entry_type, amount, currency_code, is_public, status)
  on public.nova_budget_entries to anon, authenticated;
grant select (contribution_id, category_label_snapshot, destination, amount, currency_code, quantity, unit_label, occurred_at, description, rank_at_time, legacy_nickname_snapshot, status, is_hall_visible)
  on public.nova_contributions to anon, authenticated;
grant select (journal_entry_id, slug, title, excerpt, body_markdown, lifecycle_state, is_public, published_at, sort_order)
  on public.nova_journal_entries to anon, authenticated;

grant select, insert, update, delete on
  public.nova_members,
  public.nova_member_nicknames,
  public.nova_ranks,
  public.nova_member_rank_history,
  public.nova_contribution_categories,
  public.nova_contributions,
  public.nova_artifacts,
  public.nova_artifact_versions,
  public.nova_artifact_tags,
  public.nova_artifact_relations,
  public.nova_artifact_assignments,
  public.nova_awards,
  public.nova_member_awards,
  public.nova_events,
  public.nova_event_participants,
  public.nova_budget_entries,
  public.nova_import_batches,
  public.nova_import_rows,
  public.nova_admin_users,
  public.nova_audit_log,
  public.nova_journal_entries
to authenticated;

-- Audit history is append-only for normal authenticated clients, including administrators.
-- RLS also has no UPDATE/DELETE policy; revoke table privileges as a second barrier.
revoke update, delete, truncate on table public.nova_audit_log from authenticated;

commit;

-- IMPORTANT:
-- 1. This draft must be reviewed and tested in a disposable Supabase project.
-- 2. Create the first auth user, then bootstrap one primary_admin row out-of-band.
-- 3. Configure Supabase exposed schemas and verify column-level grants + RLS.
-- 4. Do not enable public contribution row access; expose only approved aggregates.
-- 5. Add audited server-side RPC/Edge Functions for sensitive multi-table operations.
