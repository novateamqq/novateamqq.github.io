import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const database = "nova-next-poc";
const persistTo = "/tmp/nova-next-access-seed-d1";
const wrangler = "./node_modules/.bin/wrangler";

function wranglerRun(args, { expectFailure = false } = {}) {
  try {
    const stdout = execFileSync(wrangler, args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    if (expectFailure) {
      throw new Error(`Expected Wrangler command to fail, but it succeeded: ${args.join(" ")}`);
    }
    return stdout;
  } catch (error) {
    if (expectFailure && typeof error.status === "number" && error.status !== 0) return "";
    throw error;
  }
}

function executeFile(file) {
  wranglerRun(["d1", "execute", database, "--local", "--yes", "--persist-to", persistTo, "--file", file]);
}
function query(sql) {
  const output = wranglerRun(["d1", "execute", database, "--local", "--yes", "--json", "--persist-to", persistTo, "--command", sql]);
  const payload = JSON.parse(output);
  return payload.flatMap((entry) => entry.results ?? []);
}
function expectSqlFailure(sql) {
  wranglerRun(["d1", "execute", database, "--local", "--yes", "--persist-to", persistTo, "--command", sql], { expectFailure: true });
}

wranglerRun(["d1", "migrations", "apply", database, "--local", "--persist-to", persistTo]);
executeFile("tests/fixtures/access-control-schema.sql");
executeFile("seeds/001_access_control_seed.sql");

const counts = query(`SELECT
  (SELECT COUNT(*) FROM permission_catalog) AS catalog_count,
  (SELECT COUNT(*) FROM permission_scope_rules) AS scope_count,
  (SELECT COUNT(*) FROM role_permissions) AS role_count,
  (SELECT COUNT(*) FROM permission_delegation_rules) AS delegation_rules_count,
  (SELECT COUNT(*) FROM permission_grants) AS grants_count`)[0];
assert.deepEqual(counts, {
  catalog_count: 49,
  scope_count: 57,
  role_count: 137,
  delegation_rules_count: 0,
  grants_count: 0,
});

const invariants = query(`SELECT
  (SELECT COUNT(*) FROM role_permissions WHERE role='moderator' AND permission_key IN ('events.create','quests.create','artifacts.create')) AS moderator_create,
  (SELECT COUNT(*) FROM role_permissions WHERE permission_key='system.owner_transfer') AS owner_transfer,
  (SELECT COUNT(*) FROM role_permissions WHERE role='administrator' AND permission_key='system.settings.manage') AS admin_settings,
  (SELECT COUNT(*) FROM role_permissions rp JOIN permission_scope_rules sr ON sr.permission_key=rp.permission_key WHERE rp.role='guest' AND rp.permission_key IN ('events.view_available','quests.view_available','artifacts.view_available') AND rp.scope_mode='object' AND sr.scope_type IN ('event','quest','artifact')) AS guest_object_views`)[0];
assert.deepEqual(invariants, {
  moderator_create: 0,
  owner_transfer: 0,
  admin_settings: 0,
  guest_object_views: 3,
});

assert.equal(query("SELECT COUNT(*) AS n FROM permission_catalog")[0].n, 49);
wranglerRun(["d1", "execute", database, "--local", "--yes", "--persist-to", persistTo, "--command",
  "INSERT INTO accounts(account_id, firebase_uid, role, member_id) VALUES ('seed-test-a','firebase-seed-test-a','member','member-seed-a'), ('seed-test-b','firebase-seed-test-b','member','member-seed-b');"]);
expectSqlFailure("INSERT INTO permission_scope_rules(permission_key, scope_type) VALUES ('ranks.view', 'invalid_scope')");
expectSqlFailure("INSERT INTO role_permissions(role, permission_key, scope_mode) VALUES ('superuser', 'ranks.view', 'platform')");
expectSqlFailure("INSERT INTO role_permissions(role, permission_key, scope_mode) VALUES ('owner', 'not.a.permission', 'platform')");
expectSqlFailure("INSERT INTO role_permissions(role, permission_key, scope_mode) VALUES ('owner', 'ranks.view', 'invalid_mode')");
expectSqlFailure("INSERT INTO permission_delegation_rules(grantor_role, permission_key, scope_type, max_duration_days, updated_by_account_id) VALUES ('administrator', 'events.create', 'platform', 91, 'seed-test-b')");
expectSqlFailure("INSERT INTO permission_grants(grant_id, account_id, permission_key, scope_type, scope_id, granted_by_account_id, expires_at, reason) VALUES ('bad-expiry','seed-test-a','ranks.view','platform',NULL,'seed-test-b','2000-01-01T00:00:00Z','test')");
expectSqlFailure("INSERT INTO permission_grants(grant_id, account_id, permission_key, scope_type, scope_id, granted_by_account_id, expires_at, reason) VALUES ('bad-platform-scope','seed-test-a','ranks.view','platform','unexpected-id','seed-test-b','2099-01-01T00:00:00Z','test')");
expectSqlFailure("INSERT INTO permission_grants(grant_id, account_id, permission_key, scope_type, scope_id, granted_by_account_id, expires_at, reason) VALUES ('bad-object-scope','seed-test-a','members.view_public','member',NULL,'seed-test-b','2099-01-01T00:00:00Z','test')");

wranglerRun(["d1", "execute", database, "--local", "--yes", "--persist-to", persistTo, "--command",
  "INSERT INTO critical_action_requests(request_id, action_key, requested_by_account_id, reason, payload_hash, expires_at) VALUES ('seed-test-request','account.close','seed-test-a','test only','hash-test','2099-01-01T00:00:00Z');"]);
wranglerRun(["d1", "execute", database, "--local", "--yes", "--persist-to", persistTo, "--command",
  "INSERT INTO critical_action_approvals(request_id, approver_account_id, decision) VALUES ('seed-test-request','seed-test-a','approved'), ('seed-test-request','seed-test-b','approved');"]);
expectSqlFailure("INSERT INTO critical_action_approvals(request_id, approver_account_id, decision) VALUES ('seed-test-request','seed-test-a','approved')");
wranglerRun(["d1", "execute", database, "--local", "--yes", "--persist-to", persistTo, "--command",
  "INSERT INTO access_audit_log(audit_id,event_type) VALUES ('seed-test-audit','seed-test');"]);
expectSqlFailure("UPDATE access_audit_log SET event_type='tampered' WHERE audit_id='seed-test-audit'");
expectSqlFailure("DELETE FROM access_audit_log WHERE audit_id='seed-test-audit'");

console.log("Access-control DDL + seed checks passed: 49 permissions, 57 scope rules, 137 role rows; negative constraints and audit immutability verified.");
