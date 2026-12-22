# NOVA ADMIN — separate administrative workspace

This folder contains the first NOVA NEXT administration interface. It is not linked from the public navigation, is not deployed, and does not modify the existing NOVA pages.

## Current working sections

- Sign in with Supabase Auth email/password.
- Dashboard permission summary.
- Member directory, profile edit, nickname history, manual rank assignment.
- Artifact catalogue with cursor-based loading, a Ukrainian plain-language artifact passport, version history, and individual/shared/special assignment controls.
- Readable design and device-animation fields; hidden structured metadata is preserved when visible fields are edited.
- Contribution categories, contribution entry, pending/confirmed/cancelled workflow.

## Still to be built

- Bulk artifact assignment tools and richer rule validation.
- Import preview/reconciliation/atomic commit/rollback.
- Deputy/account management and granular permission editor.
- Event and expedition management.
- Budget management.
- Audit log viewer, backup and restore controls.
- Member search across nickname history and pagination for large data sets.

## Development setup (not yet configured)

1. Create a separate Supabase development project.
2. Apply the reviewed migrations in `../database/` and run `../supabase/tests/`.
3. Configure the Edge Function secrets/variables described in `../supabase/functions/nova-api/README.md`.
4. Copy `config.example.js` to `config.local.js` and set the development URL and publishable key.
5. Serve this folder through a local HTTP server; do not open the module page using file://.
6. Create the first user in Supabase Auth and bootstrap the primary-admin row through a secure one-time database operation.
7. The local preview origin is pre-allowed as `http://localhost:4173`; from the repository root run `python -m http.server 4173` and open `http://localhost:4173/nova-next/admin/`.
7. Test sign-in, RLS, permissions, and all transactions before using real data.

The Supabase publishable/anon key is intended for browser clients only when RLS is correctly configured. Never use a service-role/secret key here. The authentication session is stored in sessionStorage in this initial admin interface.

## Safety boundaries

- No project URL or key is committed.
- No service-role key is accepted by the browser data client.
- The admin UI is not itself an authorization boundary. Every operation is checked in the Edge Function and database.
- The current admin UI is a development interface, not production-ready.
