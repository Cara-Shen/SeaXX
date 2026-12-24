export type DirectMessage = {
  id: string; seq: string; thread_id: string; sender_id: string;
  client_token: string; body: string; created_at: string;
  removed?: boolean; recalled?: boolean; quote?: { id: string; body?: string; unavailable?: boolean } | null;
};
export type MessagePage = { messages: DirectMessage[]; has_older: boolean };
export type DirectThread = {
  thread_id: string | null; peer_id: string; name: string; role: string | null;
  peer_deleted?: boolean; own_block: boolean; can_send: boolean; page: MessagePage; cleared_seq?: string;
};
export type InboxEntry = {
  peer_deleted?: boolean;
  thread_id: string; peer_id: string; name: string; role: string | null; last_seq: string;
  preview: string; created_at: string; unread: number;
};
export type InboxPage = { entries: InboxEntry[]; has_older: boolean };

export function requireUuid(value: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) throw new Error('无法打开这段聊天。');
  return value;
}
export function prepareDirectMessage(value: string): string {
  const clean = value.trim();
  if (!clean) throw new Error('先写一点内容。');
  if (Array.from(clean).length > 3000) throw new Error('消息不能超过 3000 个字。');
  return clean;
}
export function prepareReport(value: string): string {
  const clean = value.trim();
  if (!clean || Array.from(clean).length > 500) throw new Error('请填写 1–500 字的举报原因。');
  return clean;
}
export function mergeDirectMessages(current: DirectMessage[], incoming: DirectMessage[]): DirectMessage[] {
  const byId = new Map(current.map(message => [message.id, message]));
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()].sort((a, b) => {
    const left = BigInt(a.seq), right = BigInt(b.seq);
    return left < right ? -1 : left > right ? 1 : 0;
  });
}

export class MessageRejectedError extends Error {}

export function matchesDelivery(message: DirectMessage, owner: string, intent: { token: string; body: string }) {
  return message.sender_id === owner && message.client_token === intent.token && (message.recalled || message.body === intent.body);
}

// One account/peer-scoped intent survives a lost response. Deliberate retries
// reuse its token and body; a successful read can confirm it without resending.
export function createDeliveryIntent(makeToken: () => string) {
  let pending: { token: string; body: string } | null = null;
  return {
    get pending() { return pending; },
    capture(value: string) {
      const body = prepareDirectMessage(value);
      if (pending && pending.body !== body) throw new Error('请先确认上一条消息的发送结果。');
      return pending ?? (pending = { token: makeToken(), body });
    },
    confirm(message: DirectMessage, ownerId: string) {
      if (!pending || !matchesDelivery(message, ownerId, pending)) return false;
      pending = null;
      return true;
    },
    // Explicit local cancellation is not a server-side message recall/delete.
    discard() { pending = null; },
  };
}

// Coalesce realtime events without dropping an event arriving during a read.
// A new focus gets a new queue; cleanup suppresses old data/error delivery.
export function createRefreshQueue<T>(load: () => Promise<T>, callbacks: { data: (value: T) => void; error: (reason: unknown) => void }) {
  let active = true, running = false, dirty = false;
  return {
    async refresh() {
      if (!active) return;
      dirty = true;
      if (running) return;
      running = true;
      try {
        while (active && dirty) {
          dirty = false;
          try { const value = await load(); if (active) callbacks.data(value); }
          catch (reason) { if (active) callbacks.error(reason); }
        }
      } finally { running = false; }
    },
    stop() { active = false; dirty = false; },
  };
}
