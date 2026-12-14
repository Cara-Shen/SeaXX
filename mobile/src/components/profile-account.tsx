import { useHomeLikes } from '@/hooks/use-home-likes';
import { HomeMasonry } from '@/components/home-masonry';
import { homeCoverRatio } from '@/utils/home-masonry';
import { socialCountLabel } from '@/utils/profile-social';
import { Brand, byScheme, Night } from '@/constants/brand';
import { Link, router, useLocalSearchParams, useFocusEffect, useNavigation } from 'expo-router';
import { usePreventRemove, type NavigationAction } from 'expo-router/react-navigation';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useColorScheme, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/auth-context';
import { ActionNotice, EmptyState, ErrorState, Field, FishAvatar, LoadingState, MobileTopBar, PageHeader, PostCover, Screen } from '@/components/product-ui';
import { ThemedText } from '@/components/themed-text';
import { UnsavedChangesDialog } from '@/components/unsaved-changes-dialog';
import { Spacing } from '@/constants/theme';
import { communityRepository, type AccountPost, type AccountProfile, type AccountSummary } from '@/data/community-repository';
import { useTheme } from '@/hooks/use-theme';
import { useWebUnsavedWarning } from '@/hooks/use-web-unsaved-warning';
import { hasUnsavedProfileEdit, prepareProfileEdit } from '@/utils/profile-edit';
import { startFocusedRequest } from '@/utils/focused-request';
import { avatarRepository } from '@/data/avatar-repository';
import { AvatarImage, UserAvatar } from '@/components/user-avatar';
import { validateAvatarSelection, type AvatarSelection } from '@/utils/profile-avatar';
import { displayNameOrDefault } from '@/utils/display-name';
import { AccountNumber } from '@/components/account-number';
import { ProfileSocialStats } from '@/components/profile-social-stats';
import { SavedComments } from '@/components/saved-comments';
import { ProfileRolePicker } from '@/components/profile-role-picker';
import { SocialIcon } from '@/components/social-icon';
import { displayRole } from '@/utils/profile-role';
import { AvatarPresetPicker } from '@/components/avatar-preset-picker';
import { avatarPresetFromPath, fallbackAvatarPreset, presetAvatarPath } from '@/utils/avatar-presets';
import { useOwnedPostService } from '@/hooks/use-owned-post-service';

const emptyProfile: AccountProfile = { displayName: '', roleTitle: '', region: '', industry: '', bio: '', expertiseSummary: '', avatarPath: '' };
const emptySummary: AccountSummary = { posts: 0, saves: 0 };

export function ProfileAccountScreen({ editor = false }: { editor?: boolean }) {
  const { session } = useAuth();
  // Account changes must not carry another person's form or private lists forward.
  return <ProfileAccount key={`${session?.user.id ?? 'guest'}:${editor}`} editor={editor} />;
}

function ProfileAccount({ editor }: { editor: boolean }) {
  'use no memo'; // Preserve explicit reload invalidation through the focus hook.
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  const theme = useTheme();
  const { session, isLoading, isConfigured, registrationPhoto, clearRegistrationPhoto } = useAuth();
  const postService = useOwnedPostService(editor ? undefined : session?.user.id);
  const [profile, setProfile] = useState<AccountProfile>(emptyProfile);
  const [draft, setDraft] = useState<AccountProfile>(emptyProfile);
  const [summary, setSummary] = useState<AccountSummary>(emptySummary);
  const [myPosts, setMyPosts] = useState<AccountPost[]>([]);
  const [savedPosts, setSavedPosts] = useState<AccountPost[]>([]);
  const [contentTab, setContentTab] = useState<'posts' | 'saved'>('posts');
  const [savedTab, setSavedTab] = useState<'posts' | 'comments'>('posts');
  const [profileReady, setProfileReady] = useState(false);
  const [isPreparing, setIsPreparing] = useState(true);
  const navigation = useNavigation();
  const [exiting, setExiting] = useState(false);
  const [pendingAction, setPendingAction] = useState<NavigationAction | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [pendingCancel, setPendingCancel] = useState(false);
  const saving = useRef(false);
  const mounted = useRef(true);
  const editorLoaded = useRef(false);
  const picking = useRef(false);
  const { avatar } = useLocalSearchParams<{ avatar?: string }>();
  const [showAvatars, setShowAvatars] = useState(Boolean(registrationPhoto) || avatar === 'change');
  const [editingField, setEditingField] = useState<keyof AccountProfile | null>(null);
  const likes = useHomeLikes(contentTab === 'saved' && savedTab === 'posts' ? savedPosts : null, session?.user.id);
  const uploadedAvatar = useRef<string | null>(null);
  const [selectedAvatar, setSelectedAvatar] = useState<AvatarSelection | null>(editor ? registrationPhoto ?? null : null);
  const [isPickingAvatar, setIsPickingAvatar] = useState(false);
  const [avatarService, setAvatarService] = useState<'checking' | 'ready' | 'missing' | 'error'>('checking');
  const [avatarCheck, setAvatarCheck] = useState(0);
  const [presetService, setPresetService] = useState(false);
  const accountBusy = isSaving || isPickingAvatar;
  const profileId = session?.user.id;
  const dirty = editor && (Boolean(selectedAvatar) || hasUnsavedProfileEdit(profile, draft));
  useWebUnsavedWarning(!exiting && (dirty || accountBusy));
  usePreventRemove(editor && !exiting && (dirty || accountBusy), ({ data }) => {
    if (!saving.current && !picking.current) setPendingAction(data.action);
  });
  useEffect(() => {
    if (!exiting) return;
    if (pendingAction) navigation.dispatch(pendingAction);
    else if (router.canGoBack()) router.back();
    else router.replace('/profile');
  }, [exiting, pendingAction, navigation]);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    void avatarCheck;
    if (!editor) return;
    return startFocusedRequest(() => avatarRepository.enabled(), {
      onStart: () => setAvatarService('checking'),
      onData: (enabled) => setAvatarService(enabled ? 'ready' : 'missing'),
      onError: () => setAvatarService('error'),
      onSettled: () => {},
    });
  }, [editor, avatarCheck]);
  useEffect(() => {
    if (!editor) return;
    return startFocusedRequest(() => avatarRepository.presetsEnabled(), {
      onStart: () => setPresetService(false), onData: setPresetService,
      onError: () => setPresetService(false), onSettled: () => {},
    });
  }, [editor, avatarCheck]);

  useFocusEffect(useCallback(() => {
    // The retry token deliberately renews this focus subscription.
    void revision;
    // Returning to this tab refreshes lists, but never replaces an open form.
    if (!profileId || (editor ? editorLoaded.current : editor || accountBusy)) return;
    return startFocusedRequest(() => Promise.all([
      communityRepository.getProfile(profileId),
      editor ? Promise.resolve(emptySummary) : communityRepository.getAccountSummary(profileId),
      editor ? Promise.resolve([]) : communityRepository.listMyPosts(profileId),
      editor ? Promise.resolve([]) : communityRepository.listMySavedPosts(profileId),
    ]), {
      onStart: () => { setIsPreparing(!editorLoaded.current); setLoadError(null); },
      onData: ([nextProfile, nextSummary, nextPosts, nextSavedPosts]) => {
        editorLoaded.current = true; setProfileReady(true);
        setProfile(nextProfile);
        setDraft(nextProfile);
        setSummary(nextSummary);
        setMyPosts(nextPosts);
        setSavedPosts(nextSavedPosts);
      },
      onError: () => setLoadError(editorLoaded.current && !editor ? '刷新失败，仍显示上次加载的资料。' : '个人资料加载失败，请重试。'),
      onSettled: () => setIsPreparing(false),
    });
  }, [profileId, revision, editor, accountBusy]));

  if (isLoading) return <Screen><LoadingState label="正在检查账户…" /></Screen>;

  if (!isConfigured) {
    return (
      <Screen>
        <PageHeader title="我的" />
        <EmptyState title="当前为本地浏览模式" description="配置 Supabase 开发环境后即可登录、认识同行并管理自己的内容。" />
      </Screen>
    );
  }

  if (isConfigured && !session) {
    return (
      <Screen>
        <PageHeader eyebrow="SeaXX" title="加入社区" description="发动态、找同行、聊合作。" />
        <View style={[styles.guestCard, { backgroundColor: theme.primaryStrong }]}> 
          <View style={styles.guestDecorations}>
            <View style={styles.guestOrbLarge} />
            <View style={styles.guestOrbSmall} />
            <View style={styles.guestLine} />
            <View style={[styles.guestSun, { backgroundColor: theme.yellowSoft }]} />
          </View>
          <View style={styles.guestTopRow}>
            <FishAvatar size={42} />
            <ThemedText style={styles.guestEyebrow}>SeaXX</ThemedText>
          </View>
          <ThemedText style={styles.guestTitle}>电商人都在这里</ThemedText>
          <ThemedText type="small" style={styles.guestDescription}>认识同行，直接开聊。</ThemedText>
          <Pressable
            accessibilityRole="button" accessibilityLabel="登录或创建账户"
            onPress={() => router.push('/sign-in')}
            style={({ pressed }) => StyleSheet.flatten([styles.signInButton, { opacity: pressed ? 0.86 : 1 }])}>
            <ThemedText style={styles.signInButtonText}>登录或创建账户</ThemedText>
            <View style={styles.signInArrowCircle}><ThemedText style={styles.signInButtonArrow}>→</ThemedText></View>
          </Pressable>
        </View>
      </Screen>
    );
  }

  const update = <K extends keyof AccountProfile>(key: K, value: AccountProfile[K]) => setDraft((current) => ({ ...current, [key]: value }));

  const requestCancel = () => {
    if (saving.current || picking.current) return;
    if (dirty) setPendingCancel(true);
    else setExiting(true);
  };

  const selectAvatar = async () => {
    if (saving.current || picking.current) return;
    picking.current = true;
    setIsPickingAvatar(true);
    setMessage(null);
    try {
      const started = Date.now();
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8, exif: false, selectionLimit: 1 });
      if (__DEV__) console.debug('头像选择全程（含操作）ms', Date.now() - started);
      if (!mounted.current || result.canceled) return;
      const image = result.assets[0];
      validateAvatarSelection(image);
      uploadedAvatar.current = null;
      setSelectedAvatar(image);
    } catch (reason) {
      if (mounted.current) { setMessage(reason instanceof Error ? reason.message : '无法打开照片，请稍后再试。'); }
    } finally {
      picking.current = false;
      if (mounted.current) setIsPickingAvatar(false);
    }
  };

  const saveProfile = async () => {
    if (!profileId || saving.current || picking.current || isPreparing || loadError) return;
    saving.current = true;
    setIsSaving(true);
    setMessage(null);
    try {
      const prepared = prepareProfileEdit(draft);
      if (!selectedAvatar && avatarPresetFromPath(prepared.avatarPath) && !await avatarRepository.presetsEnabled()) throw new Error('默认头像待启用，修改仍保留。');
      if (selectedAvatar) {
        // A confirmed upload is reused after profile-save failure; never delete a
        // possibly committed avatar in response to a lost Save response.
        uploadedAvatar.current ??= await avatarRepository.upload(profileId, selectedAvatar);
        if (!mounted.current) return;
        prepared.avatarPath = uploadedAvatar.current;
      }
      const confirmed = await communityRepository.updateProfile(profileId, prepared);
      if (!mounted.current) return;
      setProfile(confirmed);
      setDraft(confirmed);
      setSelectedAvatar(null);
      uploadedAvatar.current = null;
      setMessage('个人资料已保存。');
      clearRegistrationPhoto();
      if (editor) setExiting(true);
    } catch (reason) {
      if (!mounted.current) return;
      setMessage(reason instanceof Error ? reason.message : '个人资料保存失败。');
    } finally {
      saving.current = false;
      if (mounted.current) setIsSaving(false);
    }
  };

  const name = displayNameOrDefault(profile.displayName, session?.user.user_metadata.display_name);
  const displayedPosts = contentTab === 'posts' ? myPosts : savedPosts;
  const startEditing = () => router.push('/profile-edit');

  const fieldRow = (key: keyof AccountProfile, label: string, input: React.ReactNode) => {
    const active = key === editingField;
    const value = key === 'roleTitle' ? displayRole(draft.roleTitle) : String(draft[key] ?? '');
    return <View style={styles.fieldRow}>
      <Pressable accessibilityRole="button" accessibilityLabel={`编辑${label}`} accessibilityState={{ expanded: active }} disabled={accountBusy}
        style={styles.fieldSummary} onPress={() => setEditingField(active ? null : key)}>
        <ThemedText type="smallBold" style={{ width: 78 }}>{label}</ThemedText>
        <ThemedText type="small" numberOfLines={2} themeColor="textSecondary" style={{ flex: 1 }}>{active ? '' : value.trim().replace(/\s+/gu, ' ') || '未填写'}</ThemedText>
        <ThemedText themeColor="primary">{active ? '收起' : '›'}</ThemedText>
      </Pressable>
      {active && <View style={{ paddingBottom: 16, gap: 10 }}>{input}</View>}
    </View>;
  };

  if (editor) return <SafeAreaView edges={['top', 'bottom']} style={styles.editorRoot}>
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <MobileTopBar title="编辑主页" onBack={() => requestCancel()} action={<Pressable accessibilityRole="button" accessibilityLabel="保存个人资料" disabled={accountBusy || isPreparing || Boolean(loadError)} onPress={() => { void saveProfile(); }} style={[styles.headerSave, (accountBusy || isPreparing || loadError) && { opacity: 0.45 }]}><ThemedText style={styles.headerSaveText}>{isSaving ? '保存中' : '保存'}</ThemedText></Pressable>} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.editorScroll}>
        {isPreparing ? <LoadingState label="正在加载个人资料…" /> : loadError ? <ErrorState compact={profileReady} message={loadError} onRetry={() => { setIsPreparing(!profileReady); setLoadError(null); setRevision(value => value + 1); }} /> : <View style={styles.editor}>
          <Pressable accessibilityRole="button" accessibilityLabel="更换头像" accessibilityState={{ expanded: showAvatars }} onPress={() => setShowAvatars(v => !v)} style={{ alignSelf: 'center' }}>
            <View style={{ borderRadius: 44, overflow: 'hidden' }}>{selectedAvatar ? <AvatarImage uri={selectedAvatar.uri} size={88} /> : <UserAvatar profileId={profileId} avatarPath={draft.avatarPath} size={88} />}</View>
            <View style={{ position: 'absolute', bottom: 0, right: 0, padding: 7, borderRadius: 19, backgroundColor: Brand.blue }}><SocialIcon name="camera" size={18} /></View>
          </Pressable>
          {registrationPhoto && selectedAvatar === registrationPhoto ? <ThemedText type="small" themeColor="textSecondary">这张照片还未上传，点右上角保存后生效。</ThemedText> : null}
          {showAvatars ? <><View style={styles.avatarEditor}>
            <View style={{ flex: 1 }}>
              <Pressable accessibilityRole="button" accessibilityLabel="选择头像照片" disabled={accountBusy} style={styles.avatarAction} onPress={() => { void selectAvatar(); }}><ThemedText themeColor="primary">{isPickingAvatar ? '正在选择…' : '选择照片'}</ThemedText></Pressable>
              {avatarService === 'missing' ? <ThemedText type="small" themeColor="textSecondary">头像上传待启用</ThemedText> : avatarService === 'checking' ? <ThemedText type="small" themeColor="textSecondary">正在检查头像服务…</ThemedText> : avatarService === 'error' ? <Pressable accessibilityRole="button" style={styles.avatarAction} onPress={() => setAvatarCheck((value) => value + 1)}><ThemedText type="small" themeColor="primary">检查失败，点此重试</ThemedText></Pressable> : <ThemedText type="small" themeColor="textSecondary">保存后生效 · JPG / PNG / WebP，≤5 MB</ThemedText>}
            </View>
            {selectedAvatar || (draft.avatarPath && !avatarPresetFromPath(draft.avatarPath)) ? <Pressable accessibilityRole="button" disabled={accountBusy} style={styles.avatarAction} onPress={() => { setSelectedAvatar(null); uploadedAvatar.current = null; update('avatarPath', presetService ? presetAvatarPath(fallbackAvatarPreset(profileId)) : ''); }}><ThemedText type="small" themeColor="primary">用默认头像</ThemedText></Pressable> : null}
          </View>
          <View style={styles.avatarPresets}>
            <ThemedText type="smallBold">默认头像</ThemedText>
            <AvatarPresetPicker value={selectedAvatar ? null : avatarPresetFromPath(draft.avatarPath) ?? (!draft.avatarPath ? fallbackAvatarPreset(profileId) : null)} disabled={accountBusy || !presetService} onChange={id => { setSelectedAvatar(null); uploadedAvatar.current = null; update('avatarPath', presetAvatarPath(id)); }} />
            {!presetService ? <ThemedText type="small" themeColor="textSecondary">默认头像换选待启用，不影响原照片与其他资料编辑。</ThemedText> : null}
          </View>
          </> : null}
          <View style={styles.fieldGroup}>
            {fieldRow('displayName', '昵称', <Field label="显示名称" placeholder="你的公开称呼" value={draft.displayName} onChangeText={(value) => update('displayName', value)} editable={!accountBusy} maxLength={80} />)}
            {fieldRow('roleTitle', '角色', <ProfileRolePicker value={draft.roleTitle} disabled={accountBusy} onChange={value => update('roleTitle', value)} />)}
            {fieldRow('companyName', '公司', <><Field label="公司（选填，自述）" placeholder="公司或品牌名称" value={draft.companyName ?? ''} onChangeText={(value) => update('companyName', value)} editable={!accountBusy && Boolean(draft.companyEnabled)} maxLength={120} />
          {draft.companyEnabled ? <View style={styles.companyGroup}>
            <Pressable accessibilityRole="switch" accessibilityLabel="公开公司名称" accessibilityState={{ checked: Boolean(draft.companyPublic), disabled: accountBusy }} disabled={accountBusy} onPress={() => update('companyPublic', !draft.companyPublic)}
              style={({ pressed }) => [styles.companyToggle, { opacity: accountBusy ? 0.5 : pressed ? 0.75 : 1 }]}>
              <View style={styles.companyCopy}><ThemedText style={styles.companyLabel}>公开公司名称</ThemedText><ThemedText style={styles.companyHint}>{draft.companyPublic ? '在公开主页展示' : '关闭时仅自己可见'}</ThemedText></View>
              <View style={[styles.switchTrack, { backgroundColor: draft.companyPublic ? Brand.blue : night?.muted ?? '#C4CEDB' }]}><View style={[styles.switchThumb, { alignSelf: draft.companyPublic ? 'flex-end' : 'flex-start' }]} /></View>
            </Pressable>
            <ThemedText style={styles.companyDisclaimer}>公司信息由你填写，不代表平台任职认证。</ThemedText>
          </View> : <ThemedText type="small" themeColor="textSecondary">公司资料待启用，不影响其它资料保存。</ThemedText>}</>)}
            {fieldRow('region', '地区', <Field label="地区" placeholder="例如：Los Angeles, CA" value={draft.region} onChangeText={(value) => update('region', value)} editable={!accountBusy} />)}
            {fieldRow('industry', '行业', <Field label="行业" placeholder="例如：消费品牌" value={draft.industry} onChangeText={(value) => update('industry', value)} editable={!accountBusy} />)}
          </View>
          <View style={styles.fieldGroup}>
            {fieldRow('bio', '个人简介', <Field label="个人简介（公开，可选）" placeholder="简单介绍自己、正在做的事或感兴趣的话题" value={draft.bio} onChangeText={(value) => update('bio', value)} editable={!accountBusy} multiline maxLength={1200} />)}
            {fieldRow('expertiseSummary', '经验简介', <Field label="经验简介" placeholder="用几句话说明你的专业经验" value={draft.expertiseSummary} onChangeText={(value) => update('expertiseSummary', value)} editable={!accountBusy} multiline maxLength={1200} />)}
          </View>
          {message ? <ActionNotice message={message} /> : null}
          <Pressable accessibilityRole="button" style={styles.cancelAction} disabled={accountBusy} onPress={() => requestCancel()}><ThemedText themeColor="primary" style={styles.centerAction}>取消编辑</ThemedText></Pressable>
        </View>}
      </ScrollView>
      <UnsavedChangesDialog visible={pendingCancel || pendingAction !== null} description="离开后，这次未保存的修改不会保留。" onContinue={() => { setPendingCancel(false); setPendingAction(null); }} onDiscard={() => { if (!saving.current && !picking.current) { clearRegistrationPhoto(); setExiting(true); } }} />
    </KeyboardAvoidingView>
  </SafeAreaView>;

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen quiet keyboardShouldPersistTaps="handled" style={styles.accountContent}>
      <View style={styles.identityHeader}>
      <View style={styles.toolbar}>
        <Pressable accessibilityRole="button" accessibilityLabel="设置" disabled={editor || accountBusy} onPress={() => router.push('/settings')} style={[styles.settingsButton, (editor || accountBusy) && { opacity: 0.35 }]}><SocialIcon name="settings" size={23} color={night?.ink ?? "#344A69"} /></Pressable>
        {!editor ? <Pressable accessibilityRole="button" accessibilityLabel="编辑个人资料" disabled={isPreparing || accountBusy || Boolean(loadError)}
          style={[styles.editRow, { opacity: isPreparing || accountBusy || loadError ? 0.5 : 1 }]} onPress={startEditing}>
          <SocialIcon name="edit" size={15} color={night?.ink ?? "#344A69"} /><ThemedText style={styles.editLabel}>编辑主页</ThemedText>
        </Pressable> : null}
      </View>
      <View style={styles.profile}>
        <Pressable accessibilityRole="button" accessibilityLabel="编辑我的头像" onPress={() => router.push({ pathname: '/profile-edit', params: { avatar: 'change' } })}><UserAvatar profileId={profileId} avatarPath={profileReady ? profile.avatarPath : undefined} size={80} /></Pressable>
        <View style={styles.identityCopy}>
          <ThemedText style={styles.name}>{name}</ThemedText>
          {profileId ? <AccountNumber profileId={profileId} viewerId={session?.user.id ?? null} /> : null}
          {profile.region ? <ThemedText style={styles.identityMeta}>{profile.region}</ThemedText> : null}
        </View>
      </View>
      {registrationPhoto ? <Pressable accessibilityRole="button" onPress={startEditing} style={{ paddingVertical: 12 }}><ThemedText themeColor="primary">注册照片仅在本机预览，点此查看并选择是否保存 ›</ThemedText></Pressable> : null}
      {profileId ? <ProfileSocialStats profileId={profileId} viewerId={session?.user.id ?? null} /> : null}
      {profile.roleTitle || profile.industry ? <View style={styles.roleRow}>{[displayRole(profile.roleTitle), profile.industry].filter(Boolean).map((text, index) => <View key={index} style={styles.rolePill}><ThemedText style={styles.roleLabel}>{text}</ThemedText></View>)}</View> : null}
      {profile.bio ? <ThemedText numberOfLines={3} style={styles.bio}>{profile.bio}</ThemedText> : null}
      {profile.companyName ? <ThemedText style={styles.identityMeta}>{profile.companyName} · {profile.companyPublic ? '公开自述' : '仅自己可见'}</ThemedText> : null}
      {profile.expertiseSummary ? <ThemedText numberOfLines={2} style={styles.bio}>{profile.expertiseSummary}</ThemedText> : null}
      </View>
      {isPreparing ? <LoadingState label="正在加载个人资料…" /> : null}
      {loadError ? <ErrorState compact={profileReady} message={loadError} onRetry={() => { setIsPreparing(!profileReady); setLoadError(null); setRevision((value) => value + 1); }} /> : null}
      <View style={styles.contentPanel}>
        <View style={styles.contentHeader}>
          <View accessibilityRole="tablist" accessibilityLabel="我的内容" style={styles.tabs}>
            {([{ id: 'posts', label: '发布' }, { id: 'saved', label: '收藏' }] as const).map(tab => (
              <Pressable key={tab.id} accessibilityRole="tab" accessibilityLabel={`我的${tab.label}`} accessibilityHint={tab.id === 'saved' ? '仅自己可见' : undefined} accessibilityState={{ selected: contentTab === tab.id }} aria-selected={contentTab === tab.id}
                style={styles.tab} onPress={() => setContentTab(tab.id)}>
                <View style={styles.tabHeading}>
                  <ThemedText style={[styles.tabLabel, contentTab === tab.id && styles.tabSelected]}>{tab.label}</ThemedText>
                  {tab.id === 'saved' ? <SocialIcon name="lock" size={13} color={night?.muted ?? "#8A929E"} /> : !isPreparing && !loadError ? <ThemedText style={styles.tabCount}>{summary.posts}</ThemedText> : null}
                </View>
                <View style={[styles.tabUnderline, { backgroundColor: contentTab === tab.id ? theme.primary : 'transparent' }]} />
              </Pressable>
            ))}
          </View>
          {contentTab === 'posts' && postService.phase === 'ready' ? <Link href="/my-posts" asChild><Pressable accessibilityLabel="管理帖子" style={styles.postManagementLink}><SocialIcon name="drafts" size={15} color={night?.link ?? Brand.blueStrong} /><ThemedText style={styles.postManagementText}>管理 ›</ThemedText></Pressable></Link> : null}
        </View>
        {contentTab === 'saved' && savedTab === 'posts' && likes.error ? <ErrorState compact message={likes.error} onRetry={likes.retry} /> : null}
        {contentTab === 'saved' ? <View accessibilityRole="tablist" accessibilityLabel="收藏类型" style={styles.savedTabs}>
          {([{ id: 'posts', label: '帖子' }, { id: 'comments', label: '评论' }] as const).map(tab => <Pressable key={tab.id} accessibilityRole="tab" accessibilityLabel={`收藏的${tab.label}`} accessibilityState={{ selected: savedTab === tab.id }} aria-selected={savedTab === tab.id} onPress={() => setSavedTab(tab.id)} style={styles.savedTab}><ThemedText style={[styles.savedTabLabel, savedTab === tab.id && styles.savedTabSelected]}>{tab.label}{tab.id === 'posts' && !isPreparing && !loadError ? ` ${summary.saves}` : ''}</ThemedText></Pressable>)}
        </View> : null}
        {contentTab === 'saved' && savedTab === 'comments' && profileId ? <SavedComments key={profileId} ownerId={profileId} enabled={!editor && !accountBusy} /> : !isPreparing && (!loadError || profileReady) ? displayedPosts.length ? (
          <View style={styles.postGrid}><HomeMasonry posts={displayedPosts} renderPost={post => <AccountPostTile likes={contentTab === 'saved' ? likes : undefined} post={post} authorName={contentTab === 'posts' ? displayNameOrDefault(profile.displayName) : post.author} />} /></View>
        ) : <ProfileEmpty title={contentTab === 'posts' ? '还没有发布内容' : '还没有收藏帖子'} description={contentTab === 'posts' ? '分享工作，也分享生活。' : '感兴趣的内容，收藏后在这里查看。'} /> : null}
      </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

function AccountPostTile({ post, authorName, likes }: { likes?: ReturnType<typeof useHomeLikes>; post: AccountPost; authorName?: string }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  const caption = post.title;
  const like = likes?.states.get(post.id), count = like?.count ?? post.likeCount;
  return (
    <View style={styles.postTile}>
      <Link href={{ pathname: '/post/[id]', params: { id: post.id } }} asChild>
      <Pressable accessibilityRole="link" accessibilityLabel={`打开帖子：${post.title}`} style={({ pressed }) => ({ gap: 8, opacity: pressed ? 0.75 : 1 })}>
        {post.coverUnavailable ? <View style={styles.coverMissing}><ThemedText style={styles.identityMeta}>封面暂不可用</ThemedText></View> :
          <PostCover title={post.title} seed={post.id} imageUrl={post.coverUrl} kind={post.coverKind} coverStyle={post.coverStyle} coverText={post.coverText} thumbnail style={[styles.tileCover, { aspectRatio: homeCoverRatio(post) }]} />}
        {caption ? <ThemedText numberOfLines={2} style={styles.postTitle}>{caption}</ThemedText> : null}
        {post.meta === '草稿' ? <ThemedText style={styles.privacyNote}>草稿 · 仅自己可见</ThemedText> : null}
        {post.visibility === 'only_me' ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><SocialIcon name="lock" size={11} color={night?.muted ?? "#71838A"} /><ThemedText style={styles.privacyNote}>仅自己可见</ThemedText></View> : null}
      </Pressable>
      </Link>
        <View style={styles.tileFooter}><View style={styles.tileAuthor}><UserAvatar profileId={post.authorId} size={20} /><ThemedText numberOfLines={1} style={styles.tileAuthorName}>{authorName || '用户'}</ThemedText></View><Pressable accessibilityRole="button" accessibilityLabel={like?.liked ? '取消点赞' : '点赞'} disabled={!likes?.ready || !like || Boolean(likes.pendingId)} onPress={() => { void likes?.toggle(post.id); }} style={[styles.tileLikes, { minHeight: 44, minWidth: 44 }]}><SocialIcon name={like?.liked ? 'heartFilled' : 'heart'} size={17} color={like?.liked ? night?.link ?? Brand.blueStrong : night?.muted ?? '#71838A'} /><ThemedText style={styles.tileAuthorName}>{count === undefined ? '赞' : socialCountLabel(count)}</ThemedText></Pressable></View>
    </View>
  );
}

function ProfileEmpty({ title, description }: { title: string; description: string }) {
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  return <View style={styles.contentEmpty}>
    <View style={styles.emptyFrames} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><View style={styles.emptyFrameBack} /><View style={styles.emptyFrameFront}><View style={styles.emptyFrameDot} /><View style={styles.emptyFrameLine} /></View></View>
    <ThemedText style={styles.emptyTitle}>{title}</ThemedText><ThemedText style={styles.identityMeta}>{description}</ThemedText>
  </View>;
}

const sheets = byScheme(night => StyleSheet.create({
  postManagementLink: { minHeight: 44, paddingHorizontal: 8, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 }, postManagementText: { fontSize: 12, lineHeight: 20, color: night?.link ?? Brand.blueStrong },
  root: { flex: 1 },
  editorRoot: { flex: 1, backgroundColor: night?.inset ?? Brand.blueTint },
  editorScroll: { padding: 14, backgroundColor: night?.inset ?? "#F5F6F8", flexGrow: 1 },
  editorIntro: { fontSize: 13, lineHeight: 22, color: night?.muted ?? '#7386A0' },
  headerSave: { minHeight: 44, minWidth: 64, paddingHorizontal: 16, borderRadius: 22, backgroundColor: Brand.blue, alignItems: 'center', justifyContent: 'center' },
  headerSaveText: { color: Brand.onBlue, fontSize: 14, lineHeight: 22, fontWeight: '600' },
  companyGroup: { gap: 8, borderRadius: 18, backgroundColor: night?.inset ?? Brand.blueTint, padding: 14 },
  companyToggle: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 14 },
  companyCopy: { flex: 1, gap: 4 },
  companyLabel: { fontSize: 16, lineHeight: 24, color: night?.ink ?? '#243650', fontWeight: '600' },
  companyHint: { fontSize: 13, lineHeight: 21, color: night?.muted ?? '#647991' },
  companyDisclaimer: { fontSize: 12, lineHeight: 20, color: night?.muted ?? '#647991' },
  switchTrack: { width: 48, height: 29, borderRadius: 15, padding: 3 },
  switchThumb: { width: 23, height: 23, borderRadius: 12, backgroundColor: night?.surface ?? '#FFFFFF' },
  // The tab bar already owns the bottom inset; don't expose Screen's blue footer.
  accountContent: { flexGrow: 1, gap: 0, paddingHorizontal: 0, paddingBottom: 0, backgroundColor: night?.inset ?? Brand.blueTint },
  identityHeader: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 22, gap: 12 },
  toolbar: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 2 },
  settingsButton: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center', marginLeft: -8 },
  roleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 }, rolePill: { borderRadius: 8, backgroundColor: night?.tint ?? Brand.blueSoft, paddingHorizontal: 9, paddingVertical: 4 }, roleLabel: { fontSize: 11, lineHeight: 18, color: night?.link ?? Brand.blueStrong },
  editLabel: { fontSize: 13, lineHeight: 20, color: night?.ink ?? '#344A69', fontWeight: '600' },
  editor: { paddingVertical: 14, gap: 16 },
  fieldGroup: { borderRadius: 18, paddingHorizontal: 16, overflow: 'hidden', backgroundColor: night?.surface ?? '#FFFFFF' },
  fieldRow: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: night?.border ?? '#E9EDF1' },
  fieldSummary: { flexDirection: 'row', gap: 10, alignItems: 'center', minHeight: 56, paddingVertical: 10 },
  contentPanel: { flexGrow: 1, backgroundColor: night?.surface ?? '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 12, minHeight: 350 },
  tabs: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  contentHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', minHeight: 60, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: night?.border ?? '#EFF0F3', paddingHorizontal: 8 },
  tab: { minWidth: 52, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 7, paddingTop: 10 },
  tabHeading: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 24 },
  tabCount: { fontSize: 13, lineHeight: 24, color: night?.muted ?? '#8A929E', fontVariant: ['tabular-nums'] },
  tabLabel: { fontSize: 16, lineHeight: 24, color: night?.muted ?? '#8A929E', fontWeight: '500' },
  tabSelected: { color: night?.ink ?? '#20252D', fontWeight: '700' },
  tabUnderline: { width: 22, height: 3, borderRadius: 2 },
  privacyNote: { fontSize: 11, lineHeight: 18, color: night?.muted ?? '#8A929E', flexShrink: 1 },
  savedTabs: { flexDirection: 'row', gap: 8, paddingTop: 8 }, savedTab: { minWidth: 64, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  savedTabLabel: { fontSize: 13, lineHeight: 20, color: night?.muted ?? '#8A929E' }, savedTabSelected: { color: night?.link ?? Brand.blueStrong, fontWeight: '600' },
  postGrid: { paddingVertical: 12 },
  postTile: { width: '100%', minWidth: 0, gap: 8, backgroundColor: night?.inset ?? '#FAFBFC', borderRadius: 10, overflow: 'hidden', paddingBottom: 8 },
  tileFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4, paddingHorizontal: 7, minHeight: 36 },
  tileAuthor: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 5 }, tileAuthorName: { flexShrink: 1, fontSize: 11, lineHeight: 17, color: night?.muted ?? '#71838A' }, tileLikes: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  tileCover: { borderRadius: 12, borderWidth: 0 },
  coverMissing: { width: '100%', aspectRatio: 1, borderRadius: 12, backgroundColor: night?.inset ?? '#F3F5F8', justifyContent: 'center', alignItems: 'center' },
  identityCopy: { flex: 1, minWidth: 0, gap: 5 },
  identityMeta: { fontSize: 13, lineHeight: 21, color: night?.muted ?? '#657080' },
  bio: { fontSize: 14, lineHeight: 23, color: night?.ink ?? '#434B58' },
  contentEmpty: { minHeight: 270, paddingHorizontal: 12, paddingVertical: 48, gap: 8, alignItems: 'center', justifyContent: 'center' },
  emptyFrames: { width: 64, height: 62, marginBottom: 12 },
  emptyFrameBack: { position: 'absolute', width: 42, height: 48, borderRadius: 9, borderWidth: 2, borderColor: night?.border ?? Brand.blueBorder, top: 9, left: 16, transform: [{ rotate: '12deg' }] },
  emptyFrameFront: { position: 'absolute', width: 42, height: 48, borderRadius: 9, borderWidth: 2, borderColor: night?.border ?? Brand.blueBorder, backgroundColor: night?.surface ?? '#FFFFFF', top: 0, left: 2, transform: [{ rotate: '-9deg' }] },
  emptyFrameDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: night?.border ?? Brand.blueBorder, top: 9, left: 8 },
  emptyFrameLine: { position: 'absolute', width: 24, height: 13, borderRadius: 5, borderWidth: 2, borderColor: night?.border ?? Brand.blueBorder, left: 7, bottom: 8 },
  emptyTitle: { fontSize: 14, lineHeight: 22, color: night?.ink ?? '#434B58' },
  avatarEditor: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  avatarAction: { minHeight: 44, justifyContent: 'center' },
  avatarPresets: { gap: 10 },
  guestCard: { borderRadius: 28, padding: Spacing.four, gap: 11, overflow: 'hidden', shadowColor: Brand.blue, shadowOffset: { width: 0, height: 14 }, shadowOpacity: 0.2, shadowRadius: 28, elevation: 5 },
  guestDecorations: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, pointerEvents: 'none' },
  guestOrbLarge: { position: 'absolute', width: 230, height: 230, borderRadius: 115, borderWidth: 38, borderColor: 'rgba(255,255,255,0.06)', right: -82, top: -85 },
  guestOrbSmall: { position: 'absolute', width: 86, height: 86, borderRadius: 43, backgroundColor: 'rgba(255,255,255,0.055)', right: 96, bottom: 54 },
  guestLine: { position: 'absolute', width: 150, height: 1, backgroundColor: 'rgba(255,255,255,0.12)', right: -20, top: 102, transform: [{ rotate: '-28deg' }] },
  guestSun: { position: 'absolute', width: 38, height: 38, borderRadius: 19, right: 24, bottom: 22, opacity: 0.9 },
  guestTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  guestEyebrow: { color: 'rgba(255,255,255,0.68)', fontSize: 11, lineHeight: 16, fontWeight: '800', letterSpacing: 1.5 },
  guestTitle: { color: '#FFFFFF', fontSize: 25, lineHeight: 32, fontWeight: '800', letterSpacing: -0.4 },
  guestDescription: { color: 'rgba(255,255,255,0.72)', maxWidth: 500 },
  signInButton: { minHeight: 58, borderRadius: 18, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 3, backgroundColor: night?.surface ?? '#FFFFFF' },
  signInButtonText: { color: night?.link ?? Brand.blueStrong, fontWeight: '800' },
  signInArrowCircle: { width: 31, height: 31, borderRadius: 11, backgroundColor: night?.tint ?? Brand.blueSoft, alignItems: 'center', justifyContent: 'center' },
  signInButtonArrow: { color: night?.link ?? Brand.blueStrong, fontSize: 17, lineHeight: 20 },
  profile: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  name: { fontSize: 24, lineHeight: 32, fontWeight: '700', color: night?.ink ?? '#20252D' },
  editRow: { minHeight: 44, borderRadius: 22, borderWidth: 1, borderColor: night?.border ?? Brand.blueBorder, backgroundColor: 'rgba(255,255,255,0.65)', flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  centerAction: { textAlign: 'center' },
  cancelAction: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  postTitle: { fontSize: 13, lineHeight: 20, color: night?.ink ?? '#434B58', paddingHorizontal: 2 },
}));
