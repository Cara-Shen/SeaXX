import { filteredContentMessage, isFiltered } from '../utils/moderation.ts';
import type { SupabaseClient } from '@supabase/supabase-js';
import { isAvatarPresetId, type AvatarPresetId } from '../utils/avatar-presets.ts';
import { credentialErrorMessage } from './credentials.ts';

export async function registerAccount(client: Pick<SupabaseClient, 'rpc' | 'auth'>, displayName: string, email: string, password: string, avatarPreset?: AvatarPresetId, acceptedVersion?: string) {
  if (avatarPreset !== undefined) {
    if (!isAvatarPresetId(avatarPreset)) return { error: '请选择列表中的默认头像，尚未创建账户。' };
    const presets = await client.rpc('profile_avatar_presets_enabled');
    if (presets.error || presets.data !== true) return { error: '默认头像选择暂未启用，尚未创建账户。请稍后重试。' };
  }
  const capability = await client.rpc('account_numbers_enabled');
  if (['PGRST202', '42883'].includes(capability.error?.code ?? '')) return { error: '账号号码服务待启用，尚未创建账户。' };
  if (capability.error || capability.data !== true) return { error: '暂时无法确认账号号码服务，请稍后再试。' };
  const name = displayName.trim();
  if (acceptedVersion && name) {
    const check = await client.rpc('check_signup_name', { p_name: name });
    if (isFiltered(check.error)) return { error: filteredContentMessage };
    if (check.error) return { error: '昵称暂时未能验证，请检查后重试。' };
  }
  const redirect = process.env.EXPO_PUBLIC_CONFIRMATION_URL?.trim();
  if (redirect && !/^https:\/\/[a-z0-9.-]+\/email-confirmed\.html$/i.test(redirect)) return { error: '验证回跳地址配置有误，尚未创建账号。' };
  const { data, error } = await client.auth.signUp({
    email: email.trim(), password,
    // No client-generated number or generic xx placeholder. The DB owns identity.
    options: { ...(redirect ? { emailRedirectTo: redirect } : {}), data: { ...(acceptedVersion ? { policy_version: acceptedVersion } : {}), ...(name ? { display_name: name } : {}), ...(avatarPreset ? { avatar_preset: avatarPreset, avatar_setup_requested: true } : {}) } },
  });
  return { error: error ? credentialErrorMessage(error, 'signUp') : null, needsEmailConfirmation: !error && !data.session, ...(!error && data.user?.id ? { registeredId: data.user.id } : {}) };
}
