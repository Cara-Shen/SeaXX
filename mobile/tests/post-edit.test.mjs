import assert from 'node:assert/strict';
import test from 'node:test';
import { hasUnsavedPostEdit, preparePostEdit, sameTaxonomy } from '../src/utils/post-edit.ts';

const ids = Array.from({ length: 6 }, (_, index) => `d0000000-0000-4000-8000-00000000000${index + 1}`);

test('unsaved editing detects text changes and returning to the original removes the warning', () => {
  const original = { title: '有效标题', body: '正文\n第二行' };
  assert.equal(hasUnsavedPostEdit(original, { ...original }), false);
  assert.equal(hasUnsavedPostEdit(original, { ...original, title: '新标题内容' }), true);
  assert.equal(hasUnsavedPostEdit(original, { ...original, body: '正文' }), true);
  assert.equal(hasUnsavedPostEdit(original, { ...original, title: ' 有效标题 ', body: '正文\n第二行\n' }), false);
});

test('taxonomy loading does not mark an untouched editor dirty, but topic/tag changes do', () => {
  const text = { title: '有效标题', body: '正文' };
  const taxonomy = { topicCode: 'operations', tagIds: [ids[0], ids[1]] };
  assert.equal(hasUnsavedPostEdit(text, { ...text, taxonomy }), false);
  assert.equal(hasUnsavedPostEdit({ ...text, taxonomy }, { ...text, taxonomy: { ...taxonomy, tagIds: [ids[1], ids[0]] } }), false);
  assert.equal(hasUnsavedPostEdit({ ...text, taxonomy }, { ...text, taxonomy: { ...taxonomy, tagIds: [] } }), true);
  assert.equal(hasUnsavedPostEdit({ ...text, taxonomy }, { ...text, taxonomy: { ...taxonomy, topicCode: 'brands' } }), true);
});

test('post edit preserves a title/body-only save without inventing taxonomy', () => {
  assert.deepEqual(preparePostEdit(' 有效标题 ', ' 正文 '), { title: '有效标题', body: '正文', taxonomy: undefined });
});

test('post edit validates Unicode code points consistently with PostgreSQL lengths', () => {
  assert.throws(() => preparePostEdit('😀😀', 'body'));
  assert.equal(preparePostEdit('😀😀😀😀', 'body').title, '😀😀😀😀');
  assert.throws(() => preparePostEdit('有效标题', '  '));
  assert.throws(() => preparePostEdit('x'.repeat(161), 'body'));
});

test('taxonomy payload permits clearing tags and deduplicates selected IDs', () => {
  assert.deepEqual(preparePostEdit('有效标题', '正文', { topicCode: 'operations', tagIds: [] }).taxonomy, { topicCode: 'operations', tagIds: [] });
  assert.deepEqual(preparePostEdit('有效标题', '正文', { topicCode: 'operations', tagIds: [ids[0], ids[0]] }).taxonomy.tagIds, [ids[0]]);
});

test('invalid topic codes, IDs and more than five tags stop before persistence', () => {
  for (const taxonomy of [
    { topicCode: '', tagIds: [] }, { topicCode: 'not a topic', tagIds: [] },
    { topicCode: 'operations', tagIds: ['label-not-id'] }, { topicCode: 'operations', tagIds: ids },
  ]) assert.throws(() => preparePostEdit('有效标题', '正文', taxonomy));
});

test('taxonomy comparison ignores order and duplicates, detects genuine changes', () => {
  const original = { topicCode: 'operations', tagIds: ids.slice(0, 2) };
  assert.equal(sameTaxonomy(original, { topicCode: 'operations', tagIds: [ids[1], ids[0], ids[0]] }), true);
  assert.equal(sameTaxonomy(original, { topicCode: 'events', tagIds: original.tagIds }), false);
  assert.equal(sameTaxonomy(original, { topicCode: 'operations', tagIds: [] }), false);
  assert.deepEqual(original.tagIds, ids.slice(0, 2), 'comparison does not mutate saved metadata');
});
