import { useState } from 'react';
import { ScrollView, Text, View, StyleSheet } from 'react-native';

import { PostCover } from '@/components/product-ui';
import { PostImagePreview } from '@/components/post-image-preview';
import type { PostPreview } from '@/data/fixtures';

export function hasGeneratedPostCover(post: Pick<PostPreview, 'coverKind' | 'coverUrl'>) {
  return post.coverKind === 'generated' || (!post.coverKind && !post.coverUrl);
}

export function PostDetailMedia({ post, onOpen, onRetry }: { post: PostPreview; onOpen?: () => void; onRetry?: () => void }) {
  if (post.coverKind !== 'video' && post.mediaImages && post.mediaImages.length > 1) return <PostGallery key={`${post.id}:${post.mediaImages.map(image => image.path).join(',')}`} post={post} onOpen={onOpen} onRetry={onRetry} />;
  if (hasGeneratedPostCover(post)) {
    return <PostCover title={post.title} seed={post.id} coverStyle={post.coverStyle} coverText={post.coverText} kind="generated" style={styles.cover} />;
  }
  // A missing uploaded image/video must not be replaced by an invented cover.
  if (!post.coverUrl) return <PostCover title={post.title} kind={post.coverKind} style={styles.cover} onRetry={onRetry} />;
  return post.coverKind === 'video'
    ? <PostCover imageUrl={post.coverUrl} title={post.title} kind="video" style={styles.cover} />
    : <PostImagePreview key={post.coverUrl} uri={post.coverUrl} title={post.title} initialRatio={post.mediaImages?.[0]?.width && post.mediaImages[0].height ? post.mediaImages[0].width / post.mediaImages[0].height : 1} style={styles.cover} onOpen={onOpen} />;
}

function PostGallery({ post, onOpen, onRetry }: { post: PostPreview; onOpen?: () => void; onRetry?: () => void }) {
  const [width, setWidth] = useState(0), [index, setIndex] = useState(0);
  const images = post.mediaImages!, current = images[Math.min(index, images.length - 1)];
  const ratio = current.width && current.height ? Math.max(0.5, Math.min(2, current.width / current.height)) : 1;
  const height = width ? width / ratio : 300;
  return <View onLayout={event => { const next = event.nativeEvent.layout.width; if (next !== width) { setWidth(next); setIndex(0); } }}>
    {width > 0 ? <ScrollView key={width} horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={{ height }} onMomentumScrollEnd={event => setIndex(Math.max(0, Math.min(images.length - 1, Math.round(event.nativeEvent.contentOffset.x / width))))}>
      {images.map((image, i) => <View key={image.path} style={{ width, height }}>
        {Math.abs(index - i) > 1 ? null : image.url ? <PostImagePreview uri={image.url} title={`${post.title} · ${i + 1}/${images.length}`} style={{ width, height }} onOpen={onOpen} /> : <PostCover title={post.title} kind="image" style={{ width, height }} onRetry={onRetry} />}
      </View>)}
    </ScrollView> : <View style={{ height }} />}
    <View pointerEvents="none" style={styles.page}><Text style={styles.pageLabel}>{index + 1}/{images.length}</Text></View>
  </View>;
}

const styles = StyleSheet.create({
  page: { position: 'absolute', top: 12, right: 12, backgroundColor: '#14233BA6', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  pageLabel: { fontSize: 12, lineHeight: 18, color: '#FFFFFF', fontVariant: ['tabular-nums'] },
  cover: { width: '100%', aspectRatio: 1, borderRadius: 0, borderWidth: 0 },
});
