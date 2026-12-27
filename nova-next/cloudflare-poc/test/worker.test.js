import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

test("health reports local bindings without exposing secrets", async () => {
  const response = await worker.fetch(
    new Request("https://nova-next.test/health"),
    { DB: {}, FIREBASE_PROJECT_ID: "synthetic-project" }
  );
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.database_binding_configured, true);
  assert.equal(body.authentication_configured, true);
  assert.equal("FIREBASE_PROJECT_ID" in body, false);
});

test("protected account endpoint rejects missing bearer token", async () => {
  const response = await worker.fetch(
    new Request("https://nova-next.test/api/me"),
    {
      DB: { prepare() { throw new Error("DB must not be queried before authentication"); } },
      FIREBASE_PROJECT_ID: "synthetic-project"
    }
  );
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "authentication_required" });
});

test("protected account endpoint rejects malformed bearer token", async () => {
  const response = await worker.fetch(
    new Request("https://nova-next.test/api/me", {
      headers: { authorization: "Bearer definitely-not-a-jwt" }
    }),
    {
      DB: { prepare() { throw new Error("DB must not be queried for an invalid token"); } },
      FIREBASE_PROJECT_ID: "synthetic-project"
    }
  );
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "invalid_or_expired_identity_token" });
});

test("unknown routes are not exposed", async () => {
  const response = await worker.fetch(
    new Request("https://nova-next.test/private-admin"),
    {}
  );
  assert.equal(response.status, 404);
});
