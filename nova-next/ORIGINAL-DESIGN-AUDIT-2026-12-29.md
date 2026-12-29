# NOVA NEXT — Original Design Audit
Date: 2026-12-29
Source of truth: `main` of `novateamqq/novateamqq.github.io`
Working branch: `nova-next/clean-start-2026-12-29`

## Purpose
Record the original NOVA visual language and identify what should be reused in NOVA NEXT. This is an audit only; it does not modify production `main` or copy/change site assets.

## 1. Visual identity observed in main
- Dark, deep-space background palette: near-black/navy surfaces (`#050a12`, `#0b1522`, `#061321`).
- Warm gold is the main identity accent (`#d7a84e`, `#f4d58b`), supported by restrained blue/cyan accents.
- Typography uses Exo 2 for body/UI and Rajdhani for display headings, labels, and technical accents. Some immersive pages use Jost.
- Atmospheric starfield, restrained glow, gradients, thin borders, generous section spacing, uppercase editorial headings, numbered section kickers.
- Brand mark uses a square image with rounded corners (36px desktop / 32px mobile in shared navigation), not a circular avatar.
- Shared header uses a deep navy surface, sticky positioning, thin gold-tinted bottom border, responsive collapsed mobile navigation.
- The main page's hero uses separate desktop and mobile WebP imagery with preload hints; social preview image is a separate 1200×675 asset.
- Motion is restrained and should respect `prefers-reduced-motion`.

## 2. Reusable design foundations
| Source | Reuse recommendation | Notes |
|---|---|---|
| `style.css` | Extract design tokens, typography, spacing, buttons, cards, hero, footer patterns | Do not blindly copy legacy selectors or page-specific behavior. |
| `nova-nav.css` | Reuse shared header and mobile navigation as the canonical site shell | Keep one implementation; avoid duplicate menu scripts/styles. |
| `index.html` | Use as visual reference for hero, intro, values, section rhythm and rank presentation | Preserve original as reference; adapt content for NOVA NEXT separately. |
| `assets/favicon.png` | Reuse brand mark | Preserve square rounded treatment. |
| `assets/nova-sunrise-world.webp` | Candidate desktop hero background | Confirm exact crop and contrast in browser. |
| `assets/nova-sunrise-world-mobile.webp` | Candidate mobile hero background | Keep mobile-specific image selection. |
| `assets/nova-sunrise-world-social.jpg` | Social/Open Graph preview candidate | Keep separate from hero payload. |
| `budget.css` / `budget.html` | Reference for dense functional panels, labels, inputs, result summaries | Useful design pattern for admin forms, not its finance-specific logic. |
| `galaxy-map.html` | Reference for immersive full-screen visualization | Keep special minimal logo/back navigation; do not reuse participant data/search/card logic under the private-profile model. |
| `hall-of-fame.css` / `artifact-engine.js` | Reference for artifact visual language and SVG rendering | Rebuild data/privacy integration; retain only safe, performant visual techniques. |
| `updates.html` | Reference for editorial timeline cards and update metadata | Suitable for public project journal. |

## 3. Design rules to carry forward
1. Keep NOVA recognizably NOVA: dark space atmosphere, restrained gold, cool secondary accents, Exo 2 + Rajdhani.
2. Use a shared header/footer on ordinary content pages.
3. Keep Galaxy/immersive exploration pages visually distinct with minimal navigation rather than forcing the full header.
4. Use square rounded logo treatment consistently.
5. Maintain responsive desktop/mobile image assets and test both layouts.
6. Prefer lightweight CSS/SVG over heavy animation frameworks.
7. Respect reduced-motion preferences and avoid unnecessary continuous animation.
8. Keep content readable: sufficient contrast, clear focus states, touch-friendly mobile controls.
9. Reuse design patterns, not legacy business logic or exposed personal data.

## 4. Important incompatibilities with NOVA NEXT product rules
- Original Galaxy Map publicly exposes player names/ranks and supports player search/list display. That behavior must not be carried over as-is because participant profiles are private.
- Original Hall of Fame contains a client-side access gate and CSV-based participant/dossier data. This is not administrator authentication and must not be used for private participant records.
- Original navigation includes pages/features whose data model may change. New navigation should reflect the approved NOVA NEXT information architecture, not preserve every legacy link automatically.
- Original page CSS contains page-specific and occasionally duplicated styles. Extract common tokens/components deliberately instead of importing all stylesheets wholesale.
- Existing artifact assignment data uses nickname-based mappings in places. New records must use stable `member_id`; historical mappings are migration input only.
- Existing expedition pages implement bespoke client-side logic. Keep story text, puzzles, media and visual assets where useful, but rebuild progression on the universal quest engine.

## 5. Recommended NOVA NEXT design system structure
- `assets/brand/`: approved logo and brand assets.
- `assets/hero/`: desktop/mobile hero and social preview.
- `styles/tokens.css`: colors, typography, spacing, radii, shadows, motion.
- `styles/base.css`: reset, page background, typography, accessibility defaults.
- `styles/components.css`: buttons, cards, fields, panels, badges, empty/loading/error states.
- `styles/site-shell.css`: shared header/footer and responsive navigation.
- Page-specific CSS only where a page has a genuinely unique layout.

These are recommendations, not files created in this audit.

## 6. Verification still required
This was a source-code inspection, not a browser visual regression test. Before declaring the design faithfully transferred, compare original and NOVA NEXT at:
- desktop wide (1440px+),
- laptop (1024–1280px),
- tablet (768px),
- mobile (360–430px),
- keyboard navigation and visible focus,
- reduced-motion mode,
- slow network / image loading.

Check hero crops, menu wrapping, footer logo shape, text contrast, overflow, tap targets, and page-specific navigation.

## 7. Audit conclusion
The best route is to preserve the original visual identity while extracting a clean, reusable design system. Reuse the shared navigation, typography, color tokens, hero imagery, editorial cards, functional panel patterns, and artifact SVG style. Do not transplant the legacy participant/dossier/CSV logic, old access gate, or bespoke expedition progression.

No production files were changed. No original page or asset was modified. No browser screenshots or runtime visual tests were performed in this step.
