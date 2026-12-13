import { Brand } from '@/constants/brand';
import { Link, router } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/auth-context';
import { useHomeRegion } from '@/components/home-region';
import { HomeFeedCard } from '@/components/home-feed-card';
import { HomeMasonry } from '@/components/home-masonry';
import { EmptyState, ErrorState, FishAvatar, LoadingState } from '@/components/product-ui';
import { SocialIcon } from '@/components/social-icon';
import { ThemedText } from '@/components/themed-text';
import type { FeedView } from '@/data/content-repository';
import { useHomePosts } from '@/hooks/use-content';
import { useHomeLikes } from '@/hooks/use-home-likes';
import { useHomeSwipe } from '@/hooks/use-home-swipe';
import { HomeSwipeArea } from '@/components/home-swipe-area';
import { homeFeedTabs as views } from '@/utils/home-swipe';

export default function HomeScreen() {
  const { session } = useAuth();
  return <HomeContent key={session?.user.id ?? 'guest'} accountId={session?.user.id} />;
}

function HomeContent({ accountId }: { accountId?: string }) {
  const [view, setView] = useState<FeedView>('recommended');
  const { city } = useHomeRegion();
  const region = city?.region ?? '';
  const selectView = useCallback((next: FeedView) => {
    setView(next);
    if (next === 'local' && !city) router.navigate('/select-city');
  }, [city]);
  const swipe = useHomeSwipe(view, selectView);
  const { data: posts, isLoading, isRefreshing, error, retry, refresh } = useHomePosts(view, region, accountId);
  const likes = useHomeLikes(posts, accountId);
  const needsSignIn = view === 'following' && !accountId;
  const needsCity = view === 'local' && !region;
  const canRefresh = !needsSignIn && !needsCity && !isLoading && !isRefreshing;
  const reload = () => { if (canRefresh) { if (posts === null) retry(); else refresh(); } };

  return <SafeAreaView edges={['top']} style={styles.root}>
    <View style={styles.header}>
      <Pressable style={styles.brand} accessibilityRole="button" accessibilityLabel="刷新首页" accessibilityHint="刷新当前信息流，不切换筛选" accessibilityState={{ disabled: !canRefresh, busy: isRefreshing }} disabled={!canRefresh} onPress={reload}>
        {Platform.OS === 'web' && isRefreshing ? <ActivityIndicator color={Brand.blueStrong} size="small" /> : <FishAvatar size={30} />}
      </Pressable>
      <View style={styles.tabs} accessibilityRole="tablist" accessibilityLabel="首页内容">
      {views.map((item) => <Pressable key={item.value} accessibilityRole="tab" accessibilityLabel={item.label} aria-selected={view === item.value} accessibilityState={{ selected: view === item.value }} onPress={() => selectView(item.value)} style={styles.tab}>
        <ThemedText numberOfLines={1} style={[styles.tabLabel, view === item.value && styles.tabSelected]}>{item.label}</ThemedText>
        {view === item.value ? <View style={styles.underline} /> : null}
      </Pressable>)}
      </View>
      <Link href="/search" asChild><Pressable accessibilityLabel="全站搜索" accessibilityRole="button" style={styles.search}><SocialIcon name="search" size={23} /></Pressable></Link>
    </View>
    {view === 'local' ? <View style={styles.localContext}>
      <View style={styles.cityIdentity}><SocialIcon name="location" size={20} color={Brand.blueStrong} /><ThemedText numberOfLines={1} style={styles.cityLabel}>{city?.label ?? '尚未选择地区'}</ThemedText></View>
      <Pressable accessibilityRole="button" accessibilityLabel={city ? '切换地区' : '选择地区'} onPress={() => router.navigate('/select-city')} style={({ pressed }) => [styles.cityAction, pressed && styles.pressed]}>
        <ThemedText style={styles.cityActionLabel}>{city ? '切换地区' : '选择地区'}</ThemedText><ThemedText style={styles.cityChevron}>›</ThemedText>
      </Pressable>
    </View> : null}
    <HomeSwipeArea {...swipe.panHandlers} onLayout={swipe.onLayout} shouldBlockClick={swipe.shouldBlockClick}>
    <ScrollView key={`${view}:${view === 'local' ? region : ''}`} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.feed} alwaysBounceVertical directionalLockEnabled
      refreshControl={Platform.OS !== 'web' && !needsSignIn && !needsCity ? <RefreshControl refreshing={isRefreshing} onRefresh={reload} tintColor={Brand.blueStrong} colors={[Brand.blue]} /> : undefined}>
      {needsSignIn ? <View><EmptyState title="关注你想认识的同行" description="登录后关注同行，他们的帖子会出现在这里。" /><Link href="/sign-in" asChild><Pressable accessibilityRole="button" accessibilityLabel="登录后关注同行" style={styles.signIn}><ThemedText style={{ color: Brand.blueStrong, fontWeight: '700' }}>登录</ThemedText></Pressable></Link></View> : needsCity ? <EmptyState title="选择一个城市" description="看看当地同行正在聊什么。" /> : <>
        {isLoading ? <LoadingState label="正在加载帖子…" variant="feed" /> : null}
        {error ? <ErrorState compact={posts !== null} title={posts !== null ? '刷新未完成' : undefined} message={error} onRetry={posts !== null ? refresh : retry} /> : null}
        {likes.error && posts?.length ? <ErrorState compact title="互动状态暂不可用" message={likes.error} onRetry={likes.retry} /> : null}
        {!isLoading && !error && posts?.length === 0 ? <EmptyState title={view === 'following' ? '这里还没有帖子' : view === 'local' ? '这个地区暂时没有帖子' : '还没有帖子'} description={view === 'following' ? '关注同行后，他们公开发布的内容会在这里显示。' : view === 'local' ? '可以换个城市看看。' : '新的讨论会出现在这里。'} /> : null}
        {posts?.length ? <HomeMasonry posts={posts} renderPost={post => <HomeFeedCard compact post={post} like={likes.states.get(post.id)} likePending={likes.pendingId === post.id} likeDisabled={Boolean(accountId) && (!likes.ready || Boolean(likes.pendingId) || !likes.states.has(post.id))} onLike={() => { void likes.toggle(post.id); }} />} /> : null}
      </>}
    </ScrollView>
    </HomeSwipeArea>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  header: { minHeight: 56, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#EFF0F2' },
  brand: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  search: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  tabs: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  tab: { minHeight: 56, minWidth: 44, maxWidth: 64, flex: 1, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  tabLabel: { fontSize: 17, lineHeight: 24, color: '#9299A3' },
  tabSelected: { fontWeight: '700', color: '#20252D' },
  underline: { position: 'absolute', height: 3, width: 18, backgroundColor: Brand.blue, borderRadius: 2, bottom: 6 },
  localContext: { minHeight: 60, paddingLeft: 16, paddingRight: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Brand.blueBorder },
  cityIdentity: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 9 },
  cityLabel: { flexShrink: 1, fontSize: 16, lineHeight: 24, fontWeight: '600', color: Brand.ink },
  cityAction: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 10 },
  cityActionLabel: { fontSize: 14, lineHeight: 22, color: Brand.blueStrong },
  cityChevron: { fontSize: 22, lineHeight: 28, color: Brand.blueStrong },
  pressed: { opacity: 0.55 },
  feed: { flexGrow: 1, width: '100%', maxWidth: 600, alignSelf: 'center', padding: 6, paddingTop: 8, paddingBottom: 20, gap: 10, backgroundColor: '#F5F6F8' },
  signIn: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
