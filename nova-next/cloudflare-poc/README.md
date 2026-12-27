# NOVA NEXT — local Cloudflare proof of concept

**Status:** initial local scaffold; not deployed, not production-ready, and not a final backend decision.

## Hard safety boundaries

- No bank card, payment method, billing profile, or paid account.
- Do not run a remote deploy command.
- Do not create a Cloudflare account or remote D1 database as part of this local step.
- Use synthetic test identities and data only.
- Do not connect production pages, Google Sheets, real participant data, Firebase Firestore, or production `main`.
- If any setup flow asks for payment details, stop.

## What this scaffold does

- Defines a local Worker entry point.
- Defines a minimal local D1 identity mapping schema.
- Verifies Firebase ID tokens server-side using Google's signing keys and the Firebase project issuer/audience.
- Resolves the verified Firebase UID to a NOVA-owned account record in D1.
- Never accepts role, permission, or member ID from request-body data.
- Exposes only `GET /health` and authenticated `GET /api/me`.

The NOVA role and permanent `member_id` are stored in D1, not trusted from Firebase client metadata. An authenticated Firebase user with no NOVA account mapping is not automatically made a member.

## Prerequisites

- Node.js 20 or newer.
- npm.
- Wrangler is installed from the package manifest during `npm install`.

No provider account is needed for the local Worker/D1 scaffold and its unit tests. A real Firebase ID-token verification test requires a disposable Firebase Authentication project on a no-payment plan; do not create it until the signup flow has been checked for payment prompts.

## Local commands

From this directory:

```sh
npm install
npm test
npm run db:migrate:local
npm run dev
```

The D1 database is local. Do not use `wrangler deploy`, `wrangler d1 create`, or remote migration commands in this proof-of-concept stage.

## Current limitations

- The test suite checks route behavior and that authentication is required before database access. It does not yet prove a real Firebase token is accepted or forged/expired tokens are rejected.
- No Firebase project ID is configured.
- No D1 local migration has been run yet.
- No quest progress, answer checking, rewards, guest-progress linking, or backup/restore code exists yet.
- The Worker has no public CORS policy because browser integration is not in this step.
- Account linking and all account/role creation are intentionally absent; they must be performed by trusted server-side administrative workflows in a later step.
