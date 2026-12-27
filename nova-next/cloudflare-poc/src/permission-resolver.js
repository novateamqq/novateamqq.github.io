/**
 * NOVA NEXT Permission Resolver policy core.
 * No D1/Worker dependency: a future adapter supplies trusted repository methods.
 * Unknown data, missing checks, and repository failures always deny access.
 */
const DELEGATOR_ROLES = new Set(["administrator", "owner"]);
const denied = (reasonCode) => ({ allowed: false, source: "none", reasonCode });
const isActive = (account) => Boolean(account && account.account_status === "active");
const isPlatform = (type, id) => type === "platform" && id == null;
const expectedObjectType = (object, type) =>
  Boolean(object && (object.scope_type === type || object.scopeType === type));

function grantIsCurrent(grant, nowMs) {
  if (!grant || grant.revoked_at != null) return false;
  const expiry = Date.parse(grant.expires_at);
  return Number.isFinite(expiry) && expiry > nowMs;
}

async function scopeAllows(repository, mode, account, request, object) {
  switch (mode) {
    case "platform": return true;
    case "self":
      return Boolean(await repository.isSelfScope({ account, ...request, object }));
    case "assigned":
      return Boolean(await repository.isAssigned({ account, ...request, object }));
    case "object":
      return Boolean(await repository.isObjectAllowed({ account, ...request, object }));
    default: return false;
  }
}

/**
 * Repository methods:
 * getAccount, getPermission, isScopeAllowed, getScopedObject,
 * getRolePermission, getGrant, getAccountById, getDelegationRule,
 * isSelfScope, isAssigned, isObjectAllowed.
 *
 * All scope/assignment/object methods must use server-verified data. The caller
 * must not pass client-supplied role, member_id, assignment, or visibility flags.
 */
export function createPermissionResolver({ repository, now = () => Date.now() }) {
  if (!repository || typeof repository !== "object") {
    throw new TypeError("A permission repository is required");
  }

  return async function resolvePermission({
    actorAccountId, permissionKey, scopeType, scopeId = null
  }) {
    if (
      typeof actorAccountId !== "string" || !actorAccountId ||
      typeof permissionKey !== "string" || !permissionKey ||
      typeof scopeType !== "string" || !scopeType
    ) return denied("invalid_request");

    try {
      const actor = await repository.getAccount(actorAccountId);
      if (!isActive(actor)) return denied("account_unavailable");

      const permission = await repository.getPermission(permissionKey);
      if (!permission) return denied("unknown_permission");
      if (permission.is_delegable !== 0 && permission.is_delegable !== 1) {
        return denied("invalid_permission_definition");
      }
      if (!(await repository.isScopeAllowed(permissionKey, scopeType))) {
        return denied("scope_not_allowed");
      }

      let object = null;
      if (scopeType === "platform") {
        if (!isPlatform(scopeType, scopeId)) return denied("invalid_platform_scope");
      } else {
        if (typeof scopeId !== "string" || !scopeId.trim()) {
          return denied("invalid_object_scope");
        }
        object = await repository.getScopedObject(scopeType, scopeId);
        if (!expectedObjectType(object, scopeType)) {
          return denied("object_not_found_or_wrong_type");
        }
      }

      const request = { scopeType, scopeId };
      const base = await repository.getRolePermission(actor.role, permissionKey);
      if (base && await scopeAllows(repository, base.scope_mode, actor, request, object)) {
        return {
          allowed: true, source: "role", reasonCode: "role_permission",
          accountId: actor.account_id, permissionKey, scopeType, scopeId
        };
      }

      if (!permission.is_delegable) return denied("no_effective_permission");

      const grant = await repository.getGrant({
        accountId: actor.account_id, permissionKey, scopeType, scopeId
      });
      if (!grantIsCurrent(grant, now())) return denied("no_effective_permission");

      // Grants match exact scope. Platform creation grants do not cover objects.
      if (
        grant.account_id !== actor.account_id ||
        grant.permission_key !== permissionKey ||
        grant.granted_by_account_id === actor.account_id ||
        grant.scope_type !== scopeType ||
        (scopeType === "platform" ? grant.scope_id != null : grant.scope_id !== scopeId)
      ) return denied("grant_scope_mismatch");

      const grantor = await repository.getAccountById(grant.granted_by_account_id);
      if (!isActive(grantor) || !DELEGATOR_ROLES.has(grantor.role)) {
        return denied("grantor_unavailable_or_unauthorized");
      }

      // Re-check the grantor's current base permission, not another delegated grant.
      const grantorBase = await repository.getRolePermission(grantor.role, permissionKey);
      if (
        !grantorBase ||
        !(await scopeAllows(repository, grantorBase.scope_mode, grantor, request, object))
      ) return denied("grantor_lost_permission");

      // Current role + active Owner-controlled allowlist are checked on every use.
      const rule = await repository.getDelegationRule({
        grantorRole: grantor.role, permissionKey, scopeType
      });
      if (!rule || rule.is_enabled !== 1) return denied("delegation_not_allowed");

      const grantedAt = Date.parse(grant.granted_at);
      const expiresAt = Date.parse(grant.expires_at);
      const maxDays = rule.max_duration_days;
      if (
        !Number.isFinite(grantedAt) || grantedAt > nowMs ||
        !Number.isInteger(maxDays) || maxDays < 1 || maxDays > 90 ||
        !Number.isFinite(expiresAt) || expiresAt <= grantedAt ||
        expiresAt > grantedAt + maxDays * 24 * 60 * 60 * 1000
      ) return denied("grant_duration_invalid");

      return {
        allowed: true, source: "grant", reasonCode: "active_delegated_permission",
        accountId: actor.account_id, permissionKey, scopeType, scopeId,
        grantId: grant.grant_id
      };
    } catch {
      return denied("resolver_unavailable");
    }
  };
}
