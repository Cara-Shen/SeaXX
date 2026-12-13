// Actual Expo-compiled React components/hook with synthetic local transport,
// native gesture/animation and auth boundaries. Never loads Supabase or .env.
const { createServer } = require('node:http');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ts = require('typescript'), babel = require('@babel/core');
const root = resolve(__dirname,'..'), modules = {};
function add(id,path,compile=false){let source=readFileSync(resolve(root,path),'utf8');if(compile)source=babel.transformSync(source,{filename:resolve(root,path),configFile:false,babelrc:false,presets:['babel-preset-expo'],caller:{name:'metro',platform:'ios',supportsStaticESM:true,supportsReactCompiler:true,isDev:true}}).code;modules[id]=compile||path.endsWith('.ts')?ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText:source;}
for(const [id,path]of [['react','react/cjs/react.development.js'],['react/jsx-runtime','react/cjs/react-jsx-runtime.development.js'],['react/compiler-runtime','react/cjs/react-compiler-runtime.development.js'],['react-dom','react-dom/cjs/react-dom.development.js'],['react-dom/client','react-dom/cjs/react-dom-client.development.js'],['scheduler','scheduler/cjs/scheduler.development.js']])add(id,'node_modules/'+path);
for(const name of ['asyncToGenerator','slicedToArray'])add('@babel/runtime/helpers/'+name,'node_modules/@babel/runtime/helpers/'+name+'.js');
for(const name of ['arrayWithHoles','iterableToArrayLimit','unsupportedIterableToArray','nonIterableRest','arrayLikeToArray'])add('./'+name+'.js','node_modules/@babel/runtime/helpers/'+name+'.js');
for(const name of ['conversation-inbox','direct-messaging','post-interactions','chat-content'])add('@/utils/'+name,'src/utils/'+name+'.ts');
add('@/hooks/use-conversation-inbox','src/hooks/use-conversation-inbox.ts',true);
add('./conversation-row','src/components/conversation-row.tsx',true);
add('./social-icon','src/components/social-icon.web.tsx',true);
add('fish-avatar','src/components/fish-avatar.tsx',true);
add('managed-messages','src/components/managed-messages.tsx',true);
const harness=String.raw`
const React=require('react'),h=React.createElement;window.IS_REACT_ACT_ENVIRONMENT=true;
let owner='owner',focused=true,missing=false,failRead=false,failWrite=false,commitLost=false,reads=0,changes=[],routes=[],notify=()=>{},deferred=null;
const Context=React.createContext({owner,focused});
const root=require('react-dom/client').createRoot(document.getElementById('screen'));
const initial=()=>[{kind:'direct',id:'e2000000-0000-4000-8000-000000000001',peer_id:'peer',name:'本机同行',preview:'刚才聊的补货经验，回头发给你',created_at:'2026-10-15T10:00:00Z',last_seq:'5',unread:2,pinned:false},{kind:'group',id:'e3000000-0000-4000-8000-000000000001',peer_id:null,name:'本机活动讨论',preview:'周末见，地点已经更新',created_at:'2026-10-15T09:00:00Z',last_seq:'3',unread:0,pinned:false}];
let entries=initial(),states={};
function flat(style){return Object.assign({},...(Array.isArray(style)?style.flat(Infinity):[style]).filter(Boolean));}
function css(style){const out=flat(style);if(typeof out.lineHeight==='number')out.lineHeight=out.lineHeight+'px';if(out.borderWidth!==undefined){out.border=out.borderWidth+'px solid '+(out.borderColor||'black');delete out.borderWidth;delete out.borderColor;}if(out.transform)out.transform=out.transform.map(t=>t.translateX?'translateX('+t.translateX.value+'px)':t.rotate?'rotate('+t.rotate+')':'').join(' ');if(out.paddingHorizontal!==undefined){out.paddingLeft=out.paddingRight=out.paddingHorizontal;delete out.paddingHorizontal;}if(out.paddingVertical!==undefined){out.paddingTop=out.paddingBottom=out.paddingVertical;delete out.paddingVertical;}return out;}
function View({children,style,...p}){let start=null,claimed=false;return h('div',{style:{display:'flex',position:'relative',flexDirection:'column',boxSizing:'border-box',...css(style)},'data-swipe-row':p.onMoveShouldSetPanResponder?'yes':undefined,onPointerDown:e=>{start={x:e.clientX,y:e.clientY};},onPointerMove:e=>{if(!start)return;const gesture={dx:e.clientX-start.x,dy:e.clientY-start.y,numberActiveTouches:1,vx:0};if(!claimed&&p.onMoveShouldSetPanResponder?.(null,gesture)){claimed=true;p.onPanResponderGrant?.();}if(claimed)p.onPanResponderMove?.(null,gesture);},onPointerUp:e=>{if(claimed)p.onPanResponderRelease?.(null,{dx:e.clientX-start.x,dy:e.clientY-start.y,numberActiveTouches:1,vx:0});start=null;},onClickCapture:e=>{if(claimed){e.stopPropagation();claimed=false;}}},children);}
const text=({children,style,numberOfLines})=>h('span',{style:{fontSize:14,lineHeight:'22px',color:'#14233B',...css(style),...(numberOfLines===1?{whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}:{})}},children);
const press=({children,onPress,onLongPress,disabled,accessibilityLabel,style,...p})=>h('button',{'aria-label':accessibilityLabel,disabled,onClick:onPress,onContextMenu:e=>{e.preventDefault();onLongPress?.();},'aria-selected':p['aria-selected'],style:{display:'flex',border:0,padding:0,font:'inherit',textAlign:'left',boxSizing:'border-box',cursor:'pointer',background:'transparent',flexDirection:'column',...css(typeof style==='function'?style({pressed:false}):style)}},children);
class Value{constructor(value){this.value=value;this.listeners=new Set();}setValue(value){this.value=value;for(const listener of this.listeners)listener(value);}stopAnimation(){}}
function AnimatedView(props){const [,redraw]=React.useState(0);const value=flat(props.style).transform?.[0]?.translateX;React.useEffect(()=>{if(!value)return;const fn=()=>redraw(n=>n+1);value.listeners.add(fn);return()=>value.listeners.delete(fn);},[value]);return h(View,props);}
function Modal({visible,children}){return visible?h('div',{role:'dialog',style:{position:'fixed',inset:0,zIndex:5,display:'flex'}},children):null;}
mocks['react-native']={View,Pressable:press,Modal,StyleSheet:{create:x=>x},Platform:{OS:'web'},PanResponder:{create:callbacks=>({panHandlers:callbacks})},Animated:{Value,View:AnimatedView,spring:(value,config)=>({start:()=>value.setValue(config.toValue)})},AppState:{currentState:'active',addEventListener:()=>({remove(){}})}};
mocks['expo-router']={useFocusEffect:cb=>{const model=React.useContext(Context);React.useEffect(()=>model.focused?cb():undefined,[cb,model.focused]);},router:{push:route=>routes.push(route)}};
mocks['./themed-text']={ThemedText:text};
mocks['expo-image']={Image:({source,style})=>h('img',{src:source.uri,alt:'',style:css(style)})};
mocks['@/hooks/use-theme']={useTheme:()=>({primarySoft:'#DDEBFF'})};
mocks['./user-avatar']={UserAvatar:({size})=>h(require('fish-avatar').FishAvatar,{size})};
mocks['./activity-shortcuts']={ActivityShortcuts:()=>h('div',{style:{display:'flex',justifyContent:'space-around',padding:'18px 0',color:'#577295'}},'赞和收藏　 新增关注　 评论与回复')};
const ui={Screen:({children})=>h('div',{style:{padding:14,display:'flex',flexDirection:'column',gap:16}},children),PageHeader:({title})=>h('h2',{style:{margin:'6px 0',color:'#14233B',fontSize:26}},title),EmptyState:({title})=>h('p',null,title),LoadingState:({label})=>h('p',null,label),ErrorState:({message,onRetry})=>h('div',null,message,h('button',{onClick:onRetry},'重试')),PrimaryButton:({label,onPress})=>h('button',{onClick:onPress,style:{minHeight:48,border:0,borderRadius:15,color:'white',background:'#126BFF',fontSize:15,fontWeight:600}},label)};
mocks['./product-ui']=ui;
mocks['@/data/messaging-repository']={messagingRepository:{subscribe:()=>()=>{}}};
mocks['@/data/event-group-repository']={eventGroupRepository:{subscribe:()=>()=>{}}};
mocks['@/data/conversation-repository']={conversationRepository:{
 inbox:async(view,cursor)=>{reads++;if(deferred)return new Promise(resolve=>deferred.resolve=resolve);if(failRead)throw Error('本机加载失败');if(missing)return null;if(owner==='second')return{entries:[],cursor:null,has_more:false};let list=entries.filter(e=>view==='all'||e.kind===(view==='groups'?'group':'direct')).sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.created_at.localeCompare(a.created_at));return{entries:list,cursor:null,has_more:false};},
 change:async intent=>{changes.push(intent);if(failWrite)throw Error('本机：未能确认结果');const key=intent.entry.kind+':'+intent.entry.id;const current=states[key]||{kind:intent.entry.kind,id:intent.entry.id,hidden:false,pinned:false,cleared_seq:'0'};const state={...current,pinned:intent.action==='pin',hidden:intent.action==='clear'||current.hidden,cleared_seq:intent.action==='clear'?intent.entry.last_seq:current.cleared_seq};states[key]=state;if(intent.action==='clear')entries=entries.filter(e=>e.id!==intent.entry.id);else entries=entries.map(e=>e.id===intent.entry.id?{...e,pinned:intent.action==='pin'}:e);if(commitLost){commitLost=false;throw Error('本机：未能确认结果');}return state;},
 state:async(kind,id)=>states[kind+':'+id]||{kind,id,hidden:false,pinned:false,cleared_seq:'0'},subscribe:(_owner,fn)=>{notify=fn;return()=>{};}
}};
const Screen=require('managed-messages').ManagedMessages;
function draw(){root.render(h(Context.Provider,{value:{owner,focused}},h(Screen,{key:owner,ownerId:owner,fallback:h('p',null,'现有聊天保持可用')})));}
const settle=()=>new Promise(resolve=>setTimeout(resolve,0));async function step(fn){await React.act(async()=>{fn();await settle();await settle();});}
function button(label){const e=[...document.querySelectorAll('#screen button')].find(e=>e.getAttribute('aria-label')===label||e.textContent.trim()===label);if(!e)throw Error('Missing '+label);return e;}
const body=()=>document.getElementById('screen').textContent;
let checks=0;function expect(ok,label){if(!ok)throw Error(label);checks++;const li=document.createElement('li');li.textContent='通过：'+label;document.getElementById('results').append(li);}
function swipe(dx,dy=0){const e=document.querySelector('[data-swipe-row]');for(const [type,x,y]of [['pointerdown',220,40],['pointermove',220+dx,40+dy],['pointerup',220+dx,40+dy]])e.dispatchEvent(new PointerEvent(type,{bubbles:true,clientX:x,clientY:y}));}
document.getElementById('run').onclick=async()=>{try{
 await step(draw);expect(body().includes('本机同行')&&changes.length===0,'初次读取不写入、不创建会话');
 await step(()=>swipe(-110));expect(!button('删除本机同行的会话').disabled&&changes.length===0&&routes.length===0,'左滑只展开，不发送删除或打开聊天');
 await step(()=>button('删除本机同行的会话').click());expect(document.querySelector('[role=dialog]')&&changes.length===0&&body().includes('不影响对方'),'删除先二次确认，清楚说明范围');
 await step(()=>button('保留聊天').click());expect(!document.querySelector('[role=dialog]')&&changes.length===0,'取消不改变记录');
 await step(()=>button('管理本机同行的会话').click());await step(()=>button('置顶本机同行的会话').click());expect(changes.length===1&&body().includes('置顶会话'),'真实确认后置顶与分区');
 await step(()=>button('管理本机同行的会话').click());await step(()=>button('取消置顶本机同行的会话').click());expect(changes.length===2&&!body().includes('置顶会话'),'取消置顶恢复正常列表');
 await step(()=>button('管理本机活动讨论的会话').click());await step(()=>button('删除本机活动讨论的会话').click());expect(body().includes('不会退出活动群'),'群删除说明不退出成员');await step(()=>button('保留聊天').click());
 await step(()=>button('管理本机同行的会话').click());await step(()=>button('删除本机同行的会话').click());await step(()=>{button('确认删除聊天记录').click();button('确认删除聊天记录')?.click();});expect(changes.length===3&&!body().includes('刚才聊的补货经验'),'确认一次才清除，重复触发单飞');
 entries.push({...initial()[0],preview:'删除后新消息',last_seq:'6',unread:1});await step(notify);expect(body().includes('删除后新消息'),'新消息重新出现');
 failWrite=true;await step(()=>button('管理本机同行的会话').click());await step(()=>button('置顶本机同行的会话').click());const writes=changes.length;expect(body().includes('核对操作结果')&&!body().includes('置顶会话'),'失败不假称成功，有只读核对');failWrite=false;await step(()=>button('核对操作结果').click());expect(changes.length===writes&&!button('管理本机同行的会话').disabled,'只读核对不重复写入，未提交后可重新选择');
 commitLost=true;await step(()=>button('管理本机同行的会话').click());await step(()=>button('删除本机同行的会话').click());await step(()=>button('确认删除聊天记录').click());const lostWrites=changes.length;await step(()=>button('核对操作结果').click());expect(changes.length===lostWrites&&!body().includes('删除后新消息'),'提交后丢回执只读恢复，不重复清除');
 failRead=true;await step(()=>{focused=false;draw();});await step(()=>{focused=true;draw();});expect(body().includes('本机加载失败'),'读取失败可恢复，不伪装空列表');failRead=false;await step(()=>button('重试').click());expect(!body().includes('本机加载失败'),'编译后的重试确实刷新');
 deferred={};await step(()=>{focused=false;draw();});await step(()=>{focused=true;draw();});const old=deferred;deferred=null;await step(()=>{owner='second';draw();});await step(()=>old.resolve({entries:initial(),cursor:null,has_more:false}));expect(body().includes('还没有聊天')&&!body().includes('本机同行'),'换账号忽略旧请求，不泄露会话');
 missing=true;await step(()=>{focused=false;draw();});await step(()=>{focused=true;draw();});expect(body().includes('现有聊天保持可用'),'服务未启用保留原聊天界面');
 missing=false;owner='owner';entries=initial();states={};await step(draw);await step(()=>button('管理本机同行的会话').click());
 document.getElementById('status').textContent='全部 '+checks+' 项通过（实际 React/编译器；传输与原生边界模拟）';
}catch(error){document.getElementById('status').textContent='失败：'+error.message;}};
document.getElementById('demo').onclick=async()=>{missing=false;failRead=false;failWrite=false;owner='demo';entries=initial();states={};await step(draw);await step(()=>button('管理本机同行的会话').click());};
`;
// Resolve the same code-native palette as the actual app components.
modules['../../assets/brand/seaxx-avatar.png'] = 'module.exports = ' + JSON.stringify({ uri: 'data:image/png;base64,' + readFileSync(resolve(root, 'assets/brand/seaxx-avatar.png')).toString('base64') });
modules['@/constants/brand'] = ts.transpileModule(readFileSync(resolve(root, 'src/constants/brand.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const bootstrap=`const process={env:{NODE_ENV:'development'}};const mocks={};const sources=${JSON.stringify(modules)},loaded={};function require(id){if(mocks[id])return mocks[id];if(loaded[id])return loaded[id].exports;if(!sources[id])throw Error('Fixture module missing: '+id);const module={exports:{}};loaded[id]=module;new Function('module','exports','require','process',sources[id])(module,module.exports,require,process);return module.exports;}`;
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>会话左滑 · 本机合成预览</title><style>body{font:14px system-ui;margin:0;background:#F7F8FA;color:#14233B}#screen{width:100%;max-width:420px;min-height:560px;background:white;margin:auto}#test-panel{padding:12px;max-width:800px;margin:auto}#test-panel button{min-height:44px;margin:5px}li{margin:8px}</style><div id="screen"></div><div id="test-panel"><p>本机合成数据 · 不连接真实账号/服务器</p><button id="demo">显示预览</button><button id="run">运行组件检查</button><p id="status">等待检查</p><ol id="results"></ol></div><script src="/fixture.js"></script></html>`;
createServer((req,res)=>{res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type',req.url==='/fixture.js'?'application/javascript; charset=utf-8':'text/html; charset=utf-8');res.end(req.url==='/fixture.js'?bootstrap+harness:html);}).listen(Number(process.env.SEAXX_QA_PORT||0),'127.0.0.1',function(){console.log('Local conversation fixture: http://127.0.0.1:'+this.address().port);});
