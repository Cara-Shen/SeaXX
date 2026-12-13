import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/auth/auth-context';
import { credentialErrorMessage, isAccountGone, isInvalidCredentials } from '@/auth/credentials';
import { MobileTopBar } from '@/components/product-ui';
import { ThemedText } from '@/components/themed-text';
import { Brand } from '@/constants/brand';
import { supabase, verifyDeletionPassword } from '@/data/supabase';

export default function DeleteAccount() {
  const { session, isLoading } = useAuth();
  if (isLoading) return <SafeAreaView><ThemedText>正在读取账号…</ThemedText></SafeAreaView>;
  if (!session?.user.email) return <Redirect href="/profile" />;
  return <DeletionForm key={session.user.id} uid={session.user.id} email={session.user.email} />;
}

function DeletionForm({ uid, email }: { uid: string; email: string }) {
  const [verify, setVerify] = useState(false);
  const [includeMessages, setIncludeMessages] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  async function submit() {
    if (!supabase || lock.current || !password) return;
    const client = supabase;
    const uncertainNotice = '账号可能已经注销。请尝试重新登录以确认结果。';
    async function leaveAccount(notice: string) {
      const current = await client.auth.getSession();
      if (current.error) throw current.error;
      if (current.data.session && current.data.session.user.id !== uid) return;
      if (current.data.session) {
        const exit = await client.auth.signOut({ scope: 'local' });
        if (exit.error && (await client.auth.getSession()).data.session?.user.id === uid) {
          if (mounted.current) setError(notice + ' 暂时无法退出，请重新打开 SeaXX。');
          return;
        }
      }
      router.replace('/profile');
      if (Platform.OS === 'web') window.alert(notice); else Alert.alert(notice);
    }
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const { data, error: loginError } = await verifyDeletionPassword(email, password);
      if (loginError) {
        if (!mounted.current) return;
        // A lost deletion receipt can leave the next password grant with no user.
        // A wrong password looks the same, so ask Auth whether this session's user still exists.
        if (submitted && (loginError.status === 401 || isInvalidCredentials(loginError) || loginError.code === 'user_not_found')) {
          const check = await client.auth.getUser();
          if (!mounted.current) return;
          if (isAccountGone(check.error)) await leaveAccount('账号已注销');
          else if (!check.error && check.data.user?.id === uid) setError(credentialErrorMessage(loginError, 'signIn'));
          else setError('密码不正确，或账号已经注销。请检查密码后重试；如确定密码无误，可退出后重新登录确认。');
        } else {
          setError(credentialErrorMessage(loginError, 'signIn'));
        }
        return;
      }
      if (!mounted.current || data.user?.id !== uid || !data.session) return;
      const before = await supabase.auth.getSession();
      if (!mounted.current || before.data.session?.user.id !== uid) return;
      setSubmitted(true);
      const result = await supabase.functions.invoke('delete-account', {
        headers: { Authorization: 'Bearer ' + data.session.access_token },
        body: { delete_content: includeMessages },
      });
      if (result.error?.context?.status === 409) {
        setSubmitted(false);
        setError('请先处理名下的机构、工具或被其他帖子引用的活动，再注销账号。');
        return;
      }
      if (result.error?.context?.status === 401) {
        if (submitted) await leaveAccount(uncertainNotice);
        else {
          setSubmitted(false);
          setError('身份验证已失效，请重新验证当前密码。');
        }
        return;
      }
      if (result.error || result.data?.deleted !== true) {
        setError('注销结果尚未确认。请保持当前选择并重试。');
        return;
      }
      await leaveAccount('账号已注销');
    } catch {
      if (mounted.current) setError('暂时无法确认注销结果，请检查网络并重试。');
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  return <SafeAreaView style={styles.root}>
    <MobileTopBar title="注销账号" onBack={() => {
      if (lock.current) return;
      if (verify && !submitted) { setVerify(false); setPassword(''); setError(''); }
      else if (router.canGoBack()) router.back(); else router.replace('/settings');
    }} />
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        {verify ? <>
          <ThemedText style={styles.title}>验证当前密码</ThemedText>
          <ThemedText>确认后将永久注销 {email}，无法恢复。</ThemedText>
          <TextInput accessibilityLabel="当前密码" placeholder="当前密码" secureTextEntry autoCapitalize="none" autoCorrect={false}
            autoComplete="current-password" editable={!busy} value={password} onChangeText={setPassword} style={styles.input} />
        </> : <>
          <ThemedText style={styles.title}>注销后无法恢复</ThemedText>
          <View style={styles.columns}>
            <View style={styles.card}><ThemedText style={styles.heading}>会删除</ThemedText><ThemedText>账号、个人资料、帖子、自己创建的活动和群聊，以及上传的图片。</ThemedText></View>
            <View style={styles.card}><ThemedText style={styles.heading}>会保留</ThemedText><ThemedText>你在其他帖子下的评论、私信及其他活动群聊发言，作者显示为“已注销用户”。</ThemedText></View>
          </View>
          <Pressable accessibilityRole="checkbox" aria-checked={includeMessages} accessibilityState={{ checked: includeMessages }}
            onPress={() => setIncludeMessages(value => !value)} style={styles.option}>
            <ThemedText>{includeMessages ? '☑' : '☐'}　同时删除我的评论和私信</ThemedText>
          </Pressable>
          {includeMessages && <ThemedText>也会删除你的活动群聊发言，以及你的主评论下的回复。对方发出的私信会保留。</ThemedText>}
        </>}
        {error ? <ThemedText accessibilityLiveRegion="polite" style={styles.error}>{error}</ThemedText> : null}
        <Pressable accessibilityRole="button" disabled={busy || (verify && !password)}
          onPress={verify ? submit : () => setVerify(true)} style={[styles.button, (busy || (verify && !password)) && styles.disabled]}>
          <ThemedText style={styles.buttonText}>{busy ? '正在处理…' : verify ? '确认永久注销' : '下一步'}</ThemedText>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'white' }, fill: { flex: 1 }, content: { padding: 16, gap: 16 },
  title: { fontSize: 22, lineHeight: 30, fontWeight: '700' }, columns: { flexDirection: 'row', gap: 8 },
  card: { flex: 1, minWidth: 0, gap: 8, padding: 12, borderRadius: 14, backgroundColor: Brand.blueTint },
  heading: { fontSize: 16, fontWeight: '600' }, option: { minHeight: 48, justifyContent: 'center' },
  input: { minHeight: 48, paddingHorizontal: 12, borderWidth: 1, borderColor: '#A4B9BD', borderRadius: 10 },
  button: { minHeight: 48, justifyContent: 'center', alignItems: 'center', backgroundColor: '#993B40', borderRadius: 12 },
  buttonText: { color: 'white', fontWeight: '600' }, disabled: { opacity: 0.55 }, error: { color: '#993B40' },
});
