# NOVA NEXT — backend feasibility assessment

**Date:** 2026-12-25  
**Status:** research assessment; recommendation is provisional; no backend selected or implemented.  
**Branch:** `nova-next/rebuild-base-2026-12-22`

## 1. Decision boundary

This assessment compares all four candidates already defined in `DATA-MODEL-PLATFORM-COMPARISON.md`:

1. Supabase + PostgreSQL
2. Firebase SQL Connect + Cloud SQL for PostgreSQL
3. Firebase Auth + Cloud Firestore + Cloud Functions
4. Cloudflare Workers + D1

The user’s planning range is approximately 100–1,000 participants and 10,000–50,000 visits/month. Visits are not equivalent to authenticated users, API requests, database reads, or writes. Peak bursts, API calls per visit, data scanned, images, and caching must be measured.

The primary cost goal is $0 recurring monthly spend if technically and operationally safe. Whether a payment card/billing account is acceptable even when the invoice remains $0 is still unresolved.

This document is not a platform selection, implementation authorization, or production-readiness claim.

## 2. Requirements that every candidate must satisfy

The backend must support:
- private member and guest profiles; no anonymous profile enumeration;
- account-to-member, account-to-guest, and administrator-grant links owned by the server;
- narrowly delegated Admin 2 permissions and Chief-Admin-only final removal;
- owner-free guest artifact projections;
- immutable identity, nickname/rank/contribution/artifact history and append-only audit;
- atomic or safely resumable operations, idempotent retries, and concurrency protection;
- server-side quiz/riddle answer evaluation and versioned activity attempts;
- game-connected integrations as an optional parallel path, while NOVA-native activity remains usable without the game;
- controlled Google Sheets import/export, not Sheets as runtime source;
- tested backup, restore, and recovery before real participant data.

A candidate fails if any of these controls exists only in the browser.

## 3. Candidate-by-candidate assessment

### A. Supabase + PostgreSQL

**Fit:** Very strong for NOVA’s relational domain.

**Advantages**
- PostgreSQL directly models stable member IDs, nickname history, ranks, artifacts, assignments, contributions, events, and audit.
- Transactions, foreign keys, uniqueness constraints, and database functions fit critical multi-record operations.
- PostgreSQL Row Level Security can enforce access at the database boundary, including direct Data API access, when grants, policies, views, and functions are correctly configured.
- The current NOVA SQL prototype and most of the relational model are reusable as design input; existing security defects must be repaired rather than carried forward.
- Local Supabase/PostgreSQL development is a plausible route to a disposable test environment without provisioning a hosted project.

**Risks**
- RLS is not automatic security. Grants and policies are separate checks; exposed views and privileged functions can still leak data.
- The current prototype is known to have overly broad anonymous projections/grants and must not be used with real data.
- Free projects can pause after a week of low activity; Free has no automatic backups. Supabase says a few daily database requests are usually enough to avoid pausing, but this is not a guarantee.
- The current published Pro baseline is $25/month before extra usage/add-ons. That is the more dependable always-on option, not a $0 guarantee.

**Assessment:** Best database and authorization fit; good development fit. Weakness is predictable always-on operation and recovery at strict $0.

### B. Firebase SQL Connect + Cloud SQL for PostgreSQL

**Fit:** Strong relational fit, but a less compelling cost/complexity fit.

**Advantages**
- Retains PostgreSQL constraints and transactions.
- SQL Connect supports operation-level authorization directives; operations default to `NO_ACCESS` when no `@auth` directive is specified.
- Authorization checks can consult database-backed roles and conditions; the system can keep fine-grained authorization close to the data.
- Generated typed client operations may reduce some hand-written client API work.

**Risks**
- It combines Firebase Auth, SQL Connect connectors/operations, Cloud SQL, and Google Cloud IAM. This is more moving parts than plain PostgreSQL/Supabase.
- SQL Connect operation quotas are not the whole database cost. Cloud SQL is billed separately.
- Current official pricing states that Blaze includes the first 250,000 client operations/month at no operation charge, then $0.90 per million; Cloud SQL pricing starts at $9.37/month depending on region/configuration. The three-month trial is temporary and requires billing setup.
- A billing-linked, separately billed database does not satisfy a strict $0 recurring requirement after trial.

**Assessment:** Technically credible, but not a finalist for a strict $0/month deployment. Reconsider only if the Google ecosystem or SQL Connect workflow offers a measured development advantage and the user accepts ongoing Cloud SQL cost.

### C. Firebase Auth + Cloud Firestore + Cloud Functions

**Fit:** Feasible, but requires reshaping NOVA’s relational model.

**Advantages**
- Integrated Firebase Auth, Firestore, Functions, and Storage ecosystem.
- Guest-safe artifact projections can be stored as separate documents rather than derived from internal assignment records.
- Security Rules can protect direct client SDK access.
- Local Emulator Suite can test Authentication, Firestore, Security Rules, and supported Functions workflows without touching production resources when using a demo project.

**Risks**
- NOVA has many relational constraints: unique current nicknames, assignment exclusivity, immutable histories, import reconciliation, and multi-record lifecycle operations. These require deliberate document/index design and often denormalization.
- Firestore server/Admin SDK bypasses Security Rules. Every trusted server function must independently verify the caller, current grant, permission, input, and state transition; IAM must protect server credentials.
- Multi-document atomic operations have limits. Final removal may require a durable staged workflow if the affected records exceed one bounded transaction.
- Read/write/index patterns can make cost hard to estimate from visit counts alone.
- Emulator results do not prove production performance or security.

**Assessment:** Possible, but not the simplest fit for the current NOVA data model. Do not choose it merely because Firebase is familiar or because a default-deny rules file already exists.

### D. Cloudflare Workers + D1

**Fit:** Strongest apparent free-tier opportunity; higher application-security implementation burden.

**Advantages**
- Workers Free currently allows 100,000 requests/day and D1 Free includes 5 million rows read/day, 100,000 rows written/day, and 5 GB total storage.
- D1 charges by usage and storage, with scale-to-zero; there is no compute-hour charge while idle.
- At 10,000–50,000 monthly visits (roughly 333–1,667 visits/day on average), the published request/read/write quotas appear generous enough for a small community, subject to actual API-call patterns and peak traffic.
- D1 supports SQL tables, indexes, foreign keys, and atomic `batch()` operations. A failed statement causes the batch to roll back.
- The Worker can provide one explicit server-side API boundary, with the database binding never exposed to the browser.

**Risks**
- D1 is SQLite, not PostgreSQL. The existing PostgreSQL schema cannot be copied unchanged: PL/pgSQL functions/triggers, `jsonb`, UUID generation, timestamp behavior, and other PostgreSQL-specific constructs need deliberate conversion and tests.
- D1 does not provide PostgreSQL-style Row Level Security. Every protected request must pass through a Worker that validates the session, resolves current server-owned links/grants, checks the exact permission, validates input, and returns an allow-listed projection.
- Cloudflare does not supply an integrated first-party user-authentication system equivalent to Supabase Auth. A separate identity/session provider or carefully designed authentication layer is required. Password storage and session handling must not be improvised.
- Each individual D1 database is single-threaded. It queues concurrent work and can return overload errors if the queue fills. Queries must be indexed and bounded; batch operations help reduce overhead.
- Workers Free has a 10 ms CPU-time limit per request. Authentication, cryptographic work, import reconciliation, and complex operations must be measured.
- Backup/export/restore and recovery must be tested before any real participant data is used.

**Assessment:** Best apparent fit for the $0 usage goal at NOVA’s estimated scale, but not yet proven easiest or safest overall. It is a finalist only if the vertical-slice test proves the Worker authorization layer, identity provider, transaction behavior, and recovery procedures.

## 4. Comparative decision matrix

| Criterion | Supabase/PostgreSQL | SQL Connect/Cloud SQL | Firestore | Workers/D1 |
|---|---|---|---|---|
| Fit with current relational data | Very strong | Very strong | Moderate; requires document modeling | Strong, but SQLite conversion required |
| Fine-grained data authorization | Strong via RLS + grants; configuration-sensitive | Strong operation-level directives + DB checks | Rules for clients; server code must re-authorize | Entirely Worker-enforced; no database RLS |
| Atomic relational operations | Strong | Strong | Strong for bounded transactions; model-dependent | Strong bounded batch; SQLite/D1-specific |
| Identity included in platform | Yes, Supabase Auth | Firebase Auth | Firebase Auth | No equivalent first-party integrated identity |
| $0 recurring potential | Possible with Free, but pause/backup caveats | No sustainable $0 database baseline after trial | Usage-based free quota possible; billing requirements apply to some services | Strongest apparent $0 usage potential |
| Operational simplicity for this project | Strong | Moderate | Moderate to low due data-model adaptation | Moderate to low due custom auth/authorization |
| Portability | High at PostgreSQL layer | High at PostgreSQL layer | Lower; document model and Firebase services | Medium; SQLite/Worker-specific layer |
| Current NOVA prototype reuse | Highest | Relational schema reusable; connector rewrite | Lowest | SQL model reusable only after conversion |

Qualitative ratings are based on architecture and current official documentation, not runtime measurements. No numeric winner is declared.

## 5. Provisional recommendation

Keep two finalists for a fair proof of concept:

1. **Cloudflare Workers + D1 — cost-first finalist.** It appears to offer the most headroom for $0 usage at the stated scale. Its main risk is not raw capacity; it is implementing and proving authentication, server-side authorization, and recovery without database-level RLS.
2. **Supabase + PostgreSQL — security/data-model-first finalist.** It is the most natural fit for NOVA’s relational data and has the clearest path to database-enforced access. Its free tier is useful for testing, but pause and backup limitations must be accepted or a paid plan budgeted for reliable hosted operation.

Do not select Firebase SQL Connect for the first prototype under a strict $0 recurring budget. Do not select Firestore unless a measured experiment demonstrates that its document model meaningfully simplifies NOVA enough to justify the migration and authorization complexity.

This is a shortlist, not a final backend decision. The final choice must be made after the same synthetic vertical slice is built and tested on both finalists.

## 6. Required fair proof-of-concept

Use synthetic records only. Implement the same small slice on both finalists:

- sign-in and server-verified account identity;
- account-to-member, account-to-guest, and Admin 2/Chief Admin grant resolution;
- anonymous denial for every member/guest profile endpoint;
- guest-only owner-free artifact projection;
- member directory projection and own-profile private fields;
- own nickname change with uniqueness and exactly-once history;
- Admin 2 artifact assignment allowed only with the exact grant;
- Admin 2 final-removal attempt denied, including direct API calls;
- Chief Admin final-removal workflow, with history retained and audit appended;
- one published quiz and one riddle, server-side answer validation, versioned attempts, and duplicate-submit protection;
- append-only audit and basic export/restore drill.

Run the same allow/deny tests, direct API probes, forged identity tests, revoked-grant tests, concurrent requests, retry/failure injection, and backup/restore checks.

Measure:
- implementation effort and custom code;
- requests and database reads/writes per representative visit;
- CPU/runtime limits and peak concurrency;
- storage and egress;
- restore time and evidence of data integrity;
- exact account/card/billing requirements;
- failure behavior when a quota or provider is unavailable.

No candidate passes because it compiles or because its emulator starts. A finalist passes only when the common contract is tested against a disposable backend.

## 7. Decision still needed from the owner

The $0 gate has two distinct meanings. Before hosted experiments, confirm whether NOVA may use a provider that requires a payment card/billing account if the measured monthly invoice is expected to remain $0, or whether no billing account/card at all is acceptable. Until clarified, do not provision a paid-plan or billing-linked service.

No other product policy is changed by this assessment.

## 8. Current status and non-actions

- Completed: current official-documentation research for the four candidate architectures; static compatibility analysis against NOVA’s existing relational model and permission contract.
- Documented: comparative assessment, risks, shortlist, and common proof-of-concept protocol.
- Not completed: runtime tests, cost measurement with real workload, backend selection, identity-provider selection for D1.
- Not changed: application code, SQL schema, API routes, Firebase rules, production site, `main`, Google Sheets, participant data.
- Not provisioned: hosted projects, billing, databases, authentication providers, or deployments.

## 9. Official references checked on 2026-12-25

- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase database functions/security: https://supabase.com/docs/guides/database/functions
- Supabase pricing: https://supabase.com/pricing
- Supabase free-project pausing: https://supabase.com/docs/guides/platform/free-project-pausing
- Firebase SQL Connect authorization: https://firebase.google.com/docs/sql-connect/authorization-and-security
- Firebase SQL Connect pricing: https://firebase.google.com/docs/sql-connect/pricing
- Firestore security rules and server SDK behavior: https://firebase.google.com/docs/firestore/security/rules-conditions
- Firebase Local Emulator Suite: https://firebase.google.com/docs/emulator-suite
- Cloudflare D1 pricing: https://developers.cloudflare.com/d1/platform/pricing/
- Cloudflare D1 limits and concurrency: https://developers.cloudflare.com/d1/platform/limits/
- Cloudflare D1 transactions/batch: https://developers.cloudflare.com/d1/worker-api/d1-database/
- Cloudflare D1 foreign keys: https://developers.cloudflare.com/d1/sql-api/foreign-keys/
