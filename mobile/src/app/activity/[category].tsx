import { Brand, byScheme } from '@/constants/brand';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { useColorScheme, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/auth/auth-context';
import { EmptyState, ErrorState, LoadingState, MobileTopBar } from '@/components/product-ui';
import { ACTIVITY_ENTRIES } from '@/components/activity-shortcuts';
import { SocialIcon } from '@/components/social-icon';
import { ThemedText } from '@/components/themed-text';
import { activityCategory, activityRepository, type ActivityCategory, type ActivityItem } from '@/data/activity-repository';

export default function ActivityScreen() {
  const { session, isLoading } = useAuth();
  const params = useLocalSearchParams<{ category: string }>();
  const category = activityCategory(params.category);
  return <ActivityList key={`${session?.user.id ?? 'guest'}:${category}`} category={category} ownerId={session?.user.id ?? null} authLoading={isLoading} />;
}
function ActivityList({ category, ownerId, authLoading }: { category: ActivityCategory | null; ownerId: string | null; authLoading: boolean }) {
  'use no memo';
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const entry = ACTIVITY_ENTRIES.find(item => item.id === category);
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pageError, setPageError] = useState(false);
  const [revision, setRevision] = useState(0);
  const scope = useRef(0), locked = useRef(false);
  useFocusEffect(useCallback(() => {
    void revision;
    const current = ++scope.current;
    locked.current = true; setBusy(false); setPageError(false);
    if (!ownerId || !category || authLoading) return () => { scope.current++; };
    setPhase('loading'); setItems([]); setMore(false);
    activityRepository.list(category).then(result => {
      if (current !== scope.current) return;
      setItems(result ?? []); setMore(result?.length === 30); setPhase(result === null ? 'missing' : 'ready');
    }).catch(() => { if (current === scope.current) setPhase('error'); })
      .finally(() => { if (current === scope.current) locked.current = false; });
    return () => { scope.current++; };
  }, [ownerId, category, authLoading, revision]));
  const loadMore = async () => {
    if (locked.current || !category || !more || !items.length) return;
    locked.current = true; setBusy(true); setPageError(false);
    const current = scope.current, last = items[items.length - 1];
    try {
      const result = await activityRepository.list(category, { at: last.occurred_at, key: last.item_key });
      if (current !== scope.current) return;
      if (!result) throw Error('Unavailable');
      setItems(previous => [...previous, ...result.filter(row => !previous.some(old => old.item_key === row.item_key))]); setMore(result.length === 30);
    } catch { if (current === scope.current) setPageError(true); }
    finally { if (current === scope.current) { locked.current = false; setBusy(false); } }
  };
  return <SafeAreaView edges={['top', 'bottom']} style={styles.root}>
    <MobileTopBar title={entry?.label ?? '互动消息'} onBack={() => { if (router.canGoBack()) router.back(); else router.replace('/messages'); }} />
    <ScrollView contentContainerStyle={styles.content}>
      {authLoading ? <LoadingState /> : !ownerId ? <EmptyState title="登录后查看互动" description="这里只展示与你有关的互动。" /> : !category ? <EmptyState title="找不到这个分类" description="请返回消息页面重新选择。" /> : phase === 'loading' ? <LoadingState /> : phase === 'error' ? <ErrorState message="互动记录加载失败，请重试。" onRetry={() => setRevision(value => value + 1)} /> : phase === 'missing' ? <EmptyState title="互动提醒待启用" description="启用后可查看真实记录，不影响现有聊天。" /> : <>
        <View style={styles.info}><ThemedText style={styles.infoText}>{category === 'discussion' ? '与你有关的评论、回复和帖子@，点击查看当前可见原帖。' : '点赞、收藏和关注保持匿名；只展示当前仍有效的互动，不是历史或未读总数。'}</ThemedText></View>
        {!items.length ? <EmptyState title="暂时没有互动" description="有新的交流时，回来这里看看。" /> : items.map(item => <Pressable key={item.item_key} accessibilityRole={item.post_id ? 'button' : undefined} accessibilityLabel={item.post_id ? '查看互动所在帖子' : undefined} disabled={!item.post_id} onPress={() => { if (item.post_id) router.push({ pathname: '/post/[id]', params: { id: item.post_id, ...(item.comment_id ? { comment: item.comment_id } : {}) } }); }} style={({ pressed }) => [styles.item, { opacity: pressed ? 0.7 : 1 }]}>
          <View style={[styles.icon, { backgroundColor: entry?.background }]}><SocialIcon name={item.kind === 'post_save' ? 'starFilled' : entry?.icon ?? 'comment'} color={entry?.color} size={22} /></View>
          <View style={styles.copy}><ThemedText style={styles.label}>{activityLabel(item)}</ThemedText>
            {item.body ? <ThemedText numberOfLines={3} style={styles.body}>{item.body}</ThemedText> : null}
            {item.title ? <View style={styles.reference}><ThemedText numberOfLines={2} style={styles.referenceText}>{item.title}</ThemedText></View> : null}
            <ThemedText style={styles.date}>{new Date(item.occurred_at).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}{item.post_id ? ' · 查看原帖 ›' : ' · 最近一次关注'}</ThemedText>
          </View>
        </Pressable>)}
        {more ? <Pressable accessibilityRole="button" disabled={busy} style={styles.more} onPress={() => { void loadMore(); }}><ThemedText style={styles.moreText}>{busy ? '正在加载…' : pageError ? '加载失败，点击重试' : '查看更早记录'}</ThemedText></Pressable> : null}
      </>}
    </ScrollView>
  </SafeAreaView>;
}
function activityLabel(item: ActivityItem) {
  if (item.kind === 'follow') return `${item.quantity} 位用户关注了你`;
  if (item.kind === 'post_like') return `你的帖子收到 ${item.quantity} 个赞`;
  if (item.kind === 'post_save') return `你的帖子被收藏 ${item.quantity} 次`;
  if (item.kind === 'comment_like') return `你的评论收到 ${item.quantity} 个赞`;
  if (item.kind === 'mention') return `${item.actor_name || '用户'}在帖子中提到了你`;
  return `${item.actor_name || '用户'}${item.kind === 'reply' ? '回复了你' : '评论了你的帖子'}`;
}
const sheets = byScheme(night => StyleSheet.create({
  root: { flex: 1, backgroundColor: night?.inset ?? Brand.blueTint }, content: { padding: 16, gap: 12 }, info: { padding: 14, borderRadius: 16, backgroundColor: night?.tint ?? Brand.blueSoft }, infoText: { fontSize: 12, lineHeight: 20, color: night?.muted ?? '#617C9F' }, item: { flexDirection: 'row', gap: 12, padding: 16, borderRadius: 20, backgroundColor: night?.surface ?? '#FFFFFF' }, icon: { width: 40, height: 40, borderRadius: 14, justifyContent: 'center', alignItems: 'center' }, copy: { flex: 1, minWidth: 0, gap: 8 }, label: { fontSize: 14, lineHeight: 23, color: night?.ink ?? '#263B57', fontWeight: '600' }, body: { fontSize: 14, lineHeight: 23, color: night?.ink ?? '#49596D' }, reference: { backgroundColor: night?.inset ?? '#F3F6FA', padding: 10, borderRadius: 10 }, referenceText: { fontSize: 13, lineHeight: 21, color: night?.muted ?? '#687B94' }, date: { fontSize: 11, lineHeight: 18, color: night?.muted ?? '#8594A7' }, more: { minHeight: 48, justifyContent: 'center', alignItems: 'center' }, moreText: { fontSize: 13, lineHeight: 21, color: night?.link ?? Brand.blueStrong },
}));
