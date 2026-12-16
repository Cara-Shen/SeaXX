// Actual React/report panel/repository/helpers, with native and transport mocks.
// No Supabase configuration/session is loaded. Node 24, loopback URL, Run checks.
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
for (const name of ['moderation','post-report', 'post-interactions', 'focused-request', 'direct-messaging', 'messaging-request', 'comment-discussion', 'display-name']) add('@/utils/' + name, 'src/utils/' + name + '.ts', true);
add('./direct-messaging.ts', 'src/utils/direct-messaging.ts', true);
add('@/data/post-report-repository', 'src/data/post-report-repository.ts', true);
add('@/data/comment-discussion-repository', 'src/data/comment-discussion-repository.ts', true);
add('./report-reasons','src/components/report-reasons.tsx',true);
add('history', 'src/app/safety-history.tsx', true);
add('panel', 'src/components/post-report-panel.tsx', true);
add('toast', 'src/components/report-toast.tsx', true);
const harness = `
const React=require('react'),h=React.createElement,{createRoot}=require('react-dom/client');
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const root=createRoot(document.getElementById('screen'));
const ownerA='11111111-1111-4111-8111-111111111111',ownerB='22222222-2222-4222-8222-222222222222',post='33333333-3333-4333-8333-333333333333';
let owner=ownerA,visible=true,enabled='ready',tokens=0,checks=0,calls=[],ledger=new Map(),submit,commentMode=false,notify=false,notices=0;
const comment='55555555-5555-4555-8555-555555555555';
const view=({children})=>h('div',null,children),text=({children,accessibilityLiveRegion})=>h('span',{'aria-live':accessibilityLiveRegion},children);
const press=({children,onPress,disabled,accessibilityLabel})=>h('button',{onClick:onPress,disabled,'aria-label':accessibilityLabel},children);
const modal=({visible,children,onDismiss})=>{const previous=React.useRef(visible);React.useEffect(()=>{if(previous.current&&!visible)onDismiss?.();previous.current=visible;},[visible,onDismiss]);return visible?h('div',{role:'dialog'},children):null;};
mocks['react-native']={useColorScheme:()=> 'light',View:view,ScrollView:view,KeyboardAvoidingView:view,Modal:modal,Pressable:press,TextInput:({value,onChangeText,editable,accessibilityLabel})=>h('textarea',{value,onChange:e=>onChangeText(e.target.value),disabled:editable===false,'aria-label':accessibilityLabel}),Platform:{OS:'web'},StyleSheet:{create:x=>x}};
mocks['react-native-safe-area-context']={SafeAreaView:view};
mocks['expo-modules-core']={uuid:{v4:()=> '44444444-4444-4444-8444-'+String(++tokens).padStart(12,'0')}};
mocks['./themed-text']={ThemedText:text};
mocks['./product-ui']={Chip:press,PrimaryButton:({label,onPress,disabled})=>h('button',{onClick:onPress,disabled},label)};
function row(params,actor){return {id:params.p_report_id,reporter_id:actor,post_id:params.p_post_id??post,comment_id:params.p_comment_id,reason_code:'community_post',details:params.p_reason,status:'submitted',created_at:'2026-10-11T12:00:00Z'};}
submit=async(params,actor)=>({data:row(params,actor),error:null});
mocks['./supabase']={supabase:{rpc(name,params){const actor=owner;calls.push({name,params,actor});return {retry(value){if(value!==false)throw Error('Automatic retry');return this;},abortSignal(){return this;},then(yes,no){return Promise.resolve().then(()=>{
 if(name==='post_reports_enabled'||name==='comment_reports_enabled')return enabled==='missing'?{data:null,error:{code:'PGRST202'}}:enabled==='error'?{data:null,error:{code:'42501'}}:{data:true,error:null};
 if(name==='read_post_report'||name==='read_comment_report')return {data:ledger.get(params.p_report_id)??null,error:null};
 if(name==='submit_post_report'||name==='submit_comment_report')return submit(params,actor);
 throw Error('Unexpected RPC');
}).then(yes,no);}};}}};
const Panel=require('panel').PostReportPanel,Toast=require('toast').ReportToast;
const settle=()=>new Promise(resolve=>setTimeout(resolve,0));
async function step(fn){await React.act(async()=>{fn();await settle();});}
function draw(){root.render(h(React.Fragment,null,h(Panel,{key:owner+post+commentMode,ownerId:owner,postId:post,commentId:commentMode?comment:undefined,visible,onClose:()=>{visible=false;draw();},onConfirmed:notify?()=>{notices++;draw();}:undefined}),notices?h(Toast,{key:notices}):null));}
function button(label){return [...document.querySelectorAll('#screen button')].find(e=>e.getAttribute('aria-label')===label||e.textContent===label);}
function input(){return document.querySelector('#screen textarea');}
function fill(value){Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(input(),value);input().dispatchEvent(new Event('input',{bubbles:true}));}
function body(){return document.getElementById('screen').textContent;}
function writes(){return calls.filter(c=>c.name==='submit_post_report'||c.name==='submit_comment_report');}
function expect(condition,label){if(!condition)throw Error(label);checks++;const li=document.createElement('li');li.textContent='通过：'+label;document.getElementById('results').append(li);}
document.getElementById('run').onclick=async()=>{
 document.getElementById('run').disabled=true;
 try{
  await step(draw);expect(writes().length===0&&button('提交举报').disabled,'打开只检查服务，空原因不能提交');
  await step(()=>button('垃圾广告').click());expect(input().value===''&&!button('提交举报').disabled,'点选原因可直接提交');
  await step(()=>fill('字'.repeat(495)));expect(!button('提交举报').disabled&&body().includes('500/500'),'合并预设与补充说明后最多 500 字');
  await step(()=>button('垃圾广告').click());expect(input().value.length===495&&body().includes('495/500'),'取消预设不会清空补充说明');
  await step(()=>button('疑似诈骗').click());await step(()=>fill('字'.repeat(496)));await step(()=>button('提交举报').click());
  expect(writes().length===0&&!input().disabled&&button('提交举报').disabled&&body().includes('精简至 500'),'过长原因本地拦截并保留可编辑输入');
  await step(()=>fill('仅本机合成举报'));await step(()=>button('关闭帖子举报').click());await step(()=>{visible=true;draw();});
  expect(input().value==='仅本机合成举报'&&writes().length===0,'关闭重开保留本次原因，不隐式提交');
  let reject;submit=()=>new Promise((yes,no)=>{reject=no;});await step(()=>{button('提交举报').click();button('提交举报')?.click();});
  expect(writes().length===1&&writes()[0].params.p_reason==='疑似诈骗：仅本机合成举报'&&input().disabled&&button('关闭帖子举报').disabled,'连续点击只发一次，等待锁定输入和关闭');
  await step(()=>reject(Error('本机丢响应')));
  expect(input().value==='仅本机合成举报'&&input().disabled&&button('重试本次举报')&&body().includes('尚未确认'),'失败不冒充成功，原编号/原因保留并锁定');
  await step(()=>button('核对帖子举报结果').click());expect(writes().length===1&&body().includes('暂未查到'),'核对只读取，不自动重新提交');
  let finish;submit=(params,actor)=>new Promise(resolve=>{finish=()=>resolve({data:row(params,actor),error:null});});
  await step(()=>{button('重试本次举报').click();button('重试本次举报')?.click();});
  expect(writes().length===2&&JSON.stringify(writes()[0].params)===JSON.stringify(writes()[1].params),'主动重试沿用准确编号/原因，防重复点击');
  await step(()=>finish());expect(!input()&&body().includes('举报已提交')&&body().includes(writes()[0].params.p_report_id),'准确确认后展示回执，不提前显示成功');
  await step(()=>button('完成').click());await step(()=>{visible=true;draw();});expect(!input()&&writes().length===2&&body().includes('回执'),'同页面重开保留回执，不新建举报');
  await step(()=>{owner=ownerB;draw();});expect(input().value===''&&!body().includes('仅本机合成举报'),'账户变更不携带原原因或回执');
  await step(()=>fill('已写入但响应丢失的本机举报'));
  submit=async(params,actor)=>{ledger.set(params.p_report_id,row(params,actor));throw Error('lost');};await step(()=>button('提交举报').click());const before=writes().length;
  await step(()=>button('核对帖子举报结果').click());expect(writes().length===before&&body().includes('举报已提交'),'读取已确认回执后完成，不再次写入');
  enabled='missing';await step(()=>{owner=ownerA;draw();});expect(button('提交举报').disabled&&body().includes('尚待启用'),'迁移未启用明确提示且禁用提交');
  enabled='error';await step(()=>{owner=ownerB;draw();});expect(button('提交举报').disabled&&button('重试举报服务检查'),'服务检查失败显示可重试，不当作已启用');
  enabled='ready';await step(()=>button('重试举报服务检查').click());expect(!input().disabled&&button('提交举报').disabled,'主动检查恢复正常，仍不提交空原因');
  await step(()=>{commentMode=true;owner=ownerA;draw();});expect(input().getAttribute('aria-label')==='评论举报原因'&&button('关闭评论举报')&&body().includes('举报评论'),'同一安全表单支持评论举报，不混淆帖子对象');
  submit=async(params,actor)=>({data:{...row(params,actor),comment_id:post},error:null});await step(()=>fill('本机评论问题'));await step(()=>button('提交举报').click());
  expect(!body().includes('举报已提交')&&input().disabled&&button('重试本次举报'),'错误评论回执不能冒充提交成功');
  const pending=writes().at(-1).params;submit=async(params,actor)=>({data:row(params,actor),error:null});await step(()=>button('重试本次举报').click());
  expect(body().includes('举报已提交')&&JSON.stringify(writes().at(-1).params)===JSON.stringify(pending)&&pending.p_comment_id===comment,'重试评论举报沿用编号和准确对象，确认后显示回执');
  const beforeCommentReopen=writes().length;await step(()=>button('完成').click());await step(()=>{visible=true;draw();});expect(writes().length===beforeCommentReopen&&body().includes('回执'),'重开评论举报保留回执，不自动重发');
  await step(()=>{owner=ownerB;notify=true;draw();});await step(()=>fill('仅本机浮窗检查'));
  submit=async()=>{throw Error('lost');};await step(()=>button('提交举报').click());expect(notices===0&&visible,'未确认举报不收起表单或显示成功浮窗');
  submit=async(params,actor)=>({data:row(params,actor),error:null});await step(()=>button('重试本次举报').click());expect(notices===1&&!visible&&body().includes('举报已收到'),'准确回执后先关闭表单，再只显示一次浮窗');
  const beforeReopen=writes().length;await step(()=>{visible=true;draw();});expect(notices===1&&writes().length===beforeReopen&&body().includes('回执'),'再开仍可读回执，不重复通知或提交');
  let blocked=[{profile_id:ownerA,display_name:'小屿',avatar_path:'preset/ray-v1',account_number:'0000012'},{profile_id:post,display_name:'alex'}],unblocked=[];
  let historyMode='blocks';
  mocks['expo-router']={useLocalSearchParams:()=>({mode:historyMode}),useFocusEffect:fn=>React.useEffect(fn,[fn])};
  mocks['@/auth/auth-context']={useAuth:()=>({session:{user:{id:ownerB}}})};
  mocks['@/components/themed-text']=mocks['./themed-text'];
  mocks['@/components/product-ui']={...mocks['./product-ui'],Screen:view,MobileTopBar:view,LoadingState:view};
  mocks['@/components/user-avatar']={UserAvatar:({avatarPath})=>h('span',null,avatarPath)};
  mocks['@/components/social-icon']={SocialIcon:()=>null};
  mocks['@/data/moderation-repository']={moderationRepository:{blocks:async()=>blocked}};
  mocks['@/data/messaging-repository']={messagingRepository:{block:async(id,value)=>{if(value!==false)throw Error('unexpected block');unblocked.push(id);blocked=blocked.filter(r=>r.profile_id!==id);}}};
  await step(()=>root.render(h(require('history').default)));
  const initials=()=>[...document.querySelectorAll('#screen button span')].map(e=>e.textContent);
  expect(initials().includes('preset/ray-v1')&&body().includes('0000012')&&initials().includes('A')&&body().includes('已拉黑 · 2 人'),'黑名单显示当前头像和账号号，旧接口保留首字占位');
  await step(()=>button('解除拉黑，小屿，0000012').click());await step(()=>button('取消').click());
  expect(!unblocked.length&&!button('确认解除拉黑'),'取消解除不会改动名单');
  await step(()=>button('解除拉黑，alex').click());await step(()=>button('确认解除拉黑').click());
  expect(unblocked.length===1&&unblocked[0]===post&&body().includes('小屿')&&!body().includes('alex')&&body().includes('已拉黑 · 1 人'),'确认仅解除所选用户并更新人数');
  historyMode='receipts';
  mocks['@/data/moderation-repository'].reportKinds={post:'帖子',comment:'评论',direct:'私信'};
  mocks['@/data/moderation-repository'].moderationRepository.receipts=async()=>[{report_id:post,kind:'post',status:'reviewed',subject:'本机测试标题',created_at:'2026-12-13T12:00:00Z',reason:'测试原因'},
    {report_id:comment,kind:'comment',status:'submitted',subject:'《公开帖子》下的评论',created_at:'2026-12-13T12:01:00Z',reason:'不实信息'},
    {report_id:ownerA,kind:'direct',status:'reviewing',subject:'同行 · 0000012',created_at:'2026-12-13T12:02:00Z',reason:'骚扰辱骂'}];
  await step(()=>root.render(h(require('history').default)));
  expect(body().includes('《公开帖子》下的评论')&&body().includes('同行 · 0000012')&&body().includes('骚扰辱骂'),'评论和私信回执显示可见对象说明和本人的举报理由');
  expect(body().includes('本机测试标题')&&body().includes('已审核')&&!body().includes('reviewed'),'本人举报回执展示帖子标题及已审核中文状态');
  document.getElementById('status').textContent='全部 '+checks+' 项举报组件检查通过（真实 React/仓库，本机传输模拟，非云端/真机验收）';
 }catch(error){document.getElementById('status').textContent='失败：'+error.message;}
};
`;
// Resolve the same code-native palette as the actual app components.
modules['@/constants/brand'] = ts.transpileModule(readFileSync(resolve(root, 'src/constants/brand.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const bootstrap=`const process={env:{NODE_ENV:'development'}},mocks={},sources=${JSON.stringify(modules)},loaded={};function require(id){if(id.startsWith('./')&&id.endsWith('.ts'))id='@/utils/'+id.slice(2,-3);if(mocks[id])return mocks[id];if(loaded[id])return loaded[id].exports;if(!sources[id])throw Error('Missing fixture module '+id);const module={exports:{}};loaded[id]=module;new Function('require','module','exports','process',sources[id])(require,module,module.exports,process);return module.exports;}`;
new Function(bootstrap+harness); // Fail locally before serving an invalid fixture.
const html=`<!doctype html><html lang="zh"><meta charset="utf-8"><title>Post report — local QA</title><style>body{font:16px system-ui;max-width:850px;margin:24px auto;color:#182333}button,textarea{margin:6px;padding:10px}#screen{border:1px solid #ddd;padding:12px}li{margin:8px}</style><h1>帖子举报组件回归</h1><p>仅本机合成账户/帖子/举报；不连接 Supabase。</p><button id="run">运行本机检查</button><p id="status">等待检查</p><ol id="results"></ol><div id="screen"></div><script src="/fixture.js"></script></html>`;
createServer((req,res)=>{
 res.setHeader('Cache-Control','no-store');
 if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);}
 else if(req.url==='/fixture.js'){res.setHeader('Content-Type','application/javascript; charset=utf-8');res.end(bootstrap+harness);}
 else{res.statusCode=404;res.end();}
}).listen(0,'127.0.0.1',function(){console.log('Local Report QA: http://127.0.0.1:'+this.address().port);});
