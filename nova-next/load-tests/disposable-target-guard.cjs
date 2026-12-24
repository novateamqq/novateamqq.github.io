"use strict";

const crypto = require("node:crypto");

const REQUIRED_FIELDS = ["endpoint", "projectId", "databaseName"];

function normalizeTarget(target) {
  if (!target || typeof target !== "object" || Array.isArray(target)) {
    throw new Error("Adapter must export a target descriptor for disposable-environment verification.");
  }
  if (target.environment !== "disposable") {
    throw new Error("Refusing target: adapter.target.environment must be exactly 'disposable'.");
  }
  const normalized = { environment: "disposable" };
  for (const field of REQUIRED_FIELDS) {
    if (typeof target[field] !== "string" || !target[field].trim()) {
      throw new Error("Adapter target descriptor is missing " + field + ".");
    }
    normalized[field] = target[field].trim();
  }
  let url;
  try { url = new URL(normalized.endpoint); }
  catch { throw new Error("Adapter target endpoint must be a valid absolute URL."); }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error("Adapter target endpoint must use HTTP(S) without credentials, query, or fragment.");
  }
  const identity = [url.hostname, normalized.projectId, normalized.databaseName].join(" ").toLowerCase();
  if (/(^|[._-])(prod|production|live|primary)([._-]|$)/.test(identity)) {
    throw new Error("Refusing target whose endpoint/project/database identity contains a production marker.");
  }
  normalized.endpoint = url.origin + url.pathname.replace(/\/$/, "");
  return normalized;
}

function fingerprintTarget(target) {
  const normalized = normalizeTarget(target);
  return crypto.createHash("sha256").update(JSON.stringify(normalized)).digest("hex");
}

function assertDisposableTarget(target, env = process.env) {
  if (env.NOVA_ALLOW_DISPOSABLE_BACKEND !== "1") {
    throw new Error("Refusing backend reset/writes. Set NOVA_ALLOW_DISPOSABLE_BACKEND=1 only for a disposable test backend.");
  }
  const expected = env.NOVA_DISPOSABLE_TARGET_FINGERPRINT;
  if (typeof expected !== "string" || !/^[a-f0-9]{64}$/.test(expected)) {
    throw new Error("Set NOVA_DISPOSABLE_TARGET_FINGERPRINT to the SHA-256 fingerprint of the exact disposable target.");
  }
  const actual = fingerprintTarget(target);
  if (actual !== expected) {
    throw new Error("Disposable target fingerprint mismatch. Refusing to connect or reset.");
  }
  return { fingerprint: actual, target: normalizeTarget(target) };
}

module.exports = { assertDisposableTarget, fingerprintTarget, normalizeTarget };
