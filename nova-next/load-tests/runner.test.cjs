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
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify({ synthetic_only: true, total_records: 1 }));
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
