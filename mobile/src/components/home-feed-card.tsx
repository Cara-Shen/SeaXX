import { Brand, byScheme, Night } from '@/constants/brand';
import { router } from 'expo-router';
import { useColorScheme, Pressable, StyleSheet, View } from 'react-native';

import type { PostPreview } from '@/data/fixtures';
import type { FeedLikeState } from '@/data/social-repository';
import { missingPostLabels, postLabels } from '@/utils/post-presentation';
import { PostCover } from './product-ui';
import { UserAvatar } from './user-avatar';
import { PostHashtags, PostText } from './post-text';
import { SocialIcon } from './social-icon';
import { ThemedText } from './themed-text';
import { HomePostCover } from './home-post-cover';
import { socialCountLabel } from '@/utils/profile-social';

export function HomeFeedCard({ post, like, likeDisabled, likePending, onLike, compact = false }: { post: PostPreview; like?: FeedLikeState; likeDisabled: boolean; likePending: boolean; onLike: () => void; compact?: boolean }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  const generated = !post.coverUrl || post.coverKind === 'generated';
  const tags = compact ? [] : generated ? missingPostLabels(post, post.excerpt) : postLabels(post);
  const open = () => router.push({ pathname: '/post/[id]', params: { id: post.id } });

  const count = like?.count ?? post.likeCount;
  return <View style={[styles.card, compact && styles.compactCard]}>
    <Pressable accessibilityRole="link" accessibilityLabel={`打开帖子：${post.title}`} onPress={open} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
      {compact ? <HomePostCover post={post} /> : <PostCover readingPreview imageUrl={post.coverUrl} title={post.title} seed={post.id} coverStyle={post.coverStyle} coverText={post.coverText} kind={post.coverKind} mediaCount={post.mediaCount} durationLabel={post.durationLabel} style={styles.cover} />}
      <View style={[styles.copy, compact && styles.compactCopy]}>
        {compact || !generated ? <ThemedText numberOfLines={2} style={[styles.title, compact && styles.compactTitle]}>{post.title}</ThemedText> : null}
        {!compact && generated ? <PostText text={post.excerpt} labels={postLabels(post)} numberOfLines={2} style={styles.summary} /> : null}
      </View>
    </Pressable>
    {!compact && tags.length ? <View style={styles.metadata}><PostHashtags labels={tags} numberOfLines={1} /></View> : null}
    <View style={[styles.footer, compact && styles.compactFooter]}>
      <Pressable accessibilityRole="link" accessibilityLabel={`查看${post.author}的主页`} disabled={!post.authorId} onPress={() => post.authorId && router.push({ pathname: '/person/[id]', params: { id: post.authorId } })} style={styles.author}>
        <UserAvatar profileId={post.authorId} size={compact ? 20 : 27} />
        <ThemedText numberOfLines={1} style={[styles.name, compact && styles.compactName]}>{post.author}</ThemedText>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`${like?.liked ? '取消点赞' : '点赞'}：${post.title}`} accessibilityHint={count !== undefined ? `共 ${count} 个赞` : '点赞数量尚未确认'} accessibilityState={{ selected: Boolean(like?.liked), disabled: likeDisabled, busy: likePending }} disabled={likeDisabled} onPress={onLike} style={({ pressed }) => [styles.likes, compact && styles.compactLikes, { opacity: pressed || likePending ? 0.55 : 1 }]}>
        <SocialIcon name={like?.liked ? 'heartFilled' : 'heart'} size={compact ? 17 : 20} color={like?.liked ? night?.link ?? Brand.blueStrong : night?.muted ?? '#657080'} />
        <ThemedText numberOfLines={1} style={[styles.count, compact && styles.compactCount, like?.liked && styles.selectedCount]}>{count !== undefined ? compact ? socialCountLabel(count) : count : '赞'}</ThemedText>
      </Pressable>
    </View>
  </View>;
}

const sheets = byScheme(night => StyleSheet.create({
  card: { backgroundColor: night?.surface ?? '#FFFFFF', borderRadius: 16, overflow: 'hidden', padding: 12, gap: 3 },
  cover: { borderRadius: 11, borderWidth: 0 },
  copy: { paddingTop: 10, paddingHorizontal: 2, gap: 5 },
  title: { fontSize: 18, lineHeight: 27, fontWeight: '700', color: night?.ink ?? '#20252D' },
  summary: { fontSize: 15, lineHeight: 23, color: night?.ink ?? '#434B58' },
  metadata: { paddingHorizontal: 2 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 3 },
  author: { flex: 1, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, fontSize: 13, lineHeight: 20, color: night?.muted ?? '#657080' },
  likes: { minHeight: 44, minWidth: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6 },
  count: { fontSize: 13, lineHeight: 20, color: night?.muted ?? '#657080' },
  selectedCount: { color: night?.link ?? Brand.blueStrong },
  compactCard: { padding: 0, gap: 0, borderRadius: 8 },
  compactCopy: { paddingTop: 8, paddingHorizontal: 8, gap: 0 },
  compactTitle: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  compactFooter: { paddingHorizontal: 7, gap: 2, marginTop: 0 },
  compactName: { fontSize: 11, lineHeight: 16 },
  compactLikes: { minWidth: 44, maxWidth: 64, gap: 3, flexShrink: 0 },
  compactCount: { fontSize: 11, lineHeight: 16, flexShrink: 1 },
}));
