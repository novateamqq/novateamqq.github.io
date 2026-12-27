# NOVA NEXT — local Cloudflare proof of concept

**Status:** local proof of concept (PoC); not deployed and not production-ready. This branch is isolated from production `main`.

## Purpose and scope

This PoC tests a small server-side identity boundary for NOVA NEXT:

1. A client presents a Firebase Authentication ID token.
2. The Worker verifies the token signature, algorithm, Firebase project issuer/audience, and required time/identity claims.
3. The Worker checks the Firebase account's revocation boundary and disabled state through the Identity Toolkit account lookup endpoint.
4. The Worker resolves the verified Firebase UID to a NOVA account in D1.
5. The response uses the role and permanent `member_id` stored by NOVA, not values supplied by the client.

The Worker rejects tokens with missing or invalid `exp`, `iat`, or `auth_time`; future `iat` or `auth_time`; inconsistent authentication/issue times; or an empty/oversized `sub`. The Firebase account lookup compares the token's `auth_time` with the account's `validSince` boundary and rejects disabled or mismatched accounts.

If Firebase cannot confirm the current account/revocation state, the Worker fails closed and returns a service-unavailable response rather than accepting the token.

A valid Firebase identity without a linked NOVA account is not automatically a NOVA member. Suspended or closed NOVA accounts are rejected.

The current Worker exposes only:

- `GET /health` — reports whether local D1 and authentication configuration are present.
- `GET /api/me` — returns the linked NOVA account for a verified and current bearer token.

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
- Server-side Firebase ID-token signature verification using `jose` and Google's remote JWKS in the default Worker configuration.
- Explicit validation of Firebase `exp`, `iat`, `auth_time`, and `sub` claims in addition to issuer/audience checks.
- Firebase account status and token-revocation checks through `accounts:lookup` using the ID token and Firebase Web API key.
- Fail-closed behavior if the revocation lookup is unavailable or returns an unusable response.
- D1 lookup by the verified Firebase UID.
- Server-owned role and permanent `member_id`; request data cannot assign these values.
- Account-state checks for suspended and closed NOVA accounts.
- Automated tests using a locally generated RSA key pair and synthetic Firebase-style tokens. Tests inject the test JWKS and revocation responses; they do not contact Google's production signing-key service or a real Firebase project.

The schema enforces unique Firebase UIDs and member IDs, a guest/member ID constraint, and a foreign key for account permissions. The permissions table is only a schema foundation: the Worker does not yet resolve or enforce individual permissions.

## Firebase revocation-check design

The Worker calls Firebase Identity Toolkit `accounts:lookup` with the presented ID token. It checks that the returned account UID matches the verified token subject, that the account is not disabled, and that the token's `auth_time` is not earlier than the account's `validSince` timestamp.

This adds an external Firebase request to each authenticated `/api/me` request. If Firebase is unavailable, the endpoint fails closed with HTTP 503. This is a deliberate security/availability trade-off for the PoC; caching and production rate/latency behavior have not been designed or measured.

`FIREBASE_WEB_API_KEY` is a Firebase project configuration value used by the Identity Toolkit REST endpoint. The local Wrangler value is only a placeholder, not a real key. A real key must be configured only after the project/signup flow has been checked against the no-payment requirement and the key's API restrictions have been reviewed.

## Verification completed

The GitHub Actions workflow for this PoC branch runs local checks only. The latest verified CI result for the earlier implementation is documented in the commit history; the new claims/revocation implementation must pass its own CI run before it is considered verified.

The local tests use synthetic signing keys and mocked Firebase account lookup responses. They test the revocation boundary logic, but do **not** establish that a real Firebase project, real Google signing keys, or real user login works.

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

- The Firebase project ID and Web API key in `wrangler.toml` are placeholders; the D1 database ID is a local-only placeholder. No remote Cloudflare resources are configured.
- Tests use synthetic signing keys and mocked account lookup responses. Real Google/Firebase signing-key integration and a real Firebase login/revocation check have not been tested.
- The account lookup adds a Firebase network dependency to each authenticated request; latency, quotas, rate limits, and caching have not been evaluated.
- The `account_permissions` table exists, but there is no complete permission resolver or enforcement layer.
- Registration, trusted account linking, recovery, blocking/deletion workflows, and administrative controls are not implemented.
- Independent backup and restore procedures have not been implemented or tested.
- Production privacy/access-control review and browser integration (including an explicit CORS policy) remain future work.
- No quest progress, answer checking, rewards, guest-progress linking, or quest data model exists yet.

## Current boundary

Treat this repository path as an isolated technical PoC, not as a deployable NOVA NEXT backend. Do not connect it to production participants or services until the remaining authentication, authorization, lifecycle, privacy, and recovery work has been designed, implemented, and tested.
