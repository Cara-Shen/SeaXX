import type { PostComment } from '../data/community-repository';
import { prepareComment } from './post-interactions.ts';
import { reportUuid, type PostReportIntent, type PostReportReceipt } from './post-report.ts';
import { displayNameOrDefault } from './display-name.ts';

export const commentDiscussionUnavailable = '评论点赞、收藏、折叠和回复尚待启用，原有评论仍可使用。';
export type CommentEngagement = { liked: boolean; hidden: boolean; saved: boolean; count: number };
export type SavedComment = { id: string; postId: string; postTitle: string; body: string; author: string; authorId: string | null; savedAt: string };
export type SavedCommentCursor = { savedAt: string; id: string };
export function commentShareContent(comment: PostComment, postId: string, postTitle: string) {
  reportUuid(postId);
  return { postId, commentId: comment.id, title: `评论 · ${postTitle}`, message: `${comment.author}：${comment.body}\n\n来自帖子「${postTitle}」\n在 SeaXX App 打开原帖：seaxx://post/${postId}` };
}
export function parseSavedComments(value: unknown, owner: string) {
  if (!Array.isArray(value) || value.length > 51) throw new Error('评论收藏未能确认。');
  const ids = new Set<string>();
  const rows: SavedComment[] = value.map(row => {
    if (!row || row.profile_id !== owner || typeof row.id !== 'string' || typeof row.post_id !== 'string'
      || (row.author_id !== null && typeof row.author_id !== 'string') || typeof row.body !== 'string' || typeof row.post_title !== 'string'
      || typeof row.saved_at !== 'string' || !Number.isFinite(Date.parse(row.saved_at)) || ids.has(row.id)) throw new Error('评论收藏未能确认。');
    reportUuid(row.id); reportUuid(row.post_id); if (row.author_id !== null) reportUuid(row.author_id); ids.add(row.id);
    return { id: row.id, postId: row.post_id, postTitle: row.post_title, body: row.body, authorId: row.author_id,
      author: displayNameOrDefault(typeof row.display_name === 'string' ? row.display_name : null), savedAt: row.saved_at };
  });
  const items = rows.slice(0, 50), last = items.at(-1);
  return { items, next: rows.length > 50 && last ? { savedAt: last.savedAt, id: last.id } : null };
}
export type ReplyIntent = Readonly<{ id: string; targetId: string; body: string }>;
export class CommentReplyRejected extends Error {
  constructor(message = '回复对象或账户已不可用。本次未发送，文字已保留，可取消或更换回复对象。') { super(message); }
}
export function createReplyIntent(makeId: () => string) {
  let pending: ReplyIntent | null = null;
  return {
    get pending() { return pending; },
    capture(body: string, targetId: string) {
      const clean = prepareComment(body); reportUuid(targetId);
      if (pending && (pending.body !== clean || pending.targetId !== targetId)) throw new Error('请先核对本次回复结果。');
      return pending ?? (pending = Object.freeze({ id: reportUuid(makeId()), targetId, body: clean }));
    },
    clear() { pending = null; },
  };
}
export function confirmReply(value: unknown, owner: string, postId: string, intent: ReplyIntent): PostComment {
  const row = value as Record<string, unknown> | null;
  if (!row || row.id !== intent.id || row.author_id !== owner || row.post_id !== postId || row.reply_to_id !== intent.targetId
    || row.body !== intent.body || row.status !== 'published' || typeof row.parent_id !== 'string'
    || typeof row.created_at !== 'string' || !Number.isFinite(Date.parse(row.created_at))) throw new Error('回复结果尚未确认，文字已保留。请核对结果或重试同一次回复。');
  reportUuid(row.parent_id);
  return { id: intent.id, authorId: owner, body: intent.body, parentId: row.parent_id, replyToId: intent.targetId,
    author: displayNameOrDefault(typeof row.display_name === 'string' ? row.display_name : null), createdAt: new Date(row.created_at).toLocaleDateString('zh-CN') };
}
export function parseCommentEngagement(value: unknown) {
  if (!Array.isArray(value)) throw new Error('评论互动状态未能确认。');
  const result = new Map<string, CommentEngagement>();
  for (const row of value) {
    if (!row || typeof row.id !== 'string' || typeof row.liked !== 'boolean' || typeof row.hidden !== 'boolean' || typeof row.saved !== 'boolean'
      || !Number.isSafeInteger(row.count) || row.count < 0 || result.has(row.id)) throw new Error('评论互动状态未能确认。');
    reportUuid(row.id); result.set(row.id, { count: row.count, liked: row.liked, hidden: row.hidden, saved: row.saved });
  }
  return result;
}
export function confirmCommentReport(value: unknown, owner: string, commentId: string, postId: string, intent: PostReportIntent): PostReportReceipt {
  const row = value as Record<string, unknown> | null;
  if (!row || row.id !== intent.id || row.reporter_id !== owner || row.comment_id !== commentId || row.post_id !== postId
    || row.details !== intent.reason || !['submitted', 'reviewing', 'resolved', 'dismissed'].includes(String(row.status))
    || typeof row.created_at !== 'string' || !Number.isFinite(Date.parse(row.created_at))) throw new Error('举报结果尚未确认，请核对本次提交。');
  return { id: intent.id, status: row.status as PostReportReceipt['status'], createdAt: row.created_at };
}
export function commentThreads(comments: PostComment[]) {
  const byId = new Map(comments.map(comment => [comment.id, comment]));
  const groups = new Map<string, { root: PostComment; replies: PostComment[] }>();
  for (const comment of comments) {
    let root = comment; const visited = new Set([comment.id]);
    while (root.parentId && byId.has(root.parentId) && !visited.has(root.parentId)) { visited.add(root.parentId); root = byId.get(root.parentId)!; }
    const group = groups.get(root.id) ?? { root, replies: [] };
    if (root.id !== comment.id && !group.replies.some(reply => reply.id === comment.id)) group.replies.push(comment);
    groups.set(root.id, group);
  }
  return [...groups.values()];
}
