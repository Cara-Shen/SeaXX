// Actual React Chat screen, local synthetic transport/native boundaries only.
// No Supabase configuration, real recipient, file upload or account mutation.
const { createServer } = require('node:http');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ts = require('typescript');
const babel = require('@babel/core');
const root = resolve(__dirname, '..'), modules = {};
function add(id,path,typescript=false) { let source=readFileSync(resolve(root,path),'utf8'); if(id==='chat-screen'||id==='message-content')source=babel.transformSync(source,{filename:resolve(root,path),configFile:false,babelrc:false,presets:['babel-preset-expo'],caller:{name:'metro',platform:'ios',supportsStaticESM:true,supportsReactCompiler:true,isDev:true}}).code; modules[id]=typescript?ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText:source; }
for(const [id,path] of [['react','react/cjs/react.development.js'],['react/jsx-runtime','react/cjs/react-jsx-runtime.development.js'],['react-dom','react-dom/cjs/react-dom.development.js'],['react-dom/client','react-dom/cjs/react-dom-client.development.js'],['scheduler','scheduler/cjs/scheduler.development.js']])add(id,'node_modules/'+path);
add('react/compiler-runtime','node_modules/react/cjs/react-compiler-runtime.development.js');
for(const name of ['asyncToGenerator','slicedToArray'])add('@babel/runtime/helpers/'+name,'node_modules/@babel/runtime/helpers/'+name+'.js');
for(const name of ['arrayWithHoles','iterableToArrayLimit','unsupportedIterableToArray','nonIterableRest','arrayLikeToArray'])add('./'+name+'.js','node_modules/@babel/runtime/helpers/'+name+'.js');
for(const name of ['direct-messaging','post-interactions','chat-content','profile-role','focused-request','conversation-inbox'])add('@/utils/'+name,'src/utils/'+name+'.ts',true);
add('chat-screen','src/app/chat/[id].tsx',true);
add('message-content','src/components/chat-message-content.tsx',true);
for(const name of ['post-share-picker','direct-message-actions','direct-recipient-picker','home-masonry','content-share-panel'])add(name,'src/components/'+name+'.tsx',true);
add('@/utils/home-masonry','src/utils/home-masonry.ts',true);
const harness=String.raw`
const React=require('react'),h=React.createElement;window.IS_REACT_ACT_ENVIRONMENT=true;
const model={owner:'e1000000-0000-4000-8000-000000000001',peer:'e1000000-0000-4000-8000-000000000002'},other='e1000000-0000-4000-8000-000000000003';
const Context=React.createContext(model),root=require('react-dom/client').createRoot(document.getElementById('screen'));
const postId='e4000000-0000-4000-8000-000000000001',commentId='e4000000-0000-4000-8000-000000000002',threadId='e5000000-0000-4000-8000-000000000001',otherThread='e5000000-0000-4000-8000-000000000002';
let messages=[],reads=0,sends=0,uploads=0,picks=0,tokens=0,enabled=false,extended=true,lostAt=0,lostAction=false,blocked=false,mutual=false,publicPost=true,publicComment=true,offline=false,cleared=0,actionWrites=0,stateReads=0,refreshChat=()=>{};
const hidden=new Set(),recalled=new Set(),quotes=new Map();
const token=()=> 'e2000000-0000-4000-8000-'+String(++tokens).padStart(12,'0');
const picture={uri:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jorkAAAAASUVORK5CYII=',mimeType:'image/png',fileSize:68};
let picked=[picture],cancelPick=false;
const view=({children,...props})=>h('div',{'data-testid':props.testID},children),text=({children})=>h('span',null,children);
const press=({children,onPress,onLongPress,disabled,accessibilityLabel,accessibilityRole,accessibilityState})=>h('button',{onClick:onPress,onContextMenu:event=>{event.preventDefault();if(!disabled)onLongPress?.();},disabled,'aria-label':accessibilityLabel,'aria-selected':accessibilityState?.selected,role:accessibilityRole==='tab'?'tab':undefined},children);
function Modal({visible,children,onDismiss}){const previous=React.useRef(false);React.useEffect(()=>{if(previous.current&&!visible)onDismiss?.();previous.current=visible;},[visible]);return visible?h('div',{role:'dialog'},children):null;}
const input=({value,onChangeText,editable,accessibilityLabel,placeholder})=>h('textarea',{'aria-label':accessibilityLabel,value,placeholder,disabled:editable===false,onChange:event=>onChangeText(event.target.value)});
mocks['react-native']={View:view,ScrollView:view,KeyboardAvoidingView:view,Pressable:press,Modal,TextInput:input,FlatList:({data,renderItem,ListFooterComponent,ListEmptyComponent})=>h('div',null,ListFooterComponent,data.length?data.map(item=>h('div',{key:item.id},renderItem({item}))):ListEmptyComponent),Platform:{OS:'web'},StyleSheet:{create:x=>x,hairlineWidth:1,absoluteFill:{}},AppState:{currentState:'active',addEventListener:()=>({remove(){}})}};
mocks['react-native-safe-area-context']={SafeAreaView:view,SafeAreaProvider:view};mocks['expo-image']={Image:({source})=>h('img',{src:typeof source==='string'?source:source.uri,width:60,height:60})};
mocks['expo-image-picker']={launchImageLibraryAsync:async options=>{picks++;if(!options.allowsMultipleSelection||options.selectionLimit!==9)throw Error('Multi-picker options');return{canceled:cancelPick,assets:picked};},requestCameraPermissionsAsync:async()=>({granted:true}),launchCameraAsync:async()=>({canceled:false,assets:[picture]})};
mocks['expo-router']={useLocalSearchParams:()=>({id:'new',peer:React.useContext(Context).peer}),useFocusEffect:callback=>React.useEffect(callback,[callback]),router:{canGoBack:()=>false,back(){},replace(){},push(){}}};
mocks['@/auth/auth-context']={useAuth:()=>({session:{user:{id:React.useContext(Context).owner}},isLoading:false})};
mocks['@/hooks/use-content']={useDebouncedValue:value=>value};mocks['@/hooks/use-bottom-bar-inset']={useBottomBarInset:()=>0};mocks['@/hooks/use-theme']={useTheme:()=>({background:'#fff',backgroundElement:'#fff',border:'#ddd',primary:'#55C5D3',text:'#243650',textSecondary:'#8993A3'})};
mocks['@/components/social-icon']={SocialIcon:()=>h('span',null,'icon')};mocks['@/components/user-avatar']={UserAvatar:()=>h('span',null,'avatar')};mocks['@/components/person-follow-button']={PersonFollowButton:()=>h('button',null,'关注')};mocks['@/components/themed-text']={ThemedText:text};
const ui={MobileTopBar:({title,action,onBack})=>h('header',null,h('button',{onClick:onBack},'返回'),title,action),LoadingState:({label})=>h('p',null,label),EmptyState:({title})=>h('p',null,title),ErrorState:({message,onRetry})=>h('p',null,message,h('button',{onClick:onRetry},'重试')),PrimaryButton:({label,onPress})=>h('button',{onClick:onPress},label),PostCover:({title})=>h('div',null,'封面：'+title),ActionNotice:({message})=>h('p',null,message),ContentImage:({uri,label})=>h('img',{src:uri,alt:label})};
mocks['@/components/product-ui']=ui;mocks['./product-ui']=ui;mocks['./themed-text']=mocks['@/components/themed-text'];mocks['./social-icon']=mocks['@/components/social-icon'];mocks['./user-avatar']=mocks['@/components/user-avatar'];
mocks['./home-post-cover']={HomePostCover:({post})=>h('div',null,post.title)};
const post=()=>({id:postId,status:'published',authorId:model.peer,title:'本机公开帖子',author:'本机作者',coverKind:'generated'});
mocks['@/data/content-repository']={contentRepository:{getPost:async()=>publicPost?post():null,listSharePosts:async()=>publicPost?[post()]:[],search:async()=>[{kind:'profile',id:other,title:'另一个同行'}]}};
mocks['@/data/supabase']={supabase:{from:table=>({select(){return this;},eq(){return this;},maybeSingle:async()=>({data:table==='comments'?(publicComment?{id:commentId,post_id:postId,body:'合成的公开评论'}:null):(publicPost?{id:model.peer}:null),error:null})})}};
mocks['@/data/chat-media-repository']={validateChatImage:image=>{if(image.fileSize>5*1024*1024)throw Error('超过 5 MB');},chatMediaRepository:{enabled:async()=>enabled,prepare:async(owner,id)=>({path:owner+'/'+id+'.png',body:'seaxx://dm-image/'+owner+'/'+id+'.png',bytes:new ArrayBuffer(1),mimeType:'image/png'}),upload:async()=>{uploads++;},url:async()=>picture.uri}};
class Rejected extends Error{}
function project(message){if(hidden.has(model.owner+':'+message.id))return{id:message.id,hidden:true};const quoteId=quotes.get(message.id),quote=messages.find(item=>item.id===quoteId);return{...message,body:recalled.has(message.id)?'消息已撤回':message.body,recalled:recalled.has(message.id),quote:!quoteId?null:quote&&!recalled.has(quoteId)&&!hidden.has(model.owner+':'+quoteId)?{id:quoteId,body:quote.body}:{id:quoteId,unavailable:true}};}
const api={
 actionsEnabled:async()=>extended,thread:async()=>{reads++;if(offline)throw Error('本机断网，内容仍保留');return{thread_id:messages.some(message=>message.thread_id===threadId)?threadId:null,peer_id:model.peer,name:'本机同行',role:'电商运营',own_block:blocked,can_send:!blocked,cleared_seq:String(cleared),page:{messages:messages.filter(message=>message.thread_id===threadId&&Number(message.seq)>cleared).map(project).filter(message=>!message.hidden),has_older:false}};},
 updates:async()=>({messages:[],has_newer:false}),relationship:async()=>({following:mutual,followed_by:mutual}),subscribe:(owner,id,refresh,status)=>{refreshChat=refresh;status(true);return()=>{};},markRead:async()=>{},
 inbox:async()=>({entries:[{thread_id:otherThread,peer_id:other,name:'另一个同行',role:'运营',last_seq:'1',preview:'已有会话',created_at:'2026-11-17T00:00:00Z',unread:0}],has_older:false}),
 send:async(peer,intent)=>{sends++;let found=messages.find(message=>message.client_token===intent.token&&message.sender_id===model.owner);if(found){if(found.body!==intent.body)throw Error('token mismatch');return project(found);}if(blocked)throw new Rejected('已拉黑');const row={id:token(),seq:String(messages.length+1),thread_id:peer===other?otherThread:threadId,sender_id:model.owner,client_token:intent.token,body:intent.body,created_at:new Date().toISOString()};messages.push(row);if(sends===lostAt)throw Error('本机模拟：结果未确认');return project(row);},
 sendContext:async(peer,intent,context)=>{if(context.ownerId!==model.owner)throw new Rejected('Account changed');const row=await api.send(peer,intent);if(context.quoteId)quotes.set(row.id,context.quoteId);return project(messages.find(message=>message.id===row.id));},
 receipt:async(peer,intent)=>messages.some(message=>message.sender_id===model.owner&&message.client_token===intent.token&&message.body===intent.body),
 messageStates:async(thread,ids)=>{stateReads++;return messages.filter(message=>message.thread_id===thread&&ids.includes(message.id)).map(project);},
 messageAction:async(id,action,owner)=>{if(owner!==model.owner)throw new Rejected('Account changed');actionWrites++;if(action==='delete')hidden.add(owner+':'+id);else recalled.add(id);if(lostAction){lostAction=false;throw Error('操作结果尚未确认');}return{id,hidden:action==='delete',recalled:action==='recall'};},
 block:async(peer,value)=>{blocked=value;},report:async()=>{throw Error('No report writes in fixture');}
};
mocks['@/data/messaging-repository']={newMessageToken:token,MessageRejectedError:Rejected,messagingRepository:api};mocks['@/data/conversation-repository']={conversationRepository:{subscribe:()=>()=>{}}};
mocks['./home-masonry']=require('home-masonry');
for(const name of ['post-share-picker','direct-message-actions','direct-recipient-picker'])mocks['@/components/'+name]=require(name);
mocks['./home-masonry']=require('home-masonry');mocks['./direct-recipient-picker']=require('direct-recipient-picker');
mocks['@/components/chat-message-content']=require('message-content');
const Chat=require('chat-screen').default,SharePanel=require('content-share-panel').ContentSharePanel;
const settle=()=>new Promise(resolve=>setTimeout(resolve,0));async function step(action){await React.act(async()=>{action();await settle();await settle();});}
function draw(){root.render(h(Context.Provider,{value:{...model}},h(Chat)));}
function button(label){const found=[...document.querySelectorAll('#screen button')].find(element=>element.getAttribute('aria-label')===label||element.textContent.trim()===label);if(!found)throw Error('Missing '+label);return found;}
function body(){return document.getElementById('screen').textContent;}function fill(value,label='聊天内容'){const element=document.querySelector('textarea[aria-label="'+label+'"]');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(element,value);element.dispatchEvent(new Event('input',{bubbles:true}));}
let checks=0;function expect(ok,label){if(!ok)throw Error(label);checks++;const row=document.createElement('li');row.textContent='通过：'+label;document.getElementById('results').append(row);}
function longPress(text){button('消息操作：'+text).dispatchEvent(new MouseEvent('contextmenu',{bubbles:true}));}
document.getElementById('run').onclick=async()=>{try{
 await step(draw);expect(reads>0&&sends===0,'打开新会话只读，不创建或发送');
 await step(()=>button('聊天设置').click());expect(body().includes('尚未互关')&&body().includes('无需互关也能聊天'),'非互关菜单保留');await step(()=>button('关闭').click());
 await step(()=>fill('暂留的文字'));await step(()=>button('添加聊天内容').click());await step(()=>button('相册').click());expect(picks===0&&uploads===0&&body().includes('待启用'),'服务未启用时不打开相册或上传');
 enabled=true;picked=[picture,picture,picture];lostAt=2;await step(()=>button('添加聊天内容').click());await step(()=>button('相册').click());
 expect(picks===1&&messages.length===2&&sends===2&&!body().includes('图片已选择 · 待发送')&&body().includes('结果未确认'),'相册勾选后直接发送；中途丢回执停止剩余图片');
 expect(document.querySelector('textarea[aria-label="聊天内容"]').value==='暂留的文字'&&button('发送消息').disabled,'图片结果未知时保留原文字并禁止新发送');
 const sendsBefore=sends;await step(()=>button('重新加载核对').click());expect(sends===sendsBefore&&messages.length===2&&!button('发送消息').disabled,'重新加载只读确认中断的图片，不重复发送已确认图片');
 await step(()=>button('发送消息').click());expect(messages.length===3&&sends===3&&new Set(messages.map(message=>message.client_token)).size===3,'继续发送剩余图片，不重发前两张');
 expect(document.querySelector('textarea[aria-label="聊天内容"]').value==='暂留的文字','批量图片完成后保留原有文字');
 await step(()=>button('发送消息').click());expect(messages.length===4&&messages[3].body==='暂留的文字'&&document.querySelector('textarea').value==='','文字独立确认后才清空');
 const noPick=picks;cancelPick=true;await step(()=>button('添加聊天内容').click());await step(()=>button('相册').click());expect(picks===noPick+1&&sends===4,'取消相册不发送');cancelPick=false;
 await step(()=>button('添加聊天内容').click());await step(()=>button('分享帖子').click());expect(button('赞过')&&button('收藏')&&button('我的帖子')&&sends===4,'分享帖子是独立页面，展示真实已有收藏类型，不提前发送');
 await step(()=>button('选择分享：本机公开帖子').click());expect(sends===4,'选择帖子仍不发送');await step(()=>button('发送所选帖子').click());expect(messages.length===5&&messages[4].body==='seaxx://post/'+postId&&button('打开分享帖子：本机公开帖子'),'明确发送保留原帖编号并呈现可打开卡片');
 await step(()=>fill('独立引用回复'));await step(()=>longPress('暂留的文字'));expect(button('引用')&&button('转发')&&button('删除')&&button('撤回'),'长按显示引用、转发、个人删除和五分钟内撤回');await step(()=>button('引用').click());expect(body().includes('引用：')&&document.querySelector('textarea').value==='独立引用回复','引用保留当前输入并显示引用对象');await step(()=>button('发送消息').click());expect(messages.length===6&&quotes.get(messages[5].id)===messages[3].id&&body().includes('独立引用回复'),'明确发送绑定同会话引用');
 await step(()=>longPress('独立引用回复'));await step(()=>button('撤回').click());await step(()=>button('确认撤回').click());expect(recalled.has(messages[5].id)&&body().includes('消息已撤回')&&!body().includes('独立引用回复'),'撤回保留提示，不再显示原消息');
 await step(()=>longPress('暂留的文字'));await step(()=>button('删除').click());expect(!hidden.has(model.owner+':'+messages[3].id),'个人删除先确认');lostAction=true;await step(()=>button('确认删除').click());expect(body().includes('核对操作结果'),'删除回执未知时只提供核对');const previousActions=actionWrites;await step(()=>button('核对操作结果').click());expect(actionWrites===previousActions&&!body().includes('暂留的文字'),'只读核对删除结果，不再次删除');
 await step(()=>fill('用于转发的正文'));await step(()=>button('发送消息').click());const source=messages.at(-1);await step(()=>longPress('用于转发的正文'));await step(()=>button('转发').click());expect(body().includes('最近联系人')&&button('选择另一个同行'),'转发进入独立联系人选择页');const beforeForward=sends;await step(()=>button('选择另一个同行').click());expect(sends===beforeForward,'选择联系人不提前发送');await step(()=>button('确认发送').click());expect(sends===beforeForward+1&&messages.at(-1).thread_id===otherThread&&messages.at(-1).body===source.body,'明确确认后才转发到选定会话');
 offline=true;await step(refreshChat);expect(body().includes('用于转发的正文')&&body().includes('本机断网'),'聊天重读失败保留已加载记录并可重试');offline=false;await step(refreshChat);
 mutual=true;await step(()=>button('聊天设置').click());expect(body().includes('互相关注')&&!body().includes('无需互关也能聊天'),'互关菜单保留关系专属说明');await step(()=>button('关闭').click());
 const cutoff=Math.max(...messages.filter(message=>message.thread_id===threadId).map(message=>Number(message.seq)));cleared=cutoff;await step(refreshChat);expect(!body().includes('用于转发的正文'),'个人清除后本机历史不复活');
 messages.push({id:token(),seq:String(messages.length+1),thread_id:threadId,sender_id:model.peer,client_token:token(),body:'清除之后的新消息',created_at:new Date().toISOString()});await step(refreshChat);expect(body().includes('清除之后的新消息'),'个人清除后新消息正常出现');
 await step(()=>button('聊天设置').click());await step(()=>button('加入黑名单').click());await step(()=>button('确认').click());expect(blocked&&button('发送消息').disabled,'既有拉黑确认与发送限制保留');blocked=false;
 const prior=model.owner;model.owner=model.peer;model.peer=prior;messages=[];await step(draw);expect(!body().includes('清除之后的新消息')&&!body().includes('暂留的文字'),'切换账户清除旧消息与待发送内容');
 // Actual app-owned share panel and real recipient component, synthetic transport.
 function ShareHost(){const [content,setContent]=React.useState({postId,commentId,title:'公开评论',message:'原系统分享正文'});return h(SharePanel,{content,onClose:()=>setContent(null),onError:message=>{throw Error(message);}});}
 await step(()=>root.render(h(Context.Provider,{value:{...model}},h(ShareHost))));expect(button('分享给另一个同行')&&!body().includes('内容卡片'),'应用内分享顶部显示真实会话快捷对象，无内容卡片');
 const beforeShare=sends;await step(()=>button('分享给另一个同行').click());expect(sends===beforeShare&&button('确认发送'),'快捷选择仍需明确发送');await step(()=>button('确认发送').click());expect(sends===beforeShare+1&&messages.at(-1).body==='seaxx://comment/'+postId+'/'+commentId,'评论分享存原帖和评论编号，不保存正文快照');
 document.getElementById('status').textContent='全部 '+checks+' 项聊天/分享组件检查通过（实际 React，合成边界，非云端/真机验收）';
}catch(error){document.getElementById('status').textContent='失败：'+error.message;console.error(error);}};

`;
// Resolve the same code-native palette as the actual app components.
modules['@/constants/brand'] = ts.transpileModule(readFileSync(resolve(root, 'src/constants/brand.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const bootstrap=`const process={env:{NODE_ENV:'development'}};const mocks={};const sources=${JSON.stringify(modules)};const loaded={};function require(id){if(mocks[id])return mocks[id];if(loaded[id])return loaded[id].exports;if(!sources[id])throw Error('Missing '+id);const module={exports:{}};loaded[id]=module;new Function('module','exports','require','process',sources[id])(module,module.exports,require,process);return module.exports;}`;
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Chat polish local QA</title><style>body{font:15px system-ui;max-width:800px;margin:24px auto;color:#243650}button,textarea{margin:4px;padding:10px}#screen{border:1px solid #ddd;padding:12px}li{margin:8px}</style><h1>私聊扩展组件检查</h1><p>仅本机合成数据，不连接云端、不向真实联系人发送。</p><button id="run">运行聊天检查</button><p id="status">等待检查</p><ol id="results"></ol><div id="screen"></div><script src="/fixture.js"></script></html>`;
createServer((req,res)=>{res.setHeader('Cache-Control','no-store');if(req.url==='/fixture.js'){res.setHeader('Content-Type','application/javascript; charset=utf-8');res.end(bootstrap+harness);}else{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);}}).listen(Number(process.env.SEAXX_QA_PORT || 0),'127.0.0.1',function(){console.log('Chat polish QA: http://127.0.0.1:'+this.address().port);});
