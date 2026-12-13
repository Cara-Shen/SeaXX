import { avatarPresetFromPath } from './avatar-presets.ts';

export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;
export const AVATAR_BUCKET = 'profile-avatars';
export const AVATAR_URL_SECONDS = 120;

export type AvatarSelection = { uri: string; fileSize?: number; mimeType?: string | null };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validateAvatarSelection(image: AvatarSelection) {
  if (!image.uri) throw new Error('无法读取头像，请重新选择。');
  if (image.fileSize !== undefined && (!Number.isFinite(image.fileSize) || image.fileSize <= 0 || image.fileSize > AVATAR_MAX_BYTES)) {
    throw new Error('请选择不超过 5 MB 的头像。');
  }
  if (image.mimeType && !['image/jpeg', 'image/png', 'image/webp'].includes(image.mimeType)) {
    throw new Error('头像支持 JPG、PNG 和 WebP，请换一张图片。');
  }
}

export function inspectAvatarBytes(data: ArrayBuffer) {
  if (!data.byteLength || data.byteLength > AVATAR_MAX_BYTES) throw new Error('请选择不超过 5 MB 的头像。');
  const b = new Uint8Array(data);
  if (b.length >= 3 && b[0] === 255 && b[1] === 216 && b[2] === 255) return { mimeType: 'image/jpeg', extension: 'jpg' };
  if (b.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => b[i] === v)) return { mimeType: 'image/png', extension: 'png' };
  if (b.length >= 12 && String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP') return { mimeType: 'image/webp', extension: 'webp' };
  throw new Error('无法识别头像图片，请选择 JPG、PNG 或 WebP。');
}

export function avatarPath(profileId: string, token: string, extension: string) {
  if (!uuid.test(profileId) || !/^[a-z0-9-]{8,80}$/.test(token) || !['jpg', 'png', 'webp'].includes(extension)) throw new Error('头像路径无效。');
  return `${profileId}/${token}.${extension}`;
}

export function requireOwnedAvatarPath(profileId: string, path: string) {
  if (!path) return;
  // Presets are exact bundled asset IDs, never arbitrary paths/remote URLs.
  if (uuid.test(profileId) && avatarPresetFromPath(path)) return;
  const [owner, file, extra] = path.split('/');
  if (!uuid.test(profileId) || owner !== profileId || extra !== undefined || !/^[a-z0-9-]{8,80}\.(jpg|png|webp)$/.test(file ?? '')) throw new Error('头像不属于当前账户，请重新选择。');
}

// In-memory only. Cache keys include the viewer; invalidation suppresses old requests.
export function createAvatarCache(now = Date.now) {
  const entries = new Map<string, { profileId: string; expires: number; result: Promise<string | null> }>();
  const listeners = new Set<() => void>();
  let revision = 0;
  return {
    // A durable snapshot closes the render → subscribe gap. React can also
    // hide a previous generation before the next asynchronous read finishes.
    getSnapshot: () => revision,
    read(viewer: string, profileId: string, load: () => Promise<string | null>) {
      const key = `${viewer}:${profileId}`;
      const cached = entries.get(key);
      if (cached && cached.expires > now()) return cached.result;
      if (entries.size >= 100) entries.delete(entries.keys().next().value!);
      const entry = { profileId, expires: now() + 45_000, result: Promise.resolve<string | null>(null) };
      entry.result = Promise.resolve().then(load).then((url) => {
        if (entries.get(key) !== entry) throw new Error('头像已更新，请重新读取。');
        return url;
      }).catch((error) => { if (entries.get(key) === entry) entries.delete(key); throw error; });
      entries.set(key, entry);
      return entry.result;
    },
    invalidate(profileId?: string) {
      for (const [key, entry] of entries) if (!profileId || entry.profileId === profileId) entries.delete(key);
      revision++;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  };
}

export const profileAvatarCache = createAvatarCache();

export async function avatarAttempt<T>(operation: (signal: AbortSignal) => PromiseLike<T>, timeoutMs = 20_000): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve().then(() => operation(controller.signal)),
      new Promise<never>((_, reject) => { timer = setTimeout(() => {
        controller.abort();
        reject(new Error('头像请求未确认，请稍后核对或重试。输入仍保留。'));
      }, timeoutMs); }),
    ]);
  } finally { if (timer !== undefined) clearTimeout(timer); }
}
