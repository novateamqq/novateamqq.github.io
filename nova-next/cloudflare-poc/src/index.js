import { createRemoteJWKSet, jwtVerify } from "jose";

const FIREBASE_JWKS_URL = new URL(
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"
);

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
  const match = authorization.match(/^Bearer\\s+(.+)$/i);
  if (!match) return null;

  const { payload } = await jwtVerify(match[1], getJwks(), {
    algorithms: ["RS256"],
    issuer: `https://securetoken.google.com/${projectId}`,
    audience: projectId
  });

  if (typeof payload.sub !== "string" || payload.sub.length === 0) return null;
  return { uid: payload.sub };
}

// Dependency injection is used by automated tests only. Production uses Google's JWKS.
export function createWorker({ getJwks = getRemoteJwks } = {}) {
  return {
    async fetch(request, env) {
      const url = new URL(request.url);

      if (request.method === "GET" && url.pathname === "/health") {
        return json({
          ok: true,
          service: "nova-next-poc",
          database_binding_configured: Boolean(env.DB),
          authentication_configured: Boolean(env.FIREBASE_PROJECT_ID)
        });
      }

      if (request.method === "GET" && url.pathname === "/api/me") {
        if (!env.FIREBASE_PROJECT_ID || !env.DB) {
          return json({ error: "service_not_configured" }, 503);
        }

        let identity;
        try {
          identity = await verifyFirebaseIdentity(request, env.FIREBASE_PROJECT_ID, getJwks);
        } catch {
          return json({ error: "invalid_or_expired_identity_token" }, 401);
        }
        if (!identity) return json({ error: "authentication_required" }, 401);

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
