export type ImageCrop = 'original' | 'free' | 'square' | 'landscape' | 'portrait';
export type ImageEdit = { turns: number; crop: ImageCrop; zoom: number; x: number; y: number; ratio?: number };
export const originalImageEdit = (): ImageEdit => ({ turns: 0, crop: 'original', zoom: 1, x: 0.5, y: 0.5 });
const clamp = (value: number, low: number, high: number, fallback: number) => Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : fallback;

export function imageEditGeometry(width: number, height: number, edit: ImageEdit) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width <= 0 || height <= 0) throw new Error('无法读取图片尺寸，请重新选择。');
  const turns = ((Math.trunc(Number.isFinite(edit.turns) ? edit.turns : 0) % 4) + 4) % 4;
  const rotated = turns % 2 ? { width: height, height: width } : { width, height };
  const ratio = edit.crop === 'square' ? 1 : edit.crop === 'landscape' ? 4 / 3 : edit.crop === 'portrait' ? 3 / 4 : edit.crop === 'free' ? clamp(edit.ratio ?? rotated.width / rotated.height, 0.2, 5, rotated.width / rotated.height) : rotated.width / rotated.height;
  const zoom = edit.crop === 'original' ? 1 : clamp(edit.zoom, 1, 3, 1);
  const cropWidth = Math.max(1, Math.floor(Math.min(rotated.width, rotated.height * ratio) / zoom));
  const cropHeight = Math.max(1, Math.floor(Math.min(rotated.height, rotated.width / ratio) / zoom));
  const rect = {
    originX: Math.round((rotated.width - cropWidth) * clamp(edit.x, 0, 1, 0.5)),
    originY: Math.round((rotated.height - cropHeight) * clamp(edit.y, 0, 1, 0.5)),
    width: cropWidth, height: cropHeight,
  };
  return { turns, rotated, rect };
}

// Keep the source-space crop centre when pinching, rather than drifting toward
// an edge as its dimensions change. Preview and exported pixels share this rect.
export function zoomImageCrop(width: number, height: number, edit: ImageEdit, factor: number): ImageEdit {
  const before = imageEditGeometry(width, height, edit);
  const next: ImageEdit = { ...edit, crop: edit.crop === 'original' ? 'free' : edit.crop,
    ratio: edit.crop === 'original' ? before.rotated.width / before.rotated.height : edit.ratio,
    zoom: clamp(edit.zoom * factor, 1, 3, edit.zoom) };
  const after = imageEditGeometry(width, height, next);
  return { ...next,
    x: after.rotated.width === after.rect.width ? 0.5 : clamp((before.rect.originX + before.rect.width / 2 - after.rect.width / 2) / (after.rotated.width - after.rect.width), 0, 1, 0.5),
    y: after.rotated.height === after.rect.height ? 0.5 : clamp((before.rect.originY + before.rect.height / 2 - after.rect.height / 2) / (after.rotated.height - after.rect.height), 0, 1, 0.5) };
}

export function imageEditPreview(width: number, height: number, edit: ImageEdit, viewportWidth: number, viewportHeight: number) {
  const geometry = imageEditGeometry(width, height, edit);
  const scale = Math.max(0, Math.min(viewportWidth / geometry.rect.width, viewportHeight / geometry.rect.height));
  return { ...geometry, scale, width: geometry.rect.width * scale, height: geometry.rect.height * scale };
}

export function moveImageCrop(width: number, height: number, edit: ImageEdit, dx: number, dy: number, scale: number): ImageEdit {
  if (edit.crop === 'original' || !Number.isFinite(scale) || scale <= 0) return edit;
  const { rotated, rect } = imageEditGeometry(width, height, edit);
  const rangeX = rotated.width - rect.width, rangeY = rotated.height - rect.height;
  return { ...edit,
    x: rangeX ? clamp(edit.x - dx / (scale * rangeX), 0, 1, 0.5) : 0.5,
    y: rangeY ? clamp(edit.y - dy / (scale * rangeY), 0, 1, 0.5) : 0.5,
  };
}
