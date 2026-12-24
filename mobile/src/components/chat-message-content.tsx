import { Brand, byScheme } from '@/constants/brand';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useColorScheme, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { chatMediaRepository } from '@/data/chat-media-repository';
import { contentRepository } from '@/data/content-repository';
import { supabase } from '@/data/supabase';
import { startFocusedRequest } from '@/utils/focused-request';
import { parseChatContent } from '@/utils/chat-content';
import type { PostPreview } from '@/data/fixtures';
import { ContentImage, PostCover } from './product-ui';
import { ThemedText } from './themed-text';

export async function readSharedPost(id: string) {
  const post = await contentRepository.getPost(id, false);
  if (!post || post.status !== 'published' || !post.authorId || !supabase) return null;
  // Even the author must not preview a private profile/draft as shared content.
  const { data, error } = await supabase.from('profiles').select('id').eq('id', post.authorId).eq('is_public', true).eq('status', 'active').maybeSingle();
  if (error) throw new Error('帖子暂时无法加载。');
  return data ? post : null;
}
type MenuProps = { onLongPress: () => void };
export function ChatMessageContent({ body, mine, onLongPress }: MenuProps & { body: string; mine: boolean }) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const parsed = parseChatContent(body);
  if (parsed.kind === 'comment') return <SharedComment onLongPress={onLongPress} key={parsed.id} id={parsed.id} postId={parsed.postId} />;
  if (parsed.kind === 'post') return <SharedPost onLongPress={onLongPress} key={parsed.id} id={parsed.id} />;
  if (parsed.kind === 'image') return <ChatImage onLongPress={onLongPress} key={body} body={body} />;
  return <ThemedText style={mine ? styles.ownText : undefined}>{body}</ThemedText>;
}
function SharedPost({ id, onLongPress }: MenuProps & { id: string }) {
  'use no memo'; // External focus hook must retain explicit retry invalidation.
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const [post, setPost] = useState<PostPreview | null>(null);
  const [phase, setPhase] = useState('loading');
  const [revision, setRevision] = useState(0);
  useFocusEffect(useCallback(() => {
    void revision;
    return startFocusedRequest(() => readSharedPost(id), { onStart: () => { setPost(null); setPhase('loading'); }, onData: value => { setPost(value); setPhase(value ? 'ready' : 'missing'); }, onError: () => setPhase('error'), onSettled: () => {} });
  }, [id, revision]));
  if (!post) return <Pressable onLongPress={onLongPress} delayLongPress={450} accessibilityRole="button" accessibilityLabel={phase === 'error' ? '重新加载分享帖子' : '长按打开消息菜单'} onPress={phase === 'error' ? () => setRevision(value => value + 1) : undefined} style={styles.post}><ThemedText style={styles.hint}>{phase === 'loading' ? '正在加载帖子…' : phase === 'error' ? '加载失败 · 点此重试' : '帖子已不可查看'}</ThemedText></Pressable>;
  return <Pressable onLongPress={onLongPress} delayLongPress={450} accessibilityRole="link" accessibilityLabel={`打开分享帖子：${post.title}`} onPress={() => router.push({ pathname: '/post/[id]', params: { id } })} style={styles.post}>
    <PostCover onLongPress={onLongPress} title={post.title} seed={post.id} imageUrl={post.coverUrl} kind={post.coverKind} coverStyle={post.coverStyle} coverText={post.coverText} thumbnail style={styles.cover} />
    <ThemedText numberOfLines={2} style={styles.title}>{post.title}</ThemedText><ThemedText numberOfLines={1} style={styles.hint}>{post.author}</ThemedText><View style={styles.line} /><ThemedText style={styles.source}>分享帖子</ThemedText>
  </Pressable>;
}
function SharedComment({ id, postId, onLongPress }: MenuProps & { id: string; postId: string }) {
  'use no memo';
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const [value, setValue] = useState<{ body: string; title: string } | null>(null), [phase, setPhase] = useState('loading'), [revision, setRevision] = useState(0);
  useFocusEffect(useCallback(() => {
    void revision;
    return startFocusedRequest(async () => {
    if (!supabase) return null;
    const [post, comment] = await Promise.all([readSharedPost(postId), supabase.from('comments').select('id, body, post_id').eq('id', id).eq('post_id', postId).maybeSingle()]);
    if (comment.error) throw Error('评论加载失败。');
    return post && comment.data ? { body: comment.data.body, title: post.title } : null;
  }, { onStart: () => setPhase('loading'), onData: next => { setValue(next); setPhase(next ? 'ready' : 'missing'); }, onError: () => setPhase('error'), onSettled: () => {} }); }, [id, postId, revision]));
  if (!value || phase !== 'ready') return <Pressable onLongPress={onLongPress} delayLongPress={450} accessibilityRole="button" onPress={phase === 'error' ? () => setRevision(current => current + 1) : undefined} style={styles.post}><ThemedText style={styles.hint}>{phase === 'loading' ? '正在加载评论…' : phase === 'error' ? '评论加载失败 · 重试' : '评论已不可查看'}</ThemedText></Pressable>;
  return <Pressable onLongPress={onLongPress} delayLongPress={450} accessibilityRole="link" accessibilityLabel="打开分享评论" onPress={() => router.push({ pathname: '/post/[id]', params: { id: postId, comment: id } })} style={styles.post}><ThemedText numberOfLines={4} style={styles.title}>{value.body}</ThemedText><ThemedText numberOfLines={2} style={styles.hint}>来自「{value.title}」</ThemedText><View style={styles.line} /><ThemedText style={styles.source}>分享评论</ThemedText></Pressable>;
}
function ChatImage({ body, onLongPress }: MenuProps & { body: string }) {
  'use no memo';
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [width, setWidth] = useState(220);
  const [open, setOpen] = useState(false);
  useFocusEffect(useCallback(() => {
    void revision;
    return startFocusedRequest(() => chatMediaRepository.url(body), { onStart: () => { setUrl(null); setError(false); }, onData: value => { setUrl(value); setError(!value); }, onError: () => setError(true), onSettled: () => {} });
  }, [body, revision]));
  return <View style={[styles.image, { width }]}>
    {url && !error ? <Pressable onLongPress={onLongPress} delayLongPress={450} accessibilityRole="button" accessibilityLabel="查看聊天图片" onPress={() => { setRevision(value => value + 1); setOpen(true); }} style={styles.photo}><ContentImage onLongPress={onLongPress} uri={url} label="聊天图片" onLoad={(w, h) => { if (w && h) setWidth(Math.max(88, Math.min(220, Math.round(210 * w / h)))); }} contentFit="contain" cachePolicy="memory" onRetry={() => setRevision(value => value + 1)} /></Pressable> : <Pressable onLongPress={onLongPress} delayLongPress={450} accessibilityRole="button" accessibilityLabel={error ? '重试加载聊天图片' : '正在加载聊天图片'} onPress={error ? () => setRevision(value => value + 1) : undefined} style={styles.photo}><ThemedText style={styles.hint}>{error ? '图片加载失败 · 重试' : '图片加载中…'}</ThemedText></Pressable>}
    <Modal visible={open} animationType="fade" onRequestClose={() => setOpen(false)}><SafeAreaProvider><SafeAreaView style={styles.viewer}><Pressable accessibilityRole="button" accessibilityLabel="关闭聊天大图" onPress={() => setOpen(false)} style={styles.close}><ThemedText style={{ color: '#FFFFFF' }}>关闭</ThemedText></Pressable>{url && !error ? <View style={{ flex: 1 }}><ContentImage uri={url} label="聊天大图" cachePolicy="memory" contentFit="contain" onRetry={() => setRevision(value => value + 1)} /></View> : <Pressable accessibilityRole="button" disabled={!error} onPress={() => setRevision(value => value + 1)} style={styles.retry}><ThemedText style={{ color: '#FFFFFF' }}>{error ? '加载失败 · 重试' : '加载中…'}</ThemedText></Pressable>}</SafeAreaView></SafeAreaProvider></Modal>
  </View>;
}
const sheets = byScheme(night => StyleSheet.create({
  ownText: { color: night?.ink ?? Brand.onBlue }, post: { width: 204, maxWidth: '100%', padding: 9, gap: 7, borderRadius: 15, backgroundColor: night?.surface ?? '#FFFFFF' }, cover: { width: '100%', borderRadius: 9 }, title: { fontSize: 14, lineHeight: 21, fontWeight: '600', color: night?.ink ?? '#243650' }, hint: { fontSize: 11, lineHeight: 18, color: night?.muted ?? '#788391' }, source: { fontSize: 10, lineHeight: 16, color: night?.link ?? Brand.blueStrong }, line: { height: StyleSheet.hairlineWidth, backgroundColor: night?.inset ?? '#E9EDF3' }, image: { width: 220, maxWidth: '100%' }, photo: { width: '100%', height: 210, justifyContent: 'center', alignItems: 'center' }, viewer: { flex: 1, backgroundColor: '#111824' }, close: { minHeight: 48, paddingHorizontal: 20, justifyContent: 'center', alignSelf: 'flex-end' }, retry: { flex: 1, alignItems: 'center', justifyContent: 'center' },
}));
