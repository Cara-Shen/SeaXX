import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import { buildActivityInboxSql } from '../scripts/activity-inbox-sql.mjs';
function fixture(response) {
  const calls = [], module = { exports: {} };
  const compiled = ts.transpileModule(readFileSync(new URL('../src/data/activity-repository.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  new Function('require', 'module', 'exports', compiled)(() => ({ supabase: { rpc: async (...args) => { calls.push(args); return typeof response === 'function' ? response(...args) : response; } } }), module, module.exports);
  return { ...module.exports, calls };
}
const row = { item_key: 'post_save:1', category: 'appreciation', kind: 'post_save', post_id: '51111111-1111-4111-8111-111111111111', comment_id: null, title: '帖子', body: null, actor_name: null, quantity: '2', occurred_at: '2026-10-15T10:00:00Z' };
test('activity reads derive owner in server and page by exact timestamp/key only', async () => {
  const { activityRepository, calls } = fixture({ data: [row], error: null });
  const entries = await activityRepository.list('appreciation', { at: row.occurred_at, key: row.item_key });
  assert.equal(entries[0].quantity, 2);
  assert.deepEqual(calls, [['activity_inbox', { p_category: 'appreciation', p_before_at: row.occurred_at, p_before_key: row.item_key }]]);
});
test('activity missing service is unknown, permission errors are not empty success', async () => {
  assert.equal(await fixture({ error: { code: 'PGRST202' } }).activityRepository.list('appreciation'), null);
  await assert.rejects(fixture({ error: { code: '42501' } }).activityRepository.list('appreciation'), /失败/);
  assert.equal(await fixture({ error: { code: 'PGRST202' } }).activityRepository.summary(), null);
});
test('activity parser limits categories, IDs, quantities and types; strips noncomment identity', () => {
  const { parseActivityItems, activityCategory } = fixture({});
  assert.equal(activityCategory('unknown'), null);
  assert.equal(parseActivityItems([{ ...row, actor_name: 'must not show' }], 'appreciation')[0].actor_name, null);
  for (const changed of [{ category: 'followers' }, { post_id: 'not-a-post' }, { quantity: -1 }, { occurred_at: 'bad' }, { kind: 'unknown' }, { title: {} }]) {
    assert.throws(() => parseActivityItems([{ ...row, ...changed }], 'appreciation'), /确认/);
  }
  assert.throws(() => parseActivityItems(Array(31).fill(row), 'appreciation'));
});
test('summary shows confirmed dates, not invented unread values', async () => {
  assert.deepEqual(await fixture({ data: {}, error: null }).activityRepository.summary(), {});
  assert.deepEqual(await fixture({ data: { appreciation: { latest_at: row.occurred_at } } }).activityRepository.summary(), { appreciation: row.occurred_at });
  await assert.rejects(fixture({ data: { followers: { latest_at: 'bad' } } }).activityRepository.summary());
});
test('discussion accepts identity-bound post mentions without exposing private interaction identities', async () => {
  const state = fixture({ data: [{ ...row, category: 'discussion', kind: 'mention', actor_name: '公开作者', body: null, quantity: 1 }], error: null });
  const [item] = await state.activityRepository.list('discussion');
  assert.equal(item.kind, 'mention'); assert.equal(item.actor_name, '公开作者'); assert.equal(item.body, null);
  assert.equal(state.calls[0][0], 'activity_inbox_v2');
});
test('only missing activity v2 falls back to legacy; transport and permission errors remain visible', async () => {
  const state = fixture(name => name.endsWith('_v2') ? { error: { code: 'PGRST202' } } : { data: [], error: null });
  assert.deepEqual(await state.activityRepository.list('discussion'), []);
  assert.deepEqual(state.calls.map(call => call[0]), ['activity_inbox_v2', 'activity_inbox']);
  for (const code of ['42501', 'network']) {
    const failed = fixture({ error: { code } });
    await assert.rejects(failed.activityRepository.list('discussion')); assert.equal(failed.calls.length, 1);
    await assert.rejects(failed.activityRepository.summary()); assert.equal(failed.calls.length, 2);
  }
});
test('activation is fresh-only, preserves data/grants and contains no actual interaction writes', () => {
  const sql = buildActivityInboxSql();
  assert.match(sql, /repeatable read/); assert.match(sql, /Existing data changed/); assert.match(sql, /Existing schema or grants changed/);
  assert.match(sql, /do not replay/);
  assert.doesNotMatch(sql, /\b(insert into|update public\.|delete from|create table|create trigger)\b/i);
  assert.match(sql, /revoke all on function public.activity_inbox_rows\(\) from public,anon,authenticated/);
});
