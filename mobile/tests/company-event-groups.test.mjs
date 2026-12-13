import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { confirmProfileUpdate, hasUnsavedProfileEdit, prepareProfileEdit } from '../src/utils/profile-edit.ts';
import { canJoinGroup, groupAccessLabel, requireGroupMessage } from '../src/utils/event-groups.ts';
import { createDeliveryIntent } from '../src/utils/direct-messaging.ts';

const require = createRequire(import.meta.url);
const profile = { displayName: 'momo', roleTitle: '', region: '', industry: '', bio: '', expertiseSummary: '', avatarPath: '' };
const event = 'e2000000-0000-4000-8000-000000000001';
const token = 'e3000000-0000-4000-8000-000000000001';
function repositoryFixture(path, responses) {
  const calls = [];
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  const dependency = name => {
    if (name === './supabase') return { supabase: { rpc(name, params) {
      calls.push({ name, params });
      return { retry(value) { assert.equal(value, false); return this; }, abortSignal() { return this; }, then(yes, no) {
        const response = responses.shift();
        return (response instanceof Error ? Promise.reject(response) : Promise.resolve(response)).then(yes, no);
      } };
    } } };
    if (name === './messaging-repository') return { newMessageToken: () => token };
    if (name.startsWith('@/utils/')) return require('../src/utils/' + name.slice('@/utils/'.length) + '.ts');
    throw Error('Unexpected dependency ' + name);
  };
  new Function('require', 'module', 'exports', compiled)(dependency, module, module.exports);
  return { ...module.exports, calls };
}
test('company draft is optional, trimmed, limited and covered by dirty safeguards', () => {
  assert.equal(hasUnsavedProfileEdit(profile, { ...profile, companyName: 'SeaXX' }), true);
  assert.equal(hasUnsavedProfileEdit({ ...profile, companyName: 'SeaXX', companyPublic: false }, { ...profile, companyName: 'SeaXX', companyPublic: true }), true);
  assert.equal(prepareProfileEdit({ ...profile, companyName: ' SeaXX ', companyPublic: true }).companyName, 'SeaXX');
  assert.equal(prepareProfileEdit({ ...profile, companyName: ' ', companyPublic: true }).companyPublic, false);
  assert.equal(prepareProfileEdit({ ...profile, companyName: '😀'.repeat(120) }).companyName.length, 240);
  assert.throws(() => prepareProfileEdit({ ...profile, companyName: '😀'.repeat(121) }), /120/);
  assert.deepEqual(prepareProfileEdit(profile), profile);
});
test('canonical company confirmation does not invent affiliation or verification', () => {
  const row = { id: 'owner', display_name: 'momo', company_name: '', company_public: false };
  const saved = confirmProfileUpdate('owner', row);
  assert.equal(saved.companyName, ''); assert.equal(saved.companyPublic, false); assert.equal(saved.companyEnabled, true);
  assert.equal('organizationId' in saved, false);
});
test('missing company RPC disables only company fields; real errors never masquerade as an empty company', async () => {
  const state = repositoryFixture('../src/data/company-repository.ts', [
    { data: null, error: { code: 'PGRST202' } }, { data: null, error: { code: '42501' } }, new Error('offline'),
  ]);
  assert.deepEqual(await state.companyRepository.get('owner'), { name: '', is_public: false, enabled: false });
  await assert.rejects(state.companyRepository.get('owner'), /未能确认/);
  await assert.rejects(state.companyRepository.get('owner'), /offline/);
});
test('company save performs one RPC, does not retry automatically or claim success on unavailable service', async () => {
  const state = repositoryFixture('../src/data/company-repository.ts', [
    { data: null, error: { code: 'PGRST202' } }, { data: { id: 'owner', company_name: 'Server company' }, error: null },
  ]);
  await assert.rejects(state.companyRepository.save(profile), /待启用/);
  assert.equal((await state.companyRepository.save(profile)).company_name, 'Server company');
  assert.equal(state.calls.length, 2); assert.equal(state.calls[0].name, 'update_profile_with_company');
});
test('joining is explicit and unavailable to removed or already active members', () => {
  const snapshot = { enabled: true, membership: null };
  assert.equal(canJoinGroup(snapshot), true);
  assert.equal(canJoinGroup({ ...snapshot, membership: 'left' }), true);
  assert.equal(canJoinGroup({ ...snapshot, membership: 'active' }), false);
  assert.equal(canJoinGroup({ ...snapshot, membership: 'removed' }), false);
  assert.equal(canJoinGroup({ ...snapshot, enabled: false }), false);
  assert.match(groupAccessLabel({ ...snapshot, membership: 'removed' }), /不能自行/);
  assert.match(groupAccessLabel(snapshot), /历史/);
});
test('group send retains the same intent on failed transport and confirms only a matching group response', async () => {
  const message = { id: token, seq: '9007199254740993', thread_id: event, sender_id: 'owner', client_token: token, body: 'Hello', created_at: '2026-10-09' };
  const state = repositoryFixture('../src/data/event-group-repository.ts', [new Error('offline'), { data: message, error: null }]);
  const intent = createDeliveryIntent(() => token);
  await assert.rejects(state.eventGroupRepository.send(event, intent.capture('Hello')), /offline/);
  assert.equal(intent.pending.body, 'Hello');
  const confirmed = await state.eventGroupRepository.send(event, intent.capture('Hello'));
  assert.deepEqual(state.calls[0], state.calls[1]); assert.equal(confirmed.seq, '9007199254740993');
  assert.equal(intent.confirm(confirmed, 'other'), false); assert.equal(intent.confirm(confirmed, 'owner'), true);
  assert.throws(() => requireGroupMessage('other-event', message), /不属于/);
  const wrong = repositoryFixture('../src/data/event-group-repository.ts', [
    { data: { ...message, body: 'Another body' }, error: null },
    { data: { ...message, client_token: event }, error: null },
  ]);
  await assert.rejects(wrong.eventGroupRepository.send(event, { token, body: 'Hello' }), /准确确认/);
  await assert.rejects(wrong.eventGroupRepository.send(event, { token, body: 'Hello' }), /准确确认/);
});
test('group membership calls use the current event and no direct-message blocking APIs', async () => {
  const responses = Array.from({ length: 4 }, () => ({ data: { ok: true }, error: null }));
  const state = repositoryFixture('../src/data/event-group-repository.ts', responses);
  await state.eventGroupRepository.enable(event); await state.eventGroupRepository.join(event);
  await state.eventGroupRepository.leave(event); await state.eventGroupRepository.remove(event, token);
  assert.deepEqual(state.calls.map(call => call.params.p_action), ['enable', 'join', 'leave', 'remove']);
  assert.equal(state.calls.every(call => call.name === 'event_group_action' && call.params.p_event_id === event), true);
  const unconfirmed = repositoryFixture('../src/data/event-group-repository.ts', [
    { data: null, error: null }, { data: { id: null }, error: null },
  ]);
  await assert.rejects(unconfirmed.eventGroupRepository.join(event), /未收到操作确认/);
  await assert.rejects(unconfirmed.eventGroupRepository.report(event, token, 'QA'), /未收到举报确认/);
});
test('group permission/unavailable errors remain honest; invalid inputs never reach transport', async () => {
  const state = repositoryFixture('../src/data/event-group-repository.ts', [
    { data: null, error: { code: '42501' } }, { data: null, error: { code: 'PGRST202' } },
  ]);
  await assert.rejects(state.eventGroupRepository.snapshot(event), /无法访问/);
  await assert.rejects(state.eventGroupRepository.snapshot(event), /待启用/);
  await assert.rejects(state.eventGroupRepository.send(event, { token, body: ' ' }), /先写/);
  await assert.rejects(state.eventGroupRepository.join('invalid-id'), /无法打开/);
  assert.equal(state.calls.length, 2);
});
