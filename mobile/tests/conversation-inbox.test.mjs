import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { claimsConversationSwipe, conversationSwipeOffset, settlesConversationSwipe, confirmsConversationAction, conversationKey, visibleConversationMessages } from '../src/utils/conversation-inbox.ts';
import { buildChatInboxActivationSql } from '../scripts/chat-inbox-activation-sql.mjs';
const id='e2000000-0000-4000-8000-000000000001';
const entry={kind:'direct',id,last_seq:'9007199254740995'};
test('message screens have no type-filter menu and keep all conversations and shortcuts',()=>{
 const managed=readFileSync(new URL('../src/components/managed-messages.tsx',import.meta.url),'utf8');
 const fallback=readFileSync(new URL('../src/app/(tabs)/messages.tsx',import.meta.url),'utf8');
 for(const source of [managed,fallback]){
  assert.ok(!source.includes('会话类型'));
  assert.ok(!source.includes('accessibilityRole="tablist"'));
  assert.ok(!source.includes('setView'));
  assert.ok(source.includes('<ActivityShortcuts'));
 }
 assert.ok(managed.includes("useConversationInbox(ownerId, 'all')"));
 assert.ok(managed.includes('<ConversationRow'));
 assert.ok(fallback.includes('<EventGroupInbox'));
});
test('left/right intent does not claim vertical, small or multitouch scrolling',()=>{
 assert.equal(claimsConversationSwipe(-40,3),true); assert.equal(claimsConversationSwipe(40,3),true);
 for(const [dx,dy,touches]of [[-5,0,1],[-20,40,1],[-50,0,2]])assert.equal(claimsConversationSwipe(dx,dy,touches),false);
});
test('swipe has bounded reveal and no full-swipe delete state',()=>{
 assert.equal(conversationSwipeOffset(0,-1000),-152);assert.equal(conversationSwipeOffset(-152,1000),0);
 assert.equal(settlesConversationSwipe(-15,0),0);assert.equal(settlesConversationSwipe(-60,0),-152);
 assert.equal(settlesConversationSwipe(-20,-0.6),-152);
});
test('clear confirmation matches owner conversation and exact large watermark',()=>{
 const state={kind:'direct',id,hidden:true,pinned:false,cleared_seq:entry.last_seq};
 assert.equal(confirmsConversationAction({entry,action:'clear'},state),true);
 assert.equal(confirmsConversationAction({entry,action:'clear'},{...state,cleared_seq:'9007199254740994'}),false);
 assert.equal(confirmsConversationAction({entry,action:'clear'},{...state,kind:'group'}),false);
 assert.equal(confirmsConversationAction({entry,action:'pin'},state),false);
 assert.equal(confirmsConversationAction({entry,action:'unpin'},state),true);
 assert.notEqual(conversationKey(entry),conversationKey({...entry,kind:'group'}));
});
test('cleared cache cannot reappear when old responses or retry receipts merge',()=>{
 const old=[{seq:'9007199254740994'},{seq:'9007199254740995'},{seq:'9007199254740996'}];
 assert.deepEqual(visibleConversationMessages(old,entry.last_seq),[old[2]]);
 assert.deepEqual(visibleConversationMessages(old.slice(0,2),entry.last_seq),[]);
});
const require=createRequire(import.meta.url);
function repositoryFixture(responses){
 const calls=[];const module={exports:{}};const source=ts.transpileModule(readFileSync(new URL('../src/data/conversation-repository.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',source)(name=>{
  if(name==='./supabase')return{ supabase:{rpc:(name,params)=>{calls.push({name,params});return{retry(value){assert.equal(value,false);return this;},abortSignal(){return this;},then(yes,no){return Promise.resolve(responses.shift()).then(yes,no);}};}}};
  if(name.startsWith('@/utils/'))return require('../src/utils/'+name.slice('@/utils/'.length)+'.ts');
  throw Error(name);
 },module,module.exports);return{...module.exports,calls};
}
test('missing service is not empty success, rejected clear does not retry',async()=>{
 const f=repositoryFixture([{data:null,error:{code:'PGRST202'}},{data:null,error:{code:'PGRST202'}},{data:null,error:{code:'42501'}}]);
 assert.equal(await f.conversationRepository.inbox('all'),null);
 await assert.rejects(f.conversationRepository.change({entry,action:'clear'}),/待启用/);
 await assert.rejects(f.conversationRepository.change({entry,action:'clear'}),/当前无法/);
 assert.equal(f.calls.length,3);assert.equal(f.calls[1].params.p_through_seq,entry.last_seq);
});
test('only canonical matching receipt confirms a change, state checking is read-only',async()=>{
 const value={kind:'direct',id,pinned:true,hidden:false,cleared_seq:'0'};
 const f=repositoryFixture([{data:{...value,id:'e2000000-0000-4000-8000-000000000002'},error:null},{data:value,error:null},{data:value,error:null}]);
 await assert.rejects(f.conversationRepository.change({entry,action:'pin'}),/准确确认/);
 assert.deepEqual(await f.conversationRepository.change({entry,action:'pin'}),value);
 assert.deepEqual(await f.conversationRepository.state('direct',id),value);assert.equal(f.calls[2].name,'chat_preference');
});
test('activation is fresh-only, guards old data/ACL and modifies only reviewed history boundaries',()=>{
 const sql=buildChatInboxActivationSql();
 for(const guard of ['Already configured; do not replay','Existing data changed','Unexpected existing metadata/grant change','Invalid new privacy boundary','repeatable read'])assert.ok(sql.includes(guard));
 assert.ok(sql.includes('alter policy dm_message_members')); assert.ok(sql.includes('greatest(public.chat_preferences.cleared_seq,excluded.cleared_seq)'));
 assert.ok(!/delete from public\.(dm_messages|event_group_messages)|disable.*trigger|disable row level security/i.test(sql));
});
