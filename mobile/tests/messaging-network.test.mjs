import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { createClient } from '@supabase/supabase-js';

import { createDeliveryIntent, createRefreshQueue, mergeDirectMessages } from '../src/utils/direct-messaging.ts';
import { MessagingTimeoutError, runMessagingRequest } from '../src/utils/messaging-request.ts';
import { createInteractionGate } from '../src/utils/post-interactions.ts';

const token = 'e2000000-0000-4000-8000-000000000011';
const peer = 'e2000000-0000-4000-8000-000000000012';
const canonical = { id: token, seq: '1', thread_id: 'local-thread', sender_id: 'local-owner', client_token: token, body: 'local QA only', created_at: '2026-10-08T00:00:00Z' };
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
function requestFrom(promise) {
  return {
    retryValue: null, signal: null,
    retry(value) { this.retryValue = value; return this; },
    abortSignal(value) { this.signal = value; return this; },
    then(yes, no) { return promise.then(yes, no); },
  };
}
async function loopback(t, handler) {
  // No production credentials, browser state, real users or hosted writes.
  const server = createServer((req, res) => {
    void (async () => {
      let raw = '';
      for await (const part of req) raw += part;
      await handler(req, res, raw ? JSON.parse(raw) : {});
    })().catch(() => { if (!res.destroyed) res.writeHead(500).end(); });
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  t.after(() => {
    server.closeAllConnections();
    return new Promise(resolve => server.close(resolve));
  });
  return createClient(`http://127.0.0.1:${server.address().port}`, 'local-qa-not-a-real-key', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
const json = (res, value) => res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(value));
const sendRequest = (client, intent) => client.rpc('dm_send', { p_peer_id: peer, p_client_token: intent.token, p_body: intent.body });

test('a successful attempt disables automatic retry and clears its deadline', async () => {
  const request = requestFrom(Promise.resolve({ data: canonical, error: null }));
  assert.equal((await runMessagingRequest(request, 30)).data, canonical);
  await pause(45);
  assert.equal(request.retryValue, false);
  assert.equal(request.signal.aborted, false);
});
test('server errors and rejected transports settle without silently retrying', async () => {
  const failure = { data: null, error: { code: '42501', message: 'denied' } };
  assert.equal(await runMessagingRequest(requestFrom(Promise.resolve(failure)), 30), failure);
  const rejected = Error('connection lost');
  await assert.rejects(runMessagingRequest(requestFrom(Promise.reject(rejected)), 30), error => error === rejected);
});
test('a transport ignoring abort still times out and releases the send gate with intent intact', async () => {
  const request = requestFrom(new Promise(() => {}));
  const delivery = createDeliveryIntent(() => token);
  const intent = delivery.capture(canonical.body);
  const gate = createInteractionGate();
  let attempts = 0, feedback = null, draft = canonical.body;
  const send = () => gate.run(() => { attempts++; return runMessagingRequest(request, 25); }, {
    onStart() {}, onSuccess() { draft = ''; }, onError(error) { feedback = error; }, onSettled() {},
  });
  const first = send();
  assert.equal(await send(), false);
  await first;
  assert.equal(attempts, 1);
  assert.ok(feedback instanceof MessagingTimeoutError);
  assert.equal(gate.busy, false);
  assert.equal(request.signal.aborted, true);
  assert.equal(draft, canonical.body);
  assert.equal(delivery.capture(draft), intent);
});
test('late transport success after timeout cannot add a bubble or clear the pending intent', async () => {
  const late = deferred();
  const delivery = createDeliveryIntent(() => token);
  delivery.capture(canonical.body);
  const gate = createInteractionGate();
  const bubbles = [];
  await gate.run(() => runMessagingRequest(requestFrom(late.promise), 20), {
    onStart() {}, onSuccess(result) { bubbles.push(result.data); delivery.confirm(result.data, 'local-owner'); }, onError() {}, onSettled() {},
  });
  late.resolve({ data: canonical, error: null });
  await pause(0);
  assert.deepEqual(bubbles, []);
  assert.equal(delivery.pending.token, token);
});
test('invalid deadlines never initiate transport', async () => {
  const request = requestFrom(Promise.resolve({ data: null, error: null }));
  for (const value of [0, -1, NaN, Infinity]) await assert.rejects(runMessagingRequest(request, value), RangeError);
  assert.equal(request.signal, null);
});
test('real SDK over loopback: stalled uncommitted send times out; deliberate retry keeps token/body', async t => {
  const ledger = new Map();
  const seen = [];
  const client = await loopback(t, (req, res, body) => {
    assert.equal(req.url, '/rest/v1/rpc/dm_send');
    seen.push(body);
    if (seen.length === 1) return; // Accept connection/body, but never commit or respond.
    ledger.set(body.p_client_token, canonical);
    json(res, ledger.get(body.p_client_token));
  });
  const delivery = createDeliveryIntent(() => token);
  const intent = delivery.capture(canonical.body);
  await assert.rejects(runMessagingRequest(sendRequest(client, intent), 250), MessagingTimeoutError);
  assert.equal(seen.length, 1);
  assert.equal(ledger.size, 0);
  assert.equal(delivery.pending, intent);
  const reply = await runMessagingRequest(sendRequest(client, delivery.capture(canonical.body)), 1000);
  assert.equal(reply.error, null);
  assert.deepEqual(seen[0], seen[1]);
  assert.equal(ledger.size, 1);
  assert.equal(delivery.confirm(reply.data, 'local-owner'), true);
});
test('real SDK over loopback: committed send loses HTTP response, explicit retry confirms one simulated row', async t => {
  const ledger = new Map();
  const seen = [];
  const client = await loopback(t, (_req, res, body) => {
    seen.push(body);
    if (!ledger.has(body.p_client_token)) ledger.set(body.p_client_token, canonical);
    if (seen.length === 1) { res.destroy(); return; }
    json(res, ledger.get(body.p_client_token));
  });
  const delivery = createDeliveryIntent(() => token);
  const intent = delivery.capture(canonical.body);
  const failed = await runMessagingRequest(sendRequest(client, intent), 1000);
  assert.ok(failed.error);
  assert.equal(failed.data, null);
  assert.equal(seen.length, 1);
  assert.equal(delivery.pending, intent);
  const reply = await runMessagingRequest(sendRequest(client, delivery.capture(canonical.body)), 1000);
  assert.deepEqual(seen[0], seen[1]);
  assert.equal(ledger.size, 1); // Simulated ledger, not proof of hosted SQL deduplication.
  assert.equal(delivery.confirm(reply.data, 'local-owner'), true);
});
test('real SDK over loopback: authoritative read confirms a lost send without another send attempt', async t => {
  let committed = false, sends = 0;
  const client = await loopback(t, (req, res) => {
    if (req.url === '/rest/v1/rpc/dm_send') { committed = true; sends++; res.destroy(); return; }
    assert.equal(req.url, '/rest/v1/rpc/dm_updates');
    json(res, { messages: committed ? [canonical] : [], has_newer: false });
  });
  const delivery = createDeliveryIntent(() => token);
  await runMessagingRequest(sendRequest(client, delivery.capture(canonical.body)), 1000);
  assert.ok(delivery.pending);
  const read = await runMessagingRequest(client.rpc('dm_updates'), 1000);
  assert.equal(delivery.confirm(read.data.messages[0], 'local-owner'), true);
  assert.equal(sends, 1);
  assert.equal(mergeDirectMessages([canonical], read.data.messages).length, 1);
});
test('real SDK over loopback: read timeout does not strand refresh queue; next refresh recovers', async t => {
  let reads = 0;
  const client = await loopback(t, (_req, res) => { if (++reads > 1) json(res, { messages: [canonical], has_newer: false }); });
  const values = [], errors = [];
  const queue = createRefreshQueue(async () => {
    const result = await runMessagingRequest(client.rpc('dm_updates'), 250);
    if (result.error) throw Error(result.error.message);
    return result.data;
  }, { data: value => values.push(value), error: error => errors.push(error) });
  await queue.refresh();
  assert.ok(errors[0] instanceof MessagingTimeoutError);
  assert.deepEqual(values, []);
  await queue.refresh();
  assert.equal(reads, 2);
  assert.deepEqual(values[0].messages, [canonical]);
  queue.stop();
});
