type RequestHandlers<T> = {
  onStart: () => void;
  onData: (data: T) => void;
  onError: (reason: unknown) => void;
  onSettled: () => void;
};

// Cancels delivery, not the underlying request. A blurred/unmounted screen must
// never receive a late response from its previous focus or account.
export function startFocusedRequest<T>(load: () => Promise<T>, handlers: RequestHandlers<T>, { timeoutMs = 20_000 }: { timeoutMs?: number } = {}): () => void {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new RangeError('Invalid read timeout');
  let active = true;
  let settled = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const settle = () => {
    if (settled) return false;
    settled = true;
    clearTimeout(timer);
    return active;
  };

  void Promise.resolve()
    .then(async () => {
      if (!active) return;
      handlers.onStart();
      if (!active) return;
      // Reads only: stop the spinner, never infer a failed/rolled-back write.
      timer = setTimeout(() => {
        if (!settle()) return;
        handlers.onError(new Error('加载时间较长，请检查网络后重试。'));
        handlers.onSettled();
      }, timeoutMs);
      const result = await load();
      if (settle()) { try { handlers.onData(result); } finally { handlers.onSettled(); } }
    })
    .catch((reason: unknown) => {
      if (settle()) { try { handlers.onError(reason); } finally { handlers.onSettled(); } }
    });

  return () => { active = false; settled = true; clearTimeout(timer); };
}

type RefreshHandlers<T> = Omit<RequestHandlers<T>, 'onStart' | 'onError'> & {
  onStart: (refresh: boolean) => void;
  onError: (reason: unknown, refresh: boolean) => void;
};

// One request at a time per focus/query. A manual refresh preserves the caller's
// existing snapshot; changing focus/query disposes delivery before a new load.
export function createFocusedRefresh<T>(load: () => Promise<T>, handlers: RefreshHandlers<T>) {
  let stopped = false;
  let pending = false;
  let cancel = () => {};
  const run = (refresh: boolean) => {
    if (stopped || pending) return;
    pending = true;
    cancel = startFocusedRequest(load, {
      onStart: () => handlers.onStart(refresh),
      onData: handlers.onData,
      onError: (reason) => handlers.onError(reason, refresh),
      onSettled: () => { pending = false; handlers.onSettled(); },
    });
  };
  run(false);
  return {
    refresh: () => run(true),
    stop: () => { stopped = true; cancel(); },
  };
}
