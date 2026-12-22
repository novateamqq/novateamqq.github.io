# NOVA NEXT data client tests

Run from the repository root:

```sh
node --test nova-next/app/tests/nova-next-data-client.test.cjs
```

The suite uses Node's built-in test runner and a mocked fetch implementation. It checks:
- safe unconfigured state;
- rejection of service-role keys in browser config;
- publishable key sent only in apikey;
- user JWT sent only in Authorization;
- public/admin route boundary;
- URL encoding of identifiers.

These are client-contract tests only. They do not replace Edge Function, PostgreSQL RLS, or live Supabase integration tests.
