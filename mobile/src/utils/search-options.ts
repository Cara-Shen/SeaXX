import type { PostPreview } from '../data/fixtures';

export const searchPeriods = [{ value: 0, label: '不限时间' }, { value: 1, label: '近24小时' }, { value: 7, label: '近7天' }, { value: 30, label: '近30天' }, { value: 180, label: '近180天' }] as const;
export const searchMedia = [{ value: 'all', label: '全部形式' }, { value: 'image', label: '有图片' }, { value: 'text', label: '纯文字' }] as const;
export type PostSearchOptions = { sort: 'relevance' | 'latest'; days: typeof searchPeriods[number]['value']; media: typeof searchMedia[number]['value'] };
export const defaultPostSearch: PostSearchOptions = { sort: 'relevance', days: 0, media: 'all' };

export function validatePostSearch(options: PostSearchOptions) {
  if (!options || !['relevance', 'latest'].includes(options.sort) || !searchPeriods.some(item => item.value === options.days) || !searchMedia.some(item => item.value === options.media)) throw Error('搜索筛选无效，请重新选择。');
  return options;
}

// Offline fixture mode applies the same bounded UI options to its complete dataset.
export function fixturePostSearch<T extends { post?: PostPreview }>(results: T[], options: PostSearchOptions, now = Date.now()) {
  validatePostSearch(options);
  const filtered = results.filter(({ post }) => post && (!post.publishedAt || Date.parse(post.publishedAt) <= now) && (!options.days || Boolean(post.publishedAt && Date.parse(post.publishedAt) >= now - options.days * 86_400_000))
    && (options.media === 'all' || options.media === 'image' && post.coverKind === 'image' || options.media === 'text' && (!post.coverKind || post.coverKind === 'generated') && !post.coverUrl));
  return options.sort === 'latest' ? [...filtered].sort((a, b) => (Date.parse(b.post?.publishedAt ?? '') || 0) - (Date.parse(a.post?.publishedAt ?? '') || 0)) : filtered;
}
