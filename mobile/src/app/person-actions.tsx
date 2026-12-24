import { AccountNumber } from '@/components/account-number';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, useColorScheme, Pressable, View } from 'react-native';
import { UserAvatar } from '@/components/user-avatar';
import { ReportReasons, reportText } from '@/components/report-reasons';
import { Brand, Night } from '@/constants/brand';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { ActionNotice, Field, MobileTopBar, PrimaryButton } from '@/components/product-ui';
import { ThemedText } from '@/components/themed-text';
import { messagingRepository, newMessageToken } from '@/data/messaging-repository';
import { moderationRepository } from '@/data/moderation-repository';
import { prepareReport } from '@/utils/direct-messaging';

export default function PersonActions() {
  const { id, mode, name } = useLocalSearchParams<{ name?: string; id: string; mode?: string }>();
  const { session } = useAuth();
  return <Actions key={session?.user.id + id} name={name} id={id} mode={mode} owner={session?.user.id} />;
}
function Actions({ id, mode, owner, name }: { name?: string; id: string; mode?: string; owner?: string }) {
  const night = useColorScheme() === 'dark' ? Night : undefined;
  const [step, setStep] = useState(mode ?? 'menu');
  const [category, setCategory] = useState('');
  const [supplement, setSupplement] = useState('');
  const reason = reportText(category, supplement);
  const count = Array.from(reason).length;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const [intent, setIntent] = useState<{ token: string; reason: string } | null>(null);
  const back = () => {
    if (step === 'blocked' && !mode && router.canDismiss()) router.dismiss(2);
    else if (router.canGoBack()) router.back();
    else router.replace('/profile');
  };
  const run = async () => {
    if (lock.current || !owner || id === owner) return;
    lock.current = true; setBusy(true); setError('');
    try {
      if (step === 'report') {
        const clean = prepareReport(reason);
        if (intent && intent.reason !== clean) throw Error('请先重试原举报，确认提交结果。');
        const request = intent ?? { token: newMessageToken(), reason: clean };
        setIntent(request);
        await moderationRepository.reportProfile(id, request.token, request.reason);
        setStep('reported');
      } else {
        await messagingRepository.block(id, true);
        setStep('blocked');
      }
    } catch (e) { setError(e instanceof Error ? e.message : '操作未确认，请重试。'); }
    finally { lock.current = false; setBusy(false); }
  };
  const dismiss = () => { if (!lock.current) back(); };
  return <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(8,18,28,0.45)' }}>
    <Pressable accessibilityRole="button" accessibilityLabel="关闭" style={StyleSheet.absoluteFill} onPress={dismiss} />
    <SafeAreaView edges={['bottom']} style={{ maxHeight: '90%', backgroundColor: night?.surface ?? Brand.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' }}>
    <MobileTopBar title={step === 'report' ? '举报用户' : step === 'block' ? '拉黑用户' : '用户操作'} onBack={() => { if (busy) return; if (step === 'menu' || mode || step === 'reported' || step === 'blocked') back(); else { setError(''); setStep('menu'); } }} />
    <ScrollView key={step} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 12 }}>
    {!owner || id === owner ? <ThemedText>当前账号无法操作此用户。</ThemedText> : <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 }}><UserAvatar profileId={id} size={52} /><View style={{ flex: 1 }}><ThemedText type="smallBold" numberOfLines={2}>{name || '用户'}</ThemedText><AccountNumber profileId={id} viewerId={owner} /></View></View>
      {step === 'menu' && (['report', 'block'] as const).map(action => <Pressable key={action} accessibilityRole="button" onPress={() => setStep(action)} style={{ backgroundColor: night?.inset ?? Brand.blueTint, padding: 16, borderRadius: 14, gap: 6 }}><ThemedText type="smallBold">{action === 'report' ? '举报此人' : '拉黑作者'}　›</ThemedText><ThemedText type="small" themeColor="textSecondary">{action === 'report' ? '提交给平台处理，进度可在我的举报查看' : '隐藏对方的帖子和评论，解除双方关注'}</ThemedText></Pressable>)}
      {step === 'report' && <><ReportReasons value={category} onChange={setCategory} disabled={busy || !!intent} /><Field multiline placeholder="描述具体情况…" label="补充说明" editable={!busy && !intent} value={supplement} onChangeText={setSupplement} /><ThemedText type="small" themeColor="textSecondary">{count}/500 · {count > 500 ? '请精简至 500 字以内' : reason ? '请勿填写密码或验证码' : '请选择原因或填写说明'}</ThemedText><PrimaryButton label={intent ? '重试本次举报' : '提交举报'} busy={busy} disabled={busy || !reason || count > 500} onPress={run} /></>}
      {(step === 'block' || step === 'reported') && <><ThemedText>{step === 'reported' ? '举报已提交。拉黑会隐藏对方的帖子和评论，并解除双方关注。' : '拉黑后，你将看不到对方的帖子和评论。双方的关注关系也会解除。'}</ThemedText><PrimaryButton label="确认拉黑" disabled={busy} busy={busy} onPress={run} /><Pressable accessibilityRole="button" disabled={busy} onPress={back} style={{ padding: 14, alignItems: 'center' }}><ThemedText>{step === 'reported' ? '暂不拉黑' : '取消'}</ThemedText></Pressable></>}
      {step === 'blocked' && <><ThemedText>已加入黑名单</ThemedText><PrimaryButton label="完成" onPress={back} /></>}
    </>}
    {!!error && <ActionNotice message={error} />}
    </ScrollView>
    </SafeAreaView>
  </KeyboardAvoidingView>;
}
