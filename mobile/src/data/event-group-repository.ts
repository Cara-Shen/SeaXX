import { filteredContentMessage, isFiltered } from '@/utils/moderation';
import { supabase } from './supabase';
import { newMessageToken } from './messaging-repository';
import { prepareDirectMessage, prepareReport, requireUuid } from '@/utils/direct-messaging';
import { runMessagingRequest } from '@/utils/messaging-request';
import { requireGroupMessage, type EventGroupSnapshot, type GroupInboxPage, type GroupMemberPage, type GroupMessage } from '@/utils/event-groups';

export const eventGroupsUnavailable = '活动群待启用，不影响现有私聊。';
async function call<T>(name: string, params: Record<string, unknown> = {}): Promise<T> {
  if (!supabase) throw new Error(eventGroupsUnavailable);
  const { data, error } = await runMessagingRequest(supabase.rpc(name, params));
  if (error) {
    if (isFiltered(error)) throw Error(filteredContentMessage);
    if (['PGRST202', 'PGRST205', '42883', '42P01'].includes(error.code ?? '')) throw new Error(eventGroupsUnavailable);
    if (error.code === '42501') throw new Error('当前无法访问或操作此活动群，请重新加载。');
    if (error.code === '22023') throw new Error('请求内容无效，请重新加载后检查。');
    if (error.code === 'P0001') throw new Error('发送太频繁，请稍后再试。');
    throw new Error('结果未确认，请重新加载核对；重试沿用同一次发送。');
  }
  return data as T;
}
function action<T>(eventId: string, name: string, payload = {}) {
  return call<T>('event_group_action', { p_event_id: requireUuid(eventId), p_action: name, p_payload: payload });
}
async function change(eventId: string, name: string, payload = {}) {
  const result = await action<{ ok: boolean }>(eventId, name, payload);
  if (result?.ok !== true) throw new Error('未收到操作确认，请重新加载核对。');
}
export const eventGroupRepository = {
  snapshot: (eventId: string, before: string | null = null, after: string | null = null) => call<EventGroupSnapshot>('event_group_snapshot', {
    p_event_id: requireUuid(eventId), p_before: before ? requireUuid(before) : null, p_after: after ? requireUuid(after) : null,
  }),
  members: (eventId: string, after: string | null = null) => call<GroupMemberPage>('event_group_member_page', { p_event_id: requireUuid(eventId), p_after: after ? requireUuid(after) : null }),
  inbox: (before: string | null = null) => call<GroupInboxPage>('event_group_inbox', { p_before: before ? requireUuid(before) : null }),
  enable: (id: string) => change(id, 'enable'),
  join: (id: string) => change(id, 'join'),
  leave: (id: string) => change(id, 'leave'),
  remove: (id: string, memberId: string) => change(id, 'remove', { profile_id: requireUuid(memberId) }),
  async send(id: string, intent: { token: string; body: string }) {
    const message = await action<GroupMessage>(id, 'send', { token: requireUuid(intent.token), body: prepareDirectMessage(intent.body) });
    if (message.client_token !== intent.token || message.body !== prepareDirectMessage(intent.body)) throw new Error('未收到本次消息的准确确认，文字仍保留。');
    return requireGroupMessage(id, message);
  },
  markRead: (id: string, messageId: string) => change(id, 'read', { message_id: requireUuid(messageId) }),
  async report(id: string, token: string, reason: string, messageId: string | null = null) {
    const result = await action<{ id: string }>(id, 'report', {
      token: requireUuid(token), reason: prepareReport(reason), message_id: messageId ? requireUuid(messageId) : null,
    });
    if (!result?.id) throw new Error('未收到举报确认，请重试本次举报。');
    return { id: requireUuid(result.id) };
  },
  subscribe(ownerId: string, eventId: string | null, refresh: () => void) {
    const client = supabase;
    if (!client) return () => {};
    const channel = client.channel(`event-group-${ownerId}-${eventId ?? 'inbox'}-${newMessageToken()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'event_group_messages', ...(eventId ? { filter: `event_id=eq.${eventId}` } : {}) }, refresh)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'event_group_members', ...(eventId ? { filter: `event_id=eq.${eventId}` } : {}) }, refresh)
      .subscribe(status => { if (status === 'SUBSCRIBED') refresh(); });
    return () => { void client.removeChannel(channel); };
  },
};
