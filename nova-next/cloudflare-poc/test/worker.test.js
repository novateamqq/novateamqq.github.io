import test from "node:test";
import assert from "node:assert/strict";
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT
} from "jose";
import worker, { createWorker } from "../src/index.js";

const PROJECT_ID = "synthetic-project";
const UID = "synthetic-firebase-uid";
const KID = "nova-test-key";

const { publicKey, privateKey } = await generateKeyPair("RS256");
const publicJwk = {
  ...(await exportJWK(publicKey)),
  kid: KID,
  alg: "RS256",
  use: "sig"
};
const localJwks = createLocalJWKSet({ keys: [publicJwk] });
const testWorker = createWorker({ getJwks: () => localJwks });

async function makeToken({
  key = privateKey,
  projectId = PROJECT_ID,
  issuer = `https://securetoken.google.com/${projectId}`,
  expiration = "1h",
  subject = UID
} = {}) {
  return new SignJWT({ firebase: { sign_in_provider: "password" } })
    .setProtectedHeader({ alg: "RS256", kid: KID })
    .setIssuer(issuer)
    .setAudience(projectId)
    .setSubject(subject)
    .setIssuedAt()
    .setExpirationTime(expiration)
    .sign(key);
}

function accountDatabase(account) {
  let lookedUpUid;
  return {
    get lookedUpUid() { return lookedUpUid; },
    prepare(sql) {
      assert.match(sql, /WHERE firebase_uid = \\?/);
      return {
        bind(uid) {
          lookedUpUid = uid;
          return { first: async () => account };
        }
      };
    }
  };
}

function requestWithToken(token) {
  return new Request("https://nova-next.test/api/me", {
    headers: { authorization: `Bearer ${token}` }
  });
}

test("health reports local bindings without exposing secrets", async () => {
  const response = await worker.fetch(
    new Request("https://nova-next.test/health"),
    { DB: {}, FIREBASE_PROJECT_ID: PROJECT_ID }
  );
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.database_binding_configured, true);
  assert.equal(body.authentication_configured, true);
  assert.equal("FIREBASE_PROJECT_ID" in body, false);
});

test("protected account endpoint rejects missing bearer token before database access", async () => {
  const response = await worker.fetch(
    new Request("https://nova-next.test/api/me"),
    {
      DB: { prepare() { throw new Error("DB must not be queried before authentication"); } },
      FIREBASE_PROJECT_ID: PROJECT_ID
    }
  );
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "authentication_required" });
});

test("protected account endpoint rejects malformed bearer token", async () => {
  const response = await testWorker.fetch(
    requestWithToken("definitely-not-a-jwt"),
    {
      DB: { prepare() { throw new Error("DB must not be queried for an invalid token"); } },
      FIREBASE_PROJECT_ID: PROJECT_ID
    }
  );
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "invalid_or_expired_identity_token" });
});

test("valid signed Firebase-style token returns server-owned account data", async () => {
  const token = await makeToken();
  const db = accountDatabase({
    account_id: 7,
    account_status: "active",
    role: "member",
    member_id: "NOVA-0007"
  });
  const response = await testWorker.fetch(requestWithToken(token), {
    DB: db,
    FIREBASE_PROJECT_ID: PROJECT_ID
  });

  assert.equal(response.status, 200);
  assert.equal(db.lookedUpUid, UID);
  assert.deepEqual(await response.json(), {
    account_id: 7,
    account_status: "active",
    role: "member",
    member_id: "NOVA-0007"
  });
});

test("token signed by an untrusted key is rejected before database access", async () => {
  const { privateKey: attackerKey } = await generateKeyPair("RS256");
  const token = await makeToken({ key: attackerKey });
  const response = await testWorker.fetch(requestWithToken(token), {
    DB: { prepare() { throw new Error("DB must not be queried for an untrusted signature"); } },
    FIREBASE_PROJECT_ID: PROJECT_ID
  });
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "invalid_or_expired_identity_token" });
});

test("expired token is rejected before database access", async () => {
  const token = await makeToken({ expiration: "2000-01-01T00:00:00Z" });
  const response = await testWorker.fetch(requestWithToken(token), {
    DB: { prepare() { throw new Error("DB must not be queried for an expired token"); } },
    FIREBASE_PROJECT_ID: PROJECT_ID
  });
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "invalid_or_expired_identity_token" });
});

test("token for another Firebase project is rejected", async () => {
  const token = await makeToken({ projectId: "another-project" });
  const response = await testWorker.fetch(requestWithToken(token), {
    DB: { prepare() { throw new Error("DB must not be queried for another project"); } },
    FIREBASE_PROJECT_ID: PROJECT_ID
  });
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "invalid_or_expired_identity_token" });
});

test("valid identity without a linked NOVA account is rejected", async () => {
  const token = await makeToken();
  const response = await testWorker.fetch(requestWithToken(token), {
    DB: accountDatabase(null),
    FIREBASE_PROJECT_ID: PROJECT_ID
  });
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: "account_not_linked" });
});

test("suspended NOVA account is rejected", async () => {
  const token = await makeToken();
  const response = await testWorker.fetch(requestWithToken(token), {
    DB: accountDatabase({
      account_id: 8,
      account_status: "suspended",
      role: "member",
      member_id: "NOVA-0008"
    }),
    FIREBASE_PROJECT_ID: PROJECT_ID
  });
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { error: "account_unavailable" });
});

test("unknown routes are not exposed", async () => {
  const response = await worker.fetch(
    new Request("https://nova-next.test/private-admin"),
    {}
  );
  assert.equal(response.status, 404);
});
