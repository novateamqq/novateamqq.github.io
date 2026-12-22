"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const root = process.cwd();
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const manifest = JSON.parse(read("nova-next/compatibility-manifest.json"));
const sourceBaseline = JSON.parse(read("nova-next/source-baseline.json"));

function git(args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
}

function readJsonAssignment(source, variableName) {
  const marker = "window." + variableName;
  const markerAt = source.indexOf(marker);
  assert.notEqual(markerAt, -1, "Missing " + marker);
  const equalsAt = source.indexOf("=", markerAt + marker.length);
  assert.notEqual(equalsAt, -1, "Missing assignment for " + marker);
  const arrayAt = source.indexOf("[", equalsAt);
  const objectAt = source.indexOf("{", equalsAt);
  const openAt = arrayAt === -1 ? objectAt : objectAt === -1 ? arrayAt : Math.min(arrayAt, objectAt);
  assert.notEqual(openAt, -1, "Missing JSON literal for " + marker);
  const open = source[openAt];
  const close = open === "[" ? "]" : "}";
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = openAt; i < source.length; i++) {
    const ch = source[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) return JSON.parse(source.slice(openAt, i + 1));
    }
  }
  throw new Error("Unclosed JSON literal for " + marker);
}

test("the baseline commit is an ancestor of this NOVA NEXT branch", () => {
  assert.doesNotThrow(() => git(["merge-base", "--is-ancestor", manifest.baseline.commit, "HEAD"]));
});

test("all baseline files remain unchanged; additions stay inside NOVA NEXT and its CI workflow", () => {
  assert.equal(sourceBaseline.fileCount, sourceBaseline.files.length);
  const changed = git(["diff", "--name-status", manifest.baseline.commit, "HEAD"])
    .split("\n").filter(Boolean);
  for (const entry of changed) {
    const [status, filePath] = entry.split("\t");
    assert.equal(status, "A", "A legacy file was modified or deleted: " + entry);
    assert.ok(
      filePath.startsWith("nova-next/") ||
      filePath === ".github/workflows/nova-next-validation.yml",
      "Change outside the isolated workspace: " + filePath
    );
  }
});

test("public navigation labels, URLs and order match the approved NOVA interface", () => {
  const html = read("index.html");
  const nav = html.match(/<nav class="nova-site-nav"[\s\S]*?<\/nav>/);
  assert.ok(nav, "The shared NOVA public navigation was not found");
  const actual = [...nav[0].matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)]
    .map((m) => {
      const url = m[1].startsWith("http")
        ? m[1]
        : new URL(m[1], "https://novateamqq.github.io/").pathname +
          new URL(m[1], "https://novateamqq.github.io/").hash;
      return {
        url,
        label: m[2].replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim()
      };
    });
  const expected = manifest.publicNavigation.map((item) => ({
    url: item.url,
    label: item.label
  }));
  assert.deepEqual(actual, expected);
});

test("all manifest pages and critical legacy modules exist", () => {
  for (const page of manifest.pages) {
    assert.ok(fs.existsSync(path.join(root, page.path)), "Missing page: " + page.path);
  }
  for (const file of manifest.criticalModules) {
    assert.ok(fs.existsSync(path.join(root, file)), "Missing legacy module: " + file);
  }
});

test("all nine home-page section anchors are preserved", () => {
  const html = read("index.html");
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  for (const anchor of manifest.pages.find((p) => p.id === "home").anchors) {
    assert.ok(ids.has(anchor), "Missing home anchor: #" + anchor);
  }
});

test("the legacy artifact catalogue still contains all 36 stable IDs", () => {
  const source = read("artifact-data.js");
  const artifacts = readJsonAssignment(source, "NOVA_ARTIFACTS");
  assert.equal(artifacts.length, 36);
  assert.deepEqual(
    artifacts.map((item) => item.id),
    Array.from({ length: 36 }, (_, i) => "AR-" + String(i + 1).padStart(2, "0"))
  );
  for (const item of artifacts) {
    assert.ok(item.name && item.origin && item.story && item.legend, "Incomplete legacy artifact: " + item.id);
  }
});

test("the 35 old assignments remain unique and AR-28 remains unassigned in the legacy snapshot", () => {
  const assignments = readJsonAssignment(read("artifact-assignments.js"), "NOVA_ARTIFACT_ASSIGNMENTS");
  const ids = Object.values(assignments);
  assert.equal(Object.keys(assignments).length, 35);
  assert.equal(new Set(ids).size, 35);
  const catalogue = readJsonAssignment(read("artifact-data.js"), "NOVA_ARTIFACTS");
  const catalogueIds = new Set(catalogue.map((item) => item.id));
  assert.ok(ids.every((id) => catalogueIds.has(id)));
  assert.deepEqual([...catalogueIds].filter((id) => !ids.includes(id)), ["AR-28"]);
});

test("the public site does not expose the separate NOVA ADMIN entry point", () => {
  const pages = manifest.pages
    .filter((p) => p.path.endsWith(".html") && fs.existsSync(path.join(root, p.path)))
    .map((p) => read(p.path));
  for (const html of pages) {
    assert.doesNotMatch(html, /nova-next\/admin(?:\/|["'])/i);
  }
});

test("the browser data client rejects service-role keys by design", () => {
  const source = read("nova-next/app/nova-next-data-client.js");
  assert.match(source, /SERVICE_ROLE_KEY_REJECTED/);
  assert.match(source, /serviceRoleKey/);
  assert.match(source, /getAccessToken/);
});

test("the NOVA NEXT legacy seed package preserves all original artifact text and assignments", () => {
  const seed = JSON.parse(read("nova-next/seeds/legacy-artifact-catalog.json"));
  const sourceArtifacts = readJsonAssignment(read("artifact-data.js"), "NOVA_ARTIFACTS");
  const sourceAssignments = readJsonAssignment(read("artifact-assignments.js"), "NOVA_ARTIFACT_ASSIGNMENTS");

  assert.equal(seed.format, "nova-legacy-artifact-catalog");
  assert.equal(seed.importStatus, "staging_only_not_imported");
  assert.equal(seed.catalogCount, 36);
  assert.equal(seed.catalog.length, sourceArtifacts.length);
  assert.deepEqual(
    seed.catalog.map((item) => ({
      artifactId: item.artifactId,
      name: item.name,
      artifactType: item.artifactType,
      origin: item.origin,
      shortStory: item.shortStory,
      legend: item.legend
    })),
    sourceArtifacts.map((item) => ({
      artifactId: item.id,
      name: item.name,
      artifactType: item.type,
      origin: item.origin,
      shortStory: item.story,
      legend: item.legend
    }))
  );

  const expectedAssignments = Object.entries(sourceAssignments)
    .map(([legacyNickname, artifactId]) => ({ legacyNickname, artifactId }))
    .sort((a, b) => a.legacyNickname.localeCompare(b.legacyNickname));
  const actualAssignments = seed.legacyAssignments.rows
    .map(({ legacyNickname, artifactId }) => ({ legacyNickname, artifactId }))
    .sort((a, b) => a.legacyNickname.localeCompare(b.legacyNickname));

  assert.equal(seed.legacyAssignments.count, 35);
  assert.deepEqual(actualAssignments, expectedAssignments);
  assert.ok(seed.legacyAssignments.rows.every((row) =>
    row.memberId === null && row.reconciliationStatus === "pending_member_identity"
  ));
  assert.deepEqual(seed.legacyUnassignedArtifactIds, ["AR-28"]);
  assert.ok(seed.catalog.every((item) =>
    item.rarity === null &&
    item.properties === null &&
    item.acquisitionRules === null &&
    item.assignmentRules === null
  ));
});
