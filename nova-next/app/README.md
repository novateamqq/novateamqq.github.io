# NOVA NEXT API contract

The current public pages are not yet connected to this client. It lives under nova-next/ and is deliberately not referenced by legacy HTML.

## Contract goals

- Keep existing page markup, routes, labels, and visual rendering intact.
- Move data reads/writes behind a stable API boundary.
- Never put a Supabase service-role key in the browser.
- Use the publishable/anon key for public requests and the user's Supabase Auth access token for authenticated requests.
- Enforce every admin permission server-side and with database RLS.
- Do not silently fall back from the new API to legacy CSV once a page has been migrated. A page migration must choose an explicit provider and surface its source state.
- Keep Google Sheets as an import/export source, not the runtime database.

## First API route contract

Public:
- GET /public/members
- GET /public/members/:memberCode
- GET /public/artifacts
- GET /public/artifacts/:artifactId
- GET /public/artifact-assignments
- GET /public/events
- GET /public/budget-summary
- GET /public/journal

Admin:
- Dashboard and member search/profile changes.
- Nickname and rank history operations.
- Artifact catalogue, version, and assignment operations.
- Contribution entry.
- Import preview, commit, and rollback.
- Administrator/permissions management.

The browser client is a contract wrapper. The Edge Function/API and SQL policies must validate payloads, identity, permissions, and state transitions; UI visibility is not authorization.

## Current state

- Client contract drafted in nova-next/app/nova-next-data-client.js.
- Example configuration in nova-next/app/config.example.js.
- No API server or Supabase project is provisioned.
- No page uses this client yet.
- All current pages remain byte-for-byte from the baseline commit.
