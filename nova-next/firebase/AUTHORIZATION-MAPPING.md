# NOVA NEXT — Firestore authorization mapping

**Date:** 2026-12-24  
**Status:** design specification only; not implemented, deployed, or emulator-tested.  
**Governing architecture:** Firebase Authentication + Cloud Firestore + Cloud Storage + permission-checked HTTPS Cloud Functions.  
**Scope:** translate the approved participant and authorization rules into Firestore collections, access boundaries, server operations, and test gates.

## 1. Which architecture governs

The approved architecture decision is Firebase Authentication, Cloud Firestore, Cloud Storage, and server-verified Cloud Functions. Google Sheets remains a controlled import/export channel. The Supabase/PostgreSQL prototype is a reference only.

A separate comparison document explored Supabase and Firebase SQL Connect. That comparison is historical research, not a change to the approved Firestore direction. Firebase SQL Connect is a different product from Cloud Firestore and is not the selected target.

This document extends `firebase/DATA-MODEL.md`; it does not replace the domain model or claim that any service is provisioned.

## 2. Identity and authorization model

Firebase Authentication proves the caller's signed-in identity. It does not prove NOVA membership or administrator authority.

For every HTTPS Function:
1. Verify the Firebase ID token using the Admin SDK.
2. Read the caller's server-owned account and relationship records.
3. Resolve exactly one effective access class: guest, active NOVA member, Admin 2, or Chief Admin. An administrator may also have a member link.
4. Check lifecycle status and the exact permission for this operation.
5. Reject missing, revoked, ambiguous, or inconsistent records. Never accept role, member code, target owner, or permission from the request as authority.

Do not introduce a general client-editable `role` field. Do not use custom claims as the only source of truth for revocable NOVA membership or administrator grants: claims can remain stale until a token refresh. Custom claims may be an optimization only; every sensitive operation must verify current server-owned status.

## 3. Firestore collection map

The names below are proposed logical names. Preserve existing domain collections where they already match; do not duplicate profile records merely to create role-specific views.

| Collection / path | Document key | Purpose and access |
|---|---|---|
| `accounts/{uid}` | Firebase Auth UID | Internal account state and timestamps; server-managed only |
| `memberAccountLinks/{uid}` | Auth UID | Active/revoked link to one permanent member code; server-managed |
| `guestAccountLinks/{uid}` | Auth UID | Active/revoked link to one guest ID; server-managed |
| `adminGrants/{uid}` | Auth UID | Admin level, status, grant actor/time, revocation; server-managed |
| `adminGrants/{uid}/permissions/{permissionKey}` | Permission key | Explicit Admin 2 allow-list; Chief-only operations are never delegable |
| `members/{memberCode}` | Permanent member code | Durable member dossier and lifecycle; no anonymous/direct client reads |
| `members/{memberCode}/nicknames/{entryId}` | Immutable event ID | Current and historical nickname records; admin history access only |
| `members/{memberCode}/rankHistory/{entryId}` | Immutable event ID | Manual and historical rank decisions, reason, actor, source snapshot |
| `guestProfiles/{guestId}` | Stable guest ID | Separate guest profile; exact field set remains subject to approved guest-profile specification |
| `ranks/{rankCode}` | Stable rank code | Rank definitions and display order |
| `nicknameIndex/{normalizedNickname}` | Normalized nickname | Server-maintained uniqueness lookup to member code |
| `artifacts/{artifactId}` | Stable artifact ID | Catalogue metadata and guest-visibility state |
| `artifacts/{artifactId}/versions/{versionId}` | Immutable version ID | Catalogue snapshots and change reasons |
| `artifactAssignments/{assignmentId}` | Immutable assignment ID | Internal assignment state/history; never returned to guest/member clients |
| `guestArtifactCatalogue/{artifactId}` | Artifact ID | Deliberately curated, owner-free guest projection; server-managed |
| `memberAwards/{awardEventId}` | Immutable event ID | Grant/revoke and active recognition state |
| `contributions/{contributionId}` | Immutable event ID | Contribution facts and source provenance |
| `events/{eventId}` and `events/{eventId}/participants/{memberCode}` | Stable IDs | Event definitions and participation snapshots |
| `budgetEntries/{entryId}` | Immutable event ID | Restricted financial ledger facts |
| `importBatches/{batchId}` and `importBatches/{batchId}/rows/{rowKey}` | Batch and stable row keys | Admin-only preview, validation, reconciliation, commit, rollback |
| `sourceRecordIndex/{sourceKey}` | Deterministic source key | Import idempotency and duplicate prevention |
| `journalEntries/{slug}` | Stable slug | Public content only when explicitly published |
| `auditLog/{eventId}` | Immutable event ID | Restricted append-only record of privileged operations |

### Identity-link constraints

- A UID may have at most one active member link and at most one active guest link.
- An account must not simultaneously have active guest and member links unless an explicit, audited transition is approved.
- A member may have at most one active account link unless an account-recovery/multi-provider policy is approved.
- Admin grants are independent overlays. A member can also hold an admin grant.
- Guest-to-member promotion is a trusted administrative transition; it is not a client edit.
- Never rely on document IDs being secret or unguessable. Authorization must still deny direct reads and guessed IDs.

### Keep private fields separate

The member profile contains stable identity and general profile fields. Private values such as in-game phone, administrator contact method/value, and join date must be returned only in an owner-self or appropriately authorized admin response. If field-level rules are difficult to guarantee on a shared document, store these in a separate private document, for example `memberPrivate/{memberCode}`, accessible only through the verified server API.

Profile photo bytes belong in Cloud Storage, not Firestore. Store only a storage object path and metadata in a protected profile record. Storage authorization is a separate boundary and must be tested independently.

## 4. Access surfaces — never return base documents wholesale

All profile, artifact, and administrative reads are through narrow HTTPS Function responses. The browser must not query internal collections directly.

| Caller | Allowed response |
|---|---|
| Anonymous | No member or guest profiles; no internal artifacts or assignment data. Only explicitly public site content such as published journal entries. |
| Guest | Own guest profile only; curated guest artifact catalogue and details with no owner, member code, assignment ID/history, or internal notes. No member search/list/profile access. |
| Active NOVA member | Approved member directory and general member/guest profile fields; own private fields only; no other member's private fields or nickname history; internal artifact catalogue subject to approved visibility; no assignment history or owner metadata beyond an explicitly approved presentation field. |
| Admin 2 | Only operations and private fields covered by current explicit permission grants. Cannot execute final removal. |
| Chief Admin | Full defined administrative access, including final removal, with audit. |

The phrase “public member list” in older domain drafts must be interpreted as a member-facing authenticated projection, not anonymous/public internet access. No unauthenticated profile endpoint is permitted.

### Guest artifact projection

`guestArtifactCatalogue` is a separately curated projection. It contains only discovery fields approved for guests. It must never contain member code, owner nickname, member link, assignment ID, assignment date/history, private notes, or internal-only artifact metadata.

Do not build this projection by returning an assignment document and deleting a few fields in browser code. Build it on the trusted server side from approved source fields.

## 5. Firestore and Storage rules

### Firestore

Keep the current default-deny rule as the baseline:

- direct client reads: denied;
- direct client writes: denied;
- no broad authenticated read rule;
- no public collection exceptions until a specific use case, exact fields, and emulator tests are approved.

Firestore Rules do not automatically cascade from a parent document to subcollections. Every collection/subcollection must remain covered by the default-deny catch-all or receive its own narrowly reviewed rule. Firestore queries are not post-filtered by rules: a query must be authorized for all documents it could return.

Cloud Functions using the Admin SDK bypass Firestore Security Rules. Therefore each Function must independently verify the ID token, current role/link, permission, target lifecycle, input, and allowed state transition.

### Cloud Storage

- Profile photos are private and visible only in authenticated NOVA profile views to authorized signed-in users.
- Only administrators with the relevant permission may upload, replace, or remove profile photos.
- Validate file type, decoded image dimensions, size, and administrator authority on the trusted upload path.
- Correct orientation, resize/compress, and strip EXIF/GPS metadata before storing optimized output.
- Never treat an unguessable download URL as authorization.
- Test direct object URL access and Storage SDK access for anonymous, guest, member, Admin 2, and Chief Admin.

## 6. Required server operations

Every operation must derive the actor from the verified token. A client-supplied member code may be a target selector for an authorized admin operation, but it is never proof of authority.

| Function operation | Authorization | Required behavior |
|---|---|---|
| `getOwnProfile` | Guest or member with active link | Resolve own profile from UID; return only own approved private fields |
| `getMemberDirectory` / `getMemberProfile` | Active member or authorized admin | Return approved member-facing projection; reject guest/anonymous |
| `getGuestProfile` | Owner, active member, or authorized admin | Guest owner gets own projection; members/admins get approved field set; guest-to-guest denied |
| `listGuestArtifacts` / `getGuestArtifact` | Authenticated guest, member, or admin | Read only curated guest projection for guest; no owner/assignment metadata |
| `changeOwnNickname` | Active member; guest only after guest self-service rule is approved | Resolve own identity server-side; validate nickname; atomically update current nickname, index, history, and audit |
| `updateOwnPrivateFields` | Active owner | Allow only approved own fields (game phone and optional admin contact); reject status, join date, role, permissions, or another person's ID |
| `assignArtifact` / `transferArtifact` | Admin 2 with exact permission or Chief | Check artifact availability and permission; atomic claim/transfer; idempotency key; audit |
| `adminUpdateMember` | Admin with field-specific permission | Validate allowed fields and state transition; never accept client role/permission escalation |
| `promoteGuestToMember` | Await explicit approver workflow | Not implementable until approver level and transition rules are approved |
| `finalRemoveMember` | Chief Admin only | Revocation, removal from active projections, achievement annulment, assignment release, restricted audit; repeat-safe |
| `previewImport` / `commitImport` / `rollbackImport` | Admin with import permission | Preview and reconcile first; deterministic source keys; idempotent commit; auditable compensating rollback |

Do not expose a generic “update document” Function. Use narrow operation-specific functions and allow-lists.

## 7. Atomicity and final removal — important Firestore constraint

The product requirement is one administrative action with repeat-safe consequences. Firestore transactions/batches have finite operation limits; do not assume an arbitrary number of achievement, assignment, roster, and audit documents can always be changed in one unbounded transaction.

Before implementing final removal, inspect and define realistic maximum counts per member. If the complete mutation is guaranteed to fit within Firestore transaction limits, perform it in one transaction with all required reads before writes.

If the mutation can exceed those limits, use a durable server-owned removal operation with:
1. a small atomic transaction that verifies Chief Admin, marks the member as `removal_pending`, blocks all member access immediately, and creates one operation record;
2. idempotent server-side cleanup tasks that annul active achievements, release assignments, remove active projections, and preserve restricted history;
3. a final state transition to `removed` only after every cleanup task is verified;
4. a retry/reconciliation worker and restricted audit trail.

In that second design, the system must treat `removal_pending` as already inaccessible and absent from all active views. The UI must not report completion until cleanup is verified. This is an explicit implementation trade-off, not equivalent to a single database transaction; it requires approval if the product requirement insists on strict all-or-nothing rollback rather than an immediately blocked, resumable workflow.

Never implement removal as independent browser requests. Never hard-delete all historical evidence by default. Voluntary deactivation remains a separate reversible lifecycle.

## 8. Nickname and artifact consistency

### Nickname change

Use a trusted server transaction:
- resolve the member from the verified UID link;
- normalize and validate the proposed nickname;
- reserve the normalized value in `nicknameIndex`;
- close the previous current nickname and append immutable history;
- update the current nickname on the member record;
- append one audit event.

The transaction must detect a nickname already owned by another member. Concurrent claims must result in at most one success. A retry with the same idempotency key must not create duplicate history entries.

### Artifact assignment

Use a trusted server transaction:
- verify the current admin grant and `artifacts.manage` permission;
- read the artifact and active assignment state;
- create or update one active assignment only if available/allowed;
- append one audit event and an idempotency record.

The guest projection remains unchanged by internal assignment ownership.

## 9. Unresolved decisions — deliberately not guessed

Do not implement these until the user approves the product rules:
- final guest profile field list and guest avatar customization;
- whether guests may change their own nickname or private fields;
- guest-to-member promotion approver level and exact transition;
- guest catalogue size and unlock conditions;
- visibility of historical contributions/achievements after voluntary deactivation;
- exact field-by-field visibility for guest profiles and member-facing guest profiles;
- whether multiple Chief Admins are allowed and how Chief authority is recovered;
- account relinking and multi-provider recovery policy;
- retention period for raw import rows and restricted audit history.

The already approved participant rules remain binding: guests cannot see NOVA member profiles; guests can explore only the curated owner-free artifact catalogue; active members can view approved guest profiles; private contact/game phone/join date are not exposed to other participants; profile photos are administrator-managed and private.

## 10. Acceptance tests before implementation is considered complete

Run against Firebase Emulator Suite with synthetic fixtures only. Test Functions, Firestore direct access, and Storage direct access separately.

- Anonymous cannot read member, guest, private, assignment, admin, import, or audit documents.
- Guest cannot enumerate members or fetch a member by guessed code; can read only own guest profile and curated artifact projection.
- Guest cannot read another guest profile or internal artifact/assignment details.
- Member can read approved member/guest projections but not another person's private fields, nickname history, or assignment history.
- Member can update only their own allowed private fields and nickname; another member's ID in the payload does not change the target.
- Forged `role`, `isAdmin`, `memberCode`, or permission fields never grant authority.
- Admin 2 cannot execute Chief-only final removal, including direct Function calls.
- Revoked membership/admin grants invalidate access even if an old ID token remains otherwise valid.
- Concurrent nickname claims and artifact assignments cannot create duplicates.
- Retries do not duplicate nickname history, assignments, audit side effects, or import rows.
- Final removal prevents access immediately and completes all cleanup according to the approved transaction/workflow design.
- Storage direct URLs and API calls enforce the same profile-photo access boundary.

No Firebase project, collection, Function, Storage object, emulator test, real participant data, production branch, or deployment is created by this document.
