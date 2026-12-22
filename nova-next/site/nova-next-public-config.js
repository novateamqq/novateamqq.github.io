/* NOVA NEXT public data-source switch.
 * "legacy" keeps the untouched Google Sheets source while the new database is being prepared.
 * Switch to "api" only after the development Supabase project, RLS, and public projections pass tests.
 * Only the publishable/anon key belongs here. Never place a service-role key in this file.
 */
window.NOVA_NEXT_PUBLIC_CONFIG = Object.freeze({
  mode: "legacy",
  dossierMode: "legacy",
  apiBaseUrl: "",
  publicApiKey: ""
});
