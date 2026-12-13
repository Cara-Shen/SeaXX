import assert from 'node:assert/strict';
import test from 'node:test';
import { credentialErrorMessage, isAccountGone, prepareCredentials } from '../src/auth/credentials.ts';
import { createSingleFlight } from '../src/utils/publish-draft.ts';

test('credentials trim identity fields but preserve intentional password whitespace', () => {
  assert.deepEqual(prepareCredentials('signUp', ' qa@example.com ', ' password ', ' momo '), {
    mode: 'signUp', email: 'qa@example.com', password: ' password ', displayName: 'momo',
  });
  assert.equal(prepareCredentials('signIn', 'qa@example.com', 'password', '').displayName, '');
});

test('invalid credentials reject locally, with Unicode-aware signup name bounds', () => {
  for (const email of ['not-an-email', 'qa@', 'qa example@test.com', 'a'.repeat(250) + '@test.com']) {
    assert.throws(() => prepareCredentials('signIn', email, 'password', ''), /邮箱/);
  }
  assert.throws(() => prepareCredentials('signIn', 'qa@example.com', 'short', ''), /8/);
  assert.equal(prepareCredentials('signUp', 'qa@example.com', 'password', '  ').displayName, '');
  assert.throws(() => prepareCredentials('signUp', 'qa@example.com', 'password', '😀'.repeat(81)), /80/);
  assert.equal(prepareCredentials('signUp', 'qa@example.com', 'password', '😀'.repeat(80)).displayName, '😀'.repeat(80));
});

test('credential attempts snapshot inputs, suppress duplicate work and unlock after failure', async () => {
  const gate = createSingleFlight();
  const draft = { mode: 'signIn', email: 'qa@example.com', password: 'password', name: '' };
  const input = prepareCredentials(draft.mode, draft.email, draft.password, draft.name);
  let rejectRequest;
  let calls = 0;
  const first = gate.run(async () => { calls++; await new Promise((_, reject) => { rejectRequest = reject; }); });
  assert.equal(gate.busy, true);
  assert.equal(await gate.run(async () => { calls++; }), undefined);
  draft.mode = 'signUp';
  assert.equal(input.mode, 'signIn');
  rejectRequest(new Error('network'));
  await assert.rejects(first, /network/);
  assert.equal(gate.busy, false);
  assert.equal(calls, 1);
  assert.equal(draft.password, 'password');
  assert.equal(await gate.run(async () => 'deliberate retry'), 'deliberate retry');
});

test('Auth codes produce Chinese feedback without leaking account existence or server details', () => {
  assert.equal(credentialErrorMessage({ code: 'invalid_credentials' }, 'signIn'), '邮箱或密码不正确，请检查后重试。');
  assert.equal(credentialErrorMessage({ message: 'Invalid login credentials' }, 'signIn'), '邮箱或密码不正确，请检查后重试。');
  assert.match(credentialErrorMessage({ code: 'email_not_confirmed' }, 'signIn'), /完成验证/);
  assert.match(credentialErrorMessage({ code: 'weak_password' }, 'signUp'), /更强的密码/);
  assert.match(credentialErrorMessage({ code: 'email_address_invalid' }, 'signUp'), /有效的邮箱/);
  for (const error of [{ status: 429 }, { code: 'over_request_rate_limit' }, { code: 'over_email_send_rate_limit' }]) assert.match(credentialErrorMessage(error, 'signIn'), /频繁/);
  assert.match(credentialErrorMessage({ status: 0 }, 'signIn'), /网络/);
  for (const code of ['user_not_found', 'user_already_exists', 'user_banned', 'unexpected_failure']) {
    const value = credentialErrorMessage({ code, message: 'server-private-details' }, 'signIn');
    assert.equal(value, '暂时无法登录，请稍后重试。');
    assert.ok(!value.includes('server-private-details'));
  }
});

test('only missing-user or missing-session auth codes count as a closed account', () => {
  for (const code of ['user_not_found', 'session_not_found', 'refresh_token_not_found']) assert.equal(isAccountGone({ code }), true);
  for (const error of [{ code: 'invalid_credentials' }, { code: 'over_request_rate_limit' }, {}, null, undefined]) assert.equal(isAccountGone(error), false);
});
