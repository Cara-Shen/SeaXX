// EAS does not upload the ignored local .env. Stop a TestFlight build rather
// than silently shipping the application's development fixture fallback.
if (process.env.EAS_BUILD_PROFILE === 'testflight') {
  const fail = (message) => {
    console.error(`TestFlight configuration: ${message}`);
    process.exit(1);
  };
  const urlValue = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  const clientKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!urlValue || !clientKey) {
    fail('Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in the EAS preview environment. Values are not logged.');
  }
  let url;
  try {
    url = new URL(urlValue);
  } catch {
    fail('The Supabase URL must be a valid HTTPS URL.');
  }
  if (url.protocol !== 'https:' || url.username || url.password ||
      url.hostname === 'localhost' || url.hostname === 'your-project.supabase.co') {
    fail('Use the intended hosted Supabase HTTPS URL, not local/example configuration.');
  }
  let isPublicKey = /^sb_publishable_.+/.test(clientKey);
  if (!isPublicKey) {
    try {
      const parts = clientKey.split('.');
      isPublicKey = parts.length === 3 &&
        JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')).role === 'anon';
    } catch {
      isPublicKey = false;
    }
  }
  if (!isPublicKey) {
    fail('Use a publishable or legacy anon client key; server/secret keys must never enter an app build.');
  }
  console.log('TestFlight configuration: hosted URL and public client-key format checked; connectivity and permissions still need acceptance.');
}
