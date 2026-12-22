"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const dossierClient = require("../nova-next-public-member-dossier.js");

function fakeDossier(memberCode, nickname) {
  return {
    member: {
      memberCode,
      nickname,
      status: "active",
      joinedAt: null,
      publicBio: "",
      rankCode: "01-iskra",
      rankName: "Іскра",
      currentRankSince: null
    },
    rankHistory: [],
    awards: [],
    artifacts: [],
    contributions: [],
    contributionSummary: {
      recordCount: 0,
      byCategory: {},
      financialByCurrency: {},
      quantitiesByCategoryAndUnit: {}
    }
  };
}

test("a public dossier can be loaded directly by permanent member code", async () => {
  const requested = [];
  const client = dossierClient.createClient({
    dataClient: {
      public: {
        async getMemberDossier(code) {
          requested.push(code);
          return { data: {
            member: { member_code: code, current_nickname: "Astra", rank_code: "01-iskra", rank_name: "Іскра" },
            rank_history: [], awards: [], artifacts: [], contributions: []
          } };
        }
      }
    },
    dossierModel: {
      normalizePublicMemberDossier(result) {
        return { member: { memberCode: result.data.member.member_code, nickname: result.data.member.current_nickname } };
      }
    },
    rosterProvider: { async getMemberCode() { return null; } }
  });

  const result = await client.getByMemberCode("NOVA-M-0007");
  assert.deepEqual(requested, ["NOVA-M-0007"]);
  assert.equal(result.member.memberCode, "NOVA-M-0007");
});

test("legacy nickname lookup first resolves a permanent code, then loads that dossier", async () => {
  const calls = [];
  const client = dossierClient.createClient({
    dataClient: {
      public: {
        async getMemberDossier(code) {
          calls.push("dossier:" + code);
          return { data: { member: { member_code: code, current_nickname: "Astra_New" }, rank_history: [], awards: [], artifacts: [], contributions: [] } };
        }
      }
    },
    dossierModel: {
      normalizePublicMemberDossier(result) {
        return { member: { memberCode: result.data.member.member_code, nickname: result.data.member.current_nickname } };
      }
    },
    rosterProvider: {
      async getMemberCode(nickname) {
        calls.push("lookup:" + nickname);
        return nickname === "Astra_New" ? "NOVA-M-0007" : null;
      }
    }
  });

  const result = await client.getByCurrentNickname("Astra_New");
  assert.deepEqual(calls, ["lookup:Astra_New", "dossier:NOVA-M-0007"]);
  assert.equal(result.member.memberCode, "NOVA-M-0007");
});

test("unknown nickname and changed nickname are rejected instead of guessing identity", async () => {
  const client = dossierClient.createClient({
    dataClient: {
      public: {
        async getMemberDossier(code) {
          return { data: { member: { member_code: code, current_nickname: "Astra_Later" }, rank_history: [], awards: [], artifacts: [], contributions: [] } };
        }
      }
    },
    dossierModel: {
      normalizePublicMemberDossier(result) {
        return { member: { memberCode: result.data.member.member_code, nickname: result.data.member.current_nickname } };
      }
    },
    rosterProvider: {
      async getMemberCode(nickname) {
        return nickname === "Astra_Old" ? "NOVA-M-0007" : null;
      }
    }
  });

  await assert.rejects(client.getByCurrentNickname("Missing"), /не знайдено/);
  await assert.rejects(client.getByCurrentNickname("Astra_Old"), /Нікнейм змінився/);
});

test("a failed dossier request is removed from cache so a later attempt can retry", async () => {
  let calls = 0;
  const client = dossierClient.createClient({
    dataClient: {
      public: {
        async getMemberDossier(code) {
          calls++;
          if (calls === 1) throw new Error("Temporary API error");
          return { data: { member: { member_code: code, current_nickname: "Astra" }, rank_history: [], awards: [], artifacts: [], contributions: [] } };
        }
      }
    },
    dossierModel: {
      normalizePublicMemberDossier(result) {
        return { member: { memberCode: result.data.member.member_code, nickname: result.data.member.current_nickname } };
      }
    },
    rosterProvider: { async getMemberCode() { return "NOVA-M-0007"; } }
  });

  await assert.rejects(client.getByMemberCode("NOVA-M-0007"), /Temporary API error/);
  const result = await client.getByMemberCode("NOVA-M-0007");
  assert.equal(calls, 2);
  assert.equal(result.member.nickname, "Astra");
});
