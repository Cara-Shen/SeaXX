import assert from 'node:assert/strict';
import test from 'node:test';
import { createSessionBootstrap } from '../src/auth/session-bootstrap.ts';

function deferred() { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; }
function setup() { const seen = []; let ready = 0; const bootstrap = createSessionBootstrap(value => seen.push(value), () => ready++); return { bootstrap, seen, get ready() { return ready; } }; }

test('bootstrap publishes persisted session and finishes loading once', async () => {
  const state = setup(); await state.bootstrap.load(async () => 'owner-a');
  assert.deepEqual(state.seen, ['owner-a']); assert.equal(state.ready, 1);
});
test('late persisted session cannot revive an account after sign-out', async () => {
  const state = setup(), request = deferred(); const task = state.bootstrap.load(() => request.promise);
  state.bootstrap.observe(null); request.resolve('owner-a'); await task;
  assert.deepEqual(state.seen, [null]); assert.equal(state.ready, 1);
});
test('new account wins over an older in-flight session read', async () => {
  const state = setup(), request = deferred(); const task = state.bootstrap.load(() => request.promise);
  state.bootstrap.observe('owner-b'); request.resolve('owner-a'); await task;
  assert.deepEqual(state.seen, ['owner-b']); assert.equal(state.ready, 1);
});
test('disposed bootstrap ignores read results and subsequent auth events', async () => {
  const state = setup(), request = deferred(); const task = state.bootstrap.load(() => request.promise);
  state.bootstrap.dispose(); state.bootstrap.observe('owner-b'); request.resolve('owner-a'); await task;
  assert.equal(state.bootstrap.active, false); assert.deepEqual(state.seen, []); assert.equal(state.ready, 0);
});
test('bootstrap failure finishes loading without replacing an observed session', async () => {
  const state = setup(); await state.bootstrap.load(async () => { throw Error('offline'); });
  assert.deepEqual(state.seen, []); assert.equal(state.ready, 1);
  const request = deferred(), task = state.bootstrap.load(() => request.promise);
  state.bootstrap.observe('owner-b'); request.reject(Error('offline')); await task;
  assert.deepEqual(state.seen, ['owner-b']); assert.equal(state.ready, 2);
});
