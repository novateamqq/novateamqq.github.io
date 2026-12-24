# NOVA NEXT — Authorization Model

Date: 2026-12-24  
Status: design specification only; not implemented or runtime-tested.  
Purpose: define a platform-neutral authorization model before changing SQL, API routes, or Firebase rules.

## 1. Core design decision

Do not represent every person with one mutually exclusive `role` field.

Authentication answers **who signed in**. Server-owned relationship records answer **what that account is allowed to access**.

Use separate concepts:

1. **Account identity** — the authenticated account ID supplied by the identity provider.
2. **NOVA membership** — a server-owned link from an account to one NOVA member record, with a lifecycle status.
3. **Guest profile** — a separate server-owned profile for an external player. A guest account is not a NOVA member.
4. **Administrator grant** — a separate server-owned grant for Admin 2 or Chief Admin. It is an authority overlay, not a client-selectable account role.

A person may have a NOVA membership and an administrator grant at the same time. The server combines trusted grants; it never trusts role names, member IDs, or permission flags supplied by the browser.

## 2. Trusted identity resolution

For every request, the server must:

1. Validate the session/token with the identity provider.
2. Obtain the immutable authenticated account ID from that validated session.
3. Load that account's current membership link, guest link, and administrator grant from protected server-owned records.
4. Check lifecycle state and the exact permission required by the requested operation.
5. Deny by default if identity, role records, status, or permission checks are missing, inconsistent, or unavailable.

Never authorize from:
- request-body fields such as `role`, `is_member`, `is_admin`, `member_id`, or `permissions`;
- URL parameters, local storage, hidden UI controls, or profile text;
- an old token alone when the account has since been disabled, removed, or had its grant revoked.

Authentication alone does not imply NOVA membership.

## 3. Access classes and lifecycle

### Anonymous
No authenticated account. No NOVA member profiles, guest profiles, private records, or artifact ownership data.

### Guest
Authenticated external player linked to a guest profile. May:
- read their own guest profile;
- explore only the curated guest-visible artifact projection;
- use only explicitly approved guest self-service operations.

May not:
- enumerate or fetch NOVA member profiles;
- retrieve internal-only artifacts;
- see artifact owner identity or assignment history;
- assign, transfer, edit, or delete artifacts;
- gain member or administrator access by changing client data.

Guest-to-guest visibility and the final guest profile field set remain unresolved. Do not implement assumptions for these.

### NOVA member
Authenticated account linked to one active NOVA member record. May:
- read the approved member-facing profile projection for NOVA members;
- read and update only their own permitted fields;
- change only their own current nickname through a validated server operation;
- browse internal NOVA artifacts, subject to the final artifact visibility rules.

May not:
- enumerate data as an anonymous or guest account;
- read another member's private game phone, join date, or nickname history;
- read private artifact ownership/assignment history;
- assign or transfer artifacts;
- change another member's profile or nickname;
- execute administrator actions.

A temporarily inactive member retains their identity and history but loses active-member access until reactivated. Exact visibility of historic contributions and achievements to other members remains unresolved.

### Admin 2
An authenticated account with an active, server-issued Admin 2 grant. May perform only explicitly delegated operational permissions, such as member administration, rank changes, artifact assignment, contribution/event recording, and submitting a reasoned removal request.

Admin 2 cannot execute final member removal. A generic `is_admin` check is insufficient; every operation must check its specific permission.

### Chief Admin
An authenticated account with an active Chief Admin grant. Has the administrative permissions defined by the product and is the only class permitted to execute final member removal.

The Chief Admin grant must be revocable and auditable. A client cannot create or promote a Chief Admin.

## 4. Recommended logical records

These are logical entities, not a finalized SQL schema. Names may change per platform.

| Record | Purpose | Key constraints |
|---|---|---|
| Auth provider user | Verified sign-in identity | Provider owns authentication; app stores its immutable user ID |
| NOVA member | Member dossier and durable identity | Stable member ID; lifecycle status; no public-by-default flag |
| Member-account link | Connects account to member | One active account link per member unless a deliberate recovery workflow is approved |
| Guest profile | External player's separate profile | Not stored as a NOVA member |
| Guest-account link | Connects account to guest profile | Server-managed; no client self-promotion |
| Admin grant | Admin 2 / Chief Admin authority | Server-managed, active/revoked state, grant actor and timestamp |
| Admin permission set | Delegated operational actions | Explicit allow-list; Chief-only actions cannot be granted to Admin 2 |
| Audit event | Sensitive action history | Append-only to normal application roles; restricted reads |

Do not add a second source of truth for the same role. The identity provider authenticates accounts; the application database owns NOVA membership and administrator grants.

## 5. Resource projections

Authorization must be enforced on the server/database, not only in the interface.

- **Guest artifact projection:** only curated guest-enabled artifacts; must not contain member IDs, owner nicknames, assignment IDs, private assignment dates, or internal notes.
- **Member projection:** only fields approved for signed-in NOVA members; no private game phone, join date, or nickname history of another member.
- **Own-profile projection:** the account owner may receive their own approved private fields.
- **Admin projection:** private fields and nickname history only for administrators with the relevant permission.
- **Audit projection:** restricted to authorized administrators; never exposed through general member or guest routes.

A hidden or unlinked endpoint is not a security boundary. Direct table/view/API access must enforce the same contract.

## 6. Critical operations

### Own nickname change
The server derives the target member from the authenticated account link. The client does not choose a member ID. Validate nickname format and uniqueness inside the transaction. In the same transaction:
- close the current nickname record;
- create the new current nickname record;
- append an immutable history/audit event with actor and timestamp.

Only administrators may read nickname history. A member cannot edit or delete history.

### Artifact assignment
The server checks the specific artifact-management permission and locks or atomically claims the artifact. Concurrent attempts must not create duplicate active assignments. Guest-facing artifact responses remain owner-free even when an artifact is assigned internally.

### Final member removal
Only Chief Admin may invoke this operation. It must be one atomic, repeat-safe server-side transaction or an equivalent workflow with guaranteed all-or-nothing semantics. It must:
- revoke the member's account link/access;
- remove the member from active rosters and normal modules;
- annul active achievements for gameplay/recognition;
- release active artifact assignments;
- retain restricted historical records and an audit event.

Do not hard-delete all historical records. Voluntary deactivation is a different operation and must preserve achievements, contributions, tasks, and artifact history.

## 7. Existing prototype conflicts to resolve before implementation

The current Supabase SQL/API prototype is not compliant with this model:

- it grants anonymous access to public member projections and related member data;
- its public artifact-assignment projection exposes member code and current nickname;
- its authorization table currently models administrator grants only, not guest/member account links;
- the Edge API contains public member and dossier routes;
- guest/member-specific access and self-service nickname routes are not implemented;
- final Chief Admin removal is not implemented.

These are source-review findings only. No live database or deployed API was tested.

## 8. Decisions intentionally left open

Do not infer or implement these without user approval:
- guest-to-guest profile visibility;
- exact fields in guest profiles and which are visible to NOVA members;
- whether guests may change their nickname and which profile fields they may edit;
- final size and unlock rules for the curated guest artifact catalogue;
- visibility of historic contributions and achievements after voluntary deactivation;
- exact promotion approval workflow and which administrator level may approve guest-to-member promotion;
- whether one person may link multiple login providers or recover a member account through an admin-assisted process.

## 9. Implementation acceptance gate

Before this model is considered implemented:
1. Add server-owned member/guest links and admin grants.
2. Remove anonymous member/profile/assignment access from all database grants, RLS policies, views, and API routes.
3. Add explicit guest artifact projection without owner metadata.
4. Add own-profile and own-nickname operations with server-derived identity.
5. Enforce Admin 2 vs Chief Admin separation on every sensitive operation.
6. Implement atomic, idempotent Chief Admin removal.
7. Replace legacy public-profile smoke tests with the current security test contract.
8. Run the full test matrix against a disposable environment using synthetic data only.

No production data, production branch, or public deployment is part of this specification.
