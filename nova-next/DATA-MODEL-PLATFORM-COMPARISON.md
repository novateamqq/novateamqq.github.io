# NOVA NEXT — data model and platform comparison

**Date:** 2026-12-24  
**Status:** active three-way comparison; no platform selected; not implemented, deployed, or runtime-tested.  
**Branch:** `nova-next/rebuild-base-2026-12-22`

## 1. Purpose and decision boundary

Compare three genuinely different backend approaches for the same NOVA NEXT product and security contract:

1. **Supabase + PostgreSQL**
2. **Firebase SQL Connect + Cloud SQL for PostgreSQL**
3. **Firebase Authentication + Cloud Firestore + Cloud Storage + Cloud Functions**

Do not treat Firestore as the approved target. The earlier architecture decision that selected Firestore has been reopened. Candidate-specific documents are hypotheses/design mappings, not governing instructions.

The goal is to identify the simplest platform that can be made secure, reliable, maintainable, and affordable for NOVA NEXT—not the platform with the shortest demo or the most familiar branding.

## 2. Fixed product contract

All candidates must implement the same rules:

- Anonymous visitors cannot read, enumerate, search, or retrieve member or guest profiles.
- Guests are registered contacts, not members. A guest can read only their own profile and a curated, owner-free subset of artifact details.
- Authenticated NOVA members can read approved member and guest profile projections. Private fields remain visible only to their owner and authorized administrators.
- Permanent member identity is independent of mutable nickname. A member can change only their own nickname; previous nickname, new nickname, and timestamp are preserved in admin history.
- Admin 2 can perform only explicitly granted operations, including artifact assignment where permitted; Admin 2 cannot execute final participant removal.
- Chief Admin alone can execute final removal.
- Final removal revokes access, removes the participant from active modules, annuls active achievements, releases assigned artifacts, and creates restricted audit evidence.
- Voluntary deactivation is separate, reversible, and preserves achievements/contributions/history.
- Retries and concurrent requests must not duplicate side effects or leave an unrecognized partial state.
- Google Sheets is a controlled import/export channel, not the permanent runtime source after migration. Import requires preview, validation, reconciliation, idempotent commit, audit, backup, and rollback.

The detailed product contract remains in `AUTHORIZATION-MODEL.md` and `PARTICIPANT-MODEL.md`.

## 3. Six common acceptance scenarios

| # | Scenario | Required outcome |
|---|---|---|
| 1 | Guest tries to retrieve a member profile using directory search, guessed ID, direct API, or database access | Denied at the trusted boundary; no profile data leaks |
| 2 | Member changes own nickname | Only own identity is changed; uniqueness enforced; history and audit append exactly once |
| 3 | Admin 2 assigns an artifact but attempts participant removal | Assignment succeeds only with exact grant; removal is denied even by direct operation call |
| 4 | Chief Admin removes a participant | One administrative action starts the authorized removal workflow |
| 5 | Participant has achievements and assigned artifacts at removal | Active achievements are annulled; artifacts are released; active views and access are revoked; restricted evidence remains |
| 6 | Requests are retried, concurrent, or fail midway | No duplicate side effects; atomic rollback or a clearly specified, durable, immediately access-blocking resumable workflow |

Also test private profile fields, photo access, forged role/member IDs, revoked grants, import duplicates, and recovery.

## 4. Candidate A — Supabase + PostgreSQL

**Core model:** relational PostgreSQL with Supabase Auth, Row Level Security (RLS), grants, SQL functions/RPC, and selected Edge Functions.

**Potential advantages**
- Existing NOVA NEXT prototype already uses PostgreSQL/Supabase patterns; more of it may be reusable.
- Relational constraints and transactions are a natural fit for nickname uniqueness, artifact assignment, audit records, and final removal.
- RLS can enforce row access at the database/API boundary when grants, policies, views, and functions are configured correctly.
- PostgreSQL data model is portable beyond Supabase.

**Risks and costs to verify**
- Current prototype has known over-broad anonymous policies/views and must be repaired, not merely hidden in the frontend.
- RLS, grants, views, and elevated SQL functions require a careful security review.
- Need verify backup/restore, operational limits, egress, compute sizing, and real monthly cost for the expected usage.
- Existing code reuse is not proof of security or lower total maintenance cost.

**Minimum experiment**
- Repair anonymous grants and RLS; implement trusted identity-to-member/guest/admin links.
- Implement own nickname mutation, artifact assignment, and final removal as narrow transactional database operations.
- Test direct REST/RPC/table access, not only the intended UI.

## 5. Candidate B — Firebase SQL Connect + Cloud SQL for PostgreSQL

**Core model:** PostgreSQL relational database, Firebase Authentication identity, SQL Connect operations/connectors, authorization directives/checks, Cloud SQL and Google Cloud IAM.

**Potential advantages**
- Retains relational constraints and PostgreSQL transaction semantics while integrating with Firebase Authentication.
- Declared operations and generated typed SDKs may reduce custom client API code.
- Database-backed authorization checks can express more than “signed in”; caller membership and permissions still need to be resolved.
- PostgreSQL data remains comparatively portable.

**Risks and costs to verify**
- Adds SQL Connect, Cloud SQL, connector definitions/generated SDKs, Firebase Auth, and IAM to the operational surface.
- Must prove all required role-specific projections and privileged mutations fit the connector model cleanly.
- IAM is not a substitute for per-participant authorization.
- Verify regional availability, quotas, pricing, connection behavior, backups, and operational responsibilities from current official documentation.

**Minimum experiment**
- Implement the same narrow operations as Candidate A through SQL Connect.
- Test every generated query/mutation with anonymous, guest, member, Admin 2, and Chief identities.
- Prove that final removal and retry semantics are correct, not just that a demo mutation succeeds.

## 6. Candidate C — Firebase Auth + Cloud Firestore + Cloud Functions

**Core model:** document database with Firebase Authentication, Firestore Security Rules, trusted Cloud Functions, and Cloud Storage for private profile images.

**Potential advantages**
- Firebase Auth, Firestore, Functions, and Storage form an integrated application stack.
- Document projections can make guest-safe artifact views explicit and avoid exposing relational assignment records.
- Server functions can centralize privileged operations and role checks.
- Firestore transactions/batches support atomic operations within documented limits; a larger removal may require a durable staged workflow.

**Risks and costs to verify**
- NOVA's relational facts (nickname uniqueness, assignment constraints, history, import reconciliation) need deliberate document/index design; uniqueness often requires deterministic index documents and transactions.
- Admin SDK operations bypass Firestore Security Rules, so every privileged Function must independently verify identity, current role, permission, input, and state transition.
- Multi-document transactions have finite limits; final removal may not fit as one transaction for all possible histories.
- Need evaluate query/index complexity, data duplication, consistency, backup/restore, emulator parity, and cost drivers such as reads/writes/storage/egress/functions.
- A Firestore-first design is not automatically simpler merely because it is inside Firebase.

**Minimum experiment**
- Use default-deny Firestore/Storage rules and trusted functions for all protected data.
- Implement deterministic nickname reservation, artifact assignment, and final removal with idempotency.
- Test direct client SDK access, guessed IDs, Storage URLs, function calls, transaction failures, and staged cleanup if required.

## 7. Weighted evaluation scorecard

Score each candidate from 1 (poor) to 5 (strong), but only after evidence is collected. Multiply by the weight; do not assign speculative scores now.

| Criterion | Weight | What counts as evidence |
|---|---:|---|
| Security | 25% | All critical access tests pass, including direct API/database/storage paths and forged identities |
| Operational reliability | 20% | Transactions/retries, backups, restore drill, observability, recovery, service limits |
| Ease of development | 20% | Time and complexity to build the same secure vertical slice; custom code and debugging |
| Maintenance | 15% | Number of moving parts, migration burden, clarity of permissions, testability |
| Cost | 10% | Current documented pricing plus realistic low/expected/growth usage estimates |
| Growth potential | 10% | Scaling headroom, query model, portability, future feature complexity |

**Scoring rule:** a candidate that fails a critical security or consistency test cannot win on price or development speed. Mark unsupported claims as “unknown”; do not silently convert unknowns into scores.

## 8. Fair experiment protocol

Use synthetic fixtures only:
- 2 NOVA members;
- 2 guests;
- 1 Admin 2;
- 1 Chief Admin;
- 2 artifacts (one guest-visible, one internal);
- representative nickname history, achievements, and artifact assignment history.

For each candidate:
1. Build only identity resolution, guest artifact projection, member directory, own nickname change, artifact assignment, and final removal.
2. Run the same contract tests and direct-access probes.
3. Inject failures and concurrent nickname/artifact claims.
4. Perform a backup/restore or documented recovery exercise.
5. Record elapsed setup/development time, custom code/functions, failing tests, maintenance notes, and monthly cost at three usage levels.
6. Use current official vendor docs for pricing, quotas, limits, transaction semantics, and backups.

Do not compare one candidate's polished prototype against another candidate's blank scaffold. Give each the same scope and time budget.

## 9. Current known state and boundaries

- Supabase/PostgreSQL exists as an unprovisioned prototype; it has known security gaps and is not approved for real data.
- Firebase/Firestore exists as design scaffolding and candidate mapping; it is not a live backend.
- Firebase SQL Connect has not been implemented for NOVA.
- No candidate has passed the common NOVA security contract against a live disposable environment.
- No real participant data, production database, credentials, or deployment is involved.
- Do not modify `main`, production pages, or GitHub Pages deployment settings.

## 10. Official technical references to verify during research

- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Firebase SQL Connect authorization and security: https://firebase.google.com/docs/sql-connect/authorization-and-security
- Firebase SQL Connect mutation transactions: https://firebase.google.com/docs/sql-connect/mutations-guide
- Firebase SQL Connect schemas/connectors: https://firebase.google.com/docs/sql-connect/manage-schemas-and-connectors
- Firebase SQL Connect services/databases: https://firebase.google.com/docs/sql-connect/manage-services-and-databases
- Cloud Firestore transactions and batched writes: https://firebase.google.com/docs/firestore/manage-data/transactions

---

This document is an active comparison framework, not a platform decision. No database, connector, API, production branch, or deployment is changed by this document.
