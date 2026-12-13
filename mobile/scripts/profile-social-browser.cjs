// Actual ProfileSocialStats React/focus logic, local-only read boundaries.
const { createServer } = require('node:http');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ts = require('typescript'), root=resolve(__dirname,'..'), modules={};
function add(id,path,typed=false){const source=readFileSync(resolve(root,path),'utf8');modules[id]=typed?ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText:source;}
for(const [id,path] of [['react','react/cjs/react.development.js'],['react/jsx-runtime','react/cjs/react-jsx-runtime.development.js'],['react-dom','react-dom/cjs/react-dom.development.js'],['react-dom/client','react-dom/cjs/react-dom-client.development.js'],['scheduler','scheduler/cjs/scheduler.development.js']])add(id,'node_modules/'+path);
add('@/utils/focused-request','src/utils/focused-request.ts',true);
add('@/utils/profile-social','src/utils/profile-social.ts',true);
add('stats','src/components/profile-social-stats.tsx',true);
const harness=`
const React=require('react'),h=React.createElement,{createRoot}=require('react-dom/client');globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const root=createRoot(document.getElementById('screen')),Context=React.createContext({});
let model={viewer:'owner',profile:'one',focused:true,refreshKey:0},reads=0,checks=0;
let values={following:1,followers:2,receivedLikes:3},load=async()=>({available:true,counts:{...values}});
let saveLoad=async()=>({available:true,count:4});
mocks['expo-router']={useFocusEffect:callback=>{const focused=React.useContext(Context).focused;React.useEffect(()=>focused?callback():undefined,[callback,focused]);}};
mocks['react-native']={View:({children})=>h('div',null,children),Pressable:({children,onPress,accessibilityLabel})=>h('button',{onClick:onPress,'aria-label':accessibilityLabel},children),StyleSheet:{create:styles=>styles}};
mocks['@/components/themed-text']={ThemedText:({children,accessibilityLabel})=>h('span',{'aria-label':accessibilityLabel},children)};
mocks['@/data/social-repository']={socialRepository:{profileCounts:async id=>{reads++;return load(id);},receivedSaves:async()=>saveLoad()}};
const {ProfileSocialStats}=require('stats');
const text=()=>document.getElementById('screen').textContent;
function draw(){root.render(h(Context.Provider,{value:{...model}},h(ProfileSocialStats,{profileId:model.profile,viewerId:model.viewer,refreshKey:model.refreshKey})));}
async function step(fn){await React.act(async()=>{fn();await new Promise(resolve=>setTimeout(resolve,0));});}
function expect(value,label){if(!value)throw Error(label);checks++;const row=document.createElement('li');row.textContent='通过：'+label;document.getElementById('results').append(row);}
document.getElementById('run').onclick=async()=>{document.getElementById('run').disabled=true;try{
 await step(draw);expect(text()==='1关注2粉丝3获赞4被收藏','显示已确认关注、粉丝、帖子获赞和独立被收藏数');
 values={following:1,followers:3,receivedLikes:3};await step(()=>{model.refreshKey++;draw();});expect(text()==='1关注3粉丝3获赞4被收藏','主页关注确认后原地刷新统计，无需退出重进');
 await step(()=>{model.focused=false;draw();});values={following:0,followers:1,receivedLikes:2};await step(()=>{model.focused=true;draw();});expect(text()==='0关注1粉丝2获赞4被收藏','关注/点赞变化后返回重新读取最新总数');
 let finish;load=()=>new Promise(resolve=>{finish=resolve;});await step(()=>{model.focused=false;draw();});await step(()=>{model.focused=true;draw();});expect(text()==='—关注—粉丝—获赞4被收藏','读取等待不伪造零，另一统计独立可用');
 load=async()=>({available:true,counts:{following:4,followers:5,receivedLikes:6}});await step(()=>{model.viewer='second';model.profile='two';draw();});await step(()=>finish({available:true,counts:{following:99,followers:99,receivedLikes:99}}));expect(text()==='4关注5粉丝6获赞4被收藏','切换账户/主页隔离旧请求与迟到响应');
 load=async()=>({available:false,counts:null});await step(()=>{model.focused=false;draw();});await step(()=>{model.focused=true;draw();});expect(text().includes('—关注—粉丝—获赞')&&text().includes('待启用'),'服务未启用明确提示，不显示假数据');
 load=async()=>{throw Error('Local read failure');};await step(()=>{model.focused=false;draw();});await step(()=>{model.focused=true;draw();});expect(text().includes('加载失败')&&!text().includes('4关注'),'失败清掉未经确认的旧统计并允许只读重试');
 load=async()=>({available:true,counts:{following:0,followers:0,receivedLikes:0}});await step(()=>document.querySelector('#screen button').click());expect(text()==='0关注0粉丝0获赞4被收藏','主动重读后允许显示真实零');
 let finishSaves;saveLoad=()=>new Promise(resolve=>{finishSaves=resolve;});await step(()=>{model.refreshKey++;draw();});expect(text()==='0关注0粉丝0获赞—被收藏','被收藏等待独立显示未知，不阻断已确认获赞');
 saveLoad=async()=>({available:true,count:8});await step(()=>{model.viewer='third';draw();});await step(()=>finishSaves({available:true,count:99}));expect(text()==='0关注0粉丝0获赞8被收藏','被收藏迟到响应不泄露到新账户');
 saveLoad=async()=>{throw Error('Local saves read failure');};await step(()=>{model.refreshKey++;draw();});expect(text().includes('0关注0粉丝0获赞—被收藏')&&text().includes('加载失败'),'被收藏失败不清空其它已确认统计');
 saveLoad=async()=>({available:false,count:null});await step(()=>document.querySelector('#screen button').click());expect(text().includes('—被收藏')&&text().includes('被收藏统计待启用'),'缺收藏接口不伪造零或清空已有指标');
 saveLoad=async()=>({available:true,count:0});await step(()=>{model.refreshKey++;draw();});expect(text()==='0关注0粉丝0获赞0被收藏','真实被收藏零能明确展示');
 load=async()=>({available:true,counts:null});await step(()=>{model.viewer=null;draw();});expect(text()==='','不可见用户不泄露统计或沿用上个账户数据');
 document.getElementById('status').textContent='全部 '+checks+' 项社交统计组件检查通过（仅本机读边界模拟）';
}catch(error){document.getElementById('status').textContent='失败：'+error.message;}};
`;
// Resolve the same code-native palette as the actual app components.
modules['@/constants/brand'] = ts.transpileModule(readFileSync(resolve(root, 'src/constants/brand.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const bootstrap=`const process={env:{NODE_ENV:'development'}},mocks={},sources=${JSON.stringify(modules)},loaded={};function require(id){if(mocks[id])return mocks[id];if(loaded[id])return loaded[id].exports;if(!sources[id])throw Error('Missing '+id);const module={exports:{}};loaded[id]=module;new Function('module','exports','require','process',sources[id])(module,module.exports,require,process);return module.exports;}`;
const html='<!doctype html><meta charset="utf-8"><title>Profile social local QA</title><h1>关注、粉丝、获赞组件检查</h1><p>仅本机合成数据，不连接云端，不创建真实互动。</p><button id="run">运行检查</button><p id="status">等待检查</p><ol id="results"></ol><div id="screen"></div><script src="/fixture.js"></script>';
createServer((req,res)=>{res.setHeader('Cache-Control','no-store');if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);}else if(req.url==='/fixture.js'){res.setHeader('Content-Type','application/javascript');res.end(bootstrap+harness);}else{res.statusCode=404;res.end();}}).listen(0,'127.0.0.1',function(){console.log('Local profile social QA: http://127.0.0.1:'+this.address().port);});
