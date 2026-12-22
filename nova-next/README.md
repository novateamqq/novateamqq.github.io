# NOVA NEXT — isolated rebuild workspace

This branch is a non-production workspace for rebuilding NOVA while preserving the existing public interface.

## Baseline

- Source repository: `novateamqq/novateamqq.github.io`
- Baseline commit: `398ca8424911eca040a7ae19abe3c2fcdc2647d4`
- Baseline date: 2026-12-19
- Baseline tree: 57 files
- Branch: `nova-next/rebuild-base-2026-12-22`

The branch was created directly from the baseline commit. The root-level site files and assets are therefore an exact Git snapshot of that baseline. A separate working copy also lives in `nova-next/site/`; all 57 baseline files are initially byte-for-byte identical and checked in CI. New public-page integration work will happen only in that working copy. No production file was edited to create this workspace.

## Non-negotiable compatibility rules

1. Preserve every existing page URL, section anchor, navigation item, title, content, visual layout, interaction, asset, mobile behavior, and page-specific role.
2. Existing public navigation remains in this exact order:
   - Про NOVA — `/#about`
   - Кодекс — `/kodeks.html`
   - Ранги — `/#ranks`
   - Галактика — `/galaxy-map.html`
   - Алея слави NOVA — `/hall-of-fame.html`
   - Бюджет NOVA — `/budget.html`
   - Журнал змін — `/updates.html`
   - Музика — `https://naumqq.github.io/`
   - На зв'язок ↗ — `/#contact`
3. The new admin interface is separate and must not be inserted into public navigation.
4. New storage and server logic must sit behind the existing interface. No redesign or visible behavior change without explicit approval.
5. All public-facing data must come through approved permission-checked APIs. The approved target is Firebase / Cloud Firestore with server-verified Firebase Authentication; never expose Admin SDK credentials or service-account keys in browser code.
6. Old CSV imports are controlled migration/export operations, not the permanent runtime data source.
7. Preserve source provenance, historical values, member identity, artifact assignments, and audit history.
8. Do not promote this branch to GitHub Pages or change repository settings without separate approval.
9. Do not modify `main` or production without separate explicit approval.

## Current verified state (2026-12-22)

- Root-level public site files remain the untouched baseline snapshot at `398ca8424911eca040a7ae19abe3c2fcdc2647d4`.
- `nova-next/site/` is the isolated working copy. Its declared adapter script additions are checked by CI; the remaining page bytes must match the frozen baseline.
- The separate admin UI, data-client contract, database draft, and Supabase Edge Function prototype exist in this branch.
- The Supabase / PostgreSQL prototype is not provisioned or deployed. Its database smoke tests have not been run, and no live NOVA data backend is connected.
- The approved runtime target is Firebase / Cloud Firestore. Google Sheets is for controlled import/export only. The current Supabase-specific admin and API code must be migrated before any real-data use.
- CI run #34 passed 50 tests and the configured legacy JavaScript syntax checks at commit `c9f2d953179524568d6355499a2ca96b10852e72`. Later documentation commits do not change application code; their own CI run must still pass.
- This branch is not deployed and must not be treated as production.

## Build order

1. Freeze and verify baseline parity.
2. Finalize domain/data model.
3. Build artifact catalogue and visual identities.
4. Add data/API adapter behind existing pages.
5. Build separate admin UI and server-side permissions.
6. Upgrade dossiers and Hall of Fame without changing appearance.
7. Import legacy data through preview, reconciliation, and atomic commit.
8. Integrate remaining modules and run regression tests.
9. Only then consider a separately approved migration.

See `compatibility-manifest.json`, `KNOWN-GAPS.md`, and `ARCHITECTURE-DECISION.md` for the approved Firebase target and migration sequence.
