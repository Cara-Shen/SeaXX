import { useEffect, useRef, useState } from 'react';
import { useColorScheme, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Brand, byScheme } from '@/constants/brand';
import { contentRepository } from '@/data/content-repository';
import { messagingRepository, MessageRejectedError, newMessageToken } from '@/data/messaging-repository';
import { chatMediaRepository } from '@/data/chat-media-repository';
import type { DirectMessage } from '@/utils/direct-messaging';
import { parseChatContent } from '@/utils/chat-content';
import { startFocusedRequest } from '@/utils/focused-request';
import { useDebouncedValue } from '@/hooks/use-content';
import { ActionNotice, EmptyState, ErrorState, LoadingState, MobileTopBar } from './product-ui';
import { ThemedText } from './themed-text';
import { UserAvatar } from './user-avatar';

export type SharePeer = { id: string; name: string };
export function DirectRecipientPicker({ ownerId, body, source, initialPeer, onClose, onSent }: {
  ownerId: string; body?: string; source?: DirectMessage; initialPeer?: SharePeer; onClose: () => void; onSent?: () => void;
}) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const [query, setQuery] = useState(''), debounced = useDebouncedValue(query);
  const [peers, setPeers] = useState<SharePeer[]>([]), [selected, setSelected] = useState<SharePeer | null>(initialPeer ?? null);
  const [loading, setLoading] = useState(true), [listError, setListError] = useState<string | null>(null), [revision, setRevision] = useState(0);
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false), [uncertain, setUncertain] = useState(false), [checked, setChecked] = useState(false), [feedback, setFeedback] = useState<string | null>(null), [exitWarning, setExitWarning] = useState(false);
  const intent = useRef<{ peer: string; token: string; body: string; forwardId?: string } | null>(null);
  const candidate = useRef<Awaited<ReturnType<typeof chatMediaRepository.prepare>> | null>(null);
  const live = useRef(true), sending = useRef(false);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  useEffect(() => startFocusedRequest(async () => {
    if (!await messagingRepository.actionsEnabled()) throw Error('分享暂时不可用，请稍后重试。');
    if (debounced.trim()) return (await contentRepository.search(debounced.trim(), ['profile'])).filter(result => result.kind === 'profile' && result.id !== ownerId).map(result => ({ id: result.id, name: result.title }));
    return (await messagingRepository.inbox()).entries.filter(entry => !entry.peer_deleted && entry.peer_id !== ownerId).slice(0, 20).map(entry => ({ id: entry.peer_id, name: entry.name }));
  }, { onStart: () => { setLoading(true); setListError(null); }, onData: setPeers, onError: reason => setListError(reason instanceof Error ? reason.message : '联系人加载失败。'), onSettled: () => setLoading(false) }), [debounced, ownerId, revision]);
  const complete = () => { onSent?.(); onClose(); };
  const send = async () => {
    if (!selected || sending.current || (!uncertain && (loading || listError))) return;
    sending.current = true; setBusy(true); setFeedback(null);
    try {
      if (intent.current && uncertain && !checked) {
        setChecking(true);
        if (await messagingRepository.receipt(intent.current.peer, intent.current)) { if (live.current) complete(); return; }
        if (live.current) { setChecked(true); setFeedback('暂未查到这次发送，可以手动重试；重试会沿用同一次发送。'); } return;
      }
      if (!intent.current) {
        let nextBody = body;
        if (source) {
          const state = (await messagingRepository.messageStates(source.thread_id, [source.id]))[0];
          if (!live.current) return;
          if (!state || 'hidden' in state || state.recalled) throw new MessageRejectedError('原消息已不可转发。');
          nextBody = state.body;
          if (parseChatContent(nextBody).kind === 'image') {
            if (!candidate.current) { const uri = await chatMediaRepository.url(nextBody); if (!live.current) return; candidate.current = await chatMediaRepository.prepare(ownerId, newMessageToken(), { uri }); }
            if (!live.current) return;
            await chatMediaRepository.upload(candidate.current); nextBody = candidate.current.body;
          }
        }
        if (!nextBody) throw new MessageRejectedError('没有可分享的内容。');
        intent.current = { peer: selected.id, token: newMessageToken(), body: nextBody, ...(source ? { forwardId: source.id } : {}) };
      }
      if (!live.current) return;
      setChecked(false); setUncertain(true);
      const message = await messagingRepository.sendContext(intent.current.peer, intent.current, { ownerId, forwardId: intent.current.forwardId });
      if (!message || message.sender_id !== ownerId || message.client_token !== intent.current.token || (!message.recalled && message.body !== intent.current.body)) throw Error('发送回执尚未确认，请先核对。');
      if (live.current) complete();
    } catch (reason) {
      if (live.current) {
        if (reason instanceof MessageRejectedError) { intent.current = null; setUncertain(false); }
        setFeedback(reason instanceof Error ? reason.message : '发送结果尚未确认，请先核对。');
      }
    } finally { sending.current = false; if (live.current) { setBusy(false); setChecking(false); } }
  };
  const close = () => { if (sending.current) return; if (uncertain) setExitWarning(true); else onClose(); };
  return <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={close}><SafeAreaProvider><SafeAreaView style={styles.root}>
    <MobileTopBar title={source ? '转发给' : '分享给'} onBack={close} />
    <TextInput accessibilityLabel="搜索用户" placeholder="搜索用户，或选择最近联系人" value={query} onChangeText={setQuery} editable={!busy && !uncertain} style={styles.search} />
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.list}>
      <ThemedText style={styles.section}>{debounced.trim() ? '搜索结果' : '最近联系人'}</ThemedText>
      {loading ? <LoadingState label="正在加载联系人…" /> : null}
      {listError ? <ErrorState compact message={listError} onRetry={() => setRevision(value => value + 1)} /> : null}
      {!loading && !listError && !peers.length ? <EmptyState title="还没有联系人" description="可以搜索想分享给的用户。" /> : null}
      {!loading && !listError ? peers.map(peer => <Pressable key={peer.id} accessibilityRole="button" accessibilityLabel={`选择${peer.name}`} accessibilityState={{ selected: selected?.id === peer.id }} disabled={busy || uncertain} onPress={() => setSelected(peer)} style={styles.peer}><UserAvatar profileId={peer.id} size={46} /><ThemedText numberOfLines={1} style={styles.name}>{peer.name}</ThemedText><View style={[styles.check, selected?.id === peer.id && styles.checked]}><ThemedText style={styles.checkLabel}>{selected?.id === peer.id ? '✓' : ''}</ThemedText></View></Pressable>) : null}
    </ScrollView>
    <View style={styles.footer}>
      {feedback ? <ActionNotice message={feedback} tone={uncertain ? 'uncertain' : 'error'} /> : null}
      {exitWarning ? <><ActionNotice message="发送结果还未确认。离开不会撤回可能已发送的内容。" tone="uncertain" /><View style={styles.warningActions}><Pressable accessibilityRole="button" onPress={() => setExitWarning(false)} style={styles.warningButton}><ThemedText>留下核对</ThemedText></Pressable><Pressable accessibilityRole="button" onPress={onClose} style={styles.warningButton}><ThemedText themeColor="textSecondary">仍然离开</ThemedText></Pressable></View></> : null}
      <Pressable accessibilityRole="button" accessibilityLabel={uncertain && !checked ? '核对发送结果' : '确认发送'} disabled={!selected || busy || (!uncertain && (loading || Boolean(listError)))} onPress={() => { void send(); }} style={[styles.send, (!selected || busy || (!uncertain && (loading || Boolean(listError)))) && styles.disabled]}><ThemedText style={styles.sendLabel}>{busy ? checking ? '正在核对…' : '正在发送…' : uncertain ? checked ? '重试发送' : '核对发送结果' : selected ? `发送给 ${selected.name}` : '选择联系人'}</ThemedText></Pressable>
    </View>
  </SafeAreaView></SafeAreaProvider></Modal>;
}
const sheets = byScheme(night => StyleSheet.create({
  root: { flex: 1, backgroundColor: night?.surface ?? '#FFFFFF' }, search: { minHeight: 48, marginHorizontal: 16, marginVertical: 8, borderRadius: 14, paddingHorizontal: 14, backgroundColor: night?.inset ?? '#F4F7F8', fontSize: 15, color: night?.ink ?? Brand.ink }, list: { paddingHorizontal: 16, paddingVertical: 12, gap: 8, flexGrow: 1 }, section: { color: night?.muted ?? '#8993A3', fontSize: 12, lineHeight: 20, marginBottom: 6 }, peer: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: night?.border ?? '#EFF2F4' }, name: { flex: 1, minWidth: 0, fontSize: 15, lineHeight: 23, fontWeight: '500' }, check: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: night?.border ?? '#CCD7DC', alignItems: 'center', justifyContent: 'center' }, checked: { backgroundColor: Brand.blueStrong, borderColor: night?.link ?? Brand.blueStrong }, checkLabel: { color: '#FFFFFF', fontSize: 16, lineHeight: 20 }, footer: { padding: 16, gap: 10 }, send: { minHeight: 48, padding: 12, borderRadius: 16, backgroundColor: Brand.blue, alignItems: 'center', justifyContent: 'center' }, sendLabel: { fontSize: 15, lineHeight: 23, color: Brand.onBlue, fontWeight: '600' }, disabled: { opacity: 0.4 }, warningActions: { flexDirection: 'row', gap: 10 }, warningButton: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
}));
