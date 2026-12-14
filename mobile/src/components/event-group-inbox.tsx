import { Brand, Night } from '@/constants/brand';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { useColorScheme, AppState, Pressable, View } from 'react-native';
import { eventGroupRepository as groups, eventGroupsUnavailable } from '@/data/event-group-repository';
import { createRefreshQueue } from '@/utils/direct-messaging';
import type { GroupInboxEntry } from '@/utils/event-groups';
import { ThemedText } from './themed-text';
import { ErrorState } from './product-ui';
import { useTheme } from '@/hooks/use-theme';

export function EventGroupInbox({ ownerId }: { ownerId: string }) {
  'use no memo'; // Preserve explicit retry invalidation through the focus hook.
  const night = useColorScheme() === 'dark' ? Night : undefined;
  const theme = useTheme();
  const [entries, setEntries] = useState<GroupInboxEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const scope = useRef(0);
  const retry = () => setRevision(value => value + 1);
  useFocusEffect(useCallback(() => {
    void revision;
    scope.current++;
    setBusy(false); setLoading(true);
    const queue = createRefreshQueue(() => groups.inbox(), {
      data: page => { scope.current++; setBusy(false); setLoading(false); setEntries(page.entries); setMore(page.has_more); setError(null); },
      error: reason => { scope.current++; setBusy(false); setLoading(false); setEntries([]); setMore(false); setError(reason instanceof Error ? reason.message : '活动群加载失败。'); },
    });
    const refresh = () => { if (AppState.currentState === 'active') void queue.refresh(); };
    const unsubscribe = groups.subscribe(ownerId, null, refresh);
    const listener = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    const timer = setInterval(refresh, 15_000); refresh();
    return () => { scope.current++; queue.stop(); unsubscribe(); listener.remove(); clearInterval(timer); };
  }, [ownerId, revision]));
  const loadMore = async () => {
    if (busy || !more || !entries.length) return;
    const current = scope.current; setBusy(true);
    try {
      const page = await groups.inbox(entries.at(-1)!.event_id);
      if (scope.current !== current) return;
      setEntries(old => [...old, ...page.entries.filter(row => !old.some(existing => existing.event_id === row.event_id))]); setMore(page.has_more);
    } catch { if (scope.current === current) setError('更多活动群加载失败，请重新加载。'); }
    finally { if (scope.current === current) setBusy(false); }
  };
  if (error === eventGroupsUnavailable) return <ThemedText type="small" themeColor="textSecondary" style={{ paddingVertical: 12 }}>{eventGroupsUnavailable}</ThemedText>;
  return <View style={{ gap: 8 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 }}><View style={{ width: 4, height: 15, backgroundColor: Brand.blue, borderRadius: 2 }} /><ThemedText type="smallBold" style={{ color: night?.ink ?? '#344A69' }}>活动群</ThemedText></View>
    {error ? <ErrorState message={error} onRetry={retry} /> : loading && !entries.length ? <ThemedText type="small" themeColor="textSecondary">正在加载活动群…</ThemedText> : !entries.length ? <ThemedText type="small" themeColor="textSecondary">加入活动讨论后，群聊会显示在这里。</ThemedText> : entries.map(entry => <Pressable key={entry.event_id} accessibilityRole="button" accessibilityLabel={`${entry.title}活动群，${entry.unread}条未读`} onPress={() => router.push({ pathname: '/event-chat/[id]', params: { id: entry.event_id } })} style={{ minHeight: 88, padding: 14, borderRadius: 16, backgroundColor: theme.backgroundElement, flexDirection: 'row', alignItems: 'center', gap: 13 }}>
      <View style={{ width: 50, height: 50, borderRadius: 16, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}><ThemedText themeColor="primary" type="smallBold">群</ThemedText></View>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}><ThemedText numberOfLines={1} type="smallBold">{entry.title}</ThemedText><ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>{entry.preview}</ThemedText></View>
      {entry.unread > 0 ? <View style={{ minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: theme.primary, justifyContent: 'center', alignItems: 'center' }}><ThemedText style={{ color: Brand.onBlue, fontSize: 11, lineHeight: 14 }}>{entry.unread > 99 ? '99+' : entry.unread}</ThemedText></View> : null}
    </Pressable>)}
    {more ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => { void loadMore(); }} style={{ minHeight: 44, justifyContent: 'center' }}><ThemedText type="small" themeColor="primary">{busy ? '加载中…' : '更多活动群'}</ThemedText></Pressable> : null}
  </View>;
}
