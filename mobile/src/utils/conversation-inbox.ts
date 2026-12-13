export type ConversationKind = 'direct' | 'group';
export type ConversationView = 'all' | 'direct' | 'groups';
export type ConversationEntry = {
  kind: ConversationKind; id: string; peer_id: string | null; name: string;
  preview: string; created_at: string; last_seq: string; unread: number; pinned: boolean;
};
export type ConversationCursor = Pick<ConversationEntry, 'kind' | 'id' | 'created_at' | 'pinned'>;
export type ConversationPage = { entries: ConversationEntry[]; has_more: boolean; cursor: ConversationCursor | null };
export type ConversationPreference = { kind: ConversationKind; id: string; pinned: boolean; hidden: boolean; cleared_seq: string };
export type ConversationAction = { entry: ConversationEntry; action: 'pin' | 'unpin' | 'clear' };
export const conversationKey = (entry: Pick<ConversationEntry, 'kind' | 'id'>) => `${entry.kind}:${entry.id}`;
export function confirmsConversationAction(intent: ConversationAction, value: ConversationPreference) {
  if (value.kind !== intent.entry.kind || value.id !== intent.entry.id) return false;
  return intent.action === 'clear'
    ? value.hidden && BigInt(value.cleared_seq) >= BigInt(intent.entry.last_seq)
    : value.pinned === (intent.action === 'pin');
}
export function visibleConversationMessages<T extends { seq: string }>(messages: T[], clearedSeq = '0') {
  return messages.filter(message => BigInt(message.seq) > BigInt(clearedSeq));
}
// A full swipe only reveals controls. It must never delete or navigate.
export function claimsConversationSwipe(dx: number, dy: number, touches = 1) {
  return touches === 1 && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.6;
}
export function conversationSwipeOffset(start: number, dx: number, width = 152) {
  return Math.max(-width, Math.min(0, start + dx));
}
export function settlesConversationSwipe(offset: number, velocity: number, width = 152) {
  return offset < -width / 3 || (velocity < -0.45 && offset < -12) ? -width : 0;
}
