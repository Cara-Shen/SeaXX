// Cosmetic, device-local completion only. Never read/write credentials here.
type CompletionStorage = Pick<Storage, 'getItem' | 'setItem'> | undefined;
const key = (id: string) => `seaxx-avatar-setup-v1:${id}`;
export function needsAvatarOnboarding(metadata: Record<string, unknown> | undefined, profileId: string, storage: CompletionStorage) {
  if (metadata?.avatar_setup_requested !== true || !profileId) return false;
  try { return storage?.getItem(key(profileId)) !== 'done'; } catch { return true; }
}
export function finishAvatarOnboarding(profileId: string, storage: CompletionStorage) {
  if (!profileId) return false;
  try { if (!storage) return false; storage.setItem(key(profileId), 'done'); return true; } catch { return false; }
}
