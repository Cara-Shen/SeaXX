import { useCallback, useRef, useState } from 'react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useColorScheme, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/auth/auth-context';
import { Brand, byScheme, Night } from '@/constants/brand';
import { EmptyState, ErrorState, LoadingState, MobileTopBar, PostCover } from '@/components/product-ui';
import { ThemedText } from '@/components/themed-text';
import { SocialIcon } from '@/components/social-icon';
import { communityRepository, type AccountPost } from '@/data/community-repository';
import { ownedPostsRepository, type OwnedPostItem } from '@/data/owned-posts-repository';
import { ownedPostLabels, visibilityLabels, type OwnedPostSection } from '@/utils/owned-posts';
import { startFocusedRequest } from '@/utils/focused-request';

export default function MyPosts() {
  const { section } = useLocalSearchParams<{ section?: string }>(), { session } = useAuth();
  const selected = ['active', 'archived', 'trashed'].includes(section ?? '') ? section as OwnedPostSection : 'active';
  return <OwnedPostList key={`${session?.user.id ?? 'guest'}:${selected}`} section={selected} accountId={session?.user.id} />;
}
function OwnedPostList({ section, accountId }: { section: OwnedPostSection; accountId?: string }) {
  'use no memo';
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  const [rows, setRows] = useState<(OwnedPostItem & { cover: AccountPost })[]>([]), [phase, setPhase] = useState<'loading' | 'ready' | 'error' | 'missing'>('loading'), [revision, setRevision] = useState(0), [more, setMore] = useState(false), [loadingMore, setLoadingMore] = useState(false), [pageError, setPageError] = useState(false);
  const live = useRef(false), request = useRef(false), generation = useRef(0);
  const load = useCallback(async (tail?: OwnedPostItem) => {
    const entries = await ownedPostsRepository.page(section, tail ? { at: tail.createdAt, id: tail.postId } : undefined);
    const covers = await communityRepository.readAccountPostCovers(entries.map(row => ({ id: row.postId, title: row.title, meta: '' })));
    return entries.map((row, i) => ({ ...row, cover: covers[i] }));
  }, [section]);
  useFocusEffect(useCallback(() => {
    void revision; live.current = true; generation.current++; request.current = false; setLoadingMore(false);
    if (!accountId) { setPhase('ready'); return () => { live.current = false; }; }
    const stop = startFocusedRequest(async () => await ownedPostsRepository.enabled() ? await load() : null, {
      onStart: () => { setPhase('loading'); setPageError(false); }, onData: result => { setRows(result ?? []); setPhase(result ? 'ready' : 'missing'); setMore(result?.length === 30); }, onError: () => setPhase('error'), onSettled: () => {},
    });
    return () => { live.current = false; generation.current++; stop(); };
  }, [accountId, load, revision]));
  const next = async () => {
    if (request.current || !rows.length || !more) return;
    request.current = true; setLoadingMore(true); setPageError(false);
    const stamp = generation.current;
    try { const result = await load(rows.at(-1)); if (live.current && stamp === generation.current) { setRows(current => [...current, ...result.filter(row => !current.some(old => old.postId === row.postId))]); setMore(result.length === 30); } }
    catch { if (live.current && stamp === generation.current) setPageError(true); }
    finally { if (live.current && stamp === generation.current) { request.current = false; setLoadingMore(false); } }
  };
  return <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
    <MobileTopBar title={ownedPostLabels[section]} onBack={() => { if (router.canGoBack()) router.back(); else router.replace('/profile'); }} />
    <ScrollView contentContainerStyle={styles.content}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {(['active', 'archived', 'trashed'] as const).map(value => <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected: section === value }} onPress={() => router.setParams({ section: value })} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44, backgroundColor: section === value ? night?.tint ?? Brand.blueSoft : night?.canvas ?? Brand.canvas, borderRadius: 14 }}><ThemedText type="smallBold">{ownedPostLabels[value]}</ThemedText></Pressable>)}
      </View>
      {section === 'active' ? <ThemedText style={styles.note}>仅自己可见的帖子仍在发布列表。存档后从列表移出，恢复后先设为仅自己可见。</ThemedText> : null}
      {section !== 'active' ? <ThemedText style={styles.note}>{section === 'archived' ? '存档仅你可见，可随时恢复。' : '回收站暂不自动清空，可恢复查看。'}</ThemedText> : null}
      {phase === 'loading' ? <LoadingState label="正在读取帖子…" /> : phase === 'error' ? <ErrorState message="帖子列表加载失败，请重试。" onRetry={() => setRevision(value => value + 1)} /> : phase === 'missing' ? <EmptyState title="帖子管理尚待启用" description="当前内容保持原样，请更新后再试。" /> : !accountId ? <EmptyState title="需要登录" description="这里仅展示你自己的内容。" /> : !rows.length ? <EmptyState title={section === 'archived' ? '还没有存档' : section === 'trashed' ? '回收站是空的' : '还没有发布内容'} description="你的内容会在这里显示。" /> : rows.map(row => <Pressable key={row.postId} disabled={row.removed} accessibilityRole="button" accessibilityLabel={`${row.manageable ? '管理' : '查看'}帖子：${row.title}`} onPress={() => router.push({ pathname: row.manageable ? '/post/[id]/manage' : '/post/[id]', params: { id: row.postId } })} style={({ pressed }) => [styles.row, pressed && { opacity: 0.65 }]}>
        <View style={styles.cover}>{row.cover.coverUnavailable ? <SocialIcon name="image" size={22} color={night?.muted ?? "#A0B2B8"} /> : <PostCover title={row.title} coverText={row.cover.coverText} coverStyle={row.cover.coverStyle} kind={row.cover.coverKind} imageUrl={row.cover.coverUrl} thumbnail style={styles.image} />}</View>
        <View style={styles.copy}><ThemedText numberOfLines={2} style={styles.title}>{row.title}</ThemedText><ThemedText style={styles.note}>{row.removed ? '因违反社区规则已移除' : section === 'active' ? visibilityLabels[row.visibility] : ownedPostLabels[section]} · {new Date(row.createdAt).toLocaleDateString('zh-CN')}</ThemedText></View><ThemedText style={styles.chevron}>›</ThemedText>
      </Pressable>)}
      {pageError ? <ErrorState compact message="更多内容加载失败，已加载的帖子仍保留。" onRetry={() => { void next(); }} /> : more ? <Pressable accessibilityRole="button" disabled={loadingMore} onPress={() => { void next(); }} style={styles.more}><ThemedText style={styles.note}>{loadingMore ? '正在加载…' : '加载更多'}</ThemedText></Pressable> : null}
    </ScrollView>
  </SafeAreaView>;
}
const sheets = byScheme(night => StyleSheet.create({ root: { flex: 1, backgroundColor: night?.inset ?? '#F6F9FA' }, content: { width: '100%', maxWidth: 720, alignSelf: 'center', padding: 18, gap: 12 }, note: { fontSize: 12, lineHeight: 22, color: night?.muted ?? '#71838A' }, row: { minHeight: 108, padding: 12, borderRadius: 18, backgroundColor: night?.surface ?? '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 14 }, cover: { width: 78, height: 78, borderRadius: 12, overflow: 'hidden', backgroundColor: night?.tint ?? Brand.blueSoft, justifyContent: 'center', alignItems: 'center' }, image: { width: 78, height: 78, borderRadius: 12 }, copy: { flex: 1, gap: 7 }, title: { fontSize: 15, lineHeight: 24, fontWeight: '600', color: night?.ink ?? Brand.ink }, chevron: { fontSize: 24, color: night?.muted ?? '#A0B2B8' }, more: { minHeight: 48, alignItems: 'center', justifyContent: 'center' } }));
