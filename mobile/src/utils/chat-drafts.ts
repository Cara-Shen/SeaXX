import { matchesDelivery, MessageRejectedError, prepareDirectMessage, type DirectMessage } from './direct-messaging.ts';

type TextIntent = { token: string; body: string; contextual: boolean; quoteId: string | null };
type PendingText = TextIntent & { flight: Promise<DirectMessage> | null };
const pending = new Map<string, PendingText>();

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
  const key = owner + ':' + peer;
  if (!text) { drafts.delete(key); pending.delete(key); }
  else drafts.set(key, text);
  listeners.forEach(listener => listener());
}
export function clearChatDrafts() {
  drafts.clear(); pending.clear();
  listeners.forEach(listener => listener());
}

export function pendingText(owner: string | null, peer?: string) {
  return owner && peer ? pending.get(owner + ':' + peer) : undefined;
}

// Compare the actual attempt, not just its body. An old response must not
// modify a new draft after clear, sign-out, or an explicit cancellation.
function settle(owner: string, peer: string, attempt: PendingText, delivered: boolean) {
  const key = owner + ':' + peer;
  if (pending.get(key) !== attempt) return;
  pending.delete(key);
  if (delivered && drafts.get(key)?.trim() === attempt.body) drafts.delete(key);
  listeners.forEach(listener => listener());
}

export function cancelTextRetry(owner: string, peer: string, attempt: PendingText) {
  if (!attempt.flight) settle(owner, peer, attempt, false);
}

export async function sendDraft(owner: string, peer: string, previous: PendingText | undefined,
  options: { text: string; contextual: boolean; quoteId: string | null; makeToken: () => string },
  request: (intent: TextIntent) => Promise<DirectMessage>) {
  const key = owner + ':' + peer;
  if (previous !== pending.get(key) || previous?.flight || (!previous && drafts.get(key) !== options.text)) {
    throw Error('聊天内容已更新，请重新核对。');
  }
  const intent = previous ?? { body: prepareDirectMessage(options.text), token: options.makeToken(),
    contextual: options.contextual, quoteId: options.contextual ? options.quoteId : null };
  const flight = Promise.resolve().then(() => request(intent));
  const attempt = { ...intent, flight };
  pending.set(key, attempt);
  listeners.forEach(listener => listener());
  try {
    const message = await flight;
    if (!matchesDelivery(message, owner, attempt)) throw Error('消息发送结果待核对。');
    settle(owner, peer, attempt, true);
    return message;
  } catch (reason) {
    if (reason instanceof MessageRejectedError) settle(owner, peer, attempt, false);
    else if (pending.get(key) === attempt) {
      pending.set(key, { ...attempt, flight: null });
      listeners.forEach(listener => listener());
    }
    throw reason;
  }
}

export async function reconcileDraft(owner: string, peer: string, messages: DirectMessage[],
  receipt: (peer: string, intent: TextIntent) => Promise<boolean>) {
  const attempt = pendingText(owner, peer);
  if (!attempt || attempt.flight) return false;
  const confirmed = messages.some(message => matchesDelivery(message, owner, attempt))
    || await receipt(peer, attempt).catch(() => false);
  if (!confirmed || pendingText(owner, peer) !== attempt) return false;
  settle(owner, peer, attempt, true);
  return true;
}
