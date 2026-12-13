import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createPasswordRecovery, parseRecoveryLink, recoveryEmailError,
  recoveryLinkError, recoveryNetworkError, recoveryPasswordErrors,
} from '../src/auth/password-recovery.ts';

const fragment = '#access_token=test-access&refresh_token=test-refresh&type=recovery';
const link = `seaxx://reset-password${fragment}`;
function setup(overrides = {}) {
  let clock = 1000;
  let userId = 'recovered-user';
  const calls = [];
  const auth = {
    async resetPasswordForEmail(email, options) { calls.push(['request', email, options]); return { error: null }; },
    async getUser(jwt) { calls.push(['getUser', jwt]); return { data: { user: { id: userId } }, error: null }; },
    async setSession(tokens) { calls.push(['setSession', tokens]); return { data: { session: { user: { id: userId } } }, error: null }; },
    async updateUser(attributes) { calls.push(['updateUser', attributes]); return { data: { user: { id: userId } }, error: null }; },
    ...overrides,
  };
  return {
    flow: createPasswordRecovery(auth, () => clock), calls,
    advance(ms) { clock += ms; }, switchUser(id) { userId = id; },
  };
}

test('recovery accepts only supported exact callback paths with recovery tokens', () => {
  for (const base of ['seaxx://reset-password', 'seaxx:///reset-password', 'http://localhost:8081/reset-password', 'https://app.example/reset-password/']) {
    assert.equal(parseRecoveryLink(base + fragment).kind, 'tokens');
  }
  for (const value of [null, 'seaxx://reset-password', 'http://localhost:8081/reset-password']) {
    assert.equal(parseRecoveryLink(value).kind, 'missing');
  }
});

test('recovery rejects signup, error, duplicate, unsafe, query-token and malformed callbacks', () => {
  for (const value of [
    'bad-url', 'javascript:reset-password' + fragment, 'https://user:secret@example.com/reset-password' + fragment,
    'seaxx://post/1' + fragment, 'seaxx://reset-password/other' + fragment,
    'exp://127.0.0.1:8081/--/reset-password' + fragment,
    link.replace('recovery', 'signup'), link.replace('&refresh_token=test-refresh', ''),
    link.replace('test-access', ''), link + '&type=recovery', link + '&access_token=other',
    'seaxx://reset-password#error=access_denied&error_description=SECRET',
    link.replace('#', '?'), link.replace('test-access', 'bad%20token'),
  ]) assert.equal(parseRecoveryLink(value).kind, 'invalid', value);
});

test('email and password validation keep passwords unchanged', () => {
  assert.equal(recoveryEmailError('  person@example.com  '), undefined);
  for (const email of ['', 'person', 'a@b', 'a @b.com', 'a@b.com\nextra']) assert.ok(recoveryEmailError(email));
  assert.ok(recoveryPasswordErrors('short', 'short').password);
  assert.ok(recoveryPasswordErrors('long-password', 'different').confirmation);
  assert.deepEqual(recoveryPasswordErrors(' pass word ', ' pass word '), { password: undefined, confirmation: undefined });
});

test('invalid email never sends; requests trim email and include the exact redirect', async () => {
  const { flow, calls } = setup();
  assert.ok((await flow.request('bad', 'seaxx://reset-password')).error);
  assert.equal(calls.length, 0);
  assert.equal((await flow.request(' person@example.com ', 'seaxx://reset-password')).error, null);
  assert.deepEqual(calls[0], ['request', 'person@example.com', { redirectTo: 'seaxx://reset-password' }]);
});

test('successful requests share a cooldown even when changing the entered email', async () => {
  const { flow, calls, advance } = setup();
  assert.equal((await flow.request('a@example.com', 'seaxx://reset-password')).retryAt, 61000);
  assert.ok((await flow.request('b@example.com', 'seaxx://reset-password')).error);
  assert.equal(calls.length, 1);
  advance(60000);
  assert.equal((await flow.request('b@example.com', 'seaxx://reset-password')).error, null);
  assert.equal(calls.length, 2);
});

test('server rate limits and network failures return calm non-sensitive errors', async () => {
  const limited = setup({ async resetPasswordForEmail() { return { error: { status: 429 } }; } });
  assert.equal((await limited.flow.request('a@example.com', 'seaxx://reset-password')).retryAt, 61000);
  const failed = setup({ async resetPasswordForEmail() { throw Error('secret upstream detail'); } });
  assert.equal((await failed.flow.request('a@example.com', 'seaxx://reset-password')).error, recoveryNetworkError);
});

test('duplicate pending email requests do not send twice', async () => {
  let resolve;
  let count = 0;
  const { flow } = setup({ resetPasswordForEmail() { count += 1; return new Promise((done) => { resolve = done; }); } });
  const pending = flow.request('a@example.com', 'seaxx://reset-password');
  assert.ok((await flow.request('a@example.com', 'seaxx://reset-password')).error);
  assert.equal(count, 1);
  resolve({ error: null });
  await pending;
});

test('a regular signed-in session does not grant the recovery form a password update', async () => {
  const { flow, calls } = setup();
  assert.equal((await flow.update('new-password', 'new-password')).error, recoveryLinkError);
  assert.equal((await flow.accept('seaxx://reset-password')).error, recoveryLinkError);
  assert.equal(calls.length, 0);
});

test('server verification happens before session replacement; success is consumed once', async () => {
  const { flow, calls } = setup();
  assert.equal((await flow.accept(link)).error, null);
  assert.deepEqual(calls.slice(0, 2).map(([method]) => method), ['getUser', 'setSession']);
  assert.equal((await flow.update('new-password', 'new-password')).error, null);
  assert.equal((await flow.update('new-password', 'new-password')).error, recoveryLinkError);
  assert.equal(calls.filter(([method]) => method === 'updateUser').length, 1);
});

test('rejected recovery tokens never replace an existing session', async () => {
  const { flow, calls } = setup({ async getUser() { return { data: { user: null }, error: { code: 'bad_jwt' } }; } });
  assert.equal((await flow.accept(link)).error, recoveryLinkError);
  assert.equal(calls.length, 0);
  assert.equal((await flow.update('new-password', 'new-password')).error, recoveryLinkError);
});

test('session mismatch and session-install failure cannot create a recovery ticket', async () => {
  for (const result of [
    { data: { session: null }, error: { code: 'invalid_token' } },
    { data: { session: { user: { id: 'another-user' } } }, error: null },
  ]) {
    const { flow } = setup({ async setSession() { return result; } });
    assert.equal((await flow.accept(link)).error, recoveryLinkError);
    assert.equal((await flow.update('new-password', 'new-password')).error, recoveryLinkError);
  }
});

test('invalid new passwords stop before network requests', async () => {
  const { flow, calls } = setup();
  await flow.accept(link);
  const before = calls.length;
  assert.ok((await flow.update('short', 'short')).error);
  assert.ok((await flow.update('new-password', 'different')).error);
  assert.equal(calls.length, before);
});

test('expiry, sign-out, account switches and explicit cancellation invalidate recovery', async () => {
  for (const action of ['expiry', 'signout', 'switch', 'cancel']) {
    const { flow, calls, advance, switchUser } = setup();
    await flow.accept(link);
    if (action === 'expiry') advance(600000);
    if (action === 'signout') flow.observeUser(null);
    if (action === 'switch') switchUser('another-user');
    if (action === 'cancel') flow.clear();
    assert.equal((await flow.update('new-password', 'new-password')).error, recoveryLinkError);
    assert.equal(calls.filter(([method]) => method === 'updateUser').length, 0);
  }
});

test('cancellation while verification is pending cannot resurrect recovery', async () => {
  let resolve;
  const { flow, calls } = setup({ getUser() { return new Promise((done) => { resolve = done; }); } });
  const pending = flow.accept(link);
  flow.clear();
  resolve({ data: { user: { id: 'recovered-user' } }, error: null });
  assert.equal((await pending).error, recoveryLinkError);
  assert.equal(calls.length, 0);
});

test('password policy and network failures permit a deliberate retry without leaking errors', async () => {
  let count = 0;
  const { flow } = setup({ async updateUser() {
    count += 1;
    if (count === 1) return { data: { user: null }, error: { code: 'same_password' } };
    if (count === 2) throw Error('private password detail');
    return { data: { user: { id: 'recovered-user' } }, error: null };
  } });
  await flow.accept(link);
  assert.equal((await flow.update('new-password', 'new-password')).error, '新密码不能与原密码相同。');
  assert.equal((await flow.update('new-password', 'new-password')).error, recoveryNetworkError);
  assert.equal((await flow.update('new-password', 'new-password')).error, null);
});
