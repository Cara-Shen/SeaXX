import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { mentionRepository } from '@/data/mention-repository';
import { startFocusedRequest } from '@/utils/focused-request';

export function useMentionService(accountId?: string) {
  'use no memo';
  const [phase, setPhase] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [revision, setRevision] = useState(0);
  useFocusEffect(useCallback(() => {
    void revision;
    if (!accountId) { setPhase('missing'); return; }
    return startFocusedRequest(() => mentionRepository.enabled(), {
      onStart: () => setPhase('loading'), onData: enabled => setPhase(enabled ? 'ready' : 'missing'),
      onError: () => setPhase('error'), onSettled: () => {},
    });
  }, [accountId, revision]));
  return { phase, retry: () => setRevision(value => value + 1) };
}
