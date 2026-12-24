import { writeDraft } from '@/utils/chat-drafts';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { conversationRepository } from '@/data/conversation-repository';
import { messagingRepository } from '@/data/messaging-repository';
import { eventGroupRepository } from '@/data/event-group-repository';
import { createInteractionGate } from '@/utils/post-interactions';
import { createRefreshQueue } from '@/utils/direct-messaging';
import { confirmsConversationAction, conversationKey, type ConversationAction, type ConversationCursor, type ConversationEntry, type ConversationView } from '@/utils/conversation-inbox';

export function useConversationInbox(ownerId: string, view: ConversationView) {
  'use no memo'; // Focus/retry/account invalidations must survive compilation.
  const [entries, setEntries] = useState<ConversationEntry[]>([]);
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [isManualRefresh, setManualRefresh] = useState(false);
  const manual = useRef<(() => void) | null>(null);
  const [moreLoading, setMoreLoading] = useState(false);
  const [cursor, setCursor] = useState<ConversationCursor | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [intent, setIntent] = useState<ConversationAction | null>(null);
  const [revision, setRevision] = useState(0);
  const [actions] = useState(createInteractionGate);
  const intentRef = useRef<ConversationAction | null>(null);
  const epoch = useRef(0), focused = useRef(false), paging = useRef(false);
  const retry = () => setRevision(value => value + 1);
  useFocusEffect(useCallback(() => {
    void revision;
    focused.current = true; actions.activate(); epoch.current++; paging.current = false;
    setLoading(true); setError(null); setMoreLoading(false); setBusy(false);
    if (intentRef.current) setActionError('上次操作结果尚未确认，请核对状态；不会自动重复删除。');
    const queue = createRefreshQueue(async () => { await actions.waitForIdle(); return conversationRepository.inbox(view); }, {
      data: page => { setManualRefresh(false); epoch.current++; paging.current = false; setMoreLoading(false); setEnabled(page !== null); setEntries(page?.entries ?? []); setCursor(page?.cursor ?? null); setLoading(false); setError(null); },
      error: reason => { setManualRefresh(false); epoch.current++; paging.current = false; setMoreLoading(false); setLoading(false); setEntries([]); setCursor(null); setError(reason instanceof Error ? reason.message : '会话加载失败。'); },
    });
    const refresh = () => { if (AppState.currentState === 'active') void queue.refresh(); };
    manual.current = () => {
      if (actions.busy) return;
      setManualRefresh(true); setLoading(true);
      void queue.refresh();
    };
    const unsubDirect = messagingRepository.subscribe(ownerId, null, refresh, () => {});
    const unsubGroup = eventGroupRepository.subscribe(ownerId, null, refresh);
    const unsubPreferences = enabled === true ? conversationRepository.subscribe(ownerId, refresh) : () => {};
    const app = AppState.addEventListener('change', value => { if (value === 'active') refresh(); });
    const timer = setInterval(refresh, 15_000); refresh();
    return () => { manual.current = null; setManualRefresh(false); focused.current = false; epoch.current++; actions.deactivate(); queue.stop(); unsubDirect(); unsubGroup(); unsubPreferences(); app.remove(); clearInterval(timer); };
  }, [actions, ownerId, view, revision, enabled]));
  const loadMore = async () => {
    if (!cursor || loading || paging.current || actions.busy) return;
    const generation = epoch.current; paging.current = true; setMoreLoading(true);
    try {
      const page = await conversationRepository.inbox(view, cursor);
      if (!focused.current || generation !== epoch.current) return;
      if (!page) throw new Error('会话管理服务暂不可用，请重新加载。');
      setEntries(previous => [...new Map([...previous, ...page.entries].map(entry => [conversationKey(entry), entry])).values()]);
      setCursor(page.cursor);
    } catch (reason) { if (focused.current && generation === epoch.current) setError(reason instanceof Error ? reason.message : '更多会话加载失败。'); }
    finally { if (focused.current && generation === epoch.current) { paging.current = false; setMoreLoading(false); } }
  };
  const change = async (next: ConversationAction) => {
    if (!focused.current || actions.busy || intentRef.current) return;
    // Snapshot the displayed clear boundary, never a refreshed/new-message row.
    intentRef.current = next; setIntent(next); setActionError(null);
    await actions.run(() => conversationRepository.change(next), {
      onStart: () => { epoch.current++; paging.current = false; setMoreLoading(false); setBusy(true); },
      onSuccess: () => {
        if (next.action === 'clear' && next.entry.peer_id) writeDraft(ownerId, next.entry.peer_id, '');
        intentRef.current = null; setIntent(null); retry(); },
      onError: reason => setActionError(reason instanceof Error ? reason.message : '结果未确认，请先核对状态。'),
      onSettled: () => setBusy(false),
    });
  };
  const checkResult = async () => {
    const current = intentRef.current;
    if (!current || actions.busy || !focused.current) return;
    await actions.run(() => conversationRepository.state(current.entry.kind, current.entry.id), {
      onStart: () => setBusy(true),
      onSuccess: state => {
        if (!state) { setActionError('会话管理暂未启用，未确认删除。'); return; }
        intentRef.current = null; setIntent(null);
        if (current.action === 'clear' && current.entry.peer_id && confirmsConversationAction(current, state)) writeDraft(ownerId, current.entry.peer_id, '');
        setActionError(confirmsConversationAction(current, state) ? null : '服务器未确认该操作。请检查最新列表，需要时重新选择。');
        retry();
      },
      onError: () => setActionError('暂时无法核对，请稍后再试；不会自动重复删除。'),
      onSettled: () => setBusy(false),
    });
  };
  return { entries, enabled, loading, isManualRefresh, refresh: () => manual.current?.(), error, actionError, busy, intent, retry, change, checkResult, loadMore, moreLoading, hasMore: Boolean(cursor) };
}
