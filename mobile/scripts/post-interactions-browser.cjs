// Real Post Detail/React and interaction helpers, with local-only native,
// navigation/auth/read/write boundaries. No Supabase, account or cloud data.
// Run with Node 24, open the loopback URL and click Run checks.
const { createServer } = require('node:http');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ts = require('typescript');
const babel = require('@babel/core');
const root = resolve(__dirname, '..'), modules = {};
function add(id, path, typescript = false) {
  let source = readFileSync(resolve(root, path), 'utf8');
  if (id === '@/hooks/use-comment-engagement') {
    if (process.env.COMMENT_BASELINE === '1') source = source.replace(/['"]use no memo['"];?/, '');
    source = babel.transformSync(source, { filename: resolve(root, path), configFile: false, babelrc: false,
      presets: ['babel-preset-expo'], caller: { name: 'metro', platform: 'ios', supportsStaticESM: true, supportsReactCompiler: true, isDev: true } }).code;
  }
  modules[id] = typescript ? ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  } }).outputText : source;
}
add('react', 'node_modules/react/cjs/react.development.js');
add('react/compiler-runtime', 'node_modules/react/cjs/react-compiler-runtime.development.js');
add('react/jsx-runtime', 'node_modules/react/cjs/react-jsx-runtime.development.js');
add('react-dom', 'node_modules/react-dom/cjs/react-dom.development.js');
add('react-dom/client', 'node_modules/react-dom/cjs/react-dom-client.development.js');
add('scheduler', 'node_modules/scheduler/cjs/scheduler.development.js');
for (const name of ['asyncToGenerator', 'slicedToArray']) add('@babel/runtime/helpers/' + name, 'node_modules/@babel/runtime/helpers/' + name + '.js');
for (const name of ['arrayWithHoles', 'iterableToArrayLimit', 'unsupportedIterableToArray', 'nonIterableRest', 'arrayLikeToArray']) add('./' + name + '.js', 'node_modules/@babel/runtime/helpers/' + name + '.js');
for (const name of ['city-options', 'post-place', 'moderation', 'post-interactions', 'focused-request', 'comment-extras', 'profile-edit', 'display-name', 'comment-discussion', 'post-report', 'direct-messaging', 'profile-social']) {
  add('@/utils/' + name, 'src/utils/' + name + '.ts', true);
}
add('./city-options.ts', 'src/utils/city-options.ts', true);
add('@/utils/home-masonry', 'src/utils/home-masonry.ts', true);
add('@/components/home-masonry', 'src/components/home-masonry.tsx', true);
add('@/utils/chat-content', 'src/utils/chat-content.ts', true);
add('post-screen', 'src/app/post/[id].tsx', true);
add('profile-screen', 'src/app/(tabs)/profile.tsx', true);
add('@/components/profile-account', 'src/components/profile-account.tsx', true);
add('@/utils/avatar-presets', 'src/utils/avatar-presets.ts', true);
add('@/components/avatar-preset-picker', 'src/components/avatar-preset-picker.tsx', true);
add('@/components/profile-role-picker', 'src/components/profile-role-picker.tsx', true);
add('@/utils/profile-role', 'src/utils/profile-role.ts', true);
add('@/hooks/use-comment-engagement', 'src/hooks/use-comment-engagement.ts', true);
add('@/components/comment-thread-list', 'src/components/comment-thread-list.tsx', true);
add('@/components/content-share-panel', 'src/components/content-share-panel.tsx', true);
add('@/components/report-toast', 'src/components/report-toast.tsx', true);
add('@/components/saved-comments', 'src/components/saved-comments.tsx', true);
add('@/utils/owned-posts', 'src/utils/owned-posts.ts', true);

const harness = `
mocks['./direct-recipient-picker']={DirectRecipientPicker:()=>null};
mocks['@/data/messaging-repository']={messagingRepository:{inbox:async()=>({entries:[]})}};
const React=require('react'),h=React.createElement,{createRoot}=require('react-dom/client');
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const root=createRoot(document.getElementById('screen'));
const sessions={owner:{user:{id:'local-owner',user_metadata:{}}},second:{user:{id:'local-second',user_metadata:{}}}};
let model={account:'owner',focused:true,screen:'post'};
const Context=React.createContext(model),routes=[];
const postId='11111111-1111-4111-8111-111111111111';
const post={id:postId,authorId:'local-author',author:'本机作者',title:'只存在本机的帖子',body:'只存在本机的正文',topic:'经营',tags:[]};
let comments=[],saved=false,commentWrites=0,saveWrites=0,reads=0,shares=[];
let send=async body=>({id:'confirmed-comment',body:body+'（最终返回）',authorId:'local-owner',author:'本机用户',createdAt:'本机日期'});
let save=async desired=>desired;
const nativeView=({children,testID})=>h('div',{'data-testid':testID},children);
const nativePress=({children,onPress,onLongPress,disabled,accessibilityLabel,accessibilityHint,accessibilityRole,accessibilityState,style})=>h('button',{'aria-label':accessibilityLabel,'aria-description':accessibilityHint,'aria-busy':accessibilityState?.busy,style:{opacity:Object.assign({},...[style].flat(Infinity).filter(item=>item&&typeof item==='object')).opacity},disabled,onClick:onPress,onContextMenu:event=>{event.preventDefault();onLongPress?.();},role:accessibilityRole==='link'?'link':undefined},children);
const nativeText=({children,accessibilityLiveRegion})=>h('span',{'aria-live':accessibilityLiveRegion},children);
const nativeInput=({ref,value,onChangeText,onFocus,onBlur,editable,accessibilityLabel,placeholder,onSelectionChange})=>h('textarea',{ref,value,onChange:event=>onChangeText(event.target.value),onFocus,onBlur,disabled:editable===false,'aria-label':accessibilityLabel,placeholder,onSelect:event=>onSelectionChange({nativeEvent:{selection:{start:event.target.selectionStart,end:event.target.selectionEnd}}})});
const nativeScroll=({ref,children})=>{React.useImperativeHandle(ref,()=>({scrollTo:()=>{}}));return h('div',null,children);};
const nativeModal=({visible,children,onDismiss})=>{const previous=React.useRef(visible);React.useEffect(()=>{if(previous.current&&!visible)onDismiss?.();previous.current=visible;},[visible,onDismiss]);return visible?h('div',{role:'dialog'},children):null;};
mocks['react-native']={useColorScheme:()=> 'light',View:nativeView,ScrollView:nativeScroll,Modal:nativeModal,KeyboardAvoidingView:nativeView,Pressable:nativePress,TextInput:nativeInput,Platform:{OS:'web'},Share:{share:async value=>{shares.push(value);}},StyleSheet:{create:styles=>styles,hairlineWidth:1}};
mocks['react-native-safe-area-context']={SafeAreaView:nativeView,SafeAreaProvider:nativeView};
let tokens=0;
mocks['expo-modules-core']={uuid:{v4:()=> '99999999-9999-4999-8999-'+String(++tokens).padStart(12,'0')}};
mocks['expo-router']={useNavigation:()=>({}),useLocalSearchParams:()=>({id:postId}),useFocusEffect:callback=>{const focused=React.useContext(Context).focused;React.useEffect(()=>focused?callback():undefined,[callback,focused]);},Link:({children})=>children,router:{push:route=>routes.push(route),canGoBack:()=>true,back:()=>{},replace:()=>{}}};
mocks['expo-router/react-navigation']={usePreventRemove:()=>{}};
mocks['@/hooks/use-owned-post-service']={useOwnedPostService:()=>({phase:'missing',state:null,retry(){}})};
mocks['@/auth/auth-context']={useAuth:()=>({session:sessions[React.useContext(Context).account]??null,isConfigured:true,isLoading:false,signOut:async()=>{throw Error('Unexpected Auth write');}})};
mocks['expo-image-picker']={launchImageLibraryAsync:async()=>{throw Error('Unexpected photo picker');}};
mocks['@/hooks/use-home-likes']={useHomeLikes:()=>({states:new Map(),ready:false})};
mocks['@/hooks/use-theme']={useTheme:()=>({primary:'#126bff'})};
mocks['@/hooks/use-web-unsaved-warning']={useWebUnsavedWarning:()=>{}};
mocks['@/utils/profile-avatar']={validateAvatarSelection:()=>{}};
mocks['@/data/avatar-repository']={avatarRepository:{enabled:async()=>false,presetsEnabled:async()=>false}};
mocks['@/components/unsaved-changes-dialog']={UnsavedChangesDialog:()=>null};
mocks['@/hooks/use-content']={usePost:()=>({data:post,isLoading:false,error:null,retry:()=>{}})};
mocks['@/hooks/use-bottom-bar-inset']={useBottomBarInset:()=>0};
mocks['@/utils/bottom-bar']={POST_CONTROL_HEIGHT:52};
mocks['@/constants/theme']={Spacing:{three:12},Radius:{medium:12}};
mocks['@/utils/event-time']={eventFormatLabels:{},eventTime:()=>''};
mocks['@/utils/post-presentation']={postLabels:()=>[],missingPostLabels:()=>[],postTimeLabel:()=>''};
mocks['@/components/themed-text']={ThemedText:nativeText};
mocks['@/components/user-avatar']={UserAvatar:()=>h('span',null,'小鱼'),AvatarImage:()=>null};
mocks['./default-avatar']={DefaultAvatar:()=>null};
mocks['@/components/social-icon']={SocialIcon:({name})=>h('span',null,name)};
mocks['@/components/post-text']={PostText:({text})=>h('p',null,text),PostHashtags:()=>null};
mocks['@/components/comment-text']={CommentText:({text})=>h('p',{'data-comment':true},text)};
mocks['@/components/post-image-preview']={PostImagePreview:()=>null};
mocks['@/components/post-detail-media']={hasGeneratedPostCover:post=>post.coverKind==='generated'||(!post.coverKind&&!post.coverUrl),PostDetailMedia:()=>null};
mocks['@/components/post-view-count']={PostViewCount:()=>null}; // Isolated comment/save fixture; metrics have dedicated tests.
mocks['@/components/post-report-panel']={PostReportPanel:({visible,commentId,onClose})=>visible?h('div',{role:'dialog'},'评论举报目标:'+commentId,h('button',{onClick:onClose},'关闭合成举报')):null};
mocks['@/components/event-links']={EventLinks:()=>null};
mocks['@/components/event-ticket']={EventTicket:()=>null};
mocks['@/components/event-group-entry']={EventGroupEntry:()=>null};
mocks['@/components/comment-extra-panel']={CommentExtraPanel:()=>null};
mocks['@/components/product-ui']={Screen:nativeView,PageHeader:({title})=>h('h2',null,title),SectionHeader:({title})=>h('h3',null,title),PrimaryButton:({label,onPress,disabled})=>h('button',{onClick:onPress,disabled},label),FishAvatar:()=>null,Field:()=>null,LoadingState:({label})=>h('p',null,label),ErrorState:({message,onRetry})=>h('div',null,message,h('button',{'aria-label':'重新加载评论收藏',onClick:onRetry},'重试')),EmptyState:({title})=>h('p',null,title),PostCover:()=>null};
mocks['@/data/social-repository']={SOCIAL_UNAVAILABLE:'不可用',socialRepository:{saveCounts:async()=>new Map([[postId,saved?5:4]]),read:async()=>({available:true,liked:false,following:false,hidden:false,likeCount:0}),set:async()=>{throw Error('Unexpected social write');}}};
mocks['@/data/community-repository']={communityRepository:{
  listComments:async()=>{reads++;return [...comments];},isPostSaved:async()=>saved,
  addComment:async(owner,id,body)=>{commentWrites++;const result=await send(body);comments=[...comments,result];return result;},
  setPostSaved:async(owner,id,desired)=>{saveWrites++;saved=await save(desired);return saved;},
  getProfile:async()=>({displayName:'本机用户',roleTitle:'',region:'',industry:'',bio:'',expertiseSummary:'',avatarPath:''}),
  getAccountSummary:async()=>({posts:0,saves:saved?1:0,comments:comments.length}),
  listMyPosts:async()=>[],listMySavedPosts:async()=>saved?[{id:postId,title:post.title,meta:'本机收藏'}]:[],
}};
mocks['@/components/account-number']={AccountNumber:()=>null};
mocks['@/components/profile-social-stats']={ProfileSocialStats:()=>h('span',null,'0关注 0粉丝 0获赞')};
mocks['@/components/product-ui'].ActionNotice=({message})=>h('p',null,message);
for(const name of ['user-avatar','comment-text','social-icon','themed-text','product-ui'])mocks['./'+name]=mocks['@/components/'+name];
let discussion=false,reactionWrites=0,reactionReads=0,failReactionRead=false,replyWrites=0,replyLedger=new Map(),reactions=new Map();
let reactionSend=async(id,kind,desired)=>{reactions.set(id,{...(reactions.get(id)??{count:2,liked:false,hidden:false,saved:false}),[kind==='like'?'liked':kind==='save'?'saved':'hidden']:desired});};
let replySend=async intent=>{const target=comments.find(c=>c.id===intent.targetId),result={id:intent.id,parentId:target.parentId??target.id,replyToId:target.id,authorId:'local-owner',author:'本机用户',body:intent.body,createdAt:'本机日期'};replyLedger.set(intent.id,result);comments.push(result);return result;};
mocks['@/data/comment-discussion-repository']={commentDiscussionRepository:{
 read:async()=>{reactionReads++;if(failReactionRead){failReactionRead=false;throw Error('本机读取失败');}return discussion?new Map(comments.map(c=>[c.id,{...(reactions.get(c.id)??{count:2,liked:false,hidden:false,saved:false})}])):null;},
 saved:async owner=>discussion?{items:owner==='local-owner'?comments.filter(c=>reactions.get(c.id)?.saved).map(c=>({...c,postId,postTitle:post.title,savedAt:'2026-10-13T10:00:00Z'})):[],next:null}:null,
 set:async(id,kind,desired)=>{reactionWrites++;await reactionSend(id,kind,desired);},
 reply:async(owner,post,intent)=>{replyWrites++;return replySend(intent);},readReply:async(owner,post,intent)=>replyLedger.get(intent.id)??null,
}};
mocks['@/components/product-ui'].PostCover=({title})=>h('span',null,title);
const Screen=require('post-screen').default,Profile=require('profile-screen').default;
const settle=()=>new Promise(resolve=>setTimeout(resolve,0));
async function step(action){await React.act(async()=>{action();await settle();});}
function draw(){root.render(h(React.Fragment,null,h('div',{hidden:model.screen!=='post'},h(Context.Provider,{value:{...model,focused:model.focused&&model.screen==='post'}},h(Screen))),h('div',{id:'profile-screen',hidden:model.screen!=='profile'},h(Context.Provider,{value:{...model,focused:model.focused&&model.screen==='profile'}},h(Profile)))));}
function button(label){return document.querySelector('#screen button[aria-label="'+label+'"]');}
function input(){return document.querySelector('#screen [aria-label="评论内容"]');}
function fill(value){Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(input(),value);input().dispatchEvent(new Event('input',{bubbles:true}));}
function summary(label){return [...document.querySelectorAll('#profile-screen span')].find(node=>node.textContent===label)?.parentElement.textContent;}
function expect(condition,label){if(!condition)throw Error(label);const row=document.createElement('li');row.textContent='通过：'+label;document.getElementById('results').append(row);}
document.getElementById('run').onclick=async()=>{
 document.getElementById('run').disabled=true;
 try{
  await step(draw);
  expect(!button('收藏').disabled && comments.length===0 && reads===1,'真实页面读取后开放收藏，空评论不伪造内容');
  await step(()=>fill('  '));expect(button('发布评论').disabled && commentWrites===0,'空白评论不提交');
  await step(()=>fill('文'.repeat(3001)));await step(()=>button('发布评论').click());
  expect(commentWrites===0 && input().value.length===3001 && document.getElementById('screen').textContent.includes('不能超过 3000'),'过长评论本地拦截，输入保留');
  await step(()=>fill('本机评论\\n第二行'));let finish;
  send=()=>new Promise(resolve=>{finish=resolve;});
  await step(()=>{button('发布评论').click();button('发布评论').click();});
  expect(commentWrites===1 && input().disabled && button('发布评论').disabled,'连续点击只提交一次，等待期间输入/发送锁定');
  await step(()=>finish({id:'first-comment',body:'服务器最终正文',authorId:'local-owner',author:'最终作者',createdAt:'本机日期'}));
  expect(input().value==='' && document.querySelectorAll('[data-comment]').length===1 && document.querySelector('[data-comment]').textContent==='服务器最终正文','只展示确认返回的评论，成功后清空输入');
  expect(!document.getElementById('screen').textContent.includes('评论已发送'),'成功评论用列表反馈，不新增底栏成功提示');
  await step(()=>fill('失败后要保留的评论'));send=async()=>{throw Error('本机模拟发送失败');};
  await step(()=>button('发布评论').click());
  expect(input().value==='失败后要保留的评论' && !input().disabled && button('发布评论').disabled,'失败保留可编辑文字，先核对状态再允许重试');
  const beforeRetry=commentWrites;await step(()=>button('重新加载评论收藏').click());
  expect(commentWrites===beforeRetry && !button('发布评论').disabled && input().value==='失败后要保留的评论','重新加载只读取，不自动重发或清空草稿');
  send=async body=>({id:'second-comment',body,authorId:'local-owner',author:'本机用户',createdAt:'本机日期'});
  await step(()=>button('发布评论').click());
  expect(commentWrites===beforeRetry+1 && document.querySelectorAll('[data-comment]').length===2 && input().value==='','主动重试确认后只增加一条评论');
  let finishSave;save=()=>new Promise(resolve=>{finishSave=resolve;});
  await step(()=>{button('收藏').click();button('收藏').click();});
  expect(saveWrites===1 && button('收藏').disabled && !button('取消收藏'),'收藏连续点击只请求一次，不提前显示成功');
  await step(()=>finishSave(true));expect(button('取消收藏') && saved,'确认后显示已收藏状态');
  expect(button('取消收藏').textContent.includes('5'),'收藏确认后只读刷新真实收藏总数，不使用本地盲加');
  await step(()=>{model.screen='profile';draw();});await step(()=>document.querySelector('#profile-screen button[aria-label="我的收藏"]').click());
  expect(document.querySelector('#profile-screen button[aria-label="收藏的帖子"]').textContent.includes('1') && document.getElementById('profile-screen').textContent.includes(post.title),'返回已有个人页重新读取私人帖子收藏数与当前收藏列表');
  await step(()=>{model.screen='post';draw();});
  save=async desired=>desired;await step(()=>button('取消收藏').click());
  expect(button('收藏') && !saved && saveWrites===2,'取消收藏按最终确认切回未收藏');
  expect(button('收藏').textContent.includes('4'),'取消收藏确认后刷新真实总数');
  await step(()=>{model.screen='profile';draw();});
  expect(document.querySelector('#profile-screen button[aria-label="收藏的帖子"]').textContent.includes('0') && comments.length===2 && document.getElementById('profile-screen').textContent.includes('还没有收藏帖子') && !document.getElementById('profile-screen').textContent.includes(post.title),'取消收藏后私人数量与空列表同步，评论保留但不混入公开统计');
  await step(()=>{model.screen='post';draw();});
  await step(()=>fill('离开当前帖子后仍保留的草稿'));
  await step(()=>{model.focused=false;draw();});await step(()=>{model.focused=true;draw();});
  expect(input().value==='离开当前帖子后仍保留的草稿' && document.querySelectorAll('[data-comment]').length===2,'同一账户返回重新读取评论，不覆盖当前草稿');
  await step(()=>{model.account='second';draw();});
  expect(input().value==='' && !input().disabled,'更换账户重建空评论框，不继承前一账户草稿');
  await step(()=>{post.status='archived';post.authorId='local-second';draw();});
  expect(!input()&&!button('收藏')&&!button('分享帖子'),'非公开本人详情不提供评论、收藏或分享入口');
  await step(()=>{delete post.status;post.authorId='local-author';draw();});
  document.getElementById('status').textContent='全部 '+document.getElementById('results').children.length+' 项帖子互动与个人页检查通过（真实 React/页面，本机边界模拟，非云端或真机验收）';
 }catch(error){document.getElementById('status').textContent='失败：'+error.message;}
};
document.getElementById('discussion').onclick=async()=>{
 document.getElementById('discussion').disabled=true;
 document.getElementById('results').innerHTML='';
 try{
 const rootId='33333333-3333-4333-8333-333333333333',childId='44444444-4444-4444-8444-444444444444';
 discussion=true;model={account:'owner',focused:true,screen:'post'};
 comments=[{id:rootId,body:'本机主评论',author:'甲',authorId:'a',createdAt:'今天'},...['44444444-4444-4444-8444-444444444444','55555555-5555-4555-8555-555555555555','66666666-6666-4666-8666-666666666666'].map((id,i)=>({id,parentId:rootId,replyToId:i?childId:rootId,body:'本机已有回复'+i,author:'乙'+i,authorId:'b'+i,createdAt:'今天'}))];
 await step(()=>{model.account='second';draw();});await step(()=>{model.account='owner';draw();});
 expect(document.querySelectorAll('[data-comment]').length===3,'默认只展开两条回复，主评论不重复');
 await step(()=>button('展开甲评论下的回复').click());expect(document.querySelectorAll('[data-comment]').length===4&&document.getElementById('screen').textContent.includes('回复 乙0'),'展开继续回复，保留明确的被回复对象');
 let finish;reactionSend=()=>new Promise(resolve=>{finish=resolve;});
 await step(()=>{button('点赞甲的评论').click();button('点赞甲的评论').click();});
 expect(reactionWrites===1&&button('点赞甲的评论').disabled,'评论点赞防重复点击且不提前选中');
 expect(button('点赞甲的评论').textContent==='heart2'&&button('点赞甲的评论').style.opacity==='0.55'&&button('点赞甲的评论').getAttribute('aria-busy')==='true','等待期间保留原点赞数，仅变淡，不追加省略号或文字');
 await step(()=>{reactions.set(rootId,{count:7,liked:true,hidden:false});finish();});
 expect(button('取消点赞甲的评论')&&button('取消点赞甲的评论').textContent.includes('7'),'点赞只使用确认读回的真实数量');
 expect(button('取消点赞甲的评论').style.opacity==='','确认后恢复透明度，使用最终点赞状态');
 reactionSend=async(id,kind,desired)=>{reactions.set(id,{count:2,liked:false,hidden:false});};
 await step(()=>button('取消点赞甲的评论').click());expect(button('点赞甲的评论')&&reactionWrites===2,'可以取消评论点赞');
 await step(()=>button('打开甲的评论菜单').click());expect(button('举报这条评论')&&button('菜单不喜欢或恢复评论'),'评论菜单包含回复、不喜欢和举报');
 reactionSend=async(id,kind,desired)=>{reactions.set(id,{count:2,liked:false,hidden:desired});};
 await step(()=>button('菜单不喜欢或恢复评论').click());expect(document.getElementById('screen').textContent.includes('已对你折叠')&&!document.querySelector('[data-comment]'),'不喜欢折叠该主评论及回复，不改变公开数量');
 await step(()=>button('恢复甲的评论').click());expect(document.querySelectorAll('[data-comment]').length===4,'恢复显示保留原评论及展开的回复');
 await step(()=>button('打开甲的评论菜单').click());await step(()=>button('举报这条评论').click());expect(document.getElementById('screen').textContent.includes('评论举报目标:'+rootId),'举报从菜单进入并绑定准确评论，不直接提交');
 await step(()=>[...document.querySelectorAll('button')].find(e=>e.textContent==='关闭合成举报').click());
 reactionSend=async(id,kind,desired)=>{reactions.set(id,{...(reactions.get(id)??{count:2,liked:false,hidden:false,saved:false}),[kind==='save'?'saved':kind==='hide'?'hidden':'liked']:desired});};
 await step(()=>button('打开甲的评论菜单').click());await step(()=>button('分享这条评论').click());expect(shares.length===0&&!document.getElementById('screen').textContent.includes('甲：本机主评论')&&document.getElementById('screen').textContent.includes('最近联系人'),'先显示好友区与分享入口，不展示内容卡或模拟收件人');
 await step(()=>button('打开系统更多分享方式').click());expect(shares.length===1&&shares[0].message.includes('甲：本机主评论')&&shares[0].message.includes('seaxx://post/'+postId),'单独选择更多才调用系统分享边界');await step(()=>button('取消分享').click());
 await step(()=>button('打开甲的评论菜单').click());await step(()=>button('收藏这条评论').click());await step(()=>button('打开甲的评论菜单').click());expect(button('取消收藏这条评论'),'确认收藏后菜单切换为取消，不混入公开点赞数');
 await step(()=>button('取消评论菜单').click());await step(()=>{model.screen='profile';draw();});await step(()=>button('我的收藏').click());await step(()=>button('收藏的评论').click());expect(document.getElementById('profile-screen').textContent.includes('本机主评论')&&document.querySelector('#profile-screen [aria-label="我的收藏"]').getAttribute('aria-description')==='仅自己可见','我的收藏按帖子/评论分开，保存评论可找回且仅自己可见');
 await step(()=>{model.account='second';draw();});await step(()=>button('我的收藏').click());await step(()=>button('收藏的评论').click());expect(document.getElementById('profile-screen').textContent.includes('还没有收藏评论')&&!document.getElementById('profile-screen').textContent.includes('本机主评论'),'账户切换不继承上一用户的评论收藏列表');
 await step(()=>{model.account='owner';draw();});await step(()=>button('我的收藏').click());await step(()=>button('收藏的评论').click());expect(document.getElementById('profile-screen').textContent.includes('本机主评论'),'回到收藏所属账户重新读取，不伪造另一账户状态');
 await step(()=>button('取消收藏甲的评论').click());expect(document.getElementById('profile-screen').textContent.includes('还没有收藏评论')&&!reactions.get(rootId).saved,'评论收藏列表取消后确认移除，原评论仍存在');
 await step(()=>{model.screen='post';draw();});
 await step(()=>button('回复乙0的评论').click());await step(()=>fill('继续向乙回复'));
 expect(input().placeholder.includes('乙0')&&!input().disabled,'回复某条回复时显示目标，沿用底部编辑区');
 const commit=replySend;replySend=async intent=>{await commit(intent);throw Error('响应丢失');};
 await step(()=>{button('发布评论').click();button('发布评论').click();});
 expect(replyWrites===1&&input().disabled&&button('核对回复结果')&&input().value==='继续向乙回复','结果不明锁定同一次回复和目标，正文保留');
 await step(()=>button('核对回复结果').click());
 expect(replyWrites===1&&input().value===''&&comments.length===5&&comments.some(c=>c.body==='继续向乙回复')&&!document.getElementById('screen').textContent.includes('回复已确认'),'核对已提交回复只读恢复，不再插入、重复发送或新增成功提示');
 await step(()=>fill('账户私有草稿'));await step(()=>{model.account='second';draw();});expect(input().value===''&&!document.getElementById('screen').textContent.includes('待确认'),'切换账户清空回复目标、待核对状态和草稿');
 document.getElementById('status').textContent='全部 '+document.getElementById('results').children.length+' 项评论互动检查通过；实际页面/评论组件/hook，本机仓库及原生边界模拟。';
 }catch(error){document.getElementById('status').textContent='失败：'+error.message;}
};
document.getElementById('fresh').onclick=async()=>{
 document.getElementById('fresh').disabled=true;document.getElementById('results').innerHTML='';
 try{
  const old='33333333-3333-4333-8333-333333333333',fresh='77777777-7777-4777-8777-777777777777';
  discussion=true;comments=[{id:old,body:'原有评论',author:'甲',authorId:'a',createdAt:'今天'}];reactions=new Map([[old,{count:0,liked:false,hidden:false,saved:false}]]);reactionWrites=0;
  replySend=async intent=>{const target=comments.find(c=>c.id===intent.targetId),result={id:intent.id,parentId:target.parentId??target.id,replyToId:target.id,authorId:'local-owner',author:'本机用户',body:intent.body,createdAt:'本机日期'};replyLedger.set(intent.id,result);comments.push(result);return result;};
  await step(()=>{model={account:'second',screen:'post',focused:true};draw();});await step(()=>{model.account='owner';draw();});
  const before=reactionReads;send=async body=>{reactions.set(fresh,{count:0,liked:false,hidden:false,saved:false});return {id:fresh,body,author:'本机用户',authorId:'local-owner',createdAt:'今天'};};
  await step(()=>fill('刚发布的评论'));await step(()=>button('发布评论').click());
  expect(reactionReads>before,'启用Expo React Compiler后，新评论触发状态重读');
  expect(button('点赞本机用户的评论')&&!button('点赞本机用户的评论').disabled&&!button('点赞本机用户的评论').textContent.includes('—')&&reactionWrites===0,'不先点击旧评论，新评论已有确认状态并可点赞');
  reactionSend=async(id,kind,desired)=>{const oldState=reactions.get(id);reactions.set(id,{...oldState,liked:desired,count:desired?1:0});};
  await step(()=>button('点赞本机用户的评论').click());expect(reactionWrites===1&&button('取消点赞本机用户的评论').textContent.includes('1')&&!reactions.get(old).liked,'新评论第一次点击即点赞，旧评论不受影响');
  await step(()=>button('回复甲的评论').click());await step(()=>fill('刚发布的回复'));const beforeReply=reactionReads;
  await step(()=>button('发布评论').click());const reply=comments.find(c=>c.body==='刚发布的回复');
  const replyButton=()=>document.querySelector('[data-testid="comment-'+reply.id+'"] button[aria-label="点赞本机用户的评论"]');
  expect(reply&&reactionReads>beforeReply&&replyButton()&&!replyButton().disabled,'继续回复确认加入后，同样自动取得互动状态');
  failReactionRead=true;await step(()=>button('点赞甲的评论').click());expect(button('重新加载评论收藏'),'状态读取失败保留只读重载入口');
  const writesBeforeRetry=reactionWrites,readsBeforeRetry=reactionReads;await step(()=>button('重新加载评论收藏').click());
  expect(reactionReads>readsBeforeRetry&&reactionWrites===writesBeforeRetry&&!replyButton().disabled,'编译优化下主动重试确实重新读取，不提交额外点赞');
  document.getElementById('status').textContent='全部 '+document.getElementById('results').children.length+' 项编译后新评论即时点赞检查通过（本机模拟，无真实互动）';
 }catch(error){document.getElementById('status').textContent='失败：'+error.message;}
};
`;
// Resolve the same code-native palette as the actual app components.
modules['@/constants/brand'] = ts.transpileModule(readFileSync(resolve(root, 'src/constants/brand.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const bootstrap = `const process={env:{NODE_ENV:'development'}};const mocks={};const sources=${JSON.stringify(modules)};const loaded={};function require(id){if(id.startsWith('./')&&id.endsWith('.ts'))id='@/utils/'+id.slice(2,-3);if(mocks[id])return mocks[id];if(loaded[id])return loaded[id].exports;if(!sources[id])throw Error('Fixture module missing: '+id);const module={exports:{}};loaded[id]=module;new Function('module','exports','require','process',sources[id])(module,module.exports,require,process);return module.exports;}`;
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Post interactions — local QA</title><style>body{font:16px system-ui;max-width:800px;margin:24px auto;color:#182333}button,textarea{margin:6px;padding:10px}#screen{border:1px solid #ddd;padding:12px}li{margin:8px}</style><h1>评论与收藏组件回归</h1><p>不连接 Supabase，不使用真实账户、帖子或评论。评论互动hook使用Expo React Compiler编译。原生长按由右键模拟。</p><button id="run">运行组件检查</button><button id="discussion">运行评论互动检查</button><button id="fresh">运行新评论即时点赞检查</button><p id="status">等待检查</p><ol id="results"></ol><div id="screen"></div><script src="/fixture.js"></script></html>`;
createServer((req,res)=>{
 res.setHeader('Cache-Control','no-store');
 if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);}
 else if(req.url==='/fixture.js'){res.setHeader('Content-Type','application/javascript; charset=utf-8');res.end(bootstrap+harness);}
 else{res.statusCode=404;res.end();}
}).listen(0,'127.0.0.1',function(){console.log('Local Post QA: http://127.0.0.1:'+this.address().port);});
