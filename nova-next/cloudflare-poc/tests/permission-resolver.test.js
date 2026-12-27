import test from "node:test";
import assert from "node:assert/strict";
import { createPermissionResolver } from "../src/permission-resolver.js";

const fixedNow = Date.parse("2026-12-27T12:00:00.000Z");
const request = {
  actorAccountId: "member-a", permissionKey: "events.create",
  scopeType: "platform", scopeId: null
};

function makeResolver(overrides = {}) {
  const actor = { account_id: "member-a", account_status: "active", role: "member", member_id: "m-a" };
  const admin = { account_id: "admin-a", account_status: "active", role: "administrator", member_id: "m-admin" };
  const grant = {
    grant_id: "grant-a", account_id: "member-a", permission_key: "events.create",
    scope_type: "platform", scope_id: null, granted_by_account_id: "admin-a",
    granted_at: "2026-12-27T10:00:00.000Z", expires_at: "2026-12-28T12:00:00.000Z", revoked_at: null
  };
  const repo = {
    getAccount: async () => actor,
    getAccountById: async () => overrides.grantor ?? admin,
    getPermission: async (key) => key === "events.create"
      ? { permission_key: key, is_delegable: 1 }
      : key === "events.view_available" ? { permission_key: key, is_delegable: 0 } : null,
    isScopeAllowed: async (key, scope) =>
      (key === "events.create" && scope === "platform") ||
      (key === "events.view_available" && scope === "event"),
    getScopedObject: async (type, id) => overrides.object ?? { scope_type: type, id },
    getRolePermission: async (role, key) => {
      if (overrides.memberBase !== undefined && role === "member") return overrides.memberBase;
      if (role === "administrator" && key === "events.create") return { scope_mode: "platform" };
      return null;
    },
    getGrant: async () => overrides.grant === undefined ? grant : overrides.grant,
    getDelegationRule: async () => overrides.rule === undefined
      ? { is_enabled: 1, max_duration_days: 30 } : overrides.rule,
    isSelfScope: async () => false,
    isAssigned: async () => false,
    isObjectAllowed: async () => Boolean(overrides.objectAllowed)
  };
  Object.assign(repo, overrides.repository || {});
  return createPermissionResolver({ repository: repo, now: () => fixedNow });
}

test("denies missing or inactive account", async () => {
  const resolve = makeResolver({ repository: { getAccount: async () => null } });
  assert.equal((await resolve(request)).reasonCode, "account_unavailable");
});

test("denies unknown permission and disallowed scope", async () => {
  const resolve = makeResolver();
  assert.equal((await resolve({ ...request, permissionKey: "unknown.key" })).reasonCode, "unknown_permission");
  assert.equal((await resolve({ ...request, scopeType: "artifact" })).reasonCode, "scope_not_allowed");
});

test("validates platform and object scopes", async () => {
  const resolve = makeResolver();
  assert.equal((await resolve({ ...request, scopeId: "unexpected" })).reasonCode, "invalid_platform_scope");
  const wrongType = makeResolver({ object: { scope_type: "quest" } });
  assert.equal((await wrongType({
    actorAccountId: "member-a", permissionKey: "events.view_available",
    scopeType: "event", scopeId: "event-1"
  })).reasonCode, "object_not_found_or_wrong_type");
});

test("allows a base role permission only when its scope policy passes", async () => {
  const resolve = makeResolver({ memberBase: { scope_mode: "object" }, objectAllowed: true });
  const result = await resolve({
    actorAccountId: "member-a", permissionKey: "events.view_available",
    scopeType: "event", scopeId: "event-1"
  });
  assert.equal(result.allowed, true);
  assert.equal(result.source, "role");
});

test("denies object permission when object policy fails", async () => {
  const resolve = makeResolver({ memberBase: { scope_mode: "object" } });
  const result = await resolve({
    actorAccountId: "member-a", permissionKey: "events.view_available",
    scopeType: "event", scopeId: "event-1"
  });
  assert.equal(result.allowed, false);
});

test("allows a current exact delegated grant", async () => {
  const result = await makeResolver()(request);
  assert.equal(result.allowed, true);
  assert.equal(result.source, "grant");
  assert.equal(result.grantId, "grant-a");
});

test("denies expired and revoked grants", async () => {
  const expired = makeResolver({ grant: {
    grant_id: "g", account_id: "member-a", permission_key: "events.create",
    scope_type: "platform", scope_id: null, granted_by_account_id: "admin-a",
    granted_at: "2026-12-27T10:00:00.000Z", expires_at: "2026-12-27T11:59:59.000Z", revoked_at: null
  }});
  assert.equal((await expired(request)).allowed, false);

  const revoked = makeResolver({ grant: {
    grant_id: "g", account_id: "member-a", permission_key: "events.create",
    scope_type: "platform", scope_id: null, granted_by_account_id: "admin-a",
    expires_at: "2026-12-28T12:00:00.000Z", revoked_at: "2026-12-27T11:00:00.000Z"
  }});
  assert.equal((await revoked(request)).allowed, false);
});

test("invalidates grants when grantor is suspended or loses the base permission", async () => {
  const suspended = makeResolver({ grantor: {
    account_id: "admin-a", account_status: "suspended", role: "administrator", member_id: "m-admin"
  }});
  assert.equal((await suspended(request)).reasonCode, "grantor_unavailable_or_unauthorized");

  const lost = makeResolver({ repository: {
    getRolePermission: async () => null
  }});
  assert.equal((await lost(request)).reasonCode, "grantor_lost_permission");
});

test("invalidates grants when the current allowlist rule is disabled", async () => {
  const resolve = makeResolver({ rule: { is_enabled: 0 } });
  assert.equal((await resolve(request)).reasonCode, "delegation_not_allowed");
});

test("platform grant does not authorize an object-scoped request", async () => {
  const resolve = makeResolver();
  const result = await resolve({
    actorAccountId: "member-a", permissionKey: "events.create",
    scopeType: "event", scopeId: "event-1"
  });
  assert.equal(result.allowed, false);
});

test("fails closed when repository operations fail and rejects malformed input", async () => {
  const broken = makeResolver({ repository: { getAccount: async () => { throw new Error("D1 unavailable"); } } });
  assert.equal((await broken(request)).reasonCode, "resolver_unavailable");
  const resolve = makeResolver();
  assert.equal((await resolve({ ...request, actorAccountId: "" })).reasonCode, "invalid_request");
});


test("rejects a grant whose grantor is the grantee", async () => {
  const resolve = makeResolver({ grant: {
    grant_id: "self-grant", account_id: "member-a", permission_key: "events.create",
    scope_type: "platform", scope_id: null, granted_by_account_id: "member-a",
    granted_at: "2026-12-27T10:00:00.000Z", expires_at: "2026-12-28T12:00:00.000Z", revoked_at: null
  }});
  assert.equal((await resolve(request)).reasonCode, "grant_scope_mismatch");
});


test("rejects grants that exceed the current delegation rule duration", async () => {
  const resolve = makeResolver({
    grant: {
      grant_id: "too-long", account_id: "member-a", permission_key: "events.create",
      scope_type: "platform", scope_id: null, granted_by_account_id: "admin-a",
      granted_at: "2026-12-27T10:00:00.000Z", expires_at: "2027-01-30T10:00:00.000Z",
      revoked_at: null
    },
    rule: { is_enabled: 1, max_duration_days: 30 }
  });
  assert.equal((await resolve(request)).reasonCode, "grant_duration_invalid");
});
