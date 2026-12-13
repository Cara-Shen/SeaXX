import { prepareReport } from './direct-messaging.ts';

export type PostReportIntent = Readonly<{ id: string; reason: string }>;
export type PostReportReceipt = {
  id: string; status: 'submitted' | 'reviewing' | 'resolved' | 'dismissed'; createdAt: string;
};
export const postReportStatusLabels: Record<PostReportReceipt['status'], string> = {
  submitted: '已收集', reviewing: '记录状态：处理中', resolved: '记录状态：已处理', dismissed: '记录状态：已结束',
};
export const postReportsUnavailable = '帖子举报尚待启用，暂时不能提交。';
export const postReportUnconfirmed = '举报结果尚未确认，原因仍保留。请核对结果或重试本次提交。';

export function reportUuid(value: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) throw new Error('举报请求无效，请重新打开帖子。');
  return value;
}

export function createPostReportIntent(makeId: () => string) {
  let pending: PostReportIntent | null = null;
  return {
    get pending() { return pending; },
    capture(value: string): PostReportIntent {
      const reason = prepareReport(value);
      if (pending && pending.reason !== reason) throw new Error('请先核对本次举报结果，不能修改已提交的原因。');
      return pending ?? (pending = Object.freeze({ id: reportUuid(makeId()), reason }));
    },
  };
}

export function confirmPostReport(value: unknown, ownerId: string, postId: string, intent: PostReportIntent): PostReportReceipt {
  const row = value as Record<string, unknown> | null;
  if (!row || row.id !== intent.id || row.reporter_id !== ownerId || row.post_id !== postId
    || row.reason_code !== 'community_post' || row.details !== intent.reason
    || !['submitted', 'reviewing', 'resolved', 'dismissed'].includes(String(row.status))
    || typeof row.created_at !== 'string' || !Number.isFinite(Date.parse(row.created_at))) {
    throw new Error(postReportUnconfirmed);
  }
  return { id: intent.id, status: row.status as PostReportReceipt['status'], createdAt: row.created_at };
}
