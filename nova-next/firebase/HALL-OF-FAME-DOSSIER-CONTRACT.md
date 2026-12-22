# NOVA NEXT — Hall of Fame and member dossier data contract

**Status:** implementation draft, based on the V4 visual demo and the current legacy data adapter.  
**Scope:** public Hall of Fame cards, member dossier, contribution history, artifact detail, and the public data projection.  
**Not live:** this contract does not provision Firebase, import participant data, or change the production site.

## 1. Visual reference and verified V4 sample

V4 is the current visual reference for the next Hall of Fame iteration:

- Preserve the V3/V4 cosmic visual language, rounded panels, existing card proportions, and individually authored artifact visuals.
- Keep the five dossier areas: Overview, My Path, Awards, Participation, and Artifact History.
- An artifact shown on a member card and in the dossier must open the same artifact detail record.
- The artifact catalogue and a member's assignment are different records. A catalogue example must not be presented as an assignment to a member.

The Karlos_Kastaneda contribution sample in V4 was checked against the current isolated legacy snapshot `nova-next/site/contributions-data.js`:

- 117 rows;
- total numeric value 10,898,796;
- 33 distinct contribution dates;
- rank snapshots: `9. Сонце` and `10. Космос`;
- date-only range: 30.09.2026–14.12.2026.

The count, total, dates, and rank set match the legacy snapshot. This is a verified sample from the legacy snapshot, not a live Firebase record and not a complete import of all members.

V4 currently omits the two optional legacy CSV fields `color` and `note` from its visible contribution rows. They must not be discarded during import: preserve the raw source row and retain mapped values privately until their meaning and public visibility are reviewed.

## 2. Identity and member card projection

Permanent `memberCode` is the identity. Nicknames are mutable labels and must never be used as document identity.

A public member-card projection should contain only:

- `memberCode`;
- `currentNickname`;
- `status` (active or archived);
- `currentRankCode` and `currentRankName`;
- approved short public description / personal sign;
- active public artifact assignment summary;
- approved public contribution summary;
- approved public award highlights.

Do not put an unbounded contribution list, full rank history, private notes, raw CSV data, or administrator fields in a card payload.

## 3. Dossier projection

The dossier is a composed view over separately stored records. It should not become one growing Firestore document.

| V4 area | Data source | Required behavior |
|---|---|---|
| Overview | member + current rank + public stats + featured award | Show current state and a small summary |
| My Path | rank history + approved milestones | Preserve old ranks and dates; never rewrite past events |
| Awards | award definitions + member award grants | Each grant has a date, description, evidence/reason, and status |
| Participation | contribution summary + paginated contribution records | Show totals, count, active days, date range, monthly breakdown, and dated entries |
| Artifact History | artifact catalogue + assignment history | Show current and previous assignments separately; open full artifact details |

The public API must return a deliberately shaped dossier. The browser must not read internal Firestore collections directly.

## 4. Contribution record contract

The existing legacy contribution CSV has six columns: nickname, rank, date, numeric value, optional color, optional note. The date is day-only in `DD.MM.YYYY` format; the source does not provide a time of day.

A normalized contribution record should preserve:

- immutable `contributionId`;
- permanent `memberCode`;
- category key and category-label snapshot;
- numeric legacy value without a currency symbol;
- `occurredOn` as an ISO calendar date (`YYYY-MM-DD`), not a fabricated timestamp;
- rank-at-time snapshot (stable rank code plus original display label);
- confirmation state;
- source batch ID, source row key, and source identity;
- original nickname and raw source values needed for reconciliation;
- optional legacy color and note values.

### Numeric-value safety

The Hall of Fame's legacy numeric contribution value is not a real-money amount. Do not store it as a currency amount, add a currency code, or display a currency symbol.

Until the source unit is explicitly confirmed, retain it as a `legacyNumericValue` with a `legacy-unconfirmed` unit code. The UI may preserve the existing neutral “сума внесків” presentation without inventing a unit. If a future category uses another unit, it must be summarized separately.

Financial budget entries, if needed by the separate Budget module, remain a different domain record and must not be mixed into the Hall of Fame game-contribution total.

### Derived summary

Build the public contribution summary only from confirmed, non-void records and only within the same unit/category grouping:

- `recordCount`;
- `totalByUnit` (never one total across unlike units);
- `activeDayCount`;
- `firstOccurredOn` and `lastOccurredOn`;
- `rankCount` based on distinct rank-at-time snapshots;
- `monthlyTotals`;
- optional category totals.

The source history is the authority. A summary is a derived projection and must be reproducible from its records. Corrections are audited; they must not silently overwrite the source history.

Contribution history is paginated by `occurredOn` descending with a stable document-ID tie-breaker. Date grouping and monthly totals must be calculated from the same confirmed record set. The page must not assume that every member has contribution records.

## 5. Rank history

Keep these concepts separate:

- current rank on the member profile;
- an administrator's manual rank assignment;
- historical rank events;
- the rank snapshot attached to each contribution record.

A manual rank change updates the current profile and appends a rank-history event. It does not rewrite earlier contribution rank snapshots or previous rank events. Contribution totals do not automatically assign a rank.

## 6. Artifact catalogue and assignments

Keep catalogue records independent from assignment records.

Artifact catalogue fields include:

- stable artifact ID (`AR-01`, etc.);
- name, type, origin, short story, full legend;
- properties and rarity only when defined;
- visual design key and animation profile;
- lifecycle state and version metadata.

Assignment fields include:

- assignment ID, member code, artifact ID;
- assignment state and dates;
- assignment path (manual, rule-based, event, or legacy import);
- actor/reason and source provenance.

Every administrator edit to an artifact's legend, properties, or visual profile creates a version snapshot. It must not rewrite historical assignment evidence.

Migration guardrails:

- preserve all 36 original artifact records and 35 known legacy assignments;
- keep AR-28 unassigned in the legacy snapshot until its intent is established;
- distinguish a real assignment from a generated visual fallback;
- the catalogue target is 50 entries, but do not invent missing rarity, properties, or assignment rules.

V4 has animated authored visuals for AR-01, AR-07, AR-09, AR-25, AR-28, and AR-35. The AR-16 example currently falls back to a glyph rather than a matching authored animation; treat that as a visual follow-up, not as missing assignment data.

## 7. Firestore storage layout proposal

Use the existing `nova-next/firebase/DATA-MODEL.md` as the broad domain model. For this dossier contract, the relevant access patterns are:

- `members/{memberCode}` — current profile and current rank;
- `members/{memberCode}/rankHistory/{eventId}` — append-only rank events;
- `contributions/{contributionId}` — one record per contribution, queryable by member and date;
- `artifacts/{artifactId}` — catalogue record;
- `artifacts/{artifactId}/versions/{versionId}` — immutable catalogue snapshots;
- `artifactAssignments/{assignmentId}` — current and historical assignments;
- `awards/{awardId}` and `memberAwards/{grantId}` — award definitions and grants;
- `publicMemberCards/{memberCode}` and `publicMemberDossiers/{memberCode}` — server-maintained public projections;
- `importBatches/{batchId}/rows/{rowKey}` — restricted raw import rows and reconciliation decisions;
- `auditLog/{eventId}` — append-only privileged change history.

These names are a proposed Firestore layout, not provisioned collections. Confirm exact indexes against implemented API queries before adding them.

## 8. Security and privacy boundaries

- Keep the current default-deny Firestore rules.
- Public pages call permission-checked HTTPS Functions and receive only approved projections.
- Functions verify Firebase ID tokens and explicit administrator permissions before privileged writes.
- Raw CSV rows, private notes, source file details, admin identities, and audit records never appear in public payloads.
- Define visibility separately for contribution totals, individual history rows, rank history, and awards before importing real participant data.
- Never expose service-account keys or Admin SDK credentials in browser code.

## 9. Acceptance checks before live data

1. The V4 visual reference remains unchanged while the data adapter is prepared.
2. Every card opens the correct member dossier; every artifact control opens the matching artifact ID.
3. A member with no contributions shows a clear empty state, not fabricated zeros or another member's totals.
4. The Karlos legacy fixture reproduces 117 records, 10,898,796 numeric total, 33 active dates, two rank snapshots, and the 30.09.2026–14.12.2026 range.
5. The optional legacy color/note values and raw source rows survive import preview and reconciliation.
6. Duplicate import attempts do not create duplicate contribution records.
7. Rank changes do not rewrite rank-at-time snapshots.
8. Unassigned artifacts remain unassigned; generated fallback visuals do not become assignments.
9. Public responses contain no private source or administrator fields.
10. Emulator tests cover anonymous public reads, denied direct writes, and authenticated administrator operations.

## 10. Decisions still open

- Confirm the display label/unit for the legacy numeric contribution value; do not assume currency.
- Confirm which contribution details (not just aggregates) are public.
- Confirm whether legacy color and note fields have a public meaning or remain private metadata.
- Confirm the exact fields and lifecycle states for awards and artifact assignments.
- Confirm the administrator permission matrix before implementing write Functions.

No Firebase project has been provisioned or connected by this document. No participant data has been imported or modified.
