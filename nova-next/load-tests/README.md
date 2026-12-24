# NOVA NEXT — synthetic load-test dataset

**Status:** test tooling only. No platform adapter, database, or live benchmark is connected.

## Why this is separate from security fixtures

`security-tests/fixtures/security-fixtures.json` is intentionally small and targets authorization edge cases. Keep it unchanged. This directory generates a larger, deterministic workload for storage, query, pagination, response-size, write, and restore tests.

## Generate

Requires Node.js 20+ and no third-party packages.

```sh
node nova-next/load-tests/generate-dataset.cjs ./tmp/nova-load 20261224
```

The generator writes JSON Lines files plus `manifest.json`. The same seed produces byte-identical data. Default seed: `20261224`. Output is written to an untracked local folder by default (`./nova-next-load-dataset`); do not commit generated data. You can pass a path in a temporary directory to keep it fully outside the repository.

## Dataset shape

| Collection | Records |
|---|---:|
| Members | 1,000 |
| Guests | 250 |
| Artifacts | 500 |
| Contributions | 5,000 |
| Artifact assignments | 2,500 |
| Events | 300 |
| Nickname history | 3,000 |
| Rank history | 1,500 |
| Audit log | 15,000 |
| **Total** | **29,050** |

Every record is synthetic. IDs use explicit `SIM`/test namespaces where applicable. Contact-like values are reserved fake values. The data is not a copy of the legacy NOVA catalogue, actual participants, or Google Sheets. Do not use it as migration input.

## Run the local tooling

Run the generator/runner unit checks (Node.js 20+):

```sh
node --test nova-next/load-tests/dataset.test.cjs nova-next/load-tests/disposable-target-guard.test.cjs nova-next/load-tests/runner.test.cjs
```

Generate a dataset and run a backend adapter only after one has been implemented for a disposable environment:

```sh
node nova-next/load-tests/generate-dataset.cjs ./tmp/nova-load 20261224
NOVA_ALLOW_DISPOSABLE_BACKEND=1 NOVA_DISPOSABLE_TARGET_FINGERPRINT=<sha256> NOVA_LOAD_ADAPTER=./path/to/adapter.cjs node nova-next/load-tests/run-benchmarks.cjs ./tmp/nova-load
```

Before any reset, the runner requires all of the following:
- explicit opt-in `NOVA_ALLOW_DISPOSABLE_BACKEND=1`;
- an adapter target descriptor with `environment: "disposable"`, endpoint, project ID, and database name;
- `NOVA_DISPOSABLE_TARGET_FINGERPRINT` matching the SHA-256 fingerprint of that exact normalized target;
- no obvious production marker in the target identity.

Adapter modules must be side-effect-free when imported. They must not connect, reset, or write until the runner has passed the guard and calls `reset()`. The guard is a fail-closed operational safeguard, not proof that a provider account is disposable: the person configuring the adapter must verify the project in the provider console. Provider-specific adapters must also independently reject known production project IDs/endpoints.

The runner currently measures the read-only baseline: own-profile reads, guest artifact pages, own contribution history, and admin search. Each paginated operation is measured separately at page sizes 20, 50, and 100; concurrency is configurable. Write/idempotency and failure-injection benchmarks are specified but not yet implemented. No adapter currently exists, so the runner cannot produce database measurements yet.

## Required benchmark scenarios

Run identical logical scenarios for each candidate only after a disposable adapter exists:

1. **Cold start:** first request after idle; record initialization and first-query latency.
2. **Member access:** authorized member opens own profile, another member's allowed profile, and private fields.
3. **Guest access:** guest loads a bounded curated artifact page; direct guessed member/profile IDs and internal artifacts are denied.
4. **Catalog pagination:** page sizes 20, 50, and 100; cursor pagination; no full-catalog response by default.
5. **Contribution history:** one member's bounded history (20/50 rows) and aggregate summary; no unbounded scan.
6. **Admin search:** indexed member lookup and paginated search.
7. **Writes:** nickname change with exactly one history event; contribution confirmation; artifact assignment; audit event.
8. **Retry/concurrency:** repeat the same idempotency key and race two conflicting assignments; no duplicate or partial state.
9. **Removal workflow:** inject failure between stages, retry, and verify the approved repeat-safe final state.
10. **Backup/restore:** export the full synthetic dataset, restore into a clean disposable environment, and compare normalized record counts and checksums.
11. **Burst:** ramp to the high planning scenario, then test a 10× daily burst. Record requests/sec and p50/p95/p99 latency, not just averages.
12. **Quota behavior:** record rows/documents read and written, CPU, egress, throttling, and error behavior. Verify that quota exhaustion fails closed and does not weaken authorization.

## Metrics to record

- API requests, requests/second, p50/p95/p99 latency, error rate.
- Database rows/documents read and written per operation.
- Response bytes and projected monthly egress.
- Worker CPU and subrequests where applicable.
- Cold-start and idle-resume behavior.
- Export size, restore duration, checksum equality, and recovery-point assumptions.
- Actual free-tier consumption and what happens at each quota boundary.

## Fair-comparison rules

- Same logical dataset, scenarios, page sizes, concurrency profile, and output projections for every platform.
- Use production-like indexes and server-side authorization. Do not benchmark mocked access control or browser-only filtering.
- Seed/reset disposable environments from generated files; never connect real participant accounts or production Google Sheets.
- Measure both normal and adversarial access attempts. Denials must be explicit; an empty array is not proof of denial.
- Separate platform setup/adapter code from measured request time; record implementation effort as a separate result.
- Do not compare a tuned candidate against an untuned one. Document each index, cache, and query.
- No platform winner can be declared from synthetic generation alone. A live adapter and repeatable runs are required.

## Current limitation

The repository has a security adapter contract and a read-only load-runner contract, but no load-test adapter for any candidate. This step adds a local target-identity guard; it does **not** create a backend, prove a cloud project is disposable, produce database performance measurements, or establish a platform winner.
