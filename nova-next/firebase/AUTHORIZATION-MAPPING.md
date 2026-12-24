# NOVA NEXT — Firestore candidate authorization mapping

**Date:** 2026-12-24  
**Status:** candidate-specific design draft only; not selected, implemented, deployed, or emulator-tested.  
**Candidate:** Firebase Authentication + Cloud Firestore + Cloud Storage + permission-checked HTTPS Cloud Functions.  
**Decision status:** the platform comparison remains open across Supabase + PostgreSQL, Firebase SQL Connect, and Firestore.

## 1. Scope and decision boundary

This file describes how NOVA NEXT's approved product authorization rules could be represented if Firestore is selected. It is not the governing architecture and must not be used as evidence that Firestore has been chosen.

The active comparison framework is `../DATA-MODEL-PLATFORM-COMPARISON.md`. The product authorization contract is platform-neutral and remains binding regardless of the eventual backend.

The earlier architecture decision naming Firestore as the approved target has been reopened. No candidate is selected until all three approaches are compared against the same scenarios, security tests, operational requirements, and realistic cost assumptions.

## 2. Candidate design notes

If Firestore is selected, Firebase Authentication proves the caller's signed-in identity; it does not prove NOVA membership or administrator authority.

For every privileged HTTPS Function:
1. Verify the Firebase ID token using the Admin SDK.
2. Read the caller's server-owned account and relationship records.
3. Resolve exactly one effective access class: guest, active NOVA member, Admin 2, or Chief Admin. An administrator may also have a member link.
4. Check lifecycle status and the exact permission for this operation.
5. Reject missing, revoked, ambiguous, or inconsistent records. Never accept role, member code, target owner, or permission from the request as authority.

Do not introduce a general client-editable `role` field. Do not use custom claims as the only source of truth for revocable NOVA membership or administrator grants.

## 3. Proposed Firestore collection map

These are candidate logical paths only. Their suitability must be compared with relational implementations before selection.

| Collection / path | Purpose |
|---|---|
| `accounts/{uid}` | Internal account state and timestamps; server-managed |
| `memberAccountLinks/{uid}` | Active/revoked link to permanent member code |
| `guestAccountLinks/{uid}` | Active/revoked link to guest ID |
| `adminGrants/{uid}` | Admin level, status, grant actor/time, revocation |
| `adminGrants/{uid}/permissions/{permissionKey}` | Explicit Admin 2 allow-list |
| `members/{memberCode}` | Durable member dossier and lifecycle |
| `members/{memberCode}/nicknames/{entryId}` | Immutable nickname history |
| `members/{memberCode}/rankHistory/{entryId}` | Manual and historical rank decisions |
| `guestProfiles/{guestId}` | Separate guest profile |
| `ranks/{rankCode}` | Rank definitions and display order |
| `nicknameIndex/{normalizedNickname}` | Server-maintained uniqueness lookup |
| `artifacts/{artifactId}` | Catalogue metadata and guest-visibility state |
| `artifacts/{artifactId}/versions/{versionId}` | Immutable catalogue snapshots |
| `artifactAssignments/{assignmentId}` | Internal assignment state/history |
| `guestArtifactCatalogue/{artifactId}` | Curated owner-free guest projection |
| `memberAwards/{awardEventId}` | Grant/revoke and active recognition state |
| `contributions/{contributionId}` | Contribution facts and source provenance |
| `events/{eventId}` | Event definitions and participation snapshots |
| `budgetEntries/{entryId}` | Restricted financial ledger facts |
| `importBatches/{batchId}` | Admin-only import workflow |
| `sourceRecordIndex/{sourceKey}` | Import idempotency and duplicate prevention |
| `journalEntries/{slug}` | Public content only when explicitly published |
| `auditLog/{eventId}` | Restricted append-only privileged-operation record |

## 4. Candidate enforcement approach

- Keep Firestore direct client reads and writes denied by default until narrow exceptions are justified and emulator-tested.
- Use narrow server-owned response projections; never return base documents wholesale.
- Build guest artifact views from approved fields on the trusted server, not by stripping owner data in browser code.
- Cloud Functions using the Admin SDK bypass Firestore Security Rules. Each Function must independently verify identity, current role/link, permission, target lifecycle, input, and allowed state transition.
- Storage photo access is a separate boundary and must be tested independently. An unguessable download URL is not authorization.
- Rules do not automatically cascade to subcollections; every path must be covered.
- Firestore queries are not post-filtered by rules; every possible returned document must be authorized.

## 5. Candidate operation notes

- **Own nickname change:** trusted server transaction resolves identity from UID, validates uniqueness, reserves normalized nickname, updates current value, appends immutable history and audit exactly once.
- **Artifact assignment:** trusted server transaction verifies current Admin 2 grant and exact permission, checks availability, records assignment and idempotency/audit state.
- **Final removal:** evaluate actual per-member record counts against Firestore transaction/batch limits. If one transaction cannot cover the full operation, compare a durable staged workflow that immediately blocks access and completes idempotent cleanup against the stricter all-or-nothing product requirement. This trade-off is not pre-approved.
- **Import:** preview, reconcile, deterministic source keys, idempotent commit, restricted audit, backup and rollback.

## 6. Required comparison tests

Use the same synthetic scenarios defined in `../DATA-MODEL-PLATFORM-COMPARISON.md`: guest profile retrieval denial; own nickname mutation/history; Admin 2 permission boundary; Chief-only final removal; achievement annulment/artifact release; retry/failure consistency.

Also test Firestore direct SDK access, guessed IDs, Storage access, forged claims, revoked grants, and emulator behavior. Passing a design review is not evidence of runtime security.

## 7. Candidate-specific risks and unknowns

- Document/index design for nickname uniqueness and assignment consistency.
- Transaction limits and whether final removal requires a staged workflow.
- Query/index complexity and denormalization consistency.
- Backup/restore, monitoring, cost drivers, regional availability, and operational recovery.
- Emulator coverage versus deployed service behavior.

These must be evaluated alongside the corresponding PostgreSQL and SQL Connect risks. No Firestore-specific choice is implied.

---

No Firebase project, collection, Function, Storage object, emulator test, real participant data, production branch, or deployment is created by this document.
