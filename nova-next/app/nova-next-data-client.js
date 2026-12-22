/* NOVA NEXT API client — isolated contract for the future data layer.
 * Not loaded by the legacy pages. No service-role key is accepted here.
 * Server-side authorization and database RLS remain mandatory.
 */
(() => {
  "use strict";
  const VERSION = "1";
  const SAFE_METHODS = new Set(["GET", "POST", "PATCH", "PUT", "DELETE"]);
  const ADMIN_PREFIX = "/admin/";

  class NovaNextError extends Error {
    constructor(message, status = 0, code = "NOVA_NEXT_ERROR", details = null) {
      super(message);
      this.name = "NovaNextError";
      this.status = status;
      this.code = code;
      this.details = details;
    }
  }

  let config = { apiBaseUrl: "", publicApiKey: "", getAccessToken: null, fetchImpl: null };

  function configure(next = {}) {
    if (Object.prototype.hasOwnProperty.call(next, "serviceRoleKey") ||
        Object.prototype.hasOwnProperty.call(next, "service_role_key")) {
      throw new NovaNextError("Service-role ключ заборонено передавати у браузерний клієнт.", 0, "SERVICE_ROLE_KEY_REJECTED");
    }
    const allowed = new Set(["apiBaseUrl", "publicApiKey", "getAccessToken", "fetchImpl"]);
    for (const key of Object.keys(next)) {
      if (!allowed.has(key)) throw new NovaNextError("Невідомий параметр конфігурації: " + key, 0, "INVALID_CONFIG");
    }
    config = { ...config, ...next };
    if (typeof config.apiBaseUrl !== "string") throw new NovaNextError("apiBaseUrl має бути рядком.", 0, "INVALID_CONFIG");
    if (config.getAccessToken !== null && typeof config.getAccessToken !== "function") throw new NovaNextError("getAccessToken має бути функцією або null.", 0, "INVALID_CONFIG");
    if (config.fetchImpl !== null && typeof config.fetchImpl !== "function") throw new NovaNextError("fetchImpl має бути функцією або null.", 0, "INVALID_CONFIG");
    return getStatus();
  }

  function getStatus() {
    return Object.freeze({
      configured: Boolean(config.apiBaseUrl.trim()),
      hasPublicKey: Boolean(config.publicApiKey),
      hasSessionProvider: typeof config.getAccessToken === "function",
      version: VERSION,
      mode: config.apiBaseUrl.trim() ? "api" : "not-configured"
    });
  }

  function buildUrl(path) {
    if (!config.apiBaseUrl.trim()) {
      throw new NovaNextError("NOVA NEXT API ще не налаштовано. Сторінки старої NOVA не змінюються.", 0, "API_NOT_CONFIGURED");
    }
    if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) {
      throw new NovaNextError("Некоректний внутрішній API-шлях.", 0, "INVALID_PATH");
    }
    return config.apiBaseUrl.replace(/\/+$/, "") + path;
  }

  async function request(method, path, body, options = {}) {
    const verb = String(method || "GET").toUpperCase();
    if (!SAFE_METHODS.has(verb)) throw new NovaNextError("HTTP-метод не дозволений.", 0, "INVALID_METHOD");
    const url = buildUrl(path);
    const fetcher = config.fetchImpl || window.fetch.bind(window);
    const token = config.getAccessToken ? await config.getAccessToken() : null;
    const headers = { "Accept": "application/json", "X-NOVA-NEXT-Client": VERSION };
    if (config.publicApiKey) headers.apikey = config.publicApiKey;
    // API keys belong in apikey. Authorization is reserved for a real user JWT.
    if (token) headers.Authorization = "Bearer " + token;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (options.requestId) headers["X-Request-Id"] = String(options.requestId);

    let response;
    try {
      response = await fetcher(url, {
        method: verb,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: "no-store",
        credentials: "omit"
      });
    } catch (error) {
      throw new NovaNextError("Не вдалося зв'язатися з NOVA NEXT API.", 0, "NETWORK_ERROR", {
        cause: String(error && error.message || error)
      });
    }

    const raw = await response.text();
    let payload = null;
    if (raw) {
      try { payload = JSON.parse(raw); }
      catch { payload = { message: raw.slice(0, 500) }; }
    }
    if (!response.ok) {
      const message = payload && (payload.message || payload.error) || ("Помилка NOVA NEXT API: HTTP " + response.status);
      throw new NovaNextError(message, response.status, payload && payload.code || "HTTP_ERROR", payload);
    }
    return payload;
  }

  function publicGet(path) {
    if (path.startsWith(ADMIN_PREFIX)) throw new NovaNextError("Публічний метод не може звертатися до адміністративного API.", 0, "SCOPE_ERROR");
    return request("GET", path);
  }

  function admin(method, path, body, options) {
    if (!path.startsWith(ADMIN_PREFIX)) throw new NovaNextError("Адміністративний шлях має починатися з /admin/.", 0, "SCOPE_ERROR");
    return request(method, path, body, options);
  }

  const api = Object.freeze({
    configure,
    getStatus,
    public: Object.freeze({
      getMembers: () => publicGet("/public/members"),
      getMember: memberCode => publicGet("/public/members/" + encodeURIComponent(memberCode)),
      getMemberDossier: memberCode => publicGet("/public/member-dossiers/" + encodeURIComponent(memberCode)),
      getArtifacts: () => publicGet("/public/artifacts"),
      getArtifactsPage: options => {
        const params = [];
        if (options && options.limit) params.push("limit=" + encodeURIComponent(options.limit));
        if (options && options.cursor) params.push("cursor=" + encodeURIComponent(options.cursor));
        return publicGet("/public/artifacts" + (params.length ? "?" + params.join("&") : ""));
      },
      getArtifact: artifactId => publicGet("/public/artifacts/" + encodeURIComponent(artifactId)),
      getArtifactAssignments: () => publicGet("/public/artifact-assignments"),
      getEvents: () => publicGet("/public/events"),
      getHallContributionsPage: options => {
        const params = [];
        if (options && options.limit) params.push("limit=" + encodeURIComponent(options.limit));
        if (options && options.offset) params.push("offset=" + encodeURIComponent(options.offset));
        return publicGet("/public/hall-contributions" + (params.length ? "?" + params.join("&") : ""));
      },
      getBudgetSummary: () => publicGet("/public/budget-summary"),
      getJournal: () => publicGet("/public/journal")
    }),
    admin: Object.freeze({
      getDashboard: () => admin("GET", "/admin/dashboard"),
      getMembers: filters => admin("POST", "/admin/members/search", filters || {}),
      getRanks: () => admin("GET", "/admin/ranks"),
      getMember: memberId => admin("GET", "/admin/members/" + encodeURIComponent(memberId)),
      createMember: data => admin("POST", "/admin/members", data),
      updateMember: (memberId, data) => admin("PATCH", "/admin/members/" + encodeURIComponent(memberId), data),
      changeNickname: (memberId, data) => admin("POST", "/admin/members/" + encodeURIComponent(memberId) + "/nicknames", data),
      assignRank: (memberId, data) => admin("POST", "/admin/members/" + encodeURIComponent(memberId) + "/ranks", data),
      getArtifacts: filters => admin("POST", "/admin/artifacts/search", filters || {}),
      getArtifactsPage: filters => admin("POST", "/admin/artifacts/search", filters || {}),
      getArtifact: artifactId => admin("GET", "/admin/artifacts/" + encodeURIComponent(artifactId)),
      createArtifact: data => admin("POST", "/admin/artifacts", data),
      updateArtifact: (artifactId, data) => admin("PATCH", "/admin/artifacts/" + encodeURIComponent(artifactId), data),
      assignArtifact: (artifactId, data) => admin("POST", "/admin/artifacts/" + encodeURIComponent(artifactId) + "/assignments", data),
      getContributionCategories: () => admin("GET", "/admin/contributions/categories"),
      getContributions: filters => admin("POST", "/admin/contributions/search", filters || {}),
      createContribution: data => admin("POST", "/admin/contributions", data),
      updateContributionStatus: (contributionId, data) => admin("POST", "/admin/contributions/" + encodeURIComponent(contributionId) + "/status", data),
      previewImport: data => admin("POST", "/admin/imports/preview", data),
      commitImport: (batchId, data) => admin("POST", "/admin/imports/" + encodeURIComponent(batchId) + "/commit", data),
      rollbackImport: (batchId, data) => admin("POST", "/admin/imports/" + encodeURIComponent(batchId) + "/rollback", data),
      listAdmins: () => admin("GET", "/admin/access/users"),
      updateAdmin: (userId, data) => admin("PATCH", "/admin/access/users/" + encodeURIComponent(userId), data)
    }),
    NovaNextError
  });

  window.NOVA_NEXT_DATA = api;
})();