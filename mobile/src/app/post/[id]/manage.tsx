import { useCallback, useRef, useState } from 'react';
import { Link, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useColorScheme, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/auth/auth-context';
import { Brand, byScheme, Night } from '@/constants/brand';
import { ActionNotice, EmptyState, ErrorState, LoadingState, MobileTopBar, PrimaryButton } from '@/components/product-ui';
import { ThemedText } from '@/components/themed-text';
import { SocialIcon } from '@/components/social-icon';
import { PostVisibilityChoice } from '@/components/post-visibility-choice';
import { publishOwnedState } from '@/hooks/use-owned-post-service';
import { contentRepository } from '@/data/content-repository';
import type { CommunityEvent } from '@/data/fixtures';
import { ownedPostsRepository } from '@/data/owned-posts-repository';
import { startFocusedRequest } from '@/utils/focused-request';
import { ownedPostLabels, visibilityLabels, type OwnedPostAction, type OwnedPostState } from '@/utils/owned-posts';

const actionCopy = {
  cancelEvent: ['确认取消活动？', '取消后无法恢复或改期。原帖将标为已取消，关闭报名和新成员入群。原群成员仍可交流。', '确认取消活动'],
  public: ['设为公开？', '这篇帖子将可以被浏览、搜索和分享。', '设为公开'],
  only_me: ['仅自己可见？', '其他人将无法打开这篇帖子，已有点赞和收藏记录会保留。', '确认修改'],
  archive: ['存档这篇帖子？', '存档后从公开区域和发布列表移除，你可以在「我的 → 管理 → 存档」找到并恢复。', '确认存档'],
  trash: ['移至回收站？', '帖子不会立即清空，可在「我的 → 管理 → 回收站」恢复。', '移至回收站'],
  restore: ['恢复这篇帖子？', '恢复后先设为仅自己可见，你可以查看后再选择公开。', '恢复为仅自己可见'],
} as const;
export default function ManagePost() {
  const { id, editOnly } = useLocalSearchParams<{ id: string; editOnly?: string }>(), { session } = useAuth();
  return <ManagePostContent key={`${id}:${session?.user.id ?? 'guest'}`} id={id} editOnly={editOnly} accountId={session?.user.id} />;
}
function ManagePostContent({ id, accountId, editOnly }: { id: string; editOnly?: string; accountId?: string }) {
  'use no memo';
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  const [state, setState] = useState<OwnedPostState | null>(null), [phase, setPhase] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [revision, setRevision] = useState(0), [intent, setIntent] = useState<OwnedPostAction | 'cancelEvent' | null>(null), [busy, setBusy] = useState(false), [uncertain, setUncertain] = useState(false), [message, setMessage] = useState<string | null>(null);
  const [event, setEvent] = useState<CommunityEvent | null>(null);
  const [visibilityOpen, setVisibilityOpen] = useState(false);
  const working = useRef(false), live = useRef(false);
  usePreventRemove(busy, () => {});
  useFocusEffect(useCallback(() => {
    void revision; live.current = true;
    if (accountId && editOnly === 'event') {
      const stop = startFocusedRequest(() => contentRepository.getPost(id, false), {
        onStart: () => setPhase('loading'),
        onData: post => {
          setEvent(post?.authorId === accountId ? post.event ?? null : null);
          setPhase('ready'); setUncertain(false); setMessage(null);
        },
        onError: () => setPhase('error'), onSettled: () => {},
      });
      return () => { live.current = false; stop(); };
    }
    if (!accountId || editOnly) { setPhase('ready'); return () => { live.current = false; }; }
    const stop = startFocusedRequest(async () => await ownedPostsRepository.enabled() ? { enabled: true, state: await ownedPostsRepository.state(id) } : { enabled: false, state: null }, {
      onStart: () => setPhase('loading'), onData: result => { if (result.state) publishOwnedState(accountId, result.state); setState(result.state); setPhase(result.enabled ? 'ready' : 'missing'); setUncertain(false); setMessage(null); }, onError: () => setPhase('error'), onSettled: () => {},
    });
    return () => { live.current = false; stop(); };
  }, [accountId, id, revision, editOnly]));
  const change = async () => {
    if (!accountId || !intent || working.current || uncertain) return;
    if (intent === 'cancelEvent') {
      if (!event?.updatedAt || event.cancelled) return;
      working.current = true; setBusy(true);
      try {
        await ownedPostsRepository.cancelEvent(id, event.id, event.updatedAt);
        if (live.current) setEvent({ ...event, cancelled: true });
      } catch (error) {
        if (live.current) { setUncertain(true); setMessage(error instanceof Error ? error.message : '取消结果待核对。'); }
      } finally {
        working.current = false;
        if (live.current) { setBusy(false); setIntent(null); }
      }
      return;
    }
    if (!state) return;
    working.current = true; setBusy(true); setMessage(null);
    try { const next = await ownedPostsRepository.change(state, intent); if (live.current) { publishOwnedState(accountId, next); setState(next); setIntent(null); setVisibilityOpen(false); } }
    catch (error) { if (live.current) { setUncertain(true); setIntent(null); setMessage(error instanceof Error ? error.message : '操作结果待核对。'); } }
    finally { working.current = false; if (live.current) setBusy(false); }
  };
  const close = () => { if (!working.current) { if (router.canGoBack()) router.back(); else router.replace('/profile'); } };
  const edit = <Link replace href={{ pathname: '/post/[id]/edit', params: { id } }} asChild>
    <Pressable accessibilityRole="button" accessibilityLabel={editOnly === 'event' ? '编辑活动' : '编辑帖子'} disabled={busy || uncertain} style={styles.tile}>
      <View style={styles.icon}><SocialIcon name="edit" size={23} /></View>
      <ThemedText style={styles.label}>{editOnly === 'event' ? '编辑活动' : '编辑'}</ThemedText>
    </Pressable>
  </Link>;
  return <View style={styles.backdrop}>
    <Pressable accessibilityRole="button" accessibilityLabel="关闭管理菜单" style={StyleSheet.absoluteFill} onPress={close} />
    <SafeAreaView style={styles.root} edges={['bottom']}>
    <View style={styles.handle} />
    <MobileTopBar title={editOnly === 'event' ? '管理活动' : '管理帖子'} onBack={close} />
    <ScrollView contentContainerStyle={styles.content}>
      {!accountId ? <EmptyState title="需要登录" description="登录后管理自己的帖子。" /> : phase === 'loading' ? <LoadingState label="正在读取帖子状态…" /> : phase === 'error' ? <ErrorState message="帖子状态加载失败，原内容未更改。" onRetry={() => setRevision(value => value + 1)} /> : editOnly === 'event' && event ? <>
        <ThemedText style={styles.postTitle}>{event.title}</ThemedText>
        {event.cancelled ? <EmptyState title="活动已取消" description="原帖和群聊记录已保留。" /> : uncertain ?
          <><ActionNotice tone="uncertain" message={message ?? '取消结果待核对。'} /><PrimaryButton label="核对活动状态" onPress={() => setRevision(value => value + 1)} /></> :
          <View style={styles.actions}>{edit}
            {event.cancelled === false && <Pressable accessibilityRole="button" disabled={busy || !event.updatedAt} onPress={() => setIntent('cancelEvent')} style={styles.tile}>
              <View style={styles.icon}><SocialIcon name="hide" size={23} /></View><ThemedText style={[styles.label, { color: night?.danger ?? '#A13840' }]}>取消活动</ThemedText>
            </Pressable>}
          </View>}
      </> : editOnly === 'post' ? <View style={styles.actions}>{edit}</View> : phase === 'missing' ? <EmptyState title="帖子管理尚待启用" description="当前内容保持原样，请更新后再试。" /> : !state ? <EmptyState title="无法管理这篇帖子" description="它可能不存在，或不属于当前账户。" /> : <>
        <ThemedText numberOfLines={2} style={styles.postTitle}>{state.title}</ThemedText>
        {!state.manageable ? <EmptyState title="暂不能调整" description="活动帖沿用公开发布，被限制的内容不能通过恢复重新公开。" /> : <>
          <View style={styles.actions}>
            {state.section === 'active' ? <>
              {edit}
              <Pressable accessibilityRole="button" accessibilityLabel={`可见范围，当前${visibilityLabels[state.visibility]}`} accessibilityState={{ expanded: visibilityOpen }} disabled={busy || uncertain} style={styles.tile} onPress={() => setVisibilityOpen(value => !value)}>
                <View style={styles.icon}><SocialIcon name={state.visibility === 'only_me' ? 'lock' : 'eye'} size={23} /></View>
                <ThemedText style={styles.label}>{visibilityOpen ? '可见范围' : visibilityLabels[state.visibility]}</ThemedText>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="存档" disabled={busy || uncertain} onPress={() => setIntent('archive')} style={styles.tile}>
                <View style={styles.icon}><SocialIcon name="drafts" size={23} /></View><ThemedText style={styles.label}>存档</ThemedText>
              </Pressable>
            </> : <Pressable accessibilityRole="button" accessibilityLabel="恢复帖子" disabled={busy || uncertain} onPress={() => setIntent('restore')} style={styles.tile}>
              <View style={styles.icon}><SocialIcon name="eye" size={23} /></View><ThemedText style={styles.label}>恢复帖子</ThemedText>
            </Pressable>}
            {state.section !== 'trashed' && <Pressable accessibilityRole="button" accessibilityLabel="删除帖子" disabled={busy || uncertain} onPress={() => setIntent('trash')} style={styles.tile}>
              <View style={[styles.icon, { backgroundColor: night?.alert ?? '#FFF0F0' }]}><SocialIcon name="trash" size={23} color={night?.danger ?? '#BE4D55'} /></View>
              <ThemedText style={[styles.label, { color: night?.danger ?? '#BE4D55' }]}>删除</ThemedText>
            </Pressable>}
          </View>
          {state.section === 'active' && visibilityOpen && <PostVisibilityChoice value={state.visibility} disabled={busy || uncertain} onChange={value => { if (value !== state.visibility) setIntent(value); }} />}
          {state.section !== 'active' && <ThemedText style={styles.hint}>当前在{ownedPostLabels[state.section]}，恢复后仅自己可见。</ThemedText>}
        </>}
        {message ? <ActionNotice tone="uncertain" message={message} /> : null}
        {uncertain ? <PrimaryButton label="核对帖子状态" onPress={() => setRevision(value => value + 1)} /> : null}
      </>}
    </ScrollView>
    </SafeAreaView>
    <Modal visible={intent !== null} transparent animationType="fade" onRequestClose={() => { if (!working.current) setIntent(null); }}>
      <SafeAreaProvider><View style={styles.backdrop}><SafeAreaView edges={['bottom']} style={styles.confirm} accessibilityViewIsModal>
        <View style={styles.handle} /><ThemedText numberOfLines={2} style={styles.hint}>{event?.title ?? state?.title}</ThemedText><ThemedText style={styles.confirmTitle}>{intent ? actionCopy[intent][0] : ''}</ThemedText><ThemedText style={styles.confirmHint}>{intent ? actionCopy[intent][1] : ''}</ThemedText>
        <PrimaryButton label={busy ? '正在处理…' : intent ? actionCopy[intent][2] : ''} disabled={busy} onPress={() => { void change(); }} />
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => setIntent(null)} style={styles.cancel}><ThemedText style={styles.hint}>保留原状态</ThemedText></Pressable>
      </SafeAreaView></View></SafeAreaProvider>
    </Modal>
  </View>;
}
const sheets = byScheme(night => StyleSheet.create({
  root: { maxHeight: '88%', paddingTop: 10, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: night?.surface ?? '#FFFFFF', overflow: 'hidden' },
  content: { padding: 16, paddingBottom: 24, gap: 18 },
  postTitle: { fontSize: 15, fontWeight: '600', textAlign: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  tile: { minWidth: 62, flex: 1, maxWidth: 104, alignItems: 'center', gap: 8, paddingVertical: 6 },
  icon: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: night?.inset ?? Brand.blueTint },
  label: { fontSize: 13, lineHeight: 20, textAlign: 'center' },
  hint: { fontSize: 13, lineHeight: 22, color: night?.muted ?? '#71838A' },
  backdrop: { flex: 1, backgroundColor: 'rgba(20,42,49,0.28)', justifyContent: 'flex-end' }, confirm: { backgroundColor: night?.surface ?? '#FFFFFF', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, gap: 16 }, handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: night?.border ?? '#DCE7E9', alignSelf: 'center', marginBottom: 8 }, confirmTitle: { fontSize: 20, lineHeight: 30, color: night?.ink ?? Brand.ink, fontWeight: '600' }, confirmHint: { fontSize: 14, lineHeight: 24, color: night?.muted ?? '#71838A', marginBottom: 4 }, cancel: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
}));
