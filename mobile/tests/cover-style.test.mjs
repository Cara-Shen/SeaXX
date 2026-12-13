import assert from 'node:assert/strict';
import test from 'node:test';
import { coverStyles, isCoverStyle, resolveCoverStyle, coverTitle, coverTypography, prepareCoverText } from '../src/utils/cover-style.ts';
import { emptyPublishDraft, hasPublishDraft } from '../src/utils/publish-draft.ts';

test('four bounded cover choices validate without silently accepting arbitrary styles', () => {
  assert.deepEqual(coverStyles.map(s => s.id), ['paper', 'note', 'collage', 'pool']);
  for (const style of coverStyles) assert.equal(isCoverStyle(style.id), true);
  for (const value of [undefined, null, 'unknown', '', 0]) assert.equal(isCoverStyle(value), false);
});
test('automatic cover is deterministic across preview/feed and manual choice always wins', () => {
  const variants = new Set();
  for (let i = 0; i < 12; i++) {
    const title = coverTitle('真实的工作记录' + i);
    const style = resolveCoverStyle(undefined, title);
    assert.equal(style, resolveCoverStyle(null, title)); variants.add(style);
    assert.equal(resolveCoverStyle('pool', title), 'pool');
  }
  assert.equal(variants.size, 4);
});
test('cover composition bounds Unicode text without rewriting stored title/body', () => {
  const original = '  求助\n\n' + '😀'.repeat(100);
  const result = coverTitle(original);
  assert.equal(Array.from(result).length, 80);
  assert.equal(result.includes('\n'), false);
  assert.equal(result.includes('\uFFFD'), false);
  assert.equal(original.includes('\n\n'), true);
  assert.ok(coverTypography('短标题', 320).fontSize > coverTypography('长'.repeat(80), 320).fontSize);
  assert.ok(coverTypography('标题', 104).fontSize < coverTypography('标题', 320).fontSize);
});
test('style remains saved draft metadata, while each fresh standalone form starts on Auto', () => {
  const saved = { ...emptyPublishDraft(), coverStyle: 'collage' };
  assert.equal(hasPublishDraft(saved, ''), true);
  assert.equal(emptyPublishDraft().coverStyle, undefined);
  assert.equal(saved.coverStyle, 'collage');
});
test('independent cover copy validates Unicode without truncation or changing content', () => {
  assert.equal(prepareCoverText('  换个角度看出海  '), '换个角度看出海');
  assert.equal(prepareCoverText('😀'.repeat(80)), '😀'.repeat(80));
  for (const value of ['字'.repeat(81), '😀'.repeat(81), 17, {}]) assert.throws(() => prepareCoverText(value));
  assert.equal(prepareCoverText(' \n '), undefined);
  assert.equal(prepareCoverText(), undefined);
  const draft = { ...emptyPublishDraft(), coverText: '只写了封面' };
  assert.equal(hasPublishDraft(draft, ''), true);
  assert.equal(draft.title, ''); assert.equal(draft.body, ''); assert.equal(emptyPublishDraft().coverText, undefined);
});
