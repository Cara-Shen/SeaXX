import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

function fixture(response = { data: null, error: null }, configured = true) {
  const calls = [];
  const client = { from(table) {
    calls.push(['from', table]);
    return { select(columns) { calls.push(['select', columns]); return this; },
      eq(column, value) { calls.push(['eq', column, value]); return this; },
      maybeSingle() { calls.push(['maybeSingle']); return Promise.resolve(response); } };
  } };
  const source = readFileSync(new URL('../src/data/social-repository.ts', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(name => name === './supabase' ? { supabase: configured ? client : null } : {}, module, module.exports);
  return { repository: module.exports.socialRepository, calls };
}

test('Person follow reads only the exact current actor/target pair, without post dependencies', async () => {
  const { repository, calls } = fixture({ data: { following_id: 'peer' }, error: null });
  assert.deepEqual(await repository.readFollowing('peer', 'owner'), { available: true, following: true });
  assert.deepEqual(calls, [['from', 'profile_follows'], ['select', 'following_id'], ['eq', 'follower_id', 'owner'], ['eq', 'following_id', 'peer'], ['maybeSingle']]);
});

test('Person follow guests/self perform no private reads or writes', async () => {
  const { repository, calls } = fixture();
  assert.deepEqual(await repository.readFollowing('peer'), { available: true, following: false });
  assert.deepEqual(await repository.readFollowing('owner', 'owner'), { available: true, following: false });
  assert.deepEqual(calls, []);
});

test('Person follow confirms absent state; missing service is not a confirmed absence', async () => {
  assert.deepEqual(await fixture().repository.readFollowing('peer', 'owner'), { available: true, following: false });
  for (const code of ['42P01', 'PGRST205']) {
    assert.deepEqual(await fixture({ data: null, error: { code } }).repository.readFollowing('peer', 'owner'), { available: false, following: false });
  }
  const absent = fixture(undefined, false);
  assert.deepEqual(await absent.repository.readFollowing('peer', 'owner'), { available: false, following: false });
  assert.deepEqual(absent.calls, []);
});

test('Person follow read errors and mismatched rows cannot masquerade as unfollowed', async () => {
  await assert.rejects(fixture({ data: null, error: { code: '42501' } }).repository.readFollowing('peer', 'owner'), /关注状态加载失败/);
  await assert.rejects(fixture({ data: { following_id: 'other' }, error: null }).repository.readFollowing('peer', 'owner'), /关注状态加载失败/);
});
