"use strict";

// Deterministic, synthetic-only NOVA NEXT load dataset generator.
// Usage: node nova-next/load-tests/generate-dataset.cjs [output-directory] [seed]
const fs = require("node:fs");
const path = require("node:path");

const outputDir = path.resolve(process.argv[2] || path.join(process.cwd(), "nova-next-load-dataset"));
const seed = Number.parseInt(process.argv[3] || "20261224", 10);
if (!Number.isSafeInteger(seed) || seed < 0) throw new Error("Seed must be a non-negative safe integer.");

const counts = Object.freeze({
  members: 1000,
  guests: 250,
  artifacts: 500,
  contributions: 5000,
  artifactAssignments: 2500,
  events: 300,
  nicknameHistory: 3000,
  rankHistory: 1500,
  auditLog: 15000
});

let state = seed >>> 0;
function random() {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return state / 0x100000000;
}
function pick(items) { return items[Math.floor(random() * items.length)]; }
function iso(dayOffset, hour = 12) {
  const d = new Date(Date.UTC(2024, 0, 1 + dayOffset, hour, Math.floor(random() * 60)));
  return d.toISOString();
}
function writeJsonl(name, count, makeRow) {
  const file = path.join(outputDir, name + ".jsonl");
  const stream = fs.createWriteStream(file, { encoding: "utf8" });
  for (let i = 0; i < count; i++) stream.write(JSON.stringify(makeRow(i)) + "\n");
  stream.end();
  return new Promise((resolve, reject) => {
    stream.on("finish", () => resolve());
    stream.on("error", reject);
  });
}
function id(prefix, i) { return prefix + "-" + String(i + 1).padStart(5, "0"); }

async function main() {
  fs.mkdirSync(outputDir, { recursive: true });
  const ranks = ["explorer", "navigator", "scout", "pioneer", "specialist", "veteran", "expert", "master", "legend", "constellation"];
  const statuses = ["active", "deactivated"];
  const categories = ["game_time", "resource", "event_help", "other_nonfinancial"];
  const visibility = ["members_and_admins", "guest_curated"];
  const tasks = [
    ["members.jsonl", counts.members, i => ({
      id: id("member", i), member_code: "NOVA-SIM-" + String(i + 1).padStart(5, "0"),
      current_nickname: "Pilot_" + String(i + 1).padStart(5, "0"),
      status: random() < 0.94 ? "active" : "deactivated", rank: pick(ranks),
      joined_at: iso(Math.floor(random() * 900)), public_bio: "Synthetic profile " + (i + 1),
      game_phone_number: "+000000" + String(i + 1).padStart(6, "0"),
      admin_contact_method: random() < 0.2 ? "synthetic" : null,
      admin_contact_value: null, photo_storage_path: null
    })],
    ["guests.jsonl", counts.guests, i => ({
      id: id("guest", i), nickname: "Visitor_" + String(i + 1).padStart(4, "0"),
      description: "Synthetic guest profile.", visibility: "owner_members_admins"
    })],
    ["artifacts.jsonl", counts.artifacts, i => ({
      id: id("AR-SIM", i), name: "Synthetic artifact " + (i + 1),
      visibility: pick(visibility), status: "available", rarity: pick(["common", "rare", "epic", "unique"]),
      lore: "Synthetic lore record " + (i + 1), owner_member_id: null
    })],
    ["contributions.jsonl", counts.contributions, i => ({
      id: id("contribution", i), member_id: id("member", Math.floor(random() * counts.members)),
      nickname_snapshot: "Pilot_" + String(Math.floor(random() * counts.members) + 1).padStart(5, "0"),
      category: pick(categories), amount: null, currency_code: null,
      quantity: Math.floor(random() * 8) + 1, unit_label: "units",
      status: pick(["pending", "confirmed", "rejected"]), occurred_at: iso(Math.floor(random() * 1000))
    })],
    ["artifact-assignments.jsonl", counts.artifactAssignments, i => ({
      id: id("assignment", i), artifact_id: id("AR-SIM", Math.floor(random() * counts.artifacts)),
      member_id: id("member", Math.floor(random() * counts.members)),
      status: pick(["active", "released", "completed"]), assigned_at: iso(Math.floor(random() * 900)),
      reason: "Synthetic assignment"
    })],
    ["events.jsonl", counts.events, i => ({
      id: id("event", i), title: "Synthetic event " + (i + 1),
      status: pick(["draft", "published", "completed", "archived"]),
      starts_at: iso(Math.floor(random() * 1100)), participant_count: Math.floor(random() * 80)
    })],
    ["nickname-history.jsonl", counts.nicknameHistory, i => ({
      id: id("nickname-event", i), member_id: id("member", Math.floor(random() * counts.members)),
      old_nickname: "Pilot_Old_" + String(i + 1).padStart(5, "0"),
      new_nickname: "Pilot_New_" + String(i + 1).padStart(5, "0"),
      changed_at: iso(Math.floor(random() * 1000)), visibility: "admins_only"
    })],
    ["rank-history.jsonl", counts.rankHistory, i => ({
      id: id("rank-event", i), member_id: id("member", Math.floor(random() * counts.members)),
      rank: pick(ranks), changed_at: iso(Math.floor(random() * 1000)),
      source: "synthetic_manual_test", reason: "Synthetic rank history"
    })],
    ["audit-log.jsonl", counts.auditLog, i => ({
      id: id("audit", i), actor_id: pick(["admin-2", "chief-admin"]),
      action: pick(["member_update", "nickname_change", "artifact_assign", "contribution_confirm", "event_update"]),
      target_id: pick([id("member", Math.floor(random() * counts.members)), id("AR-SIM", Math.floor(random() * counts.artifacts))]),
      occurred_at: iso(Math.floor(random() * 1100)), synthetic: true
    })]
  ];

  for (const [name, count, makeRow] of tasks) await writeJsonl(name.replace(".jsonl", ""), count, makeRow);
  const manifest = {
    dataset: "NOVA NEXT synthetic load dataset",
    synthetic_only: true,
    seed,
    generated_at: "fixed-by-seed; timestamps are synthetic",
    counts,
    total_records: Object.values(counts).reduce((a, b) => a + b, 0),
    format: "JSON Lines, one record per line",
    warning: "Never import this dataset into production or mix it with real participant data."
  };
  fs.writeFileSync(path.join(outputDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  process.stdout.write(JSON.stringify({ outputDir, seed, counts, total_records: manifest.total_records }, null, 2) + "\n");
}

main().catch(error => { process.stderr.write(String(error.stack || error) + "\n"); process.exitCode = 1; });
