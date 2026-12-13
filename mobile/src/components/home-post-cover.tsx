import { useState } from 'react';
import type { PostPreview } from '@/data/fixtures';
import { homeCoverRatio, imagePreviewRatio } from '@/utils/home-masonry';
import { PostCover } from './product-ui';

export function HomePostCover({ post }: { post: PostPreview }) {
  const [loaded, setLoaded] = useState<{ uri: string; ratio: number } | null>(null);
  const hasDimensions = Boolean(post.coverWidth && post.coverHeight);
  const ratio = !hasDimensions && loaded && loaded.uri === post.coverUrl ? loaded.ratio : homeCoverRatio(post);
  return <PostCover imageUrl={post.coverUrl} title={post.title} seed={post.id} coverStyle={post.coverStyle} coverText={post.coverText} kind={post.coverKind}
    mediaCount={post.mediaCount} durationLabel={post.durationLabel}
    onImageLoad={(width, height) => { if (post.coverUrl && !hasDimensions) setLoaded({ uri: post.coverUrl, ratio: imagePreviewRatio(width, height) }); }}
    style={{ aspectRatio: ratio, borderWidth: 0, borderRadius: 8 }} />;
}
