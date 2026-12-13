import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';
import { createClient } from '@supabase/supabase-js';
import { createDeliveryIntent, createRefreshQueue } from '../src/utils/direct-messaging.ts';
import { MessagingTimeoutError, runMessagingRequest } from '../src/utils/messaging-request.ts';

// Actual repository + installed SDK + loopback HTTP. Only the client boundary
// and deadline duration are injected. No app config, sessions or hosted writes.
const require = createRequire(import.meta.url);
const eventId = 'e2000000-0000-4000-8000-000000000001';
const ownerId = 'e2000000-0000-4000-8000-000000000002';
const token = 'e2000000-0000-4000-8000-000000000003';
const reportId = 'e2000000-0000-4000-8000-000000000004';
const message = { id: token, seq: '9007199254740993', thread_id: eventId,
  sender_id: ownerId, client_token: token, body: '本机故障测试，不发送到云端', created_at: '2026-10-09T00:00:00Z' };
const snapshot = membership => ({ event_id: eventId, title: 'Local only', organizer_id: ownerId,
  enabled: true, membership, page: { messages: membership === 'active' ? [message] : [], has_older: false }, has_newer: false });
const source = readFileSync(new URL('../src/data/event-group-repository.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: {
  module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
} }).outputText;
const reply = (res, data, status = 200) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(data));

async function fixture(t, handler) {
  const calls = [], handlerErrors = [];
  const server = createServer((req, res) => {
    void (async () => {
      let raw = '';
      for await (const part of req) raw += part;
      const params = raw ? JSON.parse(raw) : {};
      calls.push({ path: req.url, params });
      assert.equal(req.method, 'POST');
      await handler(req.url, params, res, calls.length);
    })().catch(error => {
      handlerErrors.push(error);
      if (!res.destroyed) reply(res, { message: 'Local fixture failed' }, 500);
    });
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  t.after(async () => {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    assert.deepEqual(handlerErrors, []);
  });
  const client = createClient(`http://127.0.0.1:${server.address().port}`, 'local-only-not-a-real-key', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const module = { exports: {} };
  const dependency = name => {
    if (name === './supabase') return { supabase: client };
    if (name === './messaging-repository') return { newMessageToken: () => token };
    if (name === '@/utils/messaging-request') return { runMessagingRequest: request => runMessagingRequest(request, 350) };
    if (name.startsWith('@/utils/')) return require('../src/utils/' + name.slice('@/utils/'.length) + '.ts');
    throw Error('Unexpected fixture dependency: ' + name);
  };
  new Function('require', 'module', 'exports', compiled)(dependency, module, module.exports);
  return { groups: module.exports.eventGroupRepository, calls };
}

test('group repository / SDK: uncommitted timeout retains intent and deliberate retry uses exact payload', async t => {
  const ledger = new Map();
  const { groups, calls } = await fixture(t, (path, params, res, attempt) => {
    assert.equal(path, '/rest/v1/rpc/event_group_action');
    assert.equal(params.p_action, 'send');
    if (attempt === 1) return;
    ledger.set(params.p_payload.token, message);
    reply(res, message);
  });
  const delivery = createDeliveryIntent(() => token);
  const intent = delivery.capture(message.body);
  await assert.rejects(groups.send(eventId, intent), MessagingTimeoutError);
  assert.equal(calls.length, 1); assert.equal(ledger.size, 0);
  assert.equal(delivery.pending, intent);
  const confirmed = await groups.send(eventId, delivery.capture(message.body));
  assert.deepEqual(calls[0], calls[1]); assert.equal(ledger.size, 1);
  assert.equal(delivery.confirm(confirmed, ownerId), true);
});

test('group repository / SDK: commit then response loss, read confirmation makes no second send', async t => {
  const ledger = new Map();
  const { groups, calls } = await fixture(t, (path, params, res) => {
    if (path.endsWith('/event_group_action')) {
      assert.equal(params.p_action, 'send');
      ledger.set(params.p_payload.token, message); res.destroy(); return;
    }
    assert.equal(path, '/rest/v1/rpc/event_group_snapshot');
    reply(res, snapshot('active'));
  });
  const delivery = createDeliveryIntent(() => token);
  await assert.rejects(groups.send(eventId, delivery.capture(message.body)), /结果未确认/);
  assert.equal(calls.length, 1); assert.ok(delivery.pending);
  const page = await groups.snapshot(eventId);
  assert.equal(delivery.confirm(page.page.messages[0], ownerId), true);
  assert.equal(calls.filter(call => call.params.p_action === 'send').length, 1);
  assert.equal(ledger.size, 1); // Simulated server, not hosted deduplication proof.
});

test('group repository / SDK: lost report response retries same token/reason/target without implicit retry', async t => {
  const ledger = new Map();
  const { groups, calls } = await fixture(t, (path, params, res, attempt) => {
    assert.equal(path, '/rest/v1/rpc/event_group_action');
    assert.equal(params.p_action, 'report');
    if (!ledger.has(params.p_payload.token)) ledger.set(params.p_payload.token, { id: reportId });
    if (attempt === 1) { res.destroy(); return; }
    reply(res, ledger.get(params.p_payload.token));
  });
  await assert.rejects(groups.report(eventId, token, '  本机测试举报  ', message.id), /结果未确认/);
  assert.equal(calls.length, 1); assert.equal(ledger.size, 1);
  assert.deepEqual(await groups.report(eventId, token, '  本机测试举报  ', message.id), { id: reportId });
  assert.deepEqual(calls[0], calls[1]);
  assert.deepEqual(calls[1].params.p_payload, { token, reason: '本机测试举报', message_id: message.id });
  assert.equal(ledger.size, 1);
});

test('group repository / SDK: revoked send is rejected, pending intent remains and refresh returns removed', async t => {
  const { groups, calls } = await fixture(t, (path, _params, res) => {
    if (path.endsWith('/event_group_action')) {
      reply(res, { code: '42501', message: 'Removed member cannot send' }, 403); return;
    }
    reply(res, snapshot('removed'));
  });
  const delivery = createDeliveryIntent(() => token);
  const intent = delivery.capture(message.body);
  await assert.rejects(groups.send(eventId, intent), /无法访问/);
  assert.equal(delivery.pending, intent);
  const page = await groups.snapshot(eventId);
  assert.equal(page.membership, 'removed'); assert.deepEqual(page.page.messages, []);
  assert.equal(calls.length, 2);
});

test('group repository / SDK: acknowledgment timeout settles and explicit same-message retry succeeds', async t => {
  const { groups, calls } = await fixture(t, (_path, params, res, attempt) => {
    assert.equal(params.p_action, 'read');
    if (attempt > 1) reply(res, { ok: true });
  });
  await assert.rejects(groups.markRead(eventId, message.id), MessagingTimeoutError);
  assert.equal(calls.length, 1);
  await groups.markRead(eventId, message.id);
  assert.deepEqual(calls[0], calls[1]);
});

test('group repository / SDK: timed-out snapshot queue recovers, stopped queue suppresses late result', async t => {
  let finish;
  const { groups, calls } = await fixture(t, (_path, _params, res, attempt) => {
    if (attempt === 1) return;
    if (attempt === 2) { reply(res, snapshot('active')); return; }
    finish = () => reply(res, snapshot('active'));
  });
  const values = [], errors = [];
  const queue = createRefreshQueue(() => groups.snapshot(eventId), {
    data: value => values.push(value), error: error => errors.push(error),
  });
  await queue.refresh();
  assert.ok(errors[0] instanceof MessagingTimeoutError); assert.deepEqual(values, []);
  await queue.refresh();
  assert.equal(values[0].membership, 'active');
  const late = queue.refresh();
  // Await observable fixture receipt, not a guessed network delay.
  const deadline = Date.now() + 1000;
  while (!finish && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal(typeof finish, 'function');
  queue.stop(); finish(); await late;
  assert.equal(calls.length, 3); assert.equal(values.length, 1); assert.equal(errors.length, 1);
  await queue.refresh(); assert.equal(calls.length, 3);
});
