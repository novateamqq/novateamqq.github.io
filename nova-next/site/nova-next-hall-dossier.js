/* Optional NOVA NEXT overlay for the existing Hall of Fame modal.
 * Disabled unless the separate dossierMode setting is explicitly set to "api".
 * The original Hall markup, stylesheet, and application script remain unchanged.
 */
(() => {
  "use strict";
  if ((window.NOVA_NEXT_PUBLIC_CONFIG || {}).dossierMode !== "api") return;
  const modal = document.getElementById("modal");
  const nickname = document.getElementById("modalNick");
  if (!modal || !nickname) return;

  let requestId = 0;
  let lastNick = "";

  const byId = (id) => document.getElementById(id);
  const text = (node, value) => { if (node) node.textContent = String(value ?? ""); };
  const date = (value) => {
    if (!value) return "Дата не вказана";
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toLocaleDateString("uk-UA");
  };
  const number = (value) => Number(value || 0).toLocaleString("uk-UA", { maximumFractionDigits: 2 });

  function append(parent, tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    text(node, value);
    parent.appendChild(node);
    return node;
  }

  function render(view) {
    text(byId("modalRank"), view.member.rankName);
    text(byId("rankStory"), view.member.rankStory);

    const mainAward = byId("mainAward");
    if (mainAward) {
      mainAward.replaceChildren();
      append(mainAward, "div", "", view.awards.length ? "✦" : "✧");
      append(mainAward, "strong", "", view.awards.length ? view.awards[0].name : "Відзнаки ще не зафіксовані");
      append(mainAward, "p", "", view.awards.length
        ? (view.awards[0].description || "Персональна відзнака NOVA.")
        : "У публічному досьє поки немає підтверджених персональних відзнак.");
    }

    const stats = byId("modalStats");
    if (stats) {
      stats.replaceChildren();
      const money = view.stats.financialTotals.length
        ? view.stats.financialTotals.map((item) => item.label).join(" · ")
        : "—";
      [
        [money, "Грошові внески · окремо за валютою"],
        [view.stats.contributionCount, "Підтверджених записів"],
        [view.stats.uniqueRankCount, "Різних рангів в історії"],
        [view.stats.activeDayCount, "Днів з активністю"]
      ].forEach(([value, label]) => {
        const card = document.createElement("div");
        card.className = "modal-stat";
        append(card, "b", "", value);
        append(card, "span", "", label);
        stats.appendChild(card);
      });
    }

    const timeline = byId("rankTimeline");
    if (timeline) {
      timeline.replaceChildren();
      if (!view.rankHistory.length) append(timeline, "span", "rank-chip", "Підтвердженої історії рангів поки немає.");
      view.rankHistory.forEach((item) => append(timeline, "span", "rank-chip", item.label));
    }

    const badgeList = byId("badgeList"), badgeDetails = byId("badgeDetails");
    if (badgeList && badgeDetails) {
      badgeList.replaceChildren();
      badgeDetails.replaceChildren();
      badgeDetails.hidden = true;
      view.awards.forEach((award) => {
        const button = append(badgeList, "button", "badge badge-button", "✦ " + award.name);
        button.type = "button";
        button.addEventListener("click", () => {
          badgeDetails.replaceChildren();
          append(badgeDetails, "strong", "badge-detail-title", "✦ " + award.name);
          append(badgeDetails, "p", "", award.description || "Опис відзнаки ще не додано.");
          append(badgeDetails, "p", "", "Дата отримання: " + award.grantedAtLabel);
          badgeDetails.hidden = false;
        });
      });
      if (!view.awards.length) append(badgeList, "p", "dossier-footnote", "Підтверджених відзнак поки немає.");
    }

    const history = byId("history");
    if (history) {
      history.replaceChildren();
      if (!view.contributions.length) {
        append(history, "div", "history-row", "Підтверджених публічних записів про внески поки немає.");
      } else {
        view.contributions.forEach((item) => {
          const row = document.createElement("div");
          row.className = "history-row";
          const details = [item.dateLabel, item.categoryLabel,
            item.rankAtTime ? "Ранг на той момент: " + item.rankAtTime : "",
            item.description].filter(Boolean).join(" · ");
          append(row, "span", "", details);
          append(row, "span", "", item.valueLabel);
          history.appendChild(row);
        });
      }
    }

    const first = view.artifacts[0];
    const legacyVisual = window.NOVA_ARTIFACT && typeof window.NOVA_ARTIFACT.get === "function"
      ? window.NOVA_ARTIFACT.get(view.member.nickname)
      : null;
    const visualRoot = byId("modalArtifact");
    if (visualRoot && (!first || !legacyVisual || legacyVisual.id !== first.artifactId)) visualRoot.replaceChildren();

    if (first) {
      text(byId("loreTitle"), first.name);
      text(byId("loreOrigin"), first.type + " · " + first.origin);
      text(byId("loreStory"), first.story);
      text(byId("loreLegend"), first.legend);
      const toggle = byId("loreLegendToggle");
      if (toggle) {
        toggle.hidden = !first.legend;
        toggle.textContent = "Читати повну легенду";
        toggle.setAttribute("aria-expanded", "false");
      }
      if (byId("loreLegend")) byId("loreLegend").hidden = true;
    } else {
      text(byId("loreTitle"), "Артефакт не призначено");
      text(byId("loreOrigin"), "");
      text(byId("loreStory"), "У новому публічному досьє немає активних призначень артефактів.");
      text(byId("loreLegend"), "");
      if (byId("loreLegend")) byId("loreLegend").hidden = true;
      if (byId("loreLegendToggle")) byId("loreLegendToggle").hidden = true;
    }

    let extra = byId("novaNextArtifactAssignments");
    if (!extra && byId("loreLegend")) {
      extra = document.createElement("div");
      extra.id = "novaNextArtifactAssignments";
      byId("loreLegend").parentNode.insertBefore(extra, byId("loreLegend").nextSibling);
    }
    if (extra) {
      extra.replaceChildren();
      if (view.artifacts.length > 1) {
        append(extra, "h3", "modal-section", "Інші призначені артефакти");
        view.artifacts.slice(1).forEach((item) => {
          const row = document.createElement("div");
          row.className = "history-row";
          append(row, "span", "", item.artifactId + " · " + item.name);
          append(row, "span", "", item.assignedAtLabel);
          extra.appendChild(row);
        });
      }
    }
  }

  function report(error) {
    const status = byId("dataStatus");
    if (!status) return;
    let node = byId("novaNextDossierStatus");
    if (!node) {
      node = document.createElement("span");
      node.id = "novaNextDossierStatus";
      node.className = "data-status-detail";
      status.appendChild(node);
    }
    text(node, " · Досьє NOVA NEXT не завантажено: " + String(error && error.message || error));
  }

  async function load() {
    if (modal.hidden) {
      requestId++;
      lastNick = "";
      return;
    }
    const nick = String(nickname.textContent || "").trim();
    if (!nick || nick === lastNick) return;
    lastNick = nick;
    const currentRequest = ++requestId;
    try {
      const client = window.NOVA_NEXT_PUBLIC_DOSSIERS;
      if (!client || typeof client.getByCurrentNickname !== "function") {
        throw new Error(window.NOVA_NEXT_PUBLIC_DOSSIER_ERROR || "Клієнт публічного досьє не налаштований.");
      }
      const dossier = await client.getByCurrentNickname(nick);
      if (currentRequest !== requestId || modal.hidden || String(nickname.textContent || "").trim() !== nick) return;
      const viewModel = window.NOVA_NEXT_HALL_DOSSIER_VIEW;
      if (!viewModel || typeof viewModel.buildView !== "function") throw new Error("Модель досьє не завантажена.");
      const view = viewModel.buildView(dossier);
      if (view.member.nickname !== nick) throw new Error("Нікнейм змінився під час завантаження досьє.");
      render(view);
    } catch (error) {
      if (currentRequest === requestId && !modal.hidden) report(error);
    }
  }

  new MutationObserver(load).observe(modal, { attributes: true, attributeFilter: ["hidden"] });
  new MutationObserver(load).observe(nickname, { childList: true, characterData: true, subtree: true });
  if (!modal.hidden) load();
})();
