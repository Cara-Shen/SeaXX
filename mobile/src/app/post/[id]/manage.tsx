import { useCallback, useRef, useState } from 'react';
import { Link, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/auth/auth-context';
import { Brand } from '@/constants/brand';
import { ActionNotice, EmptyState, ErrorState, LoadingState, MobileTopBar, PrimaryButton } from '@/components/product-ui';
import { ThemedText } from '@/components/themed-text';
import { SocialIcon } from '@/components/social-icon';
import { PostVisibilityChoice } from '@/components/post-visibility-choice';
import { ownedPostsRepository } from '@/data/owned-posts-repository';
import { startFocusedRequest } from '@/utils/focused-request';
import { ownedPostLabels, visibilityLabels, type OwnedPostAction, type OwnedPostState } from '@/utils/owned-posts';

const actionCopy = {
  public: ['设为公开？', '这篇帖子将可以被浏览、搜索和分享。', '设为公开'],
  only_me: ['仅自己可见？', '其他人将无法打开这篇帖子，已有点赞和收藏记录会保留。', '确认修改'],
  archive: ['存档这篇帖子？', '存档后从公开区域和发布列表移除，你可以在「我的 → 存档」找到并恢复。', '确认存档'],
  trash: ['移至回收站？', '帖子不会立即清空，可在「我的 → 回收站」恢复。', '移至回收站'],
  restore: ['恢复这篇帖子？', '恢复后先设为仅自己可见，你可以查看后再选择公开。', '恢复为仅自己可见'],
} as const;
export default function ManagePost() {
  const { id } = useLocalSearchParams<{ id: string }>(), { session } = useAuth();
  return <ManagePostContent key={`${id}:${session?.user.id ?? 'guest'}`} id={id} accountId={session?.user.id} />;
}
function ManagePostContent({ id, accountId }: { id: string; accountId?: string }) {
  'use no memo';
  const [state, setState] = useState<OwnedPostState | null>(null), [phase, setPhase] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [revision, setRevision] = useState(0), [intent, setIntent] = useState<OwnedPostAction | null>(null), [busy, setBusy] = useState(false), [uncertain, setUncertain] = useState(false), [message, setMessage] = useState<string | null>(null);
  const working = useRef(false), live = useRef(false);
  usePreventRemove(busy, () => {});
  useFocusEffect(useCallback(() => {
    void revision; live.current = true;
    if (!accountId) { setPhase('ready'); return () => { live.current = false; }; }
    const stop = startFocusedRequest(async () => await ownedPostsRepository.enabled() ? { enabled: true, state: await ownedPostsRepository.state(id) } : { enabled: false, state: null }, {
      onStart: () => setPhase('loading'), onData: result => { setState(result.state); setPhase(result.enabled ? 'ready' : 'missing'); setUncertain(false); setMessage(null); }, onError: () => setPhase('error'), onSettled: () => {},
    });
    return () => { live.current = false; stop(); };
  }, [accountId, id, revision]));
  const change = async () => {
    if (!state || !intent || working.current || uncertain) return;
    working.current = true; setBusy(true); setMessage(null);
    try { const next = await ownedPostsRepository.change(state, intent); if (live.current) { setState(next); setIntent(null); } }
    catch (error) { if (live.current) { setUncertain(true); setIntent(null); setMessage(error instanceof Error ? error.message : '操作结果待核对。'); } }
    finally { working.current = false; if (live.current) setBusy(false); }
  };
  return <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
    <MobileTopBar title="管理帖子" onBack={() => { if (!working.current) { if (router.canGoBack()) router.back(); else router.replace('/profile'); } }} />
    <ScrollView contentContainerStyle={styles.content}>
      {!accountId ? <EmptyState title="需要登录" description="登录后管理自己的帖子。" /> : phase === 'loading' ? <LoadingState label="正在读取帖子状态…" /> : phase === 'error' ? <ErrorState message="帖子状态加载失败，原内容未更改。" onRetry={() => setRevision(value => value + 1)} /> : phase === 'missing' ? <EmptyState title="帖子管理尚待启用" description="当前内容保持原样，请更新后再试。" /> : !state ? <EmptyState title="无法管理这篇帖子" description="它可能不存在，或不属于当前账户。" /> : <>
        <ThemedText numberOfLines={2} style={styles.postTitle}>{state.title}</ThemedText>
        <View style={styles.status}><View style={styles.statusIcon}><SocialIcon name={state.section === 'trashed' ? 'trash' : state.visibility === 'only_me' ? 'lock' : 'eye'} size={24} color={Brand.blueStrong} /></View><View style={styles.statusCopy}><ThemedText style={styles.statusTitle}>{state.section === 'active' ? visibilityLabels[state.visibility] : `已移入${ownedPostLabels[state.section]}`}</ThemedText><ThemedText style={styles.hint}>{state.section === 'active' ? '你可以随时调整普通帖子的可见范围' : '内容和互动记录保留，可恢复查看'}</ThemedText></View></View>
        {!state.manageable ? <EmptyState title="暂不能调整" description="活动帖沿用公开发布；被限制的内容不能通过恢复重新公开。" /> : <>
          {state.section === 'active' ? <>
            <PostVisibilityChoice value={state.visibility} disabled={busy || uncertain} onChange={value => { if (value !== state.visibility) setIntent(value); }} />
            <View style={styles.actions}><Link href={{ pathname: '/post/[id]/edit', params: { id } }} asChild><Pressable disabled={busy || uncertain} style={styles.row}><SocialIcon name="edit" size={20} color={Brand.blueStrong} /><ThemedText style={styles.rowLabel}>编辑内容</ThemedText><ThemedText style={styles.chevron}>›</ThemedText></Pressable></Link><Pressable accessibilityRole="button" accessibilityLabel="存档" disabled={busy || uncertain} onPress={() => setIntent('archive')} style={styles.row}><SocialIcon name="drafts" size={20} color={Brand.blueStrong} /><ThemedText style={styles.rowLabel}>存档</ThemedText><ThemedText style={styles.chevron}>›</ThemedText></Pressable></View>
          </> : <PrimaryButton disabled={busy || uncertain} label="恢复帖子" onPress={() => setIntent('restore')} />}
          {state.section !== 'trashed' ? <Pressable accessibilityRole="button" accessibilityLabel="删除帖子" disabled={busy || uncertain} onPress={() => setIntent('trash')} style={styles.delete}><SocialIcon name="trash" size={19} color="#BE4D55" /><ThemedText style={styles.deleteText}>删除帖子</ThemedText></Pressable> : <ThemedText style={styles.hint}>回收站暂不自动清空。</ThemedText>}
        </>}
        {message ? <ActionNotice tone="uncertain" message={message} /> : null}
        {uncertain ? <PrimaryButton label="核对帖子状态" onPress={() => setRevision(value => value + 1)} /> : null}
      </>}
    </ScrollView>
    <Modal visible={intent !== null} transparent animationType="fade" onRequestClose={() => { if (!working.current) setIntent(null); }}>
      <SafeAreaProvider><View style={styles.backdrop}><SafeAreaView edges={['bottom']} style={styles.confirm} accessibilityViewIsModal>
        <View style={styles.handle} /><ThemedText numberOfLines={2} style={styles.hint}>{state?.title}</ThemedText><ThemedText style={styles.confirmTitle}>{intent ? actionCopy[intent][0] : ''}</ThemedText><ThemedText style={styles.confirmHint}>{intent ? actionCopy[intent][1] : ''}</ThemedText>
        <PrimaryButton label={busy ? '正在处理…' : intent ? actionCopy[intent][2] : ''} disabled={busy} onPress={() => { void change(); }} />
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => setIntent(null)} style={styles.cancel}><ThemedText style={styles.hint}>保留原状态</ThemedText></Pressable>
      </SafeAreaView></View></SafeAreaProvider>
    </Modal>
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  postTitle: { fontSize: 22, lineHeight: 32, color: Brand.ink, fontWeight: '600' }, root: { flex: 1, backgroundColor: '#F6F9FA' }, content: { padding: 20, gap: 22, width: '100%', maxWidth: 720, alignSelf: 'center' }, status: { padding: 16, backgroundColor: Brand.blueSoft, borderRadius: 20, flexDirection: 'row', gap: 14, alignItems: 'center' }, statusIcon: { width: 44, height: 44, backgroundColor: '#FFFFFF', borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, statusCopy: { flex: 1 }, statusTitle: { fontSize: 17, lineHeight: 26, fontWeight: '600', color: Brand.ink }, hint: { fontSize: 13, lineHeight: 22, color: '#71838A' }, actions: { borderRadius: 18, backgroundColor: '#FFFFFF', paddingHorizontal: 16 }, row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12 }, rowLabel: { flex: 1, fontSize: 15, color: Brand.ink }, chevron: { color: '#A3B3B8', fontSize: 24 }, delete: { minHeight: 54, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: '#FFF0F0' }, deleteText: { fontSize: 15, color: '#BE4D55' }, backdrop: { flex: 1, backgroundColor: 'rgba(20,42,49,0.28)', justifyContent: 'flex-end' }, confirm: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, gap: 16 }, handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#DCE7E9', alignSelf: 'center', marginBottom: 8 }, confirmTitle: { fontSize: 20, lineHeight: 30, color: Brand.ink, fontWeight: '600' }, confirmHint: { fontSize: 14, lineHeight: 24, color: '#71838A', marginBottom: 4 }, cancel: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
