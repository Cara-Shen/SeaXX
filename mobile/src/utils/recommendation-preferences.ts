export type RecommendationPreferences = { mode: 'hybrid' | 'latest'; tagIds: string[] };
export type PreferenceStorage = Pick<Storage, 'getItem' | 'setItem'>;
export const defaultRecommendationPreferences = (): RecommendationPreferences => ({ mode: 'hybrid', tagIds: [] });
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export function validateRecommendationPreferences(value: unknown): RecommendationPreferences {
  if (!value || typeof value !== 'object') throw Error('推荐偏好格式无效。');
  const p = value as RecommendationPreferences;
  if (!['hybrid', 'latest'].includes(p.mode) || !Array.isArray(p.tagIds) || p.tagIds.length > 5 || p.tagIds.some(id => typeof id !== 'string' || !uuid.test(id))) throw Error('最多选择 5 个有效话题。');
  return { mode: p.mode, tagIds: [...new Set(p.tagIds.map(id => id.toLowerCase()))] };
}
function key(accountId?: string) {
  if (accountId && !uuid.test(accountId)) throw Error('账号无效。');
  return `seaxx:recommendation:v1:${accountId?.toLowerCase() ?? 'guest'}`;
}
export function readRecommendationPreferences(storage: PreferenceStorage | undefined, accountId?: string): RecommendationPreferences {
  if (!storage) throw Error('无法读取本机推荐偏好。');
  const raw = storage.getItem(key(accountId));
  if (raw === null) return defaultRecommendationPreferences();
  if (raw.length > 1000) throw Error('推荐偏好格式无效。');
  return validateRecommendationPreferences(JSON.parse(raw));
}
export function saveRecommendationPreferences(storage: PreferenceStorage | undefined, value: RecommendationPreferences, accountId?: string) {
  if (!storage) throw Error('无法保存本机推荐偏好。');
  const next = validateRecommendationPreferences(value);
  storage.setItem(key(accountId), JSON.stringify(next));
  if (storage.getItem(key(accountId)) !== JSON.stringify(next)) throw Error('推荐偏好未能保存，请重试。');
  return next;
}
// Preserve the server's recommendation order after the visibility-checked read.
export function orderRecommendedPosts<T extends { id: string }>(posts: T[], ids: string[]): T[] {
  const byId = new Map(posts.map(post => [post.id, post]));
  return [...new Set(ids)].flatMap(id => { const post = byId.get(id); return post ? [post] : []; });
}
