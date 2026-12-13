import { supabase } from './supabase';

export const accountNumberRepository = {
  async get(profileId: string): Promise<string | null> {
    if (!supabase) return null;
    const { data, error } = await supabase.from('profiles').select('account_number').eq('id', profileId).maybeSingle();
    if (error) {
      // Rolling deployment: an absent optional column must not break profiles.
      if (['42703', 'PGRST204'].includes(error.code ?? '')) return null;
      throw new Error('账号号码读取失败');
    }
    const value: unknown = data?.account_number;
    if (value === undefined || value === null) return null;
    if (typeof value !== 'string' || !/^[0-9]{7}$/.test(value) || value === '0000000') throw new Error('账号号码未能确认');
    return value;
  },
};
