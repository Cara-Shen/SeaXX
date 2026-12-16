import { supabase } from './supabase';
import { runMessagingRequest } from '@/utils/messaging-request';

export type Membership = { status: string; admin: boolean; accepted: boolean };
type BlockRow = { profile_id: string; display_name: string | null; account_number?: string | null; avatar_path?: string | null };
export type ReportReceipt = { subject?: string; reason?: string; kind: string; report_id: string; status: string; created_at: string };
export const reportKinds: Record<string, string> = {
  post: '帖子', profile: '用户', comment: '评论', direct: '私信', group_message: '群消息', group: '活动群', conversation: '私聊会话',
};

export async function moderationRpc<T>(name: string, params = {}): Promise<T> {
  if (!supabase) throw Error('服务暂时不可用。');
  const { data, error } = await runMessagingRequest(supabase.rpc(name, params));
  if (error) {
    if (error.code === '42501') throw Error('当前账号无法进行此操作。');
    if (error.code === '22023') throw Error('请核对输入与当前处理状态。');
    throw Error('无法确认服务器结果，请重试。');
  }
  return data as T;
}

export const moderationRepository = {
  membership: () => moderationRpc<Membership | null>('moderation_membership'),
  async blocks(): Promise<BlockRow[]> {
    if (!supabase) throw Error('服务暂时不可用。');
    const { data, error } = await runMessagingRequest(supabase.rpc('read_my_block_details'));
    if (error?.code === 'PGRST202') return moderationRpc<BlockRow[]>('read_my_blocks');
    if (error) throw Error('黑名单读取失败。');
    return data as BlockRow[];
  },
  async receipts(): Promise<ReportReceipt[]> {
    if (!supabase) throw Error('服务暂时不可用。');
    const { data, error } = await runMessagingRequest(supabase.rpc('read_my_report_details'));
    if (error?.code === 'PGRST202') return moderationRpc<ReportReceipt[]>('read_my_report_receipts');
    if (error) throw Error('举报记录读取失败。');
    return data as ReportReceipt[];
  },
  reportProfile: (id: string, token: string, reason: string) =>
    moderationRpc('submit_profile_report', { p_profile_id: id, p_report_id: token, p_reason: reason }),
};
