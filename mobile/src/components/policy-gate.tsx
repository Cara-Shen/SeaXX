import { router, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, Modal, ScrollView, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { policyVersion } from '@/constants/policies';
import { moderationRepository, moderationRpc, type Membership } from '@/data/moderation-repository';
import { ActionNotice, LoadingState, PrimaryButton } from './product-ui';
import { PolicyLinks } from './policy-links';
import { ThemedText } from './themed-text';

export function PolicyGate() {
  const path = usePathname();
  const [state, setState] = useState<Membership | null>(null);
  const [revision, refresh] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [suspensionSeen, setSuspensionSeen] = useState(false);
  const locked = useRef(false);
  useEffect(() => {
    const sub = AppState.addEventListener('change', value => { if (value === 'active') refresh(n => n + 1); });
    return () => sub.remove();
  }, []);
  useEffect(() => {
    let active = true;
    void moderationRepository.membership().then(row => {
      if (active) { setState(row); setError(row ? '' : '暂时无法读取账号状态。'); }
    }).catch(() => { if (active) setError('暂时无法确认规则版本，请重试。'); });
    return () => { active = false; };
  }, [revision]);
  const accept = async () => {
    if (locked.current) return;
    locked.current = true; setBusy(true);
    try {
      await moderationRpc('accept_current_policies', { p_version: policyVersion });
      setState(prev => prev && { ...prev, accepted: true }); setError('');
    } catch { setError('同意记录未确认，请重试。'); }
    finally { locked.current = false; setBusy(false); }
  };
  if (['/settings', '/delete-account', '/reset-password', '/forgot-password', '/sign-in'].includes(path)) return null;
  const suspended = state?.status === 'inactive' && !suspensionSeen;
  if (!suspended && !error && state?.accepted) return null;
  return <Modal visible presentationStyle="fullScreen" onRequestClose={() => router.push('/settings')}>
    <SafeAreaProvider><SafeAreaView style={{ flex: 1 }}><ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
      {!state && !error && <LoadingState label="正在读取账号状态…" />}
      {suspended && <View><ThemedText>账号已因违规被暂停</ThemedText><ThemedText type="small">你可以前往设置联系管理员或注销账号。</ThemedText></View>}
      {state && !state.accepted && <><ThemedText>请阅读并同意以下规则</ThemedText><PolicyLinks /><PrimaryButton label="同意并继续" busy={busy} disabled={busy} onPress={accept} /></>}
      {!!error && <><ActionNotice message={error} /><PrimaryButton label="重新读取" disabled={busy} onPress={() => refresh(n => n + 1)} /></>}
      <PrimaryButton label="前往设置" disabled={busy} onPress={() => { setSuspensionSeen(true); router.push('/settings'); }} />
      {suspended && state?.accepted && <PrimaryButton label="知道了" onPress={() => setSuspensionSeen(true)} />}
    </ScrollView></SafeAreaView></SafeAreaProvider>
  </Modal>;
}
