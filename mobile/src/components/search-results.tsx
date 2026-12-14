import { useMemo } from 'react';
import { useColorScheme, Pressable, StyleSheet, View } from 'react-native';
import { Brand, byScheme } from '@/constants/brand';
import type { SearchResult } from '@/data/content-repository';
import { SOCIAL_UNAVAILABLE } from '@/data/social-repository';
import { useHomeLikes } from '@/hooks/use-home-likes';
import { HomeFeedCard } from './home-feed-card';
import { HomeMasonry } from './home-masonry';
import { SearchResultTile } from './search-result-tile';
import { ThemedText } from './themed-text';

export function SearchResults({ results, accountId }: { results: SearchResult[]; accountId?: string }) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const posts = useMemo(() => results.flatMap(result => result.kind === 'post' && result.post ? [result.post] : []), [results]);
  const likes = useHomeLikes(posts, accountId);
  return <View style={styles.root}>
    {posts.length ? <View style={styles.section}>
      {likes.error ? <View style={styles.likeNotice}><ThemedText style={styles.likeNoticeText}>{likes.error === SOCIAL_UNAVAILABLE ? '点赞状态暂不可用' : likes.error}</ThemedText><Pressable accessibilityRole="button" accessibilityLabel="重试搜索点赞状态" onPress={likes.retry} style={styles.more}><ThemedText style={styles.moreLabel}>重试</ThemedText></Pressable></View> : null}
      <HomeMasonry posts={posts} renderPost={post => <HomeFeedCard compact post={post} like={likes.states.get(post.id)} likePending={likes.pendingId === post.id} likeDisabled={Boolean(accountId) && (!likes.ready || Boolean(likes.pendingId) || !likes.states.has(post.id))} onLike={() => { void likes.toggle(post.id); }} />} />
    </View> : null}
    {results.filter(item => item.kind !== 'post').map(result => <SearchResultTile key={result.id} result={result} />)}
  </View>;
}
const sheets = byScheme(night => StyleSheet.create({
  root: { gap: 10 }, section: { gap: 8 },
  more: { minHeight: 44, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' }, moreLabel: { fontSize: 13, lineHeight: 20, color: night?.link ?? Brand.blueStrong },
  likeNotice: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8 }, likeNoticeText: { flex: 1, fontSize: 12, lineHeight: 19, color: night?.muted ?? '#697D83' },
}));
