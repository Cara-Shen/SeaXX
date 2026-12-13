import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import type { PostComment } from '@/data/community-repository';
import { commentDiscussionRepository } from '@/data/comment-discussion-repository';
import { commentDiscussionUnavailable, type CommentEngagement } from '@/utils/comment-discussion';
import { createInteractionGate } from '@/utils/post-interactions';
import { startFocusedRequest } from '@/utils/focused-request';

export function useCommentEngagement(postId: string, comments: PostComment[], accountId?: string) {
  'use no memo';
  // This external focus hook needs every explicit invalidation dependency.
  // Expo's compiler otherwise drops comments/revision because their only
  // callback use is `void`, leaving newly published rows without state.
  // Keep this narrow opt-out until a semantic focus/invalidation refactor
  // passes the compiler-enabled fresh-comment and retry regression fixture.
  const [states, setStates] = useState(new Map<string, CommentEngagement>());
  const [ready, setReady] = useState(false), [available, setAvailable] = useState(false);
  const [error, setError] = useState<string | null>(null), [pendingId, setPendingId] = useState<string | null>(null);
  const [revision, setRevision] = useState(0), [actions] = useState(createInteractionGate);
  useEffect(() => { actions.activate(); return () => actions.deactivate(); }, [actions]);
  useFocusEffect(useCallback(() => {
    void revision; void accountId; void comments;
    return startFocusedRequest(async () => { await actions.waitForIdle(); return commentDiscussionRepository.read(postId); }, {
      onStart: () => setReady(false),
      onData: next => { setStates(next ?? new Map()); setAvailable(next !== null); setReady(true); setError(null); },
      onError: () => { setReady(false); setError('评论互动加载失败，请重试。'); }, onSettled: () => {},
    });
  }, [postId, accountId, comments, actions, revision]));
  const set = async (commentId: string, kind: 'like' | 'hide' | 'save') => {
    if (!accountId) { router.push('/sign-in'); return; }
    if (!ready || !available || actions.busy) return;
    const state = states.get(commentId); if (!state) return;
    const field = kind === 'like' ? 'liked' : kind === 'save' ? 'saved' : 'hidden';
    const desired = !state[field];
    await actions.run(async () => {
      await commentDiscussionRepository.set(commentId, kind, desired);
      const next = await commentDiscussionRepository.read(postId), confirmed = next?.get(commentId);
      if (!next || !confirmed || confirmed[field] !== desired) throw new Error('结果未确认，请重新加载评论互动。');
      return next;
    }, {
      onStart: () => { setPendingId(commentId); setError(null); }, onSuccess: next => setStates(next),
      onError: () => { setReady(false); setError('结果未确认，请先重新加载评论互动，再决定是否重试。'); }, onSettled: () => setPendingId(null),
    });
  };
  return { states, ready, available, pendingId, error, unavailable: commentDiscussionUnavailable, set, retry: () => setRevision(n => n + 1) };
}
