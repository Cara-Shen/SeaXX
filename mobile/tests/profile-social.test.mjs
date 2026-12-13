import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import { parseProfileSocialCounts, socialCountLabel } from '../src/utils/profile-social.ts';
import { buildProfileSocialCountsSql } from '../scripts/profile-social-counts-sql.mjs';

test('social counts confirm real zeros but reject missing/malformed/negative totals', () => {
  assert.deepEqual(parseProfileSocialCounts({ following: 1, followers: 2, received_likes: 3 }), { following: 1, followers: 2, receivedLikes: 3 });
  assert.deepEqual(parseProfileSocialCounts({ following: 0, followers: 0, received_likes: 0 }), { following: 0, followers: 0, receivedLikes: 0 });
  assert.equal(parseProfileSocialCounts(null), null);
  for (const value of [undefined, {}, [], { following: 0, followers: '1', received_likes: 0 }, { following: -1, followers: 0, received_likes: 0 }, { following: 0, followers: 0, received_likes: 1.5 }]) assert.throws(()=>parseProfileSocialCounts(value));
});
test('compact social labels do not round up or change the underlying exact count', () => {
  assert.equal(socialCountLabel(9999), '9999'); assert.equal(socialCountLabel(10000), '1万');
  assert.equal(socialCountLabel(19999), '1.9万'); assert.equal(socialCountLabel(100000000), '1亿');
});
function fixture(response) {
  const calls=[];const db={rpc:async(name,params)=>{calls.push({name,params});return response;}};
  const source=readFileSync(new URL('../src/data/social-repository.ts',import.meta.url),'utf8');
  const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
  const module={exports:{}};
  new Function('require','module','exports',compiled)(name=>name==='./supabase'?{supabase:db}:{parseProfileSocialCounts},module,module.exports);
  return {repository:module.exports.socialRepository,calls};
}
test('profile statistics use only the target aggregate endpoint, never raw private activity', async()=>{
  const {repository,calls}=fixture({data:{following:0,followers:2,received_likes:3},error:null});
  assert.deepEqual(await repository.profileCounts('local-target'),{available:true,counts:{following:0,followers:2,receivedLikes:3}});
  assert.deepEqual(calls,[{name:'profile_social_counts',params:{p_profile_id:'local-target'}}]);
});
test('missing service, hidden target and read failures cannot masquerade as zero', async()=>{
  assert.deepEqual(await fixture({data:null,error:{code:'PGRST202'}}).repository.profileCounts('target'),{available:false,counts:null});
  assert.deepEqual(await fixture({data:null,error:null}).repository.profileCounts('target'),{available:true,counts:null});
  await assert.rejects(fixture({data:null,error:{code:'42501'}}).repository.profileCounts('target'),/加载失败/);
  await assert.rejects(fixture({data:{},error:null}).repository.profileCounts('target'),/未能确认/);
});
test('profile-count migration exposes aggregates only and retains raw-table privilege boundaries',()=>{
  const sql=readFileSync(new URL('../supabase/migrations/202610120003_profile_social_counts.sql',import.meta.url),'utf8');
  assert.match(sql,/p\.status='active' and \(p\.is_public or p\.id=auth\.uid\(\)\)/);
  assert.match(sql,/n\.author_id=p\.id and n\.status='published'/);
  assert.match(sql,/security definer set search_path=''/);
  assert.equal(/grant .*on (?:public\.)?(?:profile_follows|post_likes)|insert into|update public\.|delete from|saved_items/i.test(sql),false);
});
test('Dev activation artifact refuses replay and protects existing data/functions/RLS',()=>{
  const sql=buildProfileSocialCountsSql();
  for(const guard of ['hvzsbfvbepvcmofinexr','already activated; do not replay','Existing function/table/RLS permissions changed','Application/Auth/media data changed; rolling back','Unexpected PUBLIC execution'])assert.ok(sql.includes(guard),guard);
  assert.equal(sql.includes('202610120002_account_numbers.sql'),false);
  assert.equal(/insert into|update public\.|update auth\.|delete from|truncate /i.test(sql),false);
});
