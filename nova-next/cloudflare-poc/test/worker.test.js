import test from "node:test";
import assert from "node:assert/strict";
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT
} from "jose";
import worker, { checkFirebaseRevocation, createWorker } from "../src/index.js";

const PROJECT_ID = "synthetic-project";
const UID = "synthetic-firebase-uid";
const KID = "nova-test-key";
const API_KEY = "synthetic-web-api-key";

const { publicKey, privateKey } = await generateKeyPair("RS256");
const publicJwk = {
  ...(await exportJWK(publicKey)),
  kid: KID,
  alg: "RS256",
  use: "sig"
};
const localJwks = createLocalJWKSet({ keys: [publicJwk] });
const testWorker = createWorker({
  getJwks: () => localJwks,
  checkRevocation: async () => true
});

async function makeToken({
  key = privateKey,
  projectId = PROJECT_ID,
  issuer = `https://securetoken.google.com/${projectId}`,
  expiration = "1h",
  subject = UID,
  issuedAt = Math.floor(Date.now() / 1000),
  authTime = Math.floor(Date.now() / 1000),
  includeExp = true,
  includeIat = true,
  includeAuthTime = true
} = {}) {
  const claims = { firebase: { sign_in_provider: "password" } };
  if (includeAuthTime) claims.auth_time = authTime;

  let token = new SignJWT(claims)
    .setProtectedHeader({ alg: "RS256", kid: KID })
    .setIssuer(issuer)
    .setAudience(projectId)
    .setSubject(subject);

  if (includeIat) token = token.setIssuedAt(issuedAt);
  if (includeExp) token = token.setExpirationTime(expiration);

  return token.sign(key);
}

function accountDatabase(account) {
  let lookedUpUid;
  return {
    get lookedUpUid() { return lookedUpUid; },
    prepare(sql) {
      assert.match(sql, /WHERE firebase_uid = \?/);
      return {
        bind(uid) {
          lookedUpUid = uid;
          return { first: async () => account };
        }
      };
    }
  };
}

function env(DB) {
  return {
    DB,
    FIREBASE_PROJECT_ID: PROJECT_ID,
    FIREBASE_WEB_API_KEY: API_KEY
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
    env({})
  );
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.database_binding_configured, true);
  assert.equal(body.authentication_configured, true);
  assert.equal("FIREBASE_PROJECT_ID" in body, false);
  assert.equal("FIREBASE_WEB_API_KEY" in body, false);
});

test("protected account endpoint rejects missing bearer token before database access", async () => {
  const response = await testWorker.fetch(
    new Request("https://nova-next.test/api/me"),
    env({ prepare() { throw new Error("DB must not be queried before authentication"); } })
  );
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "authentication_required" });
});

test("protected account endpoint rejects malformed bearer token", async () => {
  const response = await testWorker.fetch(
    requestWithToken("definitely-not-a-jwt"),
    env({ prepare() { throw new Error("DB must not be queried for an invalid token"); } })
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
  const response = await testWorker.fetch(requestWithToken(token), env(db));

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
    ...env({ prepare() { throw new Error("DB must not be queried for an untrusted signature"); } })
  });
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "invalid_or_expired_identity_token" });
});

test("expired token is rejected before database access", async () => {
  const token = await makeToken({ expiration: 1 });
  const response = await testWorker.fetch(requestWithToken(token), {
    ...env({ prepare() { throw new Error("DB must not be queried for an expired token"); } })
  });
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "invalid_or_expired_identity_token" });
});

test("token for another Firebase project is rejected", async () => {
  const token = await makeToken({ projectId: "another-project" });
  const response = await testWorker.fetch(requestWithToken(token), {
    ...env({ prepare() { throw new Error("DB must not be queried for another project"); } })
  });
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "invalid_or_expired_identity_token" });
});

test("missing required Firebase exp claim is rejected", async () => {
  const token = await makeToken({ includeExp: false });
  const response = await testWorker.fetch(requestWithToken(token), {
    ...env({ prepare() { throw new Error("DB must not be queried for a token without exp"); } })
  });
  assert.equal(response.status, 401);
});

test("missing required Firebase iat claim is rejected", async () => {
  const token = await makeToken({ includeIat: false });
  const response = await testWorker.fetch(requestWithToken(token), {
    ...env({ prepare() { throw new Error("DB must not be queried for a token without iat"); } })
  });
  assert.equal(response.status, 401);
});

test("missing required Firebase auth_time claim is rejected", async () => {
  const token = await makeToken({ includeAuthTime: false });
  const response = await testWorker.fetch(requestWithToken(token), {
    ...env({ prepare() { throw new Error("DB must not be queried for a token without auth_time"); } })
  });
  assert.equal(response.status, 401);
});

test("future iat claim is rejected", async () => {
  const token = await makeToken({ issuedAt: Math.floor(Date.now() / 1000) + 120 });
  const response = await testWorker.fetch(requestWithToken(token), {
    ...env({ prepare() { throw new Error("DB must not be queried for a future-issued token"); } })
  });
  assert.equal(response.status, 401);
});

test("future auth_time claim is rejected", async () => {
  const now = Math.floor(Date.now() / 1000);
  const token = await makeToken({ issuedAt: now + 120, authTime: now + 120 });
  const response = await testWorker.fetch(requestWithToken(token), {
    ...env({ prepare() { throw new Error("DB must not be queried for a future auth_time"); } })
  });
  assert.equal(response.status, 401);
});

test("auth_time later than iat is rejected", async () => {
  const now = Math.floor(Date.now() / 1000);
  const token = await makeToken({ issuedAt: now - 30, authTime: now - 10 });
  const response = await testWorker.fetch(requestWithToken(token), {
    ...env({ prepare() { throw new Error("DB must not be queried for inconsistent timestamps"); } })
  });
  assert.equal(response.status, 401);
});

test("Firebase UID longer than 128 characters is rejected", async () => {
  const token = await makeToken({ subject: "u".repeat(129) });
  const response = await testWorker.fetch(requestWithToken(token), {
    ...env({ prepare() { throw new Error("DB must not be queried for an invalid UID"); } })
  });
  assert.equal(response.status, 401);
});

test("revoked or disabled Firebase identity is rejected before database access", async () => {
  const revokedWorker = createWorker({
    getJwks: () => localJwks,
    checkRevocation: async () => false
  });
  const token = await makeToken();
  const response = await revokedWorker.fetch(requestWithToken(token), {
    ...env({ prepare() { throw new Error("DB must not be queried for a revoked identity"); } })
  });
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "identity_token_revoked_or_disabled" });
});

test("revocation service failure fails closed before database access", async () => {
  const unavailableWorker = createWorker({
    getJwks: () => localJwks,
    checkRevocation: async () => { throw new Error("Firebase unavailable"); }
  });
  const token = await makeToken();
  const response = await unavailableWorker.fetch(requestWithToken(token), {
    ...env({ prepare() { throw new Error("DB must not be queried when revocation cannot be checked"); } })
  });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "authentication_verification_unavailable" });
});

test("Firebase account lookup accepts a current session and sends the ID token", async () => {
  let requestUrl;
  let requestBody;
  const isCurrent = await checkFirebaseRevocation(
    "synthetic-id-token",
    { uid: UID, authTime: 200 },
    API_KEY,
    async (url, options) => {
      requestUrl = String(url);
      requestBody = JSON.parse(options.body);
      return new Response(JSON.stringify({
        users: [{ localId: UID, disabled: false, validSince: "150" }]
      }), { status: 200 });
    }
  );
  assert.equal(isCurrent, true);
  assert.match(requestUrl, /accounts:lookup\?key=synthetic-web-api-key$/);
  assert.deepEqual(requestBody, { idToken: "synthetic-id-token" });
});

test("Firebase account lookup rejects a session issued before validSince", async () => {
  const isCurrent = await checkFirebaseRevocation(
    "synthetic-id-token",
    { uid: UID, authTime: 149 },
    API_KEY,
    async () => new Response(JSON.stringify({
      users: [{ localId: UID, disabled: false, validSince: "150" }]
    }), { status: 200 })
  );
  assert.equal(isCurrent, false);
});

test("Firebase account lookup rejects disabled or mismatched users", async () => {
  const disabled = await checkFirebaseRevocation(
    "synthetic-id-token",
    { uid: UID, authTime: 200 },
    API_KEY,
    async () => new Response(JSON.stringify({
      users: [{ localId: UID, disabled: true, validSince: "150" }]
    }), { status: 200 })
  );
  const mismatched = await checkFirebaseRevocation(
    "synthetic-id-token",
    { uid: UID, authTime: 200 },
    API_KEY,
    async () => new Response(JSON.stringify({
      users: [{ localId: "another-uid", disabled: false, validSince: "150" }]
    }), { status: 200 })
  );
  assert.equal(disabled, false);
  assert.equal(mismatched, false);
});

test("Firebase account lookup fails closed on missing revocation boundary or API errors", async () => {
  await assert.rejects(
    checkFirebaseRevocation(
      "synthetic-id-token",
      { uid: UID, authTime: 200 },
      API_KEY,
      async () => new Response(JSON.stringify({
        users: [{ localId: UID, disabled: false }]
      }), { status: 200 })
    )
  );
  await assert.rejects(
    checkFirebaseRevocation(
      "synthetic-id-token",
      { uid: UID, authTime: 200 },
      API_KEY,
      async () => new Response("{}", { status: 503 })
    )
  );
});

test("valid identity without a linked NOVA account is rejected", async () => {
  const token = await makeToken();
  const response = await testWorker.fetch(requestWithToken(token), env(accountDatabase(null)));
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: "account_not_linked" });
});

test("suspended NOVA account is rejected", async () => {
  const token = await makeToken();
  const response = await testWorker.fetch(requestWithToken(token), env(accountDatabase({
    account_id: 8,
    account_status: "suspended",
    role: "member",
    member_id: "NOVA-0008"
  })));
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
