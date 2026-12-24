"use strict";

// Shared benchmark runner. It does not create resources or select a platform.
const fs = require("node:fs");
const path = require("node:path");
const { performance } = require("node:perf_hooks");
const { assertDisposableTarget } = require("./disposable-target-guard.cjs");

const adapterPath = process.env.NOVA_LOAD_ADAPTER;
const datasetDir = path.resolve(process.argv[2] || "");
const seed = Number.parseInt(process.env.NOVA_LOAD_SEED || "20261224", 10);
const iterations = Number.parseInt(process.env.NOVA_LOAD_ITERATIONS || "100", 10);
const warmups = Number.parseInt(process.env.NOVA_LOAD_WARMUPS || "30", 10);
const concurrency = Number.parseInt(process.env.NOVA_LOAD_CONCURRENCY || "1", 10);

function fail(message) {
  process.stderr.write(message + "\n");
  process.exitCode = 1;
}
function percentile(sorted, p) {
  if (!sorted.length) return null;
  return sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];
}
function summarize(samples, errors) {
  const sorted = [...samples].sort((a, b) => a - b);
  const sum = samples.reduce((a, b) => a + b, 0);
  return {
    count: samples.length, errors,
    min_ms: sorted.length ? Number(sorted[0].toFixed(3)) : null,
    mean_ms: sorted.length ? Number((sum / sorted.length).toFixed(3)) : null,
    p50_ms: sorted.length ? Number(percentile(sorted, 0.50).toFixed(3)) : null,
    p95_ms: sorted.length ? Number(percentile(sorted, 0.95).toFixed(3)) : null,
    p99_ms: sorted.length ? Number(percentile(sorted, 0.99).toFixed(3)) : null,
    max_ms: sorted.length ? Number(sorted[sorted.length - 1].toFixed(3)) : null
  };
}
async function main() {
  if (!adapterPath) throw new Error("Set NOVA_LOAD_ADAPTER to a disposable platform adapter module.");
  if (!datasetDir || !fs.existsSync(path.join(datasetDir, "manifest.json"))) {
    throw new Error("Pass a dataset directory containing manifest.json.");
  }
  if (![iterations, warmups, concurrency].every(Number.isSafeInteger) || iterations < 1 || warmups < 0 || concurrency < 1) {
    throw new Error("Invalid iterations, warmups, or concurrency setting.");
  }

  const manifest = JSON.parse(fs.readFileSync(path.join(datasetDir, "manifest.json"), "utf8"));
  if (manifest.synthetic_only !== true) throw new Error("Dataset is not marked synthetic_only.");
  if (!Number.isSafeInteger(seed) || seed < 0) throw new Error("NOVA_LOAD_SEED must be a non-negative safe integer.");
  if (manifest.seed !== seed) throw new Error("Dataset seed does not match NOVA_LOAD_SEED.");
  if (!Number.isSafeInteger(manifest.total_records) || manifest.total_records < 1) {
    throw new Error("Dataset manifest must declare a positive integer total_records.");
  }
  if (!manifest.counts || typeof manifest.counts !== "object" || Array.isArray(manifest.counts)) {
    throw new Error("Dataset manifest must declare collection counts.");
  }
  const declaredTotal = Object.values(manifest.counts).reduce((total, count) => {
    if (!Number.isSafeInteger(count) || count < 0) throw new Error("Dataset collection counts must be non-negative integers.");
    return total + count;
  }, 0);
  if (declaredTotal !== manifest.total_records) {
    throw new Error("Dataset total_records does not match the sum of collection counts.");
  }

  // Adapter modules must be side-effect-free at import time. Connections and writes belong in reset().
  const adapter = require(path.resolve(adapterPath));
  const required = ["reset", "actor", "getMemberProfile", "listArtifacts", "listContributionHistory",
    "searchMembers", "changeNickname", "assignArtifact", "close"];
  for (const method of required) {
    if (typeof adapter[method] !== "function") throw new Error("Adapter missing required method: " + method);
  }
  if (!["supabase-postgres", "firebase-firestore", "firebase-sql-connect", "cloudflare-d1"].includes(adapter.platform)) {
    throw new Error("Adapter platform identifier is missing or unsupported.");
  }

  // This check runs before reset(), actor creation, or any backend operation.
  const targetCheck = assertDisposableTarget(adapter.target);
  const started = new Date().toISOString();
  const results = [];
  try {
    await adapter.reset({ datasetDir, seed });
    const member = await adapter.actor("member");
    const guest = await adapter.actor("guest");
    const admin = await adapter.actor("admin");
    const pageSizes = [20, 50, 100];
    const scenarios = [
      { name: "member_profile_read", pageSize: null, run: () => adapter.getMemberProfile(member, "NOVA-SIM-00001") },
      ...pageSizes.map(limit => ({
        name: `guest_artifact_page_${limit}`, pageSize: limit,
        run: () => adapter.listArtifacts(guest, { limit, cursor: null })
      })),
      ...pageSizes.map(limit => ({
        name: `member_contribution_history_${limit}`, pageSize: limit,
        run: () => adapter.listContributionHistory(member, "NOVA-SIM-00001", { limit, cursor: null })
      })),
      ...pageSizes.map(limit => ({
        name: `admin_member_search_${limit}`, pageSize: limit,
        run: () => adapter.searchMembers(admin, { query: "Pilot_", limit, cursor: null })
      }))
    ];

    for (const scenario of scenarios) {
      for (let i = 0; i < warmups; i++) await scenario.run(i);
      const samples = [];
      let errors = 0;
      let next = 0;
      async function worker() {
        while (true) {
          const index = next++;
          if (index >= iterations) return;
          const start = performance.now();
          try { await scenario.run(index); }
          catch (error) { errors++; }
          finally { samples.push(performance.now() - start); }
        }
      }
      const runStart = performance.now();
      await Promise.all(Array.from({ length: Math.min(concurrency, iterations) }, () => worker()));
      results.push({ operation: scenario.name, page_size: scenario.pageSize, concurrency, duration_ms: Number((performance.now() - runStart).toFixed(2)), ...summarize(samples, errors) });
    }

    let usage = null;
    if (typeof adapter.getUsageMetrics === "function") {
      try { usage = await adapter.getUsageMetrics(); }
      catch (error) { usage = { unavailable: true, reason: String(error.message || error) }; }
    } else {
      usage = { unavailable: true, reason: "Adapter does not expose provider usage metrics." };
    }
    const report = {
      schema_version: 1, platform: adapter.platform, started_at: started,
      finished_at: new Date().toISOString(), seed, dataset_records: manifest.total_records,
      target_fingerprint: targetCheck.fingerprint,
      iterations, warmups, concurrency, usage, results,
      clean: results.every(item => item.errors === 0)
    };
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    if (!report.clean) process.exitCode = 2;
  } finally {
    await adapter.close();
  }
}

main().catch(error => fail(String(error.stack || error)));
