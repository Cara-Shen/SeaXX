import * as ImagePicker from 'expo-image-picker';
import { router, useNavigation } from 'expo-router';
import { usePreventRemove, type NavigationAction } from 'expo-router/react-navigation';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/auth/auth-context';
import { AvatarPresetPicker } from '@/components/avatar-preset-picker';
import { AvatarImage, UserAvatar } from '@/components/user-avatar';
import { EmptyState, ErrorState, LoadingState, MobileTopBar, PrimaryButton, Screen } from '@/components/product-ui';
import { ThemedText } from '@/components/themed-text';
import { UnsavedChangesDialog } from '@/components/unsaved-changes-dialog';
import { Brand } from '@/constants/brand';
import { avatarRepository } from '@/data/avatar-repository';
import { authStorage } from '@/data/supabase-storage';
import { useWebUnsavedWarning } from '@/hooks/use-web-unsaved-warning';
import { avatarPresetFromPath, fallbackAvatarPreset, presetAvatarPath } from '@/utils/avatar-presets';
import { finishAvatarOnboarding } from '@/utils/avatar-onboarding';
import { profileAvatarCache, validateAvatarSelection, type AvatarSelection } from '@/utils/profile-avatar';
import { startFocusedRequest } from '@/utils/focused-request';

export default function AvatarSetupScreen() {
  const { session, isLoading } = useAuth();
  if (isLoading) return <Screen><LoadingState label="正在检查账户…" /></Screen>;
  if (!session) return <Screen><MobileTopBar title="设置头像" onBack={() => router.replace('/profile')} /><EmptyState title="请先登录" description="验证邮箱并登录后，就可以上传自己的头像。" /><PrimaryButton label="去登录" onPress={() => router.replace('/sign-in')} /></Screen>;
  return <AvatarSetup key={session.user.id} profileId={session.user.id} />;
}

function AvatarSetup({ profileId }: { profileId: string }) {
  'use no memo'; // Keep explicit read-only retry invalidation under Expo Compiler.
  const navigation = useNavigation();
  const [path, setPath] = useState('');
  const [original, setOriginal] = useState('');
  const [photo, setPhoto] = useState<AvatarSelection | null>(null);
  const [ready, setReady] = useState(false);
  const [presetsReady, setPresetsReady] = useState(false);
  const [photosReady, setPhotosReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [pendingAction, setPendingAction] = useState<NavigationAction | null>(null);
  const working = useRef(false), mounted = useRef(true), uploaded = useRef<string | null>(null), loaded = useRef(false);
  const dirty = photo !== null || path !== original;
  useWebUnsavedWarning(!exiting && (dirty || busy));
  usePreventRemove(!exiting && (dirty || busy), ({ data }) => {
    if (!working.current) { setPendingAction(data.action); setConfirmExit(true); }
  });
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    if (!exiting) return;
    if (pendingAction) navigation.dispatch(pendingAction);
    else router.replace('/profile');
  }, [exiting, pendingAction, navigation]);
  useEffect(() => startFocusedRequest(async () => {
    const selection = await avatarRepository.selection(profileId);
    // Independent capabilities: a new presets endpoint must never disable an
    // otherwise working private photo service (or vice versa).
    const [presets, photos] = await Promise.all([
      avatarRepository.presetsEnabled().catch(() => false),
      avatarRepository.enabled().catch(() => false),
    ]);
    return { selection, presets, photos };
  }, {
    onStart: () => { setReady(false); setLoadError(null); },
    onData: value => {
      setOriginal(value.selection);
      if (!loaded.current || (uploaded.current !== null && value.selection === uploaded.current)) {
        setPath(value.selection); setPhoto(null); uploaded.current = null;
      }
      loaded.current = true;
      setPresetsReady(value.presets); setPhotosReady(value.photos); setReady(true);
    },
    onError: () => setLoadError('暂时无法加载头像，请重试；不会覆盖现有头像。'),
    onSettled: () => {},
  }), [profileId, retry]);
  const finish = () => {
    finishAvatarOnboarding(profileId, authStorage);
    setExiting(true);
  };
  const skip = () => {
    if (working.current) return;
    if (dirty) setConfirmExit(true); else finish();
  };
  const pick = async () => {
    if (working.current || !ready || !photosReady) return;
    working.current = true; setBusy(true); setError(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1,1], quality: 0.8, exif: false, selectionLimit: 1 });
      if (!mounted.current || result.canceled) return;
      validateAvatarSelection(result.assets[0]);
      uploaded.current = null; setPhoto(result.assets[0]);
    } catch (reason) { if (mounted.current) setError(reason instanceof Error ? reason.message : '无法选择照片，请重试。'); }
    finally { working.current = false; if (mounted.current) setBusy(false); }
  };
  const save = async () => {
    if (working.current || !ready) return;
    if (!dirty) { finish(); return; }
    working.current = true; setBusy(true); setError(null);
    try {
      let next = path;
      if (photo) {
        uploaded.current ??= await avatarRepository.upload(profileId, photo);
        if (!mounted.current) return;
        next = uploaded.current;
      }
      const canonical = await avatarRepository.saveChoice(profileId, next);
      if (!mounted.current) return;
      profileAvatarCache.invalidate(profileId);
      setOriginal(canonical); setPath(canonical); setPhoto(null); uploaded.current = null;
      finish();
    } catch (reason) { if (mounted.current) setError(reason instanceof Error ? reason.message : '保存未确认，选择已保留。'); }
    finally { working.current = false; if (mounted.current) setBusy(false); }
  };
  return <SafeAreaView style={styles.root} edges={['top','bottom']}>
    <MobileTopBar title="设置头像" onBack={skip} action={<Pressable accessibilityRole="button" accessibilityLabel="暂时跳过头像设置" disabled={busy} onPress={skip} style={styles.skip}><ThemedText type="small" themeColor="textSecondary">暂时跳过</ThemedText></Pressable>} />
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {loadError ? <ErrorState message={loadError} onRetry={() => setRetry(n => n+1)} /> : !ready ? <LoadingState label="正在加载头像…" /> : <>
        <View style={styles.hero}>
          {photo ? <AvatarImage uri={photo.uri} size={94} /> : <UserAvatar profileId={profileId} avatarPath={path} size={94} />}
          <ThemedText style={styles.title}>让大家认识你</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">用一个海洋伙伴，或换成自己的照片。</ThemedText>
        </View>
        <Pressable accessibilityRole="button" disabled={busy || !photosReady} onPress={() => { void pick(); }} style={[styles.upload, { opacity: busy || !photosReady ? 0.5 : 1 }]}><ThemedText themeColor="primary" type="smallBold">{photo ? '重新选择照片' : '上传自己的照片'}</ThemedText></Pressable>
        <ThemedText type="small" themeColor="textSecondary">{photosReady ? 'JPG / PNG / WebP · 不超过 5 MB，完成后保存' : '照片服务暂不可用，可稍后在编辑主页设置。'}</ThemedText>
        {photo ? <Pressable accessibilityRole="button" disabled={busy} style={styles.skip} onPress={() => { setPhoto(null); uploaded.current = null; }}><ThemedText themeColor="primary" type="small">移除所选照片</ThemedText></Pressable> : null}
        <View style={styles.presets}><ThemedText type="smallBold">海洋伙伴</ThemedText><AvatarPresetPicker value={photo ? null : avatarPresetFromPath(path) ?? (!path ? fallbackAvatarPreset(profileId) : null)} disabled={busy || !presetsReady} onChange={id => { setPhoto(null); uploaded.current = null; setPath(presetAvatarPath(id)); }} /></View>
        {!presetsReady ? <ThemedText type="small" themeColor="textSecondary">默认头像换选待启用，现有头像不变。</ThemedText> : null}
        {error ? <View style={styles.error}><ThemedText type="small" themeColor="error" accessibilityLiveRegion="polite">{error}</ThemedText><Pressable accessibilityRole="button" disabled={busy} style={styles.skip} onPress={() => setRetry(n => n+1)}><ThemedText themeColor="primary" type="small">重新加载核对（保留当前选择）</ThemedText></Pressable></View> : null}
        <PrimaryButton label={busy ? '处理中…' : dirty ? '保存头像并进入' : '就用这个，进入 SeaXX'} disabled={busy} onPress={() => { void save(); }} />
        <ThemedText type="small" themeColor="textSecondary">之后随时可以在“我的 → 编辑主页”里更换。</ThemedText>
      </>}
    </ScrollView>
    <UnsavedChangesDialog visible={confirmExit} onContinue={() => { setConfirmExit(false); setPendingAction(null); }} onDiscard={() => { setConfirmExit(false); finish(); }} description="只放弃这次未保存的头像选择，已保存的头像不会改变。" discardLabel="暂不修改，继续进入" />
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Brand.canvas },
  scroll: { flex: 1 },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', padding: 20, gap: 16 },
  hero: { alignItems: 'center', gap: 12, paddingVertical: 12 },
  title: { fontSize: 24, lineHeight: 32, fontWeight: '700' },
  skip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  upload: { minHeight: 50, borderRadius: 18, borderWidth: 1, borderColor: Brand.blueBorder, backgroundColor: Brand.blueSoft, alignItems: 'center', justifyContent: 'center' },
  presets: { gap: 12, marginTop: 10 },
  error: { padding: 12, borderRadius: 16, backgroundColor: Brand.white, gap: 8 },
});
