export const coverStyles = [
  { id: 'paper', label: '留白' },
  { id: 'note', label: '便签' },
  { id: 'collage', label: '拼贴' },
  { id: 'pool', label: '泳池' },
] as const;
export type CoverStyle = typeof coverStyles[number]['id'];
export const coverTextLimit = 80;
export function prepareCoverText(value?: string | null): string | undefined {
  if (value == null) return undefined;
  if (typeof value !== 'string' || Array.from(value.trim()).length > coverTextLimit) throw new Error('封面文案最多 80 个字。');
  return value.trim() || undefined;
}
export function isCoverStyle(value: unknown): value is CoverStyle {
  return coverStyles.some(style => style.id === value);
}
// Old text posts vary deterministically, never by category or a new random draw.
export function resolveCoverStyle(value: unknown, seed: string): CoverStyle {
  if (isCoverStyle(value)) return value;
  const hash = Array.from(seed).reduce((total, char) => (total * 31 + char.codePointAt(0)!) >>> 0, 0);
  return coverStyles[hash % coverStyles.length].id;
}
export function coverTitle(value: string) {
  return Array.from(value.trim().replace(/\s+/gu, ' ')).slice(0, coverTextLimit).join('');
}
export function coverTypography(title: string, width: number, variant: CoverStyle = 'collage', height = width) {
  const count = Math.max(1, Array.from(coverTitle(title)).length);
  const available = width * (variant === 'paper' || variant === 'pool' ? 0.8 : 0.7);
  const vertical = height * (variant === 'paper' ? 0.76 : variant === 'note' ? 0.72 : 0.64);
  let best = 0;
  for (let rows = 1; rows <= 6; rows++) {
    best = Math.max(best, Math.min(available / Math.ceil(count / rows), vertical / (rows * 1.42)));
  }
  const fontSize = Math.min(34 * width / 320, best * 0.92);
  return { fontSize, lineHeight: fontSize * 1.42 };
}
