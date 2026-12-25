# NOVA NEXT Firestore candidate data model — draft

**Status:** candidate-specific design draft only; Firestore is not selected. This document is subordinate to `../PRODUCT-ARCHITECTURE-CONTRACT.md` and must not override its privacy rules. Not deployed or seeded.

This model carries forward the domain requirements found in the isolated PostgreSQL prototype, but it is designed for Firestore document access patterns. It is not a line-by-line SQL conversion.

## Design rules

1. Permanent `memberCode` values identify people. Nicknames are mutable labels and aliases.
2. Stable IDs are document IDs where possible. Never depend on generated array positions or display names as identity.
3. Unbounded history belongs in subcollections or top-level collections, not growing arrays in a parent document.
4. Sensitive source rows, private notes, user identifiers, and audit data are never part of public response payloads.
5. Public pages receive deliberately shaped API projections. They do not read internal collections directly.
6. All writes go through authenticated server functions with explicit permission checks and an audit record.
7. Preserve source provenance and raw legacy values during import. Do not infer unknown facts.

## Proposed collections

| Collection | Document ID | Purpose |
|---|---|---|
| `members` | permanent `memberCode` | Current member profile, status, public bio, source metadata |
| `members/{memberCode}/nicknames` | generated immutable ID | Current and historical nicknames, validity interval, source label |
| `members/{memberCode}/rankHistory` | generated immutable ID | Manual/current/historical rank decisions, reason, actor, source snapshot |
| `ranks` | stable rank code | Ten rank definitions and their display order |
| `nicknameIndex` | normalized nickname | Unique lookup to permanent member code; changed in the same server operation as nickname history |
| `contributionCategories` | category key | Category label, unit kind, active state, order |
| `contributions` | generated immutable ID | Financial or non-financial contribution record and confirmation state |
| `artifacts` | artifact ID (for example `AR-01`) | Editable catalogue record, legend, properties, rarity, visual and animation profiles |
| `artifacts/{artifactId}/versions` | version number or immutable ID | Full snapshots and reasons for catalogue changes |
| `artifactRelations` | generated immutable ID | Directed relationship, evidence status, note, visibility |
| `artifactAssignments` | generated immutable ID | Individual/shared/special assignment, status, dates, actor, reason |
| `awards` | stable award ID | Manual, special, and rule-based award definitions |
| `memberAwards` | generated immutable ID | Grant/revoke records, evidence, reason, actor |
| `events` | stable event ID/key | Events, contests, games, expeditions, lifecycle and rules |
| `events/{eventId}/participants` | `memberCode` | Participation state, result, confirmation, reward snapshot |
| `budgetEntries` | generated immutable ID | Confirmed/pending income, expense, transfer, adjustment |
| `importBatches` | generated immutable ID | Source, files, preview summary, state, actor, commit/rollback metadata |
| `importBatches/{batchId}/rows` | stable row key | Raw payload, normalized candidate, validation, duplicate/match decision |
| `sourceRecordIndex` | deterministic source key | Idempotency guard mapping a legacy source record to its imported entity |
| `journalEntries` | stable slug | Draft/published/archived journal content |
| `adminUsers` | Firebase Auth UID | Active administrator, role, explicit permission map |
| `auditLog` | generated immutable ID | Append-only record of privileged actions and before/after summaries |

## Contribution integrity

A contribution stores its category label snapshot, member code, optional recipient member code, destination, status, occurrence time, and source provenance.

Financial fields (`amount`, `currencyCode`) and non-financial fields (`quantity`, `unitLabel`) remain separate. Allowed destinations remain distinct: `nova_budget`, `direct_to_player`, `not_financial`, and `unknown`. Do not merge unlike currencies, counts, hours, people, or events into a single total.

A contribution directed to the NOVA budget may create one linked budget entry after confirmation. The server operation must be idempotent and must prevent duplicate linked entries.

## Artifact integrity

- Keep the 36 legacy artifact IDs and their original text as immutable migration input.
- Keep the 35 known legacy assignments distinct from generated visual fallbacks.
- Keep AR-28 unassigned until its meaning is confirmed.
- Store the editable legend, story, rarity, properties, acquisition/assignment rules, visual design, and animation profile independently from assignment records.
- Every catalogue edit creates a version snapshot. Changing a legend or animation must not rewrite historical assignment evidence.
- New artifacts can be added without changing legacy IDs.

## API projections and privacy boundary

Do not create an anonymous public member list or anonymous member dossier. This would violate the governing authorization contract.

The server may expose only deliberately shaped projections whose audience is explicitly approved:

- authenticated NOVA-member profile directory and dossier, available only to authenticated members and authorized administrators;
- own-profile projection with the owner's approved private fields;
- guest-safe artifact catalogue containing only curated artifacts and no owner identity, member code, assignment IDs or private history;
- authenticated internal artifact and assignment views subject to member/admin permissions;
- public artifact catalogue details only where an explicit public visibility rule is approved;
- published public awards, event/expedition information, budget summaries and journal entries only where each field is approved for anonymous access;
- Hall of Fame contribution summaries only after a field-level visibility policy is approved.

Never expose member or guest profiles to anonymous visitors. Guests cannot enumerate member profiles. Do not return private notes, raw import payloads, source file row details, administrator records, private event rules, answer keys, accepted-answer rules, unrevealed hints, or internal audit fields from public routes. Do not include individual financial details when only aggregate totals are approved.

## Indexes and query boundaries

Firestore indexes must follow actual query patterns, not be copied from SQL indexes blindly. Expected patterns include:

- active members ordered by a stable display field;
- current nickname resolution through `nicknameIndex`;
- contributions by member and occurrence date, with status/category filters;
- artifacts by lifecycle state and catalogue order;
- assignments by member and assigned date;
- published events by start date;
- public journal entries by publication date/order;
- audit records by entity and time, or actor and time.

Each compound query should add a reviewed index only after its page/API use is defined. Pagination uses document cursors, not offset-based page numbers.

## Import and rollback

Import is a controlled administrative workflow:

1. Save source file identity and raw rows in a preview batch.
2. Normalize candidates without writing to live domain collections.
3. Reconcile by permanent code first, then by reviewed nickname history/source identity. Never auto-merge ambiguous people.
4. Show duplicates, conflicts, unknown ranks, missing values, and unresolved artifact assignments.
5. Commit only a validated batch using deterministic source keys so retries cannot duplicate records.
6. Write an audit entry and a recoverable before/after snapshot for every committed mutation.
7. Support rollback as a compensating operation that restores prior values and preserves the audit trail.

Large imports must be chunked and checkpointed to respect Firestore transaction/write limits. Do not claim a whole multi-chunk import is globally atomic unless the implementation actually guarantees it.

## NOVA Mind candidate extension

The Firestore-specific implementation, if Firestore is selected, must also map the platform-neutral activity contract. Candidate logical collections may include activity definitions, immutable published versions, tasks/questions, attempts, submitted responses, progress and evaluation records. Correct answers and scoring secrets must remain server-only; answer evaluation and reward eligibility must run in trusted server code. Every attempt must reference the exact content version it started with, and retries must not duplicate completion or rewards. Do not implement anonymous/guest access, leaderboards, reward conversion or rank progression until the product contract resolves those decisions.

These are candidate mapping notes, not proof that Firestore is suitable or selected.

## Decisions still required before implementation

- Exact public fields for member dossiers, Hall of Fame, Budget, Events, and artifact details.
- Which artifact properties and animation settings are typed fields versus flexible maps.
- Whether manual rank assignments are exclusive from rule suggestions or can coexist as separate recommendations.
- Retention and visibility of contribution details versus aggregate totals.
- Whether import raw rows should be retained indefinitely or archived after a retention period.
- Exact role/permission matrix for the primary administrator and deputies.

No collection, public projection, or permission described here is provisioned yet. The next implementation step is to turn this draft into Emulator-tested TypeScript/JavaScript validators and Cloud Functions, keeping the default-deny Firestore rules in place.
