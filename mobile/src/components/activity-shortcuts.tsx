import { useVisibleRefresh } from '@/hooks/use-visible-refresh';
import { Brand, byScheme } from '@/constants/brand';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useColorScheme, Pressable, StyleSheet, View } from 'react-native';
import { ThemedText } from './themed-text';
import { SocialIcon, type SocialIconName } from './social-icon';
import { activityRepository, type ActivityCategory } from '@/data/activity-repository';
import { startFocusedRequest } from '@/utils/focused-request';

export const ACTIVITY_ENTRIES: { id: ActivityCategory; label: string; icon: SocialIconName; color: string; background: string }[] = [
  { id: 'appreciation', label: '赞和收藏', icon: 'heartFilled', color: Brand.blueStrong, background: Brand.blueSoft },
  { id: 'followers', label: '新增关注', icon: 'person', color: Brand.blueStrong, background: Brand.blueSoft },
  { id: 'discussion', label: '评论与 @', icon: 'comment', color: Brand.onYellow, background: Brand.yellowSoft },
];
export function ActivityShortcuts({ refreshKey = 0 }: { refreshKey?: number }) {
  'use no memo';
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const [summary, setSummary] = useState<Partial<Record<ActivityCategory, string>> | null>(null);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [revision, setRevision] = useState(0);
  useVisibleRefresh(useCallback(() => setRevision(n => n + 1), []));
  useFocusEffect(useCallback(() => {
    void revision; void refreshKey;
    return startFocusedRequest(() => activityRepository.summary(), {
      onStart: () => {},
      onData: result => { setSummary(result); setPhase(result === null ? 'missing' : 'ready'); },
      onError: () => setPhase('error'), onSettled: () => {},
    });
  }, [revision, refreshKey]));
  return <View>
    <View style={styles.row}>{ACTIVITY_ENTRIES.map(entry => <Pressable key={entry.id} accessibilityRole="button" accessibilityLabel={entry.label} onPress={() => router.push({ pathname: '/activity/[category]', params: { category: entry.id } })} style={({ pressed }) => [styles.entry, { opacity: pressed ? 0.65 : 1 }]}>
      <View style={[styles.icon, { backgroundColor: entry.background }]}><SocialIcon name={entry.icon} color={entry.color} size={28} /></View>
      <ThemedText style={styles.label}>{entry.label}</ThemedText>
      <ThemedText style={styles.date}>{phase !== 'ready' ? '—' : summary?.[entry.id] ? `${new Date(summary[entry.id]!).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })} 更新` : '暂无互动'}</ThemedText>
    </Pressable>)}</View>
    {phase === 'missing' ? <ThemedText style={styles.notice}>互动提醒待启用</ThemedText> : phase === 'error' ? <Pressable accessibilityRole="button" onPress={() => setRevision(value => value + 1)} style={styles.retry}><ThemedText style={styles.notice}>互动提醒加载失败，点此重试</ThemedText></Pressable> : null}
  </View>;
}
const sheets = byScheme(night => StyleSheet.create({
  row: { flexDirection: 'row', paddingTop: 4, paddingBottom: 14 }, entry: { flex: 1, minWidth: 0, alignItems: 'center', gap: 9, paddingVertical: 8 }, icon: { width: 58, height: 58, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }, label: { fontSize: 13, lineHeight: 21, fontWeight: '600', color: night?.ink ?? '#344A69' }, date: { fontSize: 11, lineHeight: 18, color: night?.muted ?? '#8290A3', marginTop: -5 }, notice: { fontSize: 12, lineHeight: 20, color: night?.muted ?? '#8290A3', textAlign: 'center' }, retry: { minHeight: 44, justifyContent: 'center' },
}));
