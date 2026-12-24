# NOVA NEXT — Security Audit (2026-12-24)

Scope: static review of the current development branch only. No database was deployed, no live API was tested, and no production files were changed.

Branch reviewed: `nova-next/rebuild-base-2026-12-22`

## Executive result

**Do not deploy the current SQL draft as the production NOVA NEXT security model.** It is a useful prototype, but its current public-access assumptions conflict with the approved product rules that member profiles are available only after login and guests must never be able to enumerate or retrieve NOVA-member profiles or private artifact ownership.

This is a source review, not a penetration test. Findings below identify code-level mismatches; runtime exploitability still requires testing in a disposable project.

## Findings

### F-01 — Anonymous access to member profile projections conflicts with approved policy
- `database/001_core_schema.sql` creates `nova_members_public_read` for `anon, authenticated` where `is_public = true and status = 'active'` (around lines 470–473).
- `nova_nicknames_public_read` and `nova_rank_history_public_read` also grant anonymous reads through active/public member records (around lines 481–513).
- Column-level grants later allow `anon` to select member identifiers/codes, current nickname, rank history, and other approved-public fields (around lines 911–926).
- The SQL smoke test explicitly expects an anonymous user to read a public member projection.
- Product rule: **no member profiles are public**; only authenticated NOVA members and administrators may access member profiles. Guests must not retrieve NOVA member profiles or lists.
- Required change: remove anonymous member/profile access entirely; implement role-aware authenticated projections and tests for guest denial.

### F-02 — Public artifact assignment projection may expose member ownership
- The schema grants anonymous select on `nova_public_artifact_assignments` (around lines 904–909) and direct assignment columns including `member_id` (around lines 927–930).
- The public API exposes `/public/artifact-assignments` and includes assignment data in public dossiers.
- Product rule: guests may explore only a curated subset of artifacts and must not see the NOVA member who owns an assigned artifact, member links, or private assignment history.
- Required change: remove member identifiers and ownership from guest/public payloads. Implement a distinct authenticated guest catalogue projection containing only approved artifact information and no member identity.

### F-03 — Guest/member role separation is not implemented in the SQL role model
- The current SQL administrator table models administrator roles, but the inspected schema/API does not implement the approved three-way user classification (NOVA member / guest / administrator) and guest-specific access rules.
- Required change: add an explicit server-verified account-to-member/guest role model. Do not infer membership from successful authentication.

### F-04 — Final member-removal workflow is missing
- `database/002_admin_operations.sql` contains audited admin operations for creating/updating members, changing nicknames/ranks, artifacts, and contributions, but no atomic final removal operation was found.
- The inspected API has no final-removal route; unimplemented admin routes return `501 MUTATION_NOT_IMPLEMENTED`.
- Product rule: only Chief Admin can execute removal; it must revoke access, remove the profile from modules, annul achievements, release assigned artifacts, and write a restricted audit record in one repeat-safe transaction.
- Required change: implement a single transactional operation with strict Chief Admin authorization, row locking/idempotency, audit data, and tests for all side effects and retries.

### F-05 — Participant self-service nickname change is not implemented in the inspected API
- The available nickname RPC and API route are administrator-only.
- Product rule: a participant may change their own current nickname; the system validates uniqueness/format and appends immutable admin-only history.
- Required change: add a self-service operation bound to the authenticated user's own member identity, with no ability to pass another member ID.

### F-06 — Existing SQL smoke tests validate the old public-profile model
- `supabase/tests/001_rls_smoke.test.sql` expects anonymous access to public member projections and public assignment rows.
- These tests must be replaced/extended to assert the approved privacy model, including direct table/API access, not only hidden UI controls.

### F-07 — Firebase Firestore rules are default-deny scaffolding, not a working backend
- `firebase/firestore.rules` denies all client reads and writes and says data must be served through permission-checked HTTPS Functions.
- The Firebase data-model document says the collections/projections are not provisioned and server validators/Cloud Functions remain to be implemented.
- This is a safe starting default, but Firebase is not yet a functioning candidate backend.

## Recommended next step

Create a **disposable, synthetic-data security test model** before provisioning either platform:
1. Define account roles separately from member records: guest, NOVA member, admin level 2, Chief Admin.
2. Define the minimum authenticated member projection and guest artifact projection.
3. Define expected allow/deny cases for direct API/database requests.
4. Implement and run those same cases against Supabase and Firebase SQL Connect.
5. Do not import real participant data or publish the prototype during this comparison.

## Change boundary

This audit is documentation only. It does not modify SQL, application code, Firebase configuration, production `main`, or any deployed service.
