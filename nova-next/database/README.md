# Database migration draft

`001_core_schema.sql` is a first-pass relational model for NOVA NEXT.

It covers:
- stable member IDs and nickname history;
- rank history with manual decisions;
- contributions with category snapshots and separate financial destinations;
- an expandable artifact catalogue with versions, tags, unresolved relations, and many-to-many assignments;
- awards, events, participants, and budget entries;
- controlled import batches and raw source rows;
- administrator roles, permissions, and audit log;
- public projection views and row-level security policies.

## Important

This is a draft and has **not** been applied to a Supabase project. Before applying it:
1. review all policies and column grants;
2. test in a disposable development project;
3. confirm the exact public/private fields for Hall of Fame, Galaxy, Budget, and Events;
4. implement and test server-side RPC/Edge Functions for multi-table operations;
5. bootstrap the first primary administrator securely.

No Supabase URL, anon key, service-role key, password, or other secret belongs in this repository.
