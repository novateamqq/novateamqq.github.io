# Database tests

Run in a disposable development Supabase project after the migrations:

1. supabase db reset
2. supabase test db

The smoke test checks:
- required public-view privileges;
- no anonymous access to private columns, individual contributions, or ID sequences;
- no direct authenticated writes to the audit log;
- row-level filtering of members, artifacts, assignments, budget totals, and journal entries.

These tests have not been run yet because no Supabase project is provisioned. They are part of the migration acceptance gate, not evidence that the database is already secure.
