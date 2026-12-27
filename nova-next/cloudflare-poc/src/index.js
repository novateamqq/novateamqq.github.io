import { createRemoteJWKSet, jwtVerify } from "jose";

const FIREBASE_JWKS_URL = new URL(
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"
);
const FIREBASE_ACCOUNT_LOOKUP_URL =
  "https://identitytoolkit.googleapis.com/v1/accounts:lookup";

let remoteJwks;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

function getRemoteJwks() {
  if (!remoteJwks) remoteJwks = createRemoteJWKSet(FIREBASE_JWKS_URL);
  return remoteJwks;
}

async function verifyFirebaseIdentity(request, projectId, getJwks) {
  const authorization = request.headers.get("authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;

  const idToken = match[1];
  const { payload } = await jwtVerify(idToken, getJwks(), {
    algorithms: ["RS256"],
    issuer: `https://securetoken.google.com/${projectId}`,
    audience: projectId
  });

  const now = Math.floor(Date.now() / 1000);
  const requiredTimes = [payload.exp, payload.iat, payload.auth_time];
  if (
    requiredTimes.some(value => typeof value !== "number" || !Number.isFinite(value)) ||
    payload.iat > now ||
    payload.auth_time > now ||
    payload.auth_time > payload.iat ||
    typeof payload.sub !== "string" ||
    payload.sub.length === 0 ||
    payload.sub.length > 128
  ) {
    return null;
  }

  return {
    uid: payload.sub,
    authTime: payload.auth_time,
    idToken
  };
}

export async function checkFirebaseRevocation(idToken, identity, apiKey, fetchImpl = fetch) {
  if (!apiKey) throw new Error("Firebase Web API key is not configured");

  const response = await fetchImpl(
    `${FIREBASE_ACCOUNT_LOOKUP_URL}?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ idToken })
    }
  );

  if (!response.ok) {
    throw new Error(`Firebase account lookup failed with status ${response.status}`);
  }

  const result = await response.json();
  const user = Array.isArray(result.users) && result.users.length === 1
    ? result.users[0]
    : null;

  if (!user || user.localId !== identity.uid || user.disabled === true) return false;

  const validSince = Number(user.validSince);
  if (!Number.isFinite(validSince) || validSince < 0) {
    throw new Error("Firebase account lookup did not return a valid revocation boundary");
  }

  return identity.authTime >= validSince;
}

// Dependency injection keeps network checks deterministic in automated tests.
// Production uses Google's JWKS and Firebase Identity Toolkit account lookup.
export function createWorker({
  getJwks = getRemoteJwks,
  checkRevocation = (idToken, identity, projectId, apiKey) =>
    checkFirebaseRevocation(idToken, identity, apiKey)
} = {}) {
  return {
    async fetch(request, env) {
      const url = new URL(request.url);

      if (request.method === "GET" && url.pathname === "/health") {
        return json({
          ok: true,
          service: "nova-next-poc",
          database_binding_configured: Boolean(env.DB),
          authentication_configured: Boolean(env.FIREBASE_PROJECT_ID && env.FIREBASE_WEB_API_KEY)
        });
      }

      if (request.method === "GET" && url.pathname === "/api/me") {
        if (!env.FIREBASE_PROJECT_ID || !env.FIREBASE_WEB_API_KEY || !env.DB) {
          return json({ error: "service_not_configured" }, 503);
        }

        if (!request.headers.has("authorization")) {
          return json({ error: "authentication_required" }, 401);
        }

        let identity;
        try {
          identity = await verifyFirebaseIdentity(request, env.FIREBASE_PROJECT_ID, getJwks);
        } catch {
          return json({ error: "invalid_or_expired_identity_token" }, 401);
        }
        if (!identity) return json({ error: "invalid_or_expired_identity_token" }, 401);

        let isCurrent;
        try {
          isCurrent = await checkRevocation(
            identity.idToken,
            identity,
            env.FIREBASE_PROJECT_ID,
            env.FIREBASE_WEB_API_KEY
          );
        } catch {
          // Fail closed: do not accept a token when revocation status cannot be checked.
          return json({ error: "authentication_verification_unavailable" }, 503);
        }
        if (!isCurrent) return json({ error: "identity_token_revoked_or_disabled" }, 401);

        const account = await env.DB.prepare(
          "SELECT account_id, account_status, role, member_id FROM accounts WHERE firebase_uid = ? LIMIT 1"
        ).bind(identity.uid).first();

        if (!account) return json({ error: "account_not_linked" }, 404);
        if (account.account_status !== "active") {
          return json({ error: "account_unavailable" }, 403);
        }

        return json({
          account_id: account.account_id,
          account_status: account.account_status,
          role: account.role,
          member_id: account.member_id
        });
      }

      return json({ error: "not_found" }, 404);
    }
  };
}

const worker = createWorker();
export default worker;
