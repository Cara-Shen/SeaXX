import { PolicyGate } from '@/components/policy-gate';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider, useAuth } from '@/auth/auth-context';
import { PublishEntryProvider } from '@/components/publish-entry';
import { HomeRegionProvider } from '@/components/home-region';
import type { PropsWithChildren } from 'react';
import { Colors } from '@/constants/theme';

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: Colors.light.primary,
    background: Colors.light.background,
    card: Colors.light.backgroundElement,
    text: Colors.light.text,
    border: Colors.light.border,
  },
};

export default function RootLayout() {
  return (
    <AuthProvider>
      <ThemeProvider value={navigationTheme}>
        <AccountPublishing>
        <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="search" options={{ presentation: 'card', headerShown: false }} />
          <Stack.Screen name="sign-in" options={{ presentation: 'card', headerShown: false }} />
          <Stack.Screen name="select-city" options={{ presentation: 'card', headerShown: false }} />
          <Stack.Screen name="forgot-password" options={{ headerShown: false }} />
          <Stack.Screen name="reset-password" options={{ headerShown: false }} />
          <Stack.Screen name="post/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="post/[id]/edit" options={{ headerShown: false }} />
          <Stack.Screen name="post/[id]/manage" options={{ headerShown: false }} />
          <Stack.Screen name="my-posts" options={{ headerShown: false }} />
          <Stack.Screen name="resource/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="chat/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="event-chat/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="person/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="compose-post" options={{ headerShown: false }} />
          <Stack.Screen name="compose-event" options={{ headerShown: false }} />
          <Stack.Screen name="drafts" options={{ headerShown: false }} />
          <Stack.Screen name="delete-account" options={{ headerShown: false }} />
          <Stack.Screen name="person-actions" options={{ headerShown: false }} />
          <Stack.Screen name="safety-history" options={{ headerShown: false }} />
          <Stack.Screen name="moderation/index" options={{ headerShown: false }} />
          <Stack.Screen name="moderation/detail" options={{ headerShown: false }} />
          <Stack.Screen name="settings" options={{ headerShown: false }} />
          <Stack.Screen name="profile-edit" options={{ headerShown: false }} />
          <Stack.Screen name="avatar-setup" options={{ headerShown: false }} />
          <Stack.Screen name="activity/[category]" options={{ headerShown: false }} />
          <Stack.Screen name="topic/[label]" options={{ headerShown: false }} />
        </Stack>
        <StatusBar style="dark" />
        </AccountPublishing>
      </ThemeProvider>
    </AuthProvider>
  );
}

function AccountPublishing({ children }: PropsWithChildren) {
  const { session } = useAuth();
  return <PublishEntryProvider key={session?.user.id ?? 'guest'}><HomeRegionProvider>{children}{session && <PolicyGate />}</HomeRegionProvider></PublishEntryProvider>;
}
