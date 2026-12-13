import { filteredContentMessage, isFiltered } from '@/utils/moderation';
import { supabase } from './supabase';
import type { ProfileDraft } from '@/utils/profile-edit';
import { runMessagingRequest, MessagingTimeoutError } from '@/utils/messaging-request';

export type CompanyDetail = { name: string; is_public: boolean; enabled: boolean };
type SavedCompanyProfile = {
  id: string; display_name: string; role_title: string | null; region: string | null;
  industry: string | null; bio: string | null; expertise_summary: string | null; avatar_path: string | null;
  company_name: string; company_public: boolean;
};
async function request<T>(name: string, params: Record<string, unknown>): Promise<T | null> {
  if (!supabase) throw new Error('资料服务尚未配置。');
  try {
    const { data, error } = await runMessagingRequest(supabase.rpc(name, params));
    if (error) {
      if (isFiltered(error)) throw Error(filteredContentMessage);
    if (['PGRST202', '42883'].includes(error.code ?? '')) return null;
      throw new Error('公司资料未能确认，请重新加载后再试。');
    }
    return data as T;
  } catch (error) {
    if (error instanceof MessagingTimeoutError) throw new Error('资料请求超时，结果未确认。输入已保留，请重新加载核对。');
    throw error;
  }
}
export const companyRepository = {
  async get(id: string): Promise<CompanyDetail> {
    const result = await request<{ name: string; is_public: boolean }>('profile_company', { p_profile_id: id });
    return { name: result?.name ?? '', is_public: result?.is_public ?? false, enabled: result !== null };
  },
  async save(draft: ProfileDraft): Promise<SavedCompanyProfile> {
    const row = await request<SavedCompanyProfile>('update_profile_with_company', { p_profile: draft });
    if (!row) throw new Error('公司资料待启用，未保存。输入仍保留。');
    return row;
  },
};
