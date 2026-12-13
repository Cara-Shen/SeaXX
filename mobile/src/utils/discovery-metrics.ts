export type PopularTopic = { label: string; posts: number; authors: number };
export const VIEW_DWELL_MS = 3500; // Server independently requires at least 3 seconds.
export function metricCount(value: unknown): number {
  if ((typeof value !== 'number' && typeof value !== 'string') || !/^\d+$/.test(String(value))) throw Error('统计结果无效，请重试。');
  const count = Number(value);
  if (!Number.isSafeInteger(count) || count < 0) throw Error('统计结果无效，请重试。');
  return count;
}
export function parsePopularTopics(value: unknown): PopularTopic[] {
  if (!Array.isArray(value) || value.length > 12) throw Error('话题统计结果无效。');
  const seen = new Set<string>();
  return value.map(row => {
    if (!row || typeof row.label !== 'string' || !row.label.trim() || row.label.length > 60) throw Error('话题统计结果无效。');
    const key = row.label.normalize('NFKC').toLowerCase();
    if (seen.has(key)) throw Error('话题统计结果无效。');
    seen.add(key);
    const posts = metricCount(row.post_count), authors = metricCount(row.author_count);
    if (!authors || authors > posts) throw Error('话题统计结果无效。');
    return { label: row.label, posts, authors };
  });
}

// Focus/foreground cancellation invalidates both in-flight tickets and timers.
// No automatic retry of a possibly committed count; public readback is safe.
export function startQualifiedView(options: { begin: () => Promise<string | null>; confirm: (ticket: string) => Promise<void>; onError?: () => void; schedule?: typeof setTimeout; cancel?: typeof clearTimeout }) {
  let active = true;
  let attempted = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = options.schedule ?? setTimeout, cancel = options.cancel ?? clearTimeout;
  void options.begin().then(ticket => {
    if (!active || !ticket) return;
    timer = schedule(() => {
      if (!active || attempted) return;
      attempted = true;
      void options.confirm(ticket).catch(() => { if (active) options.onError?.(); });
    }, VIEW_DWELL_MS);
  }).catch(() => { if (active) options.onError?.(); });
  return () => { active = false; if (timer !== undefined) cancel(timer); };
}
