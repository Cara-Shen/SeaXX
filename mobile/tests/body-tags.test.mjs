import assert from 'node:assert/strict';
import test from 'node:test';
import { bodyTagLabels, bodyWithLegacyTags, prepareBodyTags } from '../src/utils/body-tags.ts';
import { hashtagSegments } from '../src/utils/post-presentation.ts';

const id = '11111111-1111-4111-8111-111111111111';
test('body hashtags recognize Chinese-adjacent/full-width tokens and deduplicate canonically', () => {
  assert.deepEqual(bodyTagLabels('想找同行#招聘，＃Shopify #shopify\n#寻求合作 #其它'), ['招聘', 'Shopify', '寻求合作', '其它']);
});
test('URL anchors, code and Markdown headings never become stored tags', () => {
  assert.deepEqual(bodyTagLabels('https://x.test/#anchor www.x.test/#a `#code`\n```\n#code2\n```\n# 标题 ##标题 mail#abc #真实标签'), ['真实标签']);
});
test('body tags resolve known canonical IDs and keep custom labels for existing RPCs', () => {
  assert.deepEqual(prepareBodyTags('招聘正文 #招聘 #出海交流 #其它', [{ id, label: '招聘' }]), { tagIds: [id], customLabels: ['出海交流', '其它'] });
  assert.deepEqual(prepareBodyTags('没有标签也可以发布'), { tagIds: [], customLabels: [] });
});
test('existing safety limits fail explicitly instead of truncating tags', () => {
  assert.equal(prepareBodyTags('#一 #二 #三 #四 #五').customLabels.length, 5);
  assert.throws(() => prepareBodyTags('#一 #二 #三 #四 #五 #六'), /最多添加 5/);
  assert.throws(() => prepareBodyTags('#' + '字'.repeat(31)), /1–30/);
});
test('legacy tags are added only to the editable form, preserving original body and duplicates', () => {
  const body = '原文\n#shopify  ';
  assert.equal(bodyWithLegacyTags(body, ['Shopify', '招聘', '招聘']), body + '\n\n#招聘');
  assert.equal(bodyWithLegacyTags(body, ['Shopify']), body);
});
test('legacy canonical labels containing spaces remain one tag and stable ID', () => {
  const body = bodyWithLegacyTags('原文', ['TikTok Shop']);
  assert.deepEqual(prepareBodyTags(body, [{ id, label: 'TikTok Shop' }]), { tagIds: [id], customLabels: [] });
});
test('legacy loading remains editable when the body contains an overlong hashtag', () => {
  const body = '原文 #' + '字'.repeat(31);
  assert.equal(bodyWithLegacyTags(body, ['招聘']), body + '\n\n#招聘');
  assert.throws(() => prepareBodyTags(body), /1–30/);
  assert.deepEqual(prepareBodyTags('修正正文 #招聘', [{ id, label: '招聘' }]), { tagIds: [id], customLabels: [] });
});
test('reading and saving agree on adjacent tags without changing stored text', () => {
  const text = '看看#合作，\n#供应链';
  const segments = hashtagSegments(text);
  assert.equal(segments.map(segment => segment.text).join(''), text);
  assert.deepEqual(segments.filter(segment => segment.tag).map(segment => segment.tag), bodyTagLabels(text));
});
test('unreadable legacy associations retain distinct IDs and count toward safety bounds', () => {
  const secondId = '22222222-2222-4222-8222-222222222222';
  assert.deepEqual(prepareBodyTags('正文 #新标签', [], [id, secondId]), { tagIds: [id, secondId], customLabels: ['新标签'] });
  assert.throws(() => prepareBodyTags('#一 #二 #三 #四', [], [id, secondId]), /最多添加 5/);
});
