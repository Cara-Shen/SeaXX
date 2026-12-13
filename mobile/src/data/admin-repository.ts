import { moderationRepository, moderationRpc } from './moderation-repository';
import { supabase } from './supabase';

export type CaseRow = { kind: string; target: string; author: string | null; reports: number; first_at: string; summary?: string };
export type Action = 'dismiss' | 'remove' | 'remove_and_suspend' | 'restore';
export type CaseDetail = {
  author: string | null; prior_actions?: number; can_suspend: boolean; can_restore: boolean;
  content?: string; images?: string[]; context?: { target: boolean; body: string }[]; reasons: { reason: string; status: string }[];
};
export const adminRepository = {
  queue: () => moderationRpc<CaseRow[]>('admin_report_queue'),
  suspended: () => moderationRpc<{ profile_id: string; display_name: string }[]>('admin_suspended_accounts'),
  detail: (kind: string, id: string) => moderationRpc<CaseDetail | null>('admin_report_detail', { kind, target_id: id }),
  resolve: (kind: string, id: string, action: Action, note: string) =>
    moderationRpc('admin_resolve', { kind, target_id: id, action, note }),
  restore: (id: string, note: string) => moderationRpc('admin_set_account_status', { profile_id: id, status: 'active', note }),
  async settingsStatus() {
    const member = await moderationRepository.membership();
    return { suspended: member?.status === 'inactive', pending: member?.admin ? (await adminRepository.queue()).length : null };
  },
  async photo(bucket: 'post-media' | 'direct-message-images', path: string) {
    if (!supabase) throw Error('图片服务不可用。');
    const response = await supabase.storage.from(bucket).createSignedUrl(path, 120);
    if (response.error) throw response.error;
    return response.data.signedUrl;
  },
};
