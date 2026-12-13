export function parsePostSaveCounts(value: unknown, requested: string[]): Map<string, number> {
  if (!Array.isArray(value)) throw Error('收藏数量未能确认');
  const result = new Map<string, number>();
  for (const row of value) {
    if (!row || typeof row.post_id !== 'string' || !requested.includes(row.post_id) || result.has(row.post_id)
      || !Number.isSafeInteger(row.save_count) || row.save_count < 0) throw Error('收藏数量未能确认');
    result.set(row.post_id, row.save_count);
  }
  // An invisible/missing post is absent, never a fabricated zero.
  return result;
}
export function parseReceivedSaveCount(value: unknown): number | null {
  if (value === null) return null;
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('被收藏统计未能确认');
  const count = (value as Record<string, unknown>).received_saves;
  if (!Number.isSafeInteger(count) || (count as number) < 0) throw Error('被收藏统计未能确认');
  return count as number;
}
