import { supabase } from './supabase';
import { readOwnedPostState, ownedPostTarget, matchesOwnedPostTarget, type OwnedPostAction, type OwnedPostSection, type OwnedPostState } from '@/utils/owned-posts';
import { requestOnce } from '@/utils/request-once';
export type OwnedPostCursor = { at: string; id: string };
export type OwnedPostItem = OwnedPostState & { title: string; body: string; createdAt: string };
const missing = (code?: string) => ['PGRST202', '42883'].includes(code ?? '');
let ready = false;
function rpc(name: string, params?: Record<string, unknown>) {
  if (!supabase) throw Error('请先登录。');
  const db = supabase;
  return requestOnce(signal => db.rpc(name, params).retry(false).abortSignal(signal));
}
export const ownedPostsRepository = {
  async enabled() {
    if (!supabase) return false;
    if (ready) return true;
    const { data, error } = await rpc('owned_posts_version');
    if (missing(error?.code)) return false;
    if (error || data !== 'owned-posts-v1') throw Error('帖子管理暂时无法确认，请重试。');
    ready = true; return true;
  },
  async state(postId: string): Promise<OwnedPostState | null> {
    if (!supabase) throw Error('请先登录。');
    const { data, error } = await rpc('owned_post_state', { p_post_id: postId });
    if (error) throw Error('帖子状态加载失败，请重试。');
    if (data === null) return null;
    const result = readOwnedPostState(data);
    if (result.postId !== postId) throw Error('帖子状态无法确认。');
    return result;
  },
  async page(section: OwnedPostSection, cursor?: OwnedPostCursor): Promise<OwnedPostItem[]> {
    if (!supabase || !['active', 'archived', 'trashed'].includes(section)) throw Error('无法读取帖子。');
    const { data, error } = await rpc('owned_posts_page', { p_section: section, p_before_at: cursor?.at ?? null, p_before_id: cursor?.id ?? null });
    if (error || !Array.isArray(data) || data.length > 30) throw Error('帖子列表加载失败，请重试。');
    const ids = new Set<string>();
    return data.map(row => {
      const state = readOwnedPostState(row);
      if (state.section !== section || typeof row.title !== 'string' || typeof row.body !== 'string' || typeof row.createdAt !== 'string' || !Number.isFinite(Date.parse(row.createdAt)) || ids.has(state.postId)) throw Error('帖子列表暂时无法确认。');
      ids.add(state.postId); return { ...state, title: row.title, body: row.body, createdAt: row.createdAt };
    });
  },
  async change(before: OwnedPostState, action: OwnedPostAction) {
    ownedPostTarget(before, action);
    if (!supabase) throw Error('请先登录。');
    try {
      const { data, error } = await rpc('change_owned_post', { p_post_id: before.postId, p_action: action, p_revision: before.revision });
      if (error) throw error;
      const result = readOwnedPostState(data);
      if (!matchesOwnedPostTarget(result, before, action)) throw Error('Unexpected receipt');
      return result;
    } catch {
      try {
        const result = await ownedPostsRepository.state(before.postId);
        if (result && matchesOwnedPostTarget(result, before, action)) return result;
      } catch { /* Keep the exact intent for a read-only check. */ }
      throw Error('操作结果待核对，请先重新读取帖子状态，不要重复操作。');
    }
  },
};
