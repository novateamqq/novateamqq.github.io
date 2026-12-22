# NOVA NEXT Edge API (first administrative slice)

This Edge Function is the server-side boundary for the new data model. It is not deployed yet.

## Implemented public GET routes

- `/public/members` and `/public/members/:memberCode`
- `/public/member-dossiers/:memberCode` (member, rank history, public awards, active public artifacts, and hall-visible confirmed contributions). The client-side dossier model keeps monetary totals grouped by currency and non-monetary quantities grouped by category and unit; it never merges unlike measures. The public Hall-of-Fame integration has a separate nickname-to-member-code resolver and must reject missing or changed nicknames rather than guessing identities.
- `/public/artifacts` and `/public/artifacts/:artifactId`
- `/public/artifact-assignments`
- `/public/events`
- `/public/budget-summary`
- `/public/journal`

Public reads use explicit safe views. The individual contributions table is not exposed to anonymous clients.

## Implemented admin reads

- Dashboard counts, filtered by current permissions.
- Member search and member dossier.
- Rank list (separate rank permission).
- Artifact search and artifact dossier, including versions and assignments. Catalogue search uses stable `catalog_order` cursors and does not impose a total catalogue limit.
- Contribution categories and contribution search.
- Administrator list (read only).

## Implemented audited admin mutations

- Create member.
- Update member profile fields.
- Change nickname while retaining nickname history.
- Assign manual rank with a reason and rank history.
- Create and update artifact records with version snapshots.
- Assign artifact to member.
- Create a contribution.
- Confirm or cancel a contribution; a confirmed contribution directed to the NOVA budget is reconciled with one linked hidden budget entry.

The server calls audited transactional PostgreSQL functions; it does not perform direct browser table writes.

## Not implemented yet

- Import preview, member reconciliation, atomic commit, rollback.
- Administrator/deputy role and permission changes.
- Event and expedition changes.
- General budget entry management.
- Full audit-log viewer and backup/restore.
- The public Hall of Fame contribution projection needs a final visibility policy to preserve current appearance while defining exactly which fields are public.
- The separate artifact-assignment interaction in the admin UI is still being completed.

## Security model

- Public/publishable key is used only as the `apikey` value.
- A user JWT is sent as `Authorization: Bearer ...`.
- Each admin request validates the JWT with Supabase Auth and calls `nova_has_permission`.
- Database calls are performed with the caller-scoped public client so RLS remains active.
- No service-role/secret key is used.
- `verify_jwt = false` is required for the mixed public-read function; the handler manually validates user tokens for admin routes. This must be reviewed with live RLS tests before deployment.

## Deployment prerequisites

- Apply reviewed migrations in a disposable Supabase project.
- Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (or `SUPABASE_ANON_KEY`) as Edge Function variables.
- Set `NOVA_ALLOWED_ORIGINS` to the exact test origin.
- Test anon, ordinary authenticated user, primary admin, and least-privilege deputies.
- Do not deploy until database and Edge Function tests pass.
