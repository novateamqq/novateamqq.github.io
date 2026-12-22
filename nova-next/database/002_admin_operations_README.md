# Transactional admin operations

This migration adds audited, server-side database operations. Functions are SECURITY DEFINER, therefore each function performs an explicit permission check using the caller's authenticated identity before changing records.

Implemented operations:
- create a member and initial nickname in one transaction;
- update permitted member profile fields;
- change nickname while retaining history;
- assign a manual rank with a reason and history;
- create/update artifact records while preserving version snapshots;
- assign an artifact to a member, allowing multiple active holders where the rules permit;
- create a contribution with an optional recipient member;
- confirm/cancel a contribution and reconcile a linked NOVA budget entry.

The functions append audit records through a private SECURITY DEFINER helper. Direct inserts/updates/deletes on the audit table are revoked from authenticated clients.

Financial contribution destinations are explicit:
- nova_budget: money enters the NOVA budget;
- direct_to_player: money is directed to a participant and is not counted in the NOVA budget;
- not_financial / unknown: no invented monetary amount.

A budget entry created from a contribution is hidden from public summaries by default (is_public=false) until an administrator explicitly publishes it.

This migration has NOT been applied. Test it in a disposable Supabase project, including concurrency, RLS, permission denial, uniqueness, and audit rollback scenarios before any real data import.
