import type { Session } from '@supabase/supabase-js';
import { createContext, type PropsWithChildren, useContext, useEffect, useMemo, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { hasSupabaseConfig, supabase } from '@/data/supabase';
import { createPasswordRecovery } from '@/auth/password-recovery';
import { profileAvatarCache } from '@/utils/profile-avatar';
import { createSessionBootstrap } from '@/auth/session-bootstrap';
import { registerAccount } from '@/auth/registration';
import { credentialErrorMessage } from '@/auth/credentials';
import type { AvatarPresetId } from '@/utils/avatar-presets';
import { needsAvatarOnboarding } from '@/utils/avatar-onboarding';
import { authStorage } from '@/data/supabase-storage';

type AuthResult = { error: string | null; needsEmailConfirmation?: boolean; needsAvatarSetup?: boolean };

type AuthContextValue = {
  session: Session | null;
  isLoading: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (displayName: string, email: string, password: string, avatarPreset?: AvatarPresetId, acceptedVersion?: string) => Promise<AuthResult>;
  signOut: () => Promise<AuthResult>;
  requestPasswordReset: (email: string, redirectTo: string) => Promise<{ error: string | null; retryAt?: number }>;
  acceptPasswordRecovery: (url: string | null) => Promise<AuthResult>;
  updateRecoveredPassword: (password: string, confirmation: string) => Promise<AuthResult>;
  clearPasswordRecovery: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(hasSupabaseConfig);
  const recovery = useMemo(() => supabase ? createPasswordRecovery(supabase.auth) : null, []);
  const recoveryActions = useMemo(() => ({
    requestPasswordReset: recovery?.request ?? (async () => ({ error: 'Supabase 尚未配置。' })),
    acceptPasswordRecovery: recovery?.accept ?? (async () => ({ error: 'Supabase 尚未配置。' })),
    updateRecoveredPassword: recovery?.update ?? (async () => ({ error: 'Supabase 尚未配置。' })),
    clearPasswordRecovery: recovery?.clear ?? (() => {}),
  }), [recovery]);

  useEffect(() => {
    const client = supabase;
    if (!client) return;

    const bootstrap = createSessionBootstrap<Session | null>(setSession, () => setIsLoading(false));
    let avatarViewer: string | null = null;

    void bootstrap.load(async () => (await client.auth.getSession()).data.session);

    const { data: authListener } = client.auth.onAuthStateChange((event, nextSession) => {
      if (!bootstrap.active) return;
      const nextViewer = nextSession?.user.id ?? null;
      if (nextViewer !== avatarViewer || event === 'SIGNED_OUT') profileAvatarCache.invalidate();
      avatarViewer = nextViewer;
      if (event === 'SIGNED_OUT') recovery?.clear();
      else recovery?.observeUser(nextSession?.user.id ?? null);
      bootstrap.observe(nextSession);
    });

    const appStateListener =
      Platform.OS === 'web'
        ? null
        : AppState.addEventListener('change', (state) => {
            if (state === 'active') client.auth.startAutoRefresh();
            else client.auth.stopAutoRefresh();
          });

    return () => {
      bootstrap.dispose();
      authListener.subscription.unsubscribe();
      appStateListener?.remove();
    };
  }, [recovery]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isLoading,
      isConfigured: hasSupabaseConfig,
      ...recoveryActions,
      async signIn(email, password) {
        recovery?.clear();
        if (!supabase) return { error: 'Supabase 尚未配置。' };
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        return { error: error ? credentialErrorMessage(error, 'signIn') : null, needsAvatarSetup: !error && !!data.user && needsAvatarOnboarding(data.user.user_metadata, data.user.id, authStorage) };
      },
      async signUp(displayName, email, password, avatarPreset, acceptedVersion) {
        recovery?.clear();
        if (!supabase) return { error: 'Supabase 尚未配置。' };
        const result = await registerAccount(supabase, displayName, email, password, avatarPreset, acceptedVersion);
        return { ...result, needsAvatarSetup: !result.error && !result.needsEmailConfirmation && !!avatarPreset };
      },
      async signOut() {
        recovery?.clear();
        if (!supabase) return { error: 'Supabase 尚未配置。' };
        const { error } = await supabase.auth.signOut();
        return { error: error?.message ?? null };
      },
    }),
    [isLoading, session, recovery, recoveryActions],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
