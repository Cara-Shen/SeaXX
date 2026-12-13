import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { messagingRepository } from '@/data/messaging-repository';
import { createRefreshQueue, type InboxEntry } from '@/utils/direct-messaging';

export function useMessagingInbox(ownerId: string | null) {
  'use no memo'; // Preserve explicit reload invalidation through the focus hook.
  const [entries, setEntries] = useState<InboxEntry[]>([]);
  const [loading, setLoading] = useState(Boolean(ownerId));
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [revision, setRevision] = useState(0);
  const [hasOlder, setHasOlder] = useState(false);
  const [olderLoading, setOlderLoading] = useState(false);
  const scope = useRef(0);
  useFocusEffect(useCallback(() => {
    void revision;
    if (!ownerId) return;
    let active = true;
    scope.current++;
    setOlderLoading(false);
    setLoading(true); setError(null);
    const queue = createRefreshQueue(() => messagingRepository.inbox(), {
      data: value => { scope.current++; setOlderLoading(false); setEntries(value.entries); setHasOlder(value.has_older); setLoading(false); setError(null); },
      error: reason => { setLoading(false); setError(reason instanceof Error ? reason.message : '消息加载失败。'); },
    });
    const refresh = () => { void queue.refresh(); };
    const unsubscribe = messagingRepository.subscribe(ownerId, null, refresh, value => { if (active) setConnected(value); });
    const appState = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    refresh();
    return () => { active = false; scope.current++; queue.stop(); unsubscribe(); appState.remove(); };
  }, [ownerId, revision]));
  const loadOlder = async () => {
    if (olderLoading || loading || !hasOlder || !entries.length) return;
    const generation = scope.current;
    setOlderLoading(true);
    try {
      const page = await messagingRepository.inbox(entries.at(-1)!.last_seq);
      if (scope.current !== generation) return;
      setEntries(current => [...new Map([...current, ...page.entries].map(entry => [entry.thread_id, entry])).values()]);
      setHasOlder(page.has_older);
    } catch { if (scope.current === generation) setError('更多聊天加载失败，请重新加载。'); }
    finally { if (scope.current === generation) setOlderLoading(false); }
  };
  return { entries, loading, error, connected, retry: () => setRevision(value => value + 1), hasOlder, olderLoading, loadOlder };
}
