// Real Profile/unsaved-dialog React code; native/auth/repository boundaries are
// local mocks. Never loads Supabase or uses a real account, picker or upload.
// Node 24: run from mobile/, open the printed loopback URL, Run checks.
const { createServer } = require('node:http');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ts = require('typescript');
const babel = require('@babel/core');
const root = resolve(__dirname, '..'), modules = {};
function add(id, path, typescript = false) {
  let source = readFileSync(resolve(root, path), 'utf8');
  if (id==='activity-screen'||id==='@/components/activity-shortcuts') source=babel.transformSync(source,{filename:resolve(root,path),configFile:false,babelrc:false,presets:['babel-preset-expo'],caller:{name:'metro',platform:'ios',supportsStaticESM:true,supportsReactCompiler:true,isDev:true}}).code;
  modules[id] = typescript ? ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  } }).outputText : source;
}
add('react', 'node_modules/react/cjs/react.development.js');
add('react/jsx-runtime', 'node_modules/react/cjs/react-jsx-runtime.development.js');
add('react-dom', 'node_modules/react-dom/cjs/react-dom.development.js');
add('react-dom/client', 'node_modules/react-dom/cjs/react-dom-client.development.js');
add('scheduler', 'node_modules/scheduler/cjs/scheduler.development.js');
for (const name of ['profile-edit', 'focused-request', 'display-name', 'profile-role']) add('@/utils/' + name, 'src/utils/' + name + '.ts', true);
add('@/components/profile-role-picker', 'src/components/profile-role-picker.tsx', true);
add('@/utils/avatar-presets', 'src/utils/avatar-presets.ts', true);
add('@/components/avatar-preset-picker', 'src/components/avatar-preset-picker.tsx', true);
add('@/hooks/use-web-unsaved-warning', 'src/hooks/use-web-unsaved-warning.ts', true);
add('@/components/unsaved-changes-dialog', 'src/components/unsaved-changes-dialog.tsx', true);
add('profile-screen', 'src/app/(tabs)/profile.tsx', true);
add('@/components/profile-account', 'src/components/profile-account.tsx', true);
add('settings-screen', 'src/app/settings.tsx', true);


add('react/compiler-runtime', 'node_modules/react/cjs/react-compiler-runtime.development.js');
for(const name of ['asyncToGenerator','slicedToArray'])add('@babel/runtime/helpers/'+name,'node_modules/@babel/runtime/helpers/'+name+'.js');
for(const name of ['arrayWithHoles','iterableToArrayLimit','unsupportedIterableToArray','nonIterableRest','arrayLikeToArray'])add('./'+name+'.js','node_modules/@babel/runtime/helpers/'+name+'.js');
add('@/components/activity-shortcuts','src/components/activity-shortcuts.tsx',true);
add('activity-screen','src/app/activity/[category].tsx',true);

const harness = String.raw`
mocks['@/components/recommendation-preferences']={RecommendationPreferences:()=>null}; // Tested independently.
const React=require('react'),h=React.createElement;window.IS_REACT_ACT_ENVIRONMENT=true;
const model={owner:'owner',category:'appreciation',screen:'shortcuts',focused:true};
const Context=React.createContext(model),root=require('react-dom/client').createRoot(document.getElementById('screen'));
let routes=[],reads=0,summaryFail=false,listFail=false,missing=false,deferred=null,checks=0;
const postId='51111111-1111-4111-8111-111111111111';
const row=(key,kind='post_save')=>({item_key:key,category:model.category,kind,post_id:kind==='follow'?null:postId,comment_id:null,title:kind==='follow'?null:'本机公开帖',body:kind==='reply'?'回复正文':null,actor_name:kind==='reply'?'公开作者':null,quantity:2,occurred_at:'2026-10-15T10:00:00Z'});
const view=({children})=>h('div',null,children);
const text=({children})=>h('span',null,children);
const press=({children,onPress,disabled,accessibilityLabel})=>h('button',{'aria-label':accessibilityLabel,onClick:onPress,disabled},children);
mocks['react-native']={View:view,ScrollView:view,Pressable:press,StyleSheet:{create:x=>x}};
mocks['react-native-safe-area-context']={SafeAreaView:view};
mocks['./themed-text']={ThemedText:text};mocks['@/components/themed-text']=mocks['./themed-text'];
mocks['./social-icon']={SocialIcon:()=>null};mocks['@/components/social-icon']=mocks['./social-icon'];
mocks['expo-router']={useLocalSearchParams:()=>({category:React.useContext(Context).category}),useFocusEffect:callback=>{const {focused}=React.useContext(Context);React.useEffect(()=>focused?callback():undefined,[callback,focused]);},router:{push:route=>routes.push(route),canGoBack:()=>false,replace:route=>routes.push(route)}};
mocks['@/auth/auth-context']={useAuth:()=>({session:React.useContext(Context).owner?{user:{id:model.owner}}:null,isLoading:false})};
mocks['@/components/product-ui']={MobileTopBar:({title,onBack})=>h('header',null,h('button',{onClick:onBack},'返回'),title),LoadingState:()=>h('p',null,'正在加载'),EmptyState:({title})=>h('p',null,title),ErrorState:({message,onRetry})=>h('div',null,message,h('button',{onClick:onRetry},'重试'))};
mocks['@/data/activity-repository']={activityCategory:value=>['appreciation','followers','discussion'].includes(value)?value:null,activityRepository:{
 summary:async()=>{if(summaryFail)throw Error('Mock');return missing?null:{appreciation:'2026-10-15T10:00:00Z'};},
 list:async(category,cursor)=>{reads++;if(deferred)return new Promise(resolve=>{deferred.resolve=resolve;});if(listFail)throw Error('Mock');if(missing)return null;if(model.owner==='second')return [];if(category==='followers')return [row('followers','follow')];if(category==='discussion')return [row('reply','reply')];return cursor?[row('p29'),row('p30')]:Array.from({length:30},(_,i)=>row('p'+i));}
}};
const Shortcuts=require('@/components/activity-shortcuts').ActivityShortcuts,Screen=require('activity-screen').default;
const settle=()=>new Promise(resolve=>setTimeout(resolve,0));
async function step(fn){await React.act(async()=>{fn();await settle();await settle();});}
function draw(){root.render(h(Context.Provider,{value:{...model}},model.screen==='shortcuts'?h(Shortcuts,{key:model.owner}):h(Screen)));}
function button(label){return [...document.querySelectorAll('#screen button')].find(e=>e.getAttribute('aria-label')===label||e.textContent.trim()===label);}
function body(){return document.getElementById('screen').textContent;}
function expect(ok,label){if(!ok)throw Error(label);checks++;const li=document.createElement('li');li.textContent='通过：'+label;document.getElementById('results').append(li);}
document.getElementById('run').onclick=async()=>{try{
 await step(draw);expect(button('赞和收藏')&&button('新增关注')&&button('评论与回复')&&!body().includes('未读'),'三类真实入口不冒充未读');
 await step(()=>button('赞和收藏').click());expect(routes[0].params.category==='appreciation','入口携带正确分类');
 summaryFail=true;await step(()=>{model.focused=false;draw();});await step(()=>{model.focused=true;draw();});expect(body().includes('加载失败'),'摘要失败不伪装空记录');
 summaryFail=false;await step(()=>button('互动提醒加载失败，点此重试').click());expect(!body().includes('加载失败'),'编译后的焦点重试真正重新读取');
 await step(()=>{model.screen='list';draw();});expect(document.querySelectorAll('[aria-label="查看互动所在帖子"]').length===30&&body().includes('被收藏 2 次'),'真实列表有界分页及匿名数量');
 await step(()=>button('查看互动所在帖子').click());expect(routes.at(-1).params.id===postId,'互动打开当前原帖，不伪造评论锚点');
 await step(()=>{button('查看更早记录').click();button('查看更早记录')?.click();});expect(document.querySelectorAll('[aria-label="查看互动所在帖子"]').length===31,'更多去重、同步单飞，非同步行不重复');
 await step(()=>{model.category='followers';draw();});expect(body().includes('2 位用户关注了你')&&!button('查看互动所在帖子'),'关注汇总匿名不构造用户名单');
 await step(()=>{model.category='discussion';draw();});expect(body().includes('公开作者回复了你')&&body().includes('回复正文'),'当前可见回复保留原帖入口');
 deferred={};await step(()=>{model.category='appreciation';draw();});const old=deferred;deferred=null;
 await step(()=>{model.owner='second';draw();});await step(()=>old.resolve([row('late')]));expect(body().includes('暂时没有互动')&&!body().includes('本机公开帖'),'换账号忽略旧请求，不带出他人记录');
 missing=true;await step(()=>{model.focused=false;draw();});await step(()=>{model.focused=true;draw();});expect(body().includes('互动提醒待启用')&&!body().includes('暂时没有互动'),'未启用区别于真实空记录');
 missing=false;listFail=true;await step(()=>{model.focused=false;draw();});await step(()=>{model.focused=true;draw();});expect(body().includes('加载失败'),'读取失败有重试');
 listFail=false;await step(()=>button('重试').click());expect(body().includes('暂时没有互动'),'详情主动重试恢复');
 await step(()=>{model.owner=null;draw();});expect(body().includes('登录后查看互动')&&!body().includes('本机公开帖'),'访客无私人互动');
 document.getElementById('status').textContent='全部 '+checks+' 项互动组件检查通过（本机边界模拟）';
}catch(error){document.getElementById('status').textContent='失败：'+error.message;}};
`;

// Resolve the same code-native palette as the actual app components.
modules['@/constants/brand'] = ts.transpileModule(readFileSync(resolve(root, 'src/constants/brand.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const bootstrap = `const process={env:{NODE_ENV:'development'}};const mocks={};const sources=${JSON.stringify(modules)};const loaded={};function require(id){if(mocks[id])return mocks[id];if(loaded[id])return loaded[id].exports;if(!sources[id])throw Error('Fixture module missing: '+id);const module={exports:{}};loaded[id]=module;new Function('module','exports','require','process',sources[id])(module,module.exports,require,process);return module.exports;}`;
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Activity inbox — local QA</title><style>body{font:16px system-ui;max-width:850px;margin:24px auto;color:#182333}button,textarea{margin:6px;padding:10px}label{display:block}#screen{border:1px solid #ddd;padding:12px}li{margin:8px}</style><h1>互动入口与详情组件回归</h1><p>仅本机合成数据；不连接 Supabase，不修改真实账户。</p><button id="run">运行组件检查</button><p id="status">等待检查</p><ol id="results"></ol><div id="screen"></div><script src="/fixture.js"></script></html>`;
createServer((req,res)=>{
 res.setHeader('Cache-Control','no-store');
 if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);}
 else if(req.url==='/fixture.js'){res.setHeader('Content-Type','application/javascript; charset=utf-8');res.end(bootstrap+harness);}
 else{res.statusCode=404;res.end();}
}).listen(0,'127.0.0.1',function(){console.log('Local Activity QA: http://127.0.0.1:'+this.address().port);});
