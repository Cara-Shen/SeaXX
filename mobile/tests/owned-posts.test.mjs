import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { ownedPostTarget, readOwnedPostState, matchesOwnedPostTarget } from '../src/utils/owned-posts.ts';
import { buildPostManagementSql } from '../scripts/post-management-activation-sql.mjs';
import { requestOnce } from '../src/utils/request-once.ts';
const require = createRequire(import.meta.url), id = '11111111-1111-4111-8111-111111111111';
const state = { postId: id, title: '本人帖子', section: 'active', visibility: 'public', revision: 0, manageable: true };
const query = value => Object.assign(Promise.resolve(value), { retry(enabled) { assert.equal(enabled, false); return this; }, abortSignal(signal) { assert.ok(signal instanceof AbortSignal); return this; } });
test('request deadline stops waiting without repeating a write or mistaking late completion for success', async () => {
  let calls = 0, signal, complete;
  const result = requestOnce(next => { calls++; signal = next; return new Promise(resolve => { complete = resolve; }); }, 5);
  await assert.rejects(result, /尚未确认/);
  assert.equal(signal.aborted, true); complete('late receipt');
  await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal(calls, 1);
});
function repository(file, db) {
  const code = ts.transpileModule(readFileSync(new URL('../src/data/' + file + '.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => name === './supabase' ? { supabase: db } : name.startsWith('@/utils/') ? require('../src/utils/' + name.slice(8) + '.ts') : assert.fail(name), module, module.exports);
  return module.exports;
}
function owned(responses) {
  const calls = [], db = { rpc(name, params) { calls.push({ name, params }); return query(typeof responses === 'function' ? responses(name, params) : responses); } };
  return { ...repository('owned-posts-repository', db), calls };
}
test('owner transitions keep recoverable state and restore privately, never infer success from a different revision', () => {
  assert.deepEqual(ownedPostTarget(state, 'only_me'), { section: 'active', visibility: 'only_me' });
  assert.deepEqual(ownedPostTarget({ ...state, section: 'trashed' }, 'restore'), { section: 'active', visibility: 'only_me' });
  assert.throws(() => ownedPostTarget({ ...state, section: 'archived' }, 'public'));
  assert.throws(() => ownedPostTarget({ ...state, manageable: false }, 'trash'));
  assert.ok(matchesOwnedPostTarget({ ...state, revision: 1, visibility: 'only_me' }, state, 'only_me'));
  assert.equal(matchesOwnedPostTarget({ ...state, revision: 2, visibility: 'only_me' }, state, 'only_me'), false);
  for (const changed of [{ revision: -1 }, { visibility: 'everyone' }, { section: 'removed' }, { postId: 'bad' }, { manageable: 1 }]) assert.throws(() => readOwnedPostState({ ...state, ...changed }));
});
test('owner capability confirms only the exact protocol; missing stays retryable, other failures remain errors', async () => {
  let response = { error: { code: 'PGRST202' } };
  const f = owned(() => response);
  assert.equal(await f.ownedPostsRepository.enabled(), false);
  response = { data: 'owned-posts-v1' };
  assert.equal(await f.ownedPostsRepository.enabled(), true); assert.equal(await f.ownedPostsRepository.enabled(), true); assert.equal(f.calls.length, 2);
  for (const response of [{ error: { code: '42501' } }, { data: 'future-version' }]) await assert.rejects(owned(response).ownedPostsRepository.enabled());
});
test('owner change is single-shot and reconciles a lost response by exact post/state/revision only', async () => {
  const next = { ...state, section: 'trashed', revision: 1 };
  const f = owned(name => name === 'change_owned_post' ? { error: { code: 'network' } } : { data: next });
  assert.deepEqual(await f.ownedPostsRepository.change(state, 'trash'), next);
  assert.deepEqual(f.calls.map(call => call.name), ['change_owned_post', 'owned_post_state']);
  assert.deepEqual(f.calls[0].params, { p_post_id: id, p_action: 'trash', p_revision: 0 });
  for (const result of [state, { ...next, revision: 2 }, { ...next, postId: '22222222-2222-4222-8222-222222222222' }, null]) {
    const f = owned(name => name === 'change_owned_post' ? { error: { code: 'network' } } : { data: result });
    await assert.rejects(f.ownedPostsRepository.change(state, 'trash'), /待核对/); assert.equal(f.calls.filter(call => call.name === 'change_owned_post').length, 1);
  }
});
test('owner pages validate bounded data and retain the exact tied timestamp/id cursor', async () => {
  const row = { ...state, title: '本人帖子', body: '正文', createdAt: '2026-11-16T12:00:00Z' }, f = owned({ data: [row] });
  const cursor = { at: row.createdAt, id };
  assert.deepEqual(await f.ownedPostsRepository.page('active', cursor), [row]);
  assert.deepEqual(f.calls[0].params, { p_section: 'active', p_before_at: cursor.at, p_before_id: id });
  for (const data of [Array(31).fill(row), [row, row], [{ ...row, section: 'archived' }], [{ ...row, createdAt: 'invalid' }]]) await assert.rejects(owned({ data }).ownedPostsRepository.page('active'));
});
test('two-step activation preserves old security/data and keeps compatibility preparation distinct from the private switch', () => {
  const media = buildPostManagementSql('media'), controls = buildPostManagementSql('controls');
  for (const sql of [media, controls]) { assert.match(sql, /do not replay/); assert.match(sql, /Existing security\/functions changed/); assert.match(sql, /Existing content\/data changed/); assert.doesNotMatch(sql, /create or replace function/i); }
  assert.doesNotMatch(media, /update storage.buckets/);
  assert.match(controls, /update storage.buckets set public=false where id='post-media'/);
  assert.match(controls, /deferrable initially deferred/); assert.match(controls, /Restricted posts cannot be restored by author/);
});

function media(respond, sign) {
  const calls = [], base = 'https://fixture.supabase.co/storage/v1/object/public/post-media/';
  const db = { rpc(name) { calls.push(name); return query(respond()); }, storage: { from(bucket) { assert.equal(bucket, 'post-media'); return { getPublicUrl: path => ({ data: { publicUrl: base + path } }), createSignedUrls: async (paths, seconds) => { calls.push({ paths, seconds }); return sign(paths); } }; } } };
  return { ...repository('post-media-repository', db), calls, base };
}
test('post media signs one deduplicated bounded batch, retains partial failures and uses a short read lease', async () => {
  const f = media(() => ({ data: 'signed-post-media-v1' }), paths => ({ data: paths.map(path => ({ path, signedUrl: 'https://fixture.supabase.co/storage/v1/object/sign/post-media/' + path + '?token=local' })) }));
  const urls = await f.postMediaRepository.urls(['a.png', 'a.png', 'b.png']);
  assert.equal(urls.size, 2); assert.deepEqual(f.calls[1], { paths: ['a.png', 'b.png'], seconds: 120 });
  assert.equal(f.postMediaRepository.path(urls.get('a.png')), 'a.png');
  assert.equal(f.postMediaRepository.path('https://other.invalid/storage/v1/object/public/post-media/a.png'), null);
  await f.postMediaRepository.urls(['a.png']); assert.equal(f.calls.filter(call => call === 'post_media_access_version').length, 1);
  const partial = media(() => ({ data: 'signed-post-media-v1' }), () => ({ data: [{ path: 'a.png', error: 'not visible' }] }));
  assert.equal((await partial.postMediaRepository.urls(['a.png'])).size, 0);
});
test('only missing signed-media capability uses legacy public paths; network/permission errors never expose a fallback', async () => {
  const legacy = media(() => ({ error: { code: 'PGRST202' } }), assert.fail);
  assert.equal((await legacy.postMediaRepository.urls(['a.png'])).get('a.png'), legacy.base + 'a.png');
  for (const response of [{ error: { code: '42501' } }, { data: 'future-version' }]) await assert.rejects(media(() => response, assert.fail).postMediaRepository.urls(['a.png']));
  const f = media(() => ({ data: 'signed-post-media-v1' }), () => ({ error: { message: 'offline' } }));
  await assert.rejects(f.postMediaRepository.urls(['a.png']));
  await assert.rejects(f.postMediaRepository.urls(['../private.png']));
  assert.equal(f.calls.length, 2);
});
test('image retry renews only this backend/bucket and never guesses an unavailable path', async () => {
  const f = media(() => ({ data: 'signed-post-media-v1' }), paths => ({ data: paths.map(path => ({ path, signedUrl: 'renewed:' + path })) }));
  assert.equal(await f.postMediaRepository.renew(f.base + 'a.png'), 'renewed:a.png');
  const count = f.calls.length;
  assert.equal(await f.postMediaRepository.renew('data:image/png,synthetic'), 'data:image/png,synthetic'); assert.equal(f.calls.length, count);
});
