import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import * as avatar from '../src/utils/profile-avatar.ts';
import * as chat from '../src/utils/chat-content.ts';
const owner='e1000000-0000-4000-8000-000000000001',token='e2000000-0000-4000-8000-000000000001';
const png=new Uint8Array([137,80,78,71,13,10,26,10]).buffer;
function fixture({enabled=true,previous=null,uploadError=null}={}) {
  const calls=[];
  const bucket={download:async()=>{throw Error('Do not depend on React Native Blob.arrayBuffer');},upload:async(path,bytes,options)=>{calls.push(['upload',path,bytes.byteLength,options]);return{data:uploadError?null:{path},error:uploadError};},createSignedUrl:async(path,seconds)=>{calls.push(['sign',path,seconds]);return previous?.data?{data:{signedUrl:'https://private.invalid/signed'},error:null}:previous??{data:null,error:{statusCode:'400'}};}};
  const db={rpc:name=>({abortSignal:async()=>({data:enabled,error:null})}),storage:{from:name=>{calls.push(['bucket',name]);return bucket;}}};
  const source=readFileSync(new URL('../src/data/chat-media-repository.ts',import.meta.url),'utf8');
  const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const module={exports:{}};
  new Function('require','module','exports',code)(name=>name==='./supabase'?{supabase:db}:name==='expo/fetch'?{fetch:async uri=>({ok:true,arrayBuffer:async()=>String(uri).startsWith('https:')?previous.data:png})}:name==='@/utils/profile-avatar'?{...avatar,avatarAttempt:fn=>fn(new AbortController().signal)}:chat,module,module.exports);
  return{...module.exports,calls};
}
test('chat image preflight checks bytes/type/owned path before uploading',async()=>{
  const {chatMediaRepository:repo,calls}=fixture();
  const candidate=await repo.prepare(owner,token,{uri:'local://photo.png',mimeType:'image/png',fileSize:8});
  assert.equal(candidate.path,`${owner}/${token}.png`);assert.equal(candidate.mimeType,'image/png');assert.equal(calls.length,0);
  await assert.rejects(repo.prepare(owner,'../foreign',{uri:'local://photo.png'}));
});
test('missing service never uploads and selection validation rejects oversize or unsupported files',async()=>{
  const {chatMediaRepository:repo,validateChatImage,calls}=fixture({enabled:false});
  await assert.rejects(repo.upload({path:'unused',bytes:png,mimeType:'image/png'}),/尚未启用/);assert.equal(calls.length,0);
  assert.throws(()=>validateChatImage({uri:'local://x',fileSize:5242881}),/聊天图片/);
  assert.throws(()=>validateChatImage({uri:'local://x',mimeType:'image/svg+xml'}));
});
test('uncertain image uploads reconcile the immutable path without overwrite or delete',async()=>{
  const {chatMediaRepository:repo,calls}=fixture({previous:{data:png,error:null}});
  await repo.upload({path:`${owner}/${token}.png`,bytes:png,mimeType:'image/png'});
  assert.equal(calls.filter(row=>row[0]==='sign').length,1);assert.equal(calls.some(row=>row[0]==='upload'),false);
  const mismatch=fixture({previous:{data:new Uint8Array([1]).buffer,error:null}});
  await assert.rejects(mismatch.chatMediaRepository.upload({path:`${owner}/${token}.png`,bytes:png,mimeType:'image/png'}),/核对失败/);
  assert.equal(mismatch.calls.some(row=>row[0]==='upload'),false);
});
test('new upload is immutable; lost upload response never auto-retries or cleans files',async()=>{
  const {chatMediaRepository:repo,calls}=fixture({uploadError:{message:'response lost'}});
  await assert.rejects(repo.upload({path:`${owner}/${token}.png`,bytes:png,mimeType:'image/png'}),/未确认/);
  const writes=calls.filter(row=>row[0]==='upload');assert.equal(writes.length,1);assert.equal(writes[0][3].upsert,false);
});
test('private image signing accepts only restricted image references and lasts 120 seconds',async()=>{
  const {chatMediaRepository:repo,calls}=fixture({previous:{data:png,error:null}});
  await assert.rejects(repo.url('https://example.com/private.png'));
  await repo.url(chat.chatImageBody(`${owner}/${token}.png`,owner));
  assert.deepEqual(calls.find(row=>row[0]==='sign'),['sign',`${owner}/${token}.png`,120]);
  assert.ok(calls.some(row=>row[0]==='bucket'&&row[1]==='direct-message-images'));
});
