import assert from 'node:assert/strict';
import test from 'node:test';
import { appendConfirmedComment, createInteractionGate, persistSavedState, prepareComment } from '../src/utils/post-interactions.ts';

const flush = () => new Promise((resolve) => setImmediate(resolve));
function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function handlers(events) {
  return {
    onStart: () => events.push('start'),
    onSuccess: (result) => events.push(['success', result]),
    onError: (error) => events.push(['error', error]),
    onSettled: () => events.push('settled'),
  };
}

test('comments trim outer space but preserve internal lines', () => {
  assert.equal(prepareComment('  好方法\n第二行  '), '好方法\n第二行');
  assert.throws(() => prepareComment(' \n '), /先写/);
});
test('comment limit counts Unicode code points like the database', () => {
  assert.equal(prepareComment('😀'.repeat(3000)), '😀'.repeat(3000));
  assert.throws(() => prepareComment('😀'.repeat(3001)), /3000/);
});
test('confirmed comments append once without modifying the old list', () => {
  const original = [{ id: 'one', body: 'old' }];
  const comment = { id: 'two', body: 'new' };
  const updated = appendConfirmedComment(original, comment);
  assert.deepEqual(original, [{ id: 'one', body: 'old' }]);
  assert.equal(updated.length, 2);
  assert.equal(appendConfirmedComment(updated, comment), updated);
});
test('saving requires an actual returned row; removing an absent save is idempotent', async () => {
  assert.equal(await persistSavedState(true, async () => ({ data: [{ id: 'save' }], error: null }), async () => false), true);
  assert.equal(await persistSavedState(false, async () => ({ data: [], error: null }), async () => false), false);
  await assert.rejects(persistSavedState(true, async () => ({ data: [], error: null }), async () => false), /没有收到/);
});
test('duplicate saves only succeed when the exact owner/post is confirmed readable', async () => {
  const write = async () => ({ data: null, error: { code: '23505', message: 'duplicate' } });
  assert.equal(await persistSavedState(true, write, async () => true), true);
  await assert.rejects(persistSavedState(true, write, async () => false), /未能确认/);
});
test('save failure never invents success or reads after an unrelated error', async () => {
  let reads = 0;
  await assert.rejects(persistSavedState(true, async () => ({ data: null, error: { code: '42501', message: 'denied' } }), async () => { reads++; return true; }), /未能确认/);
  assert.equal(reads, 0);
});
test('single-flight blocks repeated sends and save/comment overlap synchronously', async () => {
  const gate = createInteractionGate();
  const events = [];
  const request = deferred();
  let calls = 0;
  const first = gate.run(() => { calls++; return request.promise; }, handlers(events));
  assert.equal(gate.busy, true);
  const second = gate.run(async () => { calls++; return 'duplicate'; }, handlers(events));
  assert.equal(await second, false);
  await flush();
  assert.equal(calls, 1);
  request.resolve('confirmed');
  assert.equal(await first, true);
  assert.equal(gate.busy, false);
  assert.deepEqual(events, ['start', ['success', 'confirmed'], 'settled']);
});
test('a failed action unlocks deliberate retry without clearing a draft', async () => {
  const gate = createInteractionGate();
  const events = [];
  let draft = 'keep me';
  const callbacks = {
    ...handlers(events),
    onSuccess: (result) => { events.push(['success', result]); draft = ''; },
  };
  const failure = new Error('offline');
  await gate.run(async () => { throw failure; }, callbacks);
  assert.equal(draft, 'keep me');
  assert.equal(gate.busy, false);
  await gate.run(async () => 'retried', callbacks);
  assert.equal(draft, '');
  assert.deepEqual(events, ['start', ['error', failure], 'settled', 'start', ['success', 'retried'], 'settled']);
});
test('refocus reads wait until a pending write and callbacks finish', async () => {
  const gate = createInteractionGate();
  const events = [];
  const request = deferred();
  void gate.run(() => request.promise, handlers(events));
  const refresh = gate.waitForIdle().then(() => events.push('read fresh'));
  await flush();
  assert.deepEqual(events, ['start']);
  request.resolve('saved');
  await refresh;
  assert.deepEqual(events, ['start', ['success', 'saved'], 'settled', 'read fresh']);
});
test('changing account/post or unmounting suppresses a late action result', async () => {
  const gate = createInteractionGate();
  const events = [];
  const request = deferred();
  const task = gate.run(() => request.promise, handlers(events));
  await flush();
  gate.deactivate();
  request.resolve('old account');
  await task;
  assert.deepEqual(events, ['start']);
  assert.equal(await gate.run(async () => 'blocked', handlers(events)), false);
});
test('cleanup before the scheduled action avoids starting a write', async () => {
  const gate = createInteractionGate();
  let calls = 0;
  const events = [];
  const task = gate.run(async () => { calls++; }, handlers(events));
  gate.deactivate();
  assert.equal(await task, false);
  assert.equal(calls, 0);
  assert.deepEqual(events, []);
});
test('reactivating a scope cannot resurrect the previous generation response', async () => {
  const gate = createInteractionGate();
  const events = [];
  const request = deferred();
  const task = gate.run(() => request.promise, handlers(events));
  await flush();
  gate.deactivate();
  gate.activate();
  request.reject(new Error('old request'));
  await task;
  assert.deepEqual(events, ['start']);
  await gate.run(async () => 'current', handlers(events));
  assert.deepEqual(events, ['start', 'start', ['success', 'current'], 'settled']);
});
