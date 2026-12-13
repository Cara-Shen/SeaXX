import { supabase } from './supabase';
import { authStorage } from './supabase-storage';
import { readRecommendationPreferences } from '@/utils/recommendation-preferences';

export const recommendationRepository = {
  async version(): Promise<string | null> {
    if (!supabase) return null;
    const { data, error } = await supabase.rpc('recommendation_rules_version');
    if (error?.code === 'PGRST202') return null;
    if (error || data !== 'hybrid-v1') throw Error('推荐规则暂不可用，请重试。');
    return data;
  },
  async postIds(accountId?: string): Promise<string[] | null> {
    if (!supabase) return null;
    let preferences;
    try { preferences = readRecommendationPreferences(authStorage, accountId); }
    catch { return null; } // Unknown local preference must never enable personalization.
    if (preferences.mode === 'latest') return null;
    const { data, error } = await supabase.rpc('recommended_feed_v1', { p_interest_ids: preferences.tagIds, p_limit: 30 });
    if (error?.code === 'PGRST202') return null;
    if (error) throw Error('推荐内容加载失败，请重试。');
    if (!Array.isArray(data) || data.length > 30 || data.some(row => !row || typeof row.post_id !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(row.post_id))) throw Error('推荐结果无效，请重试。');
    const ids: string[] = data.map(row => row.post_id);
    if (new Set(ids).size !== ids.length) throw Error('推荐结果重复，请重试。');
    return ids;
  },
};
