import { fetch as expoFetch } from 'expo/fetch';
import { supabase } from './supabase';
import { avatarAttempt, inspectAvatarBytes, validateAvatarSelection, type AvatarSelection } from '@/utils/profile-avatar';
import { chatImageBody, parseChatContent } from '@/utils/chat-content';

const BUCKET = 'direct-message-images';
function imageError(reason: unknown): never {
  throw new Error(reason instanceof Error ? reason.message.replaceAll('头像', '聊天图片') : '聊天图片暂时不可用。');
}
async function chatAttempt<T>(operation: (signal: AbortSignal) => PromiseLike<T>): Promise<T> {
  try { return await avatarAttempt(operation); } catch (reason) { return imageError(reason); }
}
export function validateChatImage(image: AvatarSelection) {
  try { validateAvatarSelection(image); } catch (reason) { imageError(reason); }
}
export const chatMediaRepository = {
  async enabled() {
    if (!supabase) return false;
    const db = supabase;
    const { data, error } = await chatAttempt(signal => db.rpc('dm_media_enabled').abortSignal(signal));
    if (error?.code === 'PGRST202' || error?.code === '42883') return false;
    if (error) throw new Error('暂时无法检查聊天图片服务，请重试。');
    return data === true;
  },
  async prepare(owner: string, token: string, image: AvatarSelection) {
    validateChatImage(image);
    let bytes: ArrayBuffer;
    try {
      bytes = await chatAttempt(async signal => {
        const response = await expoFetch(image.uri, { signal });
        if (!response.ok) throw new Error('无法读取聊天图片，请重新选择。');
        return response.arrayBuffer();
      });
      const info = inspectAvatarBytes(bytes);
      const path = `${owner}/${token}.${info.extension}`;
      return { path, body: chatImageBody(path, owner), bytes, mimeType: info.mimeType };
    } catch (reason) { return imageError(reason); }
  },
  async upload(candidate: { path: string; bytes: ArrayBuffer; mimeType: string }) {
    if (!supabase || !await chatMediaRepository.enabled()) throw new Error('聊天图片存储尚未启用，所选图片仍保留。');
    const bucket = supabase.storage.from(BUCKET);
    // A deliberately repeated upload must first reconcile this immutable path.
    // A lost response never leads to overwrite/delete or an unrelated new file.
    // React Native's Blob does not implement arrayBuffer(). Reconcile through
    // the authenticated signed-read boundary and Expo's native-capable fetch.
    const previous = await chatAttempt(() => bucket.createSignedUrl(candidate.path, 120));
    if (previous.data?.signedUrl) {
      const stored = await chatAttempt(async signal => {
        const response = await expoFetch(previous.data.signedUrl, { signal });
        if (!response.ok) throw new Error('暂时无法核对图片，请稍后重试。');
        return new Uint8Array(await response.arrayBuffer());
      });
      const expected = new Uint8Array(candidate.bytes);
      if (stored.length !== expected.length || stored.some((byte, index) => byte !== expected[index])) throw new Error('图片核对失败，请保留当前内容并稍后重试。');
      return;
    }
    if (previous.error && !['404', '400', 'not_found', 'NoSuchKey'].includes(String((previous.error as { statusCode?: string }).statusCode ?? ''))) throw new Error('暂时无法核对图片，请稍后重试。');
    const result = await chatAttempt(() => bucket.upload(candidate.path, candidate.bytes, { upsert: false, contentType: candidate.mimeType, cacheControl: '120' }));
    if (result.error || result.data?.path !== candidate.path) throw new Error('图片上传结果未确认，请重试核对。所选图片仍保留。');
  },
  async url(body: string) {
    if (!supabase) throw new Error('图片暂时不可用。');
    const parsed = parseChatContent(body);
    if (parsed.kind !== 'image') throw new Error('图片地址无效。');
    const db = supabase;
    const result = await chatAttempt(() => db.storage.from(BUCKET).createSignedUrl(parsed.path, 120));
    if (result.error) throw new Error('图片暂时无法加载，点此重试。');
    return result.data.signedUrl;
  },
};
