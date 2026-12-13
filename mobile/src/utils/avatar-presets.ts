// Versioned local artwork IDs, not URLs or storage objects. Keep old IDs valid.
export const AVATAR_PRESETS = [
  { id: 'whale-v1', label: '鲸游' },
  { id: 'ray-v1', label: '飞鳐' },
  { id: 'jelly-v1', label: '水母' },
  { id: 'shell-v1', label: '扇贝' },
  { id: 'turtle-v1', label: '海龟' },
  { id: 'nautilus-v1', label: '海螺' },
] as const;
export type AvatarPresetId = typeof AVATAR_PRESETS[number]['id'];
export function isAvatarPresetId(value: unknown): value is AvatarPresetId {
  return typeof value === 'string' && AVATAR_PRESETS.some(p => p.id === value);
}
export function presetAvatarPath(id: AvatarPresetId): string {
  if (!isAvatarPresetId(id)) throw new Error('请选择列表中的默认头像。');
  return `preset/${id}`;
}
export function avatarPresetFromPath(path: unknown): AvatarPresetId | null {
  if (typeof path !== 'string' || !path.startsWith('preset/')) return null;
  const id = path.slice(7);
  return isAvatarPresetId(id) ? id : null;
}
export function randomAvatarPreset(random = Math.random): AvatarPresetId {
  const value = random();
  if (!Number.isFinite(value) || value < 0 || value >= 1) throw new Error('无法分配默认头像，请重试。');
  return AVATAR_PRESETS[Math.floor(value * AVATAR_PRESETS.length)].id;
}
// Existing null-avatar accounts are not backfilled. Their placeholder is stable,
// never reassigned at render time and never overwrites an uploaded photograph.
export function fallbackAvatarPreset(profileId?: string): AvatarPresetId {
  let hash = 0;
  for (const char of profileId ?? '') hash = ((hash * 31) + char.charCodeAt(0)) >>> 0;
  return AVATAR_PRESETS[hash % AVATAR_PRESETS.length].id;
}
