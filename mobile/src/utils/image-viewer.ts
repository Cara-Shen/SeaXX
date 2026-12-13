export function imageCanvas(width: number, height: number, zoom: number) {
  const scale = Number.isFinite(zoom) ? Math.min(3, Math.max(1, zoom)) : 1;
  return {
    width: Number.isFinite(width) ? Math.max(0, width) * scale : 0,
    height: Number.isFinite(height) ? Math.max(0, height) * scale : 0,
    scale,
  };
}
