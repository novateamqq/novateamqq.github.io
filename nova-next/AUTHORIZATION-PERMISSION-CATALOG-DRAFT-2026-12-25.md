# NOVA NEXT — Permission Catalog and Response Projections (Draft)

Date: 2026-12-25
Status: proposal for review; **not approved and not implemented**.
Scope: least-privilege permission names, administrator boundaries, and server response projections. This document does not select a backend or authorize changes to SQL, API routes, Firebase rules, production, or participant data.

## 1. Design rules

1. Deny by default. Every server operation checks its own permission; hiding a button is not authorization.
2. Separate read access from mutation access. A person who can view a resource does not automatically manage it.
3. Split sensitive member fields from ordinary member administration.
4. Admin 2 receives only individually granted permissions. No default bundle is implied by the title.
5. Chief Admin has the full administrative authority described by the approved product rules, including final member removal.
6. Chief-only permissions cannot be granted to Admin 2, even if a client or malformed permission record requests them.
7. Audit events are written by trusted server/database operations. Normal administrators cannot edit or delete audit events. Reading the audit log is a separate permission.
8. The server derives the acting account and target member from trusted identity links. A browser-supplied member ID, role, or permission list never establishes authority.
9. Existing broad `*.manage` permissions are legacy compatibility keys only. They must not silently grant newly split permissions during migration.

## 2. Proposed permission catalog

The names below are a proposed stable vocabulary. They are not yet database keys and must not be wired into production code before approval.

| Area | Proposed permission | Meaning / boundary |
|---|---|---|
| Members | `members.read` | Read the ordinary authenticated member directory/profile projection. No private fields. |
| Members | `members.read_private_contact` | Read private contact fields, including game phone and optional admin contact method/value, where operationally necessary. |
| Members | `members.read_internal_notes` | Read administrator-only private notes. |
| Members | `members.read_join_history` | Read join date and restricted member lifecycle history. |
| Members | `members.read_nickname_history` | Read prior nicknames and their history. |
| Members | `members.create` | Create a member record; does not create or link an account automatically. |
| Members | `members.update_public_profile` | Update administrator-managed profile description and other explicitly approved public-profile fields. |
| Members | `members.update_internal_notes` | Create/update internal notes; changes must be audited. |
| Members | `members.change_nickname` | Change another member's current nickname through the history-preserving operation. |
| Members | `members.change_status` | Change a member's operational status, excluding final removal. |
| Members | `members.deactivate` | Perform reversible voluntary/administrative deactivation while preserving history. |
| Members | `members.request_final_removal` | Submit a reasoned request for Chief Admin review; does not remove a member. |
| Members | `members.final_remove` | **Chief Admin only.** Revoke access, remove from normal modules, annul active achievements and release active assignments while retaining restricted history and audit evidence. Never grant to Admin 2. |
| Ranks | `ranks.read` | Read rank definitions and member rank projection. |
| Ranks | `ranks.assign` | Assign/change a member's rank; preserve rank history and audit the action. |
| Ranks | `ranks.manage_catalog` | Create/update/archive rank definitions. Separate from assigning a rank. |
| Artifacts | `artifacts.read_internal` | Read the internal artifact catalog and ownership/assignment data. Not guest visibility. |
| Artifacts | `artifacts.manage_catalog` | Create/update/archive artifact definitions and internal metadata. |
| Artifacts | `artifacts.assign` | Assign an available artifact to a member. Must be atomic against concurrent claims. |
| Artifacts | `artifacts.release` | Release/transfer an active assignment under approved rules; preserve history. |
| Contributions | `contributions.read` | Read contribution records and history. |
| Contributions | `contributions.record` | Record a new contribution/event outcome. |
| Contributions | `contributions.correct` | Correct or void a prior record with reason and immutable audit trail; no silent deletion. |
| Events | `events.read` | Read event definitions and participation results. |
| Events | `events.manage` | Create/update/archive NOVA events and manage event configuration. Does not grant member removal or artifact assignment. |
| Budget | `budget.read` | Read budget information. |
| Budget | `budget.manage` | Manage budget records under the separately approved financial rules. |
| Imports | `imports.preview` | Upload/parse and preview an import without committing changes. |
| Imports | `imports.commit` | Commit a validated import with idempotency and a recorded batch identity. |
| Imports | `imports.rollback` | Roll back an eligible import batch through a controlled, audited compensating operation. |
| Journal | `journal.read` | Read internal journal/editorial records. |
| Journal | `journal.manage` | Create/update/publish/archive journal entries. |
| Admins | `admins.read` | Read administrator roster and grant status, without exposing credentials or recovery secrets. |
| Admins | `admins.grant_permissions` | Grant/revoke only the delegable Admin 2 permissions explicitly allowed by policy. Cannot create/promote a Chief Admin. |
| Audit | `audit.read` | Read restricted audit events. |
| Dashboard | `dashboard.read` | Read the administrative dashboard's aggregated operational view. |

### System-only capabilities (not administrator permissions)

- Append audit events for sensitive operations.
- Validate authentication tokens and resolve account-to-member/guest/admin links.
- Enforce rate limits, idempotency, transactional locks, and import batch integrity.
- Maintain immutable identity, nickname, rank, contribution, artifact-assignment, and lifecycle history.
- Perform scheduled retention/cleanup only under an approved retention policy.

These capabilities belong to trusted server/database code. Do not create a generic `audit.write` permission for Admin 2 or Chief Admin.

## 3. Role boundary proposal

| Capability | Anonymous | Guest | NOVA member | Admin 2 | Chief Admin |
|---|---:|---:|---:|---:|---:|
| Public site content | Yes | Yes | Yes | Yes | Yes |
| Member profiles | No | No | Approved member projection | Only with `members.read` | Full administrative projection |
| Own guest profile | No | Yes | N/A | If separately linked as guest, subject to own-profile rules | If separately linked as guest, subject to own-profile rules |
| Curated guest artifact catalog | No account required only if later explicitly approved; otherwise no | Yes | Yes, plus internal catalog rules | With `artifacts.read_internal` | Yes |
| Internal artifact ownership/history | No | No | No | With `artifacts.read_internal` | Yes |
| Own permitted profile fields | No | Only if guest self-service is approved | Yes | As member, if linked | As member, if linked |
| Administrative operations | No | No | No | Only explicitly granted permissions | Full approved administrative authority |
| Final member removal | No | No | No | No | Yes |
| Read audit log | No | No | No | With `audit.read` | Yes |
| Edit/delete audit history | No | No | No | No | No |

Important: this table describes authority boundaries, not a final guest access policy. Whether curated guest artifacts are publicly readable without an account remains undecided; the safer default is authenticated guest access only.

## 4. Server response projections

Never return a whole database row and rely on the browser to hide fields. Each audience gets an allow-listed projection assembled server-side.

### Anonymous visitor
- Public site pages and explicitly public content only.
- No member directory, dossiers, guest profiles, member IDs/codes, assignment records, join dates, private fields, or artifact ownership data.
- No public API route for member profiles or artifact assignments.

### Guest
- Own guest profile only; exact profile fields and guest self-service are unresolved.
- Curated guest artifact projection only: stable artifact public ID, display name, approved description, visual asset reference, and explicitly guest-visible status/category.
- Exclude member ID/code, owner nickname, assignment ID, assignee, assignment date/path/history, internal notes, unlock conditions for restricted artifacts, and private metadata.
- Guest-to-guest profile visibility remains denied unless separately approved.

### Authenticated NOVA member
- Other members: approved ordinary profile fields only (for example current nickname, rank display, approved public bio, approved avatar/photo, and active status where appropriate).
- Never return another member's game phone, optional admin contact, join date, private notes, nickname history, account ID, or private artifact ownership/assignment history.
- Own profile: may additionally return the member's own join date, game phone, and optional admin contact method/value.
- Own self-service mutation is limited to the previously approved fields: current nickname through the validated history-preserving operation, game phone, and optional admin contact method/value. A member cannot change their status, role, permissions, join date, profile description, or profile photo.
- Members may browse internal artifacts under the product's approved visibility rules, but may not see private ownership/assignment history or assign/transfer artifacts.

### Admin 2
- Only the minimum projection needed for each granted operation.
- `members.read` returns ordinary member fields; it does not include private contacts, internal notes, join history, nickname history, or account identifiers.
- Sensitive field groups require their own read permissions.
- Write operations accept narrow allow-listed fields; never accept a generic arbitrary member patch.
- A permission to record a contribution does not imply permission to correct old records; a permission to assign artifacts does not imply permission to edit the artifact catalog.
- No final removal, Chief Admin promotion, or audit-history mutation.

### Chief Admin
- Full administrative projections for operational purposes, including restricted member fields and history.
- Final member removal is Chief-only and must retain restricted historical evidence.
- Audit log is readable but remains append-only and immutable to all human administrator roles.

## 5. Mapping from current prototype permissions

Current broad keys discovered in the Supabase prototype should be treated as legacy inputs, not copied as the future policy:

| Current key | Proposed handling |
|---|---|
| `members.manage` | Split across member read/create/update/status/nickname/deactivation/removal and private-field permissions. Do not auto-expand to every new key. |
| `ranks.manage` | Split into `ranks.read`, `ranks.assign`, `ranks.manage_catalog`. |
| `artifacts.manage` | Split into internal read, catalog management, assignment, and release. |
| `contributions.manage` | Split into read, record, and correction. |
| `awards.manage` | Retain as a separate domain only if awards remain distinct from rank/artifact outcomes; define its narrow operations before implementation. |
| `events.manage` | May remain a single bounded permission for event configuration; participation results and member changes still require their own permissions. |
| `budget.manage` | Split read from manage. |
| `imports.manage` | Split preview, commit, and rollback. |
| `journal.manage` | Split read from manage. |
| `admins.manage` | Split roster read from delegable Admin 2 permission grants; Chief Admin creation/promotion stays outside Admin 2 delegation. |
| `audit.read` | Map to `audit.read`. |
| `audit.write` | Remove as a human-grantable permission; audit append is system-only. |
| `dashboard.read` | May remain as `dashboard.read`. |

Do not perform this mapping by granting all split permissions to anyone who currently has an old broad key. Require explicit review of each Admin 2 grant.

## 6. Decisions still requiring owner approval

1. Which exact permissions should the current/future Admin 2 receive? No default set is proposed here.
2. Which private field groups should any Admin 2 be allowed to read, if any?
3. Should the awards domain remain separate, and what are its exact operations?
4. What exact fields belong in a guest profile, and may guests edit their own nickname?
5. Are curated guest artifacts visible only after guest sign-in, or also to anonymous visitors?
6. Who may promote an administrator, and is more than one Chief Admin permitted?
7. What is the retention policy for deactivated/removed member data and audit evidence?
8. What is the approved visibility of deactivated members' historic contributions and achievements?

Until these are decided, implementation must use the safer deny-by-default behavior and must not infer permissions from an administrator title.

## 7. Acceptance checks before implementation

- Anonymous requests cannot list or fetch member/guest profiles or artifact assignments.
- Guest requests cannot enumerate members, fetch another guest profile, or infer artifact ownership/history.
- A member can read permitted public-facing fields of other members but cannot read their private fields.
- A member can read only their own private contact fields and cannot update protected profile fields.
- Admin 2 with `members.read` cannot read private contact, internal notes, join history, or nickname history.
- Admin 2 with `artifacts.assign` cannot edit the artifact catalog, release/transfer an assignment, or read unrelated private member data.
- Admin 2 cannot invoke `members.final_remove`, even if the client submits that permission key.
- Chief Admin can perform final removal; the operation preserves restricted history and appends an audit event.
- No human administrator can edit/delete existing audit events.
- Old broad permission keys cannot silently expand into new permission grants.
- Database views, direct table grants, API routes, and client projections all enforce the same policy.

## 8. Non-actions in this step

- No SQL, API, Firebase rule, UI, or application code changed.
- No backend provider selected or configured.
- No permissions assigned to any real administrator.
- No participant data, Google Sheets, production site, or `main` branch accessed or changed.
- No deployment, billing activation, or pull request created.
