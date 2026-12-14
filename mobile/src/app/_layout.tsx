import { useColorScheme } from 'react-native';
import { PolicyGate } from '@/components/policy-gate';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider, useAuth } from '@/auth/auth-context';
import { PublishEntryProvider } from '@/components/publish-entry';
import { HomeRegionProvider } from '@/components/home-region';
import type { PropsWithChildren } from 'react';
import { Colors } from '@/constants/theme';

export default function RootLayout() {
  const mode = useColorScheme() === 'dark' ? 'dark' : 'light';
  const base = mode === 'dark' ? DarkTheme : DefaultTheme;
  const palette = Colors[mode];
  const navigationTheme = {
    ...base,
    colors: { ...base.colors, primary: palette.primaryStrong, background: palette.background,
      card: palette.backgroundElement, text: palette.text, border: palette.border },
  };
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
          <Stack.Screen name="post/[id]/manage" options={{ headerShown: false, presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }} />
          <Stack.Screen name="my-posts" options={{ headerShown: false }} />
          <Stack.Screen name="resource/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="chat/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="event-chat/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="person/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="compose-post" options={{ headerShown: false }} />
          <Stack.Screen name="compose-event" options={{ headerShown: false }} />
          <Stack.Screen name="drafts" options={{ headerShown: false }} />
          <Stack.Screen name="delete-account" options={{ headerShown: false }} />
          <Stack.Screen name="person-actions" options={{ headerShown: false, presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }} />
          <Stack.Screen name="safety-history" options={{ headerShown: false }} />
          <Stack.Screen name="moderation/index" options={{ headerShown: false }} />
          <Stack.Screen name="moderation/detail" options={{ headerShown: false }} />
          <Stack.Screen name="settings" options={{ headerShown: false }} />
          <Stack.Screen name="profile-edit" options={{ headerShown: false }} />
          <Stack.Screen name="activity/[category]" options={{ headerShown: false }} />
          <Stack.Screen name="topic/[label]" options={{ headerShown: false }} />
        </Stack>
        <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
        </AccountPublishing>
      </ThemeProvider>
    </AuthProvider>
  );
}

function AccountPublishing({ children }: PropsWithChildren) {
  const { session } = useAuth();
  return <PublishEntryProvider key={session?.user.id ?? 'guest'}><HomeRegionProvider>{children}{session && <PolicyGate />}</HomeRegionProvider></PublishEntryProvider>;
}
