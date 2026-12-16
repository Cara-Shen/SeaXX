// Actual Home like hook/card/React, local-only repository and native boundaries.
// No Supabase, real accounts, posts or mutations. Node 24, open printed URL.
const { createServer } = require('node:http');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ts = require('typescript');
const root = resolve(__dirname, '..'), modules = {};
function add(id, path, typescript = false) {
  const source = readFileSync(resolve(root, path), 'utf8');
  modules[id] = typescript ? ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  } }).outputText : source;
}
for (const [id, file] of [['react','react/cjs/react.development.js'],['react/jsx-runtime','react/cjs/react-jsx-runtime.development.js'],['react-dom','react-dom/cjs/react-dom.development.js'],['react-dom/client','react-dom/cjs/react-dom-client.development.js'],['scheduler','scheduler/cjs/scheduler.development.js']]) add(id, 'node_modules/'+file);
for (const name of ['post-interactions','focused-request']) add('@/utils/'+name,'src/utils/'+name+'.ts',true);
add('home-likes','src/hooks/use-home-likes.ts',true);
add('home-card','src/components/home-feed-card.tsx',true);
const harness = `
const React=require('react'),h=React.createElement,{createRoot}=require('react-dom/client');
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const root=createRoot(document.getElementById('screen')),Context=React.createContext(null);
let model={account:'owner',focused:true},routes=[],writes=0,reads=0,checks=0;
const posts=[{id:'one',title:'本机第一条',author:'本机作者',authorId:'author',excerpt:'本机内容',topic:'经营',likeCount:2},{id:'two',title:'本机第二条',author:'本机作者',authorId:'author',excerpt:'本机内容',topic:'经营',likeCount:0}];
let ledger=new Map([['one',{liked:false,count:2}],['two',{liked:false,count:0}]]);
let read=async ids=>new Map(ids.filter(id=>ledger.has(id)).map(id=>[id,{...ledger.get(id)}]));
let write=async(id,desired)=>ledger.set(id,{liked:desired,count:desired?99:2});
const view=({children})=>h('div',null,children),text=({children})=>h('span',null,children);
const press=({children,onPress,disabled,accessibilityLabel,accessibilityRole,accessibilityState})=>h('button',{onClick:onPress,disabled,'aria-label':accessibilityLabel,role:accessibilityRole==='link'?'link':undefined,'aria-pressed':accessibilityRole==='button'?accessibilityState?.selected:undefined,'aria-busy':accessibilityState?.busy},children);
mocks['react-native']={useColorScheme:()=> 'light',View:view,Pressable:press,StyleSheet:{create:value=>value}};
mocks['expo-router']={router:{push:route=>routes.push(route)},useFocusEffect:callback=>{const focused=React.useContext(Context).focused;React.useEffect(()=>focused?callback():undefined,[callback,focused]);}};
mocks['@/data/social-repository']={SOCIAL_UNAVAILABLE:'服务待启用',socialRepository:{feedLikes:async(ids,account)=>{reads++;return read(ids,account);},set:async(kind,id,desired)=>{if(kind!=='like')throw Error('Unexpected write');writes++;await write(id,desired);return desired;}}};
mocks['@/utils/post-presentation']={postLabels:()=>[]};
mocks['./product-ui']={PostCover:({title})=>h('span',null,title)};
mocks['./home-post-cover']={HomePostCover:({post})=>h('span',null,post.title)};
mocks['@/utils/profile-social']={socialCountLabel:value=>String(value)};
mocks['./themed-text']={ThemedText:text};mocks['./user-avatar']={UserAvatar:()=>null};
mocks['./post-text']={PostText:({text})=>h('span',null,text),PostHashtags:()=>null};
mocks['./social-icon']={SocialIcon:({name})=>h('span',{'data-icon':name})};
const {useHomeLikes}=require('home-likes'),{HomeFeedCard}=require('home-card');
function Home(){const {account}=React.useContext(Context),likes=useHomeLikes(posts,account);return h(React.Fragment,null,likes.error?h('div',null,likes.error,h('button',{onClick:likes.retry},'重读点赞状态')):null,...posts.map(post=>h(HomeFeedCard,{key:post.id,compact:true,post,like:likes.states.get(post.id),likePending:likes.pendingId===post.id,likeDisabled:!!account&&(!likes.ready||!!likes.pendingId||!likes.states.has(post.id)),onLike:()=>likes.toggle(post.id)})));}
function draw(){root.render(h(Context.Provider,{value:{...model}},h(Home,{key:model.account??'guest'})));}
const settle=()=>new Promise(resolve=>setTimeout(resolve,0));
async function step(action){await React.act(async()=>{action();await settle();});}
function button(label){return document.querySelector('#screen button[aria-label="'+label+'"]');}
function like(){return button('点赞：本机第一条')??button('取消点赞：本机第一条');}
function retry(){return [...document.querySelectorAll('#screen button')].find(e=>e.textContent==='重读点赞状态');}
function expect(condition,label){if(!condition)throw Error(label);checks++;const e=document.createElement('li');e.textContent='通过：'+label;document.getElementById('results').append(e);}
document.getElementById('run').onclick=async()=>{
 document.getElementById('run').disabled=true;
 try{
  await step(draw);expect(reads===1&&!like().disabled&&like().textContent==='2','两张卡一次批量读取，爱心是独立按钮');
  let finish;write=(id,desired)=>new Promise(resolve=>{finish=()=>{ledger.set(id,{liked:desired,count:99});resolve();};});
  await step(()=>{like().click();like().click();});
  expect(writes===1&&like().disabled&&like().getAttribute('aria-pressed')==='false'&&like().getAttribute('aria-busy')==='true'&&like().textContent==='2'&&routes.length===0,'直接点赞不跳详情；连续点击只发一次且不提前选中');
  await step(finish);expect(like().getAttribute('aria-pressed')==='true'&&like().textContent==='99'&&like().querySelector('[data-icon="heartFilled"]'),'选中和总数只使用确认读回值，不自行加一');
  write=async(id,desired)=>ledger.set(id,{liked:desired,count:2});await step(()=>like().click());
  expect(writes===2&&like().getAttribute('aria-pressed')==='false'&&like().textContent==='2','再次点击可取消，确认后恢复空心');
  write=async()=>{throw Error('本机模拟响应丢失');};await step(()=>like().click());
  expect(writes===3&&like().disabled&&like().getAttribute('aria-pressed')==='false'&&retry(),'失败不伪造成功，核对前禁止重复写入');
  ledger.set('one',{liked:true,count:7});await step(()=>retry().click());
  expect(writes===3&&!like().disabled&&like().getAttribute('aria-pressed')==='true'&&like().textContent==='7','重试只读真实状态，不自动重发');
  await step(()=>{model.focused=false;draw();});ledger.set('one',{liked:false,count:6});await step(()=>{model.focused=true;draw();});
  expect(like().getAttribute('aria-pressed')==='false'&&like().textContent==='6','从详情返回重新批量同步，保留外部变更');
  const before=reads;write=(id,desired)=>new Promise(resolve=>{finish=()=>{ledger.set(id,{liked:desired,count:8});resolve();};});await step(()=>like().click());
  await step(()=>{model.focused=false;draw();});await step(()=>{model.focused=true;draw();});
  expect(reads===before,'写入未结束时，返回读取等待而非取旧状态');
  await step(finish);expect(like().textContent==='8'&&like().getAttribute('aria-pressed')==='true','写入完成后返回读取得到最终状态');
  write=(id,desired)=>new Promise(resolve=>{finish=()=>{ledger.set(id,{liked:desired,count:9});resolve();};});await step(()=>like().click());
  read=async ids=>new Map(ids.map(id=>[id,{liked:false,count:4}]));await step(()=>{model.account='second';draw();});await step(finish);
  expect(like().getAttribute('aria-pressed')==='false'&&like().textContent==='4','更换账户后旧请求不污染新账户卡片');
  await step(()=>{model.account=null;draw();});const guestWrites=writes;await step(()=>like().click());
  expect(writes===guestWrites&&routes.at(-1)==='/sign-in','访客点赞只打开登录，不创建记录');
  await step(()=>button('打开帖子：本机第一条').click());await step(()=>button('查看本机作者的主页').click());
  expect(routes.at(-2).params.id==='one'&&routes.at(-1).params.id==='author','图片和作者仍分别进入详情与主页');
  read=async()=>null;await step(()=>{model.account='owner';draw();});
  expect(like().disabled&&retry(),'服务缺失明确提示，不模拟持久化');
  read=async()=>new Map([['one',{liked:false,count:3}]]);await step(()=>retry().click());
  expect(!like().disabled&&button('点赞：本机第二条').disabled,'缺失总数的卡片不伪造零或开放写入');
  document.getElementById('status').textContent='全部 '+checks+' 项首页点赞检查通过（实际 hook/card，隔离本机模拟，非云端/真机验收）';
 }catch(error){document.getElementById('status').textContent='失败：'+error.message;}
};
`;
// Resolve the same code-native palette as the actual app components.
modules['@/constants/brand'] = ts.transpileModule(readFileSync(resolve(root, 'src/constants/brand.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const bootstrap=`const process={env:{NODE_ENV:'development'}},mocks={},sources=${JSON.stringify(modules)},loaded={};function require(id){if(mocks[id])return mocks[id];if(loaded[id])return loaded[id].exports;if(!sources[id])throw Error('Missing '+id);const module={exports:{}};loaded[id]=module;new Function('module','exports','require','process',sources[id])(module,module.exports,require,process);return module.exports;}`;
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Home likes — local QA</title><style>body{font:16px system-ui;max-width:850px;margin:24px auto}button{padding:12px;margin:4px}li{margin:8px}#screen{padding:16px;border:1px solid #ddd}</style><h1>首页直接点赞回归</h1><p>仅本机合成数据；不连接 Supabase。</p><button id="run">运行组件检查</button><p id="status">等待检查</p><ol id="results"></ol><div id="screen"></div><script src="/fixture.js"></script></html>`;
createServer((req,res)=>{res.setHeader('Cache-Control','no-store');if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);}else if(req.url==='/fixture.js'){res.setHeader('Content-Type','application/javascript; charset=utf-8');res.end(bootstrap+harness);}else{res.statusCode=404;res.end();}}).listen(0,'127.0.0.1',function(){console.log('Local Home Like QA: http://127.0.0.1:'+this.address().port);});
