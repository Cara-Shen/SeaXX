import assert from 'node:assert/strict';
import test from 'node:test';
import { AVATAR_MAX_BYTES, avatarAttempt, avatarPath, createAvatarCache, inspectAvatarBytes, requireOwnedAvatarPath, validateAvatarSelection } from '../src/utils/profile-avatar.ts';

const owner = 'd0000000-0000-4000-8000-000000000001';
const other = 'd0000000-0000-4000-8000-000000000002';
test('avatar selection limits size/types without trusting filenames', () => {
  validateAvatarSelection({ uri: 'file:///local/avatar', fileSize: AVATAR_MAX_BYTES, mimeType: 'image/jpeg' });
  validateAvatarSelection({ uri: 'blob:local-preview' });
  for (const fileSize of [0, -1, NaN, Infinity, AVATAR_MAX_BYTES + 1]) assert.throws(() => validateAvatarSelection({ uri: 'local', fileSize }), /5 MB/);
  for (const mimeType of ['image/svg+xml', 'image/gif', 'video/mp4']) assert.throws(() => validateAvatarSelection({ uri: 'local', mimeType }), /JPG/);
  assert.throws(() => validateAvatarSelection({ uri: '' }), /重新选择/);
});
test('avatar bytes use a bounded format signature, not declared MIME', () => {
  assert.equal(inspectAvatarBytes(Uint8Array.from([255, 216, 255, 0]).buffer).extension, 'jpg');
  assert.equal(inspectAvatarBytes(Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]).buffer).mimeType, 'image/png');
  assert.equal(inspectAvatarBytes(new TextEncoder().encode('RIFF0000WEBP').buffer).extension, 'webp');
  for (const bytes of [new Uint8Array(), new TextEncoder().encode('<svg></svg>'), new Uint8Array(AVATAR_MAX_BYTES + 1)]) assert.throws(() => inspectAvatarBytes(bytes.buffer));
});
test('avatar paths bind owner and immutable filename, rejecting foreign and arbitrary URLs', () => {
  const path = avatarPath(owner, 'qa-token1234', 'png');
  assert.equal(path, `${owner}/qa-token1234.png`);
  requireOwnedAvatarPath(owner, path);
  requireOwnedAvatarPath(owner, '');
  for (const value of [`${other}/qa-token1234.png`, `${owner}/../photo.jpg`, `${owner}/qa-token1234.svg`, `${path}/extra`, 'https://example.com/avatar.jpg']) assert.throws(() => requireOwnedAvatarPath(owner, value));
  assert.throws(() => avatarPath(owner, '../bad', 'png'));
  assert.throws(() => avatarPath('bad-owner', 'qa-token1234', 'png'));
});
test('avatar cache coalesces reads but never shares private URLs across viewers', async () => {
  const cache = createAvatarCache();
  let loads = 0;
  const load = async () => { loads++; return 'private-signed-url'; };
  const first = cache.read(owner, owner, load);
  assert.equal(cache.read(owner, owner, load), first);
  assert.equal(await first, 'private-signed-url');
  await cache.read('guest', owner, async () => { loads++; return null; });
  assert.equal(loads, 2);
});
test('avatar cache expiration/failures allow a fresh read and subscribers unsubscribe', async () => {
  let now = 0;
  const cache = createAvatarCache(() => now);
  assert.equal(await cache.read('guest', owner, async () => 'old'), 'old');
  now = 45_001;
  assert.equal(await cache.read('guest', owner, async () => 'new'), 'new');
  let notifications = 0;
  const unsubscribe = cache.subscribe(() => notifications++);
  cache.invalidate(owner);
  assert.equal(notifications, 1);
  unsubscribe();
  cache.invalidate();
  assert.equal(notifications, 1);
  await assert.rejects(cache.read('guest', owner, async () => { throw new Error('offline'); }), /offline/);
  assert.equal(await cache.read('guest', owner, async () => null), null);
});
test('avatar invalidation suppresses stale response after save or account change', async () => {
  for (const profileId of [owner, undefined]) {
    const cache = createAvatarCache();
    let finish;
    const old = cache.read(owner, owner, () => new Promise((resolve) => { finish = resolve; }));
    await Promise.resolve();
    cache.invalidate(profileId);
    assert.equal(await cache.read(owner, owner, async () => 'new-avatar'), 'new-avatar');
    finish('stale-private-avatar');
    await assert.rejects(old, /重新读取/);
    assert.equal(await cache.read(owner, owner, async () => 'wrong'), 'new-avatar');
  }
});

test('avatar snapshot records invalidation even before a mounted consumer subscribes', async () => {
  const cache = createAvatarCache();
  const rendered = cache.getSnapshot();
  await cache.read(owner, owner, async () => 'old-photo');
  cache.invalidate(owner);
  let notifications = 0;
  const unsubscribe = cache.subscribe(() => notifications++);
  assert.notEqual(cache.getSnapshot(), rendered);
  assert.equal(cache.getSnapshot(), cache.getSnapshot(), 'snapshot is stable between changes');
  assert.equal(await cache.read(owner, owner, async () => null), null);
  cache.invalidate(owner);
  assert.equal(notifications, 1);
  unsubscribe();
});

test('save/default/account invalidations renew the render generation without depending on cached entries', () => {
  const cache = createAvatarCache();
  const revisions = [cache.getSnapshot()];
  cache.invalidate(owner);
  revisions.push(cache.getSnapshot());
  cache.invalidate(owner);
  revisions.push(cache.getSnapshot());
  cache.invalidate();
  revisions.push(cache.getSnapshot());
  assert.deepEqual(revisions, [0, 1, 2, 3]);
});

test('avatar attempt preserves success and server failures without automatic retry', async () => {
  let calls = 0;
  assert.equal(await avatarAttempt(async () => { calls++; return 'confirmed-path'; }, 100), 'confirmed-path');
  await assert.rejects(avatarAttempt(async () => { calls++; throw new Error('permission denied'); }, 100), /permission denied/);
  assert.equal(calls, 2);
});
test('avatar attempt releases a stalled upload and ignores late success', async () => {
  let finish, signal;
  let applied = false;
  const attempt = avatarAttempt((incoming) => {
    signal = incoming;
    return new Promise((resolve) => { finish = resolve; });
  }, 5).then(() => { applied = true; });
  await assert.rejects(attempt, /未确认/);
  assert.equal(signal.aborted, true);
  finish('late-upload');
  await Promise.resolve();
  assert.equal(applied, false);
});
