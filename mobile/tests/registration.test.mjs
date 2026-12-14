import assert from 'node:assert/strict';
import test from 'node:test';
import { registerAccount } from '../src/auth/registration.ts';

function setConfirmationUrl(t, url) {
  const previous = process.env.EXPO_PUBLIC_CONFIRMATION_URL;
  t.after(() => {
    if (previous === undefined) delete process.env.EXPO_PUBLIC_CONFIRMATION_URL;
    else process.env.EXPO_PUBLIC_CONFIRMATION_URL = previous;
  });
  if (url === undefined) delete process.env.EXPO_PUBLIC_CONFIRMATION_URL;
  else process.env.EXPO_PUBLIC_CONFIRMATION_URL = url;
}

function fixture(capability = { data: true, error: null }, result = { data: { session: null }, error: null }) {
  const calls = [];
  return { calls, client: {
    rpc: async name => { calls.push({ rpc: name }); return capability; },
    auth: { signUp: async input => { calls.push(input); return result; } },
  } };
}
test('blank signup does not invent a number or send xx as a chosen name', async t => {
  setConfirmationUrl(t, undefined);
  const { client, calls } = fixture();
  assert.deepEqual(await registerAccount(client, '  ', ' qa@example.com ', ' password '), { error: null, needsEmailConfirmation: true });
  assert.deepEqual(calls, [{ rpc: 'account_numbers_enabled' }, { email: 'qa@example.com', password: ' password ', options: { data: {} } }]);
});
test('signup passes the configured HTTPS confirmation page to Auth without changing profile data', async t => {
  const redirect = 'https://verify.example.invalid/email-confirmed.html';
  setConfirmationUrl(t, ' ' + redirect + ' ');
  const { client, calls } = fixture();
  const result = await registerAccount(client, '', 'qa@example.com', 'password');
  assert.equal(result.needsEmailConfirmation, true);
  assert.deepEqual(calls[1].options, { emailRedirectTo: redirect, data: {} });
});
test('an invalid confirmation address stops signup before Auth creates a user', async t => {
  setConfirmationUrl(t, 'http://verify.example.invalid/email-confirmed.html');
  const { client, calls } = fixture();
  const result = await registerAccount(client, '', 'qa@example.com', 'password');
  assert.match(result.error, /验证回跳地址/);
  assert.deepEqual(calls, [{ rpc: 'account_numbers_enabled' }]);
});
test('custom names remain independent of account allocation', async () => {
  for (const name of ['momo', 'xx', 'xx_7654321', '自选名称']) {
    const { client, calls } = fixture();
    await registerAccount(client, ` ${name} `, 'qa@example.com', 'password');
    assert.deepEqual(calls[1].options.data, { display_name: name });
  }
});
test('unactivated or failed numbering never submits a partial registration', async () => {
  for (const capability of [{ data: null, error: { code: 'PGRST202' } }, { data: null, error: { code: '42883' } }, { data: false, error: null }, { data: null, error: { code: '42501' } }]) {
    const { client, calls } = fixture(capability);
    assert.ok((await registerAccount(client, '', 'qa@example.com', 'password')).error);
    assert.equal(calls.length, 1);
  }
});
test('signup localizes Auth failures without exposing server text and distinguishes confirmed sessions', async () => {
  const denied = fixture(undefined, { data: { session: null }, error: { message: 'Local Auth denial' } });
  assert.deepEqual(await registerAccount(denied.client, '', 'qa@example.com', 'password'), { error: '暂时无法注册，请稍后重试；如已有账户，请尝试登录。', needsEmailConfirmation: false });
  const confirmed = fixture(undefined, { data: { session: { user: { id: 'local-only' } } }, error: null });
  assert.deepEqual(await registerAccount(confirmed.client, '', 'qa@example.com', 'password'), { error: null, needsEmailConfirmation: false });
});
test('preset signup preflights activation and sends only the selected allowlisted cosmetic metadata',async()=>{
 const {client,calls}=fixture();
 await registerAccount(client,' 昵称 ','qa@example.com','password','ray-v1');
 assert.deepEqual(calls.slice(0,2),[{rpc:'profile_avatar_presets_enabled'},{rpc:'account_numbers_enabled'}]);
 assert.deepEqual(calls[2].options.data,{display_name:'昵称',avatar_preset:'ray-v1',avatar_setup_requested:true});
 assert.equal(Object.keys(calls[2].options.data).some(key=>/image|photo|uri|file|account_number/.test(key)),false);
});
test('invalid or unavailable preset service never creates a partially promised signup',async()=>{
 const invalid=fixture();assert.ok((await registerAccount(invalid.client,'','qa@example.com','password','bad-id')).error);assert.equal(invalid.calls.length,0);
 for(const capability of [{data:false,error:null},{data:null,error:{code:'PGRST202'}},{data:null,error:{code:'42501'}}]){
  const {client,calls}=fixture(capability);assert.ok((await registerAccount(client,'','qa@example.com','password','whale-v1')).error);assert.equal(calls.length,1);
 }
});
