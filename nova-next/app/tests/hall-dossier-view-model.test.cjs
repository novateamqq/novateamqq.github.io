"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { buildView } = require("../nova-next-hall-dossier-view-model.js");

test("Hall view keeps currencies separate and non-money quantities in their own units", () => {
  const view = buildView({
    member: { memberCode: "NOVA-M-1", nickname: "Astra", rankCode: "06-suzirya", rankName: "Сузір'я" },
    rankHistory: [{ rankCode: "06-suzirya", rankName: "Сузір'я", assignedAt: "2026-01-01" }],
    awards: [],
    artifacts: [],
    contributions: [
      { contributionId: "C-1", categoryLabel: "Грошова допомога", amount: 100, currencyCode: "UAH", quantity: null, unitLabel: null, occurredAt: "2026-01-03" },
      { contributionId: "C-2", categoryLabel: "Грошова допомога", amount: 5, currencyCode: "USD", quantity: null, unitLabel: null, occurredAt: "2026-01-02" },
      { contributionId: "C-3", categoryLabel: "Навчання та наставництво", amount: null, currencyCode: null, quantity: 4, unitLabel: "години", occurredAt: "2026-01-01" }
    ],
    contributionSummary: {
      financialByCurrency: { UAH: 100, USD: 5 },
      quantitiesByCategoryAndUnit: { "Навчання та наставництво · години": 4 }
    }
  });

  assert.deepEqual(view.stats.financialTotals.map(x => x.currencyCode), ["UAH", "USD"]);
  assert.equal(view.contributions[0].valueLabel, "100 UAH");
  assert.equal(view.contributions[1].valueLabel, "5 USD");
  assert.equal(view.contributions[2].valueLabel, "4 години");
  assert.equal(view.stats.contributionCount, 3);
  assert.equal(view.member.memberCode, "NOVA-M-1");
  assert.equal(view.member.rankStory, "Разом ми — сила: помічати інших і підтримувати зв’язок між учасниками.");
});

test("Hall view rejects dossiers without a stable member code", () => {
  assert.throws(() => buildView({ member: { nickname: "OnlyNick" } }), /постійного коду/);
});

test("unknown amount and unit remain explicitly unquantified", () => {
  const view = buildView({
    member: { memberCode: "NOVA-M-2", nickname: "Orion" },
    contributions: [{ contributionId: "C-1", amount: null, currencyCode: null, quantity: null, unitLabel: null }],
    contributionSummary: {}
  });
  assert.equal(view.contributions[0].valueLabel, "Без кількісного показника");
});
