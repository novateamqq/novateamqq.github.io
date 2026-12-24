# NOVA NEXT — platform-neutral benchmark adapter contract

**Status:** interface specification only. No platform adapter is implemented or connected.

## Purpose

Every candidate must expose the same logical operations over the same generated dataset. The runner owns workload shape, iteration counts, concurrency, timing, and report format. Adapters may translate operations to platform-specific APIs, but must not change their meaning or silently add a cache available only to one candidate.

## Adapter module

Set `NOVA_LOAD_ADAPTER` to an absolute or working-directory-relative CommonJS module path. The module must export:

- `platform`: one of `supabase-postgres`, `firebase-firestore`, `firebase-sql-connect`, `cloudflare-d1`.
- `target`: a descriptor with `environment: "disposable"`, `endpoint`, `projectId`, and `databaseName`. The runner checks its exact SHA-256 fingerprint against `NOVA_DISPOSABLE_TARGET_FINGERPRINT` before calling reset.
- `reset({ datasetDir, seed })`: reset a disposable environment and load all generated JSONL collections. Must independently refuse production/live environments.
- `actor(name)`: return a real authenticated test actor/session for `member`, `guest`, or `admin`. The `member` actor must map to synthetic member `NOVA-SIM-00001`; the guest actor must be a guest with no member privileges; the admin actor must have only the documented test-admin permissions.
- `getMemberProfile(actor, memberCode)`
- `listArtifacts(actor, { limit, cursor })`
- `listContributionHistory(actor, memberCode, { limit, cursor })`
- `searchMembers(actor, { query, limit, cursor })`
- `changeNickname(actor, memberCode, nickname, idempotencyKey)`
- `assignArtifact(actor, artifactId, memberCode, idempotencyKey)`
- `getUsageMetrics()`: return platform counters when available; omit unsupported metrics rather than inventing them.
- `close()`: release connections/resources after the run.

Adapter imports must be side-effect-free: do not connect, reset, or write until the runner invokes `reset()` after the target guard succeeds. Provider-specific adapters must independently validate their project/account identity. The shared guard reduces accidental risk; it cannot prove that a cloud account is disposable.

All methods must perform actual requests to the candidate backend. Do not implement authorization or data reads in local JavaScript as a simulation. Credentials must be test-only; never place service-role/admin secrets in browser code or commit them.

## Fixed workload

**Runner implementation status:** the current `run-benchmarks.cjs` implements the read-only baseline only. It measures profile reads, guest artifact pages, member contribution history, and admin search at page sizes 20, 50, and 100. The write methods below are part of the adapter contract for a later phase; they are not currently invoked or measured. Do not interpret the current report as a complete write/concurrency benchmark.

Runner defaults:
- 30 warm-up calls per read operation (excluded from latency statistics).
- 100 measured calls per read operation.
- page sizes: 20, 50, and 100 for each paginated read operation.
- concurrency: 1 for baseline, then 5 and 20 for contention runs.
- deterministic seed: 20261224.
- all timestamps and dataset contents come from the generated synthetic fixture.

Operations:
1. Member profile read: authenticated member reads their own profile.
2. Artifact catalogue: guest reads the curated public subset; member reads member-visible catalogue; use cursor pagination.
3. Contribution history: member reads their own latest 20/50 rows.
4. Admin member search: admin searches a known synthetic prefix and paginates.
5. Nickname update: use a unique synthetic nickname and idempotency key; verify exactly one history event.
6. Artifact assignment: assign a free synthetic artifact to a synthetic member; repeat the same idempotency key and verify no duplicate assignment.

The runner does not measure final removal in the performance loop. That is a correctness/failure-injection scenario and belongs in the security/transaction contract suite.

## Required output

Each operation reports count, errors, p50, p95, p99, min, max, and mean latency in milliseconds. Report platform identifier, seed, dataset record count, timestamp, concurrency, page size, and run duration. Include provider usage counters where available.

A run with any unexpected error is not a clean performance result. A run without usage counters is still useful for latency, but must mark those counters unavailable.

## Fairness and safety

- Same dataset bytes, seed, logical actor privileges, projections, page sizes, concurrency, and run counts for all candidates.
- Use disposable projects/databases only. Runner requires explicit opt-in and an exact target fingerprint before reset; adapters must independently reject production/live targets.
- No real NOVA participant identities, Google Sheets feeds, production API keys, or production branches.
- Run each platform at least three times; report median run-level metrics and variance. Do not compare a single lucky run.
- Record index definitions, cache policy, region, runtime, and plan/quota tier.
- A platform may not be declared winner from the runner's synthetic latency alone; security, recovery, cost, and implementation burden remain separate decision gates.
