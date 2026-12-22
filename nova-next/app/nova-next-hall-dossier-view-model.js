(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.NOVA_NEXT_HALL_DOSSIER_VIEW = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const RANK_STORIES = {
    1: "Перший крок у команду: сама присутність уже є початком спільної історії.",
    2: "Світити — означає допомагати: цей ранг нагадує про підтримку тих, хто поруч.",
    3: "Рух до великих цілей: важливіше не йти самому, а рухатися разом.",
    4: "Сила у єдності: чути одне одного й зберігати команду навіть у суперечках.",
    5: "Швидше, далі, вище: не втрачати темп і пам’ятати, що внесок кожного має значення.",
    6: "Разом ми — сила: помічати інших і підтримувати зв’язок між учасниками.",
    7: "Підтримка та розвиток: ділитися досвідом і допомагати новачкам зростати.",
    8: "Стабільність і розвиток: бути надійною опорою для спільноти.",
    9: "Лідерство і вдячність. Це особливий ранг, який визнає команда, а не визначає сума внесків.",
    10: "Без меж. Особливий ранг визнання команди, яке не можна придбати внесками."
  };

  function rankNumber(value) {
    const match = String(value || "").match(/^\s*(\d{1,2})/);
    const number = match ? Number(match[1]) : 0;
    return number >= 1 && number <= 10 ? number : 0;
  }

  function dateLabel(value) {
    if (!value) return "Дата не вказана";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString("uk-UA");
  }

  function amountLabel(value, currencyCode) {
    const amount = Number(value);
    if (!Number.isFinite(amount) || !currencyCode) return null;
    return amount.toLocaleString("uk-UA", { maximumFractionDigits: 2 }) + " " + currencyCode;
  }

  function quantityLabel(value, unitLabel) {
    const quantity = Number(value);
    if (!Number.isFinite(quantity) || !unitLabel) return null;
    return quantity.toLocaleString("uk-UA", { maximumFractionDigits: 2 }) + " " + unitLabel;
  }

  function buildView(dossier) {
    if (!dossier || !dossier.member || !dossier.member.memberCode) {
      throw new Error("Не можна побудувати досьє без постійного коду учасника.");
    }

    const member = dossier.member;
    const rank = rankNumber(member.rankCode);
    const contributions = [...(dossier.contributions || [])]
      .sort((a, b) => String(b.occurredAt || "").localeCompare(String(a.occurredAt || "")));
    const financialTotals = Object.entries((dossier.contributionSummary || {}).financialByCurrency || {})
      .map(([currencyCode, amount]) => ({
        currencyCode,
        amount,
        label: amountLabel(amount, currencyCode)
      }));
    const activeDays = new Set(contributions
      .map((item) => item.occurredAt ? String(item.occurredAt).slice(0, 10) : "")
      .filter(Boolean));
    const uniqueRanks = new Set((dossier.rankHistory || [])
      .map((item) => item.rankCode || item.rankName)
      .filter(Boolean));

    return {
      member: {
        memberCode: member.memberCode,
        nickname: member.nickname,
        rankName: member.rankName || (rank ? "Ранг " + rank : "Ранг не вказаний"),
        rankStory: RANK_STORIES[rank] || "Опис поточного рангу ще не додано."
      },
      stats: {
        financialTotals,
        contributionCount: contributions.length,
        uniqueRankCount: uniqueRanks.size,
        activeDayCount: activeDays.size
      },
      rankHistory: [...(dossier.rankHistory || [])]
        .sort((a, b) => String(a.assignedAt || "").localeCompare(String(b.assignedAt || "")))
        .map((item) => ({
          label: (item.rankName || item.rankCode || "Ранг") +
            (item.assignedAt ? " · " + dateLabel(item.assignedAt) : "")
        })),
      awards: (dossier.awards || []).map((item) => ({
        awardId: item.awardId,
        name: item.name,
        description: item.description || "",
        grantedAtLabel: dateLabel(item.grantedAt)
      })),
      contributions: contributions.map((item) => ({
        dateLabel: dateLabel(item.occurredAt),
        categoryLabel: item.categoryLabel || "Категорію не вказано",
        description: item.description || "",
        rankAtTime: item.rankAtTime || null,
        valueLabel: amountLabel(item.amount, item.currencyCode) ||
          quantityLabel(item.quantity, item.unitLabel) ||
          "Без кількісного показника"
      })),
      artifacts: (dossier.artifacts || []).map((item) => ({
        artifactId: item.artifactId,
        name: item.name,
        type: item.artifactType || "Артефакт NOVA",
        origin: item.origin || "",
        story: item.shortStory || "",
        legend: item.legend || "",
        assignedAtLabel: dateLabel(item.assignedAt)
      }))
    };
  }

  return Object.freeze({ buildView, dateLabel, amountLabel, quantityLabel });
});
