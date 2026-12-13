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
export function coverTypography(title: string, width: number) {
  const count = Array.from(coverTitle(title)).length;
  const scale = Math.max(64, width) / 320;
  // The narrowest template leaves70% for copy; fit all80 characters in6 lines.
  const fontSize = (count > 42 ? Math.min(23, 224 / Math.ceil(count / 6)) : count > 22 ? 28 : 34) * scale;
  return { fontSize, lineHeight: fontSize * 1.42 };
}
