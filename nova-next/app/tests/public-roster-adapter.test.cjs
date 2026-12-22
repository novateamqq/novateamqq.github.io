"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const adapter = require("../nova-next-public-roster-adapter.js");

test("API member projection preserves stable codes while producing existing Galaxy rank numbers", () => {
  const rows = adapter.normalizePublicMembers({ data: [
    { member_code: "NOVA-M-001", current_nickname: "Nova_A", rank_code: "01-iskra", rank_name: "Іскра" },
    { member_code: "NOVA-M-006", current_nickname: "Nova_B", rank_code: "06-suzirya", rank_name: "Сузір'я" },
    { member_code: "NOVA-M-010", current_nickname: "Nova_C", rank_code: "10-kosmos", rank_name: "Космос" }
  ] });
  assert.deepEqual(rows, [
    { memberCode: "NOVA-M-001", nick: "Nova_A", rank: 1 },
    { memberCode: "NOVA-M-006", nick: "Nova_B", rank: 6 },
    { memberCode: "NOVA-M-010", nick: "Nova_C", rank: 10 }
  ]);
});

test("rank names can be normalized if the stable rank code is not supplied", () => {
  const rows = adapter.normalizePublicMembers([
    { member_code: "NOVA-M-006", current_nickname: "Nova_D", rank_name: "Сузір’я" },
    { member_code: "NOVA-M-002", current_nickname: "Nova_E", rank_name: "Зірочка" }
  ]);
  assert.deepEqual(rows, [
    { memberCode: "NOVA-M-006", nick: "Nova_D", rank: 6 },
    { memberCode: "NOVA-M-002", nick: "Nova_E", rank: 2 }
  ]);
});

test("the adapter refuses incomplete, duplicated, or unknown public roster rows", () => {
  assert.throws(() => adapter.normalizePublicMembers({ data: [] }), /жодного публічного учасника/);
  assert.throws(() => adapter.normalizePublicMembers([{ member_code: "NOVA-M-1", rank_code: "01-iskra" }]), /немає поточного нікнейму/);
  assert.throws(() => adapter.normalizePublicMembers([
    { member_code: "NOVA-M-1", current_nickname: "Same", rank_code: "01-iskra" },
    { member_code: "NOVA-M-2", current_nickname: "Same", rank_code: "02-zirochka" }
  ]), /повторний нікнейм/);
  assert.throws(() => adapter.normalizePublicMembers([
    { member_code: "NOVA-M-3", current_nickname: "No_Rank", rank_name: "Без рангу" }
  ]), /Не вдалося визначити ранг/);
});

test("CSV output escapes commas, quotes and newlines in nicknames", () => {
  const csv = adapter.publicMembersToLegacyCsv([
    { member_code: "NOVA-M-3", current_nickname: 'Nova, "North"', rank_code: "03-kometa" },
    { member_code: "NOVA-M-6", current_nickname: "Nova_E", rank_code: "06-suzirya" }
  ]);
  assert.equal(csv, 'Нік,Поточний ранг\r\n"Nova, ""North""",3\r\nNova_E,6');
});

test("only the roster CSV source is intercepted", () => {
  assert.equal(adapter.isRosterCsvUrl("https://docs.google.com/spreadsheets/d/e/example/pub?gid=1208070091&single=true&output=csv"), true);
  assert.equal(adapter.isRosterCsvUrl("https://docs.google.com/spreadsheets/d/e/example/pub?gid=0&single=true&output=csv"), false);
  assert.equal(adapter.isRosterCsvUrl("https://example.com/file.csv?gid=1208070091&output=csv"), false);
});

test("legacy mode is inert and does not require an API configuration", () => {
  const provider = adapter.createProvider({ mode: "legacy" }, null);
  assert.equal(provider.mode, "legacy");
  assert.equal(provider.isConfigured, false);
});

test("API mode requires a real API config and does not silently use the legacy source after a failure", async () => {
  assert.throws(() => adapter.createProvider({ mode: "api" }, null), /потрібно вказати apiBaseUrl/);

  let calls = 0;
  const dataClient = {
    configure(config) {
      assert.equal(config.apiBaseUrl, "https://project.example/functions/v1/nova-api");
      assert.equal(config.publicApiKey, "publishable-key");
    },
    public: {
      async getMembers() {
        calls++;
        throw new Error("API unavailable");
      }
    }
  };
  const provider = adapter.createProvider({
    mode: "api",
    apiBaseUrl: "https://project.example/functions/v1/nova-api",
    publicApiKey: "publishable-key"
  }, dataClient);

  await assert.rejects(provider.loadRosterCsv(), /API unavailable/);
  assert.equal(calls, 1);
});


test("API mode intercepts only the roster CSV request and returns the database roster", async () => {
  const originalCalls = [];
  const target = {
    location: { href: "https://novateamqq.github.io/galaxy-map.html" },
    async fetch(url) {
      originalCalls.push(url);
      return new Response("legacy-source", { status: 200 });
    }
  };
  let apiCalls = 0;
  const dataClient = {
    configure() {},
    public: {
      async getMembers() {
        apiCalls++;
        return { data: [
          { member_code: "NOVA-M-1", current_nickname: "Astra", rank_code: "01-iskra" },
          { member_code: "NOVA-M-6", current_nickname: "Orion", rank_code: "06-suzirya" }
        ] };
      }
    }
  };
  const provider = adapter.createProvider({
    mode: "api",
    apiBaseUrl: "https://project.example/functions/v1/nova-api",
    publicApiKey: "publishable-key"
  }, dataClient);
  provider.installFetch(target);

  const rosterResponse = await target.fetch(
    "https://docs.google.com/spreadsheets/d/e/example/pub?gid=1208070091&single=true&output=csv"
  );
  assert.equal(await rosterResponse.text(), "Нік,Поточний ранг\r\nAstra,1\r\nOrion,6");

  const contributionsResponse = await target.fetch(
    "https://docs.google.com/spreadsheets/d/e/example/pub?gid=0&single=true&output=csv"
  );
  assert.equal(await contributionsResponse.text(), "legacy-source");
  assert.equal(apiCalls, 1);
  assert.equal(originalCalls.length, 1);
});

test("an API roster error is returned to the page and does not invoke the legacy roster fetch", async () => {
  let legacyFetchCalls = 0;
  const target = {
    location: { href: "https://novateamqq.github.io/galaxy-map.html" },
    async fetch() {
      legacyFetchCalls++;
      return new Response("stale-csv", { status: 200 });
    }
  };
  const provider = adapter.createProvider({
    mode: "api",
    apiBaseUrl: "https://project.example/functions/v1/nova-api",
    publicApiKey: "publishable-key"
  }, {
    configure() {},
    public: { async getMembers() { throw new Error("Database unavailable"); } }
  });
  provider.installFetch(target);

  await assert.rejects(
    target.fetch("https://docs.google.com/spreadsheets/d/e/example/pub?gid=1208070091&single=true&output=csv"),
    /Database unavailable/
  );
  assert.equal(legacyFetchCalls, 0);
});


test("an API configuration error blocks the legacy roster request without affecting other fetches", async () => {
  const calls = [];
  const target = {
    location: { href: "https://novateamqq.github.io/galaxy-map.html" },
    async fetch(url) {
      calls.push(url);
      return new Response("other-resource", { status: 200 });
    }
  };
  const error = new Error("Invalid NOVA NEXT API configuration");
  adapter.installUnavailableGuard(target, error);

  await assert.rejects(
    target.fetch("https://docs.google.com/spreadsheets/d/e/example/pub?gid=1208070091&single=true&output=csv"),
    /Invalid NOVA NEXT API configuration/
  );
  const other = await target.fetch("https://example.com/asset.json");
  assert.equal(await other.text(), "other-resource");
  assert.deepEqual(calls, ["https://example.com/asset.json"]);
});


test("API mode fails closed if the adapter script itself is unavailable", async () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const vm = require("node:vm");
  const source = fs.readFileSync(
    path.join(__dirname, "../../site/nova-next-public-data.js"),
    "utf8"
  );
  const originalCalls = [];
  const window = {
    location: { href: "https://novateamqq.github.io/galaxy-map.html" },
    NOVA_NEXT_PUBLIC_CONFIG: { mode: "api" },
    NOVA_NEXT_ROSTER_ADAPTER: null,
    fetch: async (url) => {
      originalCalls.push(url);
      return new Response("legacy-source", { status: 200 });
    }
  };
  vm.runInNewContext(source, {
    window,
    URL,
    Promise,
    console: { error() {} }
  });

  assert.equal(window.NOVA_NEXT_PUBLIC_DATA.mode, "api-error");
  await assert.rejects(
    window.fetch("https://docs.google.com/spreadsheets/d/e/example/pub?gid=1208070091&single=true&output=csv"),
    /adapter is missing/
  );
  assert.equal(originalCalls.length, 0);
  const other = await window.fetch("https://example.com/image.png");
  assert.equal(await other.text(), "legacy-source");
  assert.equal(originalCalls.length, 1);
});

test("stable member codes are mandatory and unique in the public roster", () => {
  assert.throws(() => adapter.normalizePublicMembers([
    { current_nickname: "No_Code", rank_code: "01-iskra" }
  ]), /немає постійного публічного коду/);
  assert.throws(() => adapter.normalizePublicMembers([
    { member_code: "NOVA-M-1", current_nickname: "One", rank_code: "01-iskra" },
    { member_code: "NOVA-M-1", current_nickname: "Two", rank_code: "02-zirochka" }
  ]), /повторний код учасника/);
});

test("provider exposes stable nickname-to-member-code resolution without changing Galaxy CSV shape", async () => {
  let rosterCalls = 0;
  const provider = adapter.createProvider({
    mode: "api",
    apiBaseUrl: "https://project.example/functions/v1/nova-api",
    publicApiKey: "publishable-key"
  }, {
    configure() {},
    public: {
      async getMembers() {
        rosterCalls++;
        return { data: [
          { member_code: "NOVA-M-001", current_nickname: "Nova_A", rank_code: "01-iskra" },
          { member_code: "NOVA-M-006", current_nickname: "Nova_B", rank_code: "06-suzirya" }
        ] };
      }
    }
  });
  const rows = await provider.loadRoster();
  assert.equal(rows[0].memberCode, "NOVA-M-001");
  assert.equal(await provider.getMemberCode("Nova_B"), "NOVA-M-006");
  assert.equal(await provider.getMemberCode("Missing"), null);
  assert.equal(rosterCalls, 1);
  assert.equal(await provider.loadRosterCsv(), "Нік,Поточний ранг\r\nNova_A,1\r\nNova_B,6");
});
