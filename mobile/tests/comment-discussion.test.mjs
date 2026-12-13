import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { CommentReplyRejected, commentShareContent, commentThreads, createReplyIntent, confirmReply, parseCommentEngagement, parseSavedComments, confirmCommentReport } from '../src/utils/comment-discussion.ts';
const require = createRequire(import.meta.url);
const owner='11111111-1111-4111-8111-111111111111', post='22222222-2222-4222-8222-222222222222', root='33333333-3333-4333-8333-333333333333', id='44444444-4444-4444-8444-444444444444';
const intent={id,targetId:root,body:'回复内容'};
const reply={id,author_id:owner,post_id:post,parent_id:root,reply_to_id:root,body:intent.body,status:'published',display_name:'xx_0000001',created_at:'2026-10-13T10:00:00Z'};
test('reply intent captures immutable body/target/UUID and permits only exact retry until confirmed',()=>{
 let generated=0;const gate=createReplyIntent(()=>{generated++;return id;});
 assert.throws(()=>gate.capture(' ',root)); assert.equal(generated,0);
 const value=gate.capture(' 回复内容 ',root); assert.equal(Object.isFrozen(value),true);
 assert.equal(gate.capture('回复内容',root),value); assert.equal(generated,1);
 assert.throws(()=>gate.capture('修改',root)); assert.throws(()=>gate.capture('回复内容',post));
 gate.clear();assert.equal(gate.pending,null);assert.notEqual(gate.capture('回复内容',root),value);
});
test('reply receipt confirms exact actor/post/parent/target/body and rejects unpublished or mismatched replies',()=>{
 assert.equal(confirmReply(reply,owner,post,intent).parentId,root);
 for(const patch of [{id:root},{author_id:post},{post_id:owner},{reply_to_id:id},{body:'被改写'},{status:'draft'},{parent_id:null},{created_at:'无效时间'}]) assert.throws(()=>confirmReply({...reply,...patch},owner,post,intent));
});
test('engagement reads distinguish real zero from unavailable/missing totals and expose no invented rows',()=>{
 assert.deepEqual(parseCommentEngagement([{id:root,count:0,liked:false,hidden:true,saved:true}]).get(root),{count:0,liked:false,hidden:true,saved:true});
 assert.equal(parseCommentEngagement([]).has(root),false);
 for(const value of [null,{},[{id:root,count:'2',liked:false,hidden:false}],[{id:root,count:-1,liked:false,hidden:false}],[{id:root,count:1,liked:'false',hidden:false}]]) assert.throws(()=>parseCommentEngagement(value));
 assert.throws(()=>parseCommentEngagement([{id:root,count:0,liked:false,hidden:false},{id:root,count:0,liked:false,hidden:false}]));
});
test('comment share contains the selected comment and original app post link, not an invented public site or comment anchor',()=>{
 const payload=commentShareContent({id:root,author:'甲',body:'具体评论'},post,'原帖标题');
 assert.equal(payload.title,'评论 · 原帖标题');assert.match(payload.message,/甲：具体评论/);assert.match(payload.message,new RegExp('seaxx://post/'+post));
 assert.doesNotMatch(payload.message,/localhost|https:|comment=/);assert.throws(()=>commentShareContent({body:'评论'},'bad','标题'));
});
test('private saved comments check exact owner, IDs and unique rows; look-ahead pagination preserves the last displayed cursor',()=>{
 const row={id:root,profile_id:owner,post_id:post,author_id:owner,post_title:'原帖',body:'评论',display_name:'甲',saved_at:'2026-10-13T10:00:00Z'};
 assert.equal(parseSavedComments([row],owner).items[0].body,'评论');assert.equal(parseSavedComments([],owner).next,null);
 for(const patch of [{profile_id:post},{id:'bad'},{saved_at:'bad'},{body:null}])assert.throws(()=>parseSavedComments([{...row,...patch}],owner));
 assert.throws(()=>parseSavedComments([row,row],owner));assert.throws(()=>parseSavedComments(null,owner));
 const rows=Array.from({length:51},(_,i)=>({...row,id:`${String(i).padStart(8,'0')}-0000-4000-8000-000000000001`}));
 const page=parseSavedComments(rows,owner);assert.equal(page.items.length,50);assert.deepEqual(page.next,{id:rows[49].id,savedAt:row.saved_at});
});
test('thread layout flattens continuing replies under one root and retains addressed identity',()=>{
 const comments=[{id:root,body:'主评论'},{id,body:'回复',parentId:root,replyToId:root},{id:post,body:'继续回复',parentId:root,replyToId:id},{id:owner,body:'另一个主评论'}];
 const grouped=commentThreads(comments);
 assert.deepEqual(grouped.map(g=>[g.root.id,g.replies.map(r=>r.id)]),[[root,[id,post]],[owner,[]]]);
 assert.equal(grouped[0].replies[1].replyToId,id);
 assert.equal(commentThreads([{id,body:'原评论不可用',parentId:root}])[0].root.id,id);
});
test('comment reporting confirms private exact-target receipts without confusing post reports',()=>{
 const report={id,reporter_id:owner,post_id:post,comment_id:root,details:'具体问题',status:'submitted',created_at:'2026-10-13T10:00:00Z'}, pending={id,reason:'具体问题'};
 assert.equal(confirmCommentReport(report,owner,root,post,pending).status,'submitted');
 for(const patch of [{comment_id:id},{reporter_id:post},{post_id:root},{details:'改原因'},{status:'unknown'},{created_at:''}]) assert.throws(()=>confirmCommentReport({...report,...patch},owner,root,post,pending));
});
function repositoryFixture(response) {
 const calls=[],module={exports:{}};
 const code=ts.transpileModule(readFileSync(new URL('../src/data/comment-discussion-repository.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',code)(name=>{
  if(name==='./supabase') return {supabase:{rpc:(name,params)=>{calls.push({name,params});return Promise.resolve(typeof response==='function'?response(name,params):response);}}};
  if(name==='@/utils/messaging-request')return {runMessagingRequest:promise=>promise};
  if(name.startsWith('@/utils/'))return require('../src/utils/'+name.slice(8)+'.ts');
  throw Error(name);
 },module,module.exports);
 return {...module.exports,calls};
}
test('missing comment service is explicit; permission failure does not masquerade as unavailable or zero',async()=>{
 const missing=repositoryFixture({data:null,error:{code:'PGRST202'}});
 assert.equal(await missing.commentDiscussionRepository.read(post),null);
 assert.equal(await missing.commentReportRepository.enabled(),false);
 await assert.rejects(missing.commentDiscussionRepository.set(root,'like',true),/尚待启用/);
 await assert.rejects(repositoryFixture({data:null,error:{code:'42501'}}).commentDiscussionRepository.read(post),/加载失败/);
});
test('desired-state reaction write uses the fixed target/kind and rejects unconfirmed results',async()=>{
 const fixture=repositoryFixture({data:true,error:null});await fixture.commentDiscussionRepository.set(root,'like',true);
 assert.deepEqual(fixture.calls[0],{name:'set_comment_interaction',params:{p_comment_id:root,p_kind:'like',p_desired:true}});
 await assert.rejects(repositoryFixture({data:false,error:null}).commentDiscussionRepository.set(root,'like',true),/未能确认/);
});
test('comment save uses desired-state RPC and owner-derived paging, never direct table writes or arbitrary owner parameters',async()=>{
 const fixture=repositoryFixture((name)=>({data:name==='read_saved_comments'?[]:true,error:null}));
 await fixture.commentDiscussionRepository.set(root,'save',true);
 assert.deepEqual(fixture.calls[0].params,{p_comment_id:root,p_kind:'save',p_desired:true});
 assert.deepEqual(await fixture.commentDiscussionRepository.saved(owner),{items:[],next:null});
 assert.deepEqual(fixture.calls[1],{name:'read_saved_comments',params:{p_before_at:null,p_before_id:null}});
 await fixture.commentDiscussionRepository.saved(owner,{savedAt:'2026-10-13T10:00:00Z',id:root});
 assert.equal(fixture.calls[2].params.p_before_id,root);assert.equal(await repositoryFixture({data:null,error:{code:'PGRST202'}}).commentDiscussionRepository.saved(owner),null);
 await assert.rejects(repositoryFixture({data:null,error:{code:'42501'}}).commentDiscussionRepository.saved(owner),/加载失败/);
});
test('reply sends the same immutable ID/body/target and reads by ID without resubmitting',async()=>{
 const fixture=repositoryFixture({data:reply,error:null});
 assert.equal((await fixture.commentDiscussionRepository.reply(owner,post,intent)).id,id);
 assert.equal((await fixture.commentDiscussionRepository.readReply(owner,post,intent)).id,id);
 assert.deepEqual(fixture.calls.map(c=>c.name),['submit_comment_reply','read_comment_reply']);
 assert.equal(fixture.calls[0].params.p_comment_id,id);assert.equal(fixture.calls[0].params.p_reply_to_id,root);
 assert.equal(await repositoryFixture({data:null,error:null}).commentDiscussionRepository.readReply(owner,post,intent),null);
});
test('comment report uses a distinct restricted RPC, keeps target scope and checks the receipt',async()=>{
 const pending={id,reason:'具体问题'};const fixture=repositoryFixture({data:{id,reporter_id:owner,post_id:post,comment_id:root,details:pending.reason,status:'reviewing',created_at:'2026-10-13T10:00:00Z'},error:null});
 assert.equal((await fixture.commentReportRepository.submit(owner,post,root,pending)).status,'reviewing');
 assert.deepEqual(fixture.calls[0],{name:'submit_comment_report',params:{p_comment_id:root,p_report_id:id,p_reason:'具体问题'}});
 await fixture.commentReportRepository.read(owner,post,root,pending);assert.equal(fixture.calls[1].name,'read_comment_report');
});
test('a definitive rejected reply differs from a transport failure that must remain held',async()=>{
 await assert.rejects(repositoryFixture({data:null,error:{code:'42501'}}).commentDiscussionRepository.reply(owner,post,intent),CommentReplyRejected);
 await assert.rejects(repositoryFixture({data:null,error:{code:'50000'}}).commentDiscussionRepository.reply(owner,post,intent),error=>!(error instanceof CommentReplyRejected));
});
