# NOVA NEXT Firebase foundation

This folder is the isolated Firebase workspace for the approved NOVA NEXT backend target. It is not connected to a live Firebase project and is not deployed.

## Included

- `firebase.json` configures only the Firestore rules/indexes and local Auth, Functions, Firestore, and Emulator UI ports.
- `firestore.rules` denies all direct client reads and writes by default.
- `firestore.indexes.json` starts empty; indexes will be added only with reviewed query requirements.

## Local emulator

Install the Firebase CLI locally, then run from this folder:

```sh
firebase emulators:start --only auth,firestore --project demo-nova-next
```

The `demo-` project ID keeps emulator work isolated from any live project. The Functions emulator port is reserved for the server API stage; no Function is implemented yet.

## Security boundary

The intended design is that browser clients call HTTPS Cloud Functions. The Functions must verify Firebase Authentication ID tokens and perform explicit role/permission checks before using the Admin SDK. Admin SDK access bypasses Firestore Security Rules, so the rules alone do not authorize server-side operations.

Do not add public Firestore reads or writes casually. Public data should be exposed through reviewed, minimal projections and tests. Never commit service-account private keys, Admin SDK credentials, production project IDs, or user data.

## Current limitation

These rules are a fail-closed starting point, not a completed permission model. They intentionally prevent even anonymous reads. Public projections and administrator operations remain unavailable until the Functions API and emulator tests are implemented.
