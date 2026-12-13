import { Brand } from '@/constants/brand';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/auth-context';
import { EmptyState, ErrorState, LoadingState } from '@/components/product-ui';
import { SearchResults } from '@/components/search-results';
import { SearchFiltersPanel } from '@/components/search-filters-panel';
import { SocialIcon } from '@/components/social-icon';
import { ThemedText } from '@/components/themed-text';
import { DiscoveryTopics } from '@/components/discovery-topics';
import { contentRepository, type SearchResultKind } from '@/data/content-repository';
import { useSearchResults } from '@/hooks/use-content';
import { SEARCH_PROMPTS, rememberSearch, searchSession, searchTerm } from '@/utils/search-entry';
import { defaultPostSearch, searchMedia, searchPeriods, type PostSearchOptions } from '@/utils/search-options';
import { startFocusedRequest } from '@/utils/focused-request';

const scopes = ['全部', '帖子', '用户', '活动'];
export default function SearchScreen() {
  const { session } = useAuth();
  const params = useLocalSearchParams<{ q?: string | string[] }>();
  const initialQuery = Array.isArray(params.q) ? params.q[0] ?? '' : params.q ?? '';
  const account = session?.user.id ?? 'guest';
  return <SearchContent key={`${account}:${initialQuery}`} account={account} initialQuery={initialQuery} />;
}

function SearchContent({ account, initialQuery }: { account: string; initialQuery: string }) {
  'use no memo'; // Explicit service retry is an effect invalidation.
  const validInitial = Array.from(initialQuery.trim()).length <= 80 ? initialQuery.trim() : '';
  const [query, setQuery] = useState(initialQuery);
  const [submitted, setSubmitted] = useState(validInitial);
  const [scope, setScope] = useState('全部');
  const [history, setHistory] = useState(() => validInitial ? rememberSearch(searchSession.read(account), validInitial) : searchSession.read(account));
  const [inputError, setInputError] = useState<string | null>(Array.from(initialQuery.trim()).length > 80 ? '搜索词请控制在 80 个字以内。' : null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [options, setOptions] = useState<PostSearchOptions>(defaultPostSearch);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filterService, setFilterService] = useState<'checking' | 'ready' | 'missing' | 'error'>('checking');
  const [filterCheck, setFilterCheck] = useState(0);
  const input = useRef<TextInput>(null);
  const kinds = useMemo<SearchResultKind[]>(() => scope === '帖子' ? ['post'] : scope === '用户' ? ['profile'] : scope === '活动' ? ['event'] : ['post', 'profile', 'event'], [scope]);
  const { data: results, isLoading, error, retry } = useSearchResults(submitted, kinds, scope === '帖子' && filterService === 'ready' ? options : undefined);
  useEffect(() => {
    void filterCheck;
    return startFocusedRequest(contentRepository.searchFiltersEnabled, {
      onStart: () => setFilterService('checking'), onData: enabled => setFilterService(enabled ? 'ready' : 'missing'),
      onError: () => setFilterService('error'), onSettled() {},
    });
  }, [filterCheck]);
  useEffect(() => { if (validInitial) searchSession.remember(account, validInitial); }, [account, validInitial]);
  const submit = (value = query) => {
    try {
      const term = searchTerm(value);
      setInputError(null);
      if (!term) { input.current?.focus(); return; }
      setQuery(term); setSubmitted(term); setScope('全部'); setOptions(defaultPostSearch); setConfirmClear(false);
      setHistory(searchSession.remember(account, term)); Keyboard.dismiss();
    } catch (reason) { setInputError(reason instanceof Error ? reason.message : '请检查搜索词。'); }
  };
  const editQuery = (value: string) => { setQuery(value); setSubmitted(''); setInputError(null); setFiltersOpen(false); };
  const goBack = () => {
    if (submitted) { setSubmitted(''); input.current?.focus(); }
    else if (router.canGoBack()) router.back(); else router.replace('/');
  };
  const clearHistory = () => { searchSession.clear(account); setHistory([]); setConfirmClear(false); };
  return <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel={submitted ? '返回搜索入口' : '关闭搜索'} onPress={goBack} style={styles.iconButton}><SocialIcon name="back" size={22} /></Pressable>
      <View style={styles.searchShell}><TextInput ref={input} accessibilityLabel="搜索关键词" value={query} onChangeText={editQuery} onSubmitEditing={() => submit()} autoFocus={!initialQuery} placeholder="搜索帖子、同行或活动" placeholderTextColor="#9299A3" maxLength={80} returnKeyType="search" style={styles.input} />{query ? <Pressable accessibilityRole="button" accessibilityLabel="清除搜索词" onPress={() => { editQuery(''); input.current?.focus(); }} style={styles.clear}><ThemedText style={{ fontSize: 21, color: '#788391' }}>×</ThemedText></Pressable> : null}<Pressable accessibilityRole="button" accessibilityLabel="提交搜索" onPress={() => submit()} style={styles.submit}><ThemedText style={styles.submitLabel}>搜索</ThemedText></Pressable></View>
    </View>
    {inputError ? <ThemedText accessibilityLiveRegion="polite" style={styles.error}>{inputError}</ThemedText> : null}
    {submitted ? <View style={styles.scopes}>{scopes.map((item) => <Pressable key={item} accessibilityRole="tab" accessibilityLabel={`搜索${item}`} aria-selected={scope === item} accessibilityState={{ selected: scope === item }} onPress={() => setScope(item)} style={styles.scope}><ThemedText style={[styles.scopeLabel, scope === item && styles.selected]}>{item}</ThemedText>{scope === item ? <View style={styles.underline} /> : null}</Pressable>)}</View> : null}
    {submitted && scope === '帖子' ? filterService === 'ready' ? <View style={styles.filterBar}>
      <View style={styles.sorts}>{[{ value: 'relevance', label: '综合' }, { value: 'latest', label: '最新' }].map(item => <Pressable key={item.value} accessibilityRole="button" accessibilityLabel={`帖子按${item.label}排序`} aria-pressed={options.sort === item.value} accessibilityState={{ selected: options.sort === item.value }} onPress={() => setOptions({ ...options, sort: item.value as PostSearchOptions['sort'] })} style={[styles.sort, options.sort === item.value && styles.sortSelected]}><ThemedText style={[styles.sortText, options.sort === item.value && styles.sortTextSelected]}>{item.label}</ThemedText></Pressable>)}</View>
      <Pressable accessibilityRole="button" accessibilityLabel="筛选帖子" aria-expanded={filtersOpen} aria-pressed={Boolean(options.days || options.media !== 'all')} accessibilityState={{ expanded: filtersOpen, selected: Boolean(options.days || options.media !== 'all') }} onPress={() => { Keyboard.dismiss(); setFiltersOpen(true); }} style={styles.filterAction}><ThemedText style={styles.filterLabel}>{options.days || options.media !== 'all' ? '已筛选' : '筛选'}</ThemedText><View style={styles.filterIcon}><SocialIcon name="chevronDown" size={14} color={Brand.blueStrong} /></View></Pressable>
    </View> : <View style={styles.serviceNotice}>{filterService === 'error' ? <ErrorState compact message="筛选检查未完成，仍可普通搜索。" onRetry={() => setFilterCheck(value => value + 1)} /> : <ThemedText style={styles.muted}>{filterService === 'checking' ? '正在准备筛选…' : '筛选功能尚待启用，仍可普通搜索。'}</ThemedText>}</View> : null}
    {submitted && scope === '帖子' && filterService === 'ready' && (options.days || options.media !== 'all') ? <View style={styles.activeFilters}><ThemedText style={styles.activeFilterText}>{[options.days ? searchPeriods.find(item => item.value === options.days)?.label : '', options.media !== 'all' ? searchMedia.find(item => item.value === options.media)?.label : ''].filter(Boolean).join(' · ')}</ThemedText><Pressable accessibilityRole="button" accessibilityLabel="清除帖子筛选" onPress={() => setOptions({ ...defaultPostSearch, sort: options.sort })} style={styles.clearFilters}><ThemedText style={styles.activeFilterText}>清除 ×</ThemedText></Pressable></View> : null}
    <ScrollView key={`${submitted}:${scope}:${options.sort}:${options.days}:${options.media}`} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, Boolean(submitted) && styles.resultContent]}>
      {!submitted ? <>
        <View style={styles.sectionHeading}><ThemedText style={styles.sectionTitle}>搜索历史</ThemedText>{history.length ? <Pressable accessibilityRole="button" accessibilityLabel="清除本次搜索历史" onPress={() => setConfirmClear(true)} style={styles.historyClear}><ThemedText style={styles.muted}>清除</ThemedText></Pressable> : null}</View>
        {confirmClear ? <View style={styles.clearConfirmation}><ThemedText style={styles.clearHint}>清除当前账户本次使用的搜索历史？</ThemedText><View style={styles.clearActions}><Pressable accessibilityRole="button" accessibilityLabel="取消清除搜索历史" onPress={() => setConfirmClear(false)} style={styles.historyClear}><ThemedText style={styles.muted}>取消</ThemedText></Pressable><Pressable accessibilityRole="button" accessibilityLabel="确认清除搜索历史" onPress={clearHistory} style={styles.historyClear}><ThemedText style={styles.clearDanger}>清除</ThemedText></Pressable></View></View> : null}
        {history.length ? <View style={styles.history}>{history.map((term) => <Pressable key={term} accessibilityRole="button" accessibilityLabel={`搜索历史：${term}`} onPress={() => submit(term)} style={styles.historyTerm}><ThemedText numberOfLines={1} style={styles.historyText}>{term}</ThemedText></Pressable>)}</View> : <ThemedText style={styles.emptyHistory}>还没有搜索记录</ThemedText>}
        <DiscoveryTopics />
        <ThemedText style={[styles.sectionTitle, { marginTop: 28, marginBottom: 9 }]}>试试这些</ThemedText>
        <View style={styles.prompts}>{SEARCH_PROMPTS.filter((term) => !query.trim() || term.toLowerCase().includes(query.trim().toLowerCase())).map((term) => <Pressable key={term} accessibilityRole="button" accessibilityLabel={`搜索提示：${term}`} onPress={() => submit(term)} style={styles.prompt}><SocialIcon name="search" size={15} color="#9299A3" /><ThemedText style={styles.promptText}>{term}</ThemedText></Pressable>)}</View>
        <ThemedText style={styles.privacy}>历史仅保留本次使用，不同步到云端。</ThemedText>
      </> : <>
        {isLoading ? <LoadingState label="正在搜索…" variant={scope === '用户' || scope === '活动' ? 'list' : 'feed'} /> : null}
        {error ? <ErrorState message={error} onRetry={retry} /> : null}
        {!isLoading && !error && !results?.length ? <EmptyState title="没有找到匹配内容" description="试试更短的关键词，或切换帖子、用户、活动。" /> : null}
        {results?.length ? <SearchResults results={results} scope={scope} accountId={account === 'guest' ? undefined : account} onScope={setScope} /> : null}
        {!isLoading && !error && results && results.length >= 30 ? <ThemedText style={styles.resultLimit}>先显示前30条结果，可以缩小关键词或筛选范围。</ThemedText> : null}
      </>}
    </ScrollView>
    {filtersOpen ? <SearchFiltersPanel value={options} onClose={() => setFiltersOpen(false)} onApply={next => { setOptions(next); setFiltersOpen(false); }} /> : null}
  </SafeAreaView></KeyboardAvoidingView>;
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' }, safe: { flex: 1 },
  header: { paddingHorizontal: 7, paddingVertical: 7, flexDirection: 'row', gap: 3, alignItems: 'center' },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  searchShell: { flex: 1, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', backgroundColor: '#F5F6F8', borderRadius: 22, paddingLeft: 14 },
  input: { flex: 1, minWidth: 0, minHeight: 44, fontSize: 16, color: '#20252D' },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  submit: { paddingHorizontal: 13, minHeight: 44, justifyContent: 'center', borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: '#DDE1E7' },
  submitLabel: { fontSize: 14, lineHeight: 22, fontWeight: '600', color: '#20252D' },
  scopes: { flexDirection: 'row', paddingHorizontal: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#EFF0F2' },
  scope: { flex: 1, minHeight: 48, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  scopeLabel: { fontSize: 16, color: '#9299A3' }, selected: { fontWeight: '600', color: '#20252D' },
  underline: { height: 3, width: 20, borderRadius: 2, backgroundColor: Brand.blue, position: 'absolute', bottom: 5 },
  content: { width: '100%', maxWidth: 650, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 28, flexGrow: 1 },
  resultContent: { paddingHorizontal: 8, paddingTop: 10, backgroundColor: Brand.canvas },
  filterBar: { paddingHorizontal: 12, minHeight: 54, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#EFF0F2' },
  sorts: { flexDirection: 'row', gap: 4 }, sort: { minHeight: 44, minWidth: 56, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  sortSelected: { backgroundColor: Brand.blueSoft }, sortText: { fontSize: 13, lineHeight: 20, color: '#657080' }, sortTextSelected: { color: Brand.blueStrong, fontWeight: '600' },
  filterAction: { minHeight: 44, minWidth: 64, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }, filterLabel: { fontSize: 13, lineHeight: 20, color: Brand.blueStrong },
  filterIcon: { width: 16, height: 20, alignItems: 'center', justifyContent: 'center' },
  activeFilters: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingLeft: 20, paddingRight: 12, backgroundColor: Brand.blueTint },
  activeFilterText: { fontSize: 12, lineHeight: 20, color: Brand.blueStrong }, clearFilters: { minHeight: 44, minWidth: 64, alignItems: 'center', justifyContent: 'center' },
  serviceNotice: { paddingHorizontal: 20, paddingVertical: 12 }, resultLimit: { fontSize: 12, lineHeight: 20, color: '#697D83', padding: 12 },
  sectionHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 },
  sectionTitle: { fontSize: 16, lineHeight: 24, fontWeight: '600', color: '#20252D' },
  historyClear: { minHeight: 44, minWidth: 44, alignItems: 'flex-end', justifyContent: 'center' }, muted: { fontSize: 12, color: '#788391' },
  clearConfirmation: { backgroundColor: '#F5F6F8', paddingHorizontal: 12, borderRadius: 10, marginBottom: 8 }, clearHint: { fontSize: 12, lineHeight: 20, color: '#657080', paddingTop: 10 }, clearActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 20 }, clearDanger: { fontSize: 12, color: '#BE3A42' },
  history: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 3 },
  historyTerm: { maxWidth: '100%', minHeight: 44, justifyContent: 'center', backgroundColor: '#F5F6F8', paddingHorizontal: 14, borderRadius: 22 },
  historyText: { fontSize: 13, lineHeight: 20, color: '#657080' },
  emptyHistory: { fontSize: 13, color: '#788391', marginTop: 5 },
  prompts: { flexDirection: 'row', flexWrap: 'wrap' },
  prompt: { width: '50%', minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 7, paddingRight: 10 },
  promptText: { flex: 1, fontSize: 13, lineHeight: 20, color: '#434B58' },
  privacy: { fontSize: 11, lineHeight: 18, color: '#788391', marginTop: 25 },
  error: { fontSize: 12, color: '#BE3A42', paddingHorizontal: 20, paddingBottom: 8 },
});
