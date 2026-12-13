import { isPostIntentLabel } from './topic-tags.ts';
import { bodyTagRanges } from './body-tags.ts';

type PostLabels = { topic: string; tags?: string[] };

export type TextSegment = { text: string; tag?: string };
const key = (value: string) => value.normalize('NFKC').toLowerCase();

export function postLabels(post: PostLabels) {
  return [...(post.tags ?? [])].map((value) => value.trim().replace(/^[#＃]+/, ''))
    .filter((value, index, all) => value && value !== '未分类' && all.findIndex((item) => key(item) === key(value)) === index)
    .sort((a, b) => Number(isPostIntentLabel(b)) - Number(isPostIntentLabel(a)));
}

// Display-only parsing: no changes to stored body or canonical taxonomy.
export function hashtagSegments(text: string, knownLabels: string[] = []): TextSegment[] {
  const segments: TextSegment[] = [];
  let cursor = 0;
  for (const range of bodyTagRanges(text, knownLabels).filter(range => Array.from(range.label).length <= 30)) {
    const start = range.start;
    if (start > cursor) segments.push({ text: text.slice(cursor, start) });
    const end = range.end;
    segments.push({ text: text.slice(start, end), tag: range.label });
    cursor = end;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor) });
  return segments;
}

export function missingPostLabels(post: PostLabels, body: string) {
  const labels = postLabels(post);
  const present = new Set(hashtagSegments(body, labels).flatMap((segment) => segment.tag ? [key(segment.tag)] : []));
  return labels.filter((label) => !present.has(key(label)));
}

export function normalizedRegion(value: string) {
  return value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}

export function sameRegion(a: string | undefined, b: string | undefined) {
  return Boolean(a?.trim() && b?.trim() && normalizedRegion(a) === normalizedRegion(b));
}

export function postTimeLabel(publishedAt?: string, updatedAt?: string, fallback = '') {
  if (!publishedAt) return fallback;
  const published = new Date(publishedAt);
  const updated = updatedAt ? new Date(updatedAt) : null;
  const edited = updated && Number.isFinite(updated.getTime()) && updated.getTime() - published.getTime() > 60_000;
  const date = edited ? updated : published;
  if (!date || !Number.isFinite(date.getTime())) return fallback;
  return `${edited ? '编辑于' : '发布于'} ${date.toLocaleDateString('zh-CN')}`;
}
