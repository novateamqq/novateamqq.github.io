/* Optional public-page bridge. In API mode it supplies the roster through the
 * new NOVA NEXT API, then serializes that data into the exact CSV shape the
 * existing Galaxy page already understands. The page's layout and renderer
 * remain unchanged. API failures are allowed to reach the page's visible
 * error/fallback handling; they are never silently replaced by a live CSV.
 */
(() => {
  "use strict";
  const adapter = window.NOVA_NEXT_ROSTER_ADAPTER;
  const config = window.NOVA_NEXT_PUBLIC_CONFIG || { mode: "legacy" };

  try {
    if (!adapter) throw new Error("NOVA NEXT roster adapter is missing.");
    const provider = adapter.createProvider(config, window.NOVA_NEXT_DATA || null);
    provider.installFetch(window);
    window.NOVA_NEXT_PUBLIC_DATA = provider;
  } catch (error) {
    const apiMode = config && config.mode === "api";
    window.NOVA_NEXT_PUBLIC_DATA = {
      mode: apiMode ? "api-error" : "legacy-error",
      error: String(error && error.message || error)
    };
    if (apiMode && adapter && typeof adapter.installUnavailableGuard === "function") {
      adapter.installUnavailableGuard(window, error);
    } else if (apiMode) {
      const originalFetch = window.fetch.bind(window);
      window.fetch = function (resource, init) {
        let isRosterRequest = false;
        try {
          const requestUrl = new URL(typeof resource === "string" ? resource : resource.url, window.location.href);
          isRosterRequest = requestUrl.hostname === "docs.google.com" &&
            requestUrl.pathname.includes("/spreadsheets/") &&
            requestUrl.searchParams.get("gid") === "1208070091" &&
            requestUrl.searchParams.get("output") === "csv";
        } catch (_) {}
        if (isRosterRequest) return Promise.reject(error);
        return originalFetch(resource, init);
      };
    }
    console.error("NOVA NEXT public data adapter:", error);
  }
})();
