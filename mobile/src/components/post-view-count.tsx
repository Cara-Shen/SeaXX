import { byScheme } from '@/constants/brand';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { useColorScheme, AppState, Platform, Pressable, StyleSheet } from 'react-native';
import { discoveryRepository } from '@/data/discovery-repository';
import { startFocusedRequest } from '@/utils/focused-request';
import { startQualifiedView } from '@/utils/discovery-metrics';
import { socialCountLabel } from '@/utils/profile-social';
import { ThemedText } from './themed-text';

export function PostViewCount({ postId, accountId, authorId }: { postId: string; accountId?: string; authorId?: string }) {
  'use no memo';
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const [count, setCount] = useState<number | null>(null);
  const [phase, setPhase] = useState('loading');
  const [revision, setRevision] = useState(0);
  const attempted = useRef(false);
  useFocusEffect(useCallback(() => {
    void revision;
    let live = true, ready = false;
    let stopView: (() => void) | undefined;
    let stopReconciliation: (() => void) | undefined;
    const visible = () => (AppState.currentState === 'active' || Platform.OS === 'web') && (typeof document === 'undefined' || document.visibilityState === 'visible');
    const read = () => startFocusedRequest(() => discoveryRepository.viewCount(postId), {
      onStart: () => setPhase('loading'), onData: value => { setCount(value); setPhase(value === null ? 'missing' : 'ready'); ready = value !== null; reconcileVisibility(); },
      onError: () => { setCount(null); setPhase('error'); }, onSettled() {},
    });
    const reconcileVisibility = () => {
      stopView?.(); stopView = undefined;
      if (!live || !ready || !visible() || !accountId || accountId === authorId || attempted.current) return;
      stopView = startQualifiedView({ begin: () => discoveryRepository.beginView(postId), confirm: async ticket => {
        attempted.current = true;
        try { await discoveryRepository.confirmView(postId, ticket); }
        finally {
          // Read-only confirmation, never an automatic repeat of the write.
          if (live) { stopReconciliation?.(); stopReconciliation = read(); }
        }
      } });
    };
    const stopRead = read();
    const subscription = AppState.addEventListener('change', reconcileVisibility);
    const blur = Platform.OS === 'android' ? AppState.addEventListener('blur', () => { stopView?.(); stopView = undefined; }) : null;
    const focus = Platform.OS === 'android' ? AppState.addEventListener('focus', reconcileVisibility) : null;
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', reconcileVisibility);
    return () => { live = false; stopRead(); stopReconciliation?.(); stopView?.(); subscription.remove(); blur?.remove(); focus?.remove(); if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', reconcileVisibility); };
  }, [accountId, authorId, postId, revision]));
  if (phase === 'missing') return null;
  if (phase === 'error') return <Pressable accessibilityRole="button" accessibilityLabel="重试读取浏览量" onPress={() => setRevision(value => value + 1)} style={styles.retry}><ThemedText style={styles.label}>浏览量暂不可用 · 重试</ThemedText></Pressable>;
  return <ThemedText accessibilityLabel={count === null ? '浏览量读取中' : `${count}次浏览`} style={styles.label}>{count === null ? '浏览量读取中' : `${socialCountLabel(count)} 次浏览`}</ThemedText>;
}
const sheets = byScheme(night => StyleSheet.create({ label: { fontSize: 12, lineHeight: 20, color: night?.muted ?? '#697D83' }, retry: { minHeight: 44, justifyContent: 'center' } }));
