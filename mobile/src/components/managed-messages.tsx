import { Brand, byScheme, Night } from '@/constants/brand';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { useColorScheme, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useConversationInbox } from '@/hooks/use-conversation-inbox';
import { conversationKey, type ConversationEntry } from '@/utils/conversation-inbox';
import { ActivityShortcuts } from './activity-shortcuts';
import { ConversationRow } from './conversation-row';
import { EmptyState, ErrorState, LoadingState, PageHeader, PrimaryButton, Screen } from './product-ui';
import { SocialIcon } from './social-icon';
import { ThemedText } from './themed-text';

export function ManagedMessages({ ownerId, fallback }: { ownerId: string; fallback: ReactNode }) {
  return <ManagedInbox key={ownerId} ownerId={ownerId} fallback={fallback} />;
}
function ManagedInbox({ ownerId, fallback }: { ownerId: string; fallback: ReactNode }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  const inbox = useConversationInbox(ownerId, 'all');
  const [refreshKey, setRefreshKey] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [removing, setRemoving] = useState<ConversationEntry | null>(null);
  if (inbox.enabled === false) return fallback;
  return <Screen quiet refreshing={inbox.loading && refreshKey > 0} onRefresh={inbox.busy ? undefined : () => { setRefreshKey(n => n + 1); inbox.retry(); }}>
    <PageHeader title="消息" description="让每次相遇，都有下文。" />
    <ActivityShortcuts refreshKey={refreshKey} key={`activity:${ownerId}`} />
    {inbox.actionError ? <View style={styles.notice}><ThemedText type="small" themeColor="textSecondary">{inbox.actionError}</ThemedText>{inbox.intent ? <Pressable accessibilityRole="button" disabled={inbox.busy} onPress={() => { void inbox.checkResult(); }} style={styles.retry}><ThemedText type="smallBold" themeColor="primary">核对操作结果</ThemedText></Pressable> : null}</View> : null}
    {inbox.error ? <ErrorState compact={Boolean(inbox.entries.length)} message={inbox.error} onRetry={inbox.retry} /> : null}
    {inbox.loading && !inbox.error && !inbox.entries.length ? <LoadingState label="正在加载消息…" variant="list" /> : !inbox.loading && !inbox.error && !inbox.entries.length ? <EmptyState title="还没有聊天" description="从同行主页开始，或加入一场活动讨论。" /> : null}
    <View style={styles.list}>{inbox.entries.map((entry, index) => <View key={conversationKey(entry)}>
      {entry.pinned && (index === 0 || !inbox.entries[index - 1].pinned) ? <ThemedText style={styles.section}>置顶会话</ThemedText> : !entry.pinned && index > 0 && inbox.entries[index - 1].pinned ? <ThemedText style={styles.section}>其他会话</ThemedText> : null}
      <ConversationRow entry={entry} expanded={expanded === conversationKey(entry)} disabled={inbox.busy || Boolean(inbox.intent) || inbox.loading} onExpand={open => setExpanded(open ? conversationKey(entry) : null)} onOpen={() => { setExpanded(null); router.push({ pathname: entry.kind === 'direct' ? '/chat/[id]' : '/event-chat/[id]', params: { id: entry.id } }); }} onPin={() => { setExpanded(null); void inbox.change({ entry, action: entry.pinned ? 'unpin' : 'pin' }); }} onDelete={() => { setExpanded(null); setRemoving({ ...entry }); }} />
    </View>)}</View>
    {inbox.hasMore ? <Pressable accessibilityRole="button" disabled={inbox.moreLoading || inbox.busy || Boolean(inbox.intent)} onPress={() => { setExpanded(null); void inbox.loadMore(); }} style={styles.retry}><ThemedText type="smallBold" themeColor="primary">{inbox.moreLoading ? '正在加载…' : '更多聊天'}</ThemedText></Pressable> : null}
    <Modal visible={Boolean(removing)} transparent animationType="fade" onRequestClose={() => setRemoving(null)}>
      <View style={styles.backdrop}><View accessibilityViewIsModal style={styles.dialog}>
        <View style={styles.deleteIcon}><SocialIcon name="trash" size={26} color={night?.danger ?? "#CE4B50"} /></View>
        <ThemedText style={styles.dialogTitle}>删除这段聊天？</ThemedText>
        <ThemedText numberOfLines={2} style={styles.target}>{removing?.name}</ThemedText>
        <ThemedText style={styles.description}>将清除你这边已有的聊天记录，并从消息列表移除，不影响对方。旧记录无法在你的聊天页恢复，新消息仍会出现。{removing?.kind === 'group' ? '这不会退出活动群。' : ''}</ThemedText>
        <PrimaryButton label="保留聊天" onPress={() => setRemoving(null)} />
        <Pressable accessibilityRole="button" accessibilityLabel="确认删除聊天记录" style={styles.confirm} onPress={() => { const entry = removing; setRemoving(null); if (entry) void inbox.change({ entry, action: 'clear' }); }}><ThemedText style={styles.confirmText}>删除聊天记录</ThemedText></Pressable>
      </View></View>
    </Modal>
  </Screen>;
}
const sheets = byScheme(night => StyleSheet.create({
  list: { gap: 2 }, section: { paddingVertical: 9, paddingLeft: 4, fontSize: 12, lineHeight: 18, color: night?.muted ?? '#7386A2' },
  notice: { padding: 14, borderRadius: 15, backgroundColor: night?.inset ?? Brand.blueTint }, retry: { minHeight: 44, justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(16,37,65,0.3)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  dialog: { width: '100%', maxWidth: 360, borderRadius: 26, padding: 24, backgroundColor: night?.surface ?? '#FFFFFF', gap: 12 },
  deleteIcon: { width: 52, height: 52, borderRadius: 18, backgroundColor: night?.alert ?? '#FFF0EF', justifyContent: 'center', alignItems: 'center' }, dialogTitle: { fontSize: 21, lineHeight: 29, fontWeight: '600' }, target: { fontSize: 14, lineHeight: 22, color: night?.muted ?? '#577295' }, description: { fontSize: 14, lineHeight: 24, color: night?.muted ?? '#718099', marginBottom: 8 },
  confirm: { minHeight: 48, alignItems: 'center', justifyContent: 'center' }, confirmText: { color: night?.danger ?? '#CE4B50', fontSize: 15, lineHeight: 22, fontWeight: '600' },
}));
