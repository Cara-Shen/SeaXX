import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as masonry from '../src/utils/home-masonry.ts';
const { imagePreviewRatio, homeCoverRatio, homeColumns } = masonry;
const post = (id, extra = {}) => ({ id, title: '标题', author: 'xx', topic: '', type: '', excerpt: '', meta: '', ...extra });

test('uploaded photo previews retain ordinary source proportions with bounded extreme images', () => {
  for (const [w, h, ratio] of [[1200, 1600, 0.75], [1600, 1200, 4 / 3], [1920, 1080, 16 / 9], [1000, 1000, 1], [1, 9000, 2 / 3], [9000, 1, 16 / 9]]) assert.equal(imagePreviewRatio(w, h), ratio);
  for (const [w, h] of [[0, 10], [-1, 10], [10, NaN], [Infinity, 10], [undefined, undefined], [10, null]]) assert.equal(imagePreviewRatio(w, h), 1);
});
test('text covers stay square rather than acquiring arbitrary photo heights', () => {
  assert.equal(homeCoverRatio(post('g', { coverKind: 'generated', coverWidth: 100, coverHeight: 200 })), 1);
  assert.equal(homeCoverRatio(post('g', { coverUrl: 'photo', coverKind: 'generated', coverWidth: 100, coverHeight: 200 })), 1);
  assert.equal(homeCoverRatio(post('p', { coverUrl: 'photo', coverKind: 'image', coverWidth: 1200, coverHeight: 1600 })), 0.75);
  assert.equal(homeCoverRatio(post('v', { coverUrl: 'poster', coverKind: 'video', coverWidth: 1920, coverHeight: 1080 })), 16 / 9);
});
test('two independent shortest-column stacks preserve each input exactly once without synchronized rows', () => {
  const items = [post('portrait', { coverUrl: 'one', coverWidth: 800, coverHeight: 1200 }), post('landscape', { coverUrl: 'two', coverWidth: 1600, coverHeight: 900 }), post('square'), post('next')];
  const [left, right] = homeColumns(items, 180);
  assert.deepEqual(left.map(p => p.id), ['portrait', 'next']);
  assert.deepEqual(right.map(p => p.id), ['landscape', 'square']);
  assert.equal(new Set([...left, ...right]).size, 4);
  assert.deepEqual(items.map(p => p.id), ['portrait', 'landscape', 'square', 'next']);
  assert.deepEqual(homeColumns(items.map(p => ({ ...p, likeCount: 10000 })), 180).map(c => c.map(p => p.id)), [left, right].map(c => c.map(p => p.id)));
});
test('empty, narrow, invalid and resized widths keep a deterministic complete layout', () => {
  assert.deepEqual(homeColumns([], 140), [[], []]);
  const items = Array.from({ length: 30 }, (_, i) => post(String(i), { title: i % 2 ? '较长的标题会最多显示两行不影响其他卡片' : '短题' }));
  for (const width of [146, 185, 294, NaN, 0]) {
    const result = homeColumns(items, width);
    assert.deepEqual(result, homeColumns(items, width));
    assert.equal(result.flat().length, 30); assert.equal(new Set(result.flat()).size, 30);
    assert.ok(result.every(c => c.length > 0));
  }
});
function coverFixture() {
  let state = null;
  const module = { exports: {} };
  const code = ts.transpileModule(readFileSync(new URL('../src/components/home-post-cover.tsx', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  new Function('require', 'module', 'exports', code)(name => {
    if (name === 'react') return { useState: () => [state, next => { state = next; }] };
    if (name === 'react/jsx-runtime') return { jsx: (type, props) => ({ type, props }) };
    if (name === '@/utils/home-masonry') return masonry;
    if (name === './product-ui') return { PostCover: 'PostCover' };
    throw Error(name);
  }, module, module.exports);
  return p => module.exports.HomePostCover({ post: p }).props;
}
test('missing photo metadata adapts on load, never inherits another URI or crashes text-only posts', () => {
  const render = coverFixture();
  assert.equal(render(post('text')).style.aspectRatio, 1);
  const p = post('photo', { coverUrl: 'first', coverKind: 'image' });
  const first = render(p); assert.equal(first.style.aspectRatio, 1);
  first.onImageLoad(1200, 1600);
  assert.equal(render(p).style.aspectRatio, 0.75);
  assert.equal(render({ ...p, coverUrl: 'changed' }).style.aspectRatio, 1);
  assert.equal(render(post('text')).style.aspectRatio, 1);
  assert.equal(render({ ...p, coverWidth: 1600, coverHeight: 900 }).style.aspectRatio, 16 / 9);
});
