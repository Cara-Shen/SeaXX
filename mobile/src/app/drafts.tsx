import { Link, router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/auth/auth-context';
import { EmptyState, ErrorState, LoadingState, MobileTopBar, PrimaryButton } from '@/components/product-ui';
import { ThemedText } from '@/components/themed-text';
import { draftStorage } from '@/data/draft-storage';
import type { DraftSummary } from '@/utils/saved-drafts';
import { startFocusedRequest } from '@/utils/focused-request';

export default function Drafts() {
  const { session, isLoading } = useAuth();
  return isLoading ? <SafeAreaView style={styles.root}><LoadingState label="正在检查账户…" /></SafeAreaView> : <DraftList key={session?.user.id ?? 'guest'} owner={session?.user.id} />;
}
function DraftList({ owner }: { owner?: string }) {
  'use no memo'; // Explicit retry must renew the focus-scoped read after compilation.
  const [rows, setRows] = useState<DraftSummary[]>([]), [loading, setLoading] = useState(true), [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0), [deleting, setDeleting] = useState(false), [candidate, setCandidate] = useState<DraftSummary | null>(null);
  const deleteLock = useRef(false);
  useFocusEffect(useCallback(() => {
    // Explicit retry revision also renews this focus-scoped read.
    void revision;
    if (!owner) { setLoading(false); return; }
    return startFocusedRequest(() => draftStorage.list(owner), {
      onStart: () => { setLoading(true); setError(null); }, onData: setRows,
      onError: reason => setError(reason instanceof Error ? reason.message : '草稿读取失败。'), onSettled: () => setLoading(false),
    });
  }, [owner, revision]));
  const remove = async () => {
    if (!owner || !candidate || deleteLock.current) return;
    deleteLock.current = true; setDeleting(true); setError(null);
    try { await draftStorage.remove(owner, candidate.id); setCandidate(null); setRevision(value => value + 1); }
    catch (reason) { setCandidate(null); setError(reason instanceof Error ? reason.message : '草稿删除失败。'); }
    finally { deleteLock.current = false; setDeleting(false); }
  };
  return <SafeAreaView style={styles.root}>
    <MobileTopBar title="草稿箱" onBack={() => { if (router.canGoBack()) router.back(); else router.replace('/profile'); }} />
    <ScrollView contentContainerStyle={styles.content}>
      <ThemedText type="small" themeColor="textSecondary">仅保存在本机 · 不会自动发布或跨设备同步</ThemedText>
      {!owner ? <Link href="/sign-in" asChild><Pressable style={styles.action}><ThemedText themeColor="primary">登录后查看自己的草稿</ThemedText></Pressable></Link>
        : loading ? <LoadingState label="正在读取草稿…" variant="list" />
        : error ? <ErrorState message={error} onRetry={() => setRevision(value => value + 1)} />
        : !rows.length ? <EmptyState title="还没有草稿" description="编辑时点“存草稿”，之后可以在这里继续。" />
        : rows.map(row => <View key={row.id} style={styles.row}>
          <Link href={{ pathname: row.mode === 'event' ? '/compose-event' : '/compose-post', params: { draft: row.id } }} asChild><Pressable style={styles.item} accessibilityLabel={`继续编辑草稿：${row.title}`}>
            <ThemedText type="small" themeColor="primary">{row.mode === 'event' ? '活动' : '动态'}{row.hasImage ? ' · 有图片' : ''}{row.publication ? ' · 发布待核对' : ''}</ThemedText>
            <ThemedText type="smallBold" numberOfLines={2}>{row.title}</ThemedText>
            {row.excerpt ? <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>{row.excerpt}</ThemedText> : null}
            <ThemedText style={styles.date}>{new Date(row.updatedAt).toLocaleString('zh-CN')}</ThemedText>
          </Pressable></Link>
          <Pressable accessibilityRole="button" accessibilityLabel={`删除草稿：${row.title}`} onPress={() => setCandidate(row)} style={styles.action}><ThemedText type="small" themeColor="textSecondary">删除</ThemedText></Pressable>
        </View>)}
    </ScrollView>
    <Modal visible={Boolean(candidate)} transparent onRequestClose={() => { if (!deleting) setCandidate(null); }}>
      <SafeAreaProvider><SafeAreaView style={styles.backdrop}><View style={styles.dialog} accessibilityViewIsModal>
        <ThemedText type="smallBold">删除这份本机草稿？</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">删除后无法从草稿箱恢复。不会删除相册照片，也不会撤回已提交或可能已发布的帖子。</ThemedText>
        <PrimaryButton label={deleting ? '删除中…' : '确认删除草稿'} busy={deleting} onPress={() => { void remove(); }} />
        <Pressable accessibilityRole="button" disabled={deleting} style={styles.action} onPress={() => setCandidate(null)}><ThemedText>取消</ThemedText></Pressable>
      </View></SafeAreaView></SafeAreaProvider>
    </Modal>
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' }, content: { padding: 20, gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#ECEFF3', paddingBottom: 16 },
  item: { flex: 1, gap: 7, paddingVertical: 8 }, action: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  date: { fontSize: 11, color: '#8993A3', lineHeight: 18 },
  backdrop: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#14233B55' },
  dialog: { backgroundColor: '#FFFFFF', padding: 24, borderRadius: 20, gap: 16 },
});
