import { useEffect, useRef, useState } from 'react';
import { useColorScheme, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Brand, byScheme, Night } from '@/constants/brand';
import { messagingRepository, MessageRejectedError } from '@/data/messaging-repository';
import type { DirectMessage } from '@/utils/direct-messaging';
import { chatPreview } from '@/utils/chat-content';
import { ActionNotice } from './product-ui';
import { ThemedText } from './themed-text';
import { SocialIcon, type SocialIconName } from './social-icon';

export function DirectMessageActions({ message, ownerId, onClose, onQuote, onForward, onReport, onChanged }: {
  message: DirectMessage | null; ownerId: string; onClose: () => void; onQuote: (message: DirectMessage) => void; onForward: (message: DirectMessage) => void; onReport: (message: DirectMessage) => void;
  onChanged: (state: { id: string; hidden: boolean; recalled: boolean }) => void;
}) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const next = useRef<(() => void) | null>(null);
  const afterDismiss = () => { const callback = next.current; next.current = null; callback?.(); };
  const choose = (callback: (message: DirectMessage) => void) => {
    if (!message) return;
    const captured = message;
    if (Platform.OS !== 'android') next.current = () => callback(captured);
    onClose(); if (Platform.OS === 'android') callback(captured);
  };
  return <Modal visible={Boolean(message)} transparent animationType="slide" onDismiss={afterDismiss} onRequestClose={onClose}><SafeAreaProvider><SafeAreaView style={styles.backdrop}><View style={styles.sheet} accessibilityViewIsModal>
    {message ? <MessageMenu key={message.id} message={message} ownerId={ownerId} onClose={onClose} onQuote={() => choose(onQuote)} onForward={() => choose(onForward)} onReport={() => choose(onReport)} onChanged={onChanged} /> : null}
  </View></SafeAreaView></SafeAreaProvider></Modal>;
}
function MessageMenu({ message, ownerId, onClose, onQuote, onForward, onReport, onChanged }: {
  message: DirectMessage; ownerId: string; onClose: () => void; onQuote: () => void; onForward: () => void; onReport: () => void;
  onChanged: (state: { id: string; hidden: boolean; recalled: boolean }) => void;
}) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const [mode, setMode] = useState<'menu' | 'delete' | 'recall'>('menu'), [busy, setBusy] = useState(false), [pending, setPending] = useState(false), [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(() => Date.now() - Date.parse(message.created_at) > 5 * 60_000);
  const active = useRef(true), acting = useRef(false);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  useEffect(() => { const timer = setTimeout(() => setExpired(true), Math.max(0, Date.parse(message.created_at) + 5 * 60_000 - Date.now())); return () => clearTimeout(timer); }, [message.created_at]);
  const run = async () => {
    if (!message || acting.current || mode === 'menu') return;
    acting.current = true; setBusy(true); setError(null);
    try {
      let state: { id: string; hidden: boolean; recalled: boolean };
      if (pending) {
        const row = (await messagingRepository.messageStates(message.thread_id, [message.id]))[0];
        if (!row) throw Error('这条消息当前不可读取，请重新加载聊天核对。');
        state = { id: row.id, hidden: 'hidden' in row && row.hidden, recalled: 'recalled' in row && Boolean(row.recalled) };
        if (mode === 'delete' ? !state.hidden : !state.recalled) { setPending(false); setError('这次操作尚未生效，可以再次确认。'); return; }
      } else {
        setPending(true);
        state = await messagingRepository.messageAction(message.id, mode, ownerId);
      }
      if (active.current) { onChanged(state); onClose(); }
    } catch (reason) { if (active.current) { if (reason instanceof MessageRejectedError) setPending(false); setError(reason instanceof Error ? reason.message : '结果待核对，请重新加载。'); } }
    finally { acting.current = false; if (active.current) setBusy(false); }
  };
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.menuContent}>
    <View style={styles.handle} /><ThemedText numberOfLines={2} style={styles.preview}>{message ? chatPreview(message.body) : ''}</ThemedText>
    {mode === 'menu' ? <View style={styles.group}>
      <MessageMenuAction label="引用" icon="comment" disabled={busy} onPress={onQuote} /><MessageMenuAction label="转发" icon="share" disabled={busy} onPress={onForward} /><MessageMenuAction label="删除" icon="trash" destructive disabled={busy} onPress={() => setMode('delete')} />
      {message.sender_id !== ownerId && <MessageMenuAction label="举报这条消息" icon="hide" disabled={busy} onPress={onReport} />}
      {message.sender_id === ownerId && !message.recalled && !expired ? <MessageMenuAction label="撤回" icon="hide" destructive disabled={busy} onPress={() => setMode('recall')} /> : null}
    </View> : <View style={styles.confirmation}><ThemedText style={styles.title}>{mode === 'delete' ? '删除这条消息？' : '撤回这条消息？'}</ThemedText><ThemedText style={styles.explanation}>{mode === 'delete' ? '只从你的聊天中移除，对方的记录不受影响。' : '双方聊天中会显示撤回提示。已保存或转发的内容无法一并收回。'}</ThemedText>{error ? <ActionNotice message={error} tone={pending ? 'uncertain' : 'error'} /> : null}<Pressable accessibilityRole="button" disabled={busy} onPress={() => { void run(); }} style={styles.confirm}><ThemedText style={styles.confirmLabel}>{busy ? '处理中…' : pending ? '核对操作结果' : mode === 'delete' ? '确认删除' : '确认撤回'}</ThemedText></Pressable></View>}
    <Pressable accessibilityRole="button" disabled={busy} onPress={onClose} style={styles.cancel}><ThemedText style={styles.cancelLabel}>{pending ? '关闭（不会撤销操作）' : '取消'}</ThemedText></Pressable>
  </ScrollView>;
}
function MessageMenuAction({ label, icon, onPress, disabled, destructive = false }: { label: string; icon: SocialIconName; onPress: () => void; disabled: boolean; destructive?: boolean }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={styles.action}><View style={[styles.icon, destructive && styles.dangerIcon]}><SocialIcon name={icon} size={20} color={destructive ? night?.danger ?? '#B85846' : night?.link ?? Brand.blueStrong} /></View><ThemedText style={[styles.label, destructive && styles.danger]}>{label}</ThemedText></Pressable>;
}
const sheets = byScheme(night => StyleSheet.create({
  menuContent: { padding: 16, gap: 14 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#14233B55' }, sheet: { maxWidth: 520, maxHeight: '95%', width: '100%', alignSelf: 'center', backgroundColor: night?.inset ?? '#F7FAFB', borderRadius: 24, overflow: 'hidden' }, handle: { width: 34, height: 4, backgroundColor: night?.border ?? Brand.blueBorder, borderRadius: 2, alignSelf: 'center' }, preview: { fontSize: 13, lineHeight: 21, color: night?.muted ?? '#71838A', paddingHorizontal: 8, paddingVertical: 4 }, group: { borderRadius: 18, backgroundColor: night?.surface ?? '#FFFFFF', paddingHorizontal: 12 }, action: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: night?.border ?? '#EFF2F4' }, icon: { width: 34, height: 34, borderRadius: 11, backgroundColor: night?.tint ?? Brand.blueSoft, alignItems: 'center', justifyContent: 'center' }, dangerIcon: { backgroundColor: night?.alert ?? '#FFF0EA' }, label: { fontSize: 16, lineHeight: 24, color: night?.ink ?? Brand.ink }, danger: { color: night?.danger ?? '#B85846' }, confirmation: { gap: 14, padding: 12 }, title: { fontSize: 19, lineHeight: 27, fontWeight: '600' }, explanation: { fontSize: 14, lineHeight: 23, color: night?.muted ?? '#71838A' }, confirm: { minHeight: 48, backgroundColor: Brand.blue, alignItems: 'center', justifyContent: 'center', borderRadius: 15 }, confirmLabel: { fontSize: 15, lineHeight: 23, color: Brand.onBlue, fontWeight: '600' }, cancel: { minHeight: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: night?.surface ?? '#FFFFFF', borderRadius: 15 }, cancelLabel: { fontSize: 14, lineHeight: 22, color: night?.muted ?? '#71838A' },
}));
