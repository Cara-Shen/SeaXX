import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as metrics from '../src/utils/discovery-metrics.ts';
import * as tags from '../src/utils/topic-tags.ts';
const id = '20000000-0000-4000-8000-000000000001';
function fixture(response = { data: null, error: null }, configured = true) {
  const calls = [];
  const table = { select(value) { calls.push(['select', value]); return this; }, eq(...args) { calls.push(['eq', ...args]); return this; }, ilike(...args) { calls.push(['ilike', ...args]); return this; }, order() { return this; }, async limit(value) { calls.push(['limit', value]); return response; } };
  const db = { async rpc(...args) { calls.push(args); return response; }, from(name) { calls.push(['table', name]); return table; } };
  const source = ts.transpileModule(readFileSync(new URL('../src/data/discovery-repository.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', source)(name => name === './supabase' ? { supabase: configured ? db : null } : name.includes('discovery-metrics') ? metrics : tags, module, module.exports);
  return { repo: module.exports.discoveryRepository, calls };
}
test('discovery missing config/service is unknown, never fake empty heat or zero views', async () => {
  const noConfig = fixture({}, false);
  assert.equal(await noConfig.repo.popularTopics(), null);
  assert.equal(await noConfig.repo.viewCount(id), null);
  assert.equal(noConfig.calls.length, 0);
  const missing = fixture({ data: null, error: { code: 'PGRST202' } });
  assert.equal(await missing.repo.popularTopics(), null);
  assert.equal(await missing.repo.viewCount(id), null);
  assert.equal(await missing.repo.beginView(id), null);
});
test('public reads accept true zero and never initiate a view write', async () => {
  const f = fixture({ data: 0, error: null });
  assert.equal(await f.repo.viewCount(id), 0);
  assert.deepEqual(f.calls, [['discovery_post_views', { p_post_id: id }]]);
  const bad = fixture({ data: true, error: null });
  await assert.rejects(bad.repo.viewCount(id));
});
test('tag prefix search bounds and escapes wildcard input; no body is transmitted', async () => {
  const f = fixture({ data: [], error: null });
  assert.deepEqual(await f.repo.searchTags(''), []);
  assert.deepEqual(await f.repo.searchTags('bad%'), []);
  assert.equal(f.calls.length, 0);
  await f.repo.searchTags('a_b');
  assert.deepEqual(f.calls.find(call => call[0] === 'ilike'), ['ilike', 'label', 'a\\_b%']);
  assert.deepEqual(f.calls.find(call => call[0] === 'limit'), ['limit', 12]);
});
test('view begin validates opaque tickets; confirmation never retries an ambiguous write', async () => {
  const bad = fixture({ data: 'wrong', error: null });
  await assert.rejects(bad.repo.beginView(id));
  const f = fixture({ data: null, error: { code: 'network' } });
  await assert.rejects(f.repo.confirmView(id, id));
  assert.equal(f.calls.length, 1);
  assert.deepEqual(f.calls[0], ['discovery_confirm_view', { p_post_id: id, p_ticket: id }]);
});
test('malformed aggregates, non-visible targets and impossible topic totals stay distinct', async () => {
  assert.equal(await fixture().repo.viewCount(id), null);
  await assert.rejects(fixture({ data: [{ label: '仓储', post_count: 1, author_count: 3 }], error: null }).repo.popularTopics());
  await assert.rejects(fixture({ data: { post_count: 1, recent_posts: 3, recent_authors: 1 }, error: null }).repo.topicMetrics('仓储'));
  await assert.rejects(fixture({ data: null, error: { code: '42501' } }).repo.popularTopics());
});
