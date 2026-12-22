/* Example only. Copy values from a development Supabase project.
 * Use the publishable/anon key only. Never put service_role here.
 * This file is not referenced by legacy public pages.
 */
window.NOVA_NEXT_CONFIG_EXAMPLE = {
  apiBaseUrl: "https://YOUR_PROJECT_REF.supabase.co/functions/v1/nova-api",
  publicApiKey: "YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY",
  getAccessToken: async () => {
    // Connect this callback to the Supabase Auth client after it is initialized.
    // Return the current user's access token, or null for anonymous public reads.
    return null;
  }
};

/*
Example wiring after loading the Supabase JS client and creating supabase:

window.NOVA_NEXT_DATA.configure({
  ...window.NOVA_NEXT_CONFIG_EXAMPLE,
  getAccessToken: async () => {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    return data.session?.access_token || null;
  }
});
*/