import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import * as preferences from '../src/utils/recommendation-preferences.ts';
import * as focused from '../src/utils/focused-request.ts';
import { Brand, byScheme } from '../src/constants/brand.ts';
const require = createRequire(import.meta.url);
const id = n => `10000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const storage = () => { const map = new Map(); return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key,value) }; };
function compile(file, dependencies) {
  dependencies = { './post-media-repository': { postMediaRepository: { urls: async () => new Map() } }, ...dependencies };
  const module = { exports: {} };
  const code = ts.transpileModule(readFileSync(new URL('../src/'+file,import.meta.url),'utf8'), { compilerOptions: { module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX } }).outputText;
  new Function('require','module','exports',code)(name => { if(name in dependencies)return dependencies[name]; if(name.startsWith('@/utils/'))return require('../src/utils/'+name.slice(8)+'.ts'); throw Error('Unexpected module '+name); },module,module.exports);
  return module.exports;
}
test('preference storage isolates accounts and guests, defaults without profiling', () => {
  const s=storage();
  assert.deepEqual(preferences.readRecommendationPreferences(s,id(1)),{mode:'hybrid',tagIds:[]});
  preferences.saveRecommendationPreferences(s,{mode:'hybrid',tagIds:[id(3),id(3)]},id(1));
  preferences.saveRecommendationPreferences(s,{mode:'latest',tagIds:[]});
  assert.deepEqual(preferences.readRecommendationPreferences(s,id(1)).tagIds,[id(3)]);
  assert.deepEqual(preferences.readRecommendationPreferences(s,id(2)),{mode:'hybrid',tagIds:[]});
  assert.equal(preferences.readRecommendationPreferences(s).mode,'latest');
});
test('corrupt, excessive or unavailable preferences never silently overwrite data', () => {
  const s=storage();s.setItem('seaxx:recommendation:v1:'+id(1),'not json');
  assert.throws(()=>preferences.readRecommendationPreferences(s,id(1)));
  assert.throws(()=>preferences.validateRecommendationPreferences({mode:'hybrid',tagIds:Array(6).fill(id(1))}));
  assert.throws(()=>preferences.validateRecommendationPreferences({mode:'inferred',tagIds:[]}));
  assert.throws(()=>preferences.saveRecommendationPreferences(undefined,{mode:'latest',tagIds:[]}));
  assert.throws(()=>preferences.readRecommendationPreferences(s,'wrong-account'));
});
test('unconfirmed local saves are explicit failures; server order survives unordered visibility reads', () => {
  assert.throws(()=>preferences.saveRecommendationPreferences({getItem:()=>null,setItem(){}},{mode:'latest',tagIds:[]}));
  assert.deepEqual(preferences.orderRecommendedPosts([{id:'b'},{id:'a'},{id:'unrequested'}],['a','hidden','b','a']).map(x=>x.id),['a','b']);
});
function repository(response={data:[],error:null}, saved={mode:'hybrid',tagIds:[id(7)]}) {
  const calls=[],s=storage(); if(saved)saved=== 'corrupt'?s.setItem('seaxx:recommendation:v1:'+id(1),'bad'):preferences.saveRecommendationPreferences(s,saved,id(1));
  const db={async rpc(name,params){calls.push({name,params});return response;}};
  const repo=compile('data/recommendation-repository.ts',{'./supabase':{supabase:db},'./supabase-storage':{authStorage:s}}).recommendationRepository;
  return {repo,calls};
}
test('recommendations transmit only explicitly selected IDs and bounded limit, not an actor/profile/draft',async()=>{
  const f=repository({data:[{post_id:id(8)}],error:null});
  assert.deepEqual(await f.repo.postIds(id(1)),[id(8)]);
  assert.deepEqual(f.calls,[{name:'recommended_feed_v1',params:{p_interest_ids:[id(7)],p_limit:30}}]);
});
test('latest mode and unreadable storage bypass personalization without network calls',async()=>{
  for(const p of [{mode:'latest',tagIds:[id(7)]},'corrupt']){
    const f=repository(undefined,p);assert.equal(await f.repo.postIds(id(1)),null);assert.equal(f.calls.length,0);
  }
});
test('missing service alone falls back; network/permission/malformed errors do not fabricate a chronological success',async()=>{
  assert.equal(await repository({data:null,error:{code:'PGRST202'}}).repo.postIds(id(1)),null);
  for(const r of [{data:null,error:{code:'42501'}},{data:null,error:{code:'network'}},{data:null,error:null},{data:[{post_id:'wrong'}],error:null},{data:[{post_id:id(2)},{post_id:id(2)}],error:null}])await assert.rejects(repository(r).repo.postIds(id(1)));
  assert.deepEqual(await repository().repo.postIds(id(1)),[]);
});
test('capability is versioned; no unknown server version is treated as enabled',async()=>{
  assert.equal(await repository({data:'hybrid-v1',error:null}).repo.version(),'hybrid-v1');
  assert.equal(await repository({data:null,error:{code:'PGRST202'}}).repo.version(),null);
  await assert.rejects(repository({data:'hybrid-v2',error:null}).repo.version());
});
function contentFixture(view='recommended',ids=[id(3),id(2)]) {
  const calls=[], baseRows=[2,3].map(n=>({id:id(n),author_id:id(10+n),status:'published',title:'fixture',body:'text',updated_at:'2026-11-12',published_at:'2026-11-12',profiles:{display_name:'fixture'},post_tags:[]}));
  const db={async rpc(name,params){calls.push({rpc:name,params});return{data:baseRows.map(r=>({post_id:r.id})),error:null};},from(table){const call={table};calls.push(call);return{select(fields){call.fields=fields;return this;},eq(){return this;},in(_,value){call.ids=value;return this;},order(){call.order=true;return this;},limit(){return this;},then(resolve,reject){return Promise.resolve({data:table==='posts'?(call.fields==='id, cover_style'?[]:baseRows):[],error:null}).then(resolve,reject);}};}};
  const repo=compile('data/content-repository.ts',{'./supabase':{hasSupabaseConfig:true,supabase:db},'./fixtures':{people:[],posts:[],resources:[]},'./social-repository':{socialRepository:{counts:async()=>new Map()}},'./recommendation-repository':{recommendationRepository:{postIds:async()=>{calls.push({ranking:true});return ids;}}}}).contentRepository;
  return {calls,run:(latest=false)=>repo.listHomePosts({view,region:'city',accountId:id(1),latest})};
}
test('actual Home repository preserves ranking through mapping/media and never orders it by date again',async()=>{
  const f=contentFixture();assert.deepEqual((await f.run()).map(p=>p.id),[id(3),id(2)]);
  assert.ok(!f.calls.find(c=>c.table==='posts'&&c.fields!=='id, cover_style').order);
});
test('temporary latest reads the chronological feed once and leaves the original ranking available',async()=>{
  const f=contentFixture('recommended',[]);
  assert.equal((await f.run(true)).length,2);
  assert.ok(!f.calls.some(call=>call.ranking));
  assert.equal(f.calls.filter(call=>call.rpc==='community_feed_post_ids').length,1);
  assert.deepEqual(await f.run(),[]);
});
test('Following/Local keep legacy chronological reads, without preference/ranking calls',async()=>{
  for(const view of ['following','local']){const f=contentFixture(view);await f.run();assert.ok(!f.calls.some(c=>c.ranking));assert.ok(f.calls.some(c=>c.rpc==='community_feed_post_ids'));assert.ok(f.calls.find(c=>c.table==='posts').order);}
});
test('missing recommendation service uses legacy flow; an actual empty ranking does not invent sample results',async()=>{
  const missing=contentFixture('recommended',null);await missing.run();assert.ok(missing.calls.some(c=>c.rpc==='community_feed_post_ids'));
  const empty=contentFixture('recommended',[]);assert.deepEqual(await empty.run(),[]);assert.ok(!empty.calls.some(c=>c.table));
});
const turn=()=>new Promise(resolve=>setImmediate(resolve));
const nodes=value=>!value||typeof value!=='object'?[]:[value,...[value.props?.children].flat(Infinity).flatMap(nodes)];
const text=value=>typeof value==='string'?value:!value||typeof value!=='object'?'':[value.props?.children].flat(Infinity).map(text).join('');
function uiFixture({version='hybrid-v1',readTags=async()=>[{id:id(7),label:'Amazon'}],local=storage()}={}){
  let cursor=0;const state=[],effects=[];
  const hooks={useState(initial){const i=cursor++;if(!(i in state))state[i]=initial;return[state[i],next=>state[i]=typeof next==='function'?next(state[i]):next];},useEffect:fn=>effects.push(fn)};
  const Component=compile('components/recommendation-preferences.tsx',{react:hooks,'react/jsx-runtime':require('react/jsx-runtime'),'react-native':{View:'View',Pressable:'Pressable',useColorScheme: () => 'light', StyleSheet:{create:x=>x}},'@/constants/brand':{ Brand, byScheme },'@/data/community-repository':{communityRepository:{listTags:readTags}},'@/data/recommendation-repository':{recommendationRepository:{version:async()=>version}},'@/data/supabase-storage':{authStorage:local},'@/utils/focused-request':focused,'./social-icon':{SocialIcon:'Icon'},'./product-ui':{ErrorState:'ErrorState',LoadingState:'LoadingState'},'./themed-text':{ThemedText:'Text'}}).RecommendationPreferences;
  return {local,state,render(){cursor=0;effects.length=0;return Component({accountId:id(1)});},effect(){return effects.at(-1)();}};
}
test('actual preferences panel is optional, user-selected, account-local and 44pt',async()=>{
  const f=uiFixture();let tree=f.render();assert.ok(!text(tree).includes('Amazon'));
  nodes(tree).find(n=>n.props?.accessibilityLabel==='推荐偏好').props.onPress();tree=f.render();const stop=f.effect();await turn();tree=f.render();
  const chip=nodes(tree).find(n=>n.props?.accessibilityLabel==='偏好话题 Amazon');assert.ok(chip.props.style[0].minHeight>=44);chip.props.onPress();
  assert.deepEqual(preferences.readRecommendationPreferences(f.local,id(1)).tagIds,[id(7)]);
  nodes(f.render()).find(n=>n.props?.accessibilityLabel==='最新发布').props.onPress();assert.equal(preferences.readRecommendationPreferences(f.local,id(1)).mode,'latest');stop();
});
test('missing service is explicit and cannot enable an unavailable preference control',async()=>{
  const f=uiFixture({version:null});nodes(f.render()).find(n=>n.props?.accessibilityLabel==='推荐偏好').props.onPress();f.render();const stop=f.effect();await turn();const tree=f.render();
  assert.ok(text(tree).includes('暂未启用'));assert.equal(nodes(tree).find(n=>n.props?.accessibilityLabel==='综合推荐').props.disabled,true);stop();
  const failed=uiFixture({readTags:async()=>{throw Error('offline');}});nodes(failed.render()).find(n=>n.props?.accessibilityLabel==='推荐偏好').props.onPress();failed.render();const cancel=failed.effect();await turn();const errorTree=failed.render();assert.ok(nodes(errorTree).some(n=>n.type==='ErrorState'));assert.ok(!text(errorTree).includes('暂未启用'));cancel();
});
test('late preference loads cannot update a closed/disposed panel',async()=>{
  let resolve;const f=uiFixture({readTags:()=>new Promise(done=>resolve=done)});nodes(f.render()).find(n=>n.props?.accessibilityLabel==='推荐偏好').props.onPress();f.render();const stop=f.effect();await turn();stop();resolve([{id:id(7),label:'old'}]);await turn();assert.equal(f.state[2],null);
});
test('local save failure retains the selected UI and offers read-only reconciliation, not false success',async()=>{
  const f=uiFixture({local:{getItem:()=>null,setItem(){throw Error('quota');}}});nodes(f.render()).find(n=>n.props?.accessibilityLabel==='推荐偏好').props.onPress();f.render();const stop=f.effect();await turn();nodes(f.render()).find(n=>n.props?.accessibilityLabel==='偏好话题 Amazon').props.onPress();const tree=f.render();assert.ok(nodes(tree).find(n=>n.type==='ErrorState').props.message.includes('核对'));assert.equal(nodes(tree).find(n=>n.props?.accessibilityLabel==='偏好话题 Amazon').props.accessibilityState.checked,false);stop();
});
