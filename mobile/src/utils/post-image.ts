// Match the existing post-media bucket, without expanding accepted media.
export const POST_IMAGE_MAX_BYTES = 100 * 1024 * 1024;
export type PostImageSelection = { uri: string; fileSize?: number; mimeType?: string | null };
const mimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

export function validatePostImageSelection(image: PostImageSelection) {
  if (!image.uri?.trim()) throw new Error('无法读取所选图片，请重新选择。');
  if (image.fileSize !== undefined && (!Number.isFinite(image.fileSize) || image.fileSize <= 0 || image.fileSize > POST_IMAGE_MAX_BYTES)) {
    throw new Error('请选择不超过 100 MB 的图片。');
  }
  if (image.mimeType && !mimeTypes.includes(image.mimeType)) throw new Error('图片支持 JPG、PNG、WebP、HEIC 和 HEIF，请换一张图片。');
}

// Header recognition sets the upload MIME/extension; it is not full decoding,
// content moderation or a substitute for Storage's type/size restrictions.
export function inspectPostImageBytes(data: ArrayBuffer) {
  if (!data.byteLength || data.byteLength > POST_IMAGE_MAX_BYTES) throw new Error('请选择不超过 100 MB 的图片。');
  const b = new Uint8Array(data);
  const ascii = (start: number, end: number) => String.fromCharCode(...b.subarray(start, end));
  if (b.length >= 3 && b[0] === 255 && b[1] === 216 && b[2] === 255) return { mimeType: 'image/jpeg', extension: 'jpg' };
  if (b.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => b[i] === v)) return { mimeType: 'image/png', extension: 'png' };
  if (b.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return { mimeType: 'image/webp', extension: 'webp' };
  if (b.length >= 16 && ascii(4, 8) === 'ftyp') {
    const boxSize = new DataView(data).getUint32(0);
    if (boxSize >= 16 && boxSize <= b.length && boxSize <= 4096 && (boxSize - 16) % 4 === 0) {
      const brands = [ascii(8, 12)];
      for (let i = 16; i < boxSize; i += 4) brands.push(ascii(i, i + 4));
      // AVIF is not accepted by the existing bucket, even with generic HEIF brands.
      if (!brands.some(brand => ['avif', 'avis'].includes(brand))) {
        if (brands.some(brand => ['heic', 'heix', 'hevc', 'hevx'].includes(brand))) return { mimeType: 'image/heic', extension: 'heic' };
        if (brands.some(brand => ['mif1', 'msf1'].includes(brand))) return { mimeType: 'image/heif', extension: 'heif' };
      }
    }
  }
  throw new Error('无法识别所选图片，请选择 JPG、PNG、WebP、HEIC 或 HEIF。');
}
