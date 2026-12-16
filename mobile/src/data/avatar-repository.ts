import { fetch as expoFetch } from 'expo/fetch';

import { supabase } from './supabase';
import { avatarPresetFromPath } from '@/utils/avatar-presets';
import { AVATAR_BUCKET, AVATAR_URL_SECONDS, avatarAttempt, avatarPath, inspectAvatarBytes, requireOwnedAvatarPath, validateAvatarSelection, type AvatarSelection } from '@/utils/profile-avatar';

export const avatarRepository = {
  async presetsEnabled() {
    if (!supabase) return false;
    const db = supabase;
    const { data, error } = await avatarAttempt(signal => db.rpc('profile_avatar_presets_enabled').abortSignal(signal));
    if (['PGRST202', '42883'].includes(error?.code ?? '')) return false;
    if (error) throw new Error('暂时无法检查默认头像，请重试。');
    return data === true;
  },
  async selection(profileId: string) {
    if (!supabase) throw new Error('头像服务尚未配置。');
    const db = supabase;
    const { data, error } = await avatarAttempt(signal => db.from('profiles').select('id, avatar_path').eq('id', profileId).abortSignal(signal).maybeSingle());
    if (error || !data || data.id !== profileId) throw new Error('头像加载失败，请重试。');
    requireOwnedAvatarPath(profileId, data.avatar_path ?? '');
    return data.avatar_path ?? '';
  },
  async saveChoice(profileId: string, path: string) {
    requireOwnedAvatarPath(profileId, path);
    if (!supabase) throw new Error('头像服务尚未配置。');
    if (avatarPresetFromPath(path) && !await avatarRepository.presetsEnabled()) throw new Error('默认头像待启用，选择仍保留。');
    const db = supabase;
    const { data, error } = await avatarAttempt(signal => db.from('profiles').update({ avatar_path: path || null }).eq('id', profileId).select('id, avatar_path').abortSignal(signal).maybeSingle());
    if (error || !data || data.id !== profileId || (data.avatar_path ?? '') !== path) throw new Error('头像保存未确认，选择仍保留，请重新加载核对。');
    return data.avatar_path ?? '';
  },
  async enabled() {
    if (!supabase) return false;
    const db = supabase;
    const { data, error } = await avatarAttempt((signal) => db.rpc('profile_avatars_enabled').abortSignal(signal));
    if (error?.code === 'PGRST202') return false;
    if (error) throw new Error('暂时无法检查头像服务，请稍后重试。');
    return data === true;
  },
  async url(profileId: string) {
    if (!supabase) return null;
    const db = supabase;
    const { data, error } = await avatarAttempt((signal) => db.from('profiles').select('avatar_path').eq('id', profileId).abortSignal(signal).maybeSingle());
    if (error) throw new Error('头像暂时无法加载。');
    if (!data?.avatar_path) return null;
    return avatarRepository.urlForPath(profileId, data.avatar_path);
  },
  async urlForPath(profileId: string, path: string) {
    if (!supabase || !path) return null;
    const db = supabase;
    requireOwnedAvatarPath(profileId, path);
    if (avatarPresetFromPath(path)) return path;
    const result = await avatarAttempt(() => db.storage.from(AVATAR_BUCKET).createSignedUrl(path, AVATAR_URL_SECONDS));
    if (result.error) throw new Error('头像暂时无法加载。');
    return result.data.signedUrl;
  },
  async upload(profileId: string, image: AvatarSelection) {
    validateAvatarSelection(image);
    if (!supabase || !await avatarRepository.enabled()) throw new Error('头像上传尚未启用，你的资料和所选照片仍保留。');
    const bytes = await avatarAttempt(async (signal) => {
      const response = await expoFetch(image.uri, { signal });
      if (!response.ok) throw new Error('无法读取头像，请重新选择。');
      return response.arrayBuffer();
    });
    const { mimeType, extension } = inspectAvatarBytes(bytes);
    const path = avatarPath(profileId, `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`, extension);
    const db = supabase;
    const { data, error } = await avatarAttempt(() => db.storage.from(AVATAR_BUCKET).upload(path, bytes, { contentType: mimeType, upsert: false, cacheControl: '120' }));
    if (error || data?.path !== path) throw new Error('头像上传未确认，请稍后重试。原头像未替换，所选照片仍保留。');
    return path;
  },
};
