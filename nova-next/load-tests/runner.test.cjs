"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const runner = path.join(__dirname, "run-benchmarks.cjs");

test("runner refuses backend operations without explicit disposable opt-in", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nova-runner-"));
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify({ synthetic_only: true, seed: 20261224, counts: { members: 1 }, total_records: 1 }));
  const result = spawnSync(process.execPath, [runner, dir], {
    encoding: "utf8",
    env: { ...process.env, NOVA_LOAD_ADAPTER: "", NOVA_ALLOW_DISPOSABLE_BACKEND: "" }
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /NOVA_LOAD_ADAPTER|disposable test backend/);
});

test("runner rejects a non-synthetic dataset before adapter loading", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nova-runner-"));
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify({ synthetic_only: false, total_records: 1 }));
  const result = spawnSync(process.execPath, [runner, dir], {
    encoding: "utf8",
    env: { ...process.env, NOVA_LOAD_ADAPTER: "./must-not-load.cjs", NOVA_ALLOW_DISPOSABLE_BACKEND: "1" }
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /synthetic_only/);
});


test("runner exercises every paginated read at page sizes 20, 50, and 100", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nova-runner-integration-"));
  const datasetDir = path.join(dir, "dataset");
  fs.mkdirSync(datasetDir);
  fs.writeFileSync(path.join(datasetDir, "manifest.json"), JSON.stringify({ synthetic_only: true, seed: 20261224, counts: { members: 1 }, total_records: 1 }));
  const adapterPath = path.join(dir, "fake-adapter.cjs");
  fs.writeFileSync(adapterPath, `
    module.exports = {
      platform: "supabase-postgres",
      async reset() {},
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
  const result = spawnSync(process.execPath, [runner, datasetDir], {
    encoding: "utf8",
    env: {
      ...process.env,
      NOVA_LOAD_ADAPTER: adapterPath,
      NOVA_ALLOW_DISPOSABLE_BACKEND: "1",
      NOVA_LOAD_ITERATIONS: "1",
      NOVA_LOAD_WARMUPS: "0",
      NOVA_LOAD_CONCURRENCY: "1"
    }
  });
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.clean, true);
  assert.deepEqual(
    report.results.map(item => item.operation),
    [
      "member_profile_read",
      "guest_artifact_page_20", "guest_artifact_page_50", "guest_artifact_page_100",
      "member_contribution_history_20", "member_contribution_history_50", "member_contribution_history_100",
      "admin_member_search_20", "admin_member_search_50", "admin_member_search_100"
    ]
  );
  for (const item of report.results.filter(item => item.page_size !== null)) {
    assert.ok([20, 50, 100].includes(item.page_size));
  }
});


test("runner rejects a dataset whose seed differs from the requested benchmark seed", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nova-runner-seed-"));
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify({
    synthetic_only: true, seed: 7, counts: { members: 1 }, total_records: 1
  }));
  const result = spawnSync(process.execPath, [runner, dir], {
    encoding: "utf8",
    env: {
      ...process.env,
      NOVA_LOAD_ADAPTER: "./must-not-load.cjs",
      NOVA_ALLOW_DISPOSABLE_BACKEND: "1",
      NOVA_LOAD_SEED: "20261224"
    }
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Dataset seed does not match/);
});

test("runner rejects an inconsistent dataset record count before adapter loading", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nova-runner-counts-"));
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify({
    synthetic_only: true, seed: 20261224, counts: { members: 2 }, total_records: 1
  }));
  const result = spawnSync(process.execPath, [runner, dir], {
    encoding: "utf8",
    env: {
      ...process.env,
      NOVA_LOAD_ADAPTER: "./must-not-load.cjs",
      NOVA_ALLOW_DISPOSABLE_BACKEND: "1"
    }
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /does not match the sum/);
});
