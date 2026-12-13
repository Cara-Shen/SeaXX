// A deadline ends local waiting, not a server transaction. Writes must reconcile.
export async function requestOnce<T>(operation: (signal: AbortSignal) => PromiseLike<T>, timeoutMs = 20_000): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve().then(() => operation(controller.signal)),
      new Promise<never>((_, reject) => { timer = setTimeout(() => { reject(Error('请求超时，结果尚未确认。')); controller.abort(); }, timeoutMs); }),
    ]);
  } finally { clearTimeout(timer); }
}
