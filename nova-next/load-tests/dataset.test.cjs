"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const generator = path.join(__dirname, "generate-dataset.cjs");
const expected = {
  members: 1000, guests: 250, artifacts: 500, contributions: 5000,
  artifactAssignments: 2500, events: 300, nicknameHistory: 3000,
  rankHistory: 1500, auditLog: 15000
};

test("generator creates the documented synthetic upper-bound dataset", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nova-load-"));
  const run = spawnSync(process.execPath, [generator, dir, "12345"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
  assert.equal(manifest.synthetic_only, true);
  assert.deepEqual(manifest.counts, expected);
  assert.equal(manifest.total_records, 28550);

  for (const [name, count] of Object.entries(expected)) {
    const lines = fs.readFileSync(path.join(dir, name.replace(/[A-Z]/g, c => "-" + c.toLowerCase()) + ".jsonl"), "utf8")
      .trim().split("\n");
    assert.equal(lines.length, count, name + " row count");
    for (const line of lines.slice(0, Math.min(3, lines.length))) {
      const row = JSON.parse(line);
      assert.equal(typeof row.id, "string");
      assert.ok(row.id.length > 0);
    }
  }
});

test("same seed produces identical dataset bytes", () => {
  const a = fs.mkdtempSync(path.join(os.tmpdir(), "nova-load-a-"));
  const b = fs.mkdtempSync(path.join(os.tmpdir(), "nova-load-b-"));
  for (const dir of [a, b]) {
    const run = spawnSync(process.execPath, [generator, dir, "987"], { encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
  }
  const files = ["members.jsonl", "guests.jsonl", "artifacts.jsonl", "contributions.jsonl",
    "artifact-assignments.jsonl", "events.jsonl", "nickname-history.jsonl", "rank-history.jsonl", "audit-log.jsonl", "manifest.json"];
  for (const file of files) {
    assert.equal(fs.readFileSync(path.join(a, file), "utf8"), fs.readFileSync(path.join(b, file), "utf8"), file);
  }
});
