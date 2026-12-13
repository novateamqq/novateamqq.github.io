(() => {
  "use strict";

  const PASSWORD_HASH = "6fd0e51e79492b64934b1c8ddd50059a9910c51d1e3746138faffeb2a7def3fa";
  const SESSION_KEY = "nova_contributions_demo_authenticated";
  const CSV_URL =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vQndBVyhlQLO-jYujvyUBWb7C0FtNri0cls_g2ClFpl9LRzKV-rMCN_KWhN66efpNgVAuyhRFA4MeGb/pub?gid=0&single=true&output=csv";
  const PAGE_SIZE = 40;

  const $ = (id) => document.getElementById(id);

  let allRows = [];
  let filtered = [];
  let shown = 0;
  let activeModalNick = "";

  /* ----- auth ----- */
  function showLogin(msg = "") {
    closePlayerModal();
    $("appView").hidden = true;
    $("loginView").hidden = false;
    $("loginError").textContent = msg;
    $("passwordInput").value = "";
  }

  function showApp() {
    $("loginView").hidden = true;
    $("appView").hidden = false;
    bootData();
  }

  async function sha256(value) {
    if (!window.crypto?.subtle) {
      throw new Error("Потрібен HTTPS або сучасний браузер (crypto.subtle).");
    }
    const bytes = new TextEncoder().encode(value);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  }

  $("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("loginError").textContent = "";
    const btn = $("loginSubmit");
    btn.disabled = true;
    btn.textContent = "Перевірка…";
    try {
      const digest = await sha256($("passwordInput").value);
      if (digest !== PASSWORD_HASH) {
        $("loginError").textContent = "Неправильний пароль.";
        $("passwordInput").focus();
        return;
      }
      sessionStorage.setItem(SESSION_KEY, "1");
      showApp();
    } catch (err) {
      $("loginError").textContent = err.message || "Помилка перевірки.";
    } finally {
      btn.disabled = false;
      btn.textContent = "Увійти";
    }
  });

  $("togglePassword").addEventListener("click", () => {
    const input = $("passwordInput");
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    $("togglePassword").setAttribute("aria-label", show ? "Приховати пароль" : "Показати пароль");
  });

  $("logoutButton").addEventListener("click", () => {
    sessionStorage.removeItem(SESSION_KEY);
    showLogin();
  });

  /* ----- data ----- */
  function useEmbedded(label) {
    const data = Array.isArray(window.NOVA_CONTRIBUTIONS) ? window.NOVA_CONTRIBUTIONS : [];
    allRows = data.slice();
    const stamp = window.NOVA_CONTRIBUTIONS_UPDATED || "";
    $("loadError").hidden = true;
    fillRankFilter();
    updateStats();
    applyFilters();
    $("updatedAt").textContent = label
      ? label
      : stamp
        ? "Знімок: " + stamp
        : "Локальні дані";
  }

  function bootData() {
    // 1) Завжди показуємо картки з вбудованого знімка (працює і на file://)
    if (Array.isArray(window.NOVA_CONTRIBUTIONS) && window.NOVA_CONTRIBUTIONS.length) {
      useEmbedded();
    } else {
      allRows = [];
      $("loadError").hidden = false;
      $("loadError").textContent = "Немає вбудованих даних (contributions-data.js).";
      $("updatedAt").textContent = "Немає даних";
    }

    // 2) На http/https спробуємо підтягнути свіжий CSV у фоні
    if (location.protocol === "http:" || location.protocol === "https:") {
      refreshFromNetwork(false);
    }
  }

  function parseCSV(text) {
    const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) return [];
    const rows = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = splitCSVLine(lines[i]);
      const nick = (cols[0] || "").trim();
      if (!nick) continue;
      const rank = (cols[1] || "").trim();
      const dateRaw = (cols[2] || "").trim();
      const amountRaw = (cols[3] || "").trim().replace(/\s/g, "");
      const colorFlag = (cols[4] || "").trim().toLowerCase() === "так";
      const note = (cols[5] || "").trim();
      const amount = amountRaw === "" ? 0 : Number(amountRaw);
      rows.push({
        nick,
        rank,
        dateRaw,
        dateKey: parseDateKey(dateRaw),
        amount: Number.isFinite(amount) ? amount : 0,
        colorFlag,
        note,
      });
    }
    return rows;
  }

  function splitCSVLine(line) {
    const out = [];
    let cur = "";
    let q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        if (q && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else q = !q;
      } else if (c === "," && !q) {
        out.push(cur);
        cur = "";
      } else cur += c;
    }
    out.push(cur);
    return out;
  }

  function parseDateKey(s) {
    const m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if (!m) return 0;
    return Number(m[3]) * 10000 + Number(m[2]) * 100 + Number(m[1]);
  }

  function formatMoney(n) {
    if (!n) return "—";
    return n.toLocaleString("uk-UA");
  }

  async function refreshFromNetwork(manual) {
    if (location.protocol === "file:") {
      if (manual) {
        $("loadError").hidden = false;
        $("loadError").textContent =
          "Локальний режим (file://): оновлення з Google недоступне. Картки показують вбудований знімок. На GitHub Pages дані підтягнуться автоматично.";
      }
      return;
    }
    try {
      if (manual) $("updatedAt").textContent = "Оновлення…";
      const res = await fetch(CSV_URL, { cache: "no-store", credentials: "omit", mode: "cors" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const text = await res.text();
      const rows = parseCSV(text);
      if (!rows.length) throw new Error("Порожня відповідь");
      allRows = rows;
      // оновлюємо і глобальний знімок у пам’яті
      window.NOVA_CONTRIBUTIONS = rows;
      window.NOVA_CONTRIBUTIONS_UPDATED = new Date().toLocaleString("uk-UA");
      $("loadError").hidden = true;
      fillRankFilter();
      updateStats();
      applyFilters();
      $("updatedAt").textContent = "Онлайн: " + window.NOVA_CONTRIBUTIONS_UPDATED;
      if (activeModalNick && !$("playerModal").hidden) {
        openPlayerModal(activeModalNick);
      }
    } catch (err) {
      if (manual || !allRows.length) {
        $("loadError").hidden = false;
        $("loadError").textContent =
          "Не вдалося оновити з Google (" + ((err && err.message) || "мережа") + "). Показано локальний знімок.";
      }
      if (allRows.length && manual) {
        $("updatedAt").textContent = "Знімок (оновлення не вдалося)";
      }
    }
  }

  $("refreshBtn").addEventListener("click", () => refreshFromNetwork(true));

  function fillRankFilter() {
    const ranks = [...new Set(allRows.map((r) => r.rank).filter(Boolean))].sort((a, b) => {
      const na = parseInt(a, 10) || 0;
      const nb = parseInt(b, 10) || 0;
      return na - nb || a.localeCompare(b, "uk");
    });
    const sel = $("rankFilter");
    const current = sel.value;
    sel.innerHTML = '<option value="">Усі ранги</option>';
    ranks.forEach((r) => {
      const opt = document.createElement("option");
      opt.value = r;
      opt.textContent = r;
      sel.appendChild(opt);
    });
    if (current) sel.value = current;
  }

  function createNickButton(nick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "nick-btn";
    btn.dataset.playerNick = nick;
    btn.title = "Натисніть, щоб переглянути всю інформацію по " + nick;
    btn.textContent = nick;
    return btn;
  }

  function updateStats() {
    const total = allRows.reduce((s, r) => s + r.amount, 0);
    const players = new Set(allRows.map((r) => r.nick));
    const byNick = {};
    allRows.forEach((r) => {
      byNick[r.nick] = (byNick[r.nick] || 0) + r.amount;
    });
    let topNick = "—";
    let topSum = 0;
    Object.entries(byNick).forEach(([nick, sum]) => {
      if (sum > topSum) {
        topSum = sum;
        topNick = nick;
      }
    });

    $("statTotal").textContent = formatMoney(total);
    $("statCount").textContent = String(allRows.length);
    $("statPlayers").textContent = String(players.size);

    const topEl = $("statTop");
    topEl.innerHTML = "";
    if (topNick === "—") {
      topEl.textContent = "—";
    } else {
      topEl.appendChild(createNickButton(topNick));
      const sumSpan = document.createElement("span");
      sumSpan.textContent = " · " + formatMoney(topSum);
      topEl.appendChild(sumSpan);
    }
  }

  function applyFilters() {
    const q = ($("searchInput").value || "").trim().toLowerCase();
    const rank = $("rankFilter").value;
    const sort = $("sortSelect").value;

    filtered = allRows.filter((r) => {
      if (q && !r.nick.toLowerCase().includes(q)) return false;
      if (rank && r.rank !== rank) return false;
      return true;
    });

    filtered.sort((a, b) => {
      if (sort === "date-asc") return a.dateKey - b.dateKey || a.nick.localeCompare(b.nick, "uk");
      if (sort === "amount-desc") return b.amount - a.amount || b.dateKey - a.dateKey;
      if (sort === "amount-asc") return a.amount - b.amount || b.dateKey - a.dateKey;
      return b.dateKey - a.dateKey || b.amount - a.amount;
    });

    shown = 0;
    $("cardsFeed").innerHTML = "";
    renderMore();
    $("resultCount").textContent =
      filtered.length + " " + plural(filtered.length, "запис", "записи", "записів");
    $("emptyState").hidden = filtered.length > 0;
  }

  function plural(n, one, few, many) {
    const n10 = n % 10,
      n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return one;
    if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
    return many;
  }

  function renderMore() {
    const feed = $("cardsFeed");
    const next = filtered.slice(shown, shown + PAGE_SIZE);
    const frag = document.createDocumentFragment();

    next.forEach((r) => {
      const card = document.createElement("article");
      card.className = "card";

      const main = document.createElement("div");
      main.className = "card-main";

      const nickP = document.createElement("p");
      nickP.className = "card-nick";
      nickP.appendChild(createNickButton(r.nick));
      main.appendChild(nickP);

      const rankP = document.createElement("p");
      rankP.className = "card-rank";
      rankP.textContent = r.rank || "—";
      main.appendChild(rankP);

      if (r.note) {
        const noteP = document.createElement("p");
        noteP.className = "card-note";
        noteP.textContent = r.note;
        main.appendChild(noteP);
      }

      if (r.colorFlag) {
        const badge = document.createElement("span");
        badge.className = "badge";
        badge.textContent = "Колір";
        main.appendChild(badge);
      }

      const side = document.createElement("div");
      side.className = "card-side";
      const amountEl = document.createElement("div");
      amountEl.className = "card-amount" + (r.amount ? "" : " zero");
      amountEl.textContent = r.amount ? formatMoney(r.amount) : "—";
      const dateEl = document.createElement("div");
      dateEl.className = "card-date";
      dateEl.textContent = r.dateRaw || "—";
      side.appendChild(amountEl);
      side.appendChild(dateEl);

      card.appendChild(main);
      card.appendChild(side);
      frag.appendChild(card);
    });

    feed.appendChild(frag);
    shown += next.length;
    $("loadMoreBtn").hidden = shown >= filtered.length;
  }

  /* ----- player dossier modal ----- */
  function openPlayerModal(nick) {
    const target = String(nick || "").trim();
    if (!target) return;

    const playerRows = allRows
      .map((row, idx) => ({ ...row, _idx: idx }))
      .filter((r) => r.nick.toLowerCase() === target.toLowerCase());

    if (!playerRows.length) return;

    activeModalNick = playerRows[0].nick;

    // Хронологія від найновіших до найстаріших (при однаковій даті — пізніший рядок таблиці вище)
    const descRows = [...playerRows].sort(
      (a, b) => b.dateKey - a.dateKey || b._idx - a._idx
    );
    // Хронологія від найстаріших до найновіших для відстеження зміни рангів
    const ascRows = [...playerRows].sort(
      (a, b) => a.dateKey - b.dateKey || a._idx - b._idx
    );

    const totalSum = playerRows.reduce((s, r) => s + r.amount, 0);
    const paidCount = playerRows.filter((r) => r.amount > 0).length;
    const maxAmount = playerRows.reduce((m, r) => (r.amount > m ? r.amount : m), 0);
    const hasColor = playerRows.some((r) => r.colorFlag);

    const firstDate = ascRows.find((r) => r.dateRaw)?.dateRaw || "—";
    const lastDate = descRows.find((r) => r.dateRaw)?.dateRaw || "—";
    const currentRank = descRows.find((r) => r.rank)?.rank || "Без рангу";

    const rankHistory = [];
    ascRows.forEach((r) => {
      if (r.rank && rankHistory[rankHistory.length - 1] !== r.rank) {
        rankHistory.push(r.rank);
      }
    });

    $("modalPlayerNick").textContent = activeModalNick;

    const rankContainer = $("modalPlayerRank");
    rankContainer.innerHTML = "";
    rankContainer.appendChild(document.createTextNode("Поточний ранг: " + currentRank));
    if (rankHistory.length > 1) {
      const trail = document.createElement("span");
      trail.className = "modal-rank-trail";
      trail.textContent = "Шлях рангів: " + rankHistory.join(" → ");
      rankContainer.appendChild(trail);
    }

    const summaryItems = [
      { label: "Загальний внесок", value: totalSum ? formatMoney(totalSum) : "0" },
      { label: "Записів / з внеском", value: playerRows.length + " / " + paidCount },
      { label: "Макс. внесок", value: maxAmount ? formatMoney(maxAmount) : "—" },
      { label: "Перший запис", value: firstDate, muted: true },
      { label: "Останній запис", value: lastDate, muted: true },
      { label: "Позначка «Колір»", value: hasColor ? "Так" : "Ні", muted: true },
    ];

    const summaryEl = $("modalPlayerSummary");
    summaryEl.innerHTML = "";
    summaryItems.forEach((item) => {
      const box = document.createElement("div");
      box.className = "modal-stat";
      const lbl = document.createElement("p");
      lbl.className = "modal-stat-label";
      lbl.textContent = item.label;
      const val = document.createElement("p");
      val.className = "modal-stat-val" + (item.muted ? " muted" : "");
      val.textContent = item.value;
      box.appendChild(lbl);
      box.appendChild(val);
      summaryEl.appendChild(box);
    });

    const historyEl = $("modalPlayerHistory");
    historyEl.innerHTML = "";
    descRows.forEach((r) => {
      const row = document.createElement("div");
      row.className = "history-row";

      const main = document.createElement("div");
      main.className = "history-row-main";

      const top = document.createElement("div");
      top.className = "history-row-top";

      const rankSpan = document.createElement("span");
      rankSpan.className = "history-rank";
      rankSpan.textContent = r.rank || "—";
      top.appendChild(rankSpan);

      if (r.colorFlag) {
        const badge = document.createElement("span");
        badge.className = "badge";
        badge.style.marginTop = "0";
        badge.textContent = "Колір";
        top.appendChild(badge);
      }

      main.appendChild(top);

      if (r.note) {
        const noteP = document.createElement("p");
        noteP.className = "history-note";
        noteP.textContent = r.note;
        main.appendChild(noteP);
      }

      const side = document.createElement("div");
      side.className = "history-side";

      const amountDiv = document.createElement("div");
      amountDiv.className = "history-amount" + (r.amount ? "" : " zero");
      amountDiv.textContent = r.amount ? formatMoney(r.amount) : "—";

      const dateDiv = document.createElement("div");
      dateDiv.className = "history-date";
      dateDiv.textContent = r.dateRaw || "—";

      side.appendChild(amountDiv);
      side.appendChild(dateDiv);

      row.appendChild(main);
      row.appendChild(side);
      historyEl.appendChild(row);
    });

    const modal = $("playerModal");
    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closePlayerModal() {
    const modal = $("playerModal");
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    activeModalNick = "";
  }

  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-close-modal]")) {
      closePlayerModal();
      return;
    }
    const nickBtn = e.target.closest("[data-player-nick]");
    if (nickBtn) {
      openPlayerModal(nickBtn.dataset.playerNick);
    }
  });

  $("modalFilterBtn").addEventListener("click", () => {
    if (!activeModalNick) return;
    $("searchInput").value = activeModalNick;
    $("rankFilter").value = "";
    applyFilters();
    closePlayerModal();
    $("filters").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closePlayerModal();
  });

  $("searchInput").addEventListener("input", debounce(applyFilters, 200));
  $("rankFilter").addEventListener("change", applyFilters);
  $("sortSelect").addEventListener("change", applyFilters);
  $("loadMoreBtn").addEventListener("click", renderMore);

  function debounce(fn, ms) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), ms);
    };
  }

  try {
    if (sessionStorage.getItem(SESSION_KEY) === "1") showApp();
    else showLogin();
  } catch (_) {
    showLogin("Дозвольте sessionStorage для цієї вкладки.");
  }
})();
