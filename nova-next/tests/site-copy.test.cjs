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
const pageScripts = {
  "galaxy-map.html": [
    '<script src="../app/nova-next-data-client.js"></script>',
    '<script src="../app/nova-next-public-roster-adapter.js"></script>',
    '<script src="nova-next-public-config.js"></script>',
    '<script src="nova-next-public-data.js"></script>'
  ],
  "hall-of-fame.html": [
    '<script src="../app/nova-next-data-client.js" defer></script>',
    '<script src="../app/nova-next-member-dossier-model.js" defer></script>',
    '<script src="../app/nova-next-public-roster-adapter.js" defer></script>',
    '<script src="nova-next-public-config.js" defer></script>',
    '<script src="nova-next-public-data.js" defer></script>',
    '<script src="../app/nova-next-public-member-dossier.js" defer></script>',
    '<script src="../app/nova-next-hall-dossier-view-model.js" defer></script>',
    '<script src="nova-next-hall-dossier.js" defer></script>'
  ]
};

function blobShaFromText(value) {
  return execFileSync("git", ["hash-object", "--stdin"], {
    cwd: root,
    input: value,
    encoding: "utf8"
  }).trim();
}

test("the working NOVA NEXT site preserves the 57-file legacy baseline except explicit adapter script tags", () => {
  assert.equal(baseline.fileCount, 57);
  assert.equal(baseline.files.length, 57);

  for (const item of baseline.files) {
    const copyPath = path.join(root, "nova-next/site", item.path);
    assert.ok(fs.existsSync(copyPath), "Missing mirrored file: " + item.path);

    let actualBlobSha;
    let source = fs.readFileSync(copyPath, "utf8");
    const scripts = pageScripts[item.path];
    if (scripts) {
      for (const scriptTag of scripts) {
        const count = source.split(scriptTag).length - 1;
        assert.equal(count, 1, "Missing or duplicate NOVA NEXT adapter script: " + scriptTag);
        const tagIndex = source.indexOf(scriptTag);
        assert.notEqual(tagIndex, -1, "Could not find the allowed adapter script: " + scriptTag);
        let start = tagIndex;
        const lineStart = source.lastIndexOf("\n", tagIndex - 1) + 1;
        const linePrefix = source.slice(lineStart, tagIndex);
        if (linePrefix.length > 0 && linePrefix.trim() === "") {
          // Remove the line break and indentation added for a standalone adapter tag.
          start = Math.max(0, lineStart - 1);
        } else if (source.slice(0, start).endsWith("  ")) {
          start -= 2;
        }
        let end = tagIndex + scriptTag.length;
        if (source.slice(end).startsWith("\r\n")) end += 2;
        else if (source.slice(end).startsWith("\n")) end += 1;
        source = source.slice(0, start) + source.slice(end);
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

test("the working Hall of Fame view script preserves all original bytes", () => {
  const item = baseline.files.find((file) => file.path === "hall-of-fame.js");
  assert.ok(item, "Hall of Fame JS is missing from the baseline manifest");
  const actual = execFileSync(
    "git",
    ["hash-object", path.join(root, "nova-next/site/hall-of-fame.js")],
    { cwd: root, encoding: "utf8" }
  ).trim();
  assert.equal(actual, item.blobSha, "The original Hall of Fame script was modified");
});

