# NOVA NEXT — architecture decision

**Date:** 2026-12-24  
**Status:** platform decision reopened for comparative evaluation; no backend is currently selected or approved for implementation.  
**Branch:** `nova-next/rebuild-base-2026-12-22`

## 1. Decision boundary

The previous 2026-12-22 decision naming Firebase Authentication + Cloud Firestore + Cloud Storage + Cloud Functions is superseded as a final platform choice. It remains a candidate design, not a governing architecture.

The active candidates are:

1. **Supabase + PostgreSQL** — reuse and repair the existing SQL/admin prototype.
2. **Firebase SQL Connect + Cloud SQL for PostgreSQL** — relational PostgreSQL with Firebase Auth and SQL Connect.
3. **Firebase Authentication + Cloud Firestore + Cloud Storage + server-verified Cloud Functions** — document database with trusted server operations.
4. **Cloudflare Workers + D1** — server-side Worker API with a SQLite-based relational database and separately selected authentication/session solution.

No candidate may be described as selected until the same product scenarios, security contract, operational requirements, and cost assumptions have been compared. The comparison must consider a minimal secure implementation, not just demo speed.

Google Sheets is intended as a controlled import/export channel rather than the permanent runtime source, but the implementation path remains subject to the platform decision. The old NOVA CSV feeds remain a frozen migration source until import reconciliation and acceptance are complete. Do not modify the production CSV parser without a demonstrated defect and a separately tested change.

## 2. Approved product and data principles

- Every NOVA member receives a permanent, unique member code. Nicknames are mutable labels and historical aliases, never the primary identity.
- Guests are separate registered contacts/friends, not NOVA members; authentication alone does not grant membership.
- Member and guest profiles are private from unauthenticated visitors. Guests cannot retrieve member profiles, including by guessed IDs or direct API/database requests.
- Guests may explore only a deliberately curated subset of artifacts, without owner identity or private assignment data.
- Preserve the original 36 artifact records and 35 legacy assignments exactly as migration input. Keep AR-28 unassigned unless its intent is established.
- Model current rank, manually assigned rank, and historical rank-at-time as distinct facts.
- Keep monetary contributions separate from non-monetary contributions; never invent currency conversions or points.
- Preserve raw imported rows, source identifiers, import batch, timestamps, and reconciliation decisions so imports can be audited and corrected.
- Artifact catalogue records, versions/legends/properties, and member assignments must be independently editable by authorized administrators.
- Admin 2 permissions are explicit and limited. Chief Admin alone executes final removal.
- Voluntary deactivation is reversible and preserves history. Final removal is a distinct, audited, repeat-safe operation.

## 3. Common security and operation requirements

Every candidate must implement the same authorization contract in `AUTHORIZATION-MODEL.md` and pass the same synthetic test scenarios before it can be selected.

Critical scenarios:
1. Anonymous and guest callers cannot enumerate or retrieve member profiles, including by guessing an ID or calling a direct endpoint.
2. A participant can change only their own nickname; the old nickname, new nickname, and timestamp are preserved exactly once.
3. Admin 2 can assign an artifact only with the exact permission, but cannot remove a participant.
4. Chief Admin can initiate final removal through one administrative action.
5. Final removal revokes access, removes the participant from active modules, annuls active achievements, releases assigned artifacts, and records restricted audit evidence.
6. Retries, concurrent requests, and injected failures do not create duplicate or partially applied outcomes; if a platform requires a staged workflow rather than one transaction, its semantics and trade-offs must be evaluated explicitly.

Additional mandatory tests cover private fields, guest artifact projections, profile-photo delivery, role forgery, revoked grants, import idempotency, and rollback/reconciliation.

## 4. Current repository state — verified boundaries

- The root-level public site remains the frozen baseline from commit `398ca8424911eca040a7ae19abe3c2fcdc2647d4`.
- NOVA NEXT work is isolated on `nova-next/rebuild-base-2026-12-22`; production `main` and GitHub Pages deployment are out of scope.
- The repository contains a Supabase/PostgreSQL prototype and Firebase candidate scaffolding/design documents. Neither is a live NOVA backend.
- No real participant data may be connected while access rules, permissions, import reconciliation, backup, and rollback remain unverified.
- Existing test contracts and synthetic fixtures are design/test assets; skipped adapter tests are not evidence that a backend passes.
- No live database connection, backend credentials, or production deployment is authorized by this comparison.

## 5. Evaluation process

Evaluate all four candidates against the same logical data model, role matrix, six critical scenarios, and representative synthetic dataset. Record:
- security correctness at direct API and database access boundaries;
- transaction/atomicity and retry behavior;
- setup and implementation effort for a minimal secure vertical slice;
- operational reliability, backup/restore, observability, and recovery;
- maintenance burden and portability;
- realistic monthly cost at low, expected, and growth usage;
- whether $0 is possible without a payment card/billing account, whether overages can create charges, and what happens at quota exhaustion;
- for Workers + D1, Worker CPU time and D1 rows read/written; for Supabase, egress and inactivity-pause behavior.

Use current official vendor documentation for product limits and pricing. Mark estimates and unknowns explicitly; do not invent costs or assume free tiers cover production needs.

### Free-first constraint

The planning range is 100–1,000 participants and 10,000–50,000 visits/month. The primary budget target is $0/month at that workload. Treat free-tier eligibility as a gate before weighted scoring. Proposed weights among candidates that pass the gate: free-tier fit and billing risk 35%, security 25%, operational reliability/recovery 15%, ease of development 10%, maintenance 10%, growth potential 5%. The user has not yet confirmed whether a payment card/billing account is acceptable when the actual invoice remains $0; keep that question open. A candidate that requires a paid baseline is not suitable for the strict $0 target.

The comparison document `DATA-MODEL-PLATFORM-COMPARISON.md` is the active four-candidate, free-first evaluation framework. Candidate-specific mappings, including `firebase/AUTHORIZATION-MAPPING.md`, are design drafts only and do not govern the project until a platform is selected.

## 6. Release boundaries

- Do not modify `main`, production pages, or GitHub Pages deployment settings without explicit approval.
- Do not connect real participant data until the chosen platform passes the approved security tests and import/backup/rollback checks.
- Do not publish or deploy NOVA NEXT without separate approval.
- Do not treat `noindex` as access control.
