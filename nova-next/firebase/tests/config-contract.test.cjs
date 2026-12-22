"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const firebaseConfig = JSON.parse(
  fs.readFileSync(path.join(root, "firebase.json"), "utf8")
);
const rules = fs.readFileSync(path.join(root, "firestore.rules"), "utf8");

test("Firebase config points to the isolated Firestore rules and indexes", () => {
  assert.equal(firebaseConfig.firestore.rules, "firestore.rules");
  assert.equal(firebaseConfig.firestore.indexes, "firestore.indexes.json");
  assert.ok(fs.existsSync(path.join(root, firebaseConfig.firestore.rules)));
  assert.ok(fs.existsSync(path.join(root, firebaseConfig.firestore.indexes)));
});

test("Firebase emulator ports are explicit and unique", () => {
  const emulators = firebaseConfig.emulators;
  const ports = [
    emulators.auth.port,
    emulators.functions.port,
    emulators.firestore.port,
    emulators.ui.port
  ];
  assert.ok(ports.every(Number.isInteger));
  assert.equal(new Set(ports).size, ports.length);
  assert.equal(emulators.singleProjectMode, true);
});

test("Firestore client access is denied by default", () => {
  assert.match(rules, /rules_version\s*=\s*'2'/);
  assert.match(rules, /match\s+\/\{document=\*\*\}\s*\{\s*allow\s+read\s*,\s*write\s*:\s*if\s+false\s*;/);
  assert.doesNotMatch(rules, /allow\s+(?:read|write|read\s*,\s*write)\s*:\s*if\s+true\s*;/);
});
