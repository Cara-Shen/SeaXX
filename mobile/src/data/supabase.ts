import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';

import { authStorage } from './supabase-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const hasSupabaseConfig = Boolean(supabaseUrl && supabasePublishableKey);

export const supabase = hasSupabaseConfig
  ? createClient(supabaseUrl!, supabasePublishableKey!, {
      auth: {
        storage: authStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

// Verify the password without replacing the app session if the user switches accounts.
export async function verifyDeletionPassword(email: string, password: string) {
  const verifier = createClient(supabaseUrl!, supabasePublishableKey!, {
    auth: { storageKey: 'seaxx-close-account', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  try {
    return await verifier.auth.signInWithPassword({ email, password });
  } finally {
    await verifier.auth.dispose();
  }
}
