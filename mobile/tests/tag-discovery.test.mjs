import assert from 'node:assert/strict';
import test from 'node:test';
import { recommendTags, activeTagQuery, insertSuggestedTag } from '../src/utils/tag-recommendations.ts';
import { metricCount, parsePopularTopics, startQualifiedView, VIEW_DWELL_MS } from '../src/utils/discovery-metrics.ts';
import { bodyTagLabels, prepareBodyTags } from '../src/utils/body-tags.ts';
import { readSavedDraft } from '../src/utils/saved-drafts.ts';
import { emptyPublishDraft } from '../src/utils/publish-draft.ts';
const tags = ['Amazon', '海外仓', '物流', '退货处理', 'Shopify', '招聘', '寻求合作', '其它'].map((label, i) => ({ id: `d0000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`, label }));
const turn = () => new Promise(resolve => setImmediate(resolve));
test('rule suggestions prefer exact content then aliases, never invent tags or AI provenance', () => {
  const result = recommendTags({ title: 'Amazon退货处理', body: 'FBA退货怎么办', tags });
  assert.ok(result.slice(0, 2).some(tag => tag.label === 'Amazon'));
  assert.ok(result.some(tag => tag.label === '退货处理'));
  assert.ok(result.every(tag => tag.source === 'rules-v1' && tags.some(candidate => candidate.id === tag.id)));
  assert.deepEqual(recommendTags({ title: '普通的一天', body: '没有相关内容', tags }), []);
});
test('case/fullwidth/boundaries, inactive tags and duplicate labels are handled deterministically', () => {
  assert.deepEqual(recommendTags({ title: 'amazonian', body: '', tags }), []);
  assert.equal(recommendTags({ title: 'ＡＭＡＺＯＮ', body: '', tags }).length, 1);
  const choices = [...tags, { id: 'duplicate', label: 'amazon' }, { id: 'inactive', label: '退货', isActive: false }];
  assert.equal(recommendTags({ title: 'amazon 退货', body: '', tags: choices }).filter(tag => tag.label.toLowerCase() === 'amazon').length, 1);
  assert.ok(!recommendTags({ title: '退货', body: '', tags: choices }).some(tag => tag.id === 'inactive'));
});
test('existing curated ecommerce catalog supports warehouse/fulfillment and translated platform language', () => {
  const catalog = ['供应链', 'Walmart', 'DTC', '纽约'].map((label, i) => ({ id: String(i), label }));
  const result = recommendTags({ title: '沃尔玛海外仓履约', body: '如何处理库存', tags: catalog });
  assert.deepEqual(new Set(result.map(tag => tag.label)), new Set(['供应链', 'Walmart']));
  assert.ok(!result.some(tag => tag.label === 'DTC'));
});
test('URLs, code, bound references, explicit tags and intent are not recommendation bait', () => {
  const body = 'https://amazon.test/x `海外仓` ```\nShopify\n```';
  assert.deepEqual(recommendTags({ title: '', body, tags }), []);
  assert.deepEqual(recommendTags({ title: '招聘 寻求合作 其它', body: '', tags }), []);
  assert.ok(!recommendTags({ title: 'Amazon', body: '#amazon ', tags }).some(tag => tag.label === 'Amazon'));
  assert.deepEqual(recommendTags({ title: '', body: '@Amazon', tags, references: [{ start: 0, end: 7, label: '@Amazon', kind: 'person', id: tags[0].id }] }), []);
});
test('active # completion excludes URL fragments, code and invalid cursors', () => {
  assert.deepEqual(activeTagQuery('正文 #Ama', 7), { query: 'Ama', start: 3, end: 7 });
  assert.equal(activeTagQuery('https://test/#Ama', 17), null);
  assert.equal(activeTagQuery('`#Ama', 5), null);
  assert.equal(activeTagQuery('```\n#Ama', 8), null);
  assert.equal(activeTagQuery(' #Ama ', 6), null);
  assert.equal(activeTagQuery(' #Ama', 100), null);
});
test('completion replaces the token at the cursor, preserves suffix, and works at five-tag boundary', () => {
  const body = '#一 #二 #三 #四 #Ama 后文';
  const cursor = body.indexOf(' 后文');
  const result = insertSuggestedTag(body, [], 'Amazon', { start: cursor, end: cursor }, ['Amazon']);
  assert.equal(result.text, '#一 #二 #三 #四 #Amazon  后文');
  assert.equal(bodyTagLabels(result.text, ['Amazon']).length, 5);
  assert.equal(insertSuggestedTag('#Amazon', [], 'Amazon', { start: 7, end: 7 }, ['Amazon']).text, '#Amazon ');
});
test('intent remains explicit and manual labels retain their existing canonical write path', () => {
  const result = insertSuggestedTag('正文', [], 'TikTok Shop', { start: 2, end: 2 }, []);
  const canonical = { id: tags[0].id, label: 'TikTok Shop' };
  assert.deepEqual(prepareBodyTags(result.text, [canonical]), { tagIds: [canonical.id], customLabels: [] });
  assert.throws(() => insertSuggestedTag('#一 #二 #三 #四 #五 ', [], '新标签', { start: 15, end: 15 }, []), /5/);
  assert.throws(() => insertSuggestedTag('#Amazon ', [], 'amazon', { start: 8, end: 8 }, ['Amazon']), /已包含/);
});
test('selected spaced labels survive explicit draft save/restore without becoming automatic tags', () => {
  const record = { version: 1, id: 'draft-test-123', ownerId: 'owner', mode: 'post', updatedAt: '2026-11-10T12:00:00Z', form: { ...emptyPublishDraft(), body: '正文 #TikTok Shop ', tagHints: ['TikTok Shop'] } };
  const restored = readSavedDraft(JSON.parse(JSON.stringify(record)), 'owner');
  assert.deepEqual(prepareBodyTags(restored.form.body, [], [], restored.form.tagHints).customLabels, ['TikTok Shop']);
  assert.deepEqual(prepareBodyTags('正文已删标签', [], [], restored.form.tagHints).customLabels, []);
  assert.throws(() => readSavedDraft({ ...record, form: { ...record.form, tagHints: ['#invalid'] } }, 'owner'));
});
test('choosing a completion in the middle replaces the complete token, not just its prefix', () => {
  const result = insertSuggestedTag('正文 #Amazon 结尾', [], 'Amazon', { start: 6, end: 6 }, ['Amazon']);
  assert.equal(result.text, '正文 #Amazon  结尾');
  assert.equal(bodyTagLabels(result.text).length, 1);
});
test('insertions preserve unrelated person/post UUID references and enforce text bounds', () => {
  const body = '@同行 正文';
  const reference = { start: 0, end: 3, label: '@同行', kind: 'person', id: tags[0].id };
  const result = insertSuggestedTag(body, [reference], 'Amazon', { start: body.length, end: body.length }, []);
  assert.deepEqual(result.references, [reference]);
  assert.throws(() => insertSuggestedTag('字'.repeat(30000), [], 'Amazon', { start: 30000, end: 30000 }, []), /30000/);
});
test('metrics distinguish malformed/missing from real zero, reject unsafe values', () => {
  assert.equal(metricCount('0'), 0);
  for (const value of [null, '', -1, true, 'Infinity', 1.2, '9007199254740992', {}]) assert.throws(() => metricCount(value));
  assert.deepEqual(parsePopularTopics([]), []);
  assert.deepEqual(parsePopularTopics([{ label: '海外仓', post_count: '3', author_count: '2' }]), [{ label: '海外仓', posts: 3, authors: 2 }]);
  assert.throws(() => parsePopularTopics([{ label: '海外仓', post_count: 1, author_count: 2 }]));
  assert.throws(() => parsePopularTopics([{ label: 'Amazon', post_count: 1, author_count: 1 }, { label: 'amazon', post_count: 1, author_count: 1 }]));
});
test('qualified view waits after server ticket then confirms only once', async () => {
  let task, delay, sent = 0;
  startQualifiedView({ begin: async () => 'ticket', confirm: async ticket => { assert.equal(ticket, 'ticket'); sent++; }, schedule: (callback, ms) => { task = callback; delay = ms; return 1; } });
  await turn(); assert.equal(sent, 0); assert.equal(delay, VIEW_DWELL_MS);
  task(); await turn(); assert.equal(sent, 1);
});
test('blur/account disposal cancels waiting and ignores late begin responses', async () => {
  let resolve, scheduled = 0, sent = 0;
  const stop = startQualifiedView({ begin: () => new Promise(done => resolve = done), confirm: async () => sent++, schedule: () => scheduled++ });
  stop(); resolve('late'); await turn(); assert.equal(scheduled, 0); assert.equal(sent, 0);
  let task, cancelled;
  const stopTimer = startQualifiedView({ begin: async () => 'ticket', confirm: async () => sent++, schedule: callback => { task = callback; return 9; }, cancel: timer => cancelled = timer });
  await turn(); stopTimer(); task(); await turn(); assert.equal(cancelled, 9); assert.equal(sent, 0);
});
test('ineligible views do not schedule and failed confirms never auto-retry', async () => {
  let scheduled = 0;
  startQualifiedView({ begin: async () => null, confirm: async () => assert.fail(), schedule: () => scheduled++ });
  await turn(); assert.equal(scheduled, 0);
  let task, attempts = 0, errors = 0;
  startQualifiedView({ begin: async () => 'ticket', confirm: async () => { attempts++; throw Error('uncertain'); }, onError: () => errors++, schedule: callback => { task = callback; return 1; } });
  await turn(); task(); await turn(); assert.equal(attempts, 1); assert.equal(errors, 1);
});
