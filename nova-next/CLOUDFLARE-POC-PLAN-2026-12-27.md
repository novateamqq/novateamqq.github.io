# NOVA NEXT — Cloudflare Workers + D1 proof of concept

Date: 2026-12-27
Status: proposed test candidate; not a final backend decision.

## Hard constraints

- No bank card, payment method, billing profile, or paid account.
- Use only free-tier resources that can be created without payment details.
- Never enable a paid plan or automatic upgrade.
- Use synthetic test data only; no real member data.
- Do not modify production `main`, the production site, Google Sheets, or existing Supabase/Firebase prototypes.
- If the provider requires payment details at any step, stop and report; do not proceed.

## Candidate

Cloudflare Workers Free + D1 Free is the first candidate for a practical test because Cloudflare advertises Workers Free signup without a credit card and D1 has an included Free tier. This is not yet an approved production architecture.

## Free-tier limits to design around

- Workers Free: 100,000 requests per day and 10 ms CPU time per request.
- D1 Free: 5 million rows read per day, 100,000 rows written per day, 5 GB total account storage, up to 10 databases, and 500 MB maximum size per database (verify current dashboard limits before provisioning).
- When D1 free daily read/write limits are reached, queries fail until the daily reset; the application must show a controlled temporary-unavailable state and must never attempt a paid upgrade.
- Supabase Free remains a comparison reference only; free projects can pause after inactivity and free-tier backup guarantees are limited.

## Proof-of-concept scope

Use one small, disposable vertical slice:

1. Guest starts a sample quest without signing in.
2. Guest progress is stored locally and can be exported/imported for account linking.
3. A test identity signs in through a separately evaluated authentication provider; do not invent password storage or roll custom authentication.
4. Server verifies identity and resolves the account's member/guest permissions.
5. Guest progress is validated and linked to the signed-in test account exactly once.
6. Quest answers are checked server-side; correct answers and reward outcomes are not exposed in browser code.
7. Progress and attempt history survive sign-out/sign-in and a second device/browser session.
8. Direct API requests with forged identity, another user's ID, duplicate submissions, or unauthorized fields are denied.
9. A basic export/restore drill verifies that test data can be recovered.

## Pass/fail gates

The candidate passes only if:
- Account creation and sign-in work without a payment method or billing profile.
- The Worker is the only path to protected D1 data; browser code has no database credentials.
- Server-side authorization rejects forged identities and unauthorized reads/writes.
- Guest progress linking is idempotent and cannot duplicate unique rewards.
- Server-side answer validation prevents answer/reward tampering.
- Daily quota exhaustion fails safely without billing or data corruption.
- A backup/export can be restored and checked.

A successful deploy or a working demo alone is not sufficient evidence.

## Not in this proof of concept

- Production deployment or custom-domain cutover.
- Real participant data.
- Team quests, team chat, private messages, or moderation tools.
- Promo-code issuance or real in-game rewards.
- Import/export integration with Google Sheets.
- Any change to production `main`.

## Current non-actions

No Cloudflare account, Worker, D1 database, authentication provider, billing profile, payment method, or deployment has been created or configured by this document. The file records the test plan only.
