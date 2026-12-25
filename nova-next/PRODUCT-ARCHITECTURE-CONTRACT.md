# NOVA NEXT — product architecture contract

**Date:** 2026-12-25  
**Status:** proposed cross-platform product contract; requirements marked TBD are not approved.  
**Branch:** `nova-next/rebuild-base-2026-12-22`

## 1. Product direction

NOVA NEXT is an independent community platform. Its existence and core activities must not depend on the continued availability of any third-party game.

The original game remains a supported, first-class participation path and integration environment. It is not removed, replaced, or treated as obsolete. At the same time, it is not the platform's identity provider, database, or mandatory runtime dependency. NOVA must support two parallel paths: (1) game-connected participation through the available game integrations, and (2) NOVA-native participation through website activities that do not require the game. A participant may use either path or both. Game integrations remain operational while the game and its interfaces are available; if they become unavailable, only the game-connected capabilities may degrade, while NOVA-native capabilities and NOVA-owned records continue.

The platform must preserve the existing public website as a compatibility baseline. New server capabilities sit behind the existing interface unless a visible change is separately approved.

### 1.1 Dual-path participation and game-independence invariant

The game integration is an optional dependency for the platform, but a supported product path—not a disposable feature. Keep game-specific APIs, identifiers, synchronization, and event adapters isolated behind explicit integration boundaries. Do not make NOVA account creation, sign-in, permanent participant identity, member/guest status, rank history, artifact ownership, activity progress, or audit history depend on a game account, game server, or game API.

Where game data is synchronized, NOVA must retain its own stable record and provenance (source, external identifier where applicable, synchronization time, and reconciliation state). Loss of the game integration must not delete NOVA records or silently rewrite historical facts. Game-derived values that cannot be refreshed should be marked stale/unavailable rather than treated as current. The exact mapping and conflict-resolution rules remain a design task before implementation.

**Mandatory acceptance test:** the Game Shutdown Test in `GAME-INDEPENDENCE-TEST.md` must pass. It verifies both sides of the dual-path design: game-connected features work when the integration is available, and the NOVA-native platform remains usable when every game integration is disabled or unreachable.

## 2. Logical boundaries — not a mandated database schema

Use capabilities with clear ownership rather than prematurely creating a separate technical service for every product label.

### Platform core
Owns:
- authenticated account identity and server-side identity resolution;
- NOVA membership, guest profiles, administrator grants and explicit permissions;
- lifecycle states, audit records and authorization decisions;
- privacy-safe API projections.

Authentication does not imply NOVA membership. Guest, member, Admin 2 and Chief Admin authority is resolved from server-owned records. An administrator may also have a member link.

### Community
Owns:
- permanent member identity and mutable nickname history;
- member dossiers and approved profile fields;
- ranks and rank history;
- contributions, awards and participant lifecycle.

Existing profile privacy and role restrictions remain binding. Unresolved guest-profile fields and lifecycle visibility must remain TBD.

### Activities
A shared activity capability supports different activity types without requiring a new backend subsystem for every game.

Initial NOVA Mind scope:
- quizzes;
- riddles.

Potential later activity types, not MVP commitments:
- ciphers and code challenges;
- logic puzzles;
- multi-stage challenges;
- timed series and marathons;
- collaborative/team challenges.

The activity capability should own content versions, publication state, attempts, responses, progress and evaluation. It should not own member identity, administrator grants or artifact ownership.

### Artifacts and recognition
Owns:
- artifact catalogue and immutable catalogue versions;
- assignment records and assignment history;
- awards and recognition records;
- controlled links from activity outcomes to approved rewards.

Do not equate quiz scores with NOVA ranks. Do not create automatic rank promotion or reward conversion without an explicit product decision.

### Events and presentation
Events may schedule or group activities and record participation. They should orchestrate existing activity capabilities rather than duplicate quiz, riddle, member or reward data.

“Universe” may be a public-facing presentation/theme for lore, artifacts and exploration. It is not automatically a separate database or service boundary.

## 3. NOVA Mind — minimum secure domain model

Logical entities (names may change by platform):
- activity definitions and publication state;
- immutable activity versions;
- questions/tasks belonging to a version;
- answer options or accepted-answer rules;
- hints and hint-use records where scoring requires them;
- attempts;
- submitted responses;
- progress/state;
- result/evaluation records.

Important invariants:
1. A participant's attempt is tied to the exact published content version they started.
2. Editing a published activity creates a new version; it does not silently rewrite past attempts.
3. Correct answers, accepted-answer rules, scoring secrets and unrevealed hints are never shipped to the browser before they are needed.
4. Answer evaluation and reward eligibility are decided on a trusted server boundary.
5. A retry cannot create duplicate completion or duplicate reward records.
6. The system records enough evidence to explain a result without exposing answer keys to other participants.
7. Timers, if enabled, are validated against server timestamps; client clocks are not authoritative.
8. Random question selection is reproducible/auditable for a given attempt where fairness requires it.

The MVP should start with a deliberately small set of question types: single-choice and text-answer quiz/riddle tasks. Multiple-choice variants, ciphers, teams, tournaments, streaks and advanced scoring can follow after the basic engine is secure and useful.

## 4. Access policy — decisions not to invent

The following are not yet approved:
- whether any NOVA Mind activities are available anonymously;
- what guests may play versus members;
- whether guest attempts persist;
- whether scores are private, visible to the participant, or shown in leaderboards;
- whether Mind results grant points, awards or artifacts;
- whether any results influence ranks;
- whether activities can be team-based at launch.

Until decided, design authorization so each activity can have an explicit audience policy, but do not expose a public catalogue or grant guest permissions by assumption.

The existing guest contract remains binding: guests are separate registered contacts, cannot enumerate member profiles, and may browse only the curated owner-free artifact subset. Guest-to-guest visibility and guest profile field rules remain unresolved.

## 5. Platform-neutral data and security requirements

Every backend candidate must support:
- trusted account-to-member/guest/admin resolution;
- server-side role and permission checks;
- privacy-safe member and guest projections;
- immutable nickname, activity-version and audit histories;
- safe concurrent nickname changes and artifact assignment;
- idempotent attempts, reward issuance and imports;
- recoverable member removal and lifecycle operations;
- import preview, reconciliation, deterministic source keys, audit and rollback;
- backups and a demonstrated restore/recovery procedure.

No browser-supplied role, member ID, score, answer key, reward entitlement or permission is trusted as authority.

The same synthetic fixtures and acceptance tests must be used for all backend candidates. A passing CI syntax/contract check is not proof of runtime security or production load capacity.

## 6. Existing website compatibility

The existing public pages, URLs, anchors, navigation order, content, design, assets, responsiveness and behavior remain the frozen compatibility baseline.

New admin interfaces stay outside public navigation. Any new public entry point for NOVA Mind requires a separately reviewed navigation change. No deployment or production data connection is implied by this document.

## 7. Decisions intentionally left open

Do not silently decide:
- final public name/branding of the intellectual branch (NOVA Mind remains provisional);
- anonymous and guest access to activities;
- score visibility and leaderboards;
- reward economy and relationship to ranks/artifacts;
- guest profile fields and guest-to-guest visibility;
- team mode and tournament rules;
- retention policy for attempts and activity responses;
- final administrator authoring permissions and approval workflow.

## 8. Change boundary

This contract is product/domain documentation only. It does not select a backend, create database collections/tables, provision services, connect real participant data, alter the legacy site, modify `main`, or deploy NOVA NEXT.
