export type ProfileSocialCounts = { following: number; followers: number; receivedLikes: number };

export function parseProfileSocialCounts(value: unknown): ProfileSocialCounts | null {
  if (value === null) return null; // Non-visible/non-active/nonexistent profile.
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('社交统计未能确认');
  const row = value as Record<string, unknown>;
  for (const field of ['following', 'followers', 'received_likes']) {
    if (!Number.isSafeInteger(row[field]) || (row[field] as number) < 0) throw new Error('社交统计未能确认');
  }
  return { following: row.following as number, followers: row.followers as number, receivedLikes: row.received_likes as number };
}

export function socialCountLabel(value: number) {
  if (value < 10000) return String(value);
  const unit = value >= 100000000 ? 100000000 : 10000;
  return `${Math.floor(value / unit * 10) / 10}${unit === 10000 ? '万' : '亿'}`;
}
