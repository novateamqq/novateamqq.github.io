# NOVA NEXT — Architecture Gap Register (2026-12-25)

**Branch:** `nova-next/rebuild-base-2026-12-22`  
**Audited commit:** `58cccc4bc632f7e5432e9429951422e24b62ad1f`  
**Scope:** static review of all 58 source/configuration files under `nova-next/` with extensions `.js`, `.mjs`, `.ts`, `.sql`, `.json`, and `.html`, plus the current product, authorization, security, game-independence and roadmap contracts.  
**Method:** source inspection and repository CI result review. No live backend, real game, participant data, production account or deployment was accessed. This is not a penetration test or a runtime integration test.

## Executive result

The repository contains a useful website compatibility copy, a Supabase/PostgreSQL administrative prototype, a legacy CSV adapter, a draft Firebase security scaffold, and documentation for the intended product architecture.

It is **not yet a complete or secure NOVA NEXT platform**. The largest blockers are:
1. SQL/API public-read behavior conflicts with the approved private-profile and guest-access contract.
2. The database does not yet implement the approved account-to-member / account-to-guest identity model.
3. The game-connected path is specified but no actual third-party game adapter or synchronization implementation was found.
4. NOVA-native activities exist only as client-side legacy expedition scripts; there is no reusable server-backed quiz/riddle engine or persistent attempt model.
5. Google Sheets CSV remains a live read source in several legacy pages, rather than being limited to controlled import/export.
6. The repository contains a Supabase implementation prototype and a separate Firebase deny-all scaffold while the final backend decision remains open.

No source files were changed in this audit.

## Findings

### F-01 — Anonymous member-profile access conflicts with the approved privacy contract

**Severity:** Critical  
**Evidence:**
- `database/001_core_schema.sql`: `nova_public_members` view (approximately lines 731–750) selects member code, current nickname, status, `joined_at`, public bio and current rank.
- The same SQL grants `anon` access to `nova_public_members` and direct column-level reads on member, nickname and rank-history tables (approximately lines 904–930).
- `supabase/functions/nova-api/index.ts`: `/public/members` and `/public/member-dossiers/:id` routes are handled by `publicRoute`; dispatch permits GET requests under `/public/` without calling `requirePermission` (approximately lines 115–176 and 646–659).
- `supabase/tests/001_rls_smoke.test.sql` explicitly expects anonymous users to read the public member view.

**Conflict:** The approved product and authorization contracts state that NOVA-member profiles are not public; anonymous users and guests must not enumerate or retrieve them.

**Required resolution:** Remove anonymous member/profile/dossier access from SQL grants, views and API routes. Add separate projections for authenticated NOVA members, self-profile access, guests and authorized administrators. Denial must be tested through both API and direct database access.

### F-02 — Public artifact assignments expose ownership identifiers

**Severity:** Critical  
**Evidence:**
- `database/001_core_schema.sql`: `nova_public_artifact_assignments` projects assignment information including the member link; anonymous SELECT is granted on the view and assignment columns (approximately lines 761 onward and 904–930).
- `supabase/functions/nova-api/index.ts`: `/public/artifact-assignments` is an unauthenticated GET route; dossier assembly also queries public assignments (approximately lines 136–176 and 215–217).
- The current data client exposes `getArtifactAssignments()` through that public route.

**Conflict:** Guests may see only a curated owner-free artifact catalogue. They must not receive member IDs, owner identity, assignment history or private assignment metadata.

**Required resolution:** Delete the public ownership projection. Create a separate guest-safe catalogue projection that cannot return owner, member, assignment or internal fields. Keep assignment details behind role-checked routes.

### F-03 — The public member projection includes a private join date

**Severity:** Critical  
**Evidence:** `nova_public_members` selects `m.joined_at`; direct anonymous column grants also include `joined_at`.

**Conflict:** The approved profile contract explicitly reserves the join date to the participant and authorized administrators.

**Required resolution:** Remove `joined_at` from all non-self/non-admin projections and anonymous grants. Add a regression test that checks the response schema, not just whether a private notes field is hidden.

### F-04 — Account identity, member identity and guest identity are not implemented as separate server-owned links

**Severity:** Critical  
**Evidence:**
- The inspected SQL schema creates `nova_members` and `nova_admin_users`, but no account-to-member link, guest profile or account-to-guest link tables were found.
- The current admin table models administrator grants, not the complete guest/member/admin authorization model.
- The API includes administrator permission checks but no member self-profile or own-nickname operation bound to a verified account-to-member link.

**Conflict:** `AUTHORIZATION-MODEL.md` requires identity-provider account ID, NOVA membership, guest profile and administrator grant to be separate concepts. Authentication alone must not imply membership.

**Required resolution:** Implement server-owned account links and lifecycle state. Derive a member or guest identity from the validated session on the server; never trust a browser-supplied member ID or role. Keep unresolved guest visibility and profile-field decisions configurable/TBD rather than inventing policy.

### F-05 — The game-connected participation path is documented but not implemented

**Severity:** High (product completeness; not evidence of a current runtime outage)  
**Evidence:** A static scan of all 58 source/configuration files found no explicit third-party game API endpoint, webhook, OAuth flow, game-specific player ID, game adapter, sync worker or external-game provenance model. The SQL schema contains an internal `games` contribution category and `game` event type; those are NOVA activity labels, not a third-party integration.

**Conflict:** The product contract correctly defines game-connected participation as a supported first-class path alongside NOVA-native participation. The codebase does not yet provide that path.

**Required resolution:** First define the actual supported game interfaces and allowed data exchange. Then implement an isolated adapter boundary, external-ID mapping, source/provenance, sync state, retry/idempotency and observable failure handling. Do not make NOVA authentication or permanent identity depend on the game. Do not remove the game path in the name of independence.

### F-06 — NOVA-native expeditions are client-side scripts, not a persistent activity platform

**Severity:** High (product completeness/security boundary)  
**Evidence:**
- `site/expedition-001.js` and `site/expedition-002.js` implement browser-side stages and answer handling.
- The scripts do not call the NOVA API or persist attempts/progress to a backend.
- The database schema has events and event participants, but no activity definitions, content versions, questions, attempts, responses or progress tables.
- No reusable quiz/riddle authoring or server-side answer-evaluation module was found.

**Conflict:** The product contract requires versioned activities, server-side evaluation, persisted attempts/progress and server-authoritative timing where enabled.

**Required resolution:** Preserve the existing expeditions as legacy experiences if desired. Build a separate small activity engine for the NOVA-native path, initially single-choice and text-answer quiz/riddle tasks. Store answer keys server-side and tie attempts to immutable content versions. Do not infer public/guest access or reward rules.

### F-07 — Google Sheets remains a runtime read dependency

**Severity:** High (migration/continuity)  
**Evidence:**
- `site/hall-of-fame.js` directly fetches contribution and roster CSV sources.
- `site/galaxy-map.html` directly fetches the roster CSV.
- `site/ranks/rank-registry.js` directly fetches the roster CSV.
- `site/nova-next-public-config.js` and `compatibility-manifest.json` explicitly retain legacy mode / published CSV sources.

**Conflict:** The selected migration direction is Google Sheets for controlled import/export, not as the long-term runtime source of truth.

**Required resolution:** Keep the current CSV parser untouched unless a demonstrated defect requires a separate approved fix. Build an audited import/export workflow with preview, validation, deterministic source keys, reconciliation, idempotency, backup and rollback. Switch runtime readers only after the new source is verified and regression-tested.

### F-08 — Backend decision and implementation state are not aligned

**Severity:** High (architecture decision)  
**Evidence:**
- Supabase Edge Function, SQL schema, RLS and admin client form an active prototype.
- Firebase configuration and Firestore Rules are only a deny-all scaffold; the rules state that data must be served through permission-checked HTTPS Functions.
- Product/roadmap documents still treat backend selection as an open decision.

**Conflict:** The existence of a Supabase prototype must not be mistaken for an approved backend choice. Firebase's deny-all rules are safe as a placeholder but do not implement the product.

**Required resolution:** Complete the platform comparison against the approved identity, privacy, authorization, audit, import/export, portability, operational cost and recovery requirements. Record the decision before investing in a production backend. Do not provision hosted services or activate billing as part of this step.

### F-09 — Existing SQL smoke tests assert the wrong privacy policy

**Severity:** Critical  
**Evidence:** `supabase/tests/001_rls_smoke.test.sql` asserts that `anon` can read `nova_public_members` and public artifact assignments.

**Conflict:** The test suite protects the old public-profile model, while the approved authorization contract forbids anonymous/guest member enumeration and owner disclosure.

**Required resolution:** Replace those assertions with denial tests for anonymous and guest users. Add positive tests for authenticated member, own-profile, guest-safe artifact projection, Admin 2 and Chief Admin access. Test both API routes and direct SQL/RLS access.

### F-10 — The Firebase security scaffold is not an implemented authorization layer

**Severity:** Medium (expected placeholder, not a vulnerability by itself)  
**Evidence:** `firebase/firestore.rules` denies all client reads and writes.

**Interpretation:** Default deny is a sound starting posture. It means Firebase has no usable product authorization implementation yet; it is not evidence that Firebase has passed the security requirements.

**Required resolution:** If Firebase is selected, implement and test server-mediated identity/authorization and narrowly scoped rules against the same platform-neutral test contract. If Firebase is not selected, retain this as an unselected reference scaffold or archive it clearly.

### F-11 — Legacy artifact assignments are keyed by mutable nicknames

**Severity:** Medium  
**Evidence:** The legacy artifact renderer resolves assignments by a nickname-like key (`site/artifact-engine.js` and `site/artifact-assignments.js`), while the new data model uses stable member IDs.

**Risk:** Nickname changes can break or misattribute historical ownership during migration if assignments are not reconciled to permanent IDs.

**Required resolution:** During migration, map each legacy assignment to a verified immutable member ID using an explicit reconciliation table. Preserve original nickname snapshots as historical evidence; never use the mutable nickname as the new ownership key.

### F-12 — The legacy Hall of Fame gate is not account authentication

**Severity:** Medium (scope boundary)  
**Evidence:** `site/hall-of-fame.js` uses a browser-side session flag and client-side password check before displaying the legacy page.

**Interpretation:** This matches the explicitly accepted legacy “conditional hidden section” behavior, but it is not a security boundary for private NOVA NEXT data.

**Required resolution:** Do not reuse this gate for private profiles, member records, guest records, administrative data or API authorization. Those require server-verified authentication and role checks.

## What is already useful and should be retained

- Existing public pages and the compatibility manifest provide a baseline for regression checks.
- The permanent `member_id` / `member_code` distinction and nickname/rank history are useful foundations.
- Administrative operations already use permission checks and audited SQL operations for several tasks.
- The artifact catalogue has a structured legacy seed and versioning concepts.
- The client data layer rejects service-role keys and reserves Authorization for a real user token.
- The Firebase deny-all rules are safer than permissive placeholder rules.
- Existing CSV parsing tests cover malformed input and optional contribution columns; avoid destabilizing the production-compatible parser without a demonstrated defect.

## Recommended implementation order

1. **Resolve F-01 through F-04 and F-09:** agree the exact role/projection contract and correct the privacy/identity foundation before connecting any real data.
2. **Complete the backend decision (F-08):** compare candidates against the same approved requirements; do not let the existing prototype decide by inertia.
3. **Define both participation adapters (F-05):** specify game-connected interfaces and NOVA-native interfaces as separate paths over NOVA-owned identity and records.
4. **Build the minimal NOVA-native activity engine (F-06):** one quiz and one riddle, server-side validation, versioned content and persisted progress.
5. **Migrate legacy sources safely (F-07, F-11):** synthetic import first, then reconciliation and rollback tests.
6. **Run the security and game-independence acceptance suites:** disposable backend only, synthetic data only; test both that the game path works when available and that NOVA-native functions continue when game integrations are disabled.

## Explicit non-actions

- No changes to `main` or the production site.
- No deployment or pull request merge.
- No connection to live game servers, real accounts or real participant data.
- No Google Sheets migration or parser modification.
- No Firebase/Supabase hosted project creation, billing activation or production data connection.
- No assumption that NOVA Mind is the final public name.
- No assumption that guests may play publicly or receive rewards.

**Audit status:** static review of the 58 source/configuration files completed. Runtime authorization, real backend security, actual game integration, migration, and load/performance behavior remain unverified.


## Follow-up status — 2026-12-25

The following repository-level privacy remediation was committed after the initial audit. It has not yet been executed against a local or hosted PostgreSQL database; CI success does not substitute for RLS runtime tests.

- **F-01 — mitigated in the draft:** public member/dossier API routes removed; public member, nickname and rank-history read policies removed; grants on member projections removed. Authenticated non-admin profile access remains closed until F-04 identity mapping distinguishes members from guests.
- **F-02 — mitigated in the draft:** public artifact-assignment API route, public view grant, direct anonymous column grants and public assignment read policy removed. The curated artifact catalogue remains separate from ownership data.
- **F-03 — anonymous exposure closed in the draft:** anonymous member-table grants and public member-view grants removed; regression assertion checks that `joined_at` is not available. Runtime response/schema verification remains pending.
- **F-09 — test expectation corrected:** smoke tests now check direct anonymous access to underlying member/ownership tables and the private join date, not only views. SQL execution remains pending.
- **Still unresolved:** legitimate authenticated member/self-profile access. Do not reopen profile reads until server-owned account-to-member and account-to-guest links exist and guest-denial tests pass.

