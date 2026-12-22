(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.NOVA_NEXT_MEMBER_DOSSIER = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  function list(value, label) {
    if (value === null || value === undefined) return [];
    if (!Array.isArray(value)) throw new Error("Поле досьє має неправильний формат: " + label + ".");
    return value.slice();
  }

  function requiredText(value, label) {
    const text = String(value ?? "").trim();
    if (!text) throw new Error("У досьє відсутнє обов’язкове поле: " + label + ".");
    return text;
  }

  function nullableNumber(value, label) {
    if (value === null || value === undefined || value === "") return null;
    const number = Number(value);
    if (!Number.isFinite(number)) throw new Error("Некоректне числове значення в полі " + label + ".");
    return number;
  }

  function summarizeContributions(contributions) {
    const byCategory = {};
    const financialByCurrency = {};
    const quantitiesByCategoryAndUnit = {};

    contributions.forEach((item) => {
      const category = item.categoryLabel || "Категорію не вказано";
      byCategory[category] = (byCategory[category] || 0) + 1;

      if (item.amount !== null && item.currencyCode) {
        financialByCurrency[item.currencyCode] =
          (financialByCurrency[item.currencyCode] || 0) + item.amount;
      }

      if (item.quantity !== null && item.unitLabel) {
        const key = category + " · " + item.unitLabel;
        quantitiesByCategoryAndUnit[key] =
          (quantitiesByCategoryAndUnit[key] || 0) + item.quantity;
      }
    });

    return {
      recordCount: contributions.length,
      byCategory,
      financialByCurrency,
      quantitiesByCategoryAndUnit
    };
  }

  function normalizePublicMemberDossier(input) {
    const data = input && input.data ? input.data : input;
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new Error("NOVA NEXT API повернув неправильне досьє.");
    }

    const memberRow = data.member;
    if (!memberRow || typeof memberRow !== "object" || Array.isArray(memberRow)) {
      throw new Error("Публічний профіль учасника не знайдено.");
    }

    const member = {
      memberCode: requiredText(memberRow.member_code, "member_code"),
      nickname: requiredText(memberRow.current_nickname, "current_nickname"),
      status: String(memberRow.status || "active"),
      joinedAt: memberRow.joined_at || null,
      publicBio: String(memberRow.public_bio || ""),
      rankCode: memberRow.rank_code || null,
      rankName: memberRow.rank_name || null,
      currentRankSince: memberRow.current_rank_since || null
    };

    const rankHistory = list(data.rank_history, "rank_history").map((row) => ({
      rankCode: row.rank_code || null,
      rankName: row.rank_name || null,
      sortOrder: nullableNumber(row.sort_order, "rank_history.sort_order"),
      assignedAt: row.assigned_at || null,
      validUntil: row.valid_until || null,
      isCurrent: Boolean(row.is_current),
      decisionType: row.decision_type || null
    }));

    const awards = list(data.awards, "awards").map((row) => ({
      awardId: requiredText(row.award_id, "awards.award_id"),
      name: requiredText(row.award_name, "awards.award_name"),
      description: String(row.description || ""),
      kind: row.award_kind || null,
      grantedAt: row.granted_at || null
    }));

    const artifacts = list(data.artifacts, "artifacts").map((row) => ({
      assignmentId: row.assignment_id || null,
      artifactId: requiredText(row.artifact_id, "artifacts.artifact_id"),
      name: requiredText(row.artifact_name, "artifacts.artifact_name"),
      assignmentPath: row.assignment_path || null,
      assignedAt: row.assigned_at || null,
      artifactType: row.artifact_type || null,
      origin: row.origin_text || "",
      shortStory: row.short_story || "",
      legend: row.legend || "",
      rarity: row.rarity || null,
      visualDesign: row.visual_design || null,
      animationProfile: row.animation_profile || null
    }));

    const contributions = list(data.contributions, "contributions").map((row) => ({
      contributionId: requiredText(row.contribution_id, "contributions.contribution_id"),
      categoryLabel: row.category_label_snapshot || "Категорію не вказано",
      destination: row.destination || null,
      amount: nullableNumber(row.amount, "contributions.amount"),
      currencyCode: row.currency_code || null,
      quantity: nullableNumber(row.quantity, "contributions.quantity"),
      unitLabel: row.unit_label || null,
      occurredAt: row.occurred_at || null,
      description: row.description || "",
      rankAtTime: row.rank_at_time || null,
      legacyNicknameSnapshot: row.legacy_nickname_snapshot || null
    }));

    return {
      member,
      rankHistory,
      awards,
      artifacts,
      contributions,
      contributionSummary: summarizeContributions(contributions)
    };
  }

  return Object.freeze({
    normalizePublicMemberDossier,
    summarizeContributions
  });
});
