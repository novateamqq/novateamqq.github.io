# NOVA NEXT — Product and Technical Contract
Status: working baseline for implementation
Date: 2026-12-29
Repository: `novateamqq/novateamqq.github.io`
Working branch: `nova-next/clean-start-2026-12-29`
Production source of truth: `main`

This document consolidates decisions already agreed for NOVA NEXT. It is a project contract, not proof that the described features have been implemented or security-tested.

## 1. Project boundary and safety rules

- All NOVA NEXT work happens on `nova-next/clean-start-2026-12-29` until a separate repository is explicitly created and approved.
- This branch is inside the existing production repository. It is not a separate GitHub repository.
- `main` is the untouched production original. Never commit, merge, publish, or deploy NOVA NEXT changes to `main` without explicit approval.
- Do not alter production CSV logic or existing live pages as part of the rebuild.
- Do not create a Firebase project, enable billing, publish the new site, or expose participant data without explicit approval.
- Keep work incremental, auditable, reversible, and documented. Prefer small commits and checkpoints.
- Do not claim a feature is complete until it is implemented and the relevant checks have passed.

## 2. Product purpose and principles

NOVA is a community and a shared path, not a family. Core phrase: **«Люди це головне»**.

NOVA NEXT should preserve the identity and useful history of NOVA while simplifying the technical foundation and day-to-day administration. The experience should work independently of any third-party game; game integration is optional, not a dependency.

Expected scale for planning: approximately 100–1,000 users and 10,000–50,000 visits per month. This is a planning estimate, not a performance guarantee.

## 3. People, accounts, and privacy

### Approved model
- There is one protected sign-in: the administrator.
- Participants do not register and do not have site accounts, passwords, personal dashboards, or participant login.
- The administrator manually creates and manages participant records.
- Every participant record has a stable immutable `member_id`; nicknames are editable attributes, not identity keys.
- Keep nickname history where useful.
- Profiles and participant records are private to the administrator. There are no public participant profile cards.
- Do not introduce guest/member/deputy roles or participant permission matrices.
- A game account is optional. If linked, an administrator/owner verifies ownership before recording the link.
- Prefer archive/deactivate over hard deletion. Preserve history; do not silently erase assignments or achievements.

### Private data
Private participant information must never be shipped in public HTML, JavaScript bundles, public JSON/CSV files, or unauthenticated Firestore documents. Hiding a UI element is not access control.

## 4. Public site and information architecture

- Build a multi-page site, not a single-page mockup.
- Preserve the recognizable NOVA design language described in `ORIGINAL-DESIGN-AUDIT-2026-12-29.md`.
- Public pages can include the project introduction, public updates/journal, published quests, and a limited public artifact catalogue.
- Participant profiles, rank histories, assignments, private artifacts, official results, and admin data remain private.
- Only artifacts manually marked by the administrator as public may appear in the guest catalogue. The guest catalogue is a small curated subset, not the full archive.
- Published quests may be explored by visitors. Public quest data must contain only the information required to play; private answers and closed hints must not be exposed as supposedly secret client-side data.
- Keep the original Galaxy Map as a visual reference, not as permission to publish participant names/ranks. Any replacement must respect private profiles.
- Use the shared site header/footer on ordinary pages. Immersive exploration pages may use the agreed minimal navigation pattern.
- Do not restore obsolete WordPress Blog/Bortzhurnal navigation. The updates journal replaces that function.
- The menu label is «Кодекс», not «Правила».
- Keep hidden expeditions out of ordinary navigation unless explicitly published.

## 5. Administrator panel

The admin panel is part of the website (for example, `/admin/`), not a separate desktop application.

MVP sections:
1. **Overview** — recent changes and useful shortcuts.
2. **Participants** — create/edit/archive records, nicknames/history, manual rank, status, optional verified game-account link.
3. **Quests** — create/edit quest, stages, order/transitions, answer checks, hints, control phrases, publication.
4. **Artifacts** — catalogue, descriptions, visibility, assignment to a participant.
5. **Achievements** — achievement catalogue, manually confirmed completions/rewards, award history.
6. **Settings** — basic project settings, administrator access guidance, import/export and backup.

The administrator should be able to perform normal content and participant management without editing source code. Avoid a complex CMS or multiple permission levels.

## 6. Ranks, artifacts, achievements

- Ranks are assigned manually by the administrator. No automatic rank calculation or progression.
- Keep artifact identity, descriptions, and visual style where useful; redesign data relationships around stable `member_id`.
- Guest visibility is an explicit administrator-controlled flag and defaults to private.
- Participant artifact assignments are private.
- Achievement definitions and official awards are separate concepts: definitions describe possible achievements; award records describe what a participant actually received and when.
- Preserve an auditable history of changes and awards where practical.

## 7. Universal quest system

One reusable quest format must support:
- a single riddle;
- a sequence of linked stages;
- expeditions;
- hidden tasks;
- optional hints;
- answer validation / control phrases;
- optional manual confirmation and administrator-awarded outcomes.

A quest may be standalone or part of a larger story. Creating another quest must normally mean entering content in the admin editor, not writing new JavaScript.

### Progress and trust model
- Visitor progress is stored locally in the visitor's browser. It is convenience state, not an official record.
- A control phrase or completion code can be submitted to the administrator.
- The administrator checks the submission and manually records the official completion/achievement/reward.
- Never automatically issue valuable rewards based only on client-side progress.
- Client-side JavaScript is inspectable. A phrase embedded in public code is not a secret or cryptographic proof of identity.
- Do not claim anti-cheat or secure answer validation unless implemented and tested with a trusted server-side mechanism.

Three parallel content directions:
1. exploration of the NOVA world;
2. individual sequential quests and riddles;
3. artifact and achievement collection.

## 8. MVP exclusions and deferred features

Not in MVP:
- participant accounts or participant login;
- public participant profiles;
- shared/cooperative missions;
- XP, automatic levels, automatic ranks;
- internal currency;
- combat, character stats, or battle systems;
- automatic rewards based solely on browser state;
- custom code for each quest;
- mandatory third-party game account.

Promocodes are deferred, not cancelled. The previously approved future model includes individual one-use codes and shared codes with a usage limit, with possible in-game/site rewards. Do not add them to MVP or remove them from the future roadmap without a decision.

## 9. Technology direction — proposed, subject to validation

- GitHub Pages: static multi-page site and admin interface.
- Firebase Authentication: administrator only.
- Cloud Firestore: private participant records, quest content, artifact/achievement catalogues, assignments, and official result records.
- Google Sheets: import/export and migration support only; not the primary database.
- No separate custom server/API in the baseline.
- No Cloud Functions, Firebase Storage, Cloudflare, Supabase, SQL service, or payment/billing dependency in the baseline.
- Do not create the Firebase project until the security and cost feasibility checks are complete and the user explicitly approves project creation.

### Mandatory technical feasibility gate
Before implementing production data access, verify:
1. Current Firebase Spark/free-plan limits and any current product requirements.
2. Whether Firebase Auth + Firestore can securely support the admin-only model without a custom backend or billing.
3. A safe administrator bootstrap process that does not temporarily expose admin write access.
4. Firestore Security Rules that allow only the intended administrator UID to read/write private records.
5. Public read access limited to explicitly published safe documents.
6. Emulator-based Rules tests: unauthenticated denial, non-admin denial, admin allowed, and public-read boundaries.
7. Backup/export and recovery process that the administrator can realistically operate.

If these checks fail, simplify or defer the affected feature and present the trade-off. Do not weaken security silently or pretend UI hiding is security.

## 10. Suggested data boundaries (not yet final schema)

Potential collections:
- `members/{member_id}` — private participant profile.
- `member_events/{event_id}` — private history linked by `member_id`.
- `artifacts/{artifact_id}` — catalogue with explicit guest visibility.
- `artifact_assignments/{assignment_id}` — private participant-artifact relationships.
- `achievements/{achievement_id}` — achievement definitions.
- `achievement_awards/{award_id}` — official awards linked by `member_id`.
- `quests/{quest_id}` — administrator-only full quest authoring data, including private answer/hint material.
- `published_quests/{quest_id}` — safe public projection containing only playable public content.
- `quest_results/{result_id}` — official, administrator-confirmed outcomes.

This is a candidate model only. Finalize collection names, document shape, indexing, and Rules after the feasibility gate. Never place private fields in a publicly readable document.

## 11. Design and implementation rules

- The original design audit is the source for visual identity; use it to extract a small coherent design system rather than importing all legacy CSS.
- Keep the dark space atmosphere, restrained gold, cool secondary accents, Exo 2/Rajdhani typography, square rounded logo, and original visual character.
- Favor lightweight CSS and SVG; respect `prefers-reduced-motion`.
- Preserve responsive desktop/mobile layouts and accessible contrast/focus states.
- Reuse visual assets only after confirming their paths, licensing/ownership context, and suitability.
- Keep content separate from rendering and data access.
- Keep public and private data boundaries explicit in both code and Firestore Rules.
- Add automated checks early; test browser behavior and responsive layouts before calling pages complete.

## 12. Delivery sequence

1. **Contract and design baseline** — record product rules and audit original design. (This document and the design audit.)
2. **Clean structure** — establish multi-page folder layout, shared design tokens, base styles, header/footer, and simple navigation. No Firebase connection yet.
3. **Static page shell** — build public pages with sample/non-sensitive data; validate visual match and responsive behavior.
4. **Admin UI prototype** — implement the six admin sections against local mock data; prove normal administration is possible without code editing.
5. **Firebase feasibility and security proof** — validate plan, Auth bootstrap, Firestore Rules and emulator tests before any real project/data.
6. **Data integration** — connect only after explicit project approval and successful security gate.
7. **Quest engine and content migration** — universal template first, then migrate selected stories/content.
8. **Private records, import/export, backup** — migrate only verified data with stable IDs and a rollback plan.
9. **Acceptance and release review** — accessibility, mobile, privacy, security, backups, and owner sign-off.
10. **Separate repository / production release** — only if explicitly approved; never merge to production `main` by default.

## 13. Definition of done

A feature is complete only when:
- its behavior matches this contract or an explicitly approved change;
- private data is not exposed through public assets or endpoints;
- the admin can operate it without editing code where intended;
- desktop/mobile behavior is checked;
- relevant automated and manual tests pass;
- known limitations are documented;
- no production `main` changes occurred without approval.

## 14. Change control

If a new idea conflicts with this contract, do not quietly implement it. Explain the conflict and propose the smallest safe adjustment. Product decisions remain with the owner; technical implementation choices may be selected by the assistant within the approved boundaries.

---
**Status note:** This contract records the current agreed baseline. It does not mean Firebase has been configured, a database exists, security has been proven, or the new site has been deployed.
