# NOVA NEXT — Rank data sources and import rules

## Two different sources, two different meanings

The rank-related Google Sheets tabs are not duplicates and must not be merged as if they represented the same thing.

| Source | Meaning | Import destination |
|---|---|---|
| Published CSV `gid=77328216` | Rank criteria / conditions for obtaining a rank. Conditions may include contribution thresholds, but a rank may also be earned or granted through non-monetary criteria. | Rank definitions and criteria catalogue |
| Published CSV `gid=1208070091` | The ranks actually assigned to members and currently in effect. | Each member's current assigned rank |

The contributions sheet `gid=0` is a separate source of contribution history. Its numeric values must not be assumed to be money.

## Critical domain rule

**Criteria do not automatically determine a member's current rank.**

A member's current rank is the explicitly assigned rank from the current-assignment source, or a later documented administrator decision. Do not recalculate or overwrite it from contribution totals or from the criteria table during import.

The criteria table describes what can qualify someone for a rank. It does not prove that a member has met the criteria, nor that the rank was assigned.

## Import behavior

1. Import rank criteria as definitions, preserving source labels, ordering, thresholds, conditions, and any non-monetary requirements that exist in the source.
2. Import current assigned ranks separately, linked to members through a reviewed identity mapping.
3. Preserve rank-at-time snapshots from contribution rows independently; do not rewrite them to match today's rank.
4. Do not invent rank-change dates or historical rank events from the current-rank sheet.
5. If a member appears in contribution data but has no unambiguous current-rank assignment, flag the member for reconciliation rather than guessing.
6. If the criteria sheet and current-rank sheet use different rank labels or numbering, preserve the original values and create an explicit reviewed mapping. Never silently match by row order.
7. Non-monetary qualification must be supported in the data model. A rank must not be modelled as requiring a financial contribution.

## Safety boundary

This is a source interpretation and import rule only. It does not change the production site, write to Firebase, or assign any rank to any member. Actual import should first produce a preview and a reconciliation report for review.
