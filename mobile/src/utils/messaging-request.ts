// Bound a single attempt, including a transport/auth wait that never settles.
// Timing out is not proof that the server rolled back a write.
export const messagingRequestTimeoutMs = 20_000;

type RpcResult<T> = { data: T | null; error: { code?: string; message: string } | null };
type AbortableRpc<T> = PromiseLike<RpcResult<T>> & {
  abortSignal(signal: AbortSignal): AbortableRpc<T>;
  retry(enabled: boolean): AbortableRpc<T>;
};

export class MessagingTimeoutError extends Error {
  constructor() {
    super('聊天请求超时，结果尚未确认。请重新加载或手动重试。');
    this.name = 'MessagingTimeoutError';
  }
}

export async function runMessagingRequest<T>(
  request: AbortableRpc<T>,
  timeoutMs = messagingRequestTimeoutMs,
): Promise<RpcResult<T>> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new RangeError('Invalid request timeout');
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout>;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      // Settle the deadline first even if the SDK resolves an abort as an error.
      reject(new MessagingTimeoutError());
      controller.abort();
    }, timeoutMs);
  });
  try {
    // Explicitly keep each attempt single-shot. The caller owns retry intent.
    return await Promise.race([
      Promise.resolve(request.retry(false).abortSignal(controller.signal)),
      deadline,
    ]);
  } finally {
    clearTimeout(timer!);
  }
}
