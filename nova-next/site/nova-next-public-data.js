/* Optional public-page bridge. In API mode it supplies the roster through the
 * new NOVA NEXT API, then serializes that data into the exact CSV shape the
 * existing Galaxy page already understands. The page's layout and renderer
 * remain unchanged. API failures are allowed to reach the page's visible
 * error/fallback handling; they are never silently replaced by a stale CSV.
 */
(() => {
  "use strict";
  const adapter = window.NOVA_NEXT_ROSTER_ADAPTER;
  if (!adapter) throw new Error("NOVA NEXT roster adapter is missing.");
  const config = window.NOVA_NEXT_PUBLIC_CONFIG || { mode: "legacy" };
  const provider = adapter.createProvider(config, window.NOVA_NEXT_DATA || null);
  provider.installFetch(window);
  window.NOVA_NEXT_PUBLIC_DATA = provider;
})();
