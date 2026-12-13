import { PolicyLinks } from '@/components/policy-links';
import { adminRepository } from '@/data/admin-repository';
import { useModerationRead } from '@/hooks/use-moderation-read';
import { Brand } from '@/constants/brand';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/auth/auth-context';
import { MobileTopBar } from '@/components/product-ui';
import { SocialIcon } from '@/components/social-icon';
import { ThemedText } from '@/components/themed-text';
import { requireSignOutSuccess } from '@/utils/profile-edit';
import { RecommendationPreferences } from '@/components/recommendation-preferences';

export default function SettingsScreen() {
  const { session } = useAuth();
  return <SettingsAccount key={session?.user.id ?? 'guest'} />;
}
function SettingsAccount() {
  const { session, signOut } = useAuth();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const review = useModerationRead(adminRepository.settingsStatus, session?.user.id);
  const locked = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const exit = async () => {
    if (locked.current) return;
    locked.current = true; setBusy(true); setError(null);
    try {
      requireSignOutSuccess(await signOut());
      if (mounted.current) router.replace('/profile');
    } catch { if (mounted.current) setError('退出未成功，请稍后重试。'); }
    finally { locked.current = false; if (mounted.current) setBusy(false); }
  };
  return <SafeAreaView edges={['top', 'bottom']} style={styles.root}>
    <MobileTopBar title="设置" onBack={() => { if (locked.current) return; if (router.canGoBack()) router.back(); else router.replace('/profile'); }} />
    <ScrollView contentContainerStyle={styles.content}>
      <ThemedText style={styles.section}>账号</ThemedText>
      <View style={styles.group}>
        <View style={styles.row}><View style={styles.icon}><SocialIcon name="settings" color={Brand.blueStrong} size={21} /></View><View style={styles.copy}><ThemedText style={styles.label}>登录账号</ThemedText><ThemedText style={styles.hint}>{session?.user.email ?? '尚未登录'}</ThemedText></View></View>
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => router.push(session ? '/forgot-password' : '/sign-in')} style={styles.row}><View style={[styles.icon, { backgroundColor: Brand.blueSoft }]}><SocialIcon name="edit" color={Brand.blueStrong} size={21} /></View><View style={styles.copy}><ThemedText style={styles.label}>{session ? '重设密码' : '登录 / 注册'}</ThemedText><ThemedText style={styles.hint}>{session ? '通过注册邮箱找回或重设密码' : '进入你的主页和会话'}</ThemedText></View><ThemedText style={styles.arrow}>›</ThemedText></Pressable>
        {review.data?.suspended && <View style={styles.about}><ThemedText style={styles.exitLabel}>账号已因违规被暂停</ThemedText></View>}
        {session && (['blocks', 'receipts'] as const).map(mode => <Pressable key={mode} accessibilityRole="button" disabled={busy} onPress={() => router.push({ pathname: '/safety-history', params: { mode } })} style={styles.row}><View style={styles.copy}><ThemedText style={styles.label}>{mode === 'blocks' ? '黑名单' : '我的举报'}</ThemedText></View><ThemedText style={styles.arrow}>›</ThemedText></Pressable>)}
        {session && <Pressable accessibilityRole="button" disabled={busy} onPress={() => router.push('/delete-account')} style={styles.row}><View style={styles.copy}><ThemedText style={styles.exitLabel}>注销账号</ThemedText></View><ThemedText style={styles.arrow}>›</ThemedText></Pressable>}
      </View>
      <RecommendationPreferences accountId={session?.user.id} />
      <ThemedText style={styles.section}>关于</ThemedText>
      <View style={[styles.group, styles.about]}><ThemedText style={styles.label}>SeaXX</ThemedText><ThemedText style={styles.hint}>一起分享经验、认识同行</ThemedText><ThemedText style={styles.hint}>角色与公司信息由用户自述，不代表平台认证。</ThemedText><PolicyLinks contact /></View>
      {session ? <View style={styles.group}>{confirm ? <View style={styles.about}><ThemedText style={styles.label}>确认退出登录？</ThemedText><ThemedText style={styles.hint}>这也可能让其他设备上的当前登录失效。</ThemedText><View style={styles.confirmRow}><Pressable accessibilityRole="button" disabled={busy} onPress={() => setConfirm(false)} style={styles.button}><ThemedText style={styles.label}>暂不退出</ThemedText></Pressable><Pressable accessibilityRole="button" accessibilityLabel="确认退出登录" disabled={busy} onPress={() => { void exit(); }} style={[styles.button, styles.exit]}><ThemedText style={styles.exitText}>{busy ? '正在退出…' : '确认退出'}</ThemedText></Pressable></View></View> : <Pressable accessibilityRole="button" onPress={() => setConfirm(true)} style={styles.exitRow}><ThemedText style={styles.exitLabel}>退出登录</ThemedText></Pressable>}</View> : null}
      {typeof review.data?.pending === 'number' && <Pressable accessibilityRole="button" style={[styles.row, styles.group]} onPress={() => router.push('/moderation')}><ThemedText style={styles.label}>举报处理（{review.data.pending}）</ThemedText>{review.data.pending > 0 && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#C44343' }} />}</Pressable>}
      {error ? <ThemedText accessibilityLiveRegion="polite" style={styles.error}>{error}</ThemedText> : null}
    </ScrollView>
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Brand.blueTint }, content: { gap: 12, padding: 16, backgroundColor: Brand.blueTint },
  section: { color: '#788391', fontSize: 12, lineHeight: 20, paddingHorizontal: 5, paddingTop: 12 },
  group: { backgroundColor: '#FFFFFF', borderRadius: 20, overflow: 'hidden' }, row: { minHeight: 80, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }, icon: { width: 40, height: 40, borderRadius: 13, backgroundColor: Brand.blueSoft, alignItems: 'center', justifyContent: 'center' }, copy: { flex: 1, minWidth: 0, gap: 4 },
  label: { fontSize: 15, lineHeight: 23, color: '#243650', fontWeight: '600' }, hint: { fontSize: 12, lineHeight: 20, color: '#788391' }, arrow: { fontSize: 22, color: '#9AABC0' }, about: { padding: 18, gap: 8 },
  confirmRow: { flexDirection: 'row', gap: 10, marginTop: 8 }, button: { flex: 1, minHeight: 46, borderRadius: 13, backgroundColor: Brand.blueTint, alignItems: 'center', justifyContent: 'center' }, exit: { backgroundColor: Brand.blue }, exitText: { color: Brand.onBlue, fontSize: 14, lineHeight: 22 }, exitRow: { minHeight: 56, justifyContent: 'center', alignItems: 'center' }, exitLabel: { color: '#BD5C58', fontSize: 14, lineHeight: 22 }, error: { color: '#BE3A42', fontSize: 12, lineHeight: 20 },
});
