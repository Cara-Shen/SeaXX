import { byScheme } from '@/constants/brand';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useColorScheme, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { socialRepository } from '@/data/social-repository';
import { startFocusedRequest } from '@/utils/focused-request';
import { socialCountLabel, type ProfileSocialCounts } from '@/utils/profile-social';

export function ProfileSocialStats({ profileId, viewerId, refreshKey = 0 }: { profileId: string; viewerId: string | null; refreshKey?: number }) {
  return <ScopedStats key={`${viewerId ?? 'guest'}:${profileId}`} profileId={profileId} refreshKey={refreshKey} />;
}

function ScopedStats({ profileId, refreshKey }: { profileId: string; refreshKey: number }) {
  'use no memo'; // External focus hook must retain explicit refresh/retry tokens.
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const [counts, setCounts] = useState<ProfileSocialCounts | null>(null);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'missing' | 'hidden' | 'error'>('loading');
  const [revision, setRevision] = useState(0);
  const [receivedSaves, setReceivedSaves] = useState<number | null>(null);
  const [savePhase, setSavePhase] = useState<'loading' | 'ready' | 'missing' | 'hidden' | 'error'>('loading');
  useFocusEffect(useCallback(() => {
    void revision; void refreshKey;
    return startFocusedRequest(() => socialRepository.receivedSaves(profileId), {
      onStart: () => { setReceivedSaves(null); setSavePhase('loading'); },
      onData: result => { setReceivedSaves(result.count); setSavePhase(!result.available ? 'missing' : result.count === null ? 'hidden' : 'ready'); },
      onError: () => { setReceivedSaves(null); setSavePhase('error'); }, onSettled: () => {},
    });
  }, [profileId, revision, refreshKey]));
  useFocusEffect(useCallback(() => {
    void revision;
    // A confirmed contextual follow deliberately renews the aggregate read.
    void refreshKey;
    return startFocusedRequest(() => socialRepository.profileCounts(profileId), {
      onStart: () => { setCounts(null); setPhase('loading'); },
      onData: result => { setCounts(result.counts); setPhase(!result.available ? 'missing' : result.counts ? 'ready' : 'hidden'); },
      onError: () => { setCounts(null); setPhase('error'); },
      onSettled: () => {},
    });
  }, [profileId, revision, refreshKey]));
  if (phase === 'hidden') return null;
  return <View>
    <View style={styles.row}>
      {([{ key: 'following', label: '关注' }, { key: 'followers', label: '粉丝' }, { key: 'receivedLikes', label: '获赞' }, { key: 'receivedSaves', label: '被收藏' }] as const).map(item => {
        const value = item.key === 'receivedSaves' ? receivedSaves ?? undefined : counts?.[item.key];
        return <View key={item.key} style={styles.item}>
          <ThemedText accessibilityLabel={value === undefined ? `${item.label}暂不可用` : `${item.label} ${value}`} style={styles.value}>{value === undefined ? '—' : socialCountLabel(value)}</ThemedText>
          <ThemedText style={styles.label}>{item.label}</ThemedText>
        </View>;
      })}
    </View>
    {phase === 'missing' ? <ThemedText style={styles.notice}>社交统计待启用</ThemedText> : null}
    {savePhase === 'missing' ? <ThemedText style={styles.notice}>被收藏统计待启用</ThemedText> : null}
    {phase === 'error' || savePhase === 'error' ? <Pressable accessibilityRole="button" accessibilityLabel="重新加载社交统计" onPress={() => setRevision(value => value + 1)} style={styles.retry}><ThemedText style={styles.notice}>统计加载失败，点击重试</ThemedText></Pressable> : null}
  </View>;
}

const sheets = byScheme(night => StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 8, paddingTop: 10, paddingBottom: 2 },
  item: { flex: 1, minWidth: 58, minHeight: 44, alignItems: 'flex-start' },
  value: { fontSize: 20, lineHeight: 28, fontWeight: '700', color: night?.ink ?? '#20252D' },
  label: { fontSize: 13, lineHeight: 21, color: night?.muted ?? '#657080' },
  notice: { fontSize: 12, lineHeight: 20, color: night?.muted ?? '#657080', marginTop: 5 },
  retry: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
}));
