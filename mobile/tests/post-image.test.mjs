import assert from 'node:assert/strict';
import test from 'node:test';
import { inspectPostImageBytes, validatePostImageSelection, POST_IMAGE_MAX_BYTES } from '../src/utils/post-image.ts';

const bytes = values => new Uint8Array(values).buffer;
const ftyp = brands => {
  const data = new ArrayBuffer(16 + (brands.length - 1) * 4);
  new DataView(data).setUint32(0, data.byteLength);
  const b = new Uint8Array(data);
  const write = (text, offset) => [...text].forEach((char, i) => { b[offset + i] = char.charCodeAt(0); });
  write('ftyp', 4); write(brands[0], 8);
  brands.slice(1).forEach((brand, i) => write(brand, 16 + i * 4));
  return data;
};
test('post picker rejects invalid selection metadata before replacing an existing image', () => {
  validatePostImageSelection({ uri: 'local', fileSize: POST_IMAGE_MAX_BYTES, mimeType: 'image/heic' });
  validatePostImageSelection({ uri: 'blob:local' });
  for (const fileSize of [0, -1, NaN, Infinity, POST_IMAGE_MAX_BYTES + 1]) assert.throws(() => validatePostImageSelection({ uri: 'local', fileSize }), /100 MB/);
  for (const mimeType of ['image/gif', 'image/svg+xml', 'video/mp4', 'application/octet-stream']) assert.throws(() => validatePostImageSelection({ uri: 'local', mimeType }), /图片支持/);
  assert.throws(() => validatePostImageSelection({ uri: ' ' }), /重新选择/);
});
test('post image header determines exact MIME and extension independently of filenames', () => {
  assert.deepEqual(inspectPostImageBytes(bytes([255, 216, 255])), { mimeType: 'image/jpeg', extension: 'jpg' });
  assert.deepEqual(inspectPostImageBytes(bytes([137, 80, 78, 71, 13, 10, 26, 10])), { mimeType: 'image/png', extension: 'png' });
  assert.deepEqual(inspectPostImageBytes(bytes([...Buffer.from('RIFF'), 0, 0, 0, 0, ...Buffer.from('WEBP')])), { mimeType: 'image/webp', extension: 'webp' });
  assert.deepEqual(inspectPostImageBytes(ftyp(['mif1', 'heic'])), { mimeType: 'image/heic', extension: 'heic' });
  assert.deepEqual(inspectPostImageBytes(ftyp(['mif1'])), { mimeType: 'image/heif', extension: 'heif' });
});
test('empty/unknown/AVIF/video/truncated container bytes cannot be uploaded as JPEG', () => {
  for (const data of [new ArrayBuffer(0), bytes([1, 2, 3]), ftyp(['avif', 'mif1']), ftyp(['mp42']), ftyp(['heic']).slice(0, 12)]) assert.throws(() => inspectPostImageBytes(data), /图片/);
  const oversizedBox = ftyp(['heic']); new DataView(oversizedBox).setUint32(0, 4000);
  assert.throws(() => inspectPostImageBytes(oversizedBox), /无法识别/);
});
