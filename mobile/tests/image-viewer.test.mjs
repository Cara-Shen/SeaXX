import assert from 'node:assert/strict';
import test from 'node:test';
import { imageCanvas } from '../src/utils/image-viewer.ts';

test('image viewer starts at the available viewport, without a crop or extra gutter', () => {
  assert.deepEqual(imageCanvas(390, 700, 1), { width: 390, height: 700, scale: 1 });
  assert.deepEqual(imageCanvas(320, 500, 1), { width: 320, height: 500, scale: 1 });
});
test('image viewer scales both axes uniformly for scrolling and resets exactly', () => {
  assert.deepEqual(imageCanvas(390, 700, 2), { width: 780, height: 1400, scale: 2 });
  assert.deepEqual(imageCanvas(390, 700, 1), { width: 390, height: 700, scale: 1 });
  assert.deepEqual(imageCanvas(700, 390, 2), { width: 1400, height: 780, scale: 2 });
});
test('image viewer bounds zoom and ignores non-finite geometry', () => {
  assert.equal(imageCanvas(390, 700, 20).scale, 3);
  assert.equal(imageCanvas(390, 700, -1).scale, 1);
  assert.equal(imageCanvas(390, 700, NaN).scale, 1);
  assert.deepEqual(imageCanvas(Infinity, -5, 2), { width: 0, height: 0, scale: 2 });
});
