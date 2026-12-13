import assert from 'node:assert/strict';
import test from 'node:test';
import { calendarDays, eventCalendarValue } from '../src/utils/event-calendar.ts';
import { parseEventStart } from '../src/utils/event-discovery.ts';
test('calendar aligns Monday-first rows and preserves leap days and adjacent months', () => {
  const leap = calendarDays(2028, 1);
  assert.equal(leap.length, 42); assert.equal(leap[0].value, '2028-01-31');
  assert.equal(leap.filter(day => day.current).length, 29);
  assert.ok(leap.some(day => day.value === '2028-02-29'));
  assert.equal(calendarDays(2026, 10).filter(day => day.current).length, 30);
  assert.equal(new Set(leap.map(day => day.value)).size, 42);
});
test('calendar time is explicit local wall-clock input, validated by existing timezone logic', () => {
  assert.equal(eventCalendarValue('2028-02-29', '9', '5'), '2028-02-29 09:05');
  assert.ok(parseEventStart(eventCalendarValue('2028-02-29', '9', '5')).data);
  assert.ok(parseEventStart(eventCalendarValue('2027-02-29', '9', '5')).error);
  for (const [hour, minute] of [['24', '00'], ['-1', '00'], ['3', '60'], ['x', '2'], ['', '0']]) assert.throws(() => eventCalendarValue('2028-02-29', hour, minute));
});
