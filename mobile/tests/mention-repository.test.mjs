import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import { buildPostMentionsSql } from '../scripts/post-mentions-activation-sql.mjs';

function fixture(respond) {
  const calls = [], module = { exports: {} };
  const compiled = ts.transpileModule(readFileSync(new URL('../src/data/mention-repository.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  new Function('require', 'module', 'exports', compiled)(name => name === './supabase' ? { supabase: { rpc: async (...args) => { calls.push(args); return respond(...args); } } } : { displayNameOrDefault: name => name || '社区用户' }, module, module.exports);
  return { repository: module.exports.mentionRepository, calls };
}
const person = { id: '12345678-1234-4123-8123-123456789012', display_name: '同行', role_title: null, region: '洛杉矶', mutual: true };
test('mention capability only confirms the paired protocol; missing is retryable and errors never downgrade', async () => {
  let response = { error: { code: 'PGRST202' } };
  const state = fixture(() => response);
  assert.equal(await state.repository.enabled(), false);
  response = { data: 'post-mentions-v1' };
  assert.equal(await state.repository.enabled(), true);
  assert.equal(await state.repository.enabled(), true);
  assert.equal(state.calls.length, 2);
  for (const response of [{ error: { code: '42501' } }, { data: 'unknown-version' }, { data: null }]) await assert.rejects(fixture(() => response).repository.enabled(), /确认/);
});
test('mention candidates retain stable identity and mutual order, reject malformed or excessive responses', async () => {
  const state = fixture(() => ({ data: [person] }));
  assert.deepEqual(await state.repository.candidates('同行'), [{ id: person.id, name: '同行', role: '', region: '洛杉矶', mutual: true }]);
  assert.deepEqual(state.calls, [['post_mention_candidates', { p_query: '同行' }]]);
  await assert.rejects(state.repository.candidates('a'.repeat(41))); assert.equal(state.calls.length, 1);
  for (const data of [null, Array(9).fill(person), [person, person], [{ ...person, id: 'bad' }], [{ ...person, mutual: 'true' }], [{ ...person, region: {} }]]) await assert.rejects(fixture(() => ({ data })).repository.candidates(''), /确认|失败/);
  await assert.rejects(fixture(() => ({ error: { code: '42501' } })).repository.candidates(''), /失败/);
});
test('mention activation preserves old security/data and leaves the new delivery table inaccessible to clients', () => {
  const sql = buildPostMentionsSql();
  for (const pattern of [/do not replay/, /Existing security or functions changed/, /Existing data changed/, /revoke all on public.post_mentions from public,anon,authenticated/, /on conflict\(post_id,recipient_id\) do nothing/, /set search_path=''/]) assert.match(sql, pattern);
  assert.doesNotMatch(sql, /create (?:or replace|trigger)|alter table public\.(?:posts|profiles)/i);
});
