import { filteredContentMessage, isFiltered } from '@/utils/moderation';
import { uuid } from 'expo-modules-core';

import { supabase } from '@/data/supabase';
import { MessageRejectedError, prepareDirectMessage, prepareReport, requireUuid, type DirectMessage, type DirectThread, type InboxPage, type MessagePage } from '@/utils/direct-messaging';
import { runMessagingRequest } from '@/utils/messaging-request';

export { MessageRejectedError };
export const messagingUnavailable = '真实私聊尚未启用，请先完成开发环境配置。';
export const newMessageToken = () => uuid.v4();

async function call<T>(name: string, params = {}): Promise<T> {
  if (!supabase) throw new Error(messagingUnavailable);
  const { data, error } = await runMessagingRequest(supabase.rpc(name, params));
  if (error) {
    if (isFiltered(error)) throw new MessageRejectedError(filteredContentMessage);
    if (['PGRST202', 'PGRST205', '42883', '42P01'].includes(error.code ?? '')) throw new MessageRejectedError(messagingUnavailable);
    if (error.code === '42501') throw new MessageRejectedError('暂时无法进行此操作，请重新加载聊天。');
    if (error.code === '22023') throw new MessageRejectedError('内容或请求无效，请重新加载后检查。');
    if (error.code === 'P0001') throw new MessageRejectedError('发送太频繁，请稍后再试。');
    throw new Error('未能确认结果，请重新加载；重试发送不会重复创建同一条消息。');
  }
  return data as T;
}

export const messagingRepository = {
  async actionsEnabled() {
    if (!supabase) return false;
    const { data, error } = await runMessagingRequest(supabase.rpc('dm_actions_version'));
    if (['PGRST202', '42883'].includes(error?.code ?? '')) return false;
    if (error || data !== 'direct-message-actions-v1') throw Error('消息操作暂时无法确认。');
    return true;
  },
  receipt: async (peerId: string, intent: { token: string; body: string }) => { const value = await call<unknown>('dm_delivery_receipt', { p_peer_id: requireUuid(peerId), p_client_token: requireUuid(intent.token), p_body: prepareDirectMessage(intent.body) }); if (typeof value !== 'boolean') throw Error('发送结果尚未确认。'); return value; },
  messageStates: (threadId: string, ids: string[]) => call<(DirectMessage | { id: string; hidden: true })[]>('dm_message_states', { p_thread_id: requireUuid(threadId), p_ids: ids.map(requireUuid) }),
  messageAction: (messageId: string, action: 'delete' | 'recall', ownerId: string) => call<{ id: string; hidden: boolean; recalled: boolean }>('dm_message_action', { p_message_id: requireUuid(messageId), p_action: action, p_expected_owner: requireUuid(ownerId) }),
  sendContext: (peerId: string, intent: { token: string; body: string }, context: { ownerId: string; quoteId?: string; forwardId?: string }) => call<DirectMessage>('dm_send_context', {
    p_peer_id: requireUuid(peerId), p_client_token: requireUuid(intent.token), p_body: prepareDirectMessage(intent.body),
    p_expected_owner: requireUuid(context.ownerId),
    p_quote_id: context.quoteId ? requireUuid(context.quoteId) : null, p_forward_id: context.forwardId ? requireUuid(context.forwardId) : null,
  }),
  relationship: async (peerId: string) => {
    const value = await call<{ following: boolean; followed_by: boolean } | null>('dm_relationship', { p_peer_id: requireUuid(peerId) });
    if (!value || typeof value.following !== 'boolean' || typeof value.followed_by !== 'boolean') throw new Error('关系状态暂时无法确认，请重新读取。');
    return value;
  },
  inbox: (before: string | null = null) => call<InboxPage>('dm_inbox', { p_before: before }),
  thread: (id: string, peerId?: string) => id === 'new'
    ? call<DirectThread>('dm_thread', { p_peer_id: requireUuid(peerId ?? '') })
    : call<DirectThread>('dm_thread', { p_thread_id: requireUuid(id) }),
  history: (id: string, before: string) => call<MessagePage>('dm_history', { p_thread_id: requireUuid(id), p_before_message: requireUuid(before) }),
  updates: (id: string, after: string) => call<{ messages: DirectMessage[]; has_newer: boolean }>('dm_updates', { p_thread_id: requireUuid(id), p_after_message: requireUuid(after) }),
  send: (peerId: string, intent: { token: string; body: string }) => call<DirectMessage>('dm_send', {
    p_peer_id: requireUuid(peerId), p_client_token: requireUuid(intent.token), p_body: prepareDirectMessage(intent.body),
  }),
  markRead: (id: string, seen: string) => call<void>('dm_mark_read', { p_thread_id: requireUuid(id), p_seen_message: requireUuid(seen) }),
  block: (peerId: string, blocked: boolean) => call<void>('dm_set_block', { p_peer_id: requireUuid(peerId), p_blocked: blocked }),
  report: (id: string, token: string, reason: string, messageId: string | null = null) => call<string>('dm_report', {
    p_thread_id: requireUuid(id), p_message_id: messageId ? requireUuid(messageId) : null,
    p_client_token: requireUuid(token), p_reason: prepareReport(reason),
  }),
  subscribe(ownerId: string, threadId: string | null, refresh: () => void, status: (connected: boolean) => void) {
    const client = supabase;
    if (!client) return () => {};
    const channel = client.channel(`dm-${ownerId}-${threadId ?? 'inbox'}-${newMessageToken()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'dm_messages', ...(threadId ? { filter: `thread_id=eq.${threadId}` } : {}) }, refresh)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'dm_members', filter: `profile_id=eq.${ownerId}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dm_blocks', filter: `blocker_id=eq.${ownerId}` }, refresh)
      .subscribe(state => { status(state === 'SUBSCRIBED'); if (state === 'SUBSCRIBED') refresh(); });
    return () => { void client.removeChannel(channel); };
  },
};
