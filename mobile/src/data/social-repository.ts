import { supabase } from './supabase';
import { parseProfileSocialCounts, type ProfileSocialCounts } from '@/utils/profile-social';
import { parsePostSaveCounts, parseReceivedSaveCount } from '@/utils/post-save-counts';

export class FollowUnavailableError extends Error {}
export const SOCIAL_UNAVAILABLE = '关注、点赞和私人隐藏暂未启用，请稍后再试。';
const missing = (code?: string) => code === 'PGRST202' || code === 'PGRST205' || code === '42P01';

export type SocialState = { available: boolean; liked: boolean; following: boolean; hidden: boolean; likeCount?: number };
export type FeedLikeState = { liked: boolean; count: number };

export const socialRepository = {
  async saveCounts(postIds: string[]): Promise<Map<string, number> | null> {
    if (!postIds.length) return new Map();
    if (!supabase) return null;
    const ids = [...new Set(postIds)].slice(0, 100);
    const { data, error } = await supabase.rpc('post_save_counts', { p_post_ids: ids });
    if (missing(error?.code) || error?.code === '42883') return null;
    if (error) throw Error('收藏数量加载失败，请重试。');
    return parsePostSaveCounts(data, ids);
  },
  async receivedSaves(profileId: string): Promise<{ available: boolean; count: number | null }> {
    if (!supabase) return { available: false, count: null };
    const { data, error } = await supabase.rpc('profile_received_saves', { p_profile_id: profileId });
    if (missing(error?.code) || error?.code === '42883') return { available: false, count: null };
    if (error) throw Error('被收藏统计加载失败，请重试。');
    return { available: true, count: parseReceivedSaveCount(data) };
  },
  async readFollowing(profileId: string, accountId?: string): Promise<{ available: boolean; following: boolean }> {
    if (!supabase) return { available: false, following: false };
    // Guests do not read private follow records; their action opens Sign-in.
    if (!accountId || accountId === profileId) return { available: true, following: false };
    const { data, error } = await supabase.from('profile_follows').select('following_id')
      .eq('follower_id', accountId).eq('following_id', profileId).maybeSingle();
    if (missing(error?.code)) return { available: false, following: false };
    if (error || (data && data.following_id !== profileId)) throw new Error('关注状态加载失败，请重试。');
    return { available: true, following: Boolean(data) };
  },
  async profileCounts(profileId: string): Promise<{ available: boolean; counts: ProfileSocialCounts | null }> {
    if (!supabase) return { available: false, counts: null };
    const { data, error } = await supabase.rpc('profile_social_counts', { p_profile_id: profileId });
    if (missing(error?.code) || error?.code === '42883') return { available: false, counts: null };
    if (error) throw new Error('社交统计加载失败，请重试。');
    return { available: true, counts: parseProfileSocialCounts(data) };
  },
  async feedLikes(postIds: string[], accountId?: string): Promise<Map<string, FeedLikeState> | null> {
    if (!postIds.length) return new Map();
    if (!supabase) return null;
    const [counts, result] = await Promise.all([this.counts(postIds), accountId ? supabase.from('post_likes').select('post_id').eq('profile_id', accountId).in('post_id', postIds)
      : { data: [], error: null }]);
    if (!counts) return null;
    if (result.error) throw new Error('点赞状态加载失败，请重试。');
    const liked = new Set((result.data ?? []).map((row: { post_id: string }) => row.post_id));
    // Missing aggregates must never be presented as a fabricated zero.
    return new Map(postIds.filter((id) => counts.has(id)).map((id) => [id, { liked: liked.has(id), count: counts.get(id)! }]));
  },

  async counts(postIds: string[]): Promise<Map<string, number> | null> {
    if (!supabase || !postIds.length) return null;
    const { data, error } = await supabase.rpc('post_like_counts', { p_post_ids: postIds });
    if (missing(error?.code)) return null;
    if (error) throw new Error('点赞数量加载失败，请重试。');
    return new Map((data as { post_id: string; like_count: number }[] ?? []).map((row) => [row.post_id, Number(row.like_count)]));
  },

  async read(postId: string, authorId?: string, accountId?: string): Promise<SocialState> {
    const unavailable = { available: false, liked: false, following: false, hidden: false };
    if (!supabase) return unavailable;
    if (!accountId) {
      const counts = await this.counts([postId]);
      return counts ? { ...unavailable, available: true, likeCount: counts.get(postId) } : unavailable;
    }
    const [counts, like, follow, hide] = await Promise.all([
      this.counts([postId]),
      supabase.from('post_likes').select('post_id').eq('profile_id', accountId).eq('post_id', postId).maybeSingle(),
      authorId ? supabase.from('profile_follows').select('following_id').eq('follower_id', accountId).eq('following_id', authorId).maybeSingle() : Promise.resolve({ data: null, error: null }),
      supabase.from('post_hides').select('post_id').eq('profile_id', accountId).eq('post_id', postId).maybeSingle(),
    ]);
    if (!counts) return unavailable;
    const error = like.error ?? follow.error ?? hide.error;
    if (error) throw new Error('互动状态加载失败，请重试。');
    return { available: true, liked: Boolean(like.data), following: Boolean(follow.data), hidden: Boolean(hide.data), likeCount: counts.get(postId) };
  },

  async set(kind: 'follow' | 'like' | 'hide', targetId: string, desired: boolean) {
    if (!supabase) throw new Error(SOCIAL_UNAVAILABLE);
    const method = kind === 'follow' ? 'set_profile_follow' : kind === 'like' ? 'set_post_like' : 'set_post_hidden';
    const params = kind === 'follow' ? { p_following_id: targetId, p_following: desired }
      : kind === 'like' ? { p_post_id: targetId, p_liked: desired } : { p_post_id: targetId, p_hidden: desired };
    const { data, error } = await supabase.rpc(method, params);
    if (missing(error?.code)) throw new Error(SOCIAL_UNAVAILABLE);
    if (kind === 'follow' && error?.code === '42501') throw new FollowUnavailableError('暂时无法互动');
    if (error || data !== desired) throw new Error('结果尚未确认，请重新加载后再操作。');
    return desired;
  },
};
