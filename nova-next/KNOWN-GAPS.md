# NOVA NEXT — known gaps in the legacy baseline

This file separates observed behavior from assumptions. It is not a list of defects to fix in production.

## Confirmed legacy structure

- The repository is a static HTML/CSS/JavaScript GitHub Pages site.
- The baseline commit is `398ca8424911eca040a7ae19abe3c2fcdc2647d4`.
- The root tree contains 57 files.
- The home page has nine sections: home, about, values, achievements, expedition-promo, ranks, galaxy, crew, contact.
- There are ten separate rank HTML pages.
- Galaxy Map is a separate page with Canvas rendering, search/list controls, zoom/pan, fullscreen/audio controls, roster CSV loading, and an embedded snapshot fallback.
- Hall of Fame has a gated entry, contribution and roster CSV parsing, snapshot fallback for contributions, cards, top-10, dossier tabs, awards, artifact lore, and terminal-style details.
- Budget is a calculation page with fixed defaults and reporting/copy/reset actions.
- Expedition 001 has three riddles and hints; Expedition 002 has a secret gate and ten decision missions.
- The public navigation links and labels are recorded in `compatibility-manifest.json`.

## Artifact system findings

- `artifact-data.js` contains 36 records with IDs AR-01 through AR-36 and origin/story/legend text.
- `artifact-assignments.js` maps 35 legacy nicknames to 35 distinct artifact IDs.
- AR-28 is not assigned in this mapping. This is an observed data fact; it does not explain why.
- `artifact-engine.js` uses a deterministic seed, shared dot/orbit/link SVG geometry, and a small set of palettes. It creates a visual variant from a key; it does not yet encode 36 separately authored geometric compositions.
- Hall of Fame calls the artifact renderer using a participant nickname, so legacy assignment and generated fallback appearance must be distinguished during migration.
- Hall of Fame CSS includes mobile-specific animation behavior and reduced-motion rules. Preserve these while designing the next renderer.

## Data source and persistence gaps

- Hall of Fame reads two published Google Sheets CSV feeds: contributions (gid=0) and roster (gid=1208070091).
- Galaxy Map reads the roster feed and has a local embedded snapshot fallback.
- The ten rank pages contain their own Canvas animations. A separate `ranks/rank-registry.js` exists in the repository but is not referenced by those ten standalone rank HTML pages in this baseline. Its runtime role must be investigated before removal or replacement.
- Budget calculations are currently client-side and use fixed defaults; the inspected script does not use localStorage/sessionStorage/IndexedDB.
- Expedition 001 and Expedition 002 do not persist completion/decision state to a shared database in the inspected scripts.
- The legacy Hall of Fame gate is client-side. It is not suitable for protecting confidential records.
- Current CSV parser and its compatibility behavior are production-sensitive. Do not edit it in `main` or alter the legacy parser without a demonstrated failure and a separate test.

## Migration risks to resolve

1. Reconcile members by stable identity, not nickname alone.
2. Preserve raw source columns and source provenance for every imported record.
3. Distinguish a genuinely assigned artifact from a generated visual fallback.
4. Preserve the state of AR-28 as unassigned in the legacy snapshot until its intent is established.
5. Preserve rank-at-time, current rank, manually assigned rank, and any calculated recommendation as separate concepts.
6. Treat financial help to NOVA and financial help directly to a participant as distinct destinations.
7. Keep archived participants recoverable with their history.
8. Do not turn non-financial contributions into money or invented points.
9. Use server-side authorization and database row-level security; do not rely on hiding UI controls.
10. Build import preview, duplicate reconciliation, atomic commit, and rollback/restore before any live migration.

## Testing boundary

The source inspection is not a full browser/device regression test. Visual and interaction parity must be tested after the branch is served in an isolated preview environment at desktop, tablet, and mobile widths.
