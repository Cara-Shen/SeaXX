import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { ownedPostsRepository } from '@/data/owned-posts-repository';
import { startFocusedRequest } from '@/utils/focused-request';
import type { OwnedPostState } from '@/utils/owned-posts';

export function useOwnedPostService(accountId?: string, postId?: string) {
  'use no memo';
  const [phase, setPhase] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<OwnedPostState | null>(null);
  useFocusEffect(useCallback(() => {
    void revision;
    if (!accountId) { setPhase('missing'); setState(null); return; }
    return startFocusedRequest(async () => { const enabled = await ownedPostsRepository.enabled(); return { enabled, state: enabled && postId ? await ownedPostsRepository.state(postId) : null }; }, {
      onStart: () => setPhase('loading'), onData: result => { setPhase(result.enabled ? 'ready' : 'missing'); setState(result.state); }, onError: () => { setPhase('error'); setState(null); }, onSettled: () => {},
    });
  }, [accountId, postId, revision]));
  return { phase, state, retry: () => setRevision(value => value + 1) };
}
