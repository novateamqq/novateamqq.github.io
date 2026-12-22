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
const galaxyAdapterScripts = [
  '<script src="../app/nova-next-data-client.js"></script>',
  '<script src="../app/nova-next-public-roster-adapter.js"></script>',
  '<script src="nova-next-public-config.js"></script>',
  '<script src="nova-next-public-data.js"></script>'
];

function blobShaFromText(value) {
  return execFileSync("git", ["hash-object", "--stdin"], {
    cwd: root,
    input: value,
    encoding: "utf8"
  }).trim();
}

test("the working NOVA NEXT site preserves the 57-file legacy baseline", () => {
  assert.equal(baseline.fileCount, 57);
  assert.equal(baseline.files.length, 57);

  for (const item of baseline.files) {
    const copyPath = path.join(root, "nova-next/site", item.path);
    assert.ok(fs.existsSync(copyPath), "Missing mirrored file: " + item.path);

    let actualBlobSha;
    if (item.path === "galaxy-map.html") {
      let source = fs.readFileSync(copyPath, "utf8");
      for (const scriptTag of galaxyAdapterScripts) {
        const count = source.split(scriptTag).length - 1;
        assert.equal(count, 1, "Missing or duplicate NOVA NEXT adapter script: " + scriptTag);
        source = source.replace(scriptTag + "\n", "");
      }
      actualBlobSha = blobShaFromText(source);
    } else {
      actualBlobSha = execFileSync(
        "git",
        ["hash-object", copyPath],
        { cwd: root, encoding: "utf8" }
      ).trim();
    }

    assert.equal(
      actualBlobSha,
      item.blobSha,
      "Working copy differs from the frozen baseline: " + item.path
    );
  }
});
