export interface DeletionClient {
  identify(token: string): Promise<string | null>;
  purge(uid: string, deleteContent: boolean): Promise<void>;
  list(bucket: string, prefix: string, offset: number, limit: number): Promise<{ name: string; id: string | null }[]>;
  remove(bucket: string, paths: string[]): Promise<void>;
  deleteUser(uid: string): Promise<void>;
}

// Call only after Auth has verified this exact bearer and returned its owner.
export function hasRecentPassword(token: string, uid: string, now = Date.now()) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { sub, amr } = JSON.parse(atob(payload));
    const seconds = Math.floor(now / 1000);
    return sub === uid && Array.isArray(amr) && amr.some(entry => entry?.method === 'password'
      && Number.isSafeInteger(entry.timestamp) && entry.timestamp >= seconds - 300 && entry.timestamp <= seconds + 30);
  } catch {
    return false;
  }
}

export class OwnershipConflict extends Error {}

const buckets = ['post-media', 'profile-avatars', 'direct-message-images'];
const pageSize = 100;

// Finish listing each folder before removing a page: deleting while advancing
// an offset skips entries. Storage represents virtual folders with a null id.
async function clearFolder(client: DeletionClient, bucket: string, prefix: string) {
  const paths: string[] = [];
  const folders: string[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const entries = await client.list(bucket, prefix, offset, pageSize);
    for (const { name, id } of entries) {
      if (!name || name.includes('/') || name === '.' || name === '..') throw Error('Invalid storage entry');
      (id === null ? folders : paths).push(prefix + '/' + name);
    }
    if (entries.length < pageSize) break;
  }
  for (const folder of folders) await clearFolder(client, bucket, folder);
  for (let i = 0; i < paths.length; i += pageSize) await client.remove(bucket, paths.slice(i, i + pageSize));
}

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};
const respond = (status: number, body: object) => Response.json(body, { status, headers });

export async function deleteAccountRequest(request: Request, client: DeletionClient): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return respond(405, { error: '请使用注销页面提交。' });
  const token = /^Bearer (\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1];
  if (!token) return respond(401, { error: '请重新验证身份。' });
  let deleteContent = false;
  try {
    const data = JSON.parse(await request.text() || '{}');
    if (!data || typeof data !== 'object' || Array.isArray(data) ||
        ('delete_content' in data && typeof data.delete_content !== 'boolean')) throw Error();
    deleteContent = data.delete_content ?? false;
  } catch {
    return respond(400, { error: '注销选项无效。' });
  }
  try {
    const uid = await client.identify(token);
    if (!uid) return respond(401, { error: '请重新验证身份。' });
    await client.purge(uid, deleteContent);
    for (const bucket of buckets) await clearFolder(client, bucket, uid);
    await client.deleteUser(uid);
    return respond(200, { deleted: true });
  } catch (error) {
    if (error instanceof OwnershipConflict) return respond(409, { error: '请先处理名下的机构、工具或被其他帖子引用的活动，再注销账号。' });
    return respond(503, { error: '注销尚未确认完成，请保留当前选择并重试。' });
  }
}
