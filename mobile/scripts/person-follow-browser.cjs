// Actual PersonFollowButton React/focus logic; synthetic local-only transport.
const { createServer } = require('node:http');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ts = require('typescript'), root=resolve(__dirname,'..'), modules={};
function add(id,path,typed=false){const source=readFileSync(resolve(root,path),'utf8');modules[id]=typed?ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText:source;}
for(const [id,path] of [['react','react/cjs/react.development.js'],['react/jsx-runtime','react/cjs/react-jsx-runtime.development.js'],['react-dom','react-dom/cjs/react-dom.development.js'],['react-dom/client','react-dom/cjs/react-dom-client.development.js'],['scheduler','scheduler/cjs/scheduler.development.js']])add(id,'node_modules/'+path);
add('@/utils/focused-request','src/utils/focused-request.ts',true);
add('@/utils/post-interactions','src/utils/post-interactions.ts',true);
add('follow','src/components/person-follow-button.tsx',true);
const harness=`
const React=require('react'),h=React.createElement,{createRoot}=require('react-dom/client');globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const root=createRoot(document.getElementById('screen')),Context=React.createContext({});
let model={account:'owner',profile:'peer',focused:true},checks=0,reads=0,writes=[],routes=[],notifications=0;
let following=false,load=async()=>({available:true,following}),write=async(kind,id,desired)=>{following=desired;return desired;};
mocks['expo-router']={router:{push:route=>routes.push(route)},useFocusEffect:callback=>{const focused=React.useContext(Context).focused;React.useEffect(()=>focused?callback():undefined,[callback,focused]);}};
mocks['react-native']={View:({children})=>h('div',null,children),Pressable:({children,onPress,disabled,accessibilityLabel,accessibilityState})=>h('button',{onClick:onPress,disabled,'aria-label':accessibilityLabel,'aria-pressed':accessibilityState?.selected,'aria-busy':accessibilityState?.busy},children),StyleSheet:{create:styles=>styles}};
mocks['@/components/themed-text']={ThemedText:({children})=>h('span',null,children)};
mocks['@/data/social-repository']={socialRepository:{readFollowing:async(id,account)=>{reads++;return load(id,account);},set:async(...args)=>{writes.push(args);return write(...args);}}};
const {PersonFollowButton}=require('follow');
const text=()=>document.getElementById('screen').textContent,button=()=>document.querySelector('#screen button');
function draw(){root.render(h(Context.Provider,{value:{...model}},h(PersonFollowButton,{profileId:model.profile,accountId:model.account,name:'同行',onConfirmed:()=>notifications++})));}
async function step(fn){await React.act(async()=>{fn();await new Promise(resolve=>setTimeout(resolve,0));});}
async function refocus(){await step(()=>{model.focused=false;draw();});await step(()=>{model.focused=true;draw();});}
function expect(value,label){if(!value)throw Error(label);checks++;const row=document.createElement('li');row.textContent='通过：'+label;document.getElementById('results').append(row);}
document.getElementById('run').onclick=async()=>{document.getElementById('run').disabled=true;try{
 await step(draw);expect(text()==='关注'&&!button().disabled&&writes.length===0,'打开主页只读准确状态，不自动关注');
 await step(()=>button().click());expect(text()==='已关注'&&writes.length===1&&writes[0].join('|')==='follow|peer|true'&&notifications===1,'关注复用现有接口并读回确认，通知统计刷新');
 await step(()=>button().click());expect(text()==='关注'&&writes.length===2&&writes[1][2]===false,'取消关注提交明确目标状态并读回');
 let finish;write=()=>new Promise(resolve=>{finish=()=>{following=true;resolve(true);};});await step(()=>{button().click();button().click();});expect(writes.length===3&&button().disabled&&text()==='处理中…','快速连点只写一次，等待时不伪装已关注');
 await step(()=>finish());expect(text()==='已关注'&&!button().disabled,'确认完成才显示已关注并解锁');
 write=async()=>{throw Error('Synthetic uncertain response');};await step(()=>button().click());expect(button().disabled&&text().includes('结果尚未确认'),'不确定写入禁止重复切换并提示核对');
 const beforeRetry=writes.length;following=false;await step(()=>document.querySelector('[aria-label="重新加载关注状态"]').click());expect(writes.length===beforeRetry&&!button().disabled&&text()==='关注','重新加载只读，不重发不确定写入');
 following=true;await refocus();expect(text()==='已关注','从帖子等页面返回会重读关注状态');
 let late;load=()=>new Promise(resolve=>{late=resolve;});await refocus();expect(button().disabled,'未确认读取不允许改动');
 load=async()=>({available:true,following:false});await step(()=>{model.account='second';model.profile='another';draw();});await step(()=>late({available:true,following:true}));expect(text()==='关注'&&!button().disabled,'账户/目标切换隔离旧请求及迟到状态');
 load=async()=>({available:false,following:false});await refocus();expect(button().disabled&&text().includes('暂未启用'),'缺失后台明确不可用，不冒充可操作');
 load=async()=>{throw Error('Synthetic read failure');};await refocus();expect(button().disabled&&text().includes('状态未确认'),'读取失败不展示旧的已关注状态');
 const beforeGuest=writes.length;await step(()=>{model.account=undefined;draw();});await step(()=>button().click());expect(routes.join('|')==='/sign-in'&&writes.length===beforeGuest,'访客点击进入登录，不写关注');
 const beforeSelf=reads;await step(()=>{model.account=model.profile;draw();});expect(text()===''&&reads===beforeSelf,'本人主页不显示自关注或产生查询');
 // A disposed write may finish on the server, but cannot notify a different account.
 load=async()=>({available:true,following:false});await step(()=>{model.account='owner';model.profile='peer';draw();});let disposeFinish;write=()=>new Promise(resolve=>{disposeFinish=resolve;});await step(()=>button().click());const beforeDispose=notifications;
 await step(()=>{model.account='new-owner';draw();});await step(()=>disposeFinish(true));expect(text()==='关注'&&notifications===beforeDispose,'账户离开后旧写入不更新新账户或统计');
 document.getElementById('status').textContent='全部 '+checks+' 项用户主页关注检查通过（本机模拟，无云端互动）';
}catch(error){document.getElementById('status').textContent='失败：'+error.message;}};
`;
// Resolve the same code-native palette as the actual app components.
modules['@/constants/brand'] = ts.transpileModule(readFileSync(resolve(root, 'src/constants/brand.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const bootstrap=`const process={env:{NODE_ENV:'development'}},mocks={},sources=${JSON.stringify(modules)},loaded={};function require(id){if(mocks[id])return mocks[id];if(loaded[id])return loaded[id].exports;if(!sources[id])throw Error('Missing '+id);const module={exports:{}};loaded[id]=module;new Function('module','exports','require','process',sources[id])(module,module.exports,require,process);return module.exports;}`;
const html='<!doctype html><meta charset="utf-8"><title>Person follow local QA</title><h1>用户主页关注检查</h1><p>仅本机合成数据，不连接云端，不创建真实关注。</p><button id="run">运行检查</button><p id="status">等待检查</p><ol id="results"></ol><div id="screen"></div><script src="/fixture.js"></script>';
createServer((req,res)=>{res.setHeader('Cache-Control','no-store');if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);}else if(req.url==='/fixture.js'){res.setHeader('Content-Type','application/javascript');res.end(bootstrap+harness);}else{res.statusCode=404;res.end();}}).listen(0,'127.0.0.1',function(){console.log('Local Person follow QA: http://127.0.0.1:'+this.address().port);});
