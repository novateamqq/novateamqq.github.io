# NOVA NEXT — architecture decision

**Date:** 2026-12-22  
**Status:** approved target architecture; implementation not yet provisioned

## 1. Source of truth

- Firebase / Cloud Firestore is the primary runtime database for NOVA NEXT.
- Google Sheets is used only for controlled import and export. It is not the permanent runtime source after a page is migrated.
- The old NOVA CSV feeds remain a frozen migration source until import reconciliation and acceptance are complete. Do not modify the production CSV parser without a demonstrated defect and a separately tested change.

## 2. Identity and domain data

- Every member receives a permanent, unique member code. Nicknames are mutable labels and historical aliases, never the primary identity.
- Preserve the original 36 artifact records and 35 legacy assignments exactly as migration input. Keep AR-28 unassigned unless its intent is established.
- Model current rank, manually assigned rank, and historical rank-at-time as distinct facts.
- Keep monetary contributions separate from non-monetary contributions; never invent currency conversions or points.
- Preserve raw imported rows, source identifiers, import batch, timestamps, and reconciliation decisions so that an import can be audited and corrected.
- Artifact catalogue records, their versions/legends/properties, and member assignments must be independently editable by authorized administrators.

## 3. Proposed Firebase security boundary

- Use Firebase Authentication for administrator identity.
- Route privileged reads and writes through HTTPS Cloud Functions. Verify each Firebase ID token on the server and apply explicit role/permission checks before performing a mutation.
- Use Firestore Security Rules to deny direct client writes by default. Expose only deliberately approved public fields and projections.
- Treat server authorization as mandatory: Admin SDK operations bypass Firestore Security Rules, so every privileged Cloud Function must independently validate identity, permission, input, and state transition.
- Test Security Rules and server functions with the Firebase Emulator Suite before creating or connecting a live project.
- Never place Firebase Admin SDK credentials, service-account private keys, or other server secrets in browser code or committed configuration.

## 4. Verified repository state at this decision

- The root-level public site remains the frozen baseline from commit `398ca8424911eca040a7ae19abe3c2fcdc2647d4`.
- Public-page integration scripts exist only in the separate working copy under `nova-next/site/`. CI verifies that removing only those declared script tags restores the baseline page bytes.
- CI run #34 passed all 50 tests and all configured legacy JavaScript syntax checks at commit `c9f2d953179524568d6355499a2ca96b10852e72`.
- The current branch contains a Supabase / PostgreSQL prototype (SQL migrations, Edge Function, and an admin interface using Supabase Auth). Repository documentation says it has not been provisioned or deployed; the database smoke tests have not been run.
- No Firebase project, Firebase configuration, Firestore rules, or Firebase Functions implementation is present in this branch at this point.
- The Supabase prototype is preserved as a reference snapshot in branch `backup/nova-next-2026-12-22-supabase-prototype`. It is not the approved runtime backend and must not be deployed as the final platform.
- No live database has been connected to the public pages. Do not describe the current prototype as having live NOVA data.

## 5. Migration sequence

1. Define and review the Firestore collections, document IDs, public projections, indexes, and permission model.
2. Add Firebase Emulator configuration, Firestore rules, and automated tests for anonymous, ordinary member, and administrator access.
3. Implement Cloud Functions for public projections and audited administrative operations. Verify Firebase ID tokens and enforce permissions server-side.
4. Migrate the browser data client and separate admin UI from Supabase Auth/API to Firebase Auth/Functions.
5. Build import preview, stable-identity reconciliation, duplicate handling, idempotent commit, audit trail, backup, and rollback for the old Sheets/CSV data.
6. Seed and validate the 36 artifacts and 35 legacy assignments in the emulator before testing imported member data.
7. Connect the isolated `nova-next/site/` pages to the approved public API projections and verify visual/interaction parity on desktop, tablet, and mobile.
8. Only after tests and user review, consider a separately approved live Firebase project and migration.

## 6. Non-negotiable release boundaries

- Do not modify `main`, production pages, or GitHub Pages deployment settings without explicit approval.
- Do not connect real participant data until access rules, permission checks, import reconciliation, backup, and rollback have been tested.
- Do not make the admin interface discoverable in public navigation.
- Do not redesign the existing public site as part of the data-backend migration.
