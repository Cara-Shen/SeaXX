import { RegistrationPhoto } from '@/components/registration-photo';
import type { AvatarSelection } from '@/utils/profile-avatar';
import { policyVersion } from '@/constants/policies';
import { PolicyLinks } from '@/components/policy-links';
import { Brand, byScheme, Night } from '@/constants/brand';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useColorScheme, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/auth-context';
import { type CredentialMode, prepareCredentials } from '@/auth/credentials';
import { AuthInputField, AuthTextAction, PasswordField } from '@/components/auth-screen';
import { ActionNotice, EmptyState, LoadingState, MobileTopBar, PrimaryButton } from '@/components/product-ui';
import { FishAvatar } from '@/components/fish-avatar';
import { ThemedText } from '@/components/themed-text';
import { createSingleFlight } from '@/utils/publish-draft';
import { AvatarPresetPicker } from '@/components/avatar-preset-picker';
import { avatarRepository } from '@/data/avatar-repository';
import { randomAvatarPreset } from '@/utils/avatar-presets';
import { startFocusedRequest } from '@/utils/focused-request';

export default function SignInScreen() {
  'use no memo'; // Preserve explicit capability retries through the async helper.
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const styles = sheets[scheme];
  const night = scheme === 'dark' ? Night : undefined;
  const { session, isLoading, isConfigured, signIn, signUp } = useAuth();
  const [mode, setMode] = useState<CredentialMode>('signIn');
  const [accepted, setAccepted] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageTone, setMessageTone] = useState<'error' | 'success'>('error');
  const [photo, setPhoto] = useState<AvatarSelection | null>(null);
  const [avatarExpanded, setAvatarExpanded] = useState(false);
  const [avatarPreset, setAvatarPreset] = useState(() => randomAvatarPreset());
  const [avatarService, setAvatarService] = useState<'checking' | 'ready' | 'missing'>('checking');
  const [avatarCheck, setAvatarCheck] = useState(0);
  const submission = useRef(createSingleFlight());
  const mounted = useRef(true);
  const navigated = useRef(false);
  const finish = useCallback(() => {
    if (!mounted.current || navigated.current) return;
    navigated.current = true;
    if (router.canGoBack()) router.back();
    else router.replace('/profile');
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  // AccountPublishing intentionally remounts routes on account changes. A newly
  // mounted sign-in route must observe the confirmed session, not await the old form.
  useEffect(() => {
    if (session && !isLoading && !submission.current.busy) {
      finish();
    }
  }, [session, isLoading, isSubmitting, finish]);
  useEffect(() => {
    if (mode !== 'signUp') return;
    return startFocusedRequest(() => avatarRepository.presetsEnabled(), {
      onStart: () => setAvatarService('checking'),
      onData: enabled => setAvatarService(enabled ? 'ready' : 'missing'),
      onError: () => setAvatarService('missing'), onSettled: () => {},
    });
  }, [mode, avatarCheck]);

  const close = () => {
    if (submission.current.busy) return;
    if (router.canGoBack()) router.back();
    else router.replace('/profile');
  };

  if (!isConfigured) {
    return (
      <SafeAreaView style={styles.root}>
        <MobileTopBar title="登录" onBack={close} />
        <EmptyState title="等待云端配置" description="创建开发项目后，将 Project URL 和 publishable key 写入 mobile/.env 即可启用真实登录。" />
      </SafeAreaView>
    );
  }

  const submit = async () => {
    if (submission.current.busy) return;
    if (mode === 'signUp' && !accepted) return;
    setMessageTone('error');
    let input;
    try {
      input = prepareCredentials(mode, email, password, displayName);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '请检查输入。');
      return;
    }
    let completed = false;
    await submission.current.run(async () => {
      setIsSubmitting(true);
      setMessage(null);
      try {
        const result = input.mode === 'signIn'
          ? await signIn(input.email, input.password)
          : await signUp(input.displayName, input.email, input.password, avatarService === 'ready' ? avatarPreset : undefined, accepted ? policyVersion : undefined, photo ?? undefined);
        if (!mounted.current) return;
        if (result.error) setMessage(result.error);
        else if (result.needsEmailConfirmation) { setMessageTone('success'); setMessage(photo ? '请验证邮箱并在本机登录。去「我的」点头像，保存后才上传照片。' : '注册成功，请检查邮箱并完成确认，再返回登录。'); setPhoto(null); }
        else { completed = true; }
      } catch {
        if (mounted.current) setMessage('暂时无法连接，请检查网络后重试。');
      } finally {
        if (mounted.current) setIsSubmitting(false);
      }
    });
    // The guard is released before navigating; a late response never navigates an unmounted form.
    if (completed && mounted.current) finish();
  };

  const canSubmit = (mode === 'signIn' || accepted) && email.trim().length > 3 && password.length >= 8;

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.root}>
      <MobileTopBar title={mode === 'signIn' ? '登录' : '创建账户'} onBack={close} />
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        {isLoading || session ? <LoadingState label="正在进入账户…" /> : <View style={styles.form}>
          <View style={styles.welcome}>
            <View style={styles.brand}><FishAvatar size={52} /><ThemedText style={styles.brandName}>SeaXX</ThemedText></View>
            <ThemedText style={styles.welcomeTitle}>{mode === 'signIn' ? '欢迎回来' : '认识新的同行'}</ThemedText>
            <ThemedText themeColor="textSecondary">{mode === 'signIn' ? '使用邮箱登录，继续交流与发现。' : '创建账户，开始你的 SeaXX 旅程。'}</ThemedText>
          </View>
          {mode === 'signUp' ? (
            <View style={styles.avatarSection}>
              <Pressable accessibilityRole="button" accessibilityLabel="更换注册头像" accessibilityState={{ expanded: avatarExpanded }} disabled={isSubmitting} onPress={() => setAvatarExpanded(v => !v)} style={styles.avatarHeading}>
                {photo ? <RegistrationPhoto photo={photo} previewOnly onChange={setPhoto} /> : <AvatarPresetPicker compact value={avatarPreset} disabled onChange={setAvatarPreset} />}
                <ThemedText type="smallBold">注册头像</ThemedText><ThemedText type="small" themeColor="primary">{avatarExpanded ? '收起 ⌃' : '更换 ›'}</ThemedText>
              </Pressable>
              {avatarExpanded ? <>
              <RegistrationPhoto photo={photo} disabled={isSubmitting} onChange={setPhoto} />
              <AvatarPresetPicker value={avatarPreset} disabled={isSubmitting || avatarService !== 'ready'} onChange={id => { setPhoto(null); setAvatarPreset(id); }} />
              <ThemedText type="small" themeColor="textSecondary">选择默认头像会替换本机照片预览。</ThemedText>
              </> : null}
              {avatarService !== 'ready' ? <Pressable accessibilityRole="button" disabled={isSubmitting || avatarService === 'checking'} onPress={() => setAvatarCheck(n => n + 1)} style={styles.shuffle}><ThemedText type="small" themeColor="textSecondary">{avatarService === 'checking' ? '正在检查默认头像…' : '默认头像选择暂未启用，点此重试；仍可正常注册。'}</ThemedText></Pressable> : null}
              <AuthInputField label="名称（选填）" value={displayName} editable={!isSubmitting} onChangeText={setDisplayName} placeholder="留空自动生成 xx_七位号码" />
            </View>
          ) : null}
          <AuthInputField label="邮箱" value={email} editable={!isSubmitting} onChangeText={setEmail} placeholder="name@example.com" keyboardType={Platform.OS === 'ios' ? 'ascii-capable' : 'email-address'} autoCorrect={false} autoComplete="email" />
          <PasswordField key={mode} label="密码" value={password} editable={!isSubmitting} onChangeText={setPassword} placeholder="至少 8 位" autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'} />
          {mode === 'signIn' ? <AuthTextAction label="忘记密码？" disabled={isSubmitting} onPress={() => router.push('/forgot-password')} /> : null}
          {mode === 'signUp' && <View style={{ paddingHorizontal: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: night?.border ?? Brand.blueBorder, backgroundColor: night?.inset ?? Brand.blueTint, borderRadius: 16 }}><PolicyLinks /><Pressable accessibilityRole="checkbox" accessibilityLabel="同意注册协议" accessibilityState={{ checked: accepted }} disabled={isSubmitting} style={{ minHeight: 48, justifyContent: 'center' }} onPress={() => setAccepted(v => !v)}><ThemedText>{accepted ? '☑' : '☐'} 我已阅读并同意用户协议、社区规则与隐私政策</ThemedText></Pressable></View>}
          {message ? <ActionNotice message={message} tone={messageTone} /> : null}
          <PrimaryButton label={isSubmitting ? mode === 'signIn' ? '正在登录…' : '正在注册…' : mode === 'signIn' ? '登录' : '注册'} onPress={submit} busy={isSubmitting} disabled={!canSubmit} />
          <Pressable accessibilityRole="button" disabled={isSubmitting} style={styles.switchAction} onPress={() => { if (submission.current.busy) return; setPhoto(null); setMode((value) => value === 'signIn' ? 'signUp' : 'signIn'); setMessage(null); }}>
            <ThemedText style={styles.switchText} themeColor="primary">
              {mode === 'signIn' ? '还没有账户？创建账户' : '已有账户？返回登录'}
            </ThemedText>
          </Pressable>
        </View>}
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const sheets = byScheme(night => StyleSheet.create({
  root: { flex: 1, backgroundColor: night?.surface ?? '#FFFFFF' },
  content: { flexGrow: 1, width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 28, paddingBottom: 24 },
  form: { gap: 18 },
  welcome: { gap: 10, paddingBottom: 16 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  brandName: { fontSize: 26, lineHeight: 34, fontWeight: '700', color: night?.ink ?? Brand.onBlue },
  welcomeTitle: { fontSize: 28, lineHeight: 38, fontWeight: '700' },
  switchText: { textAlign: 'center' },
  switchAction: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  avatarSection: { gap: 12 },
  avatarHeading: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  shuffle: { minHeight: 44, justifyContent: 'center' },
}));
