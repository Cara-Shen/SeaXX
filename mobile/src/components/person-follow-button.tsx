import { Brand, byScheme } from '@/constants/brand';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useColorScheme, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { messagingRepository } from '@/data/messaging-repository';
import { FollowUnavailableError, socialRepository } from '@/data/social-repository';
import { startFocusedRequest } from '@/utils/focused-request';
import { createInteractionGate } from '@/utils/post-interactions';

type Props = { refreshKey?: number; profileId: string; accountId?: string; name: string; onConfirmed: () => void };

export function PersonFollowButton(props: Props) {
  if (props.accountId === props.profileId) return null;
  return <ScopedFollow key={`${props.accountId ?? 'guest'}:${props.profileId}`} {...props} />;
}

function ScopedFollow({ profileId, accountId, name, onConfirmed, refreshKey }: Props) {
  'use no memo';
  const [mutual, setMutual] = useState(false);
  const styles = sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const [restricted, setRestricted] = useState(false);
  // A relationship read cannot establish permission to follow. Keep a
  // confirmed denial through passive refreshes until the profile is reopened.
  useFocusEffect(useCallback(() => () => setRestricted(false), []));
  const [following, setFollowing] = useState(false);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [actions] = useState(createInteractionGate);
  useEffect(() => { actions.activate(); return () => actions.deactivate(); }, [actions]);

  useFocusEffect(useCallback(() => {
    void revision;
    return startFocusedRequest(async () => {
      await actions.waitForIdle();
      if (refreshKey !== undefined && accountId) {
        try {
          const state = await messagingRepository.relationship(profileId);
          return { available: true, following: state.following, mutual: state.following && state.followed_by };
        } catch { /* Older environments can still confirm the outgoing follow. */ }
      }
      return { ...await socialRepository.readFollowing(profileId, accountId), mutual: false };
    }, {
      onStart: () => { setError(null); },
      onData: next => { setFollowing(next.following); setMutual(next.mutual); setPhase(next.available ? 'ready' : 'missing'); },
      onError: () => { setPhase('error'); setError('关注状态未确认，请重新加载。'); },
      onSettled: () => {},
    });
  }, [profileId, accountId, actions, revision, refreshKey]));

  const toggle = async () => {
    if (!accountId) { router.push('/sign-in'); return; }
    if (restricted || phase !== 'ready' || actions.busy) return;
    await actions.run(async () => {
      await socialRepository.set('follow', profileId, !following);
      const next = await socialRepository.readFollowing(profileId, accountId);
      if (!next.available) throw new Error('关注结果尚未确认。');
      return next.following;
    }, {
      onStart: () => { setPending(true); setError(null); },
      onSuccess: next => { setFollowing(next); setMutual(false); onConfirmed(); },
      // An uncertain write cannot be retried as a second toggle without reading.
      onError: reason => {
        if (reason instanceof FollowUnavailableError) { setRestricted(true); return; }
        setPhase('error'); setError('关注结果尚未确认，请重新加载后再操作。');
      },
      onSettled: () => setPending(false),
    });
  };

  const disabled = restricted || pending || (Boolean(accountId) && phase !== 'ready');
  const confirmed = !restricted && phase === 'ready';
  const label = restricted ? '暂时无法互动' : pending ? '处理中…' : !accountId ? '关注' : !confirmed ? '关注' : mutual ? '互相关注' : following ? '已关注' : '关注';
  return <View style={styles.root}>
    <Pressable accessibilityRole="button" accessibilityLabel={restricted ? label : `${confirmed && following ? '取消关注' : '关注'}${name}`}
      accessibilityState={{ selected: confirmed && following, disabled, busy: pending }} disabled={disabled}
      onPress={() => { void toggle(); }} style={[styles.button, confirmed && following && styles.following, { opacity: disabled ? 0.5 : 1 }]}>
      <ThemedText style={[styles.label, confirmed && following && styles.followingLabel]}>{label}</ThemedText>
    </Pressable>
    {!restricted && phase === 'missing' ? <ThemedText style={styles.notice}>关注暂未启用</ThemedText> : null}
    {!restricted && phase === 'error' ? <Pressable accessibilityRole="button" accessibilityLabel="重新加载关注状态"
      onPress={() => { setRevision(value => value + 1); onConfirmed(); }} style={styles.retry}>
      <ThemedText style={styles.notice}>{error} 点击重试</ThemedText>
    </Pressable> : null}
  </View>;
}

const sheets = byScheme(night => StyleSheet.create({
  root: { minWidth: 0, flex: 1, flexBasis: 0 },
  button: { minHeight: 44, paddingHorizontal: 20, borderRadius: 14, backgroundColor: Brand.blue, alignItems: 'center', justifyContent: 'center' },
  following: { backgroundColor: night?.inset ?? '#F0F3F8' },
  label: { fontSize: 14, lineHeight: 22, fontWeight: '600', color: Brand.onBlue },
  followingLabel: { color: night?.muted ?? '#657080' },
  notice: { fontSize: 12, lineHeight: 20, color: night?.muted ?? '#657080', marginTop: 4 },
  retry: { minHeight: 44, justifyContent: 'center' },
}));
