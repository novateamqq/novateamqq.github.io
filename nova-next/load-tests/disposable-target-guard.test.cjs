"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { fingerprintTarget, assertDisposableTarget } = require("./disposable-target-guard.cjs");

const safeTarget = {
  environment: "disposable",
  endpoint: "https://nova-test-123.supabase.co",
  projectId: "nova-test-123",
  databaseName: "nova_sandbox"
};

test("fingerprint is stable for the same normalized disposable target", () => {
  assert.equal(fingerprintTarget(safeTarget), fingerprintTarget({ ...safeTarget, endpoint: "https://nova-test-123.supabase.co/" }));
});

test("guard accepts only an explicitly opted-in exact target fingerprint", () => {
  const fingerprint = fingerprintTarget(safeTarget);
  assert.equal(assertDisposableTarget(safeTarget, {
    NOVA_ALLOW_DISPOSABLE_BACKEND: "1",
    NOVA_DISPOSABLE_TARGET_FINGERPRINT: fingerprint
  }).fingerprint, fingerprint);
});

test("guard refuses when disposable opt-in is missing", () => {
  assert.throws(() => assertDisposableTarget(safeTarget, {
    NOVA_DISPOSABLE_TARGET_FINGERPRINT: fingerprintTarget(safeTarget)
  }), /NOVA_ALLOW_DISPOSABLE_BACKEND/);
});

test("guard refuses when exact target fingerprint does not match", () => {
  assert.throws(() => assertDisposableTarget(safeTarget, {
    NOVA_ALLOW_DISPOSABLE_BACKEND: "1",
    NOVA_DISPOSABLE_TARGET_FINGERPRINT: "0".repeat(64)
  }), /fingerprint mismatch/);
});

test("guard refuses production environment labels and production-like identities", () => {
  assert.throws(() => fingerprintTarget({ ...safeTarget, environment: "production" }), /exactly 'disposable'/);
  assert.throws(() => fingerprintTarget({ ...safeTarget, databaseName: "nova_production" }), /production marker/);
});

test("guard refuses incomplete or malformed target descriptors", () => {
  assert.throws(() => fingerprintTarget({ environment: "disposable", endpoint: "not-a-url", projectId: "x", databaseName: "y" }), /valid absolute URL/);
  assert.throws(() => fingerprintTarget({ environment: "disposable", endpoint: safeTarget.endpoint, projectId: "", databaseName: "y" }), /projectId/);
});
