const pad = (value: number) => String(value).padStart(2, '0');
export function calendarDays(year: number, month: number) {
  const first = new Date(0); first.setUTCFullYear(year, month, 1); first.setUTCHours(0, 0, 0, 0);
  const start = first.getTime() - ((first.getUTCDay() + 6) % 7) * 86400000;
  return Array.from({ length: 42 }, (_, i) => {
    const day = new Date(start + i * 86400000);
    return { value: `${String(day.getUTCFullYear()).padStart(4, '0')}-${pad(day.getUTCMonth() + 1)}-${pad(day.getUTCDate())}`, day: day.getUTCDate(), current: day.getUTCMonth() === month };
  });
}
export function eventCalendarValue(date: string, hour: string, minute: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{1,2}$/.test(hour) || !/^\d{1,2}$/.test(minute) || Number(hour) > 23 || Number(minute) > 59) throw Error('请填写 0–23 时、0–59 分。');
  return `${date} ${pad(Number(hour))}:${pad(Number(minute))}`;
}
