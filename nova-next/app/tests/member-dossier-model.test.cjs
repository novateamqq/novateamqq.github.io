"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const model = require("../nova-next-member-dossier-model.js");

test("public member dossier is normalized with stable member code, not a nickname key", () => {
  const dossier = model.normalizePublicMemberDossier({ data: {
    member: {
      member_code: "NOVA-M-0007",
      current_nickname: "Astra_Nova",
      status: "active",
      joined_at: "2024-01-05T00:00:00Z",
      public_bio: "Публічний опис",
      rank_code: "06-suzirya",
      rank_name: "Сузір'я",
      current_rank_since: "2026-01-02T00:00:00Z"
    },
    rank_history: [{
      rank_code: "06-suzirya",
      rank_name: "Сузір'я",
      sort_order: 6,
      assigned_at: "2026-01-02T00:00:00Z",
      valid_until: null,
      is_current: true,
      decision_type: "manual"
    }],
    awards: [{ award_id: "AW-01", award_name: "Підтримка", description: "Допомога", award_kind: "manual", granted_at: "2026-02-01T00:00:00Z" }],
    artifacts: [{ assignment_id: "AS-01", artifact_id: "AR-09", artifact_name: "Вузол зв’язку", assigned_at: "2026-02-02T00:00:00Z", artifact_type: "Комунікаційний артефакт", legend: "Легенда" }],
    contributions: []
  }});

  assert.equal(dossier.member.memberCode, "NOVA-M-0007");
  assert.equal(dossier.member.nickname, "Astra_Nova");
  assert.equal(Object.hasOwn(dossier.member, "member_id"), false);
  assert.equal(dossier.rankHistory.length, 1);
  assert.equal(dossier.awards[0].awardId, "AW-01");
  assert.equal(dossier.artifacts[0].artifactId, "AR-09");
});

test("contributions preserve money and non-money units without combining them", () => {
  const dossier = model.normalizePublicMemberDossier({
    member: { member_code: "NOVA-M-0001", current_nickname: "Nova_One" },
    rank_history: [],
    awards: [],
    artifacts: [],
    contributions: [
      {
        contribution_id: "C-1",
        category_label_snapshot: "Грошова допомога",
        destination: "nova_budget",
        amount: "250.50",
        currency_code: "UAH",
        quantity: null,
        unit_label: null
      },
      {
        contribution_id: "C-2",
        category_label_snapshot: "Навчання та наставництво",
        amount: null,
        currency_code: null,
        quantity: "3",
        unit_label: "години"
      },
      {
        contribution_id: "C-3",
        category_label_snapshot: "Проведення ігор",
        amount: null,
        currency_code: null,
        quantity: "2",
        unit_label: "події"
      }
    ]
  });

  assert.equal(dossier.contributions[0].amount, 250.5);
  assert.equal(dossier.contributions[1].amount, null);
  assert.equal(dossier.contributions[1].quantity, 3);
  assert.deepEqual(dossier.contributionSummary.financialByCurrency, { UAH: 250.5 });
  assert.deepEqual(dossier.contributionSummary.quantitiesByCategoryAndUnit, {
    "Навчання та наставництво · години": 3,
    "Проведення ігор · події": 2
  });
});

test("dossier rejects missing stable identity and malformed collection shapes", () => {
  assert.throws(
    () => model.normalizePublicMemberDossier({ member: { current_nickname: "OnlyNick" } }),
    /member_code/
  );
  assert.throws(
    () => model.normalizePublicMemberDossier({ member: { member_code: "NOVA-M-1", current_nickname: "Nick" }, awards: {} }),
    /awards/
  );
});
