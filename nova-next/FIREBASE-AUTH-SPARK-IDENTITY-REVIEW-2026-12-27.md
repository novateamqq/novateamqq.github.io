# NOVA NEXT — no-card identity provider review

**Date:** 2026-12-27  
**Status:** provisional technical finding; authentication provider not selected for production.  
**Branch:** `nova-next/phase-1-cloudflare-poc-2026-12-27`

## Decision boundary

The user approved a hard constraint: no bank card, no payment method, and no billing account. Do not enable a paid plan, attach billing, or proceed through any setup flow that asks for payment details. If a provider unexpectedly requires payment details, stop.

This review does not select the production backend and does not authorize production deployment or real participant data.

## Candidate identity arrangement for the proof of concept

- **Application API/database candidate:** Cloudflare Workers Free + D1 Free.
- **Identity candidate:** Firebase Authentication on the no-cost Spark plan, using email/password or another explicitly confirmed no-cost provider.
- **Firebase Firestore, Cloud Functions, Cloud Storage, SQL Connect, phone/SMS authentication, and Identity Platform upgrade are not part of this arrangement.**
- Firebase UID is an external authentication identifier only. NOVA's permanent `member_id`, guest/member status, role, and permissions remain in D1 as server-owned records.
- The browser sends a Firebase ID token to the Worker over HTTPS. The Worker must verify the token signature and claims before reading or changing D1. The Worker then resolves the Firebase UID to NOVA-owned account/member records and checks permissions from D1. Never trust client-supplied roles, member IDs, scores, or success flags.
- Do not store NOVA roles or membership status as client-controlled profile metadata or rely on browser state for authorization.

## Evidence from current official documentation

1. Firebase's Spark plan says no payment information is needed to start or use only no-cost Firebase products. Most Authentication options are no-cost; phone authentication is paid-tier and must be excluded.
2. Firebase documents how a custom backend can verify Firebase ID tokens using a third-party JWT library. Required checks include RS256 signature, key ID, expiry, issued-at, audience, issuer, non-empty subject, and authentication time. The Worker implementation must use maintained, tested JWT code and cache Google's public signing keys according to their cache headers.
3. Cloudflare advertises Workers Free without a credit card. Workers Free currently includes 100,000 requests/day and 10 ms CPU time per invocation. D1 Free currently includes 5 million rows read/day, 100,000 rows written/day, 5 GB total account storage, and a 500 MB per-database size limit.
4. Exceeding D1 free daily read/write limits causes queries to fail until the quota resets. The application must fail safely; it must never try to upgrade automatically.

## Risks and unresolved checks

- Verify the actual account-creation and project-creation flows still permit setup without adding payment details. Documentation is not proof that the user's particular signup flow will not prompt for them.
- Verify Firebase email/password registration, email verification/reset delivery, rate limits, abuse protections, and account recovery on Spark.
- Verify Worker-compatible JWT verification, signing-key refresh/cache behavior, and token expiration handling.
- Decide how quickly a disabled or deleted Firebase identity must lose access. A valid, not-yet-expired ID token may remain usable unless revocation/disabled-user checks or a short-lived NOVA session strategy is added.
- Firebase Auth Spark and Cloudflare Free are external services with free-tier limits and provider dependency. This is a candidate for a disposable experiment, not a guarantee of permanent free production hosting.
- No user password is ever stored in D1 or handled by NOVA code.

## Required next experiment

Use synthetic test accounts only. Before provisioning anything, inspect both signup flows and stop if either requests payment details. If both pass:

1. Create a disposable Firebase Spark project with email/password only.
2. Create a local Worker + local D1 database; do not deploy or attach billing.
3. Verify a valid Firebase ID token in the Worker.
4. Reject malformed, expired, wrong-project, wrong-issuer, wrong-signature, and missing-token requests.
5. Map the verified UID to a synthetic NOVA account record in D1; prove that a forged `member_id` or role in the request body is ignored.
6. Test disabled-account/revocation behavior and document the residual token-validity window.
7. Only then add quest progress and server-side answer checking.

## Current non-actions

No Firebase project, Cloudflare account, Worker, D1 database, billing profile, payment method, identity provider, or deployment has been created or configured by this document. This is a research and test-plan record only.
