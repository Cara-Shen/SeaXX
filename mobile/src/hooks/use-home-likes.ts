import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import type { PostPreview } from '@/data/fixtures';
import { socialRepository, SOCIAL_UNAVAILABLE, type FeedLikeState } from '@/data/social-repository';
import { startFocusedRequest } from '@/utils/focused-request';
import { createInteractionGate } from '@/utils/post-interactions';

// HomeContent is account-keyed. Batch reads avoid one request per feed card.
export function useHomeLikes(posts: Pick<PostPreview, 'id'>[] | null, accountId?: string) {
  const [states, setStates] = useState(new Map<string, FeedLikeState>());
  const [ready, setReady] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [actions] = useState(createInteractionGate);
  useEffect(() => { actions.activate(); return () => actions.deactivate(); }, [actions]);

  useFocusEffect(useCallback(() => {
    void revision;
    if (!posts?.length) { setReady(false); return; }
    return startFocusedRequest(async () => {
      await actions.waitForIdle();
      return socialRepository.feedLikes(posts.map((post) => post.id), accountId);
    }, {
      onStart: () => setReady(false),
      onData: (next) => {
        setStates(next ?? new Map());
        setReady(Boolean(next));
        setError(next ? null : SOCIAL_UNAVAILABLE);
      },
      onError: (reason) => setError(reason instanceof Error ? reason.message : '点赞状态加载失败，请重试。'),
      onSettled: () => {},
    });
  }, [posts, accountId, actions, revision]));

  const toggle = async (postId: string) => {
    if (!accountId) { router.push('/sign-in'); return; }
    const current = states.get(postId);
    if (!ready || !current || actions.busy) return;
    await actions.run(async () => {
      await socialRepository.set('like', postId, !current.liked);
      const confirmed = (await socialRepository.feedLikes([postId], accountId))?.get(postId);
      if (!confirmed) throw new Error('结果尚未确认，请重新加载点赞状态。');
      return confirmed;
    }, {
      onStart: () => { setPendingId(postId); setError(null); },
      onSuccess: (confirmed) => setStates((previous) => new Map(previous).set(postId, confirmed)),
      // An uncertain write requires a read before another deliberate toggle.
      onError: (reason) => { setReady(false); setError(reason instanceof Error ? reason.message : '结果尚未确认，请重新加载点赞状态。'); },
      onSettled: () => setPendingId(null),
    });
  };
  return { states, ready, pendingId, error, toggle, retry: () => setRevision((value) => value + 1) };
}
