import { filteredContentMessage, isFiltered } from '@/utils/moderation';
import { supabase } from './supabase';
import { runMessagingRequest } from '@/utils/messaging-request';
import { prepareReport } from '@/utils/direct-messaging';
import { prepareComment } from '@/utils/post-interactions';
import { reportUuid, type PostReportIntent } from '@/utils/post-report';
import { CommentReplyRejected, commentDiscussionUnavailable, confirmCommentReport, confirmReply, parseCommentEngagement, parseSavedComments, type SavedCommentCursor, type ReplyIntent } from '@/utils/comment-discussion';
const missing = (code?: string) => ['PGRST202', '42883', 'PGRST205', '42P01'].includes(code ?? '');
async function call(name: string, params = {}) {
  if (!supabase) throw new Error(commentDiscussionUnavailable);
  let result;
  try { result = await runMessagingRequest(supabase.rpc(name, params)); }
  catch { throw new Error('评论请求结果尚未确认，请先核对后重试。'); }
  if (missing(result.error?.code)) throw new Error(commentDiscussionUnavailable);
  if (isFiltered(result.error)) throw new CommentReplyRejected(filteredContentMessage);
    if (name === 'submit_comment_reply' && result.error?.code === '42501') throw new CommentReplyRejected();
  if (result.error) throw new Error('结果尚未确认，请先核对后再操作。');
  return result.data;
}
export const commentDiscussionRepository = {
  async deleteOwn(commentId: string) {
    reportUuid(commentId);
    if (await call('delete_own_comment', { p_comment_id: commentId }) !== true) throw new Error('删除结果待核对。');
  },
  async read(postId: string) {
    if (!supabase) return null;
    const result = await runMessagingRequest(supabase.rpc('read_comment_engagement', { p_post_id: postId }));
    if (missing(result.error?.code)) return null;
    if (result.error) throw new Error('评论互动加载失败，请重试。');
    return parseCommentEngagement(result.data);
  },
  async saved(owner: string, cursor?: SavedCommentCursor) {
    reportUuid(owner);
    if (cursor) { reportUuid(cursor.id); if (!Number.isFinite(Date.parse(cursor.savedAt))) throw new Error('收藏分页无效。'); }
    if (!supabase) return null;
    const result = await runMessagingRequest(supabase.rpc('read_saved_comments', { p_before_at: cursor?.savedAt ?? null, p_before_id: cursor?.id ?? null }));
    if (missing(result.error?.code)) return null;
    if (result.error) throw new Error('评论收藏加载失败，请重试。');
    return parseSavedComments(result.data, owner);
  },
  async set(commentId: string, kind: 'like' | 'hide' | 'save', desired: boolean) {
    reportUuid(commentId);
    if (await call('set_comment_interaction', { p_comment_id: commentId, p_kind: kind, p_desired: desired }) !== desired) throw new Error('评论互动结果未能确认。');
  },
  async reply(owner: string, postId: string, intent: ReplyIntent) {
    reportUuid(owner); reportUuid(postId); reportUuid(intent.id); reportUuid(intent.targetId);
    if (prepareComment(intent.body) !== intent.body) throw new Error('请核对本次回复。');
    return confirmReply(await call('submit_comment_reply', { p_post_id: postId, p_comment_id: intent.id, p_reply_to_id: intent.targetId, p_body: intent.body }), owner, postId, intent);
  },
  async readReply(owner: string, postId: string, intent: ReplyIntent) {
    const row = await call('read_comment_reply', { p_comment_id: intent.id });
    return row === null ? null : confirmReply(row, owner, postId, intent);
  },
};
export const commentReportRepository = {
  async enabled() {
    if (!supabase) return false;
    const result = await runMessagingRequest(supabase.rpc('comment_reports_enabled'));
    if (missing(result.error?.code)) return false;
    if (result.error || result.data !== true) throw new Error('无法检查举报服务，请重试。');
    return true;
  },
  async submit(owner: string, postId: string, commentId: string, intent: PostReportIntent) {
    reportUuid(owner); reportUuid(postId); reportUuid(commentId); reportUuid(intent.id);
    if (prepareReport(intent.reason) !== intent.reason) throw new Error('请核对举报原因。');
    return confirmCommentReport(await call('submit_comment_report', { p_comment_id: commentId, p_report_id: intent.id, p_reason: intent.reason }), owner, commentId, postId, intent);
  },
  async read(owner: string, postId: string, commentId: string, intent: PostReportIntent) {
    const row = await call('read_comment_report', { p_report_id: intent.id });
    return row === null ? null : confirmCommentReport(row, owner, commentId, postId, intent);
  },
};
