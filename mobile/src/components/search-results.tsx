import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Brand } from '@/constants/brand';
import type { SearchResult } from '@/data/content-repository';
import { SOCIAL_UNAVAILABLE } from '@/data/social-repository';
import { useHomeLikes } from '@/hooks/use-home-likes';
import { HomeFeedCard } from './home-feed-card';
import { HomeMasonry } from './home-masonry';
import { SearchResultTile } from './search-result-tile';
import { ThemedText } from './themed-text';

export function SearchResults({ results, scope, accountId, onScope }: { results: SearchResult[]; scope: string; accountId?: string; onScope: (scope: string) => void }) {
  const posts = useMemo(() => results.flatMap(result => result.kind === 'post' && result.post ? [result.post] : []), [results]);
  const likes = useHomeLikes(posts, accountId);
  const people = results.filter(result => result.kind === 'profile');
  const events = results.filter(result => result.kind === 'event');
  const all = scope === '全部';
  return <View style={styles.root}>
    {posts.length ? <View style={styles.section}>
      {all ? <ThemedText style={styles.heading}>帖子</ThemedText> : null}
      {likes.error ? <View style={styles.likeNotice}><ThemedText style={styles.likeNoticeText}>{likes.error === SOCIAL_UNAVAILABLE ? '点赞状态暂不可用' : likes.error}</ThemedText><Pressable accessibilityRole="button" accessibilityLabel="重试搜索点赞状态" onPress={likes.retry} style={styles.more}><ThemedText style={styles.moreLabel}>重试</ThemedText></Pressable></View> : null}
      <HomeMasonry posts={posts} renderPost={post => <HomeFeedCard compact post={post} like={likes.states.get(post.id)} likePending={likes.pendingId === post.id} likeDisabled={Boolean(accountId) && (!likes.ready || Boolean(likes.pendingId) || !likes.states.has(post.id))} onLike={() => { void likes.toggle(post.id); }} />} />
    </View> : null}
    {[{ rows: people, name: '用户' }, { rows: events, name: '活动' }].map(({ rows, name }) => {
      return rows.length ? <View key={name} style={styles.section}>
        {all ? <View style={styles.sectionHeader}><ThemedText style={styles.heading}>{name}</ThemedText><Pressable accessibilityRole="button" accessibilityLabel={`查看全部${name}搜索结果`} onPress={() => onScope(name)} style={styles.more}><ThemedText style={styles.moreLabel}>查看全部 ›</ThemedText></Pressable></View> : null}
        {(all ? rows.slice(0, 3) : rows).map(result => <SearchResultTile key={`${result.kind}:${result.id}`} result={result} />)}
      </View> : null;
    })}
  </View>;
}
const styles = StyleSheet.create({
  root: { gap: 22 }, section: { gap: 8 }, heading: { fontSize: 16, lineHeight: 24, fontWeight: '600', color: Brand.ink, paddingHorizontal: 4 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  more: { minHeight: 44, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' }, moreLabel: { fontSize: 13, lineHeight: 20, color: Brand.blueStrong },
  likeNotice: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8 }, likeNoticeText: { flex: 1, fontSize: 12, lineHeight: 19, color: '#697D83' },
});
