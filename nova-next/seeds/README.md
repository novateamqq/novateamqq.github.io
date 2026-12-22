# Legacy artifact catalogue seed

`legacy-artifact-catalog.json` is a source-faithful staging package extracted from the legacy `artifact-data.js` and `artifact-assignments.js` at baseline commit `398ca8424911eca040a7ae19abe3c2fcdc2647d4`.

## Contents

- 36 original artifact records, AR-01 through AR-36, with unchanged names, types, origins, short stories, and full legends.
- 35 legacy nickname-to-artifact mappings, preserved as source snapshots.
- AR-28 recorded as unassigned in that legacy mapping snapshot.
- No rarity distribution, gameplay properties, acquisition rules, or assignment rules invented.
- Missing design and animation details explicitly marked as undocumented rather than guessed.

## Import safety

This file is not applied to PostgreSQL and has not imported any live data.

Before assignments can be imported:
1. Import/reconcile the approved member list.
2. Resolve each legacy nickname to a stable `member_id`.
3. Review unmatched, ambiguous, and excluded identities.
4. Preview all 35 assignments and confirm AR-28 remains unassigned unless new evidence changes that conclusion.
5. Only then write assignments through a transactional migration/import operation with an audit trail.

Do not use nickname matching alone to create live ownership records. Do not alter the original legacy files.
