// Auth events are newer than the initial persisted-session read. In particular,
// a delayed bootstrap must never revive a signed-out or previous account.
export function createSessionBootstrap<T>(publish: (session: T) => void, ready: () => void) {
  let active = true;
  let revision = 0;
  return {
    get active() { return active; },
    observe(session: T) {
      if (!active) return;
      revision++;
      publish(session);
      ready();
    },
    async load(read: () => Promise<T>) {
      const started = revision;
      try {
        const session = await read();
        if (active && revision === started) publish(session);
      } catch {
        // Leave the existing fallback/session intact on a failed bootstrap.
      } finally {
        if (active && revision === started) ready();
      }
    },
    dispose() { active = false; revision++; },
  };
}
