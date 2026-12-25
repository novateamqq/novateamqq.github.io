"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const api = fs.readFileSync(
  path.join(__dirname, "../functions/nova-api/index.ts"),
  "utf8"
);

test("member profiles, dossiers, and artifact ownership are not public API routes", () => {
  assert.doesNotMatch(api, /route\s*===\s*"\/public\/members"/);
  assert.doesNotMatch(api, /\/public\/members\/\(\[\^\/\]\+\)/);
  assert.doesNotMatch(api, /\/public\/member-dossiers\//);
  assert.doesNotMatch(api, /route\s*===\s*"\/public\/artifact-assignments"/);

  for (const view of [
    'from("nova_public_members")',
    'from("nova_public_rank_history")',
    'from("nova_public_member_awards")',
    'from("nova_public_artifact_assignments")'
  ]) {
    assert.equal(api.includes(view), false, "Public API must not query private projection: " + view);
  }

  assert.match(api, /route === "\/public\/artifacts"/);
  assert.match(api, /route === "\/public\/events"/);
});
