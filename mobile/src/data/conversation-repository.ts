import { supabase } from './supabase';
import { runMessagingRequest } from '@/utils/messaging-request';
import { requireUuid } from '@/utils/direct-messaging';
import { confirmsConversationAction, type ConversationAction, type ConversationCursor, type ConversationKind, type ConversationPage, type ConversationPreference, type ConversationView } from '@/utils/conversation-inbox';

export const conversationControlsPending = '会话置顶和删除待启用，现有聊天不受影响。';
async function read<T>(name: string, params: Record<string, unknown>): Promise<T | null> {
  if (!supabase) throw new Error('聊天暂时不可用。');
  const { data, error } = await runMessagingRequest(supabase.rpc(name, params));
  if (error) {
    if (['PGRST202', '42883'].includes(error.code ?? '')) return null;
    throw new Error(error.code === '42501' ? '当前无法操作此会话，请重新加载。' : '未能确认结果，请先核对会话状态。');
  }
  if (!data) throw new Error('未收到会话状态，请重新加载。');
  return data as T;
}
export const conversationRepository = {
  inbox: (view: ConversationView, cursor: ConversationCursor | null = null) => read<ConversationPage>('chat_inbox', { p_view: view, p_cursor: cursor }),
  state: (kind: ConversationKind, id: string) => read<ConversationPreference>('chat_preference', { p_kind: kind, p_id: requireUuid(id) }),
  async change(intent: ConversationAction) {
    const value = await read<ConversationPreference>('chat_manage', {
      p_kind: intent.entry.kind, p_id: requireUuid(intent.entry.id), p_action: intent.action,
      p_through_seq: intent.action === 'clear' ? intent.entry.last_seq : null,
    });
    if (!value || !confirmsConversationAction(intent, value)) throw new Error(value ? '未收到本次操作的准确确认，请核对状态。' : conversationControlsPending);
    return value;
  },
  subscribe(ownerId: string, refresh: () => void) {
    const client = supabase;
    if (!client) return () => {};
    const channel = client.channel(`chat-preferences-${ownerId}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_preferences', filter: `profile_id=eq.${ownerId}` }, refresh)
      .subscribe(status => { if (status === 'SUBSCRIBED') refresh(); });
    return () => { void client.removeChannel(channel); };
  },
};
