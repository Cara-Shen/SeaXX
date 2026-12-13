import { supabase } from './supabase';
import { metricCount, parsePopularTopics, type PopularTopic } from '@/utils/discovery-metrics';
import { normalizeTag } from '@/utils/topic-tags';
import type { TagCandidate } from '@/utils/tag-recommendations';

const missing = (code?: string) => ['PGRST202', '42883'].includes(code ?? '');
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export type TopicMetrics = { posts: number; recentPosts: number; recentAuthors: number };
export const discoveryRepository = {
  async popularTopics(): Promise<PopularTopic[] | null> {
    if (!supabase) return null;
    const { data, error } = await supabase.rpc('discovery_popular_topics');
    if (missing(error?.code)) return null;
    if (error) throw Error('热门话题暂时无法加载。');
    return parsePopularTopics(data);
  },
  async topicMetrics(label: string): Promise<TopicMetrics | null> {
    if (!supabase) return null;
    const { data, error } = await supabase.rpc('discovery_topic_metrics', { p_label: normalizeTag(label) });
    if (missing(error?.code)) return null;
    if (error || !data || typeof data !== 'object') throw Error('话题统计暂时无法加载。');
    const posts = metricCount(data.post_count), recentPosts = metricCount(data.recent_posts), recentAuthors = metricCount(data.recent_authors);
    if (recentAuthors > recentPosts || recentPosts > posts) throw Error('话题统计暂时无法加载。');
    return { posts, recentPosts, recentAuthors };
  },
  async searchTags(query: string): Promise<TagCandidate[]> {
    if (!supabase) return [];
    const normalized = query.normalize('NFKC').trim();
    if (!normalized || Array.from(normalized).length > 30 || !/^[\p{L}\p{N}_ -]+$/u.test(normalized)) return [];
    const prefix = normalized.replace(/[\\%_]/g, '\\$&');
    const { data, error } = await supabase.from('tags').select('id,label,slug').eq('is_active', true).ilike('label', `${prefix}%`).order('label').limit(12);
    if (error) throw Error('标签搜索失败，可继续手动输入。');
    return data ?? [];
  },
  async viewCount(postId: string): Promise<number | null> {
    if (!supabase || !uuid.test(postId)) return null;
    const { data, error } = await supabase.rpc('discovery_post_views', { p_post_id: postId });
    if (missing(error?.code)) return null;
    if (error) throw Error('浏览量暂时无法加载。');
    return data === null ? null : metricCount(data);
  },
  async beginView(postId: string): Promise<string | null> {
    if (!supabase || !uuid.test(postId)) return null;
    const { data, error } = await supabase.rpc('discovery_begin_view', { p_post_id: postId });
    if (missing(error?.code)) return null;
    if (error) throw Error('浏览统计暂时不可用。');
    if (data === null) return null;
    if (typeof data !== 'string' || !uuid.test(data)) throw Error('浏览统计回执无效。');
    return data;
  },
  async confirmView(postId: string, ticket: string): Promise<void> {
    if (!supabase || !uuid.test(postId) || !uuid.test(ticket)) throw Error('浏览统计回执无效。');
    const { data, error } = await supabase.rpc('discovery_confirm_view', { p_post_id: postId, p_ticket: ticket });
    if (error || typeof data !== 'boolean') throw Error('浏览统计结果待核对。');
  },
};
