import { useVisibleRefresh } from '@/hooks/use-visible-refresh';
import { HomeMasonry } from '@/components/home-masonry';
import { HomeFeedCard } from '@/components/home-feed-card';
import { useHomeLikes } from '@/hooks/use-home-likes';
import { Brand, byScheme, Night } from '@/constants/brand';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { useColorScheme, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState, ErrorState, LoadingState, MobileTopBar } from '@/components/product-ui';
import { UserAvatar } from '@/components/user-avatar';
import { CompanyLine } from '@/components/company-line';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth } from '@/constants/theme';
import { usePerson } from '@/hooks/use-content';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/auth/auth-context';
import { AccountNumber } from '@/components/account-number';
import { ProfileSocialStats } from '@/components/profile-social-stats';
import { PersonFollowButton } from '@/components/person-follow-button';
import { displayRole } from '@/utils/profile-role';

export default function PersonScreen() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = (Array.isArray(params.id) ? params.id[0] : params.id) ?? '';
  const { data, isLoading, error, retry } = usePerson(id);
  const theme = useTheme();
  const { session, isConfigured, isLoading: authLoading } = useAuth();
  const [socialRevision, setSocialRevision] = useState(0);
  const [expandedIntroId, setExpandedIntroId] = useState<string | null>(null);
  const [overflow, setOverflow] = useState(false);
  const [balance, setBalance] = useState(false);
  const preview = (data?.person.bio?.trim() || data?.person.expertise?.trim() || '').replace(/\s+/gu, ' ');
  const extra = data?.person.expertise?.trim();
  const introExpanded = expandedIntroId === id;
  const refreshSocial = useCallback(() => setSocialRevision(value => value + 1), []);
  useVisibleRefresh(refreshSocial);
  const likes = useHomeLikes(data?.posts ?? null, session?.user.id);
  const back = () => router.canGoBack() ? router.back() : router.replace('/community');

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.root, { backgroundColor: theme.backgroundElement }]}>
      <MobileTopBar title="个人主页" onBack={back} action={session && data && session.user.id !== id ? <Pressable accessibilityRole="button" accessibilityLabel="用户操作" style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }} onPress={() => router.push({ pathname: '/person-actions', params: { id, name: data.person.name } })}><ThemedText>•••</ThemedText></Pressable> : undefined} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          {isLoading ? <LoadingState label="正在加载主页…" variant="list" /> : error && !data ? <ErrorState message={error} onRetry={retry} /> : !data ? <EmptyState title="暂时无法查看主页" description="该用户不存在或主页未公开。" /> : (
            <>
              {error ? <ErrorState compact message={error} onRetry={retry} /> : null}
              <View style={styles.header}>
              <View style={styles.identity}>
                <UserAvatar profileId={id} size={68} />
                <View style={styles.identityCopy}>
                  <View>
                    <ThemedText accessible={false} aria-hidden style={[styles.name, styles.measure]} onTextLayout={({ nativeEvent: { lines } }) => setBalance(lines.length === 2 && lines[1].width < lines[0].width * 0.35)}>{data.person.name}</ThemedText>
                    <ThemedText numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.name, balance && { width: '74%' }]}>{data.person.name}</ThemedText>
                  </View>
                  <AccountNumber profileId={id} viewerId={session?.user.id ?? null} />
                  {data.person.region ? <ThemedText type="small" themeColor="textSecondary">{data.person.region}</ThemedText> : null}
                </View>
              </View>
              <ProfileSocialStats profileId={id} viewerId={session?.user.id ?? null} refreshKey={socialRevision} />
              {data.person.role || data.person.industry ? <View style={styles.roles}>{[displayRole(data.person.role), data.person.industry].filter(Boolean).map((text, index) => <View key={index} style={styles.role}><ThemedText style={styles.roleLabel}>{text}</ThemedText></View>)}</View> : null}
              <CompanyLine profileId={id} />
              {preview ? <>
                <View>
                  <ThemedText accessible={false} aria-hidden style={[styles.bio, styles.measure]} onTextLayout={e => setOverflow(e.nativeEvent.lines.length > 3)}>{preview}</ThemedText>
                  <ThemedText numberOfLines={3} style={styles.bio}>{preview}</ThemedText>
                </View>
                {overflow || (extra && extra !== data.person.bio?.trim()) ? <Pressable accessibilityRole="button" onPress={() => setExpandedIntroId(id)} style={styles.expandIntro}><ThemedText type="small" themeColor="primary">查看完整介绍 ›</ThemedText></Pressable> : null}
                <Modal visible={introExpanded} transparent animationType="slide" onRequestClose={() => setExpandedIntroId(null)}>
                  <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#14233B55' }}>
                    <Pressable style={{ flex: 1 }} accessibilityLabel="收起介绍" onPress={() => setExpandedIntroId(null)} />
                    <SafeAreaView edges={['bottom']} style={{ backgroundColor: night?.surface ?? '#FFFFFF', maxHeight: '75%', padding: 18, borderRadius: 20 }}>
                      <Pressable accessibilityRole="button" onPress={() => setExpandedIntroId(null)} style={{ minHeight: 44 }}><ThemedText type="smallBold">{data.person.name} · 收起介绍 ⌄</ThemedText></Pressable>
                      <ScrollView contentContainerStyle={{ gap: 10 }}>
                        {!!data.person.bio && <><ThemedText type="smallBold">简介</ThemedText><ThemedText>{data.person.bio}</ThemedText></>}
                        {!!data.person.expertise && data.person.expertise !== data.person.bio && <><ThemedText type="smallBold">经历与专长</ThemedText><ThemedText>{data.person.expertise}</ThemedText></>}
                      </ScrollView>
                    </SafeAreaView>
                  </View>
                </Modal>
              </> : null}
              {isConfigured && !authLoading && session?.user.id !== id ? (
                <View style={styles.actions}>
                  <PersonFollowButton refreshKey={socialRevision} profileId={id} accountId={session?.user.id} name={data.person.name} onConfirmed={refreshSocial} />
                  <View style={styles.actionSlot}>
                    <Pressable accessibilityRole="button" accessibilityLabel={`与${data.person.name}聊聊`}
                      onPress={() => session ? router.push({ pathname: '/chat/[id]', params: { id: 'new', peer: id } }) : router.push('/sign-in')}
                      style={styles.chatButton}>
                      <ThemedText style={styles.chatLabel}>聊聊</ThemedText>
                    </Pressable>
                  </View>
                </View>
              ) : null}
              </View>
              <View style={styles.contentPanel}>
              <View style={styles.section}>
                <ThemedText style={styles.sectionTitle}>发布</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">按最新发布排序</ThemedText>
              </View>
              {data.posts.length === 0 ? <EmptyState title="还没有公开内容" description="发布后的帖子会显示在这里。" /> : (
                <View style={styles.grid}>{likes.error ? <ErrorState compact message={likes.error} onRetry={likes.retry} /> : null}<HomeMasonry posts={data.posts} renderPost={post => <HomeFeedCard compact post={post} like={likes.states.get(post.id)} likePending={likes.pendingId === post.id} likeDisabled={Boolean(session) && (!likes.ready || Boolean(likes.pendingId) || !likes.states.has(post.id))} onLike={() => { void likes.toggle(post.id); }} />} /></View>
              )}
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const sheets = byScheme(night => StyleSheet.create({
  root: { flex: 1 }, header: { backgroundColor: night?.inset ?? Brand.blueTint, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16, gap: 8 },
  expandIntro: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  roles: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 }, role: { backgroundColor: night?.tint ?? Brand.blueSoft, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4 }, roleLabel: { fontSize: 11, lineHeight: 18, color: night?.link ?? Brand.blueStrong },
  contentPanel: { padding: 12, backgroundColor: night?.surface ?? '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, minHeight: 320, gap: 12 },
  actions: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  actionSlot: { minWidth: 0, flex: 1, flexBasis: 0 },
  chatButton: { minHeight: 44, paddingHorizontal: 24, borderRadius: 14, borderWidth: 1, borderColor: night?.border ?? '#D5E2F7', justifyContent: 'center', alignItems: 'center' },
  chatLabel: { color: night?.link ?? Brand.blueStrong, fontWeight: '600' },
  scroll: { alignItems: 'center', paddingBottom: 24 },
  content: { width: '100%', maxWidth: MaxContentWidth, backgroundColor: night?.inset ?? Brand.blueTint },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  identityCopy: { flex: 1, gap: 5, minWidth: 0 },
  name: { fontSize: 23, lineHeight: 31, fontWeight: '700' },
  measure: { position: 'absolute', opacity: 0, left: 0, right: 0 },
  bio: { fontSize: 14, lineHeight: 23 },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 44, paddingHorizontal: 5 },
  sectionTitle: { fontSize: 17, lineHeight: 26, fontWeight: '700' },
  grid: { gap: 12 },
}));
