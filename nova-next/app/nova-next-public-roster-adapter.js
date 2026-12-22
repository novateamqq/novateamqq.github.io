(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.NOVA_NEXT_ROSTER_ADAPTER = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const RANK_NAME_TO_NUMBER = new Map([
    ["іскра", 1], ["зірочка", 2], ["комета", 3], ["зірка", 4], ["метеор", 5],
    ["сузіря", 6], ["супутник", 7], ["планета", 8], ["сонце", 9], ["космос", 10]
  ]);

  function rankNumber(member) {
    const code = String(member.rank_code || "").trim();
    const codeMatch = code.match(/^(\d{1,2})-/);
    if (codeMatch) {
      const number = Number(codeMatch[1]);
      if (number >= 1 && number <= 10) return number;
    }
    const name = String(member.rank_name || "").trim().toLocaleLowerCase("uk")
      .replace(/[\s'’ʼ-]/g, "");
    return RANK_NAME_TO_NUMBER.get(name) || 0;
  }

  function normalizePublicMembers(input) {
    const rows = Array.isArray(input) ? input : input && Array.isArray(input.data) ? input.data : null;
    if (!rows) throw new Error("NOVA NEXT API повернув неправильний список учасників.");
    if (!rows.length) throw new Error("NOVA NEXT API не повернув жодного публічного учасника.");

    const seenNicks = new Set();
    const seenCodes = new Set();
    return rows.map((member, index) => {
      if (!member || typeof member !== "object" || Array.isArray(member)) {
        throw new Error("Некоректний запис учасника №" + (index + 1) + ".");
      }
      const memberCode = String(member.member_code || "").trim();
      if (!memberCode) throw new Error("В учасника №" + (index + 1) + " немає постійного публічного коду.");
      if (seenCodes.has(memberCode)) throw new Error("API повернув повторний код учасника: " + memberCode + ".");
      seenCodes.add(memberCode);

      const nick = String(member.current_nickname || member.nickname || member.nick || "").trim();
      if (!nick) throw new Error("В учасника №" + (index + 1) + " немає поточного нікнейму.");
      if (seenNicks.has(nick)) throw new Error("API повернув повторний нікнейм: " + nick + ".");
      seenNicks.add(nick);

      const rank = rankNumber(member);
      if (!rank) throw new Error("Не вдалося визначити ранг учасника " + nick + ".");
      return { memberCode, nick, rank };
    });
  }

  function csvCell(value) {
    const text = String(value ?? "");
    return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  }

  function normalizedRowsToCsv(rows) {
    return [
      ["Нік", "Поточний ранг"].map(csvCell).join(","),
      ...rows.map((member) => [member.nick, member.rank].map(csvCell).join(","))
    ].join("\r\n");
  }

  function publicMembersToLegacyCsv(input) {
    return normalizedRowsToCsv(normalizePublicMembers(input));
  }

  function isRosterCsvUrl(value, baseUrl = "https://novateamqq.github.io/") {
    let url;
    try { url = new URL(typeof value === "string" ? value : value.url, baseUrl); }
    catch { return false; }
    return url.hostname === "docs.google.com" &&
      url.pathname.includes("/spreadsheets/") &&
      url.searchParams.get("gid") === "1208070091" &&
      url.searchParams.get("output") === "csv";
  }

  function installUnavailableGuard(target, error) {
    if (!target || typeof target.fetch !== "function") {
      throw new Error("Браузерний fetch недоступний.");
    }
    if (target.__novaNextRosterFetchInstalled) return;
    const originalFetch = target.fetch.bind(target);
    target.fetch = function (resource, init) {
      if (isRosterCsvUrl(resource, target.location && target.location.href)) {
        return Promise.reject(error instanceof Error ? error : new Error(String(error)));
      }
      return originalFetch(resource, init);
    };
    target.__novaNextRosterFetchInstalled = true;
  }

  function createProvider(config, dataClient) {
    const settings = config && typeof config === "object" ? config : { mode: "legacy" };
    const mode = settings.mode || "legacy";

    if (mode === "legacy") {
      return Object.freeze({
        mode,
        isConfigured: false,
        async loadRoster() { throw new Error("Режим NOVA NEXT API не ввімкнено."); },
        async loadRosterCsv() { throw new Error("Режим NOVA NEXT API не ввімкнено."); },
        async getMemberCode() { return null; },
        installFetch() {}
      });
    }

    if (mode !== "api") throw new Error("Невідомий режим джерела даних NOVA NEXT: " + mode + ".");
    if (!settings.apiBaseUrl || !settings.publicApiKey) {
      throw new Error("Для режиму API потрібно вказати apiBaseUrl та publicApiKey.");
    }
    if (!dataClient || typeof dataClient.configure !== "function" ||
        !dataClient.public || typeof dataClient.public.getMembers !== "function") {
      throw new Error("Бракує браузерного клієнта NOVA NEXT API.");
    }

    dataClient.configure({
      apiBaseUrl: settings.apiBaseUrl,
      publicApiKey: settings.publicApiKey
    });

    let cachedPromise = null;
    async function loadRoster() {
      if (!cachedPromise) {
        cachedPromise = dataClient.public.getMembers()
          .then(normalizePublicMembers)
          .catch((error) => {
            cachedPromise = null;
            throw error;
          });
      }
      return await cachedPromise;
    }
    async function loadRosterCsv() {
      return normalizedRowsToCsv(await loadRoster());
    }
    async function getMemberCode(nickname) {
      const key = String(nickname || "").trim();
      if (!key) return null;
      const matches = (await loadRoster()).filter((member) => member.nick === key);
      if (matches.length > 1) throw new Error("Знайдено неоднозначний нікнейм: " + key + ".");
      return matches[0] ? matches[0].memberCode : null;
    }
    function installMemberCodeMap(target, rows) {
      const map = Object.create(null);
      for (const member of rows) map[member.nick] = member.memberCode;
      target.NOVA_NEXT_PUBLIC_MEMBER_CODES = Object.freeze(map);
    }

    return Object.freeze({
      mode,
      isConfigured: true,
      loadRoster,
      loadRosterCsv,
      getMemberCode,
      installFetch(target) {
        if (!target || typeof target.fetch !== "function") throw new Error("Браузерний fetch недоступний.");
        if (target.__novaNextRosterFetchInstalled) return;
        const originalFetch = target.fetch.bind(target);
        target.fetch = function (resource, init) {
          if (isRosterCsvUrl(resource, target.location && target.location.href)) {
            return loadRoster().then((rows) => {
              installMemberCodeMap(target, rows);
              return new Response(normalizedRowsToCsv(rows), {
                status: 200,
                headers: { "Content-Type": "text/csv; charset=utf-8" }
              });
            });
          }
          return originalFetch(resource, init);
        };
        target.__novaNextRosterFetchInstalled = true;
      }
    });
  }

  return Object.freeze({
    normalizePublicMembers,
    publicMembersToLegacyCsv,
    isRosterCsvUrl,
    installUnavailableGuard,
    createProvider
  });
});
