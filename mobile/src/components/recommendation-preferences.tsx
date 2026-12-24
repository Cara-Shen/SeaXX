import { SocialIcon } from './social-icon';
import { useEffect, useState } from 'react';
import { useColorScheme, Pressable, StyleSheet, View } from 'react-native';
import { Brand, byScheme } from '@/constants/brand';
import { communityRepository, type TagOption } from '@/data/community-repository';
import { recommendationRepository } from '@/data/recommendation-repository';
import { authStorage } from '@/data/supabase-storage';
import { defaultRecommendationPreferences, readRecommendationPreferences, saveRecommendationPreferences, type RecommendationPreferences as Preferences } from '@/utils/recommendation-preferences';
import { ErrorState, LoadingState } from './product-ui';
import { ThemedText } from './themed-text';
import { startFocusedRequest } from '@/utils/focused-request';

export function RecommendationPreferences({ accountId }: { accountId?: string }) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const [open, setOpen] = useState(false);
  const [preferences, setPreferences] = useState<Preferences | null>(() => {
    try { return readRecommendationPreferences(authStorage, accountId); } catch { return null; }
  });
  const [tags, setTags] = useState<TagOption[] | null>(null);
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!open) return;
    return startFocusedRequest(() => Promise.all([communityRepository.listTags(), recommendationRepository.version()]), {
      onStart() {
        setLoading(true); setError(null); setEnabled(null);
        try { setPreferences(readRecommendationPreferences(authStorage, accountId)); }
        catch { setPreferences(null); setError('无法读取本机偏好。可重试，或恢复默认。'); }
      }, onData: ([choices, version]) => { setTags(choices); setEnabled(version === 'hybrid-v1'); },
      onError: () => setError('话题偏好暂时无法加载，请重试。'), onSettled: () => setLoading(false),
    });
  }, [accountId, open, revision]);
  const save = (next: Preferences) => {
    try { setPreferences(saveRecommendationPreferences(authStorage, next, accountId)); setError(null); }
    catch { setError('偏好未能确认保存，请重新读取核对。'); }
  };
  const toggle = (id: string) => {
    if (!preferences || !enabled) return;
    const selected = preferences.tagIds.includes(id);
    if (!selected && preferences.tagIds.length >= 5) return;
    save({ ...preferences, tagIds: selected ? preferences.tagIds.filter(tag => tag !== id) : [...preferences.tagIds, id] });
  };
  return <View style={styles.panel}>
    <Pressable accessibilityRole="button" accessibilityLabel="推荐偏好" accessibilityState={{ expanded: open }} onPress={() => setOpen(value => !value)} style={styles.row}>
      <View style={styles.icon}><SocialIcon name="heart" size={19} /></View>
      <ThemedText style={[styles.title, { flex: 1 }]}>推荐偏好</ThemedText><ThemedText style={styles.hint}>{preferences ? preferences.mode === 'latest' ? '最新发布' : '综合推荐' : '选择感兴趣的话题'}</ThemedText><ThemedText style={styles.chevron}>{open ? '⌃' : '›'}</ThemedText>
    </Pressable>
    {open ? <View style={styles.body}>
      <ThemedText style={styles.hint}>自动保存在当前设备，按账号区分；不分析私聊或私人收藏。</ThemedText>
      {loading ? <LoadingState label="正在读取偏好…" /> : null}
      {error ? <ErrorState compact message={error} onRetry={() => setRevision(value => value + 1)} /> : null}
      {!loading && preferences ? <>
        <View style={styles.choices}>{(['hybrid', 'latest'] as const).map(mode => <Pressable key={mode} accessibilityRole="radio" accessibilityLabel={mode === 'hybrid' ? '综合推荐' : '最新发布'} accessibilityState={{ checked: preferences.mode === mode, disabled: mode === 'hybrid' && !enabled }} disabled={mode === 'hybrid' && !enabled} onPress={() => save({ ...preferences, mode })} style={[styles.choice, preferences.mode === mode && styles.selected, mode === 'hybrid' && !enabled && { opacity: 0.5 }]}><ThemedText style={styles.label}>{mode === 'hybrid' ? '综合推荐' : '最新发布'}</ThemedText></Pressable>)}</View>
        {enabled === false ? <ThemedText style={styles.hint}>综合排序暂未启用，目前仍按最新发布。</ThemedText> : null}
        {preferences.mode === 'hybrid' && enabled ? <>
          <ThemedText style={styles.hint}>{preferences.tagIds.length >= 5 ? '已选 5/5，先取消一个再换。' : '可选最多 5 个话题，不选也能浏览。'}</ThemedText>
          <View style={styles.choices}>{tags?.map(tag => <Pressable key={tag.id} accessibilityRole="checkbox" accessibilityLabel={`偏好话题 ${tag.label}`} accessibilityState={{ checked: preferences.tagIds.includes(tag.id) }} onPress={() => toggle(tag.id)} style={[styles.choice, preferences.tagIds.includes(tag.id) && styles.selected]}><ThemedText style={styles.label}>{tag.label}</ThemedText></Pressable>)}</View>
          {tags?.length === 0 ? <ThemedText style={styles.hint}>暂无可选话题，仍会推荐近期内容。</ThemedText> : null}
          {preferences.tagIds.length ? <Pressable accessibilityRole="button" onPress={() => save({ ...preferences, tagIds: [] })} style={styles.clear}><ThemedText style={styles.label}>清空话题偏好</ThemedText></Pressable> : null}
        </> : null}
      </> : null}
      {!loading && !preferences ? <Pressable accessibilityRole="button" accessibilityLabel="恢复默认推荐偏好" onPress={() => save(defaultRecommendationPreferences())} style={styles.clear}><ThemedText style={styles.label}>恢复默认</ThemedText></Pressable> : null}
    </View> : null}
  </View>;
}
const sheets = byScheme(night => StyleSheet.create({
  panel: { borderRadius: 20, backgroundColor: night?.surface ?? '#FFFFFF', overflow: 'hidden' },
  icon: { width: 34, height: 34, borderRadius: 13, backgroundColor: night?.tint ?? Brand.blueSoft, alignItems: 'center', justifyContent: 'center' },
  row: { minHeight: 58, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 15, lineHeight: 23, fontWeight: '600', color: night?.ink ?? '#243650' },
  hint: { fontSize: 13, lineHeight: 21, color: night?.muted ?? '#697D83' }, chevron: { fontSize: 22, color: night?.muted ?? '#9AABC0' },
  body: { padding: 18, paddingTop: 0, gap: 12 }, choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 44, justifyContent: 'center', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: night?.border ?? '#E6ECEE', backgroundColor: night?.inset ?? '#FAFCFC' },
  selected: { borderColor: night?.link ?? Brand.blueStrong, backgroundColor: night?.tint ?? Brand.blueSoft }, label: { fontSize: 14, lineHeight: 22, color: night?.link ?? Brand.blueStrong }, clear: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
}));
