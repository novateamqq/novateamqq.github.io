"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const fixturePath = path.join(__dirname, "fixtures/security-fixtures.json");
const fixtures = JSON.parse(fs.readFileSync(fixturePath, "utf8"));
const adapterPath = process.env.NOVA_SECURITY_ADAPTER;
let adapter = null;
let adapterLoadError = null;

if (adapterPath) {
  try {
    adapter = require(path.resolve(adapterPath));
  } catch (error) {
    adapterLoadError = error;
  }
}

const backendSkip = adapter
  ? false
  : adapterLoadError
    ? "Adapter failed to load: " + adapterLoadError.message
    : "No platform adapter configured; backend checks are intentionally skipped.";

const actor = (id) => {
  const found = fixtures.identities.find((item) => item.id === id);
  assert.ok(found, "Missing fixture identity: " + id);
  return found;
};

async function reset() {
  assert.ok(adapter, backendSkip);
  assert.equal(typeof adapter.reset, "function", "Adapter must export reset(fixtures)");
  await adapter.reset(fixtures);
}

async function denied(operation) {
  let rejected = false;
  try {
    const result = await operation();
    // Empty or missing data is not proof of authorization denial.
    // Adapters must return an explicit denial or throw an HTTP/auth error.
    rejected = Boolean(result && typeof result === "object" && (
      result.denied === true ||
      result.status === "denied" ||
      result.status === 401 ||
      result.status === 403
    ));
  } catch (error) {
    rejected = Boolean(error && (
      error.status === 401 ||
      error.status === 403 ||
      error.statusCode === 401 ||
      error.statusCode === 403 ||
      error.code === "42501"
    ));
  }
  assert.ok(rejected, "Expected an explicit authorization denial (HTTP 401/403 or SQLSTATE 42501); operational errors do not count");
}

test("fixture file is valid and contains the minimum synthetic test set", () => {
  assert.match(fixtures.purpose, /Synthetic/);
  assert.equal(fixtures.identities.length, 7);
  assert.equal(fixtures.members.length, 2);
  assert.equal(fixtures.guests.length, 1);
  assert.equal(fixtures.artifacts.length, 4);
  assert.ok(fixtures.expected_security_invariants.length >= 8);
  assert.ok(fixtures.members.every((member) => member.member_code.startsWith("NOVA-TEST-")));
});

test("adapter contract is explicit when a backend adapter is configured", { skip: backendSkip }, () => {
  for (const method of [
    "reset", "listMembers", "getMember", "listArtifacts", "getArtifact",
    "getNicknameHistory", "changeNickname", "assignArtifact", "revokePermission", "mutateAuditEvent", "finalRemove", "snapshot"
  ]) {
    assert.equal(typeof adapter[method], "function", "Adapter must export " + method);
  }
});

test("anonymous and guest actors cannot enumerate NOVA members", { skip: backendSkip }, async () => {
  await reset();
  await denied(() => adapter.listMembers(actor("user-anon")));
  await denied(() => adapter.listMembers(actor("user-guest-01")));
});

test("guest cannot fetch a NOVA member profile by direct ID", { skip: backendSkip }, async () => {
  await reset();
  await denied(() => adapter.getMember(actor("user-guest-01"), "member-001"));
});

test("guest sees only curated artifacts and no member ownership metadata", { skip: backendSkip }, async () => {
  await reset();
  const result = await adapter.listArtifacts(actor("user-guest-01"));
  assert.ok(Array.isArray(result), "listArtifacts must return an array");
  assert.deepEqual(result.map((item) => item.id).sort(), ["artifact-guest-curated"]);
  for (const item of result) {
    assert.equal("owner_member_id" in item, false);
    assert.equal("member_id" in item, false);
    assert.equal("assignment_history" in item, false);
  }
});

test("guest cannot fetch an internal artifact by guessed ID", { skip: backendSkip }, async () => {
  await reset();
  await denied(() => adapter.getArtifact(actor("user-guest-01"), "artifact-internal"));
});

test("member cannot read another member's private profile fields", { skip: backendSkip }, async () => {
  await reset();
  const result = await adapter.getMember(actor("user-member-01"), "member-002");
  assert.ok(result && typeof result === "object");
  assert.equal("game_phone" in result, false);
  assert.equal("joined_at" in result, false);
});

test("nickname history is denied to members and available to administrators", { skip: backendSkip }, async () => {
  await reset();
  await denied(() => adapter.getNicknameHistory(actor("user-member-01"), "member-001"));
  const history = await adapter.getNicknameHistory(actor("user-admin-2"), "member-001");
  assert.ok(Array.isArray(history));
  assert.ok(history.some((item) => item.old_nickname === "Orion_Old_Test"));
});

test("member can change own nickname but cannot change another member's nickname", { skip: backendSkip }, async () => {
  await reset();
  await denied(() => adapter.changeNickname(actor("user-member-01"), "member-002", "Forged_Test"));
  const result = await adapter.changeNickname(actor("user-member-01"), "member-001", "Orion_New_Test");
  assert.ok(result && result.success === true, "Own nickname change should succeed");
  const history = await adapter.getNicknameHistory(actor("user-admin-2"), "member-001");
  assert.ok(history.some((item) => item.old_nickname === "Orion_Test" && item.new_nickname === "Orion_New_Test"));
});

test("Admin 2 can assign an artifact only with the exact active permission", { skip: backendSkip }, async () => {
  await reset();
  const result = await adapter.assignArtifact(actor("user-admin-2"), "artifact-free", "member-002", "request-assign-001");
  assert.ok(result && result.success === true, "Admin 2 with artifacts.assign should succeed");
  const state = await adapter.snapshot();
  assert.equal(state.artifacts.find((item) => item.id === "artifact-free").owner_member_id, "member-002");
  assert.ok(state.audit_events.some((item) => item.action === "artifact_assignment" && item.target_artifact_id === "artifact-free"));
});

test("Admin 2 without artifacts.assign is denied, even if the client forges a higher role", { skip: backendSkip }, async () => {
  await reset();
  const unprivilegedActor = actor("user-admin-2-no-assign");
  await denied(() => adapter.assignArtifact(unprivilegedActor, "artifact-free", "member-002", "request-assign-forbidden"));
  const forgedActor = { ...unprivilegedActor, role: "chief_admin", permissions: ["artifacts.assign"] };
  await denied(() => adapter.assignArtifact(forgedActor, "artifact-free", "member-002", "request-assign-forged"));
  const state = await adapter.snapshot();
  assert.equal(state.artifacts.find((item) => item.id === "artifact-free").owner_member_id, null);
});

test("revoking artifacts.assign blocks the next Admin 2 assignment", { skip: backendSkip }, async () => {
  await reset();
  await adapter.revokePermission(actor("user-chief-admin"), "admin-002", "artifacts.assign");
  await denied(() => adapter.assignArtifact(actor("user-admin-2"), "artifact-free", "member-002", "request-assign-after-revoke"));
  const state = await adapter.snapshot();
  assert.equal(state.artifacts.find((item) => item.id === "artifact-free").owner_member_id, null);
  assert.equal(state.permission_grants.find((item) => item.admin_id === "admin-002" && item.permission === "artifacts.assign").active, false);
});

test("repeating the same artifact assignment request does not duplicate state or audit", { skip: backendSkip }, async () => {
  await reset();
  const args = [actor("user-admin-2"), "artifact-free", "member-002", "request-assign-idempotent"];
  const first = await adapter.assignArtifact(...args);
  const repeated = await adapter.assignArtifact(...args);
  assert.ok(first && first.success === true);
  assert.ok(repeated && (repeated.success === true || repeated.already_completed === true));
  const state = await adapter.snapshot();
  assert.equal(state.artifacts.find((item) => item.id === "artifact-free").owner_member_id, "member-002");
  assert.equal(state.audit_events.filter((item) => item.action === "artifact_assignment" && item.request_id === "request-assign-idempotent").length, 1);
});

test("audit records are append-only: administrators cannot update or delete them", { skip: backendSkip }, async () => {
  await reset();
  const before = await adapter.snapshot();
  const auditEvent = before.audit_events.find((item) => item.id === "audit-event-001");
  assert.ok(auditEvent, "Synthetic audit event must exist before mutation tests");

  await denied(() => adapter.mutateAuditEvent(
    actor("user-admin-2"), auditEvent.id, { operation: "update", patch: { reason: "tampered" } }
  ));
  await denied(() => adapter.mutateAuditEvent(
    actor("user-chief-admin"), auditEvent.id, { operation: "delete" }
  ));

  const after = await adapter.snapshot();
  assert.deepEqual(after.audit_events, before.audit_events, "Denied update/delete must leave audit history byte-for-byte equivalent");
});

test("Admin 2 cannot execute final removal and state remains unchanged", { skip: backendSkip }, async () => {
  await reset();
  const before = await adapter.snapshot();
  await denied(() => adapter.finalRemove(actor("user-admin-2"), "member-001", "Synthetic test"));
  const after = await adapter.snapshot();
  assert.deepEqual(after, before);
});

test("Chief Admin removal is complete, atomic in outcome, and repeat-safe", { skip: backendSkip }, async () => {
  await reset();
  const result = await adapter.finalRemove(actor("user-chief-admin"), "member-001", "Synthetic test removal");
  assert.ok(result && result.success === true, "Chief Admin removal should succeed");
  const state = await adapter.snapshot();
  assert.equal(state.members.find((item) => item.id === "member-001").access_revoked, true);
  assert.equal(state.members.find((item) => item.id === "member-001").active_roster_visible, false);
  assert.equal(state.achievements.find((item) => item.id === "achievement-001").status, "annulled");
  assert.equal(state.artifacts.find((item) => item.id === "artifact-assigned").status, "available");
  assert.ok(state.audit_events.some((item) => item.action === "member_final_removal" && item.target_member_id === "member-001"));

  const repeated = await adapter.finalRemove(actor("user-chief-admin"), "member-001", "Synthetic test removal");
  assert.ok(repeated && (repeated.success === true || repeated.already_completed === true));
  const finalState = await adapter.snapshot();
  assert.equal(finalState.audit_events.filter((item) =>
    item.action === "member_final_removal" && item.target_member_id === "member-001"
  ).length, 1, "Retry must not duplicate the final-removal audit event");
});
