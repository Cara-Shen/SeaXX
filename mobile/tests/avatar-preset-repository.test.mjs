import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { buildAvatarPresetsSql } from '../scripts/avatar-presets-activation-sql.mjs';
import { AVATAR_PRESETS } from '../src/utils/avatar-presets.ts';
const require=createRequire(import.meta.url);
const owner='d0000000-0000-4000-8000-000000000001';
const photo=`${owner}/current123.jpg`;
function fixture(options={}){
 const calls=[];
 const db={
  rpc(name){calls.push({rpc:name});return{abortSignal:async()=>({data:options.capability??true,error:options.capabilityError??null})};},
  from(table){const call={table};calls.push(call);return{
   select(fields){call.select=fields;return this},eq(key,value){call.filter={key,value};return this},update(value){call.update=value;return this},abortSignal(){return this},
   async maybeSingle(){return{data:options.row??{id:owner,avatar_path:options.path??'preset/whale-v1'},error:options.error??null}},
  }},
  storage:{from(bucket){calls.push({bucket});return{createSignedUrl:async(path,seconds)=>{calls.push({signed:path,seconds});return{data:{signedUrl:'https://signed.invalid/current'},error:options.signedError??null}}}}},
 };
 const code=ts.transpileModule(readFileSync(new URL('../src/data/avatar-repository.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
 const module={exports:{}};
 new Function('require','module','exports',code)(id=>{
  if(id==='./supabase')return{supabase:db};
  if(id==='expo/fetch')return{fetch:()=>{throw Error('Unexpected local/cloud bytes read')}};
  if(id.startsWith('@/utils/'))return require(`../src/utils/${id.slice(8)}.ts`);
  throw Error('Unapproved dependency '+id);
 },module,module.exports);
 return{repository:module.exports.avatarRepository,calls};
}
test('preset reads return a bundled marker without signing or querying media Storage',async()=>{
 for(const {id}of AVATAR_PRESETS){const {repository,calls}=fixture({path:`preset/${id}`});assert.equal(await repository.url(owner),`preset/${id}`);assert.equal(calls.length,1);assert.equal(calls[0].table,'profiles');}
});
test('photo reads keep private bounded signing and reject unowned/arbitrary media',async()=>{
 const valid=fixture({path:photo});assert.equal(await valid.repository.url(owner),'https://signed.invalid/current');assert.deepEqual(valid.calls.at(-1),{signed:photo,seconds:120});
 for(const path of ['preset/whale-v2','https://evil.invalid/x',photo.replace(owner,'d0000000-0000-4000-8000-000000000002')]){const f=fixture({path});await assert.rejects(f.repository.url(owner));assert.equal(f.calls.length,1);}
});
test('only the owner-matching exact returned path confirms a preset save',async()=>{
 const f=fixture({path:'preset/ray-v1'});assert.equal(await f.repository.saveChoice(owner,'preset/ray-v1'),'preset/ray-v1');
 assert.equal(f.calls.length,2);assert.deepEqual(f.calls[1].update,{avatar_path:'preset/ray-v1'});assert.deepEqual(f.calls[1].filter,{key:'id',value:owner});
 for(const row of [{id:'different-owner',avatar_path:'preset/ray-v1'},{id:owner,avatar_path:'preset/whale-v1'}])await assert.rejects(fixture({row}).repository.saveChoice(owner,'preset/ray-v1'),/未确认/);
 await assert.rejects(fixture({error:{code:'42501'}}).repository.saveChoice(owner,'preset/ray-v1'),/未确认/);
});
test('disabled/missing preset capability and invalid paths never issue a profile write',async()=>{
 for(const options of [{capability:false},{capabilityError:{code:'PGRST202'}},{capabilityError:{code:'42501'}}]){
  const f=fixture(options);await assert.rejects(f.repository.saveChoice(owner,'preset/ray-v1'));assert.ok(!f.calls.some(x=>x.update));
 }
 const f=fixture();await assert.rejects(f.repository.saveChoice(owner,'preset/bad-v1'));assert.equal(f.calls.length,0);
});
test('owned photo saving does not depend on a new preset endpoint or touch unrelated fields',async()=>{
 const f=fixture({path:photo,capability:false});assert.equal(await f.repository.saveChoice(owner,photo),photo);assert.equal(f.calls.length,1);assert.deepEqual(f.calls[0].update,{avatar_path:photo});
});
test('activation and client catalogs agree exactly and the migration has no existing-row rewrite',()=>{
 const migration=readFileSync(new URL('../supabase/migrations/202611100001_avatar_presets.sql',import.meta.url),'utf8');
 const expected=AVATAR_PRESETS.map(x=>`preset/${x.id}`).sort();
 assert.deepEqual([...migration.matchAll(/'preset\/([^']+)'/g)].map(x=>'preset/'+x[1]).sort(),expected);
 assert.ok(!/\b(update\s+public\.profiles|delete\s+from|truncate|disable\s+trigger|alter\s+table)\b/i.test(migration));
 const guard=buildAvatarPresetsSql();for(const phrase of ['Presets already activated; do not replay','Existing application/Auth/Storage data changed','Existing function/grant/RLS/trigger changed','Validator differs beyond reviewed body','Original avatar validator differs'])assert.ok(guard.includes(phrase));
});
