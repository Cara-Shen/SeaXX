import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as geometry from '../src/utils/image-edit.ts';
import { validatePostImageSelection } from '../src/utils/post-image.ts';
const { originalImageEdit, imageEditGeometry, imageEditPreview, moveImageCrop } = geometry;

test('original keeps the complete portrait or landscape and quarter turns swap axes', () => {
  assert.deepEqual(imageEditGeometry(1200, 800, originalImageEdit()).rect, { originX: 0, originY: 0, width: 1200, height: 800 });
  assert.deepEqual(imageEditGeometry(1200, 800, { ...originalImageEdit(), turns: 1 }).rotated, { width: 800, height: 1200 });
  assert.equal(imageEditGeometry(800, 1200, { ...originalImageEdit(), turns: 4 }).turns, 0);
});
test('square crop, zoom and drag stay inside the rotated source', () => {
  const edit = { ...originalImageEdit(), crop: 'square', zoom: 2 };
  assert.deepEqual(imageEditGeometry(1200, 800, edit).rect, { originX: 400, originY: 200, width: 400, height: 400 });
  const moved = moveImageCrop(1200, 800, edit, 10000, -10000, 0.5);
  assert.equal(moved.x, 0); assert.equal(moved.y, 1);
  assert.deepEqual(imageEditGeometry(1200, 800, moved).rect, { originX: 0, originY: 400, width: 400, height: 400 });
});
test('crop preview uses the same rect and uniform scale as actual processing', () => {
  const edit = { ...originalImageEdit(), crop: 'portrait', turns: 1, x: 0, y: 1 };
  const value = imageEditPreview(1200, 800, edit, 300, 400);
  assert.equal(value.width, 300); assert.equal(value.height, 399.75);
  assert.deepEqual(value.rect, { originX: 0, originY: 134, width: 800, height: 1066 });
});
test('invalid sizes reject and non-finite transform values are bounded', () => {
  for (const size of [0, -1, NaN, Infinity, 1.5]) assert.throws(() => imageEditGeometry(size, 100, originalImageEdit()), /尺寸/);
  assert.deepEqual(imageEditGeometry(1, 1, { turns: NaN, crop: 'square', zoom: Infinity, x: NaN, y: -4 }).rect, { originX: 0, originY: 0, width: 1, height: 1 });
  const edit = originalImageEdit(); assert.equal(moveImageCrop(1200, 800, edit, 20, 20, 1), edit);
});

const source = readFileSync(new URL('../src/data/image-edit.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
function fixture(fail = '') {
  const calls = [], module = { exports: {} };
  const context = { rotate: value => calls.push(['rotate', value]), crop: value => calls.push(['crop', value]),
    release: () => calls.push(['releaseContext']), renderAsync: async () => {
      if (fail === 'render') throw Error('local render failed');
      return { release: () => calls.push(['releaseImage']), saveAsync: async options => {
        calls.push(['save', options]); if (fail === 'save') throw Error('local save failed');
        return { uri: 'edited-local', width: 400, height: 400 };
      } };
    } };
  const dependency = name => {
    if (name === '@/utils/image-edit') return geometry;
    if (name === '@/utils/post-image') return { validatePostImageSelection };
    if (name === '@/data/image-edit-capability') return { canProcessPostImage: () => fail !== 'unlinked', imageEditUpdateMessage: '请更新开发版，原图仍保留' };
    if (name === 'expo-image-manipulator') {
      if (fail === 'missing') throw Error('missing native module');
      return { ImageManipulator: { manipulate: uri => { calls.push(['load', uri]); return context; } }, SaveFormat: { PNG: 'png' } };
    }
    throw Error('Unapproved dependency: ' + name);
  };
  new Function('require', 'module', 'exports', compiled)(dependency, module, module.exports);
  return { apply: module.exports.applyPostImageEdit, calls };
}
const original = { uri: 'original-local', width: 1200, height: 800, mimeType: 'image/jpeg', fileSize: 123 };
test('original and reset do not load a native module or recompress the source', async () => {
  const { apply, calls } = fixture('missing');
  assert.equal(await apply(original, originalImageEdit()), original);
  assert.equal(await apply({ ...original, uri: 'edited', originalImage: original }, originalImageEdit()), original);
  assert.deepEqual(calls, []);
});
test('editing always starts from original, rotates before crop and releases resources', async () => {
  const { apply, calls } = fixture();
  const edit = { ...originalImageEdit(), turns: 1, crop: 'square', zoom: 2 };
  const result = await apply({ ...original, uri: 'old-edit', originalImage: original }, edit);
  assert.deepEqual(calls.slice(0, 3), [['load', 'original-local'], ['rotate', 90], ['crop', { originX: 200, originY: 400, width: 400, height: 400 }]]);
  assert.equal(result.mimeType, 'image/png'); assert.equal(result.fileSize, undefined);
  assert.equal(result.originalImage, original); assert.deepEqual(result.imageEdit, edit);
  assert.deepEqual(calls.slice(-2), [['releaseImage'], ['releaseContext']]);
  assert.equal(original.uri, 'original-local');
});
test('unchanged edits do not process again', async () => {
  const { apply, calls } = fixture();
  const imageEdit = { ...originalImageEdit(), crop: 'square' }, current = { ...original, originalImage: original, imageEdit };
  assert.equal(await apply(current, imageEdit), current); assert.deepEqual(calls, []);
});
test('missing module and processing failures reject without changing source', async () => {
  const edit = { ...originalImageEdit(), turns: 1 };
  for (const failure of ['missing', 'unlinked', 'render', 'save']) {
    const { apply, calls } = fixture(failure);
    await assert.rejects(apply(original, edit), ['missing', 'unlinked'].includes(failure) ? /更新开发版/ : /local .* failed/);
    if (failure === 'unlinked') assert.deepEqual(calls, []);
    if (!['missing', 'unlinked'].includes(failure)) assert.equal(calls.at(-1)[0], 'releaseContext');
    if (failure === 'save') assert.equal(calls.at(-2)[0], 'releaseImage');
  }
  assert.equal(original.uri, 'original-local');
});
test('actual capability probe does not import a missing module or probe native modules on Web', () => {
  const code = ts.transpileModule(readFileSync(new URL('../src/data/image-edit-capability.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  for (const [OS, native, available, count] of [['web', null, true, 0], ['ios', null, false, 1], ['ios', {}, true, 1]]) {
    let calls = 0;
    const module = { exports: {} };
    new Function('require','module','exports',code)(name => name === 'expo' ? { requireOptionalNativeModule: moduleName => { calls++; assert.equal(moduleName, 'ExpoImageManipulator'); return native; } } : { Platform: { OS } }, module, module.exports);
    assert.equal(module.exports.canProcessPostImage(), available); assert.equal(calls, count);
  }
});

test('free crop and pinch preserve the source centre and keep output inside the source', () => {
  const start = { ...originalImageEdit(), crop: 'free', ratio: 0.7, x: 0.3, y: 0.6 };
  const before = imageEditGeometry(1200, 800, start).rect;
  const zoomed = geometry.zoomImageCrop(1200, 800, start, 2);
  const after = imageEditGeometry(1200, 800, zoomed).rect;
  assert.ok(Math.abs(before.originX + before.width / 2 - after.originX - after.width / 2) <= 1);
  assert.ok(Math.abs(before.originY + before.height / 2 - after.originY - after.height / 2) <= 1);
  for (const ratio of [0, 0.2, 1, 5, 100, NaN]) for (const turns of [0, 1, 2, 3]) {
    const result = imageEditGeometry(1200, 800, { ...start, ratio, turns });
    assert.ok(result.rect.width > 0 && result.rect.height > 0);
    assert.ok(result.rect.originX + result.rect.width <= result.rotated.width);
    assert.ok(result.rect.originY + result.rect.height <= result.rotated.height);
  }
  assert.equal(geometry.zoomImageCrop(1200, 800, originalImageEdit(), 10).zoom, 3);
  assert.equal(geometry.zoomImageCrop(1200, 800, originalImageEdit(), 2).crop, 'free');
});
