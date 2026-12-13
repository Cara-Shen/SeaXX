import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

function fixture(result, configured = true) {
  const calls = [];
  const db = { from(table) { calls.push(table); return {
    select(fields) { calls.push(fields); return this; }, eq(key, id) { calls.push({ key, id }); return this; },
    async maybeSingle() { if (result instanceof Error) throw result; return result; },
  }; } };
  const source = readFileSync(new URL('../src/data/account-number-repository.ts', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const module = { exports: {} };
  new Function('module', 'exports', 'require', compiled)(module, module.exports, name => {
    assert.equal(name, './supabase'); return { supabase: configured ? db : null };
  });
  return { repository: module.exports.accountNumberRepository, calls };
}
test('account-number reads preserve leading zeros and select only the requested profile', async () => {
  const { repository, calls } = fixture({ data: { account_number: '0000002' }, error: null });
  assert.equal(await repository.get('local-owner'), '0000002');
  assert.deepEqual(calls, ['profiles', 'account_number', { key: 'id', id: 'local-owner' }]);
});
test('missing schema, unavailable identity or local fixture does not invent a number', async () => {
  for (const result of [{ data: null, error: { code: '42703' } }, { data: null, error: { code: 'PGRST204' } }, { data: null, error: null }]) {
    assert.equal(await fixture(result).repository.get('local-owner'), null);
  }
  assert.equal(await fixture({}, false).repository.get('local-owner'), null);
});
test('read failures and malformed values are not presented as confirmed identity', async () => {
  for (const value of ['123', 1234567, 'xx_1234567', '0000000', '12345678']) {
    await assert.rejects(fixture({ data: { account_number: value }, error: null }).repository.get('local-owner'));
  }
  await assert.rejects(fixture({ data: null, error: { code: '42501' } }).repository.get('local-owner'), /读取失败/);
  await assert.rejects(fixture(new Error('Local network failure')).repository.get('local-owner'), /network failure/);
});
