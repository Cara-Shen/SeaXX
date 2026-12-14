import { supabase } from './supabase';
import { requestOnce } from '@/utils/request-once';

// One bounded signing request per list; no viewer history or URL persistence.
const lifetime = 120;
let ready = false;
// Share decoded pixels only for URLs just authorized for this viewer. Never reuse a signature.
let viewerRevision = 0;
const signedImages = new Map<string, string>();
export const postMediaRepository = {
  resetViewer() {
    viewerRevision++;
    signedImages.clear();
  },
  source(uri: string) {
    const cacheKey = signedImages.get(uri);
    return cacheKey ? { uri, cacheKey } : uri;
  },
  async enabled() {
    if (!supabase) return false;
    if (ready) return true;
    const db = supabase;
    const { data, error } = await requestOnce(signal => db.rpc('post_media_access_version').retry(false).abortSignal(signal));
    if (['PGRST202', '42883'].includes(error?.code ?? '')) return false;
    if (error || data !== 'signed-post-media-v1') throw Error('图片访问暂时无法确认。');
    ready = true; return true;
  },
  async urls(paths: string[]): Promise<Map<string, string>> {
    const viewer = viewerRevision;
    const unique = [...new Set(paths)];
    if (!unique.length) return new Map();
    if (!supabase || unique.length > 100 || unique.some(path => !path || path.length > 1024 || /[\u0000-\u001f]/.test(path) || path.split('/').some(part => part === '..'))) throw Error('图片信息无法确认。');
    const bucket = supabase.storage.from('post-media');
    if (!await postMediaRepository.enabled()) return new Map(unique.map(path => [path, bucket.getPublicUrl(path).data.publicUrl]));
    const { data, error } = await requestOnce(() => bucket.createSignedUrls(unique, lifetime));
    if (error || !Array.isArray(data)) throw Error('图片加载失败，请重试。');
    const result = new Map<string, string>();
    for (const row of data) if (typeof row.path === 'string' && unique.includes(row.path) && !row.error && typeof row.signedUrl === 'string' && row.signedUrl) result.set(row.path, row.signedUrl);
    if (viewer === viewerRevision) {
      for (const [path, uri] of result) signedImages.set(uri, `post:${viewer}:${path}`);
      while (signedImages.size > 250) signedImages.delete(signedImages.keys().next().value!);
    }
    return result;
  },
  path(uri: string): string | null {
    if (!supabase) return null;
    try {
      const value = new URL(uri), expected = new URL(supabase.storage.from('post-media').getPublicUrl('path').data.publicUrl);
      if (value.origin !== expected.origin) return null;
      const match = value.pathname.match(/^\/storage\/v1\/object\/(?:public|sign)\/post-media\/(.+)$/);
      return match ? decodeURIComponent(match[1]) : null;
    } catch { return null; }
  },
  async renew(uri: string) {
    const path = postMediaRepository.path(uri);
    if (!path) return uri;
    const url = (await postMediaRepository.urls([path])).get(path);
    if (!url) throw Error('图片已不可见或暂时无法加载。');
    return url;
  },
};
