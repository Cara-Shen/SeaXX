import { Brand, byScheme } from '@/constants/brand';
import { router } from 'expo-router';
import { useColorScheme, Pressable, StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/auth-context';
import { EmptyState, ErrorState, LoadingState, PageHeader, PrimaryButton, Screen } from '@/components/product-ui';
import { UserAvatar } from '@/components/user-avatar';
import { ThemedText } from '@/components/themed-text';
import { EventGroupInbox } from '@/components/event-group-inbox';
import { useMessagingInbox } from '@/hooks/use-messaging-inbox';
import { useTheme } from '@/hooks/use-theme';
import { chatPreview } from '@/utils/chat-content';
import { ActivityShortcuts } from '@/components/activity-shortcuts';
import { ManagedMessages } from '@/components/managed-messages';

export default function MessagesScreen() {
  const { session, isLoading } = useAuth();
  const ownerId = session?.user.id ?? null;
  const fallback = <Inbox key={ownerId ?? 'guest'} ownerId={ownerId} authLoading={isLoading} />;
  return ownerId && !isLoading ? <ManagedMessages key={ownerId} ownerId={ownerId} fallback={fallback} /> : fallback;
}
function Inbox({ ownerId, authLoading }: { ownerId: string | null; authLoading: boolean }) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const theme = useTheme();
  const { entries, loading, error, connected, retry, hasOlder, olderLoading, loadOlder } = useMessagingInbox(ownerId);
  return (
    <Screen quiet>
      <PageHeader title="消息" description="让每次相遇，都有下文。" />
      {ownerId && !authLoading ? <ActivityShortcuts key={`activity:${ownerId}`} /> : null}
      {ownerId ? <View style={styles.section}><View style={styles.sectionMark} /><ThemedText style={styles.sectionTitle}>私聊</ThemedText></View> : null}
      {authLoading ? <LoadingState label="正在加载账户…" /> : !ownerId ? (
        <><EmptyState title="登录后开始聊天" description="从同行主页认识彼此。" /><PrimaryButton label="登录" onPress={() => router.push('/sign-in')} /></>
      ) : error && !entries.length ? <ErrorState message={error} onRetry={retry} /> : loading && !entries.length ? <LoadingState label="正在加载消息…" variant="list" /> : (
        <>
          {error ? <ErrorState compact message={error} onRetry={retry} /> : null}
          {!connected ? <Pressable accessibilityRole="button" onPress={retry} style={styles.sync}><ThemedText type="small" themeColor="textSecondary">实时连接暂不可用 · 点此重新加载</ThemedText></Pressable> : null}
          {!entries.length ? <EmptyState title="还没有聊天" description="从用户主页点“聊聊”，发送第一句。" /> : (
            <View style={[styles.list, { backgroundColor: theme.backgroundElement }]}>
              {entries.map((entry, index) => (
                <Pressable key={entry.thread_id} accessibilityRole="button" accessibilityLabel={`与${entry.name}的聊天，${entry.unread}条未读`}
                  onPress={() => router.push({ pathname: '/chat/[id]', params: { id: entry.thread_id } })}
                  style={({ pressed }) => [styles.row, index < entries.length - 1 && { borderBottomColor: theme.border, borderBottomWidth: StyleSheet.hairlineWidth }, { opacity: pressed ? 0.7 : 1 }]}>
                  {entry.peer_deleted ? null : <UserAvatar profileId={entry.peer_id} size={50} />}
                  <View style={styles.copy}>
                    <View style={styles.nameRow}>
                      <ThemedText numberOfLines={1} style={styles.name}>{entry.name}</ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">{new Date(entry.created_at).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })}</ThemedText>
                    </View>
                    <View style={styles.previewRow}>
                      <ThemedText type="small" themeColor="textSecondary" numberOfLines={1} style={styles.preview}>{chatPreview(entry.preview)}</ThemedText>
                      {entry.unread > 0 ? <View style={[styles.badge, { backgroundColor: theme.primary }]}><ThemedText style={styles.badgeText}>{entry.unread > 99 ? '99+' : entry.unread}</ThemedText></View> : null}
                    </View>
                  </View>
                </Pressable>
              ))}
            </View>
          )}
          {hasOlder ? <Pressable accessibilityRole="button" disabled={olderLoading} onPress={() => { void loadOlder(); }} style={styles.sync}><ThemedText type="smallBold" themeColor="primary">{olderLoading ? '正在加载…' : '更多聊天'}</ThemedText></Pressable> : null}
        </>
      )}
      {!authLoading && ownerId ? <EventGroupInbox key={ownerId} ownerId={ownerId} /> : null}
    </Screen>
  );
}
const sheets = byScheme(night => StyleSheet.create({
  section: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 }, sectionMark: { width: 4, height: 15, backgroundColor: Brand.blue, borderRadius: 2 }, sectionTitle: { fontSize: 14, lineHeight: 22, color: night?.ink ?? '#344A69', fontWeight: '600' },
  sync: { minHeight: 44, justifyContent: 'center' },
  list: { borderRadius: 18, overflow: 'hidden' },
  row: { minHeight: 88, paddingHorizontal: 12, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 13 },
  copy: { flex: 1, minWidth: 0, gap: 7 },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { fontSize: 16, lineHeight: 22, fontWeight: '800', flex: 1 },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  preview: { flex: 1 },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: Brand.onBlue, fontSize: 11, lineHeight: 14, fontWeight: '800' },
}));
