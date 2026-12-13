import { supabase } from './supabase';

export const ACTIVITY_CATEGORIES = ['appreciation', 'followers', 'discussion'] as const;
export type ActivityCategory = typeof ACTIVITY_CATEGORIES[number];
export type ActivityItem = { item_key: string; category: ActivityCategory; kind: 'post_like' | 'post_save' | 'comment_like' | 'follow' | 'comment' | 'reply' | 'mention'; post_id: string | null; comment_id: string | null; title: string | null; body: string | null; actor_name: string | null; quantity: number; occurred_at: string };
export type ActivityCursor = { at: string; key: string };
const missing = (code?: string) => ['PGRST202', '42883'].includes(code ?? '');
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function activityCategory(value: unknown): ActivityCategory | null {
  return ACTIVITY_CATEGORIES.includes(value as ActivityCategory) ? value as ActivityCategory : null;
}
export function parseActivityItems(data: unknown, category: ActivityCategory): ActivityItem[] {
  if (!Array.isArray(data) || data.length > 30) throw Error('互动记录暂时无法确认。');
  return data.map(row => {
    const kinds = category === 'appreciation' ? ['post_like', 'post_save', 'comment_like'] : category === 'followers' ? ['follow'] : ['comment', 'reply', 'mention'];
    if (!row || row.category !== category || !kinds.includes(row.kind) || typeof row.item_key !== 'string' || row.item_key.length > 100 || !row.item_key ||
      typeof row.occurred_at !== 'string' || !Number.isFinite(Date.parse(row.occurred_at)) || !Number.isSafeInteger(Number(row.quantity)) || Number(row.quantity) < 1 ||
      (row.kind !== 'follow' && (!uuid.test(row.post_id) || (row.comment_id !== null && !uuid.test(row.comment_id)))) ||
      ['title', 'body', 'actor_name'].some(key => row[key] !== null && typeof row[key] !== 'string')) throw Error('互动记录暂时无法确认。');
    // Non-comment identities and private save/follow details never leave this boundary.
    return { item_key: row.item_key, category, kind: row.kind, post_id: row.kind === 'follow' ? null : row.post_id, comment_id: row.kind === 'follow' ? null : row.comment_id,
      title: row.title, body: row.body, actor_name: category === 'discussion' ? row.actor_name : null, quantity: Number(row.quantity), occurred_at: row.occurred_at };
  });
}
export const activityRepository = {
  async summary(): Promise<Partial<Record<ActivityCategory, string>> | null> {
    if (!supabase) return null;
    let { data, error } = await supabase.rpc('activity_inbox_summary_v2');
    if (missing(error?.code)) ({ data, error } = await supabase.rpc('activity_inbox_summary'));
    if (missing(error?.code)) return null;
    if (error || !data || typeof data !== 'object' || Array.isArray(data)) throw Error('互动提醒加载失败。');
    const result: Partial<Record<ActivityCategory, string>> = {};
    for (const category of ACTIVITY_CATEGORIES) {
      const date = data[category]?.latest_at;
      if (date !== undefined) {
        if (typeof date !== 'string' || !Number.isFinite(Date.parse(date))) throw Error('互动提醒暂时无法确认。');
        result[category] = date;
      }
    }
    return result;
  },
  async list(category: ActivityCategory, cursor?: ActivityCursor): Promise<ActivityItem[] | null> {
    if (!supabase) return null;
    const params = { p_category: category, p_before_at: cursor?.at ?? null, p_before_key: cursor?.key ?? null };
    let { data, error } = await supabase.rpc(category === 'discussion' ? 'activity_inbox_v2' : 'activity_inbox', params);
    if (category === 'discussion' && missing(error?.code)) ({ data, error } = await supabase.rpc('activity_inbox', params));
    if (missing(error?.code)) return null;
    if (error) throw Error('互动记录加载失败，请重试。');
    return parseActivityItems(data, category);
  },
};
