import * as Linking from 'expo-linking';
import { router, useNavigationContainerRef } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { useAuth } from '@/auth/auth-context';
import { recoveryLinkError, recoveryPasswordErrors } from '@/auth/password-recovery';
import { AuthScreen, AuthTextAction, PasswordField } from '@/components/auth-screen';
import { ActionNotice, LoadingState, PrimaryButton } from '@/components/product-ui';

export default function ResetPasswordScreen() {
  const url = Linking.useLinkingURL();
  const navigation = useNavigationContainerRef();
  const [navigationReady, setNavigationReady] = useState(false);
  const { acceptPasswordRecovery, updateRecoveredPassword, clearPasswordRecovery } = useAuth();
  const [status, setStatus] = useState<'checking' | 'invalid' | 'ready' | 'done'>('checking');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [errors, setErrors] = useState<ReturnType<typeof recoveryPasswordErrors>>({ password: undefined, confirmation: undefined });
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const attempt = useRef<{ url: string | null; result: Promise<{ error: string | null }> } | null>(null);
  const submitting = useRef(false);

  useEffect(() => {
    let active = true;
    const unsubscribe = navigation.addListener('ready', () => setNavigationReady(true));
    void Promise.resolve().then(() => { if (active && navigation.isReady()) setNavigationReady(true); });
    return () => { active = false; unsubscribe(); };
  }, [navigation]);

  useEffect(() => {
    if (!navigationReady) return;
    let active = true;
    const isSanitized = attempt.current?.url && url && !url.includes('#') && !url.includes('?');
    if (!attempt.current || (attempt.current.url !== url && !isSanitized)) {
      setStatus('checking');
      setPassword('');
      setConfirmation('');
      // Keep credentials out of the address bar/history; never copy them to route params or logs.
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.history.replaceState(window.history.state, '', window.location.pathname);
        // Router also owns the URL; remove its hash so hydration cannot restore credentials.
        router.setParams({ '#': '', error: undefined, error_code: undefined, error_description: undefined, access_token: undefined, refresh_token: undefined, type: undefined });
      } else if (url) {
        Linking.clearInitialURL();
      }
      attempt.current = { url, result: acceptPasswordRecovery(url) };
    }
    // Reuse the pending exchange across effect replay (including React Strict Mode).
    void attempt.current.result.then((result) => {
      if (!active) return;
      setMessage(result.error);
      setStatus(result.error ? 'invalid' : 'ready');
    });
    return () => { active = false; };
  }, [url, acceptPasswordRecovery, navigationReady]);

  const leave = () => { clearPasswordRecovery(); router.replace('/profile'); };
  const submit = async () => {
    if (submitting.current || status !== 'ready') return;
    const invalid = recoveryPasswordErrors(password, confirmation);
    setErrors(invalid);
    if (invalid.password || invalid.confirmation) return;
    submitting.current = true;
    setBusy(true);
    setMessage(null);
    try {
      const result = await updateRecoveredPassword(password, confirmation);
      if (result.error) {
        setMessage(result.error);
        if (result.error === recoveryLinkError) setStatus('invalid');
      } else {
        setPassword('');
        setConfirmation('');
        setStatus('done');
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  return (
    <AuthScreen title={status === 'done' ? '密码已更新' : '设置新密码'} description={status === 'done' ? '下次登录请使用新密码。' : '通过邮箱验证后，设置一个新的登录密码。'} onBack={leave}>
      {status === 'checking' ? <LoadingState label="正在验证链接…" /> : null}
      {status === 'ready' ? <>
        <PasswordField label="新密码" autoComplete="new-password" editable={!busy} placeholder="至少 8 位" value={password} error={errors.password} onChangeText={(value) => { setPassword(value); setErrors({ password: undefined, confirmation: undefined }); setMessage(null); }} />
        <PasswordField label="确认新密码" autoComplete="new-password" editable={!busy} placeholder="再输入一次新密码" value={confirmation} error={errors.confirmation} onChangeText={(value) => { setConfirmation(value); setErrors((current) => ({ ...current, confirmation: undefined })); setMessage(null); }} />
        <PrimaryButton label={busy ? '更新中…' : '更新密码'} busy={busy} onPress={submit} />
      </> : null}
      {message ? <ActionNotice message={message} /> : null}
      {status === 'invalid' ? <PrimaryButton label="重新申请找回" onPress={() => router.replace('/forgot-password')} /> : null}
      {status === 'done' ? <PrimaryButton label="完成" onPress={leave} /> : <AuthTextAction label="返回登录" disabled={busy} onPress={() => { clearPasswordRecovery(); router.replace('/sign-in'); }} />}
    </AuthScreen>
  );
}
