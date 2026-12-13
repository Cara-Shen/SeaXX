import assert from 'node:assert/strict';
import test from 'node:test';
import { hashtagSegments, missingPostLabels, normalizedRegion, postLabels, postTimeLabel, sameRegion } from '../src/utils/post-presentation.ts';

test('post labels use explicit tags only, without adding internal topics or types', () => {
  assert.deepEqual(postLabels({ topic: 'Shopify', tags: ['#shopify', '其它', '其它'] }), ['shopify', '其它']);
  assert.deepEqual(postLabels({ topic: '未分类' }), []);
});
test('explicit recruitment/cooperation tags precede other tags, without inferring intent', () => {
  assert.deepEqual(postLabels({ topic: '平台与电商渠道', tags: ['Shopify', '招聘', '寻求合作', '#招聘'] }), ['招聘', '寻求合作', 'Shopify']);
  assert.deepEqual(postLabels({ topic: '招聘与团队', tags: ['运营'] }), ['运营']);
  assert.deepEqual(missingPostLabels({ topic: '营销与增长', tags: ['招聘', '寻求合作'] }, '我们在 #招聘'), ['寻求合作']);
});
test('body hashtags preserve text, punctuation and newlines exactly', () => {
  const text = '内容\n#出海交流，#Amazon #其它。';
  const parts = hashtagSegments(text);
  assert.equal(parts.map((part) => part.text).join(''), text);
  assert.deepEqual(parts.filter((part) => part.tag).map((part) => part.tag), ['出海交流', 'Amazon', '其它']);
});
test('canonical tags containing spaces render as one hashtag', () => {
  const parts = hashtagSegments('看看 #TikTok Shop 的机会', ['TikTok Shop']);
  assert.equal(parts.find((part) => part.tag)?.tag, 'TikTok Shop');
});
test('full-width hash remains intact and canonical duplicates are omitted', () => {
  const post = { topic: '出海', tags: ['Shopify', '其它'] };
  assert.deepEqual(missingPostLabels(post, '＃出海 #shopify'), ['其它']);
});
test('email fragments, URL anchors, oversized or partial words are not hashtags', () => {
  const text = 'https://example.com/#anchor mail#abc #中文'.padEnd(0) + '字'.repeat(31);
  assert.equal(hashtagSegments(text).some((part) => part.tag), false);
});
test('regex punctuation in known labels is escaped safely', () => {
  assert.equal(hashtagSegments('#A+B', ['A+B']).find((part) => part.tag)?.tag, 'A+B');
});
test('region matching is exact after whitespace/case normalization, never broad country matching', () => {
  assert.equal(normalizedRegion('  Los   Angeles, CA '), 'los angeles, ca');
  assert.equal(sameRegion('Los Angeles, CA', 'los  angeles, ca'), true);
  assert.equal(sameRegion('Los Angeles, CA', 'California'), false);
  assert.equal(sameRegion('', ''), false);
  assert.equal(sameRegion(undefined, 'Los Angeles, CA'), false);
});
test('published/edit time labels tolerate publication-trigger timestamp noise', () => {
  const published = '2026-10-08T12:00:00Z';
  assert.match(postTimeLabel(published, '2026-10-08T12:00:01Z'), /^发布于 /);
  assert.match(postTimeLabel(published, '2026-10-08T12:02:00Z'), /^编辑于 /);
  assert.equal(postTimeLabel(undefined, undefined, '昨天'), '昨天');
  assert.equal(postTimeLabel('invalid', undefined, '未知'), '未知');
});
