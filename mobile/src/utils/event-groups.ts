import type { DirectMessage, MessagePage } from './direct-messaging.ts';

export type GroupMessage = DirectMessage & { sender_deleted?: boolean; sender_name?: string };
export type EventGroupSnapshot = {
  event_id: string; title: string; organizer_id: string; enabled: boolean; cancelled?: boolean;
  membership: 'active' | 'left' | 'removed' | null;
  page: MessagePage & { messages: GroupMessage[] }; has_newer: boolean; cleared_seq?: string;
};
export type GroupMember = { profile_id: string; name: string };
export type GroupMemberPage = { members: GroupMember[]; has_more: boolean };
export type GroupInboxEntry = { event_id: string; title: string; preview: string; unread: number };
export type GroupInboxPage = { entries: GroupInboxEntry[]; has_more: boolean };

export function canJoinGroup(snapshot: EventGroupSnapshot) {
  return !snapshot.cancelled && snapshot.enabled && snapshot.membership !== 'active' && snapshot.membership !== 'removed';
}
export function requireGroupMessage(eventId: string, message: GroupMessage) {
  if (message.thread_id !== eventId) throw new Error('消息不属于当前活动群，未确认发送。');
  return message;
}
export function groupAccessLabel(snapshot: EventGroupSnapshot) {
  if (snapshot.membership === 'removed') return '你已被移出，不能自行重新加入。';
  if (snapshot.cancelled) return '活动已取消，群聊不再接受新成员。';
  if (!snapshot.enabled) return '主办方尚未开启活动群。';
  return '加入后可查看成员及历史消息；退出后不可查看，再次加入可恢复访问。';
}
