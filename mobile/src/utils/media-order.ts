// Preserve the entire image, including its crop and remote storage identity.
export function moveImage<T>(images: T[], from: number, to: number) {
  if (from === to || from < 0 || to < 0 || from >= images.length || to >= images.length) return images;
  const next = images.slice();
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export const thumbnailStride = 82 + 10;
export function destination(from: number, delta: number, count: number) {
  return Math.min(count - 1, Math.max(0, from + Math.round(delta / thumbnailStride)));
}
