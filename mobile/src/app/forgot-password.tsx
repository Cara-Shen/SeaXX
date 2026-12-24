import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { useAuth } from '@/auth/auth-context';
import { recoveryEmailError, recoveryNetworkError } from '@/auth/password-recovery';
import { AuthScreen, AuthTextAction } from '@/components/auth-screen';
import { Field, PrimaryButton } from '@/components/product-ui';
import { ThemedText } from '@/components/themed-text';

export default function ForgotPasswordScreen() {
  const { session, requestPasswordReset, isConfigured } = useAuth();
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string>();
  const [message, setMessage] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [retryAt, setRetryAt] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const submitting = useRef(false);

  useEffect(() => {
    const tick = () => setRemaining(Math.max(0, Math.ceil((retryAt - Date.now()) / 1000)));
    tick();
    if (!retryAt) return;
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [retryAt]);

  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/sign-in');
  };
  const submit = async () => {
    if (submitting.current || remaining > 0 || !isConfigured) return;
    const invalid = recoveryEmailError(email);
    setEmailError(invalid);
    if (invalid) return;
    submitting.current = true;
    setBusy(true);
    setMessage(null);
    try {
      const redirectTo = Platform.OS === 'web'
        ? Linking.createURL('reset-password')
        : Linking.createURL('reset-password', { scheme: 'seaxx' });
      const result = await requestPasswordReset(email, redirectTo);
      if (result.retryAt) setRetryAt(result.retryAt);
      if (result.error) setMessage(result.error);
      else setSent(true);
    } catch {
      setMessage(recoveryNetworkError);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  return (
    <AuthScreen title={sent ? '查看邮箱' : '找回密码'} description={sent ? '如果该邮箱已注册，你会收到一封找回邮件。请打开邮件中的链接。' : '填写注册时使用的邮箱，我们会发送重置密码链接。'} onBack={back}>
      <Field label="邮箱" value={email} error={emailError} editable={!busy} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" placeholder="name@example.com" onChangeText={(value) => { setEmail(value); setEmailError(undefined); setMessage(null); setSent(false); }} />
      {sent ? <ThemedText type="small" themeColor="textSecondary" accessibilityLiveRegion="polite">没收到？检查垃圾邮件，或确认邮箱是否正确。</ThemedText> : null}
      {!isConfigured ? <ThemedText themeColor="error">开发数据库尚未配置，暂时无法发送邮件。</ThemedText> : null}
      {message ? <ThemedText type="small" themeColor="error" accessibilityLiveRegion="polite">{message}</ThemedText> : null}
      <PrimaryButton label={busy ? '发送中…' : remaining > 0 ? `${remaining} 秒后可重新发送` : sent ? '重新发送' : '发送重置链接'} busy={busy} disabled={remaining > 0 || !isConfigured} onPress={submit} />
      <AuthTextAction label={session ? '返回设置' : '返回登录'} disabled={busy} onPress={session ? back : () => router.replace('/sign-in')} />
    </AuthScreen>
  );
}
