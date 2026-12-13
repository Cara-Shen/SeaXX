import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';

const moduleUrl = new URL('../src/utils/event-discovery.ts', import.meta.url).href;

function inTimezone(timezone, method, value) {
  const source = `import { ${method} } from ${JSON.stringify(moduleUrl)}; process.stdout.write(JSON.stringify(${method}(${JSON.stringify(value)})));`;
  return JSON.parse(execFileSync(process.execPath, ['--experimental-strip-types', '--input-type=module', '-e', source], {
    env: { ...process.env, TZ: timezone }, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'],
  }));
}

test('wall-clock input preserves the device timezone and seasonal UTC offset', () => {
  const winter = inTimezone('America/Los_Angeles', 'parseEventStart', '2026-11-12 18:30');
  const summer = inTimezone('America/Los_Angeles', 'parseEventStart', '2026-07-12T18:30');
  assert.equal(winter.data.startsAt, '2026-11-13T02:30:00.000Z');
  assert.equal(winter.data.timezone, 'America/Los_Angeles');
  assert.equal(winter.data.offsetLabel, 'UTC-08:00');
  assert.equal(summer.data.startsAt, '2026-07-13T01:30:00.000Z');
  assert.equal(summer.data.offsetLabel, 'UTC-07:00');
});

test('calendar validation rejects Date normalisation and malformed input', () => {
  for (const value of ['2026-02-30 18:30', '2026-02-29 12:00', '2026-13-01 12:00', '2026-00-01 12:00', '2026-11-12 24:00', '2026-11-12 12:60', '11/12/2026 18:30', '2026-11-12', '']) {
    assert.equal(inTimezone('UTC', 'parseEventStart', value).data, null, value);
  }
  assert.equal(inTimezone('UTC', 'parseEventStart', '2028-02-29 12:00').data.startsAt, '2028-02-29T12:00:00.000Z');
});

test('DST gaps and repeated times are explicit instead of silently shifted', () => {
  assert.match(inTimezone('America/Los_Angeles', 'parseEventStart', '2026-03-08 02:30').error, /跳过/);
  assert.match(inTimezone('America/Los_Angeles', 'parseEventStart', '2026-11-01 01:30').error, /两次/);
  assert.equal(inTimezone('America/Los_Angeles', 'parseEventStart', '2026-11-01 01:30-07:00').data.startsAt, '2026-11-01T08:30:00.000Z');
  assert.equal(inTimezone('America/Los_Angeles', 'parseEventStart', '2026-11-01 01:30-08:00').data.startsAt, '2026-11-01T09:30:00.000Z');
  assert.equal(inTimezone('America/Los_Angeles', 'parseEventStart', '2026-11-12 18:30+08:00').data, null);
});

test('fractional-hour offsets work across the future Android/shared client path', () => {
  const kathmandu = inTimezone('Asia/Kathmandu', 'parseEventStart', '2026-11-12 18:30');
  assert.equal(kathmandu.data.startsAt, '2026-11-12T12:45:00.000Z');
  assert.equal(kathmandu.data.offsetLabel, 'UTC+05:45');
});

test('online participation and registration are stored independently', () => {
  const result = inTimezone('UTC', 'prepareEventDetails', {
    startsAt: '2026-11-12 18:30', format: 'online', onlineUrl: ' https://meeting.example/room ', registrationUrl: 'https://signup.example/event',
  });
  assert.deepEqual(result.errors, {});
  assert.equal(result.data.onlineUrl, 'https://meeting.example/room');
  assert.equal(result.data.registrationUrl, 'https://signup.example/event');
  assert.equal(result.data.locationName, '');
});

test('optional links stay optional and hidden online values are not persisted', () => {
  const online = inTimezone('UTC', 'prepareEventDetails', { startsAt: '2026-11-12 18:30', format: 'online' });
  assert.equal(online.data.onlineUrl, null);
  assert.equal(online.data.registrationUrl, null);
  const offline = inTimezone('UTC', 'prepareEventDetails', { startsAt: '2026-11-12 18:30', format: 'in_person', locationName: '  Los Angeles  ', onlineUrl: 'javascript:alert(1)' });
  assert.equal(offline.data.onlineUrl, null);
  assert.equal(offline.data.locationName, 'Los Angeles');
});

test('hybrid locations and invalid URLs produce per-field errors before writes', () => {
  const invalid = inTimezone('UTC', 'prepareEventDetails', {
    startsAt: '2026-02-30 18:30', format: 'hybrid', locationName: ' ', onlineUrl: 'javascript:alert(1)', registrationUrl: 'https://user:secret@example.com',
  });
  assert.equal(invalid.data, null);
  assert.deepEqual(Object.keys(invalid.errors).sort(), ['locationName', 'onlineUrl', 'registrationUrl', 'startsAt']);
});
