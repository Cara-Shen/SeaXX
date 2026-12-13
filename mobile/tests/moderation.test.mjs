import test from 'node:test';
import assert from 'node:assert/strict';
import { isFiltered } from '../src/utils/moderation.ts';

test('only a confirmed term rejection unlocks the draft for editing', () => {
  assert.equal(isFiltered({ code: 'SX002' }), true);
  for (const error of [null, undefined, new Error('timeout'), { code: '42501' }]) assert.equal(isFiltered(error), false);
});

import { reviewAge, reviewChoices } from '../src/utils/moderation-review.ts';
test('deadlines turn red only after 18 hours', () => {
  const start = '2026-01-01T00:00:00Z';
  assert.deepEqual(reviewAge(start, Date.parse(start) + 18 * 3600000), { urgent: false, label: '剩余 6 小时' });
  assert.equal(reviewAge(start, Date.parse(start) + 18 * 3600000 + 1).urgent, true);
  assert.equal(reviewAge(start, Date.parse(start) + 24 * 3600000).label, '已超过 24 小时');
});
test('review actions respect the scope and identity of the reported target', () => {
  assert.deepEqual(reviewChoices('group',false).map(x => x.action), ['dismiss']);
  assert.deepEqual(reviewChoices('conversation',true).map(x => x.label), ['不违规，驳回举报','暂停账号']);
  assert.deepEqual(reviewChoices('direct',false).map(x => x.action), ['dismiss','remove']);
  assert.deepEqual(reviewChoices('post',true).map(x => x.action), ['dismiss','remove','remove_and_suspend']);
});

import { registerAccount } from '../src/auth/registration.ts';
test('registration sends the version explicitly accepted by the registrant', async () => {
  let metadata;
  const client = { rpc: async () => ({ data: true }), auth: { signUp: async input => {
    metadata = input.options.data;
    return { data: { session: null }, error: null };
  } } };
  const result = await registerAccount(client,'','reader@example.invalid','fixture password',undefined,'1');
  assert.equal(result.needsEmailConfirmation, true);
  assert.deepEqual(metadata,{ policy_version: '1' });
});

test('a blocked signup nickname returns an editable validation error before calling Auth', async () => {
  const client = { rpc: async name => name === 'check_signup_name' ? { error: { code: 'SX002' } } : { data: true }, auth: { signUp: assert.fail } };
  const result = await registerAccount(client, 'synthetic', 'reader@example.invalid', 'fixture password', undefined, '1');
  assert.equal(result.error, '内容包含不允许发布的词语，请修改');
});
