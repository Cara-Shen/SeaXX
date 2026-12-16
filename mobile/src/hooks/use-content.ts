import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { contentRepository, type FeedOptions, type SearchResultKind } from '@/data/content-repository';
import { createFocusedRefresh } from '@/utils/focused-request';
import type { PostSearchOptions } from '@/utils/search-options';
import { useAuth } from '@/auth/auth-context';

type AsyncState<T> = {
  data: T | null;
  isLoading: boolean;
  isRefreshing: boolean;
  isManualRefresh: boolean;
  error: string | null;
  retry: () => void;
  refresh: () => void;
};

function useAsyncData<T>(load: () => Promise<T>): AsyncState<T> {
  'use no memo'; // Retry is an intentional invalidation of the external focus hook.
  const [isLoading, setIsLoading] = useState(true);
  const [refreshKind, setRefreshKind] = useState<'manual' | 'background' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const { session } = useAuth();
  const owner = session?.user.id ?? 'guest';
  const [snapshot, setSnapshot] = useState<{ load: typeof load; owner: string; value: T } | null>(null);
  const snapshotRef = useRef(snapshot);
  const retained = snapshot?.load === load && snapshot.owner === owner ? snapshot.value : null;
  const current = useRef<{ refresh: () => void; stop: () => void } | null>(null);

  useFocusEffect(useCallback(() => {
    // The retry token deliberately renews this focus subscription.
    void revision;
    const hasSnapshot = () => snapshotRef.current?.load === load && snapshotRef.current.owner === owner;
    const request = createFocusedRefresh(load, {
      onStart: (refresh) => {
        setIsLoading(!refresh && !hasSnapshot());
        // A programmatic iOS pull moves the scroll offset. Revalidate on focus silently.
        setRefreshKind(refresh ? 'manual' : hasSnapshot() ? 'background' : null);
        setError(null);
        if (!hasSnapshot()) { snapshotRef.current = null; setSnapshot(null); }
      },
      onData: value => { const next = { load, owner, value }; snapshotRef.current = next; setSnapshot(next); },
      onError: (reason, refresh) => setError(`${refresh || hasSnapshot() ? '刷新失败，仍显示上次加载的内容。' : ''}${reason instanceof Error ? reason.message : '请求失败，请稍后再试。'}`),
      onSettled: () => { setIsLoading(false); setRefreshKind(null); },
    });
    current.current = request;
    return () => {
      request.stop();
      if (current.current === request) current.current = null;
    };
    // A retained snapshot is local to this mounted screen and account. It does
    // not persist private content or reuse a previous search/city/post result.
  }, [load, owner, revision]));

  return { data: retained, isLoading: retained === null && isLoading, isRefreshing: refreshKind !== null, isManualRefresh: refreshKind === 'manual', error, retry: () => { if (retained !== null) current.current?.refresh(); else setRevision((value) => value + 1); }, refresh: () => current.current?.refresh() };
}

export function useHomePosts(view: FeedOptions['view'] = 'recommended', region = '', accountId?: string, latest = false) {
  const load = useCallback(() => contentRepository.listHomePosts({ view, region, accountId, latest }), [view, region, accountId, latest]);
  return useAsyncData(load);
}

export function useTopicPosts(label: string) {
  const load = useCallback(() => contentRepository.listTopicPosts(label), [label]);
  return useAsyncData(load);
}

export function usePost(id: string) {
  const load = useCallback(() => contentRepository.getPost(id), [id]);
  return useAsyncData(load);
}

export function useResource(id: string) {
  const load = useCallback(() => contentRepository.getResource(id), [id]);
  return useAsyncData(load);
}

export function useCommunity() {
  const load = useCallback(() => contentRepository.getCommunity(), []);
  return useAsyncData(load);
}

export function usePerson(id: string) {
  const load = useCallback(() => contentRepository.getPerson(id), [id]);
  return useAsyncData(load);
}

export function useSearchResults(query: string, kinds?: SearchResultKind[], options?: PostSearchOptions) {
  const load = useCallback(() => query.trim() ? contentRepository.search(query, kinds, options) : Promise.resolve([]), [kinds, query, options]);
  return useAsyncData(load);
}

export function useDebouncedValue<T>(value: T, delay = 250) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timeout);
  }, [delay, value]);

  return debouncedValue;
}
