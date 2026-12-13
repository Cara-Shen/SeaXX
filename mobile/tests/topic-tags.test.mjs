import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeTag, POST_INTENT_LABELS, prepareTagSelection } from '../src/utils/topic-tags.ts';
import { bodyTagLabels, prepareBodyTags } from '../src/utils/body-tags.ts';
import { hasUnsavedPostEdit, sameTaxonomy } from '../src/utils/post-edit.ts';
import { emptyPublishDraft, hasPublishDraft } from '../src/utils/publish-draft.ts';

const id = 'd0000000-0000-4000-8000-000000000001';

test('ordinary-post intent labels are optional body tags, removed by editing the body', () => {
  assert.deepEqual(POST_INTENT_LABELS, ['招聘', '寻求合作']);
  assert.deepEqual(prepareBodyTags('正在招聘，也想认识合作伙伴'), { tagIds: [], customLabels: [] });
  assert.deepEqual(prepareBodyTags('#招聘 #寻求合作').customLabels, ['招聘', '寻求合作']);
  assert.deepEqual(prepareBodyTags('#寻求合作').customLabels, ['寻求合作']);
});
test('body intent labels reuse existing IDs and deduplicate explicit occurrences', () => {
  const tags = [{ id, label: '招聘' }];
  assert.deepEqual(prepareBodyTags('#招聘 #招聘', tags), { tagIds: [id], customLabels: [] });
  assert.deepEqual(prepareBodyTags('#运营', tags), { tagIds: [], customLabels: ['运营'] });
});
test('body intent labels share the five-tag limit and can be removed without hidden selection state', () => {
  assert.throws(() => prepareBodyTags('#一 #二 #三 #四 #五 #招聘'), /最多添加 5/);
  assert.equal(prepareBodyTags('#一 #二 #三 #四').customLabels.length, 4);
});
test('custom tags normalize hashes/full-width characters and retain readable labels', () => {
  assert.equal(normalizeTag(' ＃＃出海交流 '), '出海交流');
  assert.equal(normalizeTag('#TikTok   Shop'), 'TikTok Shop');
  for (const invalid of ['#', 'x'.repeat(31), 'https://test', '标签\n换行', '<script>', '🙂']) assert.throws(() => normalizeTag(invalid));
});
test('selection deduplicates case variants and pending tags, and resolves existing labels', () => {
  assert.deepEqual(prepareTagSelection([], ['#出海交流', '出海交流', 'dtc'], '#DTC'), { tagIds: [], customLabels: ['出海交流', 'dtc'] });
  assert.deepEqual(prepareTagSelection([id], [], '#SHOPIFY', [{ id, label: 'Shopify' }]), { tagIds: [id], customLabels: [] });
});
test('five-tag limit includes custom and pending labels; invalid IDs fail before writes', () => {
  assert.throws(() => prepareTagSelection([id], ['一', '二', '三', '四'], '#五'));
  assert.throws(() => prepareTagSelection(['not-an-id'], []));
  assert.equal(prepareTagSelection([], ['其它']).customLabels[0], '其它');
});
test('body hashtags exclude URLs, code and Markdown headings, and reject overlong labels', () => {
  assert.deepEqual(bodyTagLabels('一起交流 #出海交流，＃Shopify #出海交流\n# 标题 https://x.test/#fragment `#code`'), ['出海交流', 'Shopify']);
  assert.throws(() => bodyTagLabels('#' + 'x'.repeat(31)), /1–30/);
});
test('legacy custom and pending tag fields remain isolated and participate in dirty checks', () => {
  const post = { ...emptyPublishDraft(), customLabels: ['出海交流'], tagInput: '#其它' };
  const event = emptyPublishDraft();
  assert.equal(hasPublishDraft(post, ''), true);
  assert.equal(hasPublishDraft({ ...event, tagInput: '#' }, ''), true);
  assert.deepEqual(event.customLabels, []);
});
test('editor custom labels participate in unsaved detection without mutating saved tags', () => {
  const taxonomy = { topicCode: 'marketing_growth', tagIds: [id] };
  assert.equal(sameTaxonomy(taxonomy, { ...taxonomy, customLabels: [] }), true);
  assert.equal(sameTaxonomy(taxonomy, { ...taxonomy, customLabels: ['其它'] }), false);
  assert.equal(hasUnsavedPostEdit({ title: '标题', body: '正文', taxonomy }, { title: '标题', body: '正文', taxonomy: { ...taxonomy, customLabels: ['出海'] } }), true);
});
