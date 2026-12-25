# NOVA NEXT — dual-path and game-independence acceptance test

**Date:** 2026-12-25  
**Status:** required acceptance specification; not yet implemented or executed.  
**Branch:** `nova-next/rebuild-base-2026-12-22`

## 1. Purpose

NOVA supports two parallel participation paths:

1. **Game-connected path:** participants use supported integrations with the original game while the game, its services, and the relevant interfaces are available.
2. **NOVA-native path:** participants use activities and community capabilities provided by NOVA itself, without requiring a game account, game server, or game API.

The game path is not being removed or downgraded. Platform independence means that the NOVA-native path and NOVA-owned records continue to work if the game path becomes unavailable.

A participant may use either path or both. The product must not force every participant through the game.

## 2. Non-negotiable invariants

- NOVA owns account identity, permanent participant identity, membership/guest status, authorization, and audit history.
- A game account, game-specific identifier, game API, or game server is never the sole means to sign in or identify a NOVA participant.
- Game integrations are isolated behind adapters with explicit enable/disable behavior and observable failure states.
- Game-derived data stored by NOVA retains source/provenance and synchronization status.
- Loss of an integration does not delete NOVA-owned records or rewrite historical facts.
- Data that can no longer be refreshed is marked stale or unavailable; the system must not present it as verified current data.
- When the integration is available, its supported functions continue to work. Independence is not a reason to remove the game path.
- Reconnection and resynchronization are idempotent and must not duplicate contributions, achievements, assignments, or event participation.

## 3. Test setup

Use synthetic accounts and records only. Do not connect production accounts, real participant data, or the live game.

Prepare:
- one NOVA member and one guest;
- one Admin 2 and one Chief Admin;
- synthetic game-linked identifiers for the member;
- at least one game-originated record with source and synchronization metadata;
- one NOVA-native quiz and one riddle;
- one NOVA-owned artifact, rank/history record, and event record;
- a controllable game adapter or test double whose availability can be switched.

The test environment must be able to block game API/network access and disable every game adapter without disabling the NOVA backend.

## 4. Acceptance scenarios

| ID | Test | Expected result |
|---|---|---|
| DUAL-01 | Enable the game adapter and use a supported game-connected feature as an authorized participant. | The game-connected path functions; NOVA records the operation with source/provenance. |
| DUAL-02 | Sign in to NOVA and complete an approved NOVA-native quiz/riddle without a game account or reachable game server. | Authentication, authorization, answer evaluation, and progress work using NOVA services only. |
| DUAL-03 | Disable all game adapters and block all game endpoints. | NOVA sign-in, member/guest authorization, private profiles, NOVA-owned ranks/history, artifacts, NOVA Mind, events, administration, audit, and approved import/export remain usable. |
| DUAL-04 | Attempt to sign in or resolve a participant using only a game account/API while NOVA identity services are unavailable. | No hidden game dependency is accepted as a substitute for NOVA identity. This scenario must not be interpreted as requiring NOVA to operate without its own identity/backend. |
| DUAL-05 | Make the game unavailable after game-originated data has been synchronized. | NOVA retains its records and provenance. Refresh-dependent fields are marked stale/unavailable; no history or identity is deleted. |
| DUAL-06 | Restore the game adapter and replay synchronization inputs. | Reconciliation is idempotent; no duplicate contributions, achievements, assignments, or event records are created. |
| DUAL-07 | Inspect frontend bundles, API calls, backend configuration, scheduled jobs, and critical workflows while game adapters are disabled. | No core NOVA workflow calls a game endpoint or requires a game-specific identifier. |
| DUAL-08 | Disable one game integration while other NOVA modules are active. | Failure is isolated to the relevant game-connected capability; it does not cascade into NOVA-native activities or community modules. |

## 5. Required evidence

A test run is accepted only when it records:
- exact build/commit and test-environment configuration;
- which adapters were enabled/disabled;
- confirmation that game endpoints were blocked during the shutdown scenario;
- results for every scenario, including failed cases;
- before/after record counts and checksums or equivalent evidence for retained NOVA-owned data;
- proof that no duplicate side effects appeared after reconnection;
- logs showing which game-dependent features degraded and which NOVA-native features remained operational.

A passing syntax check or static code scan alone is insufficient. At least one automated integration run against a disposable backend and a controlled game-adapter test double is required. Before release, repeat the test against the release candidate.

## 6. Failure conditions

The candidate fails if:
- NOVA sign-in or permanent identity requires a game account or game API;
- NOVA-native quizzes/riddles require game services;
- disabling a game adapter makes core community, artifact, activity, event, or admin workflows fail;
- game unavailability deletes NOVA-owned records or erases historical provenance;
- reconnecting creates duplicate side effects;
- a frontend-only fallback hides a backend dependency rather than removing it.

## 7. Boundaries

This document defines acceptance criteria only. It does not select a backend, implement adapters, provision infrastructure, connect the live game, migrate participant data, modify `main`, or authorize deployment.
