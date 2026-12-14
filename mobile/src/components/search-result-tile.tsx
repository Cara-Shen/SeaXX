import { Brand, byScheme, Night } from '@/constants/brand';
import { router } from 'expo-router';
import { useColorScheme, Pressable, StyleSheet, View } from 'react-native';

import type { SearchResult } from '@/data/content-repository';
import { PostCover } from './product-ui';
import { UserAvatar } from './user-avatar';
import { ThemedText } from './themed-text';

export function SearchResultTile({ result }: { result: SearchResult }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  const href = result.kind === 'post' || (result.kind === 'event' && result.eventPostId)
    ? { pathname: '/post/[id]' as const, params: { id: result.eventPostId ?? result.id } }
    : result.kind === 'profile' ? { pathname: '/person/[id]' as const, params: { id: result.id } }
    : { pathname: '/resource/[id]' as const, params: { id: result.id } };
  return <Pressable onPress={() => router.push(href)} accessibilityRole="link" accessibilityLabel={`打开${result.kind === 'profile' ? '用户' : result.kind === 'event' ? '活动' : '帖子'}：${result.title}`} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}>
    {result.kind === 'post' ? <PostCover title={result.title} imageUrl={result.post?.coverUrl} kind={result.post?.coverKind} coverStyle={result.post?.coverStyle} coverText={result.post?.coverText} seed={result.id} thumbnail style={styles.cover} /> : result.kind === 'profile' ? <UserAvatar profileId={result.id} size={45} /> : <View style={styles.eventIcon}><ThemedText style={{ color: night?.link ?? Brand.blueStrong, fontSize: 14 }}>活动</ThemedText></View>}
    <View style={styles.copy}><ThemedText numberOfLines={2} style={styles.title}>{result.title}</ThemedText>{result.summary ? <ThemedText numberOfLines={2} style={styles.summary}>{result.summary.replace(/\\n/g, ' ')}</ThemedText> : null}<ThemedText numberOfLines={1} style={styles.meta}>{result.post?.author ?? result.meta}</ThemedText></View>
  </Pressable>;
}
const sheets = byScheme(night => StyleSheet.create({
  row: { minHeight: 84, flexDirection: 'row', gap: 13, padding: 13, alignItems: 'center', borderRadius: 14, backgroundColor: night?.surface ?? '#FFFFFF', borderWidth: 1, borderColor: night?.border ?? '#E8EFF0' },
  cover: { width: 90, height: 90, aspectRatio: 1, borderWidth: 0, borderRadius: 10 },
  eventIcon: { width: 45, height: 45, backgroundColor: night?.tint ?? Brand.blueSoft, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0, gap: 5 },
  title: { fontSize: 15, lineHeight: 22, fontWeight: '600', color: night?.ink ?? '#20252D' },
  summary: { fontSize: 12, lineHeight: 19, color: night?.muted ?? '#788391' },
  meta: { fontSize: 11, lineHeight: 17, color: night?.muted ?? '#788391' },
}));
