import assert from 'node:assert/strict';
import test from 'node:test';
import { deleteAccountRequest, hasRecentPassword, OwnershipConflict } from '../supabase/functions/delete-account/deletion.ts';

const request = (data = {}, token = 'token') => new Request('https://fixture.invalid', {
  method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: JSON.stringify(data),
});

function fixture(failAt) {
  const calls = [];
  const objects = {
    'post-media': Array.from({ length: 101 }, (_, i) => 'owner/post/' + i),
    'profile-avatars': ['owner/photo', 'other/keep'],
    'direct-message-images': ['owner/picture'],
  };
  let failed = false;
  function step(name) {
    calls.push(name);
    if (failAt === name && !failed) { failed = true; throw Error('fixture interruption'); }
  }
  return { calls, objects, client: {
    async identify(token) { step('identify'); return token === 'token' ? 'owner' : null; },
    async purge(uid, extra) { assert.equal(uid, 'owner'); step('purge:' + extra); },
    async list(bucket, prefix, offset, limit) {
      step('list:' + bucket);
      const entries = new Map();
      for (const path of objects[bucket]) {
        if (!path.startsWith(prefix + '/')) continue;
        const [name, child] = path.slice(prefix.length + 1).split('/');
        entries.set(name, { name, id: child ? null : name });
      }
      return [...entries.values()].slice(offset, offset + limit);
    },
    async remove(bucket, paths) {
      step('remove:' + bucket);
      assert.ok(paths.length <= 100 && paths.every(path => path.startsWith('owner/')));
      objects[bucket] = objects[bucket].filter(path => !paths.includes(path));
    },
    async deleteUser(uid) { assert.equal(uid, 'owner'); step('auth'); },
  } };
}
test('verified owner, pagination and ordered cleanup before deleting auth', async () => {
  const { client, calls, objects } = fixture();
  assert.equal((await deleteAccountRequest(request({ uid: 'other' }), client)).status, 200);
  assert.deepEqual(calls, ['identify','purge:false','list:post-media','list:post-media','list:post-media',
    'remove:post-media','remove:post-media','list:profile-avatars','remove:profile-avatars',
    'list:direct-message-images','remove:direct-message-images','auth']);
  assert.deepEqual(objects, { 'post-media': [], 'profile-avatars': ['other/keep'], 'direct-message-images': [] });
});
for (const step of ['identify','purge:true', ...['post-media','profile-avatars','direct-message-images'].flatMap(b => ['list:'+b,'remove:'+b]),'auth']) {
  test('stop at ' + step + ' and resume on explicit retry', async () => {
    const { client, calls, objects } = fixture(step);
    assert.equal((await deleteAccountRequest(request({ delete_content: true }), client)).status, 503);
    assert.equal(calls.at(-1), step);
    assert.equal((await deleteAccountRequest(request({ delete_content: true }), client)).status, 200);
    assert.deepEqual(objects['profile-avatars'], ['other/keep']);
  });
}
test('reject invalid token, body and method without purging', async () => {
  const { client, calls } = fixture();
  assert.equal((await deleteAccountRequest(request({}, 'invalid'), client)).status, 401);
  assert.equal((await deleteAccountRequest(request({ delete_content: 'true' }), client)).status, 400);
  assert.equal((await deleteAccountRequest(new Request('https://fixture.invalid'), client)).status, 405);
  assert.deepEqual(calls, ['identify']);
});
test('password proof must belong to the verified subject and be recent', () => {
  const now = 1900000000;
  const token = (sub, method, timestamp) => 'test.' + Buffer.from(JSON.stringify({ sub, amr: [{ method, timestamp }] })).toString('base64url') + '.test';
  assert.ok(hasRecentPassword(token('me','password',now-2), 'me',now*1000));
  for (const bad of [token('other','password',now),token('me','otp',now),token('me','password',now-301),token('me','password',now+90),'invalid']) {
    assert.equal(hasRecentPassword(bad,'me',now*1000),false);
  }
});

test('ownership conflict leaves storage and Auth intact', async () => {
  const { client, calls } = fixture();
  client.purge = async () => { throw new OwnershipConflict(); };
  const response = await deleteAccountRequest(request(), client);
  assert.equal(response.status, 409);
  assert.deepEqual(calls, ['identify']);
});
