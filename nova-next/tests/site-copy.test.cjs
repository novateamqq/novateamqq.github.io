"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const root = process.cwd();
const baseline = JSON.parse(
  fs.readFileSync(path.join(root, "nova-next/source-baseline.json"), "utf8")
);

test("the working NOVA NEXT site is byte-for-byte identical to the 57-file legacy baseline", () => {
  assert.equal(baseline.fileCount, 57);
  assert.equal(baseline.files.length, 57);

  for (const item of baseline.files) {
    const copyPath = path.join(root, "nova-next/site", item.path);
    assert.ok(fs.existsSync(copyPath), "Missing mirrored file: " + item.path);

    const actualBlobSha = execFileSync(
      "git",
      ["hash-object", copyPath],
      { cwd: root, encoding: "utf8" }
    ).trim();

    assert.equal(
      actualBlobSha,
      item.blobSha,
      "Working copy differs from the frozen baseline: " + item.path
    );
  }
});
