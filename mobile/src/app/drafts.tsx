import { byScheme, Night } from '@/constants/brand';
import { Image } from 'expo-image';
import { Link, router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { useColorScheme, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/auth/auth-context';
import { EmptyState, ErrorState, LoadingState, MobileTopBar, PostCover, PrimaryButton } from '@/components/product-ui';
import { ThemedText } from '@/components/themed-text';
import { draftStorage } from '@/data/draft-storage';
import type { DraftSummary } from '@/utils/saved-drafts';
import { startFocusedRequest } from '@/utils/focused-request';

function Thumbnail({ row }: { row: DraftSummary }) {
  const dark = useColorScheme() === 'dark';
  const uri = row.thumbnail;
  const [failed, setFailed] = useState(false);
  const size = { width: 82, height: 98, borderRadius: 12, backgroundColor: dark ? Night.inset : '#F5F6F8' };
  if (!row.hasImage) return row.coverText ? <PostCover title={row.coverText} thumbnail coverStyle={row.coverStyle} style={size} /> : null;
  return !failed && uri && /^(file:|blob:|data:image)/.test(uri)
    ? <Image source={{ uri }} cachePolicy="none" onError={() => setFailed(true)} style={size} />
    : <View style={[size, { justifyContent: 'center', alignItems: 'center' }]}><ThemedText type="small" themeColor="textSecondary">图片失效{'\n'}请重新选</ThemedText></View>;
}

export default function Drafts() {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const { session, isLoading } = useAuth();
  return isLoading ? <SafeAreaView style={styles.root}><LoadingState label="正在检查账户…" /></SafeAreaView> : <DraftList key={session?.user.id ?? 'guest'} owner={session?.user.id} />;
}
function DraftList({ owner }: { owner?: string }) {
  'use no memo'; // Explicit retry must renew the focus-scoped read after compilation.
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const [rows, setRows] = useState<DraftSummary[]>([]), [loading, setLoading] = useState(true), [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0), [deleting, setDeleting] = useState(false), [candidate, setCandidate] = useState<DraftSummary | null>(null);
  const [confirm, setConfirm] = useState(false);
  const deleteLock = useRef(false);
  useFocusEffect(useCallback(() => {
    // Explicit retry revision also renews this focus-scoped read.
    void revision;
    if (!owner) { setLoading(false); return; }
    const urls: string[] = [];
    const stop = startFocusedRequest<DraftSummary[]>(() => draftStorage.list(owner), {
      onStart: () => { setLoading(true); setError(null); },
      onData: items => setRows(items.map(row => {
        if (!row.previewBlob) return row;
        const thumbnail = URL.createObjectURL(row.previewBlob);
        urls.push(thumbnail);
        return { ...row, thumbnail };
      })),
      onError: reason => setError(reason instanceof Error ? reason.message : '草稿读取失败。'), onSettled: () => setLoading(false),
    });
    return () => { stop(); urls.forEach(url => URL.revokeObjectURL(url)); };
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
            <Thumbnail key={row.thumbnail} row={row} />
            <View style={{ flex: 1, gap: 4 }}><ThemedText type="small" themeColor="primary">{row.mode === 'event' ? '活动' : '动态'}{row.hasImage ? ` · ${row.count} 张` : ''}{row.publication ? ' · 发布待核对' : ''}</ThemedText>
            <ThemedText type="smallBold" numberOfLines={2}>{row.title}</ThemedText>
            {row.excerpt && row.excerpt !== row.title ? <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>{row.excerpt}</ThemedText> : null}
            <ThemedText style={styles.date}>{new Date(row.updatedAt).toLocaleString('zh-CN')}</ThemedText>
            </View>
          </Pressable></Link>
          <Pressable accessibilityRole="button" accessibilityLabel={`草稿操作：${row.title}`} onPress={() => { setConfirm(false); setCandidate(row); }} style={styles.action}><ThemedText themeColor="textSecondary">•••</ThemedText></Pressable>
        </View>)}
    </ScrollView>
    <Modal visible={Boolean(candidate)} transparent onRequestClose={() => { if (!deleting) setCandidate(null); }}>
      <SafeAreaProvider><SafeAreaView style={styles.backdrop}><View style={styles.dialog} accessibilityViewIsModal>
        <ThemedText type="smallBold" numberOfLines={2}>{candidate?.title}</ThemedText>
        {!confirm ? <Pressable accessibilityRole="button" onPress={() => setConfirm(true)} style={styles.action}><ThemedText themeColor="error">删除草稿</ThemedText></Pressable> : <>
        <ThemedText type="smallBold">删除这份本机草稿？</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">删除后无法从草稿箱恢复。不会删除相册照片，也不会撤回已提交或可能已发布的帖子。</ThemedText>
        <PrimaryButton label={deleting ? '删除中…' : '确认删除草稿'} busy={deleting} onPress={() => { void remove(); }} />
        </>}
        <Pressable accessibilityRole="button" disabled={deleting} style={styles.action} onPress={() => setCandidate(null)}><ThemedText>取消</ThemedText></Pressable>
      </View></SafeAreaView></SafeAreaProvider>
    </Modal>
  </SafeAreaView>;
}
const sheets = byScheme(night => StyleSheet.create({
  root: { flex: 1, backgroundColor: night?.surface ?? '#FFFFFF' }, content: { padding: 20, gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: night?.border ?? '#ECEFF3', paddingBottom: 16 },
  item: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }, action: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  date: { fontSize: 11, color: night?.muted ?? '#8993A3', lineHeight: 18 },
  backdrop: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#14233B55' },
  dialog: { backgroundColor: night?.surface ?? '#FFFFFF', padding: 24, borderRadius: 20, gap: 16 },
}));
