import type { CommunityEvent } from '@/data/fixtures';

export const eventFormatLabels = { online: '线上', in_person: '线下', hybrid: '线上＋线下' };

export function eventTime(event: CommunityEvent, now = new Date()) {
  const date = new Date(event.startsAt);
  if (Number.isNaN(date.getTime())) return '时间待确认';
  try {
    const year = new Intl.DateTimeFormat('en-US', { timeZone: event.timezone, year: 'numeric' });
    const sameYear = year.format(date) === year.format(now);
    return `${date.toLocaleString('zh-CN', { timeZone: event.timezone, year: sameYear ? undefined : 'numeric', weekday: 'short', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })} · ${event.timezone.split('/').pop()?.replaceAll('_', ' ')}`;
  } catch {
    return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
  }
}

export function eventDateBadge(event: Pick<CommunityEvent, 'startsAt' | 'timezone'>) {
  const date = new Date(event.startsAt);
  if (!Number.isFinite(date.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-US', { month: 'numeric', day: '2-digit', timeZone: event.timezone }).formatToParts(date);
    return { month: parts.find(p => p.type === 'month')?.value, day: parts.find(p => p.type === 'day')?.value };
  } catch { return null; }
}
