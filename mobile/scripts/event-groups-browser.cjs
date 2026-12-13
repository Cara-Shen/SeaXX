// Actual EventChat React screen, local-only native/Auth/router/transport boundaries.
// No Supabase configuration or account/session is loaded. Node 24, then Run checks.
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
add('react', 'node_modules/react/cjs/react.development.js');
add('react/jsx-runtime', 'node_modules/react/cjs/react-jsx-runtime.development.js');
add('react-dom', 'node_modules/react-dom/cjs/react-dom.development.js');
add('react-dom/client', 'node_modules/react-dom/cjs/react-dom-client.development.js');
add('scheduler', 'node_modules/scheduler/cjs/scheduler.development.js');
for (const name of ['direct-messaging', 'post-interactions', 'event-groups', 'display-name', 'conversation-inbox']) add('@/utils/' + name, 'src/utils/' + name + '.ts', true);
add('./direct-messaging.ts', 'src/utils/direct-messaging.ts', true);
add('group-screen', 'src/app/event-chat/[id].tsx', true);
const harness = `
const React = require('react'), h = React.createElement, {createRoot} = require('react-dom/client');
mocks['@/data/conversation-repository']={conversationRepository:{subscribe:()=>()=>{}}};
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const root = createRoot(document.getElementById('screen')), Context = React.createContext('organizer');
const eventId = 'e2000000-0000-4000-8000-000000000001';
let owner='organizer', enabled=false, membership={}, history=[], sends=[], mutations=[], refresh=()=>{}, failSend=false, token=0, finish,cleared=0;
const view=({children})=>h('div',null,children), text=({children})=>h('span',null,children);
const press=({children,onPress,disabled,accessibilityLabel})=>h('button',{onClick:onPress,disabled,'aria-label':accessibilityLabel},children);
const input=({value,onChangeText,editable,accessibilityLabel,placeholder,multiline})=>h(multiline?'textarea':'input',{value,onChange:e=>onChangeText(e.target.value),disabled:editable===false,'aria-label':accessibilityLabel,placeholder});
const appState={currentState:'active',addEventListener:()=>({remove(){}})};
function List({data,renderItem,ListFooterComponent,ListEmptyComponent,onViewableItemsChanged}) {
 React.useEffect(()=>{onViewableItemsChanged({viewableItems:data.map(item=>({item,isViewable:true}))});},[data,onViewableItemsChanged]);
 return h('div',null,data.map(item=>h(React.Fragment,{key:item.id},renderItem({item}))),!data.length?ListEmptyComponent:null,ListFooterComponent);
}
mocks['react-native']={View:view,ScrollView:view,KeyboardAvoidingView:view,FlatList:List,TextInput:input,Pressable:press,AppState:appState,Platform:{OS:'web'},StyleSheet:{create:x=>x,hairlineWidth:1}};
mocks['react-native-safe-area-context']={SafeAreaView:view};
mocks['expo-router']={useLocalSearchParams:()=>({id:eventId}),useFocusEffect:cb=>React.useEffect(cb,[cb]),router:{canGoBack:()=>false,replace:()=>{},push:()=>{}}};
mocks['@/auth/auth-context']={useAuth:()=>{const user=React.useContext(Context);return {session:user?{user:{id:user}}:null,isLoading:false};}};
mocks['@/hooks/use-theme']={useTheme:()=>({primary:'#126bff',background:'#f7f8fa',backgroundElement:'#fff',primarySoft:'#eaf2ff',text:'#182333',textSecondary:'#8993a3',border:'#ddd'})};
mocks['@/hooks/use-bottom-bar-inset']={useBottomBarInset:()=>0};
mocks['@/components/themed-text']={ThemedText:text};
mocks['@/components/user-avatar']={UserAvatar:()=>h('span',null,'🐟')};
mocks['@/components/product-ui']={
 MobileTopBar:({title,action})=>h('header',null,h('strong',null,title),action),
 EmptyState:({title,description})=>h('p',null,title,' ',description),LoadingState:({label})=>h('p',null,label),
 ErrorState:({message,onRetry})=>h('div',null,message,h('button',{onClick:onRetry},'重试')),
 PrimaryButton:({label,onPress,disabled})=>h('button',{onClick:onPress,disabled},label),
 ActionNotice:({message})=>h('p',null,message),
};
mocks['@/data/messaging-repository']={newMessageToken:()=> 'token-'+(++token)};
const snapshot=()=>({event_id:eventId,title:'本机活动讨论',organizer_id:'organizer',enabled,membership:membership[owner]??null,cleared_seq:String(cleared),page:{messages:membership[owner]==='active'?history.filter(m=>Number(m.seq)>cleared):[],has_older:false},has_newer:false});
mocks['@/data/event-group-repository']={eventGroupRepository:{
 snapshot:async()=>snapshot(),subscribe:(_owner,_id,fn)=>{refresh=fn;return ()=>{};},markRead:async()=>{},
 enable:async()=>{mutations.push('enable');enabled=true;membership[owner]='active';},
 join:async()=>{mutations.push('join');membership[owner]='active';},leave:async()=>{mutations.push('leave');membership[owner]='left';},
 remove:async(_id,target)=>{mutations.push('remove');membership[target]='removed';},
 members:async()=>({members:[{profile_id:'organizer',name:'主办方'},{profile_id:'peer',name:'同行'}],has_more:false}),
 report:async()=>({id:'local-report'}),
 send:async(_id,intent)=>{
   sends.push({...intent,owner});
   if(failSend)throw Error('本机模拟断网，结果未确认');
   return new Promise(resolve=>{finish=()=>{const message={id:'message-'+history.length,seq:String(history.length+1),thread_id:eventId,sender_id:owner,client_token:intent.token,body:intent.body,created_at:'2026-10-09T12:00:00Z'};history.push(message);resolve(message);};});
 },
}};
const Screen=require('group-screen').default;
const settle=()=>new Promise(resolve=>setTimeout(resolve,0));
async function step(fn) {await React.act(async()=>{fn();await settle();await settle();});}
const draw=user=>{owner=user;root.render(h(Context.Provider,{value:user},h(Screen)));};
const button=label=>[...document.querySelectorAll('#screen button')].find(node=>node.textContent===label||node.getAttribute('aria-label')===label);
const field=()=>document.querySelector('#screen [aria-label="活动群消息"]');
const body=()=>document.getElementById('screen').textContent;
function fill(value) {Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field(),value);field().dispatchEvent(new Event('input',{bubbles:true}));}
function expect(condition,label) {if(!condition)throw Error(label);const li=document.createElement('li');li.textContent='通过：'+label;document.getElementById('results').append(li);}
document.getElementById('run').onclick=async()=>{
 document.getElementById('run').disabled=true;
 try {
  await step(()=>draw('organizer'));
  expect(mutations.length===0&&sends.length===0&&!field(),'打开活动群不自动入群、建群或发消息');
  await step(()=>button('开启活动群').click());
  expect(!enabled&&Boolean(button('确认开启')),'开启群聊需要主办方确认');
  await step(()=>button('确认开启').click());
  expect(enabled&&mutations.join(',')==='enable'&&Boolean(field()),'确认后开启并进入群聊');
  await step(()=>draw('peer'));
  expect(!field()&&Boolean(button('加入活动群')),'其他账户需主动加入，未加入看不到聊天输入');
  await step(()=>button('加入活动群').click());
  expect(Boolean(field())&&mutations.at(-1)==='join','主动加入后进入活动讨论');
  await step(()=>fill('只存在本机的消息'));
  failSend=true; await step(()=>button('发送').click());
  expect(field().value==='只存在本机的消息'&&field().disabled&&Boolean(button('重试发送')),'丢失响应后保留原文并锁定本次发送');
  failSend=false; await step(()=>{button('重试发送').click();button('重试发送').click();});
  expect(sends.length===2&&sends[0].token===sends[1].token&&sends[0].body===sends[1].body,'重复点击只重试一次，沿用原编号与文字');
  await step(()=>finish());
  expect(field().value===''&&history.length===1&&body().includes('只存在本机的消息'),'确认后才清空输入并显示消息');
  await step(()=>button('成员').click());
  expect(body().includes('同行')&&!button('移出'),'普通成员可查看成员，但没有移出权限入口');
  await step(()=>button('关闭').click());await step(()=>fill('账户A未发出的私有草稿'));
  await step(()=>draw('organizer'));
  expect(field().value===''&&!body().includes('账户A未发出的私有草稿'),'切换账户不携带私有草稿');
  await step(()=>button('成员').click());await step(()=>button('移出').click());
  expect(membership.peer==='active'&&Boolean(button('确认移出')),'移出成员先确认，不立即写入');
  await step(()=>button('确认移出').click());
  await step(()=>draw('peer'));
  expect(!field()&&!body().includes('只存在本机的消息')&&!button('加入活动群')&&body().includes('不能自行重新加入'),'被移出后清空私有历史并禁止自行加入');
  membership.peer='active';await step(()=>draw(null));await step(()=>draw('peer'));
  await step(()=>button('成员').click());await step(()=>button('退出活动群').click());await step(()=>button('确认退出').click());
  expect(!field()&&!body().includes('只存在本机的消息')&&Boolean(button('加入活动群')),'主动退出清除本地历史，可明确重新加入');
  await step(()=>button('加入活动群').click());
  expect(body().includes('只存在本机的消息'),'重新加入后可读取原有历史');
  cleared=1;await step(()=>refresh());expect(!body().includes('只存在本机的消息')&&Boolean(field()),'个人清除后旧群消息不从缓存恢复，成员身份保留');
  history.push({id:'new-after-clear',seq:'2',thread_id:eventId,sender_id:'organizer',client_token:'new-token',body:'群清除之后的新消息',created_at:'2026-10-15T10:00:00Z'});await step(()=>refresh());expect(body().includes('群清除之后的新消息')&&!body().includes('只存在本机的消息'),'群新消息保留且不复活已清除旧消息');
  membership.peer='removed';await step(()=>refresh());
  expect(!field()&&!body().includes('只存在本机的消息'),'权限重查发现远端移除后不保留旧消息');
  await step(()=>draw(null));
  expect(body().includes('登录后加入活动讨论')&&!field(),'退出登录后不保留活动群私有界面');
  document.getElementById('status').textContent='全部 18 项检查通过（本机模拟，非云端/真机验收）';
 } catch(error) {document.getElementById('status').textContent='失败：'+error.message;console.error(error);}
};
`;
// Resolve the same code-native palette as the actual app components.
modules['@/constants/brand'] = ts.transpileModule(readFileSync(resolve(root, 'src/constants/brand.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const bootstrap = `const sources=${JSON.stringify(modules)}, cache={}, mocks={};function require(id){if(mocks[id])return mocks[id];if(cache[id])return cache[id].exports;if(!(id in sources))throw Error('Missing module '+id);const module={exports:{}};cache[id]=module;new Function('require','module','exports','process',sources[id])(require,module,module.exports,{env:{NODE_ENV:'development'}});return module.exports;}`;
const html = `<!doctype html><html lang="zh"><meta charset="utf-8"><title>SeaXX 活动群本机组件检查</title><style>body{font:15px system-ui;margin:24px;color:#182333}button,input{padding:10px;margin:4px}#screen{border:1px solid #ddd;max-width:390px;padding:12px}#results{line-height:1.8}#status{color:#126bff}</style><button id="run">运行本机检查</button><p id="status">实际 React 活动群页面，本机假传输，无云端账户或写入。</p><ol id="results"></ol><div id="screen"></div><script src="/fixture.js"></script></html>`;
createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.url === '/') { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(html); }
  else if (req.url === '/fixture.js') { res.setHeader('Content-Type', 'application/javascript; charset=utf-8'); res.end(bootstrap + harness); }
  else { res.statusCode = 404; res.end(); }
}).listen(0, '127.0.0.1', function() { console.log('Local Event Group QA: http://127.0.0.1:' + this.address().port); });
