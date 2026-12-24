# NOVA NEXT — workload estimate and free-tier budget

**Date:** 2026-12-24  
**Status:** planning estimate only; not measured production traffic.  
**Branch:** `nova-next/rebuild-base-2026-12-22`

## 1. Planning inputs

User-provided planning range:

- Registered participants: **100–1,000**.
- Site visits: **10,000–50,000 per month**.
- Primary budget target: **$0 recurring monthly cost**.

These are not measurements. A visit is not automatically a login, an API call, a database read, or a unique user. Static page views and media delivered from a CDN should not be counted as database requests.

## 2. What is known about the current NOVA NEXT scope

Repository review on 2026-12-24 found the following planned public data endpoints in `app/README.md` and `app/nova-next-data-client.js`:

- member roster and member dossier;
- artifact catalogue and artifact detail;
- artifact assignments;
- events;
- Hall of Fame contribution pages;
- budget summary;
- journal.

The separate admin workspace currently has working UI sections for dashboard, member directory/dossiers, artifact catalogue, contributions, and contribution status. Import preview/commit/rollback, event/expedition management, budget management, deputy/permission management, audit viewer, and backup/restore controls remain to be built.

The current public website copy is not connected to a live NOVA NEXT backend. No production usage metrics exist in this branch.

## 3. Traffic arithmetic

| Monthly visits | Average visits/day (30-day month) |
|---:|---:|
| 10,000 | 333 |
| 25,000 | 833 |
| 50,000 | 1,667 |

Average daily traffic hides peaks. A launch, event, announcement, or expedition could concentrate many visits into a short period. A reasonable test should include a **10× daily burst** against the average, not only a smooth monthly average.

## 4. API request scenarios

Static HTML, CSS, JavaScript, fonts, and public images should be delivered from the static host/CDN and do not need to contact the database on every page load. The following are explicit planning assumptions for data-backed API traffic, not observed behavior:

| Scenario | Visits/month | API calls/visit (assumption) | API requests/month | Average requests/day |
|---|---:|---:|---:|---:|
| Low | 10,000 | 1 | 10,000 | 333 |
| Expected | 25,000 | 2 | 50,000 | 1,667 |
| High | 50,000 | 4 | 200,000 | 6,667 |

At a 10× burst, the high scenario is approximately 66,700 API requests/day. This remains below Cloudflare Workers Free's published 100,000 requests/day limit, but the headroom is not unlimited. A burst above 15× the monthly average, retries, background jobs, or multiple API calls per screen can exhaust it.

**Design target:** aim for 1–3 API calls on a typical data-backed page visit, paginate larger lists, combine related small summaries where safe, and avoid loading private profile data until an authorized user opens it.

## 5. Database row/document work

The number of API requests is not enough to predict database quota usage. One request may read one row or thousands.

### Cloudflare D1 planning envelope

D1 Free currently documents 5 million rows read/day, 100,000 rows written/day, and 5 GB total storage. For the high average traffic case (6,667 requests/day):

| Average rows read per API request | Approx. rows read/day |
|---:|---:|
| 10 | 66,670 |
| 50 | 333,350 |
| 250 | 1,666,750 |
| 500 | 3,333,500 |
| 750 | 5,000,250 |

At this traffic level, poorly bounded scans averaging around 750 rows per API request could exceed the free daily read quota. Indexed lookups, bounded pagination, compact projections, and measured row-read metrics are therefore mandatory. Do not return a full member directory or all history to every visitor.

Writes are likely much lower than reads for a community site with 100–1,000 participants, but no reliable write rate has been measured. Admin operations, imports, and audit events must be load-tested separately.

### Firestore planning envelope

Firestore Free documents 50,000 document reads/day, 20,000 writes/day, and 20,000 deletes/day. At 1,667 visits/day in the high scenario, the average budget is only about **30 document reads per visit** if every visit generated reads (50,000 / 1,667). If only 20% of visits use Firestore, the allowance becomes about 150 reads per data-backed visit. These are averages; peak days and repeated reads matter.

A page that loads a 1,000-member roster as 1,000 documents for each visit is not compatible with this free read allowance. Use a small, safe, paginated public projection—or avoid anonymous roster reads entirely in line with NOVA's profile-privacy rules. Do not mistake “50,000 reads/day” for “50,000 visitors/day.”

### Supabase planning envelope

Supabase Free currently documents 500 MB database size, 1 GB file storage, and 5 GB egress. It does not impose the same simple daily document-read quota as Firestore, but response size and egress matter.

At 50,000 visits/month:
- 20 KB of backend response data per visit is approximately 1 GB/month.
- 50 KB per visit is approximately 2.5 GB/month.
- 100 KB per visit is approximately 5 GB/month.

This is a rough transfer estimate, not a vendor billing calculator. It excludes protocol overhead and any other egress. It demonstrates why public projections should be compact and cacheable where privacy allows. Private member responses must not be put into shared public caches.

## 6. Storage and media strategy

The data volume for 1,000 member records, nickname/rank histories, contributions, artifacts, assignments, events, and audit rows should be measured from a representative synthetic dataset before selecting a platform. It is not responsible to claim an exact database size without that dataset.

To protect the $0 budget:

- Keep large decorative SVGs, site CSS/JS, public audio, and static artwork on the static host/CDN rather than repeatedly serving them from database storage.
- Do not store large animation frames or video blobs in the relational database.
- Keep private member photos out of public/static paths; if photo storage is required, include its storage and egress separately in the platform comparison.
- Use thumbnails and lazy loading for image galleries.
- Store structured metadata and image references separately.
- Keep audit evidence compact and define a retention/export policy before real data is imported.

## 7. Practical optimization rules shared by all candidates

1. **Static-first:** pages and immutable assets are served by the CDN/static host. Database requests only fetch dynamic data.
2. **Small projections:** public-safe responses include only fields needed by that screen. Never expose full member profiles through a “public roster” shortcut.
3. **Pagination:** member, artifact, contribution, event, and journal lists use bounded pages/cursors.
4. **No eager dossier loading:** fetch a dossier only after an authorized participant opens it.
5. **Cache only safe data:** public artifact descriptions or public event summaries may be cached. Private profiles, permissions, sessions, and admin responses must not enter shared caches.
6. **Avoid N+1 calls:** fetch related data in a bounded query or a small number of endpoints.
7. **Idempotent writes:** retryable admin actions carry request/idempotency identifiers and are enforced by the trusted backend.
8. **Measure:** record API requests, response bytes, DB rows/documents read/written, CPU time, latency, and quota errors.
9. **Protect peaks:** test 10× average traffic and retry storms; quota exhaustion must fail safely without bypassing authorization.
10. **Back up:** test export and restore independently of the platform's advertised free-tier backup features.

## 8. Candidate implications at the current planning range

| Candidate | Likely pressure point | Preliminary interpretation |
|---|---|---|
| Cloudflare Workers + D1 | D1 rows scanned/request, 10 ms Worker CPU, 100k requests/day | Strong apparent quota headroom if queries are indexed and bounded. Custom auth/session and recovery need proof. |
| Supabase Free | 5 GB egress, 500 MB DB, inactivity pause, no automatic backups | API request count itself is not the main free-tier constraint. Compact responses and an external tested backup process are important. |
| Firebase Auth + Firestore | 50k document reads/day, 20k writes/day; Blaze billing for Functions/Storage | Most sensitive to per-visit document fan-out. Billing account/overage risk remains a separate gate. |
| Firebase SQL Connect + Cloud SQL | Cloud SQL baseline charge after trial | Does not fit strict $0 recurring cost even if request volume is small. |

This is a workload-fit assessment, not a final platform ranking. Security and operational tests remain mandatory.

## 9. Unknowns to measure in the first prototype

- What fraction of 10,000–50,000 visits is anonymous versus authenticated?
- Which pages are most visited: landing, Galaxy, Hall of Fame, artifact catalogue, events, budget, journal?
- Is the Galaxy roster available to anonymous visitors, or is it restricted to authenticated members under the approved profile-privacy model?
- How many artifact entries are guest-visible, and how many are loaded per page?
- Typical dossier size and number of tabs/data records fetched when opened.
- Average contribution history returned per Hall of Fame dossier.
- Expected number and size of private profile photos.
- Monthly admin write volume, import frequency, and event/expedition activity.
- Peak traffic multiplier during announcements or events.
- Whether a payment card/billing account is acceptable when the actual monthly invoice remains $0.

Do not invent answers to these questions. Instrument the prototype or resolve the product rule before final sizing.

## 10. Next validation step

Build a synthetic load-test dataset at the upper planning bound (1,000 participants, current artifact catalogue plus representative histories, events, contributions, assignments, and audit records). Run the same read/write flows against disposable environments for Cloudflare D1 and Supabase first; include Firestore only if its billing-account condition is acceptable.

Measure:
- requests/day and peak requests/second;
- database rows/documents read and written per screen;
- response bytes and monthly egress projection;
- Worker CPU and latency where applicable;
- error behavior at quota limits;
- export/restore duration and correctness.

No live participant data, production database, production branch, or deployment is authorized by this document.
