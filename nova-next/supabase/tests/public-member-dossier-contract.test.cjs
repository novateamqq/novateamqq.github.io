"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const api = fs.readFileSync(
  path.join(__dirname, "../functions/nova-api/index.ts"),
  "utf8"
);

test("public member dossier is assembled only from approved public projections", () => {
  const start = api.indexOf('const dossierMatch = route.match(/^\\/public\\/member-dossiers');
  assert.notEqual(start, -1, "Missing public member dossier route");
  const end = api.indexOf('if (route === "/public/artifacts")', start);
  assert.ok(end > start, "Dossier route is not bounded before artifact routes");
  const route = api.slice(start, end);

  for (const view of [
    'from("nova_public_members")',
    'from("nova_public_rank_history")',
    'from("nova_public_member_awards")',
    'from("nova_public_artifact_assignments")',
    'from("nova_public_contributions")'
  ]) {
    assert.ok(route.includes(view), "Missing approved public projection: " + view);
  }

  assert.match(route, /\.eq\("member_code", memberCode\)/);
  assert.match(route, /\.eq\("contributor_member_code", memberCode\)/);
  assert.match(route, /rank_history:\s*rankResult\.data/);
  assert.match(route, /awards:\s*awardResult\.data/);
  assert.match(route, /artifacts:\s*artifactResult\.data/);
  assert.match(route, /contributions:\s*contributionResult\.data/);

  assert.doesNotMatch(route, /from\("nova_members"\)/);
  assert.doesNotMatch(route, /from\("nova_member_nicknames"\)/);
  assert.doesNotMatch(route, /from\("nova_member_rank_history"\)/);
  assert.match(route, /\.limit\(500\)/);
});
