# NOVA NEXT — Logical Data Model & Platform Mapping

Date: 2026-12-24  
Status: historical comparison only; not implemented, deployed, or runtime-tested. It is not the governing target architecture.  
Branch: `nova-next/rebuild-base-2026-12-22`  
Purpose: translate the authorization contract into a minimal relational model and show how the same model would be enforced on Supabase/PostgreSQL and Firebase SQL Connect.

> **Architecture clarification (2026-12-24):** The approved NOVA NEXT target remains Firebase Authentication + Cloud Firestore + Cloud Storage + permission-checked HTTPS Cloud Functions, as recorded in `ARCHITECTURE-DECISION.md`. Firebase SQL Connect is not the selected target. For the governing Firestore authorization and collection design, see [`firebase/AUTHORIZATION-MAPPING.md`](firebase/AUTHORIZATION-MAPPING.md). This file is retained only as historical comparison research; do not use its SQL Connect mapping as an implementation instruction.

## 1. Decision boundary

This document does **not** select a backend. It defines one product/data contract that both candidates must implement.

The current SQL schema is a useful domain-data starting point, but its current access model is not acceptable for NOVA NEXT:
- `nova_members.is_public` and anonymous member-read policies conflict with private-by-default member profiles.
- public nickname/rank-history policies expose more than the new contract permits.
- the public artifact-assignment view/policy exposes ownership data.
- `nova_admin_users` represents administrators only; it does not link authenticated accounts to member or guest profiles.
- current admin nickname mutation is not the participant's own self-service operation.
- no atomic final-removal operation exists.

Do not patch these with frontend hiding. The server/database is the security boundary.

## 2. Minimal logical model

Keep the existing domain tables where they already fit. Add the identity and access layer below; do not duplicate profile data into separate role-specific copies.

### 2.1 Identity and access tables

| Logical table | Essential fields | Rules |
|---|---|---|
| `account_links` | `account_id`, `provider_subject`, `provider`, `status`, timestamps | One verified sign-in identity maps to one internal account. Provider subject is server-derived, never accepted from request payload. |
| `member_account_links` | `member_id`, `account_id`, `status`, `linked_at`, `revoked_at` | Server-managed link. At most one active account link per member and at most one active NOVA member link per account unless a recovery/multi-profile rule is explicitly approved. |
| `guest_profiles` | `guest_id`, approved profile fields, `status`, timestamps | Separate entity from `nova_members`. Final field list remains TBD. |
| `guest_account_links` | `guest_id`, `account_id`, `status`, timestamps | Server-managed link. A guest cannot create a NOVA membership or admin grant by editing client data. |
| `admin_grants` | `grant_id`, `account_id`, `level` (Admin 2 / Chief Admin), `status`, `granted_by`, timestamps, `revoked_at` | Separate authority overlay. A member can also be an administrator. Grant/revoke is restricted and audited. |
| `admin_permissions` | `grant_id`, `permission_key` | Explicit allow-list for Admin 2. Chief Admin receives the defined full administrative set; final removal is Chief-only and must not be delegable to Admin 2. |
| `audit_events` | actor, action, target, reason, before/after snapshot, request/idempotency key, timestamp | Append-only for ordinary application roles. Readable only by explicitly authorized administrators. |

**Identity implementation note:** the internal `account_id` is a logical identifier. Supabase can use the validated `auth.users.id`; Firebase can use the validated Firebase Auth UID. If a shared cross-provider account model is ever needed, add an explicit identity-mapping table then—do not build multi-provider account linking prematurely.

**Uniqueness constraints:**
- unique active `account_id` in `member_account_links`;
- unique active `member_id` in `member_account_links`;
- unique active `account_id` in `guest_account_links`;
- unique active `guest_id` in `guest_account_links`;
- no account may simultaneously have active member and guest links unless a deliberate transition workflow supports it;
- admin grant uniqueness/overlap must be constrained so there is one unambiguous effective Chief Admin authority. Multiple Chief Admins are a product decision, not an accidental consequence of the schema.

### 2.2 Existing domain tables to retain

| Existing table | Intended purpose | Important correction |
|---|---|---|
| `nova_members` | Durable NOVA member dossier | Remove public-by-default semantics. `is_public` must not authorize anonymous reads. Introduce an explicit final-removed lifecycle state or equivalent immutable removal marker after product approval. |
| `nova_member_nicknames` | Current nickname and immutable history | One current nickname per member; globally unique current nickname. History is admin-only. Participant updates only their own current nickname through a server-derived identity operation. |
| `nova_member_rank_history`, `nova_ranks` | Rank and rank history | Member-facing profile may expose only the approved current rank. Rank history is restricted to authorized administrators. |
| `nova_artifacts`, `nova_artifact_tags`, `nova_artifact_relations`, `nova_artifact_versions` | Artifact catalogue and metadata | Replace the ambiguous public flag with explicit publication/guest-catalogue policy. Internal-only artifacts must not be retrievable by guest IDs or direct API calls. |
| `nova_artifact_assignments` | Internal ownership and assignment history | Never expose this table/view to guests or ordinary members. Guest catalogue is a separate owner-free projection. |
| `nova_member_awards`, `nova_awards` | Achievements and award definitions | Final removal annuls active recognition but retains restricted historical/audit evidence. Voluntary deactivation preserves awards. |
| `nova_contributions`, `nova_events`, `nova_event_participants`, `nova_budget_entries` | Contributions, events, participation and budget | Access is by specific projection and permission. Do not infer that public visibility on one field makes the full row public. |
| `nova_import_batches`, `nova_import_rows` | Controlled Sheets/CSV import and export | Admin-only. Import is preview → validate → commit; source keys must make retries safe. Google Sheets is an import/export channel, not the operational source of truth. |
| `nova_journal_entries` | Public journal content | Public access only to published, explicitly public fields. |
| `nova_admin_users` | Legacy administrator model | Replace or migrate to `admin_grants` + `admin_permissions`; do not keep two competing sources of administrator truth. |
| `nova_audit_log` | Existing audit history | Retain/migrate into the single append-only audit model; restrict reads and writes. |

### 2.3 Profile projections — separate data from what a caller may see

Do not return base tables wholesale. Define narrow server-owned projections:

1. **Guest self projection:** only the guest's own approved fields. Exact field set is unresolved.
2. **Guest artifact projection:** curated guest-enabled artifacts only; no member ID, owner nickname, assignment ID/date/history, private notes, or internal-only metadata.
3. **Member directory projection:** active NOVA members only, visible only to authenticated active NOVA members and administrators; approved general fields and current nickname/rank only.
4. **Own member projection:** the member's approved own fields, including own private game phone and join date if those fields are present.
5. **Admin projection:** private fields/history only when the administrator has the corresponding permission.
6. **Audit projection:** restricted administrative access only.

A guest may browse and investigate the selected guest-visible artifacts. This does not grant access to all artifacts or their internal ownership data. The guest catalogue selection/unlock rules are still TBD.

## 3. Permission matrix

Legend: **Allow** = permitted by the product contract; **Deny** = must be rejected server-side; **Scoped** = only the exact delegated permission; **TBD** = do not implement until decided.

| Resource / operation | Anonymous | Guest | NOVA member | Admin 2 | Chief Admin |
|---|---:|---:|---:|---:|---:|
| Read / enumerate NOVA member profiles | Deny | Deny | Allow | Allow | Allow |
| Read own guest profile | — | Allow | — | Allow | Allow |
| Read another guest profile | Deny | TBD | Allow, fields TBD | Allow | Allow |
| Read another member's private game phone / join date | Deny | Deny | Deny | Scoped | Allow |
| Read nickname history | Deny | Deny | Deny | Scoped | Allow |
| Change own current nickname | Deny | TBD | Allow | Allow as admin operation | Allow |
| Change another member's nickname | Deny | Deny | Deny | Scoped | Allow |
| Browse curated guest artifact catalogue | Deny | Allow | Allow | Allow | Allow |
| Browse all internal artifacts | Deny | Deny | Allow | Scoped | Allow |
| See owner / member ID / private assignment history | Deny | Deny | Deny | Scoped | Allow |
| Assign or transfer artifact | Deny | Deny | Deny | Scoped | Allow |
| Manage rank / contributions / events | Deny | Deny | Deny | Scoped | Allow |
| Submit reasoned final-removal request | Deny | Deny | Deny | Allow | Allow |
| Execute final member removal | Deny | Deny | Deny | Deny | Chief-only |

TBD rows are intentionally not permissions. They are unresolved product decisions.

## 4. Critical operations and transaction boundaries

### Own nickname change
- Caller identity comes from the validated session.
- Server resolves the caller's active member link; client does not submit a target member ID.
- Validate format and uniqueness on the server.
- In one transaction: lock the member/current nickname, close old nickname, insert new current nickname, append immutable history/audit record.
- Concurrent claims of the same nickname: at most one succeeds.

### Artifact assignment
- Server checks the exact `artifacts.manage` permission.
- In one transaction, lock or conditionally claim the artifact and create the active assignment.
- A uniqueness constraint prevents two active assignments that violate the assignment model.
- Retry uses an idempotency/request key; no duplicate active assignment or duplicate audit side effects.
- Guest projection remains owner-free regardless of internal assignment.

### Final member removal
- Chief Admin only. Do not implement as a chain of independent client requests.
- One transaction: verify current Chief Admin grant; lock target; revoke account link; mark final removal; remove from active rosters/modules; annul active achievements; release active artifact assignments; append one restricted audit event.
- Preserve historical contributions, tasks, achievements evidence and assignment history under restricted access.
- Retry must return a stable result without repeating side effects.
- Any failure rolls back the complete operation.
- Voluntary deactivation is a separate reversible lifecycle operation; it preserves achievements, contributions, tasks and artifact history.

### Guest promotion
- Must be an audited server-side transition, never a client-side role edit.
- Exact approver level, checks, and whether the guest profile is retained/linked after promotion remain unresolved. Do not implement a guessed workflow.

## 5. Platform mapping

### Supabase + PostgreSQL

**Natural enforcement layer:** PostgreSQL Row Level Security (RLS), explicit table/column grants, narrowly scoped SQL functions, and Supabase Auth identity.

- Use `auth.uid()` only after Supabase validates the JWT; resolve member/guest/admin links from protected tables.
- Enable RLS on every exposed table. Revoke broad default grants from `anon`; grant only the minimum operations to `authenticated`.
- RLS policies should permit member directory reads only when a protected active-member link exists. Guests and anonymous callers get no member rows.
- Put sensitive tables in a non-exposed schema where practical; expose narrow views/functions with carefully reviewed security semantics.
- Use SQL functions for own nickname change, artifact assignment and final removal; each function validates the actor from `auth.uid()` and performs the complete mutation transactionally.
- Never use a service-role key in the browser. Any server-side elevated operation must validate the caller and re-check permissions; service-role bypass must not become an authorization shortcut.
- Replace public member/dossier/assignment routes and views; audit direct table access, views, RPCs and Edge Function routes independently.

**Strength:** authorization is close to the data and RLS protects direct database/API access, not just the intended app endpoint. The current project already has PostgreSQL schema and SQL operations to adapt.

**Risk/work:** the current schema's broad anonymous policies/grants and legacy public views must be removed, not layered over. RLS, grants, views and `SECURITY DEFINER` functions require careful review; a function with elevated privileges can bypass the very policies intended to protect data.

### Firebase SQL Connect + Cloud SQL for PostgreSQL

**Natural enforcement layer:** Firebase Authentication UID + SQL Connect connector authorization (`@auth`, database lookups with `@check`/`@redact`) + PostgreSQL constraints/transactions + Google Cloud IAM.

- Every client query/mutation must have an explicit `@auth` directive; default access is `NO_ACCESS` if omitted.
- `USER` means signed-in, not NOVA member. Every member/guest/admin operation must additionally resolve the caller's role/link from protected database records using `auth.uid`.
- Never accept user ID, member ID, role or permission as proof of authority from mutation arguments. Derive caller identity from `auth.uid`.
- Use database-backed authorization lookups and `@check`; redact authorization lookup results from client responses.
- Use `@transaction` for multi-step operations that must fully succeed or fully fail. The documented transaction behavior is a useful fit for final removal and other critical mutations.
- Keep Cloud SQL access private to the SQL Connect service/authorized server identities. IAM controls infrastructure and privileged operators; it does not replace per-player application authorization.
- Define separate connectors/operations for guest, member, and admin surfaces; do not expose broad generic table CRUD to clients.
- Test the generated schema, connectors and actual deployed operation authorization; generated SDK types are not a security boundary.

**Strength:** Firebase Auth integration, declared operations, generated typed SDKs, database-backed authorization checks, and explicit transaction support can reduce custom API code.

**Risk/work:** this introduces Firebase SQL Connect, Cloud SQL, connector schemas, generated SDKs and Google IAM as additional moving parts. It is not simply “Firebase database”; it remains PostgreSQL with a separate GraphQL/connector layer. Need verify the exact operations required by NOVA can be expressed cleanly in SQL Connect before choosing it.

## 6. Same test suite for both candidates

Run the existing `security-tests/contract.test.cjs` against each candidate through a separate adapter. Keep fixture data synthetic.

| Test group | What the adapter must prove |
|---|---|
| Identity | Server resolves active member/guest/admin links from authenticated identity; forged IDs/roles do nothing. |
| Enumeration | Anonymous and guests cannot list, search, fetch by guessed ID, paginate, or reach base member tables. |
| Projections | Guest artefact responses contain no owner/assignment metadata; member responses omit other members' private fields/history. |
| Nickname | Own-only, transactional history, uniqueness under concurrency, immutable history. |
| Artifact | Internal artefacts inaccessible to guests; concurrent assignment yields one active assignment. |
| Admin boundary | Admin 2 cannot invoke Chief-only removal even by direct operation call. |
| Removal | Chief-only, atomic rollback on injected failure, repeat-safe, revokes access and releases active artefacts while retaining restricted history. |
| Lifecycle | Voluntary deactivation is reversible and does not annul achievements/contributions. |

The existing adapter tests are a contract, not evidence that either backend currently passes. A platform wins only after the same tests pass against a disposable live environment.

## 7. Practical comparison — current evidence

| Criterion | Supabase + PostgreSQL | Firebase SQL Connect |
|---|---|---|
| Reuse of current prototype | Higher: existing SQL tables, RPC patterns and Edge API can be repaired | Lower: schema/connectors/SDK layer must be authored and deployed |
| Authorization at data boundary | PostgreSQL RLS + grants + SQL functions | Connector `@auth`/`@check` plus Cloud SQL controls; test direct/privileged paths carefully |
| Atomic multi-step operations | Native PostgreSQL transactions / SQL functions | Explicit `@transaction` support for multi-step mutations |
| Client API shape | PostgREST/SDK + selected Edge Functions/RPCs | Predeclared GraphQL operations and generated typed SDKs |
| Operational complexity | One managed platform with Auth, Postgres and Edge Functions | Firebase Auth + SQL Connect + Cloud SQL + IAM + connector/SDK workflow |
| Portability | High at the PostgreSQL layer; Supabase-specific Auth/API/RLS helpers need adaptation | PostgreSQL data remains portable; connector definitions and Firebase Auth/IAM are platform-specific |
| Main unresolved risk | Correctly removing current over-broad grants/policies/views and safely replacing admin model | Proving all NOVA access patterns and critical operations fit the connector model without excessive custom server code |

**Preliminary reading, not a final verdict:** Supabase is the lower-change path because the current prototype is already PostgreSQL/Supabase-shaped. Firebase SQL Connect is a credible alternative—not Firestore—and has documented database-backed authorization checks and transaction support. It may simplify typed client operations, but the integration surface is larger. Neither candidate has passed the NOVA security contract yet.

## 8. Recommended experiment before choosing

Do not migrate the whole project. Build the smallest disposable vertical slice on both candidates:

1. Create two synthetic members, two guests, one Admin 2, one Chief Admin, and two artifacts (one guest-visible, one internal).
2. Implement only identity resolution, guest catalogue, member directory, own nickname change, artifact assignment and final removal.
3. Run SEC-001–009, PROF-001–006, ART-001–008 and REM-001–010 against direct APIs/connectors and database access paths.
4. Inject transaction failures and concurrent nickname/artifact claims.
5. Record setup time, code size, number of custom functions, test results, monthly baseline cost and effort to maintain.

Choose the platform with the smallest secure implementation that passes every critical test—not the platform with the shortest demo.

## 9. Decisions still requiring product approval

Keep these out of implementation until settled:
- guest-to-guest profile visibility;
- exact guest profile fields and member-visible guest fields;
- guest self-service nickname/profile edits;
- guest catalogue size and unlock rules;
- historic contribution/achievement visibility after voluntary deactivation;
- guest-to-member promotion approver and transition behavior;
- multiple login providers, account recovery, and who can approve account relinking;
- whether there can be more than one Chief Admin and how that authority is recovered if the account is lost.

## 10. Official technical references checked 2026-12-24

- Supabase RLS, grants and policy guidance: https://supabase.com/docs/guides/database/postgres/row-level-security
- Firebase SQL Connect authorization and security: https://firebase.google.com/docs/sql-connect/authorization-and-security
- Firebase SQL Connect mutation transactions: https://firebase.google.com/docs/sql-connect/mutations-guide
- Firebase SQL Connect schema/connectors model: https://firebase.google.com/docs/sql-connect/manage-schemas-and-connectors
- Firebase SQL Connect service and Cloud SQL operations: https://firebase.google.com/docs/sql-connect/manage-services-and-databases

---
No SQL migration, API route, Firebase connector, database, production branch, or deployment was changed by this document.
