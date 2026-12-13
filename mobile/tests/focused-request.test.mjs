import assert from 'node:assert/strict';
import test from 'node:test';
import { createFocusedRefresh, startFocusedRequest } from '../src/utils/focused-request.ts';

const flush = () => new Promise((resolve) => setImmediate(resolve));
function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((success, failure) => { resolve = success; reject = failure; });
  return { promise, resolve, reject };
}
function handlers(events) {
  return {
    onStart: () => events.push('start'),
    onData: (data) => events.push(['data', data]),
    onError: (error) => events.push(['error', error]),
    onSettled: () => events.push('settled'),
  };
}

test('focused request delivers success, including an explicit missing result', async () => {
  const events = [];
  startFocusedRequest(async () => null, handlers(events));
  await flush();
  assert.deepEqual(events, ['start', ['data', null], 'settled']);
});

test('blur before starting avoids both the query and all state updates', async () => {
  const events = [];
  let calls = 0;
  const cancel = startFocusedRequest(async () => { calls++; return 'old'; }, handlers(events));
  cancel();
  cancel();
  await flush();
  assert.equal(calls, 0);
  assert.deepEqual(events, []);
});

test('an old focus cannot replace newer data or settle its loading state', async () => {
  const events = [];
  const old = deferred();
  const cancel = startFocusedRequest(() => old.promise, handlers(events));
  await flush();
  cancel();
  startFocusedRequest(async () => 'fresh', handlers(events));
  await flush();
  old.resolve('stale');
  await flush();
  assert.deepEqual(events, ['start', 'start', ['data', 'fresh'], 'settled']);
});

test('account/screen cleanup suppresses a late rejection as well as completion', async () => {
  const events = [];
  const request = deferred();
  const cancel = startFocusedRequest(() => request.promise, handlers(events));
  await flush();
  cancel();
  request.reject(new Error('old account failed'));
  await flush();
  assert.deepEqual(events, ['start']);
});

test('a failed focus settles and a later retry can succeed', async () => {
  const events = [];
  const error = new Error('offline');
  startFocusedRequest(() => { throw error; }, handlers(events));
  await flush();
  startFocusedRequest(async () => ['new post'], handlers(events));
  await flush();
  assert.deepEqual(events, ['start', ['error', error], 'settled', 'start', ['data', ['new post']], 'settled']);
});

test('a request cancelled during its start callback never delivers data', async () => {
  const events = [];
  let cancel;
  cancel = startFocusedRequest(async () => 'late', {
    ...handlers(events),
    onStart: () => { events.push('start'); cancel(); },
  });
  await flush();
  assert.deepEqual(events, ['start']);
});

test('manual refresh retains the last snapshot until confirmed replacement, including empty results', async () => {
  let data = null;
  let refreshing = false;
  let next = Promise.resolve(['first']);
  const request = createFocusedRefresh(() => next, {
    onStart: (refresh) => { refreshing = refresh; if (!refresh) data = null; },
    onData: (value) => { data = value; }, onError: assert.fail,
    onSettled: () => { refreshing = false; },
  });
  await flush();
  const pending = deferred(); next = pending.promise;
  request.refresh(); await flush();
  assert.equal(refreshing, true);
  assert.deepEqual(data, ['first']);
  pending.resolve([]); await flush();
  assert.deepEqual(data, []);
  assert.equal(refreshing, false);
  request.stop();
});

test('initial loads and rapid repeated refreshes stay single-flight', async () => {
  let calls = 0;
  let next = deferred();
  const events = [];
  const request = createFocusedRefresh(() => { calls++; return next.promise; }, {
    ...handlers(events), onStart: (refresh) => events.push(['start', refresh]),
  });
  request.refresh(); request.refresh(); await flush();
  assert.equal(calls, 1);
  next.resolve('first'); await flush();
  next = deferred();
  request.refresh(); request.refresh(); await flush();
  assert.equal(calls, 2);
  next.resolve('fresh'); await flush();
  assert.deepEqual(events, [['start', false], ['data', 'first'], 'settled', ['start', true], ['data', 'fresh'], 'settled']);
  request.stop();
});

test('refresh failure settles without discarding data and deliberate retry succeeds', async () => {
  const events = [];
  let next = Promise.resolve('saved');
  const request = createFocusedRefresh(() => next, {
    ...handlers(events), onStart: (refresh) => events.push(['start', refresh]),
    onError: (error, refresh) => events.push(['error', error.message, refresh]),
  });
  await flush();
  next = Promise.reject(new Error('temporarily unavailable'));
  request.refresh(); await flush();
  next = Promise.resolve('new'); request.refresh(); await flush();
  assert.deepEqual(events, [['start', false], ['data', 'saved'], 'settled', ['start', true], ['error', 'temporarily unavailable', true], 'settled', ['start', true], ['data', 'new'], 'settled']);
  request.stop();
});

test('leaving a refresh scope suppresses late data/errors and prevents future loads', async () => {
  for (const fail of [false, true]) {
    const events = [];
    let calls = 0;
    const late = deferred();
    const request = createFocusedRefresh(() => { calls++; return calls === 1 ? Promise.resolve('first') : late.promise; }, {
      ...handlers(events), onStart: (refresh) => events.push(['start', refresh]),
    });
    await flush(); request.refresh(); await flush(); request.stop();
    if (fail) late.reject(new Error('old city/account')); else late.resolve('old city/account');
    request.refresh(); await flush();
    assert.equal(calls, 2);
    assert.deepEqual(events, [['start', false], ['data', 'first'], 'settled', ['start', true]]);
  }
});

test('a stalled read settles at its deadline and never delivers a late result', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const events = [], late = deferred();
  startFocusedRequest(() => late.promise, handlers(events), { timeoutMs: 100 });
  await flush(); t.mock.timers.tick(100);
  assert.equal(events[1][0], 'error'); assert.match(events[1][1].message, /加载时间较长/);
  assert.equal(events[2], 'settled');
  late.resolve('stale'); await flush();
  assert.equal(events.length, 3);
});
test('cancelling a stalled read also cancels its deadline feedback', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const events = [], late = deferred();
  const cancel = startFocusedRequest(() => late.promise, handlers(events), { timeoutMs: 100 });
  await flush(); cancel(); t.mock.timers.tick(1000); late.reject(new Error('late')); await flush();
  assert.deepEqual(events, ['start']);
});
test('read deadlines cannot accept invalid values or accidentally create a write retry', () => {
  for (const timeoutMs of [0, -1, Infinity, NaN]) assert.throws(() => startFocusedRequest(assert.fail, handlers([]), { timeoutMs }), RangeError);
});
