import assert from 'node:assert/strict';
import test from 'node:test';
import { chatImageBody, chatPreview, parseChatContent, sharedPostBody } from '../src/utils/chat-content.ts';
import { PROFILE_ROLES, displayRole } from '../src/utils/profile-role.ts';
import { createDeliveryIntent } from '../src/utils/direct-messaging.ts';
const owner = 'e1000000-0000-4000-8000-000000000001';
const token = 'e2000000-0000-4000-8000-000000000001';
test('chat cards accept only exact UUID app references, never remote images or arbitrary links', () => {
  assert.deepEqual(parseChatContent(sharedPostBody(token)), { kind: 'post', id: token });
  for (const value of ['https://example.com/photo.jpg', 'seaxx://post/not-a-uuid', `seaxx://post/${token}?private=1`, `hello seaxx://post/${token}`, `seaxx://dm-image/${owner}/../../secret.jpg`, `seaxx://dm-image/${owner}/${token}.svg`]) assert.equal(parseChatContent(value).kind, 'text');
  assert.throws(() => sharedPostBody('../secret'));
});
test('private images retain their exact owner/path, inbox previews omit storage paths', () => {
  const path = `${owner}/${token}.jpg`;
  const body = chatImageBody(path, owner);
  assert.deepEqual(parseChatContent(body), { kind: 'image', path, owner });
  assert.equal(chatPreview(body), '[图片]');
  assert.equal(chatPreview(sharedPostBody(token)), '[分享帖子]');
  assert.equal(chatPreview('普通文字'), '普通文字');
  assert.throws(() => chatImageBody(path, token));
});
test('image and post sends retain immutable retry bodies and exact receipts', () => {
  for (const body of [chatImageBody(`${owner}/${token}.png`, owner), sharedPostBody(token)]) {
    const intent = createDeliveryIntent(() => token);
    const pending = intent.capture(body);
    assert.equal(intent.capture(body), pending);
    assert.throws(() => intent.capture('changed'));
    assert.equal(intent.confirm({ sender_id: owner, client_token: token, body: 'other' }, owner), false);
    assert.equal(intent.confirm({ sender_id: owner, client_token: token, body }, owner), true);
  }
});
test('role choices are optional self-description; removing the display prefix does not mutate stored role', () => {
  assert.equal(new Set(PROFILE_ROLES).size, PROFILE_ROLES.length);
  assert.ok(PROFILE_ROLES.includes('跨境卖家'));
  const stored = '示例角色：独立站运营';
  assert.equal(displayRole(stored), '独立站运营'); assert.equal(stored, '示例角色：独立站运营');
  assert.equal(displayRole('自己填写的角色'), '自己填写的角色');
  assert.equal(displayRole(null), '');
});
