import { Brand, byScheme, Night } from '@/constants/brand';
import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useColorScheme, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { contentRepository, type SearchResult } from '@/data/content-repository';
import { useDebouncedValue } from '@/hooks/use-content';
import { startFocusedRequest } from '@/utils/focused-request';
import { UserAvatar } from './user-avatar';
import { ThemedText } from './themed-text';
import { EmptyState, ErrorState, LoadingState } from './product-ui';

export type CommentExtraMode = 'mention' | 'quote' | 'more';
export function CommentExtraPanel({ mode, error, onMode, onSelect, onClose, onDismiss }: { mode: CommentExtraMode | null; error?: string | null; onMode: (mode: CommentExtraMode) => void; onSelect: (result: SearchResult) => void; onClose: () => void; onDismiss: () => void }) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  return <Modal transparent visible={Boolean(mode)} animationType="slide" onRequestClose={onClose} onDismiss={onDismiss}>{mode ? <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><SafeAreaView edges={['bottom']} style={styles.panel}>
    <View style={styles.heading}><ThemedText style={styles.headingText}>{mode === 'mention' ? '选择同行' : mode === 'quote' ? '引用帖子' : '添加内容'}</ThemedText><Pressable accessibilityRole="button" accessibilityLabel="关闭评论扩展" onPress={onClose} style={styles.close}><ThemedText style={{ fontSize: 24 }}>×</ThemedText></Pressable></View>
    {error ? <ThemedText accessibilityLiveRegion="polite" style={styles.error}>{error}</ThemedText> : null}
    {mode === 'more' ? <><View style={styles.menu}><Pressable accessibilityRole="button" accessibilityLabel="引用公开帖子" onPress={() => onMode('quote')} style={styles.menuItem}><ThemedText style={styles.menuLabel}>引用帖子</ThemedText></Pressable>{['图片', '拍照', '群聊链接', '地点'].map((label) => <View key={label} style={styles.menuItem}><ThemedText style={styles.future}>{label}</ThemedText><ThemedText style={styles.hint}>稍后开放</ThemedText></View>)}</View></> : <ReferenceChoices key={mode} mode={mode} onSelect={onSelect} />}
  </SafeAreaView></KeyboardAvoidingView> : null}</Modal>;
}
export function ReferenceChoices({ mode, onSelect, identityBound = false }: { mode: 'mention' | 'quote'; onSelect: (result: SearchResult) => void; identityBound?: boolean }) {
  'use no memo'; // Keep deliberate retry invalidation through the external focus hook.
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  const [query, setQuery] = useState('');
  const debounced = useDebouncedValue(query);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  useFocusEffect(useCallback(() => {
    void revision;
    return startFocusedRequest(() => contentRepository.search(debounced, [mode === 'mention' ? 'profile' : 'post']), {
      onStart: () => { setLoading(true); setError(false); setResults([]); },
      onData: setResults, onError: () => setError(true), onSettled: () => setLoading(false),
    });
  }, [debounced, mode, revision]));
  return <><TextInput accessibilityLabel={mode === 'mention' ? '查找同行' : '查找引用帖子'} value={query} onChangeText={setQuery} maxLength={80} placeholder={mode === 'mention' ? '搜索用户名' : '搜索帖子标题'} placeholderTextColor={night?.muted ?? "#9299A3"} style={styles.input} />
    <ScrollView keyboardShouldPersistTaps="handled" style={styles.results}>
      {loading ? <LoadingState label="正在查找…" /> : error ? <ErrorState compact message="查找失败，已输入的内容仍保留。" onRetry={() => setRevision(value => value + 1)} /> : !results.length ? <EmptyState title="没有找到匹配内容" description="试试其他关键词。" /> : results.map((result) => <Pressable key={result.id} accessibilityRole="button" accessibilityLabel={`${mode === 'mention' ? '插入用户名' : '引用帖子'}：${result.title}`} onPress={() => onSelect(result)} style={styles.row}>{mode === 'mention' ? <UserAvatar profileId={result.id} size={28} /> : null}<View style={{ flex: 1 }}><ThemedText numberOfLines={1} style={styles.resultTitle}>{result.title}</ThemedText><ThemedText numberOfLines={1} style={styles.hint}>{mode === 'mention' ? result.summary : result.post?.author ?? '公开帖子'}</ThemedText></View></Pressable>)}
    </ScrollView><ThemedText style={styles.hint}>{mode === 'mention' ? identityBound ? '关联所选用户主页，暂不发送 @ 通知。' : '插入用户名文字，暂不发送 @ 通知。' : '链接指向公开帖子，不复制对方全文。'}</ThemedText>
  </>;
}
const sheets = byScheme(night => StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20,35,59,0.18)' },
  panel: { maxHeight: '80%', paddingHorizontal: 16, paddingBottom: 8, backgroundColor: night?.surface ?? '#FFFFFF', borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  heading: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, headingText: { fontSize: 14, lineHeight: 22, fontWeight: '600' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 44, paddingHorizontal: 12, backgroundColor: night?.inset ?? '#F5F6F8', borderRadius: 10, color: night?.ink ?? '#20252D', fontSize: 14 },
  results: { maxHeight: 220, minHeight: 44, flexShrink: 1, marginTop: 5, marginBottom: 6 },
  row: { minHeight: 49, flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: night?.border ?? '#F0F1F3' },
  resultTitle: { fontSize: 13, lineHeight: 21, color: night?.ink ?? '#20252D' },
  hint: { fontSize: 10, lineHeight: 16, color: night?.muted ?? '#788391' },
  error: { fontSize: 12, lineHeight: 20, color: night?.danger ?? '#BE3A42', paddingBottom: 8 },
  menu: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, menuItem: { width: '30%', minHeight: 53, alignItems: 'center', justifyContent: 'center', backgroundColor: night?.inset ?? '#F7F8FA', borderRadius: 10 },
  menuLabel: { fontSize: 13, color: night?.link ?? Brand.blueStrong }, future: { fontSize: 12, color: night?.muted ?? '#9299A3' },
}));
