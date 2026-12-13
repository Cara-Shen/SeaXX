import assert from 'node:assert/strict';
import test from 'node:test';
import { createDeliveryIntent, createRefreshQueue, mergeDirectMessages, prepareDirectMessage, prepareReport, requireUuid } from '../src/utils/direct-messaging.ts';
const token = 'e2000000-0000-4000-8000-000000000001';
const message = (id,seq,extra={}) => ({ id,seq,thread_id:'thread',sender_id:'owner',client_token:token,body:'hello',created_at:'2026-10-07T00:00:00Z',...extra });
const flush = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => { let resolve,reject; const promise=new Promise((yes,no)=>{resolve=yes;reject=no;}); return {promise,resolve,reject}; };
test('direct message and report inputs trim and enforce Unicode boundaries',()=>{
  assert.equal(prepareDirectMessage(' hello\nthere '),'hello\nthere');
  assert.throws(()=>prepareDirectMessage(' \n '));
  assert.equal(prepareDirectMessage('😀'.repeat(3000)).length,6000);
  assert.throws(()=>prepareDirectMessage('😀'.repeat(3001)),/3000/);
  assert.equal(prepareReport(' 理由 '),'理由');
  assert.throws(()=>prepareReport('😀'.repeat(501)),/500/);
});
test('legacy demo chat IDs and malformed route IDs never reach RPCs',()=>{
  assert.equal(requireUuid(token),token);
  for(const value of ['lin-lan','brand-meetup','','123','bad/path']) assert.throws(()=>requireUuid(value));
});
test('message merging deduplicates read/realtime/send results and safely orders bigint cursors',()=>{
  const old=[message('a','9007199254740993')];
  const next=mergeDirectMessages(old,[message('b','9007199254740994'),message('a','9007199254740993'),message('c','1')]);
  assert.deepEqual(next.map(m=>m.id),['c','a','b']); assert.equal(old.length,1);
});
test('a lost response reuses the same intent and does not silently change its body',()=>{
  let allocations=0;
  const intent=createDeliveryIntent(()=>{allocations++;return token;});
  const first=intent.capture(' hello ');
  assert.equal(intent.capture('hello'),first); assert.equal(allocations,1);
  assert.throws(()=>intent.capture('different'),/上一条/);
  assert.equal(intent.pending.body,'hello');
});
test('only the exact owner/token/body confirmation clears the intent',()=>{
  const intent=createDeliveryIntent(()=>token); intent.capture('hello');
  assert.equal(intent.confirm(message('a','1',{sender_id:'other'}),'owner'),false);
  assert.equal(intent.confirm(message('a','1',{client_token:'different'}),'owner'),false);
  assert.equal(intent.confirm(message('a','1',{body:'different'}),'owner'),false);
  assert.equal(intent.confirm(message('a','1'),'owner'),true); assert.equal(intent.pending,null);
});
test('explicit local discard never mutates an existing server message',()=>{
  const intent=createDeliveryIntent(()=>token); intent.capture('hello');
  const saved=message('a','1'); intent.discard(); assert.equal(intent.pending,null); assert.equal(saved.body,'hello');
});
test('refresh queue coalesces a burst but catches an event during a pending read',async()=>{
  const first=deferred(); let calls=0; const values=[];
  const queue=createRefreshQueue(()=>++calls===1?first.promise:Promise.resolve('fresh'),{data:v=>values.push(v),error:e=>{throw e;}});
  const task=queue.refresh(); void queue.refresh(); void queue.refresh();
  assert.equal(calls,1); first.resolve('old'); await task;
  assert.equal(calls,2); assert.deepEqual(values,['old','fresh']);
});
test('refresh cleanup suppresses late data/error and disables later work',async()=>{
  for(const fail of [false,true]) {
    const request=deferred(); const values=[]; let calls=0;
    const queue=createRefreshQueue(()=>{calls++;return request.promise;},{data:v=>values.push(v),error:e=>values.push(e)});
    const task=queue.refresh(); queue.stop(); fail?request.reject(Error('late')):request.resolve('late'); await task; await queue.refresh();
    assert.equal(calls,1); assert.deepEqual(values,[]);
  }
});
test('refresh failure does not block a deliberate retry',async()=>{
  let calls=0; const values=[];
  const queue=createRefreshQueue(async()=>{if(++calls===1)throw Error('offline');return 'retried';},{data:v=>values.push(v),error:e=>values.push(e.message)});
  await queue.refresh(); await flush(); await queue.refresh(); assert.deepEqual(values,['offline','retried']);
});
