# NOVA NEXT Edge API (read-only first slice)

This function is a first implementation of the API contract.

## Implemented

Public GET:
- members and single member;
- artifacts and single artifact;
- artifact assignments;
- events;
- budget summary;
- journal.

Admin GET/POST search:
- dashboard (permission-filtered counts);
- member search;
- artifact search;
- administrator list.

All database requests use a Supabase client scoped to the caller's public API key and, when present, their user JWT. No service-role key is used. Admin requests validate the Supabase Auth user and call nova_has_permission before reading admin data. RLS remains active.

## Intentionally not implemented yet

Create/update operations, rank changes, nickname changes, artifact assignment, contributions, import commit/rollback, and admin permission changes return HTTP 501 after checking the caller's permission. Those operations must be implemented as validated transactional database functions with audit logging before the UI enables them.

## Deployment prerequisites

- Apply and test the reviewed SQL migration in a development Supabase project.
- Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (or legacy SUPABASE_ANON_KEY) as Edge Function environment variables.
- Set NOVA_ALLOWED_ORIGINS to the exact preview and production origins used.
- Keep verify_jwt=false only because this function has anonymous public reads. The handler validates any user token itself and requires permissions for every admin route.
- Run Supabase RLS tests for anon, ordinary authenticated users, primary admin, and each deputy permission set.

This function is not deployed. No production page calls it yet.
