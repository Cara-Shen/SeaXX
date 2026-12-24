// No persistence. Both the profile shortcut and the existing thread resolve to the same peer.
const drafts = new Map<string, string>();
const listeners = new Set<() => void>();
export function subscribeDrafts(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function readDraft(owner: string | null, peer?: string) {
  return owner && peer ? drafts.get(owner + ':' + peer) ?? '' : '';
}
export function writeDraft(owner: string | null, peer: string | undefined, text: string) {
  if (!owner || !peer) return;
  if (text) drafts.set(owner + ':' + peer, text);
  else drafts.delete(owner + ':' + peer);
  listeners.forEach(listener => listener());
}
export function clearChatDrafts() {
  drafts.clear();
  listeners.forEach(listener => listener());
}
