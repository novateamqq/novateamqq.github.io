# NOVA NEXT validation

This test suite protects the legacy website while NOVA NEXT is developed separately.

## What it verifies

- The baseline commit remains an ancestor of this development branch.
- Every legacy file from the baseline is unchanged; new product work stays inside the isolated workspace.
- The public navigation labels, destinations, and order remain exactly as approved.
- All pages and critical legacy modules listed in the compatibility manifest exist.
- All nine home-page anchors remain available.
- The original 36 artifact IDs, names, and legends are present.
- The 35 legacy assignments remain unique; AR-28 remains unassigned in the legacy snapshot.
- The seed package exactly matches the two legacy source files and does not invent member IDs or rarity.
- The admin panel is not inserted into public pages.
- The browser API client retains its service-role-key rejection behavior.

## Run locally

From the repository root:

```bash
node --test nova-next/tests/baseline-parity.test.cjs nova-next/app/tests/nova-next-data-client.test.cjs
```

The GitHub Actions workflow also checks syntax for the legacy JavaScript modules.

The SQL/RLS smoke test is separate. It must be run with Supabase CLI against a disposable development database after the migrations are reviewed and applied. No live Supabase project is assumed or modified by this test workflow.
