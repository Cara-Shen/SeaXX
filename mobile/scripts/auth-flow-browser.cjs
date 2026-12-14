// Actual React sign-in, fields and account-keyed root; all Auth/native boundaries
// are local mocks. No credentials, real login, email or Supabase connection.
const { createServer } = require('node:http');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ts = require('typescript');
const root = resolve(__dirname, '..'), sources = {};
function add(id, file, typed = false) {
  const text = readFileSync(resolve(root, file), 'utf8');
  sources[id] = typed ? ts.transpileModule(text, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText : text;
}
for (const [id, file] of Object.entries({ react: 'react/cjs/react.development.js', 'react/jsx-runtime': 'react/cjs/react-jsx-runtime.development.js', 'react-dom': 'react-dom/cjs/react-dom.development.js', 'react-dom/client': 'react-dom/cjs/react-dom-client.development.js', scheduler: 'scheduler/cjs/scheduler.development.js' })) add(id, 'node_modules/' + file);
for (const [id, file] of Object.entries({ 'sign-in': 'app/sign-in.tsx', layout: 'app/_layout.tsx', '@/components/auth-screen': 'components/auth-screen.tsx', '@/auth/credentials': 'auth/credentials.ts', './password-recovery.ts': 'auth/password-recovery.ts', '@/utils/avatar-presets': 'utils/avatar-presets.ts', '@/utils/focused-request': 'utils/focused-request.ts', '@/utils/publish-draft': 'utils/publish-draft.ts', './body-references.ts': 'utils/body-references.ts', './cover-style': 'utils/cover-style.ts', '@/constants/brand': 'constants/brand.ts', '@/components/avatar-preset-picker': 'components/avatar-preset-picker.tsx' })) add(id, 'src/' + file, true);
sources.layout += '\nexports.AccountPublishing = AccountPublishing;';
add('@/components/home-region', 'src/components/home-region.tsx', true);
add('@/utils/city-options', 'src/utils/city-options.ts', true);
const bootstrap = `const process={env:{NODE_ENV:'development'}},sources=${JSON.stringify(sources)},mocks={},loaded={};function require(id){if(mocks[id])return mocks[id];if(loaded[id])return loaded[id].exports;if(!sources[id])throw Error('Missing mock: '+id);const m={exports:{}};loaded[id]=m;new Function('require','module','exports','process',sources[id])(require,m,m.exports,process);return m.exports;}`;
const harness = `
const React=require('react'),h=React.createElement,{createRoot}=require('react-dom/client');
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const root=createRoot(document.getElementById('screen')),Context=React.createContext(null);
let model={session:null,isLoading:false,screen:'sign-in'},routes=[],calls=0,checks=0;
let signIn=async()=>({error:'本机模拟失败'}),signUp=async()=>({error:null,needsEmailConfirmation:true});
const view=({children})=>h('div',null,children),text=({children})=>h('span',null,children);
const press=({children,onPress,disabled,accessibilityLabel,accessibilityRole,accessibilityState})=>h('button',{onClick:onPress,disabled,'aria-label':accessibilityLabel,role:accessibilityRole==='radio'?'radio':undefined,'aria-checked':accessibilityState?.selected},children);
const input=React.forwardRef(({value,onChangeText,editable,accessibilityLabel,secureTextEntry},ref)=>h('input',{ref,value,'aria-label':accessibilityLabel,disabled:editable===false,type:secureTextEntry?'password':'text',onChange:event=>onChangeText?.(event.target.value)}));
mocks['react-native']={View:view,ScrollView:view,KeyboardAvoidingView:view,TextInput:input,Pressable:press,Platform:{OS:'web'},useColorScheme: () => 'light', StyleSheet:{create:x=>x}};
mocks['react-native-safe-area-context']={SafeAreaView:view};
mocks['@/hooks/use-theme']={useTheme:()=>({background:'#fff',backgroundElement:'#fff',border:'#ddd',primaryStrong:'#126B78',text:'#142F35',textSecondary:'#526E73'})};
mocks['./social-icon']={SocialIcon:()=>null};mocks['@/components/themed-text']={ThemedText:text};mocks['./themed-text']={ThemedText:text};mocks['./default-avatar']={DefaultAvatar:()=>null};
mocks['@/constants/policies']={policyVersion:'fixture'};
mocks['@/components/policy-links']={PolicyLinks:()=>null};
mocks['@/components/policy-gate']={PolicyGate:()=>null};
mocks['@/components/registration-photo']={RegistrationPhoto:()=>null};
mocks['@/components/fish-avatar']={FishAvatar:()=>h('span',null,'SeaXX')};
mocks['@/components/product-ui']={MobileTopBar:({title,onBack})=>h('header',null,h('button',{onClick:onBack},'返回'),title),PrimaryButton:({label,onPress,disabled,busy})=>h('button',{disabled:disabled||busy,onClick:onPress},label),ActionNotice:({message,tone})=>h('p',{'data-tone':tone},message),LoadingState:({label})=>h('p',null,label),EmptyState:({title})=>h('p',null,title)};
mocks['@/data/avatar-repository']={avatarRepository:{presetsEnabled:async()=>true}};
mocks['@/data/supabase-storage']={authStorage:{getItem:()=>null}};
mocks['@/constants/theme']={Colors:{light:{}},Spacing:{two:8,three:12,four:16}};
mocks['@/components/publish-entry']={PublishEntryProvider:({children})=>children};
mocks['expo-status-bar']={StatusBar:()=>null};
const navigate=path=>{routes.push(path);model.screen=path;draw();};
mocks['expo-router']={DefaultTheme:{colors:{}},ThemeProvider:view,Stack:()=>null,router:{canGoBack:()=>false,replace:navigate,push:navigate}};
mocks['@/auth/auth-context']={useAuth:()=>({...React.useContext(Context),isConfigured:true,signIn:async(...args)=>{calls++;return signIn(...args);},signUp:async(...args)=>{calls++;return signUp(...args);}}),AuthProvider:view};
const SignIn=require('sign-in').default,{AccountPublishing}=require('layout'),{credentialErrorMessage}=require('@/auth/credentials');
function draw(){root.render(h(Context.Provider,{value:{...model}},h(AccountPublishing,null,model.screen==='sign-in'?h(SignIn):h('p',null,'目标页：'+model.screen))));}
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
async function step(fn){await React.act(async()=>{fn();await tick();});}
const field=label=>document.querySelector('#screen input[aria-label="'+label+'"]');
const button=label=>[...document.querySelectorAll('#screen button')].find(x=>x.getAttribute('aria-label')===label||x.textContent===label);
function fill(label,value){const e=field(label);Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,value);e.dispatchEvent(new Event('input',{bubbles:true}));}
function expect(value,label){if(!value)throw Error(label);checks++;const li=document.createElement('li');li.textContent='通过：'+label;document.getElementById('results').append(li);}
async function fresh(){await step(()=>{model.screen='away';draw();});routes=[];await step(()=>{model={session:null,isLoading:false,screen:'sign-in'};draw();});}
async function credentials(){await step(()=>{fill('邮箱','qa@example.invalid');fill('密码',' password ');});}
document.getElementById('run').onclick=async()=>{
 document.getElementById('run').disabled=true;
 try{
  await step(draw);expect(field('邮箱')&&field('密码').type==='password','访客显示邮箱密码，密码默认隐藏');
  await credentials();const original=field('密码');await step(()=>button('显示密码').click());expect(field('密码')===original&&field('密码').type==='text'&&field('密码').value===' password ','显隐不重建输入框、不改写密码空格');
  await step(()=>button('清除密码').click());expect(field('密码').value===''&&field('邮箱').value==='qa@example.invalid'&&document.activeElement===field('密码'),'一键清密码仅清本项并保留焦点');
  await step(()=>fill('密码',' password '));await step(()=>button('清除邮箱').click());expect(field('邮箱').value===''&&field('密码').value===' password '&&document.activeElement===field('邮箱'),'一键清邮箱不清密码');
  await step(()=>fill('邮箱','qa@example.invalid'));let settle;signIn=()=>new Promise(resolve=>{settle=resolve;});
  await step(()=>{button('登录').click();button('登录')?.click();});expect(calls===1&&button('清除密码').disabled&&button('清除邮箱').disabled&&button('隐藏密码').disabled&&button('返回').disabled===false,'发送只提交一次，输入清除和显隐锁定');
  await step(()=>button('返回').click());expect(routes.length===0,'发送中返回不会中断本次流程');
  await step(()=>settle({error:credentialErrorMessage({code:'invalid_credentials'},'signIn')}));expect(document.getElementById('screen').textContent.includes('邮箱或密码不正确')&&field('密码').value===' password '&&!field('密码').disabled,'密码错误中文提示，输入保留可重试');
  await step(()=>button('登录').click());await step(()=>{model.session={user:{id:'owner',user_metadata:{}}};draw();});expect(model.screen==='/profile'&&routes.length===1&&!field('邮箱'),'真实账号key重挂载发生在响应前，确认会话仍自动离开登录页');
  await step(()=>settle({error:null}));expect(routes.length===1,'旧表单迟到的成功响应不再次跳转');
  await step(()=>{model.screen='sign-in';draw();});expect(model.screen==='/profile'&&routes.length===2&&!field('邮箱'),'已登录再进入登录地址不会再次露出登录表单');
  await fresh();await step(()=>{model.session={user:{id:'new-owner',user_metadata:{avatar_setup_requested:true}}};draw();});expect(model.screen==='/profile'&&routes.length===1,'新用户登录后直接进入主页');
  await fresh();await step(()=>{model.isLoading=true;draw();});expect(!field('邮箱')&&routes.length===0,'会话初始化时不露出可提交登录表单');
  await step(()=>{model.session={user:{id:'owner',user_metadata:{}}};draw();});expect(routes.length===0,'会话仍初始化时不提前导航');
  await step(()=>{model.isLoading=false;draw();});expect(model.screen==='/profile'&&routes.length===1,'确认初始化完成后只导航一次');
  await fresh();await credentials();signIn=async()=>{throw Error('synthetic offline');};await step(()=>button('登录').click());expect(field('密码').value===' password '&&document.getElementById('screen').textContent.includes('检查网络')&&!button('清除密码').disabled,'网络失败保留输入并释放控件');
  await step(()=>button('还没有账户？创建账户').click());
  expect(button('注册').disabled && !document.querySelector('#screen [role="radio"]'),'注册头像默认收起，协议未勾选不能提交');
  await step(()=>button('更换注册头像').click());expect(field('名称（选填）')&&field('密码').type==='password'&&document.querySelectorAll('#screen [role="radio"]').length===6,'注册仍有名称和六款头像，模式切换恢复密码隐藏');
  await step(()=>button('同意注册协议').click());await step(()=>button('注册').click());expect(document.querySelector('[data-tone="success"]')&&routes.length===0&&field('密码').value===' password ','待邮箱确认的注册不误跳登录后页面，保留表单');
  await fresh();await credentials();signIn=()=>new Promise(resolve=>{settle=resolve;});await step(()=>button('登录').click());await step(()=>{model.screen='away';draw();});await step(()=>settle({error:null}));expect(routes.length===0,'已离开表单忽略迟到登录响应');
  document.getElementById('status').textContent='全部 '+checks+' 项通过：真实 React／账号key重挂载，本机模拟，未连接云端或登录真实账号。';
 }catch(error){document.getElementById('status').textContent='失败：'+error.message;}
};
draw();
`;
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>SeaXX Auth local QA</title><style>body{font:16px system-ui;max-width:850px;margin:24px auto}button,input{margin:5px;padding:10px}#screen{border:1px solid #ddd;padding:16px}li{margin:8px}</style><h1>登录与账号切换本机回归</h1><p>仅合成账号和模拟认证，不连接 Supabase，不发送邮件。</p><button id="run">运行检查</button><p id="status">等待检查</p><ol id="results"></ol><div id="screen"></div><script src="/fixture.js"></script></html>`;
createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);}
  else if(req.url==='/fixture.js'){res.setHeader('Content-Type','application/javascript; charset=utf-8');res.end(bootstrap+harness);}
  else{res.statusCode=404;res.end();}
}).listen(0,'127.0.0.1',function(){console.log('Local Auth QA: http://127.0.0.1:'+this.address().port);});
