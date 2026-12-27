# NOVA NEXT — local Cloudflare proof of concept

**Status:** local proof of concept (PoC); not deployed and not production-ready. This branch is isolated from production `main`.

## Purpose and scope

This PoC tests a small server-side identity boundary for NOVA NEXT:

1. A client presents a Firebase Authentication ID token.
2. The Worker verifies the token signature and Firebase project issuer/audience.
3. The Worker resolves the verified Firebase UID to a NOVA account in D1.
4. The response uses the role and permanent `member_id` stored by NOVA, not values supplied by the client.

A valid Firebase identity without a linked NOVA account is not automatically a NOVA member. Suspended or closed NOVA accounts are rejected.

The current Worker exposes only:

- `GET /health` — reports whether the local D1 binding and Firebase project configuration are present.
- `GET /api/me` — returns the linked NOVA account for a verified bearer token.

Unknown routes return 404. No account creation, account linking, role changes, permission-management, quest, or reward mutation endpoints exist yet.

## Hard safety boundaries

- Do not enter or attach a bank card, payment method, billing profile, or paid account.
- Do not create paid resources, even if an estimate says the cost should be zero.
- Do not run a remote deploy command or create a remote D1 database.
- Use synthetic identities and data only.
- Do not connect production pages, Google Sheets, real participant data, Firebase Firestore, or production `main`.
- If any setup or signup flow asks for payment details, stop.

## What is implemented

- A Cloudflare Worker entry point in `src/index.js`.
- A local D1 identity schema in `migrations/0001_identity_core.sql`.
- Server-side Firebase ID-token verification using `jose` and Google's remote JWKS in the default Worker configuration.
- D1 lookup by the verified Firebase UID.
- Server-owned role and permanent `member_id`; request data cannot assign these values.
- Account-state checks for suspended and closed accounts.
- Automated tests using a locally generated RSA key pair and synthetic Firebase-style tokens. Tests inject the test JWKS; they do not contact Google's production signing-key service.

The schema enforces unique Firebase UIDs and member IDs, a guest/member ID constraint, and a foreign key for account permissions. The permissions table is only a schema foundation: the Worker does not yet resolve or enforce individual permissions.

## Verification completed

The GitHub Actions workflow for this PoC branch runs local checks only. The latest audited run was:

- Workflow run: [52110692813](https://github.com/novateamqq/novateamqq.github.io/actions/runs/52110692813)
- Result: completed successfully.
- Automated tests: 10 passed, 0 failed.
- Local D1 migration: applied successfully.
- Local Worker smoke checks: `/health` and unauthenticated `/api/me` behaved as expected.
- Dependency audit reported 0 vulnerabilities for the packages installed in that run.

These results establish that the synthetic-token test path, local schema migration, and local smoke checks pass in CI. They do **not** establish that a real Firebase project or real user login works.

## Prerequisites

- Node.js 20 or newer.
- npm.

Wrangler is installed from the package manifest during `npm install`. No Cloudflare account is needed for the local Worker/D1 checks.

A real Firebase integration test would require a Firebase Authentication project. Do not create one until its signup and configuration flow has been checked for payment prompts. No real Firebase project or user token is currently configured or tested.

## Local commands

Run these commands from this directory:

```sh
npm install
npm test
npm run db:migrate:local
npm run dev
```

The D1 database is local. Do not use `wrangler deploy`, `wrangler d1 create`, or remote migration commands in this PoC stage.

## Known limitations and next work

- The Firebase project ID in `wrangler.toml` is a placeholder; the D1 database ID is a local-only placeholder. No remote Cloudflare resources are configured.
- Tests use synthetic signing keys. Real Google/Firebase signing-key integration and a real Firebase login have not been tested.
- Required-claim hardening is still needed. The current implementation does not yet require every relevant Firebase claim to be present.
- Firebase token revocation is not checked.
- The `account_permissions` table exists, but there is no complete permission resolver or enforcement layer.
- Registration, trusted account linking, recovery, blocking/deletion workflows, and administrative controls are not implemented.
- Independent backup and restore procedures have not been implemented or tested.
- Production privacy/access-control review and browser integration (including an explicit CORS policy) remain future work.
- No quest progress, answer checking, rewards, guest-progress linking, or quest data model exists yet.

## Current boundary

Treat this repository path as an isolated technical PoC, not as a deployable NOVA NEXT backend. Do not connect it to production participants or services until the remaining authentication, authorization, lifecycle, privacy, and recovery work has been designed, implemented, and tested.
