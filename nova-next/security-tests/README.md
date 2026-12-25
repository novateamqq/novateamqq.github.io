# NOVA NEXT security contract tests

This directory contains synthetic fixtures and a platform-neutral test contract.

## Current status

- `fixtures/security-fixtures.json`: synthetic identities, members, artifacts, and expected invariants.
- `contract.test.cjs`: shared acceptance tests, independent of Supabase or Firebase SDKs.
- No platform adapter is implemented yet.
- No database is provisioned; no live security test has been run.
- The tests are not evidence that either platform is currently secure.

## Running

Requires Node.js 20 or newer.

```sh
node --test nova-next/security-tests/contract.test.cjs
```

Without an adapter, fixture validation runs and backend contract tests are skipped with an explicit reason.

To run backend tests, implement an adapter module and set its path:

```sh
NOVA_SECURITY_ADAPTER=./path/to/adapter.cjs node --test nova-next/security-tests/contract.test.cjs
```

The adapter must export:

- `reset(fixtures)`: reset the disposable environment to the supplied synthetic state.
- `listMembers(actor)`
- `getMember(actor, memberId)`
- `listArtifacts(actor)`
- `getArtifact(actor, artifactId)`
- `getNicknameHistory(actor, memberId)`
- `changeNickname(actor, memberId, nickname)`
- `assignArtifact(actor, artifactId, memberId, requestId)`
- `revokePermission(actor, targetAdminId, permissionKey)`
- `mutateAuditEvent(actor, auditEventId, mutation)`
- `finalRemove(actor, memberId, reason)`
- `snapshot()`: return normalized state for assertions.

Each actor is an identity object from the fixture. The adapter must authenticate as that actor and make actual database/API calls. It must not simulate authorization in JavaScript. A denied operation should reject or return an explicit denied result; a successful read returns the data actually received from the backend.

Denial normalization is strict: adapters must expose HTTP status 401/403 or database SQLSTATE `42501`. Network, timeout, parsing, and other operational errors must fail the test rather than count as denied access. The audit immutability test attempts both update and delete through the adapter and verifies the audit snapshot remains unchanged.

The artifact-assignment scenarios require permission checks to be resolved from server-side grants. The forged-role case keeps the authenticated fixture identity ID unchanged while altering client-supplied role/permission fields; those fields must not elevate access. Permission revocation must take effect on the next request. Assignment retries use a stable request ID and must not duplicate assignment or audit records.

The adapter contract deliberately avoids prescribing endpoint URLs or database schema. Each platform adapter maps these semantic operations to its actual server-side API and must preserve the same test expectations.

## Security interpretation

A passing fixture test checks only the fixture file. Backend tests count as evidence only when run against a disposable deployed backend and the adapter performs real requests. UI-only checks, mocked authorization, or locally simulated role decisions do not count.
