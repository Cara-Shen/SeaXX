// Actual AccountNumber React component and focus cancellation, local read mocks only.
const { createServer } = require('node:http');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ts = require('typescript'), root = resolve(__dirname, '..'), modules = {};
function add(id, path, typed = false) {
  const source = readFileSync(resolve(root, path), 'utf8');
  modules[id] = typed ? ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText : source;
}
for (const [id, path] of [['react','react/cjs/react.development.js'],['react/jsx-runtime','react/cjs/react-jsx-runtime.development.js'],['react-dom','react-dom/cjs/react-dom.development.js'],['react-dom/client','react-dom/cjs/react-dom-client.development.js'],['scheduler','scheduler/cjs/scheduler.development.js']]) add(id, 'node_modules/'+path);
add('@/utils/focused-request','src/utils/focused-request.ts',true);
add('account-number','src/components/account-number.tsx',true);
const harness = `
const React=require('react'),h=React.createElement,{createRoot}=require('react-dom/client');
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const root=createRoot(document.getElementById('screen')),Context=React.createContext({});
let model={viewer:'owner',profile:'first',focused:true},reads=0,checks=0;
let load=async id=>id==='first'?'0000001':'0000002';
mocks['expo-router']={useFocusEffect:callback=>{const focused=React.useContext(Context).focused;React.useEffect(()=>focused?callback():undefined,[focused,callback]);}};
mocks['react-native']={Pressable:({onPress,children,accessibilityLabel})=>h('button',{onClick:onPress,'aria-label':accessibilityLabel},children)};
mocks['@/components/themed-text']={ThemedText:({children})=>h('span',null,children)};
mocks['@/data/account-number-repository']={accountNumberRepository:{get:async id=>{reads++;return load(id);}}};
const {AccountNumber}=require('account-number');
function draw(){root.render(h(Context.Provider,{value:{...model}},h(AccountNumber,{profileId:model.profile,viewerId:model.viewer})));}
async function step(fn){await React.act(async()=>{fn();await new Promise(resolve=>setTimeout(resolve,0));});}
const text=()=>document.getElementById('screen').textContent;
function expect(condition,label){if(!condition)throw Error(label);checks++;const row=document.createElement('li');row.textContent='通过：'+label;document.getElementById('results').append(row);}
document.getElementById('run').onclick=async()=>{document.getElementById('run').disabled=true;try{
 await step(draw);expect(text()==='账号号码：0000001','七位号码保留前导零，独立于名称显示');
 const beforeBlur=reads;await step(()=>{model.focused=false;draw();});expect(reads===beforeBlur,'离开页面不新增读取');
 load=async()=>{throw Error('Local read failure');};await step(()=>{model.focused=true;draw();});expect(text().includes('读取失败')&&!text().includes('0000001'),'读取失败不伪造身份或保留旧号码');
 load=async()=> '0000002';await step(()=>document.querySelector('#screen button').click());expect(text()==='账号号码：0000002','主动重试仅重新读取');
 let finish;load=()=>new Promise(resolve=>{finish=resolve;});await step(()=>{model.focused=false;draw();});await step(()=>{model.focused=true;draw();});expect(text()==='','等待新读取时清空旧号码');
 load=async()=> '0000003';await step(()=>{model.profile='second';model.viewer='second-owner';draw();});expect(text()==='账号号码：0000003','切换账户和主页使用新作用域');
 await step(()=>finish('9999999'));expect(text()==='账号号码：0000003','旧账户迟到响应不覆盖新身份');
 load=async()=> null;await step(()=>{model.viewer=null;draw();});expect(text()==='','切换访客/无权限或未启用时不显示上一身份号码');
 document.getElementById('status').textContent='全部 '+checks+' 项号码组件检查通过（仅本机边界模拟）';
}catch(error){document.getElementById('status').textContent='失败：'+error.message;}};
`;
// Resolve the same code-native palette as the actual app components.
modules['@/constants/brand'] = ts.transpileModule(readFileSync(resolve(root, 'src/constants/brand.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const bootstrap=`const process={env:{NODE_ENV:'development'}},mocks={},sources=${JSON.stringify(modules)},loaded={};function require(id){if(mocks[id])return mocks[id];if(loaded[id])return loaded[id].exports;if(!sources[id])throw Error('Missing '+id);const module={exports:{}};loaded[id]=module;new Function('module','exports','require','process',sources[id])(module,module.exports,require,process);return module.exports;}`;
const html='<!doctype html><meta charset="utf-8"><title>Account number local QA</title><h1>账号号码组件检查</h1><p>仅本机合成数据，不连接云端。</p><button id="run">运行检查</button><p id="status">等待检查</p><ol id="results"></ol><div id="screen"></div><script src="/fixture.js"></script>';
createServer((req,res)=>{res.setHeader('Cache-Control','no-store');if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);}else if(req.url==='/fixture.js'){res.setHeader('Content-Type','application/javascript');res.end(bootstrap+harness);}else{res.statusCode=404;res.end();}}).listen(0,'127.0.0.1',function(){console.log('Local account number QA: http://127.0.0.1:'+this.address().port);});
