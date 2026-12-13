export function prepareComment(body: string): string {
  const clean = body.trim();
  if (!clean) throw new Error('先写一点评论内容。');
  if (Array.from(clean).length > 3000) throw new Error('评论不能超过 3000 个字。');
  return clean;
}

export function appendConfirmedComment<T extends { id: string }>(comments: T[], comment: T): T[] {
  return comments.some((item) => item.id === comment.id) ? comments : [...comments, comment];
}

type WriteResult = { data: { id: string }[] | null; error: { code?: string; message: string } | null };

export async function persistSavedState(
  desired: boolean,
  write: () => PromiseLike<WriteResult>,
  read: () => Promise<boolean>,
): Promise<boolean> {
  const { data, error } = await write();
  // Another device may already have saved the same post. Confirm the exact
  // owner/post row before treating a uniqueness conflict as success.
  if (desired && error?.code === '23505' && await read()) return true;
  if (error) throw new Error('未能确认收藏结果，请重新加载后再试。');
  if (desired && !data?.length) throw new Error('没有收到收藏确认，请重新加载后再试。');
  // Removing an already absent save has the desired result too.
  return desired;
}

type ActionHandlers<T> = {
  onStart: () => void;
  onSuccess: (result: T) => void;
  onError: (reason: unknown) => void;
  onSettled: () => void;
};

export function createInteractionGate() {
  let active = true;
  let generation = 0;
  let pending: Promise<boolean> | null = null;
  return {
    get busy() { return pending !== null; },
    activate() { active = true; generation++; },
    deactivate() { active = false; generation++; },
    waitForIdle: () => pending ?? Promise.resolve(false),
    run<T>(operation: () => Promise<T>, handlers: ActionHandlers<T>): Promise<boolean> {
      if (!active || pending) return Promise.resolve(false);
      const startedGeneration = generation;
      const current = () => active && generation === startedGeneration;
      // Reserve the slot before invoking user callbacks or starting I/O.
      const task = Promise.resolve().then(async () => {
        if (!current()) return false;
        handlers.onStart();
        try {
          const result = await operation();
          if (current()) handlers.onSuccess(result);
        } catch (reason) {
          if (current()) handlers.onError(reason);
        } finally {
          if (current()) handlers.onSettled();
        }
        return true;
      }).finally(() => { if (pending === task) pending = null; });
      pending = task;
      return task;
    },
  };
}
