-- NOVA NEXT / audited transactional admin operations
-- Depends on 001_core_schema.sql. Draft only; not applied to Supabase.

begin;

create unique index if not exists nova_budget_one_entry_per_contribution
  on public.nova_budget_entries(source_contribution_id)
  where source_contribution_id is not null;

create or replace function public.nova_write_audit(
  p_action text,
  p_entity_type text,
  p_entity_id text,
  p_before jsonb default null,
  p_after jsonb default null,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.nova_is_admin() then
    raise exception 'Administrator access required'
      using errcode = '42501';
  end if;

  insert into public.nova_audit_log (
    actor_id, action, entity_type, entity_id,
    before_data, after_data, reason
  )
  values (
    auth.uid(), p_action, p_entity_type, p_entity_id,
    p_before, p_after, nullif(btrim(p_reason), '')
  );
end;
$$;

create or replace function public.nova_admin_create_member(
  p_nickname text,
  p_joined_at date default null,
  p_public_bio text default null,
  p_is_public boolean default true
)
returns table (member_id uuid, member_code text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_member_id uuid;
  v_member_code text;
begin
  if not public.nova_has_permission('members.manage') then
    raise exception 'Permission denied: members.manage' using errcode = '42501';
  end if;
  if p_nickname is null or length(btrim(p_nickname)) = 0 then
    raise exception 'Nickname is required' using errcode = '22023';
  end if;
  if length(btrim(p_nickname)) > 60 then
    raise exception 'Nickname is too long' using errcode = '22023';
  end if;

  insert into public.nova_members (joined_at, public_bio, is_public)
  values (p_joined_at, p_public_bio, coalesce(p_is_public, true))
  returning nova_members.member_id, nova_members.member_code
    into v_member_id, v_member_code;

  insert into public.nova_member_nicknames (member_id, nickname, is_current)
  values (v_member_id, btrim(p_nickname), true);

  perform public.nova_write_audit(
    'member.created', 'member', v_member_id::text, null,
    jsonb_build_object(
      'member_code', v_member_code,
      'nickname', btrim(p_nickname),
      'joined_at', p_joined_at,
      'is_public', coalesce(p_is_public, true)
    ),
    'Створення профілю'
  );

  return query select v_member_id, v_member_code;
end;
$$;

create or replace function public.nova_admin_update_member(
  p_member_id uuid,
  p_patch jsonb,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_before jsonb;
  v_after jsonb;
begin
  if not public.nova_has_permission('members.manage') then
    raise exception 'Permission denied: members.manage' using errcode = '42501';
  end if;
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' or p_patch = '{}'::jsonb then
    raise exception 'A non-empty JSON object is required' using errcode = '22023';
  end if;
  if (p_patch - array['status','joined_at','public_bio','private_notes','is_public']) <> '{}'::jsonb then
    raise exception 'Patch contains unsupported fields' using errcode = '22023';
  end if;

  select to_jsonb(m) into v_before
  from public.nova_members m
  where m.member_id = p_member_id
  for update;

  if v_before is null then
    raise exception 'Member not found' using errcode = 'P0002';
  end if;

  update public.nova_members m
  set
    status = case when p_patch ? 'status' then p_patch->>'status' else m.status end,
    joined_at = case when p_patch ? 'joined_at'
      then nullif(p_patch->>'joined_at','')::date else m.joined_at end,
    public_bio = case when p_patch ? 'public_bio'
      then p_patch->>'public_bio' else m.public_bio end,
    private_notes = case when p_patch ? 'private_notes'
      then p_patch->>'private_notes' else m.private_notes end,
    is_public = case when p_patch ? 'is_public'
      then (p_patch->>'is_public')::boolean else m.is_public end,
    updated_at = now()
  where m.member_id = p_member_id;

  select to_jsonb(m) into v_after
  from public.nova_members m
  where m.member_id = p_member_id;

  perform public.nova_write_audit(
    'member.updated', 'member', p_member_id::text,
    v_before, v_after, p_reason
  );

  return v_after;
end;
$$;

create or replace function public.nova_admin_change_nickname(
  p_member_id uuid,
  p_nickname text,
  p_reason text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_before jsonb;
  v_new_id uuid;
begin
  if not public.nova_has_permission('members.manage') then
    raise exception 'Permission denied: members.manage' using errcode = '42501';
  end if;
  if p_nickname is null or length(btrim(p_nickname)) = 0 or length(btrim(p_nickname)) > 60 then
    raise exception 'Valid nickname is required' using errcode = '22023';
  end if;

  perform 1 from public.nova_members where member_id = p_member_id for update;
  if not found then
    raise exception 'Member not found' using errcode = 'P0002';
  end if;

  select jsonb_build_object('nickname', n.nickname, 'valid_from', n.valid_from)
  into v_before
  from public.nova_member_nicknames n
  where n.member_id = p_member_id and n.is_current = true;

  if v_before->>'nickname' = btrim(p_nickname) then
    raise exception 'This nickname is already current' using errcode = '22023';
  end if;

  update public.nova_member_nicknames
  set is_current = false, valid_until = now()
  where member_id = p_member_id and is_current = true;

  insert into public.nova_member_nicknames (member_id, nickname, is_current)
  values (p_member_id, btrim(p_nickname), true)
  returning nickname_id into v_new_id;

  perform public.nova_write_audit(
    'member.nickname_changed', 'member', p_member_id::text,
    v_before,
    jsonb_build_object('nickname', btrim(p_nickname), 'nickname_id', v_new_id),
    p_reason
  );

  return v_new_id;
end;
$$;

create or replace function public.nova_admin_assign_rank(
  p_member_id uuid,
  p_rank_code text,
  p_reason text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_before jsonb;
  v_new_id uuid;
begin
  if not public.nova_has_permission('ranks.manage') then
    raise exception 'Permission denied: ranks.manage' using errcode = '42501';
  end if;
  if p_reason is null or length(btrim(p_reason)) = 0 then
    raise exception 'A reason is required for a rank decision' using errcode = '22023';
  end if;

  perform 1 from public.nova_members where member_id = p_member_id for update;
  if not found then
    raise exception 'Member not found' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.nova_ranks where rank_code = p_rank_code and is_active = true) then
    raise exception 'Active rank not found' using errcode = 'P0002';
  end if;

  select jsonb_build_object('rank_code', h.rank_code, 'assigned_at', h.assigned_at, 'reason', h.reason)
  into v_before
  from public.nova_member_rank_history h
  where h.member_id = p_member_id and h.is_current = true;

  update public.nova_member_rank_history
  set is_current = false, valid_until = now()
  where member_id = p_member_id and is_current = true;

  insert into public.nova_member_rank_history (
    member_id, rank_code, is_current, decision_type, reason, assigned_by
  )
  values (p_member_id, p_rank_code, true, 'manual', btrim(p_reason), auth.uid())
  returning rank_history_id into v_new_id;

  perform public.nova_write_audit(
    'member.rank_assigned', 'member', p_member_id::text,
    v_before,
    jsonb_build_object('rank_code', p_rank_code, 'rank_history_id', v_new_id),
    p_reason
  );

  return v_new_id;
end;
$$;

create or replace function public.nova_admin_create_artifact(p_data jsonb)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id text;
  v_name text;
  v_after jsonb;
begin
  if not public.nova_has_permission('artifacts.manage') then
    raise exception 'Permission denied: artifacts.manage' using errcode = '42501';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'Artifact data must be a JSON object' using errcode = '22023';
  end if;
  if (p_data - array['artifact_id','name','artifact_type','origin_text','short_story','legend','rarity','lifecycle_state','is_public','properties','visual_design','animation_profile','acquisition_rules','assignment_rules','unknowns']) <> '{}'::jsonb then
    raise exception 'Artifact contains unsupported fields' using errcode = '22023';
  end if;

  v_id := nullif(btrim(p_data->>'artifact_id'), '');
  v_name := nullif(btrim(p_data->>'name'), '');
  if v_id is null or v_name is null then
    raise exception 'Artifact ID and name are required' using errcode = '22023';
  end if;
  if length(v_id) > 80 or length(v_name) > 120 then
    raise exception 'Artifact ID or name is too long' using errcode = '22023';
  end if;

  insert into public.nova_artifacts (
    artifact_id, name, artifact_type, origin_text, short_story, legend,
    rarity, lifecycle_state, is_public, properties, visual_design, animation_profile,
    acquisition_rules, assignment_rules, unknowns, created_by, updated_by
  )
  values (
    v_id, v_name, p_data->>'artifact_type', p_data->>'origin_text',
    p_data->>'short_story', p_data->>'legend', nullif(p_data->>'rarity',''),
    coalesce(nullif(p_data->>'lifecycle_state',''), 'draft'),
    coalesce((p_data->>'is_public')::boolean, false),
    coalesce(p_data->'properties', '{}'::jsonb),
    coalesce(p_data->'visual_design', '{}'::jsonb),
    coalesce(p_data->'animation_profile', '{}'::jsonb),
    coalesce(p_data->'acquisition_rules', '{}'::jsonb),
    coalesce(p_data->'assignment_rules', '{}'::jsonb),
    coalesce(p_data->'unknowns', '[]'::jsonb),
    auth.uid(), auth.uid()
  )
  returning artifact_id into v_id;

  select to_jsonb(a) into v_after
  from public.nova_artifacts a
  where a.artifact_id = v_id;

  perform public.nova_write_audit(
    'artifact.created', 'artifact', v_id, null, v_after, 'Створення артефакту'
  );

  return v_id;
end;
$$;

create or replace function public.nova_admin_update_artifact(
  p_artifact_id text,
  p_patch jsonb,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_before jsonb;
  v_after jsonb;
  v_version integer;
begin
  if not public.nova_has_permission('artifacts.manage') then
    raise exception 'Permission denied: artifacts.manage' using errcode = '42501';
  end if;
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' or p_patch = '{}'::jsonb then
    raise exception 'A non-empty JSON object is required' using errcode = '22023';
  end if;
  if (p_patch - array['name','artifact_type','origin_text','short_story','legend','rarity','lifecycle_state','is_public','properties','visual_design','animation_profile','acquisition_rules','assignment_rules','unknowns']) <> '{}'::jsonb then
    raise exception 'Patch contains unsupported fields' using errcode = '22023';
  end if;

  select to_jsonb(a) into v_before
  from public.nova_artifacts a
  where a.artifact_id = p_artifact_id
  for update;

  if v_before is null then
    raise exception 'Artifact not found' using errcode = 'P0002';
  end if;

  select coalesce(max(v.version_number), 0) + 1 into v_version
  from public.nova_artifact_versions v
  where v.artifact_id = p_artifact_id;

  insert into public.nova_artifact_versions (
    artifact_id, version_number, snapshot, change_reason, changed_by
  )
  values (p_artifact_id, v_version, v_before, p_reason, auth.uid());

  update public.nova_artifacts a
  set
    name = case when p_patch ? 'name' then p_patch->>'name' else a.name end,
    artifact_type = case when p_patch ? 'artifact_type' then p_patch->>'artifact_type' else a.artifact_type end,
    origin_text = case when p_patch ? 'origin_text' then p_patch->>'origin_text' else a.origin_text end,
    short_story = case when p_patch ? 'short_story' then p_patch->>'short_story' else a.short_story end,
    legend = case when p_patch ? 'legend' then p_patch->>'legend' else a.legend end,
    rarity = case when p_patch ? 'rarity' then nullif(p_patch->>'rarity','') else a.rarity end,
    lifecycle_state = case when p_patch ? 'lifecycle_state' then p_patch->>'lifecycle_state' else a.lifecycle_state end,
    is_public = case when p_patch ? 'is_public' then (p_patch->>'is_public')::boolean else a.is_public end,
    properties = case when p_patch ? 'properties' then p_patch->'properties' else a.properties end,
    visual_design = case when p_patch ? 'visual_design' then p_patch->'visual_design' else a.visual_design end,
    animation_profile = case when p_patch ? 'animation_profile' then p_patch->'animation_profile' else a.animation_profile end,
    acquisition_rules = case when p_patch ? 'acquisition_rules' then p_patch->'acquisition_rules' else a.acquisition_rules end,
    assignment_rules = case when p_patch ? 'assignment_rules' then p_patch->'assignment_rules' else a.assignment_rules end,
    unknowns = case when p_patch ? 'unknowns' then p_patch->'unknowns' else a.unknowns end,
    updated_by = auth.uid(),
    updated_at = now()
  where a.artifact_id = p_artifact_id;

  select to_jsonb(a) into v_after
  from public.nova_artifacts a
  where a.artifact_id = p_artifact_id;

  perform public.nova_write_audit(
    'artifact.updated', 'artifact', p_artifact_id, v_before, v_after, p_reason
  );

  return v_after;
end;
$$;

create or replace function public.nova_admin_assign_artifact(
  p_artifact_id text,
  p_member_id uuid,
  p_assignment_path text,
  p_reason text,
  p_legacy_nickname_snapshot text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_assignment_id uuid;
begin
  if not public.nova_has_permission('artifacts.manage') then
    raise exception 'Permission denied: artifacts.manage' using errcode = '42501';
  end if;
  if p_assignment_path not in ('individual', 'shared', 'special') then
    raise exception 'Invalid assignment path' using errcode = '22023';
  end if;

  insert into public.nova_artifact_assignments (
    artifact_id, member_id, assignment_path, assignment_status,
    reason, assigned_by, legacy_nickname_snapshot
  )
  values (
    p_artifact_id, p_member_id, p_assignment_path, 'active',
    p_reason, auth.uid(), p_legacy_nickname_snapshot
  )
  returning assignment_id into v_assignment_id;

  perform public.nova_write_audit(
    'artifact.assigned', 'artifact_assignment', v_assignment_id::text,
    null,
    jsonb_build_object(
      'artifact_id', p_artifact_id,
      'member_id', p_member_id,
      'assignment_path', p_assignment_path,
      'legacy_nickname_snapshot', p_legacy_nickname_snapshot
    ),
    p_reason
  );

  return v_assignment_id;
end;
$$;

create or replace function public.nova_admin_create_contribution(p_data jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_category_key text;
  v_category_label text;
  v_destination text;
  v_status text;
  v_amount numeric(18,2);
  v_currency text;
  v_quantity numeric(18,3);
  v_recipient uuid;
  v_contributor_nickname text;
  v_recipient_nickname text;
  v_rank_at_time text;
  v_after jsonb;
begin
  if not public.nova_has_permission('contributions.manage') then
    raise exception 'Permission denied: contributions.manage' using errcode = '42501';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'Contribution data must be a JSON object' using errcode = '22023';
  end if;
  if (p_data - array['member_id','category_key','category_label_snapshot','recipient_member_id','recipient_nickname_snapshot','destination','amount','currency_code','quantity','unit_label','occurred_at','description','status','rank_at_time','legacy_nickname_snapshot']) <> '{}'::jsonb then
    raise exception 'Contribution contains unsupported fields' using errcode = '22023';
  end if;

  v_category_key := nullif(p_data->>'category_key','');
  v_category_label := nullif(btrim(p_data->>'category_label_snapshot'),'');
  if v_category_label is null and v_category_key is not null then
    select c.label into v_category_label
    from public.nova_contribution_categories c
    where c.category_key = v_category_key;
  end if;
  if v_category_label is null then
    raise exception 'Contribution category label is required' using errcode = '22023';
  end if;

  v_destination := coalesce(nullif(p_data->>'destination',''), 'unknown');
  v_status := coalesce(nullif(p_data->>'status',''), 'pending');
  v_amount := nullif(p_data->>'amount','')::numeric;
  v_currency := nullif(p_data->>'currency_code','');
  v_quantity := nullif(p_data->>'quantity','')::numeric;
  v_recipient := nullif(p_data->>'recipient_member_id','')::uuid;

  if nullif(p_data->>'member_id','') is not null then
    select n.nickname into v_contributor_nickname
    from public.nova_member_nicknames n
    where n.member_id = (p_data->>'member_id')::uuid and n.is_current = true
    limit 1;
    select r.rank_name into v_rank_at_time
    from public.nova_member_rank_history h
    join public.nova_ranks r on r.rank_code = h.rank_code
    where h.member_id = (p_data->>'member_id')::uuid and h.is_current = true
    limit 1;
  end if;
  if v_recipient is not null then
    select n.nickname into v_recipient_nickname
    from public.nova_member_nicknames n
    where n.member_id = v_recipient and n.is_current = true
    limit 1;
    if v_recipient_nickname is null and nullif(p_data->>'recipient_nickname_snapshot','') is null then
      raise exception 'Recipient member has no current nickname snapshot' using errcode = '22023';
    end if;
  end if;

  if v_destination in ('nova_budget','direct_to_player') and (v_amount is null or v_currency is null) then
    raise exception 'Financial contribution requires amount and currency' using errcode = '22023';
  end if;
  if v_destination = 'direct_to_player' and v_recipient is null then
    raise exception 'Direct financial help requires a recipient member' using errcode = '22023';
  end if;
  if v_status not in ('pending','confirmed','cancelled') then
    raise exception 'Invalid contribution status' using errcode = '22023';
  end if;

  insert into public.nova_contributions (
    member_id, category_key, category_label_snapshot,
    recipient_member_id, recipient_nickname_snapshot, destination,
    amount, currency_code, quantity, unit_label, occurred_at,
    description, status, confirmed_by, confirmed_at, rank_at_time,
    legacy_nickname_snapshot, created_by
  )
  values (
    nullif(p_data->>'member_id','')::uuid,
    v_category_key, v_category_label,
    v_recipient, coalesce(nullif(p_data->>'recipient_nickname_snapshot',''), v_recipient_nickname), v_destination,
    v_amount, v_currency, v_quantity, p_data->>'unit_label',
    coalesce(nullif(p_data->>'occurred_at','')::timestamptz, now()),
    p_data->>'description', v_status,
    case when v_status = 'confirmed' then auth.uid() else null end,
    case when v_status = 'confirmed' then now() else null end,
    coalesce(nullif(p_data->>'rank_at_time',''), v_rank_at_time),
    coalesce(nullif(p_data->>'legacy_nickname_snapshot',''), v_contributor_nickname), auth.uid()
  )
  returning contribution_id into v_id;

  if v_destination = 'nova_budget' and v_status = 'confirmed' then
    insert into public.nova_budget_entries (
      entry_type, category, amount, currency_code, occurred_at,
      description, is_public, status, source_contribution_id, created_by
    )
    values (
      'income', v_category_label, v_amount, v_currency,
      coalesce(nullif(p_data->>'occurred_at','')::timestamptz, now()),
      p_data->>'description', false, 'confirmed', v_id, auth.uid()
    );
  end if;

  select to_jsonb(c) into v_after
  from public.nova_contributions c
  where c.contribution_id = v_id;

  perform public.nova_write_audit(
    'contribution.created', 'contribution', v_id::text, null, v_after,
    'Створення запису внеску'
  );

  return v_id;
end;
$$;

create or replace function public.nova_admin_update_contribution_status(
  p_contribution_id uuid,
  p_status text,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_before jsonb;
  v_after jsonb;
  v_destination text;
  v_category_label text;
  v_amount numeric(18,2);
  v_currency text;
  v_occurred_at timestamptz;
  v_description text;
begin
  if not public.nova_has_permission('contributions.manage') then
    raise exception 'Permission denied: contributions.manage' using errcode = '42501';
  end if;
  if p_status not in ('pending','confirmed','cancelled') then
    raise exception 'Invalid contribution status' using errcode = '22023';
  end if;

  select to_jsonb(c), c.destination, c.category_label_snapshot, c.amount,
         c.currency_code, c.occurred_at, c.description
  into v_before, v_destination, v_category_label, v_amount,
       v_currency, v_occurred_at, v_description
  from public.nova_contributions c
  where c.contribution_id = p_contribution_id
  for update;

  if v_before is null then
    raise exception 'Contribution not found' using errcode = 'P0002';
  end if;

  update public.nova_contributions c
  set status = p_status,
      confirmed_by = case when p_status = 'confirmed' then auth.uid() else null end,
      confirmed_at = case when p_status = 'confirmed' then coalesce(c.confirmed_at, now()) else null end,
      updated_at = now()
  where c.contribution_id = p_contribution_id;

  if v_destination = 'nova_budget' then
    if p_status = 'confirmed' then
      insert into public.nova_budget_entries (
        entry_type, category, amount, currency_code, occurred_at,
        description, is_public, status, source_contribution_id, created_by
      )
      values (
        'income', v_category_label, v_amount, v_currency, coalesce(v_occurred_at, now()),
        v_description, false, 'confirmed', p_contribution_id, auth.uid()
      )
      on conflict (source_contribution_id) where source_contribution_id is not null
      do update set
        amount = excluded.amount,
        currency_code = excluded.currency_code,
        status = 'confirmed',
        occurred_at = excluded.occurred_at,
        description = excluded.description;
    else
      update public.nova_budget_entries
      set status = 'cancelled'
      where source_contribution_id = p_contribution_id;
    end if;
  end if;

  select to_jsonb(c) into v_after
  from public.nova_contributions c
  where c.contribution_id = p_contribution_id;

  perform public.nova_write_audit(
    'contribution.status_changed', 'contribution', p_contribution_id::text,
    v_before, v_after, p_reason
  );

  return v_after;
end;
$$;

-- Helper is callable only by the SECURITY DEFINER operations above.
revoke all on function public.nova_write_audit(text,text,text,jsonb,jsonb,text) from public, anon, authenticated;

revoke all on function public.nova_admin_create_member(text,date,text,boolean) from public, anon;
revoke all on function public.nova_admin_update_member(uuid,jsonb,text) from public, anon;
revoke all on function public.nova_admin_change_nickname(uuid,text,text) from public, anon;
revoke all on function public.nova_admin_assign_rank(uuid,text,text) from public, anon;
revoke all on function public.nova_admin_create_artifact(jsonb) from public, anon;
revoke all on function public.nova_admin_update_artifact(text,jsonb,text) from public, anon;
revoke all on function public.nova_admin_assign_artifact(text,uuid,text,text,text) from public, anon;
revoke all on function public.nova_admin_create_contribution(jsonb) from public, anon;
revoke all on function public.nova_admin_update_contribution_status(uuid,text,text) from public, anon;

grant execute on function public.nova_admin_create_member(text,date,text,boolean) to authenticated;
grant execute on function public.nova_admin_update_member(uuid,jsonb,text) to authenticated;
grant execute on function public.nova_admin_change_nickname(uuid,text,text) to authenticated;
grant execute on function public.nova_admin_assign_rank(uuid,text,text) to authenticated;
grant execute on function public.nova_admin_create_artifact(jsonb) to authenticated;
grant execute on function public.nova_admin_update_artifact(text,jsonb,text) to authenticated;
grant execute on function public.nova_admin_assign_artifact(text,uuid,text,text,text) to authenticated;
grant execute on function public.nova_admin_create_contribution(jsonb) to authenticated;
grant execute on function public.nova_admin_update_contribution_status(uuid,text,text) to authenticated;

-- The audit log is append-only through privileged transactional functions.
revoke insert, update, delete on public.nova_audit_log from authenticated;

commit;
