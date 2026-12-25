# NOVA NEXT Firebase candidate workspace

This folder contains a candidate Firebase implementation scaffold. It is **not** the selected or approved backend.

## Candidate contents

- `firebase.json` configures Firestore rules/indexes and local Auth, Functions, Firestore and Emulator UI ports.
- `firestore.rules` denies all direct client reads and writes by default.
- `firestore.indexes.json` starts empty; indexes should be added only after reviewed query requirements.

## Current platform decision

The earlier decision naming Firebase Authentication + Cloud Firestore + Cloud Storage + Cloud Functions as the target was reopened on 2026-12-24.

The active comparison includes:
1. Supabase + PostgreSQL;
2. Firebase SQL Connect + Cloud SQL for PostgreSQL;
3. Firebase Auth + Firestore + Cloud Functions;
4. Cloudflare Workers + D1.

No candidate is selected until the same product, security, workload, billing and recovery scenarios are evaluated. See `../ARCHITECTURE-DECISION.md` and `../DATA-MODEL-PLATFORM-COMPARISON.md`.

## Local emulator boundary

If this candidate is evaluated, run it only with synthetic data and a demo project ID, for example:

```sh
firebase emulators:start --only auth,firestore --project demo-nova-next
```

The Functions emulator port is reserved for a future server API; no production-ready Function is implemented here.

## Security boundary

The current default-deny rules are a fail-closed scaffold, not a completed permission model. If Firestore is selected:
- browser clients must not read internal collections directly by default;
- trusted server functions must verify Firebase Authentication tokens;
- each Function must independently resolve current membership/guest/admin links and exact permissions;
- Admin SDK operations bypass Firestore Security Rules, so Rules do not replace server authorization;
- Storage access must be separately authorized and tested;
- every query/path/subcollection must be covered by explicit rules and tests.

Never commit service-account private keys, Admin SDK credentials, production project IDs or participant data.

## Current limitation

No NOVA production collection, Function, Storage object, real participant dataset or deployed backend is connected by this scaffold. Local emulator results, if later obtained, will validate only the tested local behavior and will not establish hosted performance, billing or production readiness.
