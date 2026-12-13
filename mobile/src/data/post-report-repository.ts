import { supabase } from './supabase';
import { runMessagingRequest } from '@/utils/messaging-request';
import { prepareReport } from '@/utils/direct-messaging';
import { confirmPostReport, postReportsUnavailable, postReportUnconfirmed, reportUuid, type PostReportIntent } from '@/utils/post-report';

const missing = (code?: string) => ['PGRST202', 'PGRST205', '42883', '42P01'].includes(code ?? '');
async function call(name: string, params = {}) {
  if (!supabase) throw new Error(postReportsUnavailable);
  let result;
  try { result = await runMessagingRequest(supabase.rpc(name, params)); }
  catch { throw new Error(postReportUnconfirmed); }
  if (missing(result.error?.code)) throw new Error(postReportsUnavailable);
  if (result.error) throw new Error(postReportUnconfirmed);
  return result.data;
}
function scope(ownerId: string, postId: string, intent: PostReportIntent) {
  reportUuid(ownerId); reportUuid(postId); reportUuid(intent.id);
  if (prepareReport(intent.reason) !== intent.reason) throw new Error('请重新核对举报原因。');
}

export const postReportRepository = {
  async enabled() {
    if (!supabase) return false;
    let result;
    try { result = await runMessagingRequest(supabase.rpc('post_reports_enabled')); }
    catch { throw new Error('无法检查举报服务，请重试。'); }
    if (missing(result.error?.code)) return false;
    if (result.error || result.data !== true) throw new Error('无法检查举报服务，请重试。');
    return true;
  },
  async submit(ownerId: string, postId: string, intent: PostReportIntent) {
    scope(ownerId, postId, intent);
    const row = await call('submit_post_report', { p_post_id: postId, p_report_id: intent.id, p_reason: intent.reason });
    return confirmPostReport(row, ownerId, postId, intent);
  },
  async read(ownerId: string, postId: string, intent: PostReportIntent) {
    scope(ownerId, postId, intent);
    const row = await call('read_post_report', { p_report_id: intent.id });
    return row === null ? null : confirmPostReport(row, ownerId, postId, intent);
  },
};
