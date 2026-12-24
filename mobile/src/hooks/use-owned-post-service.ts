import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { ownedPostsRepository } from '@/data/owned-posts-repository';
import { startFocusedRequest } from '@/utils/focused-request';
import type { OwnedPostState } from '@/utils/owned-posts';

// The detail remains mounted behind the transparent management sheet, even when blurred.
const observers = new Set<(owner: string, state: OwnedPostState) => void>();
export function publishOwnedState(owner: string, state: OwnedPostState) {
  observers.forEach(notify => notify(owner, state));
}

export function useOwnedPostService(accountId?: string, postId?: string) {
  'use no memo';
  const [phase, setPhase] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<OwnedPostState | null>(null);
  useEffect(() => {
    const notify = (owner: string, next: OwnedPostState) => {
      if (owner === accountId && postId === next.postId) {
        setState(current => current && current.revision > next.revision ? current : next);
      }
    };
    observers.add(notify);
    return () => { observers.delete(notify); };
  }, [accountId, postId]);
  useFocusEffect(useCallback(() => {
    void revision;
    if (!accountId) { setPhase('missing'); setState(null); return; }
    return startFocusedRequest(async () => { const enabled = await ownedPostsRepository.enabled(); return { enabled, state: enabled && postId ? await ownedPostsRepository.state(postId) : null }; }, {
      onStart: () => setPhase('loading'),
      onData: result => {
        setPhase(result.enabled ? 'ready' : 'missing');
        setState(current => current && result.state && current.postId === result.state.postId &&
          current.revision > result.state.revision ? current : result.state);
      },
      onError: () => setPhase('error'), onSettled: () => {},
    });
  }, [accountId, postId, revision]));
  return { phase, state, retry: () => setRevision(value => value + 1) };
}
