import type { CommunityEvent } from '@/data/fixtures';

export const eventFormatLabels = { online: '线上', in_person: '线下', hybrid: '线上＋线下' };

export function eventTime(event: CommunityEvent) {
  const date = new Date(event.startsAt);
  if (Number.isNaN(date.getTime())) return '时间待确认';
  try {
    return `${date.toLocaleString('zh-CN', { timeZone: event.timezone, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })} · ${event.timezone}`;
  } catch {
    return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
  }
}
