# NOVA NEXT — working copy of the existing site

This folder is the byte-for-byte copy of all 57 files from the approved legacy baseline commit.

- Source baseline: `398ca8424911eca040a7ae19abe3c2fcdc2647d4`
- Original public pages, page-specific styles, scripts, assets, audio, rank pages, expeditions, and navigation are preserved.
- Root-level repository pages remain the immutable reference snapshot.
- New NOVA NEXT data adapters and integration code will be added only inside this working copy.
- Do not add the admin panel to the public navigation.
- This folder is not deployed and has no live database configuration.
- Its relative page paths and filenames are kept so the site can later be promoted to the root without redesigning routes.

Before any deployment, compare the rendered pages against the legacy reference on desktop, tablet, and mobile.

## Public roster data bridge

`galaxy-map.html` now loads an optional data bridge. In `mode: "legacy"` it makes no changes to data loading. In `mode: "api"`, it requests public members from the NOVA NEXT API and converts only the roster into the exact CSV format that the existing Galaxy renderer already consumes. The old layout, map drawing, navigation, and interactions are untouched. API failures are not silently replaced with live CSV data; the existing visible warning/fallback handler reports the issue.

## Hall of Fame public dossier bootstrap

The working copy of `hall-of-fame.html` loads the new public data client, dossier model, roster identity adapter, and dossier loader before its legacy application script. The default public data config remains `mode: "legacy"`, so this does not switch the current contribution totals or top-10. The old page still renders its original UI. The API dossier path is available by stable member code; nickname lookup is only a verified bridge through the current public roster. Do not enable a whole-page API switch until all Hall of Fame activity and top-10 semantics have been migrated and tested.

## Hall of Fame dossier bridge

The isolated `hall-of-fame.html` loads the public member dossier model and stable-code resolver, but the new dossier mode is disabled by default (`dossierMode: "legacy"`). When explicitly configured for the test backend, the modal can refresh its existing tabs from the public dossier endpoint by stable member code. The current top-10/list contribution pipeline is not switched by this flag; it remains a separate migration task because monetary amounts, currencies, quantities, and non-monetary records must not be mixed.

## Hall of Fame dossier bridge

The isolated Hall of Fame page loads the new public dossier modules, but the default `dossierMode` is `legacy`. When explicitly set to `api`, a separate bridge listens for the existing modal to open and refreshes its existing tabs from the new public dossier. The original `hall-of-fame.js` is preserved byte-for-byte. The list and top-10 contribution source remain a separate migration task because currencies, quantities, and non-monetary records must not be merged.

`nova-next/site/nova-next-hall-dossier.js` is the optional modal overlay. It observes the existing modal and nickname text, then loads a public dossier by verified stable member code. It runs only when `dossierMode: "api"`; otherwise it exits without changes. The legacy Hall application script remains unchanged.
