import type { CommunityEvent } from '@/data/fixtures';

type EventPost = { id: string; status: string; published_at: string | null };

// Never route discovery into an organizer's draft, even when RLS permits them to read it.
export function publishedEventPostId(posts: EventPost[] = []) {
  return posts.filter((post) => post.status === 'published')
    .sort((a, b) => (b.published_at ?? '').localeCompare(a.published_at ?? '') || a.id.localeCompare(b.id))[0]?.id;
}

function httpLink(value?: string) {
  const trimmed = value?.trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed) || /[\u0000-\u001f\u007f]/.test(trimmed)) return null;
  try {
    const url = new URL(trimmed);
    if (!['https:', 'http:'].includes(url.protocol) || !url.hostname || url.username || url.password) return null;
    return { href: url.href as `${'https' | 'http'}://${string}`, host: url.host };
  } catch {
    return null;
  }
}

// Match the recommendation feed when the organizer did not specify an end time.
export function registrationDeadline(event: Pick<CommunityEvent, 'startsAt' | 'endsAt'>) {
  return Date.parse(event.endsAt ?? event.startsAt);
}

export function eventLinks(event: Pick<CommunityEvent, 'startsAt' | 'endsAt' | 'format' | 'onlineUrl' | 'registrationUrl' | 'cancelled'>, now = Date.now()) {
  if (event.cancelled) return [];
  const online = event.format !== 'in_person' ? httpLink(event.onlineUrl) : null;
  const registration = registrationDeadline(event) > now ? httpLink(event.registrationUrl) : null;
  if (online && registration?.href === online.href) {
    return [{ ...online, label: '参与 / 报名链接', action: '前往报名' }];
  }
  return [
    ...(online ? [{ ...online, label: '线上参与链接', action: registration ? null : '线上参与' }] : []),
    ...(registration ? [{ ...registration, label: '报名链接', action: '前往报名' }] : []),
  ];
}

export function deviceEventTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

function offsetLabel(offset: number) {
  const minutes = Math.abs(offset);
  return `${offset <= 0 ? '+' : '-'}${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

type EventStart = { startsAt: string; timezone: string; offsetLabel: string };

// Parse a wall-clock time explicitly. Date's normalisation would silently change
// invalid calendar dates and times skipped during the spring DST transition.
export function parseEventStart(value: string): { data: EventStart; error: null } | { data: null; error: string } {
  const fail = (error: string) => ({ data: null, error });
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?:([+-])(\d{2}):(\d{2}))?$/.exec(value.trim());
  if (!match) return fail('请按 2026-11-12 18:30 填写时间。');
  const [year, month, day, hour, minute] = match.slice(1, 6).map(Number);
  const calendar = new Date(0);
  calendar.setUTCFullYear(year, month - 1, day);
  calendar.setUTCHours(hour, minute, 0, 0);
  if (year < 1 || calendar.getUTCFullYear() !== year || calendar.getUTCMonth() !== month - 1 || calendar.getUTCDate() !== day || calendar.getUTCHours() !== hour || calendar.getUTCMinutes() !== minute) {
    return fail('日期或时间不存在，请检查月份、日期和小时。');
  }
  const timezone = deviceEventTimezone();
  if (!timezone) return fail('无法识别设备时区，请检查设备的日期与时间设置。');
  const wallClock = calendar.getTime();
  const offsets = new Set([-2, -1, 0, 1, 2].map((days) => new Date(wallClock + days * 86400000).getTimezoneOffset()));
  const candidates = [...offsets].map((offset) => new Date(wallClock + offset * 60000)).filter((date) =>
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day && date.getHours() === hour && date.getMinutes() === minute,
  );
  if (!candidates.length) return fail('夏令时切换跳过了这个时间，请选择其他时间。');
  let date = candidates[0];
  if (match[6]) {
    const offsetHours = Number(match[7]);
    const offsetMinutes = Number(match[8]);
    const offset = (offsetHours * 60 + offsetMinutes) * (match[6] === '+' ? -1 : 1);
    const selected = candidates.find((candidate) => candidate.getTimezoneOffset() === offset);
    if (offsetHours > 23 || offsetMinutes > 59 || !selected) return fail('UTC 偏移与当前设备时区不一致。');
    date = selected;
  } else if (candidates.length > 1) {
    return fail(`夏令时切换时这个时间出现两次，请在末尾加 ${candidates.map((candidate) => offsetLabel(candidate.getTimezoneOffset())).join(' 或 ')}。`);
  }
  return { data: { startsAt: date.toISOString(), timezone, offsetLabel: `UTC${offsetLabel(date.getTimezoneOffset())}` }, error: null };
}

export type EventDetailsInput = {
  startsAt: string; // Local wall-clock input, not an implicitly parsed ISO timestamp.
  format: CommunityEvent['format'];
  locationName?: string;
  region?: string;
  onlineUrl?: string;
  registrationUrl?: string;
};

export function localEventTime(iso: string) {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16).replace('T', ' ');
}

export function prepareEventDetails(input: EventDetailsInput, now = Date.now(), original?: { wall: string; startsAt: string; timezone: string }) {
  const errors: Partial<Record<'startsAt' | 'format' | 'locationName' | 'onlineUrl' | 'registrationUrl', string>> = {};
  const unchanged = original && original.wall === input.startsAt;
  const start = unchanged ? { data: original, error: null } : parseEventStart(input.startsAt);
  if (!unchanged && start.data && Date.parse(start.data.startsAt) < now) errors.startsAt = '开始时间不能早于现在，请重新选择。';
  if (start.error) errors.startsAt = start.error;
  if (!['online', 'in_person', 'hybrid'].includes(input.format)) errors.format = '请选择活动形式。';
  const locationName = input.locationName?.trim() || '';
  if (input.format !== 'online' && !locationName) errors.locationName = '线下或混合活动请填写地点。';
  const onlineUrl = input.format === 'in_person' ? '' : input.onlineUrl?.trim() || '';
  const registrationUrl = input.registrationUrl?.trim() || '';
  const online = httpLink(onlineUrl);
  const registration = httpLink(registrationUrl);
  if (onlineUrl && !online) errors.onlineUrl = '请输入完整的 http:// 或 https:// 参与链接，不含账号密码。';
  if (registrationUrl && !registration) errors.registrationUrl = '请输入完整的 http:// 或 https:// 报名链接，不含账号密码。';
  if (!start.data || Object.keys(errors).length) return { data: null, errors };
  return {
    data: { startsAt: start.data.startsAt, timezone: start.data.timezone, format: input.format, locationName, region: input.region?.trim() || '', onlineUrl: online?.href || null, registrationUrl: registration?.href || null },
    errors,
  };
}
