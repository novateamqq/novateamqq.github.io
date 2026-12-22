const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(
  path.join(__dirname, "..", "nova-next-data-client.js"),
  "utf8"
);

function makeClient({ token = null, response = { data: [] } } = {}) {
  const calls = [];
  const window = {
    fetch: async (url, options) => {
      calls.push({ url, options });
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify(response)
      };
    }
  };

  vm.runInNewContext(source, { window, Set, Error, Object, String, JSON, Promise });
  return { api: window.NOVA_NEXT_DATA, calls, window, token };
}

test("client starts in a safe unconfigured state", () => {
  const { api } = makeClient();
  assert.equal(api.getStatus().configured, false);
  assert.equal(api.getStatus().mode, "not-configured");
});

test("client refuses service-role secrets", () => {
  const { api } = makeClient();
  assert.throws(
    () => api.configure({ serviceRoleKey: "must-never-be-in-browser" }),
    (error) => error.code === "SERVICE_ROLE_KEY_REJECTED"
  );
  assert.throws(
    () => api.configure({ service_role_key: "must-never-be-in-browser" }),
    (error) => error.code === "SERVICE_ROLE_KEY_REJECTED"
  );
});

test("anonymous public requests send the publishable key only in apikey", async () => {
  const { api, calls } = makeClient();
  api.configure({
    apiBaseUrl: "https://example.supabase.co/functions/v1/nova-api",
    publicApiKey: "sb_publishable_test"
  });

  await api.public.getMembers();

  assert.equal(calls.length, 1);
  assert.equal(calls[0].options.headers.apikey, "sb_publishable_test");
  assert.equal(calls[0].options.headers.Authorization, undefined);
  assert.equal(calls[0].options.method, "GET");
  assert.equal(calls[0].options.credentials, "omit");
});

test("authenticated admin requests use the real user JWT", async () => {
  const { api, calls } = makeClient();
  api.configure({
    apiBaseUrl: "https://example.supabase.co/functions/v1/nova-api",
    publicApiKey: "sb_publishable_test",
    getAccessToken: async () => "test-user-access-token"
  });

  await api.admin.getDashboard();

  assert.equal(calls[0].options.headers.apikey, "sb_publishable_test");
  assert.equal(calls[0].options.headers.Authorization, "Bearer test-user-access-token");
  assert.match(calls[0].url, /\/admin\/dashboard$/);
});

test("public methods cannot be redirected into admin routes", async () => {
  const { api, calls } = makeClient();
  api.configure({
    apiBaseUrl: "https://example.supabase.co/functions/v1/nova-api",
    publicApiKey: "sb_publishable_test"
  });

  await api.public.getMember("../../admin/dashboard");

  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /\/public\/members\//);
  assert.doesNotMatch(calls[0].url, /\/admin\/dashboard$/);
});

test("member and artifact identifiers are URL encoded", async () => {
  const { api, calls } = makeClient();
  api.configure({
    apiBaseUrl: "https://example.supabase.co/functions/v1/nova-api",
    publicApiKey: "sb_publishable_test"
  });

  await api.public.getArtifact("AR 001/тест");

  assert.match(calls[0].url, /AR%20001%2F/);
});

test("public artifact catalogue supports cursor pagination", async () => {
  const { api, calls } = makeClient();
  api.configure({
    apiBaseUrl: "https://example.supabase.co/functions/v1/nova-api",
    publicApiKey: "sb_publishable_test"
  });

  await api.public.getArtifactsPage({ limit: 50, cursor: 120 });

  assert.ok(calls[0].url.endsWith("/public/artifacts?limit=50&cursor=120"));
});

test("admin artifact search sends page size and cursor", async () => {
  const { api, calls } = makeClient();
  api.configure({
    apiBaseUrl: "https://example.supabase.co/functions/v1/nova-api",
    publicApiKey: "sb_publishable_test",
    getAccessToken: async () => "admin-user-jwt"
  });

  await api.admin.getArtifactsPage({ limit: 60, cursor: 240, query: "AR-2" });

  assert.ok(calls[0].url.endsWith("/admin/artifacts/search"));
  assert.deepEqual(JSON.parse(calls[0].options.body), {
    limit: 60, cursor: 240, query: "AR-2"
  });
  assert.equal(calls[0].options.headers.Authorization, "Bearer admin-user-jwt");
});

test("Hall of Fame contribution feed uses a separate public projection", async () => {
  const { api, calls } = makeClient();
  api.configure({
    apiBaseUrl: "https://example.supabase.co/functions/v1/nova-api",
    publicApiKey: "sb_publishable_test"
  });

  await api.public.getHallContributionsPage({ limit: 200, offset: 200 });

  assert.ok(calls[0].url.endsWith("/public/hall-contributions?limit=200&offset=200"));
  assert.equal(calls[0].options.headers.Authorization, undefined);
});

test("anonymous admin calls do not impersonate a logged-in user", async () => {
  const { api, calls } = makeClient();
  api.configure({
    apiBaseUrl: "https://example.supabase.co/functions/v1/nova-api",
    publicApiKey: "sb_publishable_test"
  });

  await api.admin.getDashboard();

  assert.equal(calls.length, 1);
  assert.ok(calls[0].url.endsWith("/admin/dashboard"));
  assert.equal(calls[0].options.headers.apikey, "sb_publishable_test");
  assert.equal(calls[0].options.headers.Authorization, undefined);
});


test("public member dossiers are requested by the stable public member code", async () => {
  const { api, calls } = makeClient();
  api.configure({
    apiBaseUrl: "https://example.supabase.co/functions/v1/nova-api",
    publicApiKey: "sb_publishable_test"
  });

  await api.public.getMemberDossier("NOVA-M-0007 / test");

  assert.equal(
    calls[0].url,
    "https://example.supabase.co/functions/v1/nova-api/public/member-dossiers/NOVA-M-0007%20%2F%20test"
  );
  assert.equal(calls[0].options.headers.Authorization, undefined);
});
