import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { ActionNotice, Field, MobileTopBar, PrimaryButton, Screen } from '@/components/product-ui';
import { ThemedText } from '@/components/themed-text';
import { messagingRepository, newMessageToken } from '@/data/messaging-repository';
import { moderationRepository } from '@/data/moderation-repository';
import { prepareReport } from '@/utils/direct-messaging';

export default function PersonActions() {
  const { id, mode } = useLocalSearchParams<{ id: string; mode?: string }>();
  const { session } = useAuth();
  return <Actions key={session?.user.id} id={id} mode={mode} owner={session?.user.id} />;
}
function Actions({ id, mode, owner }: { id: string; mode?: string; owner?: string }) {
  const [step, setStep] = useState(mode ?? 'menu');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const intent = useRef<{ token: string; reason: string } | null>(null);
  const back = () => router.canGoBack() ? router.back() : router.replace('/profile');
  const run = async () => {
    if (lock.current || !owner || id === owner) return;
    lock.current = true; setBusy(true); setError('');
    try {
      if (step === 'report') {
        const clean = prepareReport(reason);
        if (intent.current && intent.current.reason !== clean) throw Error('请先重试原举报，确认提交结果。');
        intent.current ??= { token: newMessageToken(), reason: clean };
        await moderationRepository.reportProfile(id, intent.current.token, clean);
        setStep('reported');
      } else {
        await messagingRepository.block(id, true);
        setStep('blocked');
      }
    } catch (e) { setError(e instanceof Error ? e.message : '操作未确认，请重试。'); }
    finally { lock.current = false; setBusy(false); }
  };
  return <Screen quiet><MobileTopBar title="用户操作" onBack={back} />
    {!owner || id === owner ? <ThemedText>当前账号无法操作此用户。</ThemedText> : <>
      {step === 'menu' && <><PrimaryButton label="举报此人" onPress={() => setStep('report')} /><PrimaryButton label="拉黑作者" onPress={() => setStep('block')} /></>}
      {step === 'report' && <><Field multiline label="举报原因" maxLength={500} editable={!busy} value={reason} onChangeText={setReason} /><PrimaryButton label="提交举报" busy={busy} disabled={busy || !reason.trim()} onPress={run} /></>}
      {(step === 'block' || step === 'reported') && <><ThemedText>{step === 'reported' ? '举报已提交。是否同时拉黑这位用户？' : '拉黑后，你将看不到对方的帖子和评论。双方的关注关系也会解除。'}</ThemedText><PrimaryButton label="确认拉黑" disabled={busy} busy={busy} onPress={run} /><PrimaryButton label="返回" disabled={busy} onPress={back} /></>}
      {step === 'blocked' && <><ThemedText>已加入黑名单</ThemedText><PrimaryButton label="完成" onPress={back} /></>}
    </>}
    {!!error && <ActionNotice message={error} />}
  </Screen>;
}
