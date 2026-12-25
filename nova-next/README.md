# NOVA NEXT — isolated rebuild workspace

This branch is a non-production workspace for rebuilding NOVA while preserving the existing public interface.

## Baseline

- Source repository: `novateamqq/novateamqq.github.io`
- Baseline commit: `398ca8424911eca040a7ae19abe3c2fcdc2647d4`
- Baseline date: 2026-12-19
- Baseline tree: 57 files
- Development branch: `nova-next/rebuild-base-2026-12-22`

The branch was created directly from the baseline commit. Root-level public site files and assets are the frozen baseline snapshot. A separate working copy lives in `nova-next/site/`; CI checks its declared adapter changes against the baseline. No production file was edited to create this workspace.

## Non-negotiable compatibility rules

1. Preserve every existing page URL, section anchor, navigation item/order, title, content, visual layout, interaction, asset, mobile behavior and page-specific role.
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
3. New admin interfaces remain separate and must not be inserted into public navigation without approval.
4. New storage and server logic sit behind the existing interface. No redesign or visible behavior change without explicit approval.
5. All private/member data must be served through permission-checked boundaries. No browser-held service credentials or client-supplied role authority.
6. Legacy CSV/Google Sheets are controlled migration/import-export sources, not an assumed permanent runtime database.
7. Preserve source provenance, historical values, permanent member identity, artifact assignments and audit history.
8. Do not promote this branch to GitHub Pages or change repository settings without separate approval.
9. Do not modify `main` or production without separate explicit approval.

## Current verified boundaries

- Root-level public site files remain the frozen baseline from `398ca8424911eca040a7ae19abe3c2fcdc2647d4`.
- `nova-next/site/` is the isolated working copy.
- The repository contains a Supabase/PostgreSQL prototype with known security gaps. It is not provisioned or approved for real data.
- Firebase/Firestore scaffolding and default-deny rules exist as one candidate design, not a working or selected backend.
- Firebase SQL Connect and Cloudflare Workers + D1 are additional candidates in the active comparison.
- **No backend is currently selected.** The previous Firestore decision was reopened on 2026-12-24.
- No real participant data is connected; NOVA NEXT is not deployed.
- CI checks and static source reviews are not live backend security, load, browser or production tests.

## Governing documents

- `PRODUCT-ARCHITECTURE-CONTRACT.md` — platform-neutral product boundaries, NOVA Mind scope and unresolved decisions.
- `IMPLEMENTATION-ROADMAP.md` — dependency-aware phases and evidence-based exit gates.
- `ARCHITECTURE-DECISION.md` — current backend decision boundary and four-candidate evaluation.
- `DATA-MODEL-PLATFORM-COMPARISON.md` — common comparison framework.
- `AUTHORIZATION-MODEL.md` and `SECURITY-TEST-MATRIX.md` — product access contract and synthetic security tests.
- `SECURITY-AUDIT-2026-12-24.md` — static audit findings; not a penetration test.
- `KNOWN-GAPS.md` and `compatibility-manifest.json` — legacy baseline facts and compatibility requirements.

## Build order

Follow `IMPLEMENTATION-ROADMAP.md`. Do not use an old flat checklist as a completion estimate. Platform selection, security, module delivery, migration, regression and release each have separate exit criteria.

## Release boundary

No real-data migration, production configuration, merge to `main`, GitHub Pages deployment or public release is authorized by the existence of this branch or its documentation.
