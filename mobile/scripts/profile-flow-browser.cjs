// Real Profile/unsaved-dialog React code; native/auth/repository boundaries are
// local mocks. Never loads Supabase or uses a real account, picker or upload.
// Node 24: run from mobile/, open the printed loopback URL, Run checks.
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
for (const name of ['profile-edit', 'focused-request', 'display-name', 'profile-role']) add('@/utils/' + name, 'src/utils/' + name + '.ts', true);
add('@/components/profile-role-picker', 'src/components/profile-role-picker.tsx', true);
add('@/utils/avatar-presets', 'src/utils/avatar-presets.ts', true);
add('@/components/avatar-preset-picker', 'src/components/avatar-preset-picker.tsx', true);
add('@/hooks/use-web-unsaved-warning', 'src/hooks/use-web-unsaved-warning.ts', true);
add('@/components/unsaved-changes-dialog', 'src/components/unsaved-changes-dialog.tsx', true);
add('profile-screen', 'src/app/(tabs)/profile.tsx', true);
add('@/components/profile-account', 'src/components/profile-account.tsx', true);
add('@/utils/home-masonry', 'src/utils/home-masonry.ts', true);
add('@/utils/profile-social', 'src/utils/profile-social.ts', true);
add('@/components/home-masonry', 'src/components/home-masonry.tsx', true);
add('settings-screen', 'src/app/settings.tsx', true);

const harness = `
mocks['@/components/recommendation-preferences']={RecommendationPreferences:()=>null}; // Tested independently.
// Collection behavior is covered by the actual SavedComments fixture separately.
const React=require('react'),h=React.createElement,{createRoot}=require('react-dom/client');
mocks['@/components/saved-comments']={SavedComments:()=>h('span',null,'评论收藏待检查')};
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const root=createRoot(document.getElementById('screen'));
let model={account:'owner',focused:true,screen:'profile'},writes=0,authWrites=0,reads=0,checks=0;
const Context=React.createContext(model);
const profiles={owner:{displayName:'本机用户',roleTitle:'运营',region:'洛杉矶',industry:'电商',bio:'原简介',expertiseSummary:'原经验',avatarPath:'',companyName:'原公司',companyPublic:false,companyEnabled:true},second:{displayName:'另一位本机用户',roleTitle:'',region:'',industry:'',bio:'',expertiseSummary:'',avatarPath:'',companyName:'',companyPublic:false,companyEnabled:true}};
let load=async id=>({...profiles[id]}),save=async(id,value)=>({...value}),signOut=async()=>({error:'本机模拟退出失败'}),lastPayload;
const view=({children,testID})=>h('div',{'data-testid':testID},children);
const text=({children,accessibilityLiveRegion})=>h('span',{'aria-live':accessibilityLiveRegion},children);
const press=({children,onPress,disabled,accessibilityLabel,accessibilityRole,accessibilityState})=>h('button',{onClick:onPress,disabled,'aria-label':accessibilityLabel,role:['checkbox','switch','tab'].includes(accessibilityRole)?accessibilityRole:undefined,'aria-checked':accessibilityState?.checked,'aria-selected':accessibilityState?.selected},children);
const field=({label,value,onChangeText,editable,maxLength,placeholder})=>h('label',null,label,h('textarea',{'aria-label':label,value,onChange:event=>onChangeText(event.target.value),disabled:editable===false,maxLength,placeholder}));
const primary=({label,onPress,disabled})=>h('button',{onClick:onPress,disabled},label);
const ui={MobileTopBar:({title,onBack,action})=>h('header',null,h('button',{onClick:onBack},'返回'),title,action),Screen:view,PageHeader:({title})=>h('h2',null,title),SectionHeader:({title})=>h('h3',null,title),Field:field,PrimaryButton:primary,FishAvatar:()=>h('span',null,'小鱼'),LoadingState:({label})=>h('p',null,label),EmptyState:({title})=>h('p',null,title),ErrorState:({message,onRetry})=>h('div',null,message,h('button',{onClick:onRetry},'重试加载资料'))};
mocks['@/components/policy-links']={PolicyLinks:()=>null};
mocks['@/data/admin-repository']={adminRepository:{}};
mocks['@/hooks/use-moderation-read']={useModerationRead:()=>({})};
mocks['@/hooks/use-home-likes']={useHomeLikes:()=>({states:new Map()})};
mocks['react-native']={useColorScheme:()=> 'light',View:view,ScrollView:view,KeyboardAvoidingView:view,Pressable:press,Modal:({visible,children})=>visible?h('div',{role:'dialog'},children):null,Platform:{OS:'web'},StyleSheet:{create:styles=>styles,flatten:value=>value,hairlineWidth:1}};
mocks['react-native-safe-area-context']={SafeAreaView:view};
let guard=false,prevent;
const navigate=screen=>{model.screen=screen;draw();};
const leave=()=>{if(guard)prevent({data:{action:{type:'BACK'}}});else navigate('profile');};
const navigation={dispatch:()=>navigate('profile')};
mocks['expo-router/react-navigation']={usePreventRemove:(enabled,callback)=>{guard=enabled;prevent=callback;}};
mocks['expo-router']={useLocalSearchParams:()=>({}),useNavigation:()=>navigation,useFocusEffect:callback=>{const focused=React.useContext(Context).focused;React.useEffect(()=>focused?callback():undefined,[callback,focused]);},Link:({children})=>children,router:{push:route=>navigate(route==='/profile-edit'?'edit':'settings'),canGoBack:()=>true,back:leave,replace:()=>navigate('profile')}};
let managementReady=false,accountPosts=[];
mocks['@/hooks/use-owned-post-service']={useOwnedPostService:()=>({phase:managementReady?'ready':'missing',state:null,retry(){}})};
mocks['@/auth/auth-context']={useAuth:()=>{const {account}=React.useContext(Context);return {clearRegistrationPhoto:()=>{},session:account?{user:{id:account,user_metadata:{}}}:null,isConfigured:true,isLoading:false,signOut:async()=>{authWrites++;return signOut();}};}};
mocks['expo-image-picker']={launchImageLibraryAsync:async()=>{throw Error('Unexpected native picker');}};
mocks['@/data/avatar-repository']={avatarRepository:{enabled:async()=>false,presetsEnabled:async()=>false,upload:async()=>{throw Error('Unexpected upload');}}};
mocks['./default-avatar']={DefaultAvatar:()=>h('span',null,'默认头像')};
mocks['@/utils/profile-avatar']={validateAvatarSelection:()=>{throw Error('Unexpected photo');}};
mocks['@/components/user-avatar']={UserAvatar:()=>h('span',null,'小鱼'),AvatarImage:()=>null};
mocks['@/components/account-number']={AccountNumber:()=>null};
mocks['@/components/social-icon']={SocialIcon:()=>null};
ui.ActionNotice=({message})=>h('p',null,message);
mocks['./product-ui']=ui;
mocks['./themed-text']={ThemedText:view};
mocks['@/components/profile-social-stats']={ProfileSocialStats:()=>h('span',null,'0关注 0粉丝 0获赞')};
mocks['@/hooks/use-theme']={useTheme:()=>({primary:'#126bff'})};
mocks['@/constants/theme']={Spacing:{one:4,two:8,three:12,four:16},Radius:{medium:12}};
mocks['@/components/themed-text']={ThemedText:text};mocks['./themed-text']=mocks['@/components/themed-text'];
mocks['@/components/product-ui']=ui;mocks['./product-ui']=ui;
mocks['@/data/community-repository']={communityRepository:{getProfile:async id=>{reads++;return load(id);},getAccountSummary:async()=>({posts:0,saves:0,comments:0}),listMyPosts:async()=>accountPosts,listMySavedPosts:async()=>[],updateProfile:async(id,value)=>{writes++;lastPayload={...value};const confirmed=await save(id,value);profiles[id]={...confirmed};return confirmed;}}};
ui.PostCover=({title})=>h('span',null,title);
const Profile=require('@/components/profile-account').ProfileAccountScreen,Settings=require('settings-screen').default;
const settle=()=>new Promise(resolve=>setTimeout(resolve,0));
async function step(action){await React.act(async()=>{action();await settle();});}
function draw(){root.render(h(Context.Provider,{value:{...model}},model.screen==='settings'?h(Settings):h(Profile,{editor:model.screen==='edit',key:model.screen})));}
function button(label){return [...document.querySelectorAll('#screen button')].find(e=>e.textContent.trim()===label||e.getAttribute('aria-label')===label);}
function input(label){return document.querySelector('#screen textarea[aria-label="'+label+'"]');}
function fill(label,value){const e=input(label);Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(e,value);e.dispatchEvent(new Event('input',{bubbles:true}));}
function content(){return document.getElementById('screen').textContent;}
function unloadBlocked(){const event=new Event('beforeunload',{cancelable:true});window.dispatchEvent(event);return event.defaultPrevented;}
function expect(condition,label){if(!condition)throw Error(label);checks++;const row=document.createElement('li');row.textContent='通过：'+label;document.getElementById('results').append(row);}
document.getElementById('run').onclick=async()=>{
 document.getElementById('run').disabled=true;
 try{
  await step(draw);expect(content().includes('原简介')&&!unloadBlocked(),'初始只展示确认资料');
  expect(document.querySelector('[aria-label="我的发布"]').textContent.includes('0'),'发布页签保留真实零');
  await step(()=>button('我的收藏').click());
  expect(content().includes('还没有收藏帖子')&&!content().includes('还没有发布内容')&&writes===0,'收藏切换只显示私人收藏，不写入');
  await step(()=>{managementReady=true;draw();});expect(!content().includes('管理 ›'),'本人收藏不混入发布管理入口');await step(()=>button('我的发布').click());expect(content().includes('管理 ›')&&!content().includes('回收站')&&!content().includes('存档'),'已启用时发布页只显示管理入口');managementReady=false;
  accountPosts=[{id:'p1',title:'横图标题',excerpt:'不应显示的完整正文',coverKind:'image',coverUrl:'local-image',coverWidth:1200,coverHeight:600,authorId:'owner',author:'本机用户',likeCount:3},{id:'p2',title:'竖图标题',coverKind:'image',coverUrl:'local-image',coverWidth:600,coverHeight:1000,authorId:'owner',author:'本机用户',likeCount:0},{id:'p3',title:'文字封面标题',authorId:'owner',author:'本机用户',likeCount:1}];
  await step(()=>{model.focused=false;draw();});await step(()=>{model.focused=true;draw();});
  expect(document.querySelector('[data-testid="home-column-0"]')&&document.querySelector('[data-testid="home-column-1"]')&&document.querySelectorAll('[data-testid^="home-tile-"]').length===3,'我的发布使用首页同款双列，三篇帖子各出现一次');
  expect(content().includes('横图标题')&&content().includes('竖图标题')&&!content().includes('不应显示的完整正文'),'卡片使用标题与作者点赞，不展示未排版正文');
  const goodLoad=load;load=async()=>{throw Error('合成断网');};await step(()=>{model.focused=false;draw();});await step(()=>{model.focused=true;draw();});
  expect(content().includes('横图标题')&&content().includes('原简介')&&content().includes('刷新失败，仍显示上次加载的资料。'),'重新读取失败仍保留已确认个人资料和帖子');load=goodLoad;await step(()=>button('重试加载资料').click());
  await step(()=>button('编辑个人资料').click());
  expect(!button('我的发布')&&!button('我的收藏')&&!button('设置')&&!input('显示名称')&&button('编辑昵称'),'编辑是独立页面，没有帖子页签和设置');
  await step(()=>button('编辑角色').click());
  await step(()=>button('角色：品牌主理人').click());expect(input('角色（选填）').value==='品牌主理人'&&writes===0,'角色预设不写入');
  await step(()=>button('角色：品牌主理人').click());expect(input('角色（选填）').value==='','角色可取消');
  await step(()=>fill('角色（选填）','独立站运营'));expect(input('角色（选填）').value==='独立站运营','允许自填角色');
  await step(()=>button('编辑公司').click());
  expect(document.querySelector('[role="switch"]').getAttribute('aria-checked')==='false','公司公开开关默认保留关闭状态');
  await step(()=>button('公开公司名称').click());expect(document.querySelector('[role="switch"]').getAttribute('aria-checked')==='true'&&writes===0,'整行开关仅改变本地公开选择');
  await step(()=>button('编辑昵称').click());await step(()=>fill('显示名称','  '));await step(()=>button('保存个人资料').click());
  expect(writes===0&&input('显示名称').value==='  '&&content().includes('显示名称不能为空'),'空名称不写入且保留输入');
  await step(()=>fill('显示名称','未保存名称'));expect(unloadBlocked(),'未保存修改触发网页离开保护');
  await step(()=>button('返回').click());expect(document.querySelector('[role="dialog"]')&&input('显示名称').value==='未保存名称','顶部返回先询问');
  await step(()=>button('继续编辑').click());const before=reads;
  await step(()=>{model.focused=false;draw();});await step(()=>{model.focused=true;draw();});
  expect(input('显示名称').value==='未保存名称'&&reads===before,'重新聚焦不会覆盖编辑输入');
  await step(leave);expect(document.querySelector('[role="dialog"]'),'导航返回手势同样保护未保存输入');await step(()=>button('继续编辑').click());
  save=async()=>{throw Error('本机模拟保存失败');};await step(()=>button('保存个人资料').click());
  expect(writes===1&&!input('显示名称').disabled&&input('显示名称').value==='未保存名称'&&content().includes('本机模拟保存失败'),'保存失败保留可编辑输入');
  let finish;save=()=>new Promise(resolve=>{finish=resolve;});await step(()=>{button('保存个人资料').click();button('保存个人资料').click();});
  expect(writes===2&&input('显示名称').disabled&&button('取消编辑').disabled&&button('编辑公司').disabled,'连续保存单请求，输入/取消/开关锁定');
  await step(()=>button('返回').click());expect(model.screen==='edit','保存过程中不能返回');
  await step(()=>finish({...profiles.owner,displayName:'最终确认名称',bio:'最终确认简介'}));
  expect(model.screen==='profile'&&!input('显示名称')&&content().includes('最终确认名称')&&content().includes('最终确认简介')&&!unloadBlocked(),'仅确认保存后返回主页，重新读取规范结果');
  await step(()=>button('编辑个人资料').click());await step(()=>button('编辑昵称').click());expect(input('显示名称').value==='最终确认名称','重新进入载入确认结果');
  await step(()=>button('编辑公司').click());await step(()=>fill('公司（选填，自述）','  '));await step(()=>button('公开公司名称').click());save=async(id,value)=>({...value});await step(()=>button('保存个人资料').click());
  expect(lastPayload.companyName===''&&lastPayload.companyPublic===false&&!content().includes('原公司'),'清空公司一并取消公开');
  await step(()=>button('编辑个人资料').click());await step(()=>button('编辑个人简介').click());await step(()=>fill('个人简介（公开，可选）','待放弃'));await step(()=>button('取消编辑').click());await step(()=>button('放弃修改并离开').click());
  expect(model.screen==='profile'&&!content().includes('待放弃')&&content().includes('最终确认简介'),'放弃不写入并回主页');
  await step(()=>button('编辑个人资料').click());await step(()=>button('编辑昵称').click());await step(()=>fill('显示名称',' 最终确认名称 '));await step(()=>button('返回').click());expect(model.screen==='profile'&&!document.querySelector('[role="dialog"]'),'仅首尾空格无需确认');
  await step(()=>button('编辑个人资料').click());await step(()=>button('编辑昵称').click());await step(()=>fill('显示名称','上一账户草稿'));await step(()=>{model.account='second';draw();});
  await step(()=>button('编辑昵称').click());expect(input('显示名称').value==='另一位本机用户'&&!content().includes('上一账户草稿'),'账户切换隔离编辑数据');
  await step(()=>{model.account=null;draw();});expect(!input('显示名称')&&!unloadBlocked(),'退出账户后无旧表单和离开提醒');
  load=async()=>{throw Error('模拟加载失败');};await step(()=>{model.account='owner';model.screen='edit';draw();});
  expect(button('保存个人资料').disabled&&content().includes('个人资料加载失败'),'加载失败不能保存空替代资料');
  load=async id=>({...profiles[id]});await step(()=>button('重试加载资料').click());await step(()=>button('编辑昵称').click());expect(input('显示名称').value==='最终确认名称'&&!button('保存个人资料').disabled,'主动重试恢复编辑');
  await step(()=>button('返回').click());await step(()=>button('设置').click());await step(()=>button('退出登录').click());await step(()=>button('确认退出登录').click());
  expect(authWrites===1&&content().includes('退出未成功'),'设置退出检查Auth返回错误，不伪报成功');
  document.getElementById('status').textContent='全部 '+checks+' 项独立编辑/账户检查通过（本机模拟，非云端或真机验收）';
 }catch(error){document.getElementById('status').textContent='失败：'+error.message;}
};
`;
// Resolve the same code-native palette as the actual app components.
modules['@/constants/brand'] = ts.transpileModule(readFileSync(resolve(root, 'src/constants/brand.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const bootstrap = `const process={env:{NODE_ENV:'development'}};const mocks={};const sources=${JSON.stringify(modules)};const loaded={};function require(id){if(mocks[id])return mocks[id];if(loaded[id])return loaded[id].exports;if(!sources[id])throw Error('Fixture module missing: '+id);const module={exports:{}};loaded[id]=module;new Function('module','exports','require','process',sources[id])(module,module.exports,require,process);return module.exports;}`;
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Profile flow — local QA</title><style>body{font:16px system-ui;max-width:850px;margin:24px auto;color:#182333}button,textarea{margin:6px;padding:10px}label{display:block}#screen{border:1px solid #ddd;padding:12px}li{margin:8px}</style><h1>个人资料与账户组件回归</h1><p>仅本机合成数据；不连接 Supabase，不修改真实账户。</p><button id="run">运行组件检查</button><p id="status">等待检查</p><ol id="results"></ol><div id="screen"></div><script src="/fixture.js"></script></html>`;
createServer((req,res)=>{
 res.setHeader('Cache-Control','no-store');
 if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);}
 else if(req.url==='/fixture.js'){res.setHeader('Content-Type','application/javascript; charset=utf-8');res.end(bootstrap+harness);}
 else{res.statusCode=404;res.end();}
}).listen(0,'127.0.0.1',function(){console.log('Local Profile QA: http://127.0.0.1:'+this.address().port);});
