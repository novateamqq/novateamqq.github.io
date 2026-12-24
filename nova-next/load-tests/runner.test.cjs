"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { fingerprintTarget } = require("./disposable-target-guard.cjs");

const runner = path.join(__dirname, "run-benchmarks.cjs");
const testTarget = {
  environment: "disposable",
  endpoint: "https://nova-test-123.supabase.co",
  projectId: "nova-test-123",
  databaseName: "nova_sandbox"
};

function writeDataset(dir, manifest = { synthetic_only: true, seed: 20261224, counts: { members: 1 }, total_records: 1 }) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(manifest));
}
function baseEnv(adapterPath, extra = {}) {
  return {
    ...process.env,
    NOVA_LOAD_ADAPTER: adapterPath,
    NOVA_ALLOW_DISPOSABLE_BACKEND: "1",
    NOVA_DISPOSABLE_TARGET_FINGERPRINT: fingerprintTarget(testTarget),
    NOVA_LOAD_ITERATIONS: "1",
    NOVA_LOAD_WARMUPS: "0",
    NOVA_LOAD_CONCURRENCY: "1",
    ...extra
  };
}
function writeAdapter(dir, target = testTarget, markerPath = null) {
  const adapterPath = path.join(dir, "fake-adapter.cjs");
  fs.writeFileSync(adapterPath, `
    const fs = require("node:fs");
    module.exports = {
      platform: "supabase-postgres",
      target: ${JSON.stringify(target)},
      async reset() { ${markerPath ? `fs.writeFileSync(${JSON.stringify(markerPath)}, "reset");` : ""} },
      async actor(name) { return { name }; },
      async getMemberProfile() { return {}; },
      async listArtifacts(actor, options) { return { actor: actor.name, limit: options.limit }; },
      async listContributionHistory(actor, memberCode, options) { return { actor: actor.name, memberCode, limit: options.limit }; },
      async searchMembers(actor, options) { return { actor: actor.name, limit: options.limit }; },
      async changeNickname() {},
      async assignArtifact() {},
      async close() {}
    };
  `);
  return adapterPath;
}

test("runner refuses backend operations without an adapter", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nova-runner-"));
  writeDataset(dir);
  const result = spawnSync(process.execPath, [runner, dir], {
    encoding: "utf8",
    env: { ...process.env, NOVA_LOAD_ADAPTER: "", NOVA_ALLOW_DISPOSABLE_BACKEND: "" }
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /NOVA_LOAD_ADAPTER/);
});

test("runner rejects a non-synthetic dataset before adapter loading", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nova-runner-nonsynthetic-"));
  writeDataset(dir, { synthetic_only: false, seed: 20261224, counts: { members: 1 }, total_records: 1 });
  const result = spawnSync(process.execPath, [runner, dir], {
    encoding: "utf8",
    env: baseEnv("./must-not-load.cjs")
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /synthetic_only/);
});

test("runner refuses a target mismatch before calling reset", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nova-runner-target-"));
  const datasetDir = path.join(dir, "dataset");
  writeDataset(datasetDir);
  const markerPath = path.join(dir, "reset-called");
  const adapterPath = writeAdapter(dir, testTarget, markerPath);
  const result = spawnSync(process.execPath, [runner, datasetDir], {
    encoding: "utf8",
    env: baseEnv(adapterPath, { NOVA_DISPOSABLE_TARGET_FINGERPRINT: "0".repeat(64) })
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /fingerprint mismatch/);
  assert.equal(fs.existsSync(markerPath), false);
});

test("runner exercises every paginated read at page sizes 20, 50, and 100", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nova-runner-integration-"));
  const datasetDir = path.join(dir, "dataset");
  writeDataset(datasetDir);
  const adapterPath = writeAdapter(dir);
  const result = spawnSync(process.execPath, [runner, datasetDir], {
    encoding: "utf8",
    env: baseEnv(adapterPath)
  });
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.clean, true);
  assert.equal(report.target_fingerprint, fingerprintTarget(testTarget));
  assert.deepEqual(report.results.map(item => item.operation), [
    "member_profile_read",
    "guest_artifact_page_20", "guest_artifact_page_50", "guest_artifact_page_100",
    "member_contribution_history_20", "member_contribution_history_50", "member_contribution_history_100",
    "admin_member_search_20", "admin_member_search_50", "admin_member_search_100"
  ]);
});
