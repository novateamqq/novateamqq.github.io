"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const adapter = require("../nova-next-public-roster-adapter.js");

test("API member projection is normalized to the existing Galaxy rank numbers", () => {
  const rows = adapter.normalizePublicMembers({ data: [
    { current_nickname: "Nova_A", rank_code: "01-iskra", rank_name: "Іскра" },
    { current_nickname: "Nova_B", rank_code: "06-suzirya", rank_name: "Сузір'я" },
    { current_nickname: "Nova_C", rank_code: "10-kosmos", rank_name: "Космос" }
  ] });
  assert.deepEqual(rows, [
    { nick: "Nova_A", rank: 1 },
    { nick: "Nova_B", rank: 6 },
    { nick: "Nova_C", rank: 10 }
  ]);
});

test("rank names can be normalized if the stable rank code is not supplied", () => {
  const rows = adapter.normalizePublicMembers([
    { current_nickname: "Nova_D", rank_name: "Сузір’я" },
    { current_nickname: "Nova_E", rank_name: "Зірочка" }
  ]);
  assert.deepEqual(rows, [
    { nick: "Nova_D", rank: 6 },
    { nick: "Nova_E", rank: 2 }
  ]);
});

test("the adapter refuses incomplete, duplicated, or unknown public roster rows", () => {
  assert.throws(() => adapter.normalizePublicMembers({ data: [] }), /жодного публічного учасника/);
  assert.throws(() => adapter.normalizePublicMembers([{ rank_code: "01-iskra" }]), /немає поточного нікнейму/);
  assert.throws(() => adapter.normalizePublicMembers([
    { current_nickname: "Same", rank_code: "01-iskra" },
    { current_nickname: "Same", rank_code: "02-zirochka" }
  ]), /повторний нікнейм/);
  assert.throws(() => adapter.normalizePublicMembers([
    { current_nickname: "No_Rank", rank_name: "Без рангу" }
  ]), /Не вдалося визначити ранг/);
});

test("CSV output escapes commas, quotes and newlines in nicknames", () => {
  const csv = adapter.publicMembersToLegacyCsv([
    { current_nickname: 'Nova, "North"', rank_code: "03-kometa" },
    { current_nickname: "Nova_E", rank_code: "06-suzirya" }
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
