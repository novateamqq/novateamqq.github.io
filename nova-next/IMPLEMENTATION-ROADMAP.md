# NOVA NEXT — corrected implementation roadmap

**Date:** 2026-12-25  
**Status:** planning baseline; work estimates are provisional and gated by decisions/evidence.  
**Branch:** `nova-next/rebuild-base-2026-12-22`

## 1. How to read this roadmap

The previous “16 steps” list mixed research, product decisions, implementation modules, integration and release. It was not a dependency-aware estimate and must not be treated as a confirmed count of steps or delivery date.

This roadmap groups work into phases with exit criteria. A phase may contain several implementation tasks. Work already present in the repository is audited and reused only after its correctness is verified; it is not automatically counted as complete.

## 2. Current verified starting point

- The root-level website is a frozen baseline from commit `398ca8424911eca040a7ae19abe3c2fcdc2647d4`.
- `nova-next/site/` is the isolated working copy; baseline parity is checked by CI.
- The development branch is separate from `main` and is not deployed.
- A Supabase/PostgreSQL prototype exists but has known security mismatches and is not approved for real data.
- Firebase/Firestore documents and default-deny rules exist as a candidate scaffold, not a working backend.
- Firebase SQL Connect and Cloudflare Workers + D1 have not been implemented for NOVA.
- The platform comparison is open across four candidates. No backend is selected.
- The 2026-12-24 security audit is a static source review, not a penetration test.
- CI run #109 passed its configured checks, but this is not a live backend load test.
- No real participant data is connected and no production deployment is authorized.

## 3. Dependency-aware phases

### Phase A — Product and compatibility contract
1. Reconcile product requirements and unresolved decisions.
2. Freeze the compatibility contract for existing public pages.
3. Define module boundaries and shared data ownership.
4. Define NOVA Mind MVP and future extensions without assuming audience, rewards or rank rules.
5. Specify the dual-path participation model: game-connected integrations remain a supported path; NOVA-native activities form a parallel path that does not require the game.
6. Inventory every game-specific dependency and define the Game Shutdown Test.

**Exit gate:** no contradiction between product rules, privacy contract, compatibility baseline and platform-neutral domain model; game integrations are explicitly treated as a supported participation path, not a mandatory platform dependency; the Game Shutdown Test is approved.

### Phase B — Backend decision
5. Complete official-documentation research for Firebase SQL Connect and Cloudflare Workers + D1.
6. Compare all four candidates against the same security, transaction, recovery, workload and cost scenarios.
7. Confirm the $0/month gate and whether a payment card/billing account is acceptable.
8. Select a platform only after the evidence and common synthetic tests justify it.

**Exit gate:** written decision with current pricing/limits, billing implications, unresolved risks and evidence. Do not select a candidate from branding or a quick demo.

### Phase C — Shared secure foundation
9. Implement identity resolution, membership/guest links, admin grants and permission checks.
10. Implement privacy-safe projections and audit events.
11. Implement the critical lifecycle operations: own nickname change, artifact assignment, voluntary deactivation and Chief-Admin-only final removal.
12. Implement backup/restore and recovery procedures before real-data migration.

**Exit gate:** common security tests pass against a disposable environment, including direct API/database access, forged identity, retries and concurrency.

### Phase D — Domain modules
13. Implement member/community data and the artifact catalogue/assignment model.
14. Implement the NOVA Mind MVP: authoring/publishing, versioned quiz/riddle content, attempts, server-side answer evaluation and progress.
15. Connect activity outcomes to recognition only after reward and rank rules are approved.
16. Add events/expeditions as orchestration over shared activity capabilities; avoid duplicating activity engines.

**Exit gate:** each module passes its own acceptance tests and cannot bypass shared identity, authorization or audit controls.

### Phase E — Migration and site integration
17. Build controlled Google Sheets/legacy CSV import and export: preview, validation, reconciliation, idempotent commit, audit, backup and rollback.
18. Integrate the new data/API adapters behind the existing page interfaces.
19. Add new public entry points only after explicit navigation approval; keep admin UI separate.

**Exit gate:** imported synthetic data reconciles correctly; existing page URLs, anchors, navigation, content, appearance and behavior pass regression checks.

### Phase F — Verification and release readiness
20. Run security, functional, accessibility, responsive, performance and recovery tests.
21. Run the Game Shutdown Test with all game integrations disabled and game endpoints blocked; verify NOVA-native operations and NOVA-owned records remain available. Separately verify the game-connected path while its integration is available.
22. Measure representative traffic and peak bursts; distinguish local emulator results from hosted service results.
23. Produce a release audit and a rollback plan.
24. Request separate approval before any real-data migration, production configuration change or deployment.

**Exit gate:** evidence-backed readiness report, including a passing Game Shutdown Test and separate evidence that available game integrations still function. Passing CI alone is not release approval.

## 4. Demo versus complete platform

These are different deliverables, not arbitrary step counts.

### Secure functional prototype
A useful first prototype should prove one complete vertical slice:
- sign-in with synthetic accounts;
- trusted role resolution;
- one private member projection and one guest-safe projection;
- one admin-only content authoring flow;
- one published quiz and one riddle;
- server-side answer evaluation and persistent attempts;
- basic audit and repeat-safe results;
- automated allow/deny tests.

This prototype does not need all legacy modules, production migration, public release or final reward economy.

### Complete platform
The complete platform additionally requires all approved community/artifact/event modules, migration and rollback, operational backups, monitoring, recovery, full regression and security testing, and separately approved release procedures.

Do not promise that the prototype will be ready after a fixed number of roadmap phases until the chosen backend and implementation effort are measured.

## 5. Scope controls

### MVP
- Secure identity and authorization foundation.
- Member/guest distinction and private profiles.
- Artifact catalogue and assignment with audited permissions.
- NOVA Mind with quizzes and riddles.
- Versioned content, server-side answer checking, attempts and progress.
- Existing public website preserved.
- Synthetic-data testing and safe import design.

### Later, only after validation/approval
- Cipher and advanced logic challenge types.
- Team play, tournaments, marathons and streaks.
- Complex scoring, public leaderboards and reward economy.
- Automatic rank progression.
- Additional activity types and integrations.

## 6. Non-negotiable exclusions

- Do not modify `main` or production pages without separate explicit approval.
- Do not deploy NOVA NEXT or change GitHub Pages settings.
- Do not connect real participant data before security, migration, backup and rollback gates pass.
- Do not assume Firestore is selected.
- Do not treat the old SQL prototype, default-deny Firestore rules, CI pass or local emulator as a production-ready backend.
- Do not change the production CSV parser without a demonstrated defect and separately tested approval.
- Do not implement unresolved guest visibility, public Mind access, rewards, leaderboards or rank conversion by assumption.

## 7. Completion reporting

For every phase, report separately:
- completed and verified;
- implemented but not runtime-verified;
- documented only;
- blocked by an unresolved decision;
- not started.

A phase is complete only when its exit criteria have evidence. The number of commits or checklist items is not a completion metric.
