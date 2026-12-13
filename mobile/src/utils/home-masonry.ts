import type { PostPreview } from '../data/fixtures';

export type MasonryPost = Pick<PostPreview, 'id' | 'title' | 'coverUrl' | 'coverKind' | 'coverWidth' | 'coverHeight'>;

// Preserve ordinary landscape/portrait compositions, but don't let a receipt
// or panoramic banner dominate discovery. Detail still shows the full image.
export function imagePreviewRatio(width?: number | null, height?: number | null) {
  if (!width || !height || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return 1;
  return Math.max(2 / 3, Math.min(16 / 9, width / height));
}
export function homeCoverRatio(post: MasonryPost) {
  return post.coverUrl && post.coverKind !== 'generated' ? imagePreviewRatio(post.coverWidth, post.coverHeight) : 1;
}

export function homeColumns<T extends MasonryPost>(posts: readonly T[], columnWidth: number): [T[], T[]] {
  const columns: [T[], T[]] = [[], []], heights = [0, 0];
  const width = Number.isFinite(columnWidth) && columnWidth > 0 ? columnWidth : 160;
  for (const post of posts) {
    const column = heights[0] <= heights[1] ? 0 : 1;
    columns[column].push(post);
    const units = Array.from(post.title).reduce((sum, char) => sum + (char.codePointAt(0)! > 255 ? 1 : 0.55), 0);
    const lines = Math.max(1, Math.min(2, Math.ceil(units / Math.max(1, (width - 16) / 14))));
    // Fixed footer + bounded title: no like/avatar result or image loading
    // reorders the feed. Existing metadata determines the initial placement.
    heights[column] += width / homeCoverRatio(post) + lines * 20 + 8 + 44 + 10;
  }
  return columns;
}
