import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { accountNumberRepository } from '@/data/account-number-repository';
import { startFocusedRequest } from '@/utils/focused-request';

export function AccountNumber({ profileId, viewerId }: { profileId: string; viewerId: string | null }) {
  // Keyed scope clears the previous viewer/profile immediately, before effects.
  return <AccountNumberValue key={`${viewerId ?? 'guest'}:${profileId}`} profileId={profileId} />;
}

function AccountNumberValue({ profileId }: { profileId: string }) {
  const [number, setNumber] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  useFocusEffect(useCallback(() => {
    // Revision is a deliberate read-only retry, not a changed identity.
    void revision;
    return startFocusedRequest(() => accountNumberRepository.get(profileId), {
      onStart: () => { setNumber(null); setError(false); },
      onData: setNumber,
      onError: () => setError(true),
      onSettled: () => {},
    });
  }, [profileId, revision]));
  if (error) return (
    <Pressable accessibilityRole="button" accessibilityLabel="重新读取账号号码" onPress={() => setRevision(value => value + 1)} style={{ minHeight: 44, justifyContent: 'center' }}>
      <ThemedText type="small" themeColor="textSecondary">号码读取失败，点击重试</ThemedText>
    </Pressable>
  );
  return number ? <ThemedText type="small" themeColor="textSecondary" selectable>账号号码：{number}</ThemedText> : null;
}
