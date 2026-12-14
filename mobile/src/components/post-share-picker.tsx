import { useEffect, useState } from 'react';
import { useColorScheme, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Brand, byScheme } from '@/constants/brand';
import { contentRepository } from '@/data/content-repository';
import type { PostPreview } from '@/data/fixtures';
import { startFocusedRequest } from '@/utils/focused-request';
import { HomeMasonry } from './home-masonry';
import { HomePostCover } from './home-post-cover';
import { ActionNotice, EmptyState, ErrorState, LoadingState, MobileTopBar } from './product-ui';
import { ThemedText } from './themed-text';

export function PostSharePicker({ ownerId, onClose, onSend }: { ownerId: string; onClose: () => void; onSend: (post: PostPreview) => Promise<void> }) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const [tab, setTab] = useState<'likes' | 'saved' | 'mine'>('likes'), [posts, setPosts] = useState<PostPreview[]>([]), [selected, setSelected] = useState<PostPreview | null>(null);
  const [query, setQuery] = useState(''), [loading, setLoading] = useState(true), [error, setError] = useState<string | null>(null), [revision, setRevision] = useState(0), [busy, setBusy] = useState(false);
  useEffect(() => startFocusedRequest(() => contentRepository.listSharePosts(ownerId, tab), {
    onStart: () => { setLoading(true); setError(null); setPosts([]); setSelected(null); }, onData: setPosts,
    onError: () => setError('帖子列表加载失败，请重试。'), onSettled: () => setLoading(false),
  }), [ownerId, tab, revision]);
  const visible = posts.filter(post => !query.trim() || post.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const send = async () => { if (!selected || busy) return; setBusy(true); setError(null); try { await onSend(selected); } catch (reason) { setError(reason instanceof Error ? reason.message : '发送结果待核对，请返回聊天查看。'); } finally { setBusy(false); } };
  return <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={() => { if (!busy) onClose(); }}><SafeAreaProvider><SafeAreaView style={styles.root}>
    <MobileTopBar title="分享帖子" onBack={() => { if (!busy) onClose(); }} />
    <TextInput accessibilityLabel="搜索当前帖子列表" placeholder="搜索当前列表" value={query} onChangeText={setQuery} editable={!busy} style={styles.search} />
    <View style={styles.tabs}>{([{ id: 'likes', label: '赞过' }, { id: 'saved', label: '收藏' }, { id: 'mine', label: '我的帖子' }] as const).map(item => <Pressable key={item.id} accessibilityRole="tab" accessibilityState={{ selected: item.id === tab }} disabled={busy} onPress={() => setTab(item.id)} style={styles.tab}><ThemedText style={[styles.tabLabel, item.id === tab && styles.selectedLabel]}>{item.label}</ThemedText>{item.id === tab ? <View style={styles.underline} /> : null}</Pressable>)}</View>
    <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
      {loading ? <LoadingState label="正在加载帖子…" variant="feed" /> : null}
      {error ? <ErrorState compact message={error} onRetry={() => setRevision(value => value + 1)} /> : null}
      {!loading && !error && !visible.length ? <EmptyState title="这里还没有可分享的帖子" description="仅显示当前公开可见的内容。" /> : null}
      <HomeMasonry posts={visible} renderPost={post => <Pressable accessibilityRole="button" accessibilityLabel={`选择分享：${post.title}`} accessibilityState={{ selected: selected?.id === post.id }} disabled={busy} onPress={() => setSelected(post)} style={styles.card}>
        <HomePostCover post={post} /><View style={[styles.check, selected?.id === post.id && styles.checked]}><ThemedText style={styles.checkLabel}>{selected?.id === post.id ? '✓' : ''}</ThemedText></View><ThemedText numberOfLines={2} style={styles.caption}>{post.title}</ThemedText><ThemedText numberOfLines={1} style={styles.author}>{post.author}</ThemedText>
      </Pressable>} />
    </ScrollView>
    <View style={styles.footer}>{busy ? <ActionNotice message="正在发送，原聊天文字仍保留。" tone="info" /> : null}<Pressable accessibilityRole="button" accessibilityLabel="发送所选帖子" disabled={!selected || busy} onPress={() => { void send(); }} style={[styles.send, (!selected || busy) && styles.disabled]}><ThemedText style={styles.sendLabel}>{busy ? '正在发送…' : '发送'}</ThemedText></Pressable></View>
  </SafeAreaView></SafeAreaProvider></Modal>;
}
const sheets = byScheme(night => StyleSheet.create({
  root: { flex: 1, backgroundColor: night?.surface ?? '#FFFFFF' }, search: { minHeight: 48, marginHorizontal: 16, marginBottom: 8, borderRadius: 14, paddingHorizontal: 14, backgroundColor: night?.inset ?? '#F4F7F8', fontSize: 15, color: night?.ink ?? Brand.ink }, tabs: { flexDirection: 'row', paddingHorizontal: 12, gap: 12 }, tab: { minHeight: 48, minWidth: 64, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' }, tabLabel: { fontSize: 15, lineHeight: 24, color: night?.muted ?? '#8993A3' }, selectedLabel: { color: night?.ink ?? Brand.ink, fontWeight: '600' }, underline: { position: 'absolute', bottom: 2, width: 18, height: 3, borderRadius: 2, backgroundColor: Brand.blue }, list: { padding: 8, gap: 12, flexGrow: 1, backgroundColor: night?.inset ?? '#F5F6F8' }, card: { backgroundColor: night?.surface ?? '#FFFFFF', borderRadius: 10, overflow: 'hidden' }, caption: { paddingHorizontal: 8, paddingTop: 8, fontSize: 14, lineHeight: 20, fontWeight: '600' }, author: { paddingHorizontal: 8, paddingVertical: 8, fontSize: 11, lineHeight: 18, color: night?.muted ?? '#71838A' }, check: { position: 'absolute', top: 8, right: 8, width: 28, height: 28, borderRadius: 14, backgroundColor: '#14233B55', borderWidth: 1, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }, checked: { backgroundColor: Brand.blueStrong }, checkLabel: { color: '#FFFFFF', fontSize: 17, lineHeight: 22 }, footer: { padding: 12, gap: 8 }, send: { minHeight: 48, borderRadius: 16, backgroundColor: Brand.blue, alignItems: 'center', justifyContent: 'center' }, sendLabel: { fontSize: 16, lineHeight: 24, fontWeight: '600', color: Brand.onBlue }, disabled: { opacity: 0.4 },
}));
