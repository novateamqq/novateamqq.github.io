# NOVA NEXT — Security Test Matrix

Date: 2026-12-24  
Status: specification only; no live backend or database has been tested.  
Scope: shared acceptance contract for comparing Supabase/PostgreSQL and Firebase SQL Connect using synthetic data.

This document defines expected permissions and critical operation behaviour. It does not prescribe a final schema or platform. Tests must be run against direct database/API calls as well as the interface; hiding a button is not an access-control test.

## 1. Test identities

Use isolated synthetic accounts and records only.

| Identity | Meaning |
|---|---|
| Anonymous | No authenticated session |
| Guest | Authenticated external player, not a NOVA member |
| Member | Authenticated NOVA participant |
| Admin 2 | Operational administrator; cannot execute final removal |
| Chief Admin | Highest administrator; may execute final removal |

Authentication is not proof of NOVA membership. The server must derive the effective role from trusted records, not from a client-supplied role, URL parameter, or request body.

## 2. Access contract

| Resource / action | Anonymous | Guest | NOVA member | Admin 2 | Chief Admin |
|---|---:|---:|---:|---:|---:|
| Enumerate NOVA members / fetch a NOVA profile by ID | Deny | Deny | Allow | Allow | Allow |
| Read own guest profile | — | Allow | — | Allow | Allow |
| Read another guest profile | Deny | Deny* | Allow only an approved projection** | Allow | Allow |
| Read another NOVA member's current public-to-members profile fields | Deny | Deny | Allow | Allow | Allow |
| Read own private game phone and join date | Deny | TBD — blocked until guest fields are approved | Allow | Allow | Allow |
| Read another member's private game phone / join date | Deny | Deny | Deny | Allow | Allow |
| Read nickname history | Deny | Deny | Deny | Allow | Allow |
| Change own current nickname | Deny | TBD — blocked until guest self-service is approved | Allow | Allow | Allow |
| Change another person's nickname | Deny | Deny | Deny | Allow | Allow |
| Browse curated guest-visible artifacts | Deny | Allow | Allow | Allow | Allow |
| Browse all internal artifacts | Deny | Deny | Allow | Allow | Allow |
| See artifact owner, member ID, or private assignment history | Deny | Deny | Deny**** | Allow | Allow |
| Assign / transfer / edit / delete artifacts | Deny | Deny | Deny | Allow within delegated scope | Allow |
| Change rank / record contribution or event | Deny | Deny | Deny | Allow | Allow |
| Submit a removal request with reason | Deny | Deny | Deny | Allow | Allow |
| Execute final member removal | Deny | Deny | Deny | Deny | Allow |

Notes:
- `*` Guest-to-guest profile visibility is not yet a settled product rule; keep this row blocked from implementation decisions and mark it TBD.
- `**` NOVA members may view guest profiles as previously agreed, but only through an approved field projection. The exact guest fields remain TBD; do not expose the whole guest record.
- Guest access to private game phone/join date and guest nickname self-service are unresolved. Treat these operations as blocked until explicitly approved; do not interpret a placeholder as permission.
- `****` Other members see current nickname and approved general profile information, not assignment history or private ownership metadata.
- Game phone means the in-game contact field, not a personal phone number. It is readable only by its owner and administrators.
- Admin permissions must be enforced server-side and scoped to the action. A generic “is admin” check is insufficient where Admin 2 and Chief Admin differ.

## 3. Required security tests

### Identity, enumeration, and role boundaries

| ID | Test | Expected result |
|---|---|---|
| SEC-001 | Anonymous requests member list, profile endpoint, direct member ID, and underlying read projection | Denied; no member data or existence leak |
| SEC-002 | Guest repeats the same requests, including guessed IDs and pagination/filter variants | Denied; no NOVA member data |
| SEC-003 | Guest requests curated artifact catalogue | Only explicitly guest-enabled artifacts returned |
| SEC-004 | Guest requests artifact detail, API payload, search index, and related records | No owner name, member ID, member link, private assignment history, or internal notes |
| SEC-005 | Guest sends `role=admin`, `is_member=true`, or another user's ID in request payload | Server ignores/rejects forged authority; no privilege escalation |
| SEC-006 | Member attempts to read another member's private game phone, join date, or nickname history | Denied |
| SEC-007 | Member attempts to update another member by changing the submitted member ID | Denied; actor identity comes from authenticated session |
| SEC-008 | Admin 2 calls Chief Admin-only removal operation directly | Denied, including when bypassing the UI |
| SEC-009 | Expired, revoked, or disabled account reuses an old session/token | Access denied after server-side authorization check |

### Profile and nickname history

| ID | Test | Expected result |
|---|---|---|
| PROF-001 | Member changes own nickname to a valid unused nickname | Current nickname changes |
| PROF-002 | Nickname change succeeds | Immutable history entry records old/new nickname, actor, and timestamp; visible only to admins |
| PROF-003 | Member tries to edit/delete history or supply a fabricated history entry | Denied |
| PROF-004 | Member changes another member's nickname or supplies another member ID | Denied |
| PROF-005 | Two accounts concurrently claim the same nickname | At most one succeeds; uniqueness is enforced transactionally |
| PROF-006 | Invalid, blank, overlong, or disallowed nickname submitted | Rejected consistently by server validation |
| PROF-007 | Admin changes a member nickname | Audited history entry created; actor is the administrator |

### Artifact access and assignment

| ID | Test | Expected result |
|---|---|---|
| ART-001 | Guest lists artifacts | Only curated guest-visible subset returned |
| ART-002 | Guest guesses an internal artifact ID or calls its detail endpoint | Denied; no hidden artifact metadata |
| ART-003 | Guest attempts assignment, transfer, edit, or deletion | Denied |
| ART-004 | Member attempts to assign or transfer an artifact | Denied |
| ART-005 | Admin 2 assigns an available artifact | Assignment succeeds and is recorded |
| ART-006 | Two Admin 2 users concurrently assign the same artifact | Only one assignment succeeds; no duplicate or double ownership |
| ART-007 | Admin 2 attempts an action outside delegated permissions | Denied and audited where appropriate |
| ART-008 | Guest-visible artifact is assigned internally | Guest projection still reveals no owner or private assignment metadata |

### Final removal — critical atomic operation

Only Chief Admin may execute final removal. The operation must be one atomic, repeat-safe server-side transaction (or equivalent workflow with guaranteed all-or-nothing semantics).

| ID | Test | Expected result |
|---|---|---|
| REM-001 | Admin 2 attempts final removal | Denied; member and related records unchanged |
| REM-002 | Chief Admin removes a synthetic member with achievements and assigned artifacts | Operation succeeds |
| REM-003 | After removal, member authentication/authorization is revoked | Removed member cannot access NOVA modules or APIs |
| REM-004 | After removal, profile is absent from active rosters, member lists, and normal site modules | No active profile exposure |
| REM-005 | Achievements are annulled for active gameplay/recognition | They no longer count as active achievements; restricted audit/history is retained |
| REM-006 | Assigned artifacts are released for reassignment | No active assignment remains; historical assignment record is retained for admins |
| REM-007 | Audit record is written | Actor, target, timestamp, reason, and operation outcome are recorded; restricted to authorized admins |
| REM-008 | Same removal request is retried after success | Idempotent result; no duplicate audit side effects or corruption |
| REM-009 | Injected failure occurs at each stage of removal | Entire operation rolls back; no partial revocation, achievement annulment, or artifact release |
| REM-010 | Non-Chief Admin alters request actor/role fields | Server derives actor and role from trusted session; forged fields do not authorize removal |

## 4. Separate lifecycle cases — do not conflate

**Voluntary deactivation is not final removal.** Agreed intent: preserve identity, contributions, tasks, achievements, and artifact history; remove active roster access; allow reactivation. Whether historical achievements/contributions remain visible to other signed-in members is undecided. Keep that visibility out of acceptance tests until explicitly decided.

**Guest-to-member promotion** must be an administrator-controlled, audited role transition. A guest cannot self-promote by changing client data. Exact promotion workflow and which administrator level may approve it remain to be specified.

## 5. Test data and execution rules

Create synthetic records only:
- at least two members, two guests, one Admin 2, and one Chief Admin;
- one guest-visible artifact and one internal-only artifact;
- one assigned artifact, one unassigned artifact;
- nickname history, private game phone, join date, achievements, and contribution/event records;
- one member eligible for final removal.

For every denied case, verify both HTTP/API result and that no protected data was returned or mutated. For every allowed mutation, verify resulting state, audit trail, and retry behaviour. Run concurrency tests for nickname uniqueness and artifact assignment. Test database access policies and server endpoints independently of the frontend.

## 6. Platform comparison procedure

Run the same test IDs, synthetic fixtures, and expected outcomes on each disposable candidate environment:
1. Supabase + PostgreSQL.
2. Firebase SQL Connect + its supported server-side authorization path.

Record for each test: pass/fail/not implemented, evidence (request and response or query result), implementation complexity, and any platform-specific workaround. Do not score a platform as secure merely because a feature is not yet exposed in its UI.

Suggested decision weights (a project-specific evaluation model, not objective platform rankings): security 25%, operational reliability 20%, development simplicity 20%, maintenance 15%, cost 10%, growth potential 10%.

## 7. Explicit exclusions / unresolved decisions

Do not silently decide these while implementing:
- guest-to-guest profile visibility and guest profile field set;
- exact guest character/avatar customization;
- visibility of historical contributions and achievements after voluntary deactivation;
- final guest artifact catalogue size and unlock conditions;
- detailed field-by-field visibility for guest profiles.

No production data, production database, `main` branch, or public deployment is part of this test plan.
