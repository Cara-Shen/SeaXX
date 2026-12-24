import { Brand, byScheme, Night } from '@/constants/brand';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useColorScheme, Pressable, StyleSheet, View } from 'react-native';
import { commentDiscussionRepository } from '@/data/comment-discussion-repository';
import type { SavedComment, SavedCommentCursor } from '@/utils/comment-discussion';
import { startFocusedRequest } from '@/utils/focused-request';
import { createInteractionGate } from '@/utils/post-interactions';
import { ErrorState, LoadingState } from './product-ui';
import { SocialIcon } from './social-icon';
import { ThemedText } from './themed-text';
import { UserAvatar } from './user-avatar';

// Mounted only in the owner's Saved → Comments collection, keyed by account.
// Missing service never becomes a successful empty collection.
export function SavedComments({ ownerId, enabled = true }: { ownerId: string; enabled?: boolean }) {
  'use no memo'; // Keep explicit read-only retry invalidation through the focus hook.
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  const [items, setItems] = useState<SavedComment[]>([]);
  const [next, setNext] = useState<SavedCommentCursor | null>(null);
  const [service, setService] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0), [actions] = useState(createInteractionGate);
  useEffect(() => { actions.activate(); return () => actions.deactivate(); }, [actions]);
  useFocusEffect(useCallback(() => {
    void revision;
    if (!enabled) return;
    return startFocusedRequest(async () => { await actions.waitForIdle(); return commentDiscussionRepository.saved(ownerId); }, {
      onStart: () => { setService('loading'); setError(null); },
      onData: result => { setItems(result?.items ?? []); setNext(result?.next ?? null); setService(result ? 'ready' : 'missing'); },
      onError: () => { setService('error'); setError('评论收藏加载失败，请重试。'); }, onSettled: () => {},
    });
  }, [ownerId, enabled, revision, actions]));
  const run = (id?: string) => {
    if (!enabled || service !== 'ready' || actions.busy || (!id && !next)) return;
    void actions.run(async () => {
      if (id) await commentDiscussionRepository.set(id, 'save', false);
      const result = await commentDiscussionRepository.saved(ownerId, id ? undefined : next ?? undefined);
      if (!result) throw new Error('评论收藏尚待启用。');
      return result;
    }, {
      onStart: () => { setBusy(true); setError(null); },
      onSuccess: result => { setItems(previous => id ? result.items : [...previous, ...result.items.filter(item => !previous.some(old => old.id === item.id))]); setNext(result.next); },
      onError: () => { setService('error'); setError('结果未能确认，请重新加载评论收藏；不会自动重试。'); },
      onSettled: () => setBusy(false),
    });
  };
  return <View style={styles.list}>
    {service === 'loading' ? <LoadingState label="正在加载评论收藏…" variant="list" /> : null}
    {service === 'missing' ? <ThemedText style={styles.meta}>评论收藏尚待启用，暂时无法查看。</ThemedText> : null}
    {error ? <ErrorState message={error} onRetry={() => { if (!actions.busy) setRevision(value => value + 1); }} /> : null}
    {service === 'ready' ? <>
      {!items.length ? <View style={styles.empty}><SocialIcon name="star" size={28} color={night?.border ?? Brand.blueBorder} /><ThemedText style={styles.body}>还没有收藏评论</ThemedText><ThemedText style={styles.meta}>长按评论，选择收藏。</ThemedText></View> : null}
      {items.map(item => <View key={item.id} style={styles.item}>
        <View style={styles.author}>{item.authorId ? <UserAvatar profileId={item.authorId} size={26} /> : null}<ThemedText numberOfLines={1} style={styles.meta}>{item.author}</ThemedText></View>
        <Pressable accessibilityRole="link" accessibilityLabel={`查看收藏评论所在帖子：${item.postTitle}`} onPress={() => router.push({ pathname: '/post/[id]', params: { id: item.postId, comment: item.id } })} style={styles.open}>
          <ThemedText numberOfLines={3} style={styles.body}>{item.body}</ThemedText><ThemedText numberOfLines={2} style={styles.source}>原帖 · {item.postTitle} ›</ThemedText>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`取消收藏${item.author}的评论`} disabled={!enabled || busy} onPress={() => run(item.id)} style={styles.unsave}><SocialIcon name="starFilled" size={17} color={night?.link ?? Brand.blueStrong} /><ThemedText style={styles.meta}>取消收藏</ThemedText></Pressable>
      </View>)}
      {next ? <Pressable accessibilityRole="button" accessibilityLabel="加载更多评论收藏" disabled={!enabled || busy} onPress={() => run()} style={styles.more}><ThemedText style={styles.source}>{busy ? '正在加载…' : '加载更多'}</ThemedText></Pressable> : null}
    </> : null}
    {busy ? <ThemedText accessibilityLiveRegion="polite" style={styles.meta}>正在核对收藏…</ThemedText> : null}
  </View>;
}
const sheets = byScheme(night => StyleSheet.create({
  list: { paddingHorizontal: 8, paddingVertical: 16, gap: 12 }, item: { paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: night?.border ?? '#EFF0F3', gap: 6 },
  author: { flexDirection: 'row', alignItems: 'center', gap: 8 }, meta: { fontSize: 12, lineHeight: 20, color: night?.muted ?? '#657080', flexShrink: 1 }, body: { fontSize: 14, lineHeight: 23, color: night?.ink ?? '#303640' },
  source: { fontSize: 12, lineHeight: 20, color: night?.link ?? Brand.blueStrong }, open: { minHeight: 44, justifyContent: 'center', gap: 8 }, unsave: { minHeight: 44, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', gap: 6, paddingHorizontal: 6 },
  more: { minHeight: 44, justifyContent: 'center', alignItems: 'center' }, empty: { minHeight: 230, justifyContent: 'center', alignItems: 'center', gap: 12 },
}));
