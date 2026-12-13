import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { confirmPostReport, createPostReportIntent, postReportUnconfirmed, postReportsUnavailable, postReportStatusLabels } from '../src/utils/post-report.ts';

const require = createRequire(import.meta.url);
const owner = '11111111-1111-4111-8111-111111111111', post = '22222222-2222-4222-8222-222222222222', id = '33333333-3333-4333-8333-333333333333';
const intent = { id, reason: '具体问题\n第二行' };
const receipt = { id, reporter_id: owner, post_id: post, reason_code: 'community_post', details: intent.reason, status: 'submitted', created_at: '2026-10-11T12:00:00Z' };
test('a newly submitted report is collected, not represented as an existing staffed adjudication queue',()=>{
 assert.equal(postReportStatusLabels.submitted,'已收集');assert.doesNotMatch(postReportStatusLabels.submitted,/人工|审核|判定/);
});
function fixture(responses, configured = true) {
  const calls = [];
  const source = readFileSync(new URL('../src/data/post-report-repository.ts', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  const dependency = name => {
    if (name === './supabase') return { supabase: configured ? { rpc(name, params) {
      calls.push({ name, params });
      return { retry(value) { assert.equal(value, false); return this; }, abortSignal(signal) { assert.equal(signal.aborted, false); return this; }, then(yes, no) {
        const result = responses.shift();
        return (result instanceof Error ? Promise.reject(result) : Promise.resolve(result)).then(yes, no);
      } };
    } } : null };
    if (name.startsWith('@/utils/')) return require('../src/utils/' + name.slice('@/utils/'.length) + '.ts');
    throw Error('Unexpected dependency: ' + name);
  };
  new Function('require', 'module', 'exports', compiled)(dependency, module, module.exports);
  return { repository: module.exports.postReportRepository, calls };
}
test('report reason validates before token creation and captures immutable trimmed intent', () => {
  let tokens = 0;
  const state = createPostReportIntent(() => { tokens++; return id; });
  assert.throws(() => state.capture('  '), /1–500/);
  assert.throws(() => state.capture('🐟'.repeat(501)), /1–500/);
  assert.equal(tokens, 0);
  const pending = state.capture(' 具体问题\n第二行 ');
  assert.equal(pending.reason, intent.reason); assert.equal(Object.isFrozen(pending), true);
  assert.equal(state.capture(intent.reason), pending); assert.equal(tokens, 1);
  assert.throws(() => state.capture('不同原因'), /不能修改/);
  assert.equal(state.pending, pending);
});
test('report confirmation requires exact owner/post/id/reason/type and valid status/time', () => {
  assert.deepEqual(confirmPostReport(receipt, owner, post, intent), { id, status: 'submitted', createdAt: receipt.created_at });
  for (const changes of [{ id: post }, { reporter_id: post }, { post_id: owner }, { reason_code: 'other' }, { details: 'changed' }, { status: 'invented' }, { created_at: 'invalid' }]) {
    assert.throws(() => confirmPostReport({ ...receipt, ...changes }, owner, post, intent), /尚未确认/);
  }
  for (const value of [null, undefined, [], {}]) assert.throws(() => confirmPostReport(value, owner, post, intent));
  assert.equal(confirmPostReport({ ...receipt, status: 'reviewing' }, owner, post, intent).status, 'reviewing');
});
test('report service distinguishes unavailable migration from failed reads', async () => {
  const state = fixture([{ data: null, error: { code: 'PGRST202' } }, { data: null, error: { code: '42501' } }, new Error('private upstream error'), { data: true, error: null }]);
  assert.equal(await state.repository.enabled(), false);
  await assert.rejects(state.repository.enabled(), /无法检查/);
  await assert.rejects(state.repository.enabled(), /无法检查/);
  assert.equal(await state.repository.enabled(), true);
});
test('report writes use one checked RPC without trusting a client-supplied status/actor', async () => {
  const state = fixture([{ data: receipt, error: null }]);
  assert.equal((await state.repository.submit(owner, post, intent)).id, id);
  assert.deepEqual(state.calls, [{ name: 'submit_post_report', params: { p_post_id: post, p_report_id: id, p_reason: intent.reason } }]);
});
test('report malformed identities and reasons stop before transport', async () => {
  const state = fixture([]);
  for (const values of [['bad', post, intent], [owner, 'bad', intent], [owner, post, { ...intent, id: 'bad' }], [owner, post, { ...intent, reason: '  ' }], [owner, post, { ...intent, reason: 'x'.repeat(501) }]]) {
    await assert.rejects(state.repository.submit(...values));
  }
  assert.equal(state.calls.length, 0);
});
test('report response loss never automatically retries; deliberate retry keeps the exact ID/body', async () => {
  const state = fixture([new Error('lost'), { data: receipt, error: null }]);
  await assert.rejects(state.repository.submit(owner, post, intent), { message: postReportUnconfirmed });
  assert.equal(state.calls.length, 1);
  await state.repository.submit(owner, post, intent);
  assert.deepEqual(state.calls[0], state.calls[1]);
});
test('report read confirmation only reads the exact receipt and accepts an explicit missing result', async () => {
  const state = fixture([{ data: null, error: null }, { data: receipt, error: null }]);
  assert.equal(await state.repository.read(owner, post, intent), null);
  assert.equal((await state.repository.read(owner, post, intent)).id, id);
  assert.deepEqual(state.calls, Array(2).fill({ name: 'read_post_report', params: { p_report_id: id } }));
});
test('report failed or malformed reads cannot become a missing receipt or successful confirmation', async () => {
  const state = fixture([{ data: null, error: { code: '42501' } }, { data: undefined, error: null }, { data: { ...receipt, reporter_id: post }, error: null }]);
  for (let n = 0; n < 3; n++) await assert.rejects(state.repository.read(owner, post, intent), /尚未确认/);
});
test('missing report RPCs give an unavailable message without changing to direct table inserts', async () => {
  const state = fixture([{ data: null, error: { code: 'PGRST202' } }]);
  await assert.rejects(state.repository.submit(owner, post, intent), { message: postReportsUnavailable });
  assert.equal(state.calls.length, 1);
});
test('unconfigured report service never attempts a write', async () => {
  const state = fixture([], false);
  assert.equal(await state.repository.enabled(), false);
  await assert.rejects(state.repository.submit(owner, post, intent), { message: postReportsUnavailable });
  assert.deepEqual(state.calls, []);
});
