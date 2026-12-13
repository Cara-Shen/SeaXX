import { supabase } from './supabase';
import { displayNameOrDefault } from '@/utils/display-name';

export type MentionPerson = { id: string; name: string; role: string; region: string; mutual: boolean };
const missing = (code?: string) => ['PGRST202', '42883'].includes(code ?? '');
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let confirmed = false;
export const mentionRepository = {
  async enabled() {
    if (!supabase) return false;
    if (confirmed) return true;
    const { data, error } = await supabase.rpc('post_mentions_version');
    if (missing(error?.code)) return false;
    if (error || data !== 'post-mentions-v1') throw Error('@用户服务暂时无法确认，请重试。');
    confirmed = true;
    return true;
  },
  async candidates(query: string): Promise<MentionPerson[]> {
    if (!supabase || Array.from(query).length > 40) throw Error('无法查找用户。');
    const { data, error } = await supabase.rpc('post_mention_candidates', { p_query: query });
    if (error || !Array.isArray(data) || data.length > 8) throw Error('查找用户失败，正文仍保留。');
    const ids = new Set<string>();
    return data.map(row => {
      if (!row || !uuid.test(row.id) || ids.has(row.id) || typeof row.mutual !== 'boolean' || ['display_name', 'role_title', 'region'].some(key => row[key] !== null && typeof row[key] !== 'string')) throw Error('用户候选暂时无法确认。');
      ids.add(row.id);
      return { id: row.id, name: displayNameOrDefault(row.display_name), role: row.role_title ?? '', region: row.region ?? '', mutual: row.mutual };
    });
  },
};
