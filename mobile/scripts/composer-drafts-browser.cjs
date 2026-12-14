// Actual React composer/entry/draft box and Web IndexedDB adapter, local only.
// Native picker/editor/router/Auth/publication boundaries are mocked.
const { createServer } = require('node:http');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ts = require('typescript');
const root = resolve(__dirname, '..'), modules = {};
function add(id, path, compile = false) {
  const source = readFileSync(resolve(root, path), 'utf8');
  modules[id] = compile ? ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText : source;
}
for (const [id, file] of [['react','react/cjs/react.development.js'],['react/jsx-runtime','react/cjs/react-jsx-runtime.development.js'],['react-dom','react-dom/cjs/react-dom.development.js'],['react-dom/client','react-dom/cjs/react-dom-client.development.js'],['scheduler','scheduler/cjs/scheduler.development.js']]) add(id, 'node_modules/' + file);
for (const name of ['moderation','post-place','event-time','publish-draft','topic-tags','event-discovery','publication-confirmation','cover-style','post-image','image-edit','body-tags','post-presentation','saved-drafts','body-references','body-mentions','owned-posts','city-options','focused-request','tag-recommendations','event-calendar']) add('@/utils/' + name, 'src/utils/' + name + '.ts', true);
for (const name of ['city-options','topic-tags','body-tags','publish-draft','body-references','cover-style']) add('./' + name + '.ts', 'src/utils/' + name + '.ts', true);
for (const name of ['event-fields','event-ticket','publish-entry','publish-composer','hashtag-input','publish-tools','tag-suggestions','text-cover-flow','mention-suggestions','post-visibility-choice','post-media-selection','event-time-picker']) add('@/components/' + name, 'src/components/' + name + '.tsx', true);
add('@/hooks/use-mention-service','src/hooks/use-mention-service.ts',true);
add('@/hooks/use-owned-post-service','src/hooks/use-owned-post-service.ts',true);
add('manage-post','src/app/post/[id]/manage.tsx',true);
add('my-posts','src/app/my-posts.tsx',true);
for (const name of ['comment-extra-panel','city-picker','event-links']) add('./' + name, 'src/components/' + name + '.tsx', true);
add('@/data/draft-storage', 'src/data/draft-storage.web.ts', true);
add('@/hooks/use-content-real', 'src/hooks/use-content.ts', true);
add('draft-box', 'src/app/drafts.tsx', true);
add('owned-editor', 'src/app/post/[id]/edit.tsx', true);
add('@/utils/post-edit', 'src/utils/post-edit.ts', true);

modules['./event-time-picker']=modules['@/components/event-time-picker'];
const harness = `
mocks['expo-image']={Image:()=>null};
mocks['./external-link']={ExternalLink:({children})=>children};
mocks['./event-group-entry']={EventGroupEntry:()=>null};

const React=require('react'),h=React.createElement,{createRoot}=require('react-dom/client');
const highlightProbe=document.createElement('span');
highlightProbe.style.color=require('@/constants/brand').Brand.blueStrong;
const highlightColor=highlightProbe.style.color;
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const root=createRoot(document.getElementById('screen')),Account=React.createContext('owner'),Focus=React.createContext(true);
let account='owner',current={path:'home',params:{},id:0},stack=[],navigate,prevent,serial=0,routes=[],pendingDismiss,delayDismiss=false;
const act=async fn=>React.act(async()=>{fn();await new Promise(resolve=>setTimeout(resolve,0));});
const settle=()=>React.act(async()=>{do{await Promise.allSettled([...pendingStorage]);await new Promise(resolve=>setTimeout(resolve,0));}while(pendingStorage.size);});
function apply(route){current={path:typeof route==='string'?route:route.pathname,params:route.params??{},id:++serial};navigate({...current});}
function transition(route,replace=false){const action={type:'LOCAL',payload:{route,replace}};if(prevent){prevent({data:{action}});return;}if(!replace)stack.push(current);apply(route);}
const nav={dispatch(action){if(action.type==='LOCAL'){if(!action.payload.replace)stack.push(current);apply(action.payload.route);}else apply('home');}};
const view=({children,...props})=>h('div',{'aria-hidden':props['aria-hidden']},children),text=({children,style})=>h('span',{style:Object.assign({},...[style].flat().filter(Boolean))},children);
const press=({children,onPress,disabled,accessibilityLabel})=>h('button',{onClick:onPress,disabled,'aria-label':accessibilityLabel},children);
const input=({value,onChangeText,onSelectionChange,onFocus,onBlur,editable,accessibilityLabel,placeholder,multiline,style,ref})=>h(multiline?'textarea':'input',{ref,value,style:{color:Object.assign({},...[style].flat(Infinity).filter(Boolean)).color},onFocus,onBlur,onChange:event=>onChangeText(event.target.value),onSelect:event=>onSelectionChange?.({nativeEvent:{selection:{start:event.target.selectionStart,end:event.target.selectionEnd}}}),disabled:editable===false,'aria-label':accessibilityLabel,placeholder});
const platform={OS:'web'};
function Modal({visible,children,onDismiss}){const wasVisible=React.useRef(false);React.useEffect(()=>{if(wasVisible.current&&!visible&&platform.OS==='ios'&&onDismiss){if(delayDismiss)pendingDismiss=onDismiss;else onDismiss();}wasVisible.current=visible;},[visible]);return visible?h('div',{role:'dialog'},children):null;}
mocks['react-native']={useColorScheme:()=> 'light',View:view,Text:text,ScrollView:({children})=>h('div',{'data-scroll':'true'},children),KeyboardAvoidingView:view,Modal,TextInput:input,Pressable:press,Platform:platform,Keyboard:{dismiss(){document.activeElement?.blur()}},StyleSheet:{create:value=>value,flatten:value=>Object.assign({},...[value].flat(Infinity).filter(Boolean)),hairlineWidth:1,absoluteFill:{}}};
mocks['react-native-safe-area-context']={SafeAreaProvider:view,SafeAreaView:view};
mocks['@/auth/auth-context']={useAuth:()=>{const id=React.useContext(Account);return {session:id==='guest'?null:{user:{id}},isLoading:false,isConfigured:true};}};
mocks['expo-router']={useLocalSearchParams:()=>current.params,useNavigation:()=>nav,useFocusEffect:callback=>{const active=React.useContext(Focus);React.useEffect(()=>active?callback():undefined,[callback,active]);},Link:({href,children})=>React.cloneElement(children,{onPress:()=>transition(href)}),router:{push:route=>{routes.push(route);transition(route);},replace:route=>transition(route,true),canGoBack:()=>stack.length>0,back:()=>{const route=stack.at(-1)??{path:'home',params:{}};const destination={pathname:route.path,params:route.params};if(prevent)prevent({data:{action:{type:'LOCAL',payload:{route:destination,replace:true}}}});else{stack.pop();apply(destination);}}}};
mocks['expo-router/react-navigation']={usePreventRemove:(enabled,callback)=>{prevent=enabled?callback:null;}};
mocks['@/hooks/use-theme']={useTheme:()=>({primary:'#126BFF',text:'#14233B',textSecondary:'#8993A3'})};
mocks['@/hooks/use-web-unsaved-warning']={useWebUnsavedWarning(){}};
mocks['@/constants/theme']={Fonts:{sans:'system-ui'},Spacing:{two:8},MaxContentWidth:720};
mocks['@/components/themed-text']={ThemedText:text};
mocks['./themed-text']={ThemedText:text};mocks['./user-avatar']={UserAvatar:()=>h('span',null,'avatar')};mocks['./social-icon']={SocialIcon:()=>h('span',null,'icon')};
mocks['@/components/social-icon']=mocks['./social-icon'];
mocks['@/data/discovery-repository']={discoveryRepository:{searchTags:async()=>[]}};
let sourcePost=null,editPayload=null;
mocks['@/hooks/use-content']={useDebouncedValue:value=>value,usePost:()=>({data:sourcePost,isLoading:false,error:null})};
mocks['@/components/unsaved-changes-dialog']={UnsavedChangesDialog:({visible,onContinue,onDiscard})=>visible?h('div',null,h('button',{onClick:onContinue},'继续编辑'),h('button',{onClick:onDiscard},'放弃修改')):null};
const peerId='12345678-1234-4123-8123-123456789012';
let managementEnabled=false,managementFailure=false,manageChanges=0,manageUncertain=false,managedState=null;
mocks['@/data/owned-posts-repository']={ownedPostsRepository:{enabled:async()=>{if(managementFailure)throw Error('Synthetic management failure');return managementEnabled;},state:async()=>account==='private-owner'?managedState:null,change:async(before,action)=>{manageChanges++;if(manageUncertain)throw Error('操作结果待核对');managedState={...before,...require('@/utils/owned-posts').ownedPostTarget(before,action),revision:before.revision+1};return managedState;},page:async section=>managedState?.section===section?[{...managedState,title:'本机管理测试',body:'本机正文',createdAt:'2026-11-16T12:00:00Z'}]:[]}};
let mentionsEnabled=false,mentionFailure=false,candidateFailure=false,candidateCalls=[],resolveCandidate;
let findCandidates=async()=>[{id:peerId,name:'互关同行',role:'品牌运营',region:'洛杉矶',mutual:true}];
mocks['@/data/mention-repository']={mentionRepository:{enabled:async()=>{if(mentionFailure)throw Error('Synthetic mention service failure');return mentionsEnabled;},candidates:async query=>{candidateCalls.push(query);if(candidateFailure)throw Error('Synthetic lookup failure');return findCandidates(query);}}};
mocks['@/data/content-repository']={contentRepository:{search:async(query,kinds)=>[{id:peerId,kind:kinds[0],title:kinds[0]==='profile'?'同行':'公开帖子',summary:'合成示例'}]}};
mocks['@/components/product-ui']={Screen:view,PageHeader:view,MobileTopBar:({title,onBack})=>h('header',null,h('button',{'aria-label':'返回',onClick:onBack},'返回'),title),PrimaryButton:({label,...props})=>press({...props,children:label}),EmptyState:({title,description})=>h('p',null,title,description),LoadingState:({label})=>h('p',null,label),ErrorState:({message,onRetry})=>h('div',null,message,h('button',{'aria-label':'重试',onClick:onRetry},'重试')),Chip:press,Field:props=>input({...props,accessibilityLabel:props.label}),PostCover:({title,coverText,imageUrl,coverStyle})=>h('div',{'data-cover':imageUrl?'photo':'text','data-image':imageUrl,'data-style':coverStyle??'auto'},coverText?.trim()||title)};
mocks['@/components/product-ui'].ActionNotice=({message})=>h('p',null,message);
mocks['./product-ui']=mocks['@/components/product-ui'];
mocks['./post-image-preview']={PostImagePreview:({uri})=>h('button',{'aria-label':'查看帖子大图','data-image':uri},'预览图片')};
mocks['@/components/post-image-editor']={PostImageEditor:({image,onCancel,onDone,onAppend,doneLabel='完成编辑'})=>h('div',{'data-editor':'yes'},onAppend&&h('button',{onClick:()=>onAppend('camera')},'继续拍照'),onAppend&&h('button',{onClick:()=>onAppend('album')},'从相册选择'),h('button',{'aria-label':'取消编辑',onClick:onCancel},'取消编辑'),h('button',{'aria-label':doneLabel,onClick:()=>onDone({...image,originalImage:image})},doneLabel))};
mocks['./post-image-editor']=mocks['@/components/post-image-editor'];
const image={uri:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==',width:1,height:1,mimeType:'image/png'};
let picked={canceled:false,assets:[image]},picks=0,pick=async()=>picked,permission=true,cameraCalls=0;
mocks['expo-image-picker']={launchImageLibraryAsync:async()=>{picks++;return pick();},requestCameraPermissionsAsync:async()=>({granted:permission}),launchCameraAsync:async()=>{cameraCalls++;return picked;}};
const {PublicationUnconfirmedError}=require('@/utils/publication-confirmation');
let writes=0,lastPublication,ready=false,checks=0,optionsFail=false,coverServiceMissing=false;
let publish=async()=>{throw new PublicationUnconfirmedError({postId:'local-post'});};
mocks['@/data/community-repository']={EventEditRejected:class EventEditRejected extends Error{},communityRepository:{mediaEditsEnabled:async()=>false,ensureCoverTextSupport:async()=>{if(coverServiceMissing)throw Error('独立封面尚待启用');},listTopics:async()=>{if(optionsFail)throw Error('Synthetic config failure');return [{code:'legacy',label:'内部兼容'}];},listTags:async()=>[{id:'11111111-1111-4111-8111-111111111111',label:'招聘'}],publishPost:async(owner,form)=>{writes++;lastPublication={owner,mode:'post',...form};return publish();},publishEvent:async(owner,form)=>{writes++;lastPublication={owner,mode:'event',...form};return publish();},isPublicationConfirmed:async()=>{checks++;return ready;}}};
const {PublishEntryProvider,usePublishEntry}=require('@/components/publish-entry'),{PublishComposer}=require('@/components/publish-composer'),DraftBox=require('draft-box').default;
const OwnedEditor=require('owned-editor').default;
const ManagePost=require('manage-post').default,MyPosts=require('my-posts').default;
mocks['@/data/community-repository'].communityRepository.getOwnedPostTaxonomy=async()=>({topicCode:'legacy',tags:[]});
mocks['@/data/community-repository'].communityRepository.updateOwnedPost=async(owner,id,title,body,taxonomy,coverText,mentionsEnabled,managementEnabled)=>{editPayload={owner,id,title,body,taxonomy,coverText,mentionsEnabled,managementEnabled};};
mocks['@/data/community-repository'].communityRepository.readAccountPostCovers=async rows=>rows.map(row=>({...row,coverKind:'generated'}));
const storage=require('@/data/draft-storage').draftStorage,pendingStorage=new Set();
for(const name of ['list','get','save','remove','markPublication']){const original=storage[name].bind(storage);storage[name]=(...args)=>{const request=Promise.resolve().then(()=>original(...args));pendingStorage.add(request);return request.finally(()=>pendingStorage.delete(request));};}
const save=storage.save.bind(storage);let failSave=false;
storage.save=async value=>{if(failSave)throw Error('Synthetic quota failure');return save(value);};
function Plus(){const entry=usePublishEntry();return h('button',{'aria-label':'全局加号',onClick:entry.open},'+');}
function Host(){const [route,setRoute]=React.useState(current);navigate=setRoute;const mode=route.path==='/compose-event'?'event':'post';return h(React.Fragment,null,h(Plus),route.path==='/compose-post'||route.path==='/compose-event'?h(PublishComposer,{key:route.id,mode}):route.path==='/drafts'?h(DraftBox,{key:route.id}):route.path==='edit'?h(OwnedEditor,{key:route.id}):route.path==='/post/[id]/manage'?h(ManagePost,{key:route.id}):route.path==='/my-posts'?h(MyPosts,{key:route.id}):h('p',null,'首页'));}
function draw(owner=account){account=owner;prevent=null;current={path:'home',params:{},id:++serial};stack=[];root.render(h(Account.Provider,{value:owner},h(PublishEntryProvider,{key:owner},h(Host))));}
function button(name){return [...document.querySelectorAll('#screen button')].find(el=>el.getAttribute('aria-label')===name||el.textContent===name||(name==='下一步'&&el.textContent.startsWith('下一步 (')));}
function field(name){return document.querySelector('#screen [aria-label="'+name+'"]');}
function fill(name,value){const el=field(name),prototype=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(prototype,'value').set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}));}
async function finishCover(){await act(()=>button('下一步').click());await act(()=>(button('完成')??button('下一步')).click());}
async function choose(name,advance=true){await act(()=>button('全局加号').click());await act(()=>button(name).click());if(name==='写文字'&&advance)await finishCover();}
async function discard(){if(button('返回'))await act(()=>button('返回').click());if(button('返回封面文字'))await act(()=>button('返回封面文字').click());if(button('返回发布'))await act(()=>button('返回发布').click());await act(()=>button('不保存并离开').click());}
function expect(ok,label){if(!ok)throw Error(label);const li=document.createElement('li');li.textContent='通过：'+label;document.getElementById('results').append(li);}
document.getElementById('prepare-reload').onclick=async()=>{
 const ref=require('@/utils/body-references').insertBodyTool('重载后继续 #交流 ',[],'',{start:10,end:10},{kind:'person',id:peerId,name:'同行'});
 const form={...require('@/utils/publish-draft').emptyPublishDraft(),title:'本机重载检查',body:ref.text,references:ref.references,selectedImage:{...image,originalImage:image},selectedImages:[{...image,originalImage:image},{...image,width:13,height:21}],coverStyle:'note',coverText:'独立的重载封面',visibility:'only_me'};
 await storage.save({version:1,id:'reload-probe-1',ownerId:'reload-owner',mode:'post',updatedAt:new Date().toISOString(),form,publication:{reference:{postId:'reload-private-post',visibility:'only_me'}}});
 document.getElementById('reload-status').textContent='已保存合成重载草稿，请重新加载页面后核对。';
};
document.getElementById('verify-reload').onclick=async()=>{
 const record=await storage.get('reload-owner','reload-probe-1');
 if(record.form.visibility!=='only_me'||record.publication?.reference?.visibility!=='only_me'||record.form.coverText!=='独立的重载封面'||!record.form.body.includes('重载后继续 #交流')||!record.form.selectedImage.uri.startsWith('data:image/')||record.form.references[0].id!==peerId||record.form.selectedImages.length!==2||record.form.selectedImages[1].width!==13||!record.form.selectedImages[1].uri.startsWith('data:image/'))throw Error('Reload persistence failed');
 await storage.remove('reload-owner','reload-probe-1');
 if((await storage.list('reload-owner')).length)throw Error('Reload cleanup failed');
 document.getElementById('reload-status').textContent='完整重载：文字/多图顺序/用户引用/私密范围及待核对回执恢复、精确合成清理通过；无真实账户或云端操作。';
};
document.getElementById('run').onclick=async()=>{
 document.getElementById('run').disabled=true;
 try{
 await act(draw);await choose('写文字',false);
 expect(field('封面文案')&&!field('正文')&&!field('标题（可选）')&&!document.querySelector('[data-cover]'),'写文字首先进入独立留白输入页，不混入预览和正文');
 await act(()=>fill('封面文案','第一步独立封面'));await act(()=>button('下一步').click());
 expect(!field('封面文案')&&!field('正文')&&button('封面样式：便签')&&document.querySelector('[data-cover]').textContent==='第一步独立封面','第二步只显示封面与样式');
 await act(()=>mocks['expo-router'].router.back());expect(field('封面文案').value==='第一步独立封面'&&current.path==='/compose-post','系统返回先回文字步骤，不退出发布或丢文案');await act(()=>button('下一步').click());
 await act(()=>button('封面样式：便签').click());await act(()=>button('下一步').click());
 expect(field('正文').value===''&&field('标题（可选）').value===''&&!button('封面样式：便签')&&document.querySelector('[data-cover]').textContent==='第一步独立封面','第三步进入发布表单，不把封面文字复制到标题或正文');
 await act(()=>button('返回').click());expect(button('返回封面文字')&&!field('正文'),'发布页返回样式页，保留草稿状态');await act(()=>button('返回封面文字').click());expect(field('封面文案').value==='第一步独立封面','样式页返回保留封面输入');
 await finishCover();await act(()=>button('编辑文字封面').click());await act(()=>fill('封面文案','字'.repeat(81)));expect(button('下一步').disabled&&field('封面文案').value.length===81,'封面超限阻止下一步并保留文字');await act(()=>fill('封面文案','第一步独立封面'));await finishCover();
 await discard();await choose('写文字',false);await act(()=>fill('封面文案','只有封面的草稿'));await act(()=>button('返回发布').click());expect(button('存草稿并离开'),'首步退出也提供明确存草稿');await act(()=>button('存草稿并离开').click());await settle();
 const coverOnlyDraft=(await storage.list('owner'))[0];expect((await storage.get('owner',coverOnlyDraft.id)).form.coverText==='只有封面的草稿','只有封面文案也可存入真实 IndexedDB');
 await choose('草稿箱');await settle();await act(()=>button('继续编辑草稿：'+coverOnlyDraft.title).click());await settle();expect(field('封面文案').value==='只有封面的草稿'&&!field('正文'),'未写正文的封面草稿恢复到第一步');await discard();await storage.remove('owner',coverOnlyDraft.id);
 await act(draw);await choose('写文字');
 expect(current.path==='/compose-post'&&field('正文')&&!button('发活动')&&!button('发动态'),'文字进入独立动态页，没有活动切换页签');
 await act(()=>fill('正文','真实输入 #出海交流 #招聘'));
 expect([...document.querySelectorAll('#screen span')].some(el=>el.textContent==='#出海交流'&&el.style.color===highlightColor),'正文中的标签原位使用当前品牌蓝色，不在底部重复一行');
 await act(()=>button('# 话题').click());expect(field('正文').value.includes('#'),'话题工具在正文插入 #，不另开标签表单');
 await act(()=>button('@ 用户').click());await settle();await act(()=>button('插入用户名：同行').click());
 expect(field('正文').value.includes('@同行')&&!field('正文').value.includes('seaxx://'),'选择用户后正文只显示蓝色名字，不显示内部链接');
 await act(()=>button('引用帖子').click());await settle();await act(()=>button('引用帖子：公开帖子').click());
 expect(field('正文').value.includes('「公开帖子」'),'引用公开帖子插入短标题，不复制全文');
 await act(()=>button('标记地点').click());await act(()=>fill('查找城市','不存在的城市'));expect(!button('选择洛杉矶'),'无效城市只影响候选，不提交任意地点');
 await act(()=>fill('查找城市','LA'));await act(()=>button('选择洛杉矶').click());expect(!field('正文').value.includes('📍 洛杉矶')&&button('标记地点').textContent.includes('洛杉矶'),'手选地点独立显示，不把正文拆开');
 await act(()=>button('机会标记').click());await act(()=>button('插入#寻求合作').click());expect(field('正文').value.includes('#寻求合作'),'招聘合作快捷标记仍是可编辑正文标签');
 await act(()=>button('添加图片').click());await act(()=>button('从相册选择').click());
 expect(button('下一步')&&field('正文').disabled&&writes===0,'编辑中选择照片先进入编辑并锁定父表单');
 await act(()=>button('取消编辑').click());expect(field('正文').value.includes('#出海交流')&&!button('移除图片'),'取消选图编辑保留正文，不设置候选图');
 await act(()=>button('添加图片').click());await act(()=>button('从相册选择').click());await act(()=>button('下一步').click());
 expect(!button('移除图片'),'未点图时不显示图片管理操作');await act(()=>button('选择第 1 张图片，封面').click());
 expect(button('移除图片')&&document.querySelector('[data-cover="photo"]')&&current.path==='/compose-post','编辑完成回到同一动态，不丢正文或另建发布页');
 await act(()=>button('移除图片').click());expect(!button('移除图片')&&document.querySelector('[data-cover="text"]')&&field('正文').value.includes('#招聘'),'移除图片仅移除选择，保留文字并恢复文字封面');
 const bodyBeforeCover=field('正文').value;await act(()=>button('编辑文字封面').click());await act(()=>fill('封面文案','独立封面钩子'));await act(()=>button('下一步').click());await act(()=>button('封面样式：便签').click());expect(!field('正文')&&document.querySelector('[data-cover]').textContent==='独立封面钩子','封面预览独占第二步');await act(()=>button('下一步').click());expect(field('正文').value===bodyBeforeCover,'重新编辑封面后正文保持不变');
 expect(document.querySelector('[data-style="note"]')&&!button('封面样式：便签'),'文字封面仍按需选择，收起后保留样式');
 await discard();await choose('写文字');expect(field('正文').value===''&&!document.querySelector('[data-cover]'),'未存草稿离开后再次进入是空白表单');
 await act(()=>fill('正文','保存为本机动态 #交流'));await act(()=>button('@ 用户').click());await settle();await act(()=>button('插入用户名：同行').click());
 const savedPostBody=field('正文').value;
 await act(()=>button('编辑文字封面').click());await act(()=>fill('封面文案','保存的独立封面'));await finishCover();
 await act(()=>button('存草稿').click());await settle();
 const firstSaved=await storage.list('owner');expect(current.path==='home'&&firstSaved.length===1&&writes===0,'存草稿完成才离开，使用真实 IndexedDB，不上传或发布');
 await choose('草稿箱');await settle();const postDraft=(await storage.list('owner'))[0];
 expect(button('继续编辑草稿：'+postDraft.title),'草稿箱列出明确保存的动态');
 await act(()=>button('继续编辑草稿：'+postDraft.title).click());await settle();expect(field('正文').value===savedPostBody,'打开草稿恢复保存的正文和类型');
 expect((await storage.get('owner',postDraft.id)).form.coverText==='保存的独立封面','真实草稿恢复独立封面文案');
 expect((await storage.get('owner',postDraft.id)).form.references[0].id===peerId&&[...document.querySelectorAll('#screen span')].some(el=>el.textContent==='@同行'&&el.style.color===highlightColor),'真实 IndexedDB 恢复用户身份关联与当前品牌蓝色文字');
 coverServiceMissing=true;const beforeCoverAttempt=writes;await act(()=>button('发布动态').click());await settle();expect(writes===beforeCoverAttempt&&!((await storage.get('owner',postDraft.id)).publication)&&field('正文').value===savedPostBody,'缺封面服务保留草稿且不加发布锁、不发请求');coverServiceMissing=false;
 await act(()=>fill('正文','不保存这次修改'));await discard();await choose('草稿箱');await settle();await act(()=>button('继续编辑草稿：'+postDraft.title).click());await settle();
 expect(field('正文').value===savedPostBody,'丢弃恢复后的未保存修改，不覆盖之前明确保存的版本');
 await discard();await choose('发活动');expect(current.path==='/compose-event'&&field('活动介绍')&&!field('正文')&&!button('发动态'),'加号的发活动进入独立活动页');
 await act(()=>fill('活动名称','本机海报活动'));await act(()=>fill('活动介绍','只在本机验收 #交流'));await act(()=>fill('开始时间','2001-11-12 18:30'));await act(()=>fill('活动地点','示例地点'));
 await act(()=>button('添加活动海报').click());await act(()=>button('从相册选择').click());await act(()=>button('下一步').click());
 expect(current.path==='/compose-event'&&button('选择第 1 张图片，封面')&&field('活动名称').value==='本机海报活动','活动也可选图编辑海报，返回后事实字段保留');
 await act(()=>button('存草稿').click());await settle();const eventDraft=(await storage.list('owner')).find(row=>row.mode==='event');
 const recovered=await storage.get('owner',eventDraft.id);
 expect(recovered.form.selectedImage.uri.startsWith('data:image/')&&recovered.form.selectedImage.originalImage.uri.startsWith('data:image/')&&recovered.form.locationName==='示例地点','真实 IndexedDB 保留海报字节、编辑原图和活动事实，不依赖临时 URL');
 await act(()=>draw('other-owner'));await choose('草稿箱');await settle();expect(!button('继续编辑草稿：本机海报活动')&&(await storage.list('other-owner')).length===0,'换账户草稿箱隔离，不显示上一个账户内容');
 await act(()=>draw('owner'));await choose('草稿箱');await settle();await act(()=>button('继续编辑草稿：本机海报活动').click());await settle();
 expect(field('活动介绍').value==='只在本机验收 #交流'&&button('选择第 1 张图片，封面'),'重新挂载页面后恢复活动及海报');
 failSave=true;await act(()=>fill('活动介绍','保存失败仍保留'));await act(()=>button('存草稿').click());await settle();expect(field('活动介绍').value==='保存失败仍保留'&&!field('活动介绍').disabled,'保存失败留在原页，不清除输入');failSave=false;
 await discard();await choose('草稿箱');await settle();await act(()=>button('继续编辑草稿：本机海报活动').click());await settle();
 await act(()=>button('@ 用户').click());await settle();await act(()=>button('插入用户名：同行').click());
 const beforeEvent=writes;
 await act(()=>button('发布活动').click());await settle();
 expect(writes===beforeEvent&&document.querySelector('#screen').textContent.includes('开始时间不能早于现在')&&field('活动介绍').value.includes('只在本机验收'),'过期草稿拦截发布且保留介绍');
 await act(()=>fill('开始时间',(new Date().getFullYear()+1)+'-11-12 18:30'));
 publish=async()=>{throw new PublicationUnconfirmedError({postId:'local-post',eventId:'local-event'});};await act(()=>button('发布活动').click());await settle();
 expect(writes===beforeEvent+1&&lastPublication.mode==='event'&&lastPublication.images?.length&&lastPublication.customLabels.includes('交流'),'活动发布载荷包含海报和正文标签，仍走原有发布仓库');
 expect(lastPublication.body.includes('[@同行](seaxx://person/'+peerId+')'),'显式发布时才序列化确切用户引用，沿现有正文持久化');
 expect(button('核对发布结果')&&field('活动介绍').disabled&&button('存草稿').disabled,'不确定活动发布锁定编辑/草稿另存，防止重复提交');
 const held=await storage.get('owner',eventDraft.id);expect(held.publication.reference.eventId==='local-event','已保存草稿持久保留确切待核对引用');
 await act(()=>button('核对发布结果').click());expect(writes===beforeEvent+1&&checks===1,'核对仅服务器读取，不重新发布');
 ready=true;await act(()=>button('核对发布结果').click());await settle();expect((await storage.list('owner')).every(row=>row.id!==eventDraft.id)&&current.path==='/post/[id]','确认发布后才清理对应本机草稿并打开帖子');
 await choose('写文字');await act(()=>fill('正文','#一 #二 #三 #四 #五 #六'));const beforeOverflow=writes;await act(()=>button('发布动态').click());expect(writes===beforeOverflow&&field('正文').value.includes('#六'),'正文标签超限提示，拒绝部分写入并保留输入');await discard();
 await choose('草稿箱');await settle();await act(()=>button('草稿操作：'+postDraft.title).click());await act(()=>button('删除草稿').click());expect(button('确认删除草稿')&&(await storage.list('owner')).length===1,'删除先确认，不先清掉本机记录');await act(()=>button('取消').click());expect((await storage.list('owner')).length===1,'取消删除保留原草稿');
 await act(()=>button('草稿操作：'+postDraft.title).click());await act(()=>button('删除草稿').click());await act(()=>button('确认删除草稿').click());await settle();expect((await storage.list('owner')).length===0,'确认只删除本机合成草稿，不操作云端帖子');
 await act(()=>draw('guest'));const beforeGuest=picks;await choose('从相册选择');expect(picks===beforeGuest&&current.path==='/sign-in','访客先登录，不打开选图');
 await act(()=>draw('owner'));platform.OS='ios';permission=false;delayDismiss=true;
 await act(()=>button('全局加号').click());expect(button('拍照')&&button('草稿箱'),'iOS 使用应用内发布面板，保留全部入口（原生边界模拟）');
 await act(()=>button('拍照').click());expect(cameraCalls===0&&pendingDismiss,'iOS 等待面板完成关闭，再请求相机或导航');
 delayDismiss=false;await act(()=>pendingDismiss());expect(cameraCalls===0&&button('取消发布选项'),'拒绝相机权限不启动拍照，保留原内容（原生边界模拟）');await act(()=>button('取消发布选项').click());
 delayDismiss=true;const beforeDismissPick=picks;await act(()=>button('全局加号').click());await act(()=>{const el=button('从相册选择');el.click();el.click();});expect(picks===beforeDismissPick,'iOS 面板关闭前双击选图不会提前打开选择器');
 await act(()=>pendingDismiss());expect(picks===beforeDismissPick+1&&document.querySelector('[data-editor]'),'关闭完成后只打开一次选择器并进入图片编辑');await act(()=>button('取消编辑').click());
 await act(()=>button('全局加号').click());await act(()=>button('从相册选择').click());const lateDismiss=pendingDismiss;await act(()=>draw('dismiss-owner'));const beforeLate=picks;await act(()=>lateDismiss());expect(picks===beforeLate&&!document.querySelector('[data-editor]'),'换账户后忽略旧面板迟到的关闭回调');delayDismiss=false;platform.OS='web';
 let finishPick;pick=()=>new Promise(resolve=>{finishPick=resolve;});await act(()=>button('全局加号').click());await act(()=>{const el=button('从相册选择');el.click();el.click();});const count=picks;await act(()=>draw('new-owner'));await act(()=>finishPick({canceled:false,assets:[image]}));expect(picks===count&&!document.querySelector('[data-editor]'),'换账户忽略迟到图片，选择请求保持单次');
 const linked=require('@/utils/body-references').insertBodyTool('正文 ',[],'',{start:3,end:3},{kind:'person',id:peerId,name:'同行'});
 sourcePost={id:peerId,authorId:'owner',title:'保留引用测试',body:require('@/utils/body-references').serializeBodyReferences(linked.text,linked.references)};
 await act(()=>draw('owner'));await act(()=>transition({pathname:'edit',params:{id:peerId}}));await settle();
 expect(field('正文').value===linked.text&&!field('正文').value.includes('seaxx://'),'已有帖子编辑读入引用时不泄露内部链接文本');
 expect(field('标题').closest('[data-scroll]')&&!button('保存修改').closest('[data-scroll]'),'改帖保存按钮不随标题和正文滚走');
 await act(()=>fill('标题','只修改标题测试'));await act(()=>button('保存修改').click());await settle();
 expect(editPayload.body===sourcePost.body,'已有帖子只改标题保存仍保留确切用户引用');
 sourcePost={...sourcePost,coverKind:'generated',coverText:'原有的封面文案'};
 await act(()=>draw('owner'));await act(()=>transition({pathname:'edit',params:{id:peerId}}));await settle();await act(()=>button('编辑封面文案').click());await act(()=>fill('封面文案','改过的独立封面'));await finishCover();await act(()=>button('保存修改').click());await settle();
 expect(editPayload.coverText==='改过的独立封面'&&editPayload.title===sourcePost.title&&editPayload.body===sourcePost.body,'已有帖子单独修改封面时保留标题、正文和用户引用');
 await act(()=>draw('owner'));await act(()=>transition({pathname:'edit',params:{id:peerId}}));await settle();await act(()=>button('编辑封面文案').click());await act(()=>fill('封面文案',''));await finishCover();await act(()=>button('保存修改').click());await settle();expect(editPayload.coverText==='','清空已保存的独立封面以恢复标题，不误判为无修改');
 await act(()=>draw('owner'));await act(()=>transition({pathname:'edit',params:{id:peerId}}));await settle();
 await act(()=>fill('正文','改过名字'));await act(()=>fill('正文',linked.text));await act(()=>button('返回').click());
 expect(button('继续编辑')&&button('放弃修改'),'引用名被改动再还原文本也属于未保存变更，不静默丢掉身份关联');await act(()=>button('放弃修改').click());
 mentionsEnabled=true;await act(()=>draw('mentions-owner'));await choose('写文字');
 await act(()=>fill('正文','想请教 @'));
 expect(button('提及用户：互关同行')&&!button('发布动态')&&document.getElementById('screen').textContent.includes('互关'),'输入 @ 自动显示公开用户与互关标记，不与发布按钮争抢空间');
 await act(()=>button('收起用户候选').click());expect(field('正文').value==='想请教 @'&&button('发布动态'),'收起候选保留原文并恢复发布操作');
 await act(()=>fill('正文','请教 @Al'));expect(candidateCalls.at(-1)==='Al','候选查询使用光标前的当前名字');
 await act(()=>button('提及用户：互关同行').click());
 expect(field('正文').value==='请教 @互关同行 '&&[...document.querySelectorAll('#screen span')].some(el=>el.textContent==='@互关同行'&&el.style.color===highlightColor),'选定用户绑定身份，原位显示品牌蓝色名字');
 await act(()=>button('存草稿').click());await settle();const mentionDraft=(await storage.list('mentions-owner'))[0];
 expect((await storage.get('mentions-owner',mentionDraft.id)).form.mentionsRequested===true,'明确保存的草稿保留待发送提醒标记及身份');
 mentionsEnabled=false;await choose('草稿箱');await settle();await act(()=>button('继续编辑草稿：'+mentionDraft.title).click());await settle();
 const beforeMentionFailure=writes;await act(()=>button('发布动态').click());await settle();
 expect(writes===beforeMentionFailure&&!(await storage.get('mentions-owner',mentionDraft.id)).publication&&field('正文').value.includes('@互关同行'),'提醒服务不可用不静默降级发布、不锁草稿，保留输入');
 mentionsEnabled=true;await act(()=>button('重试').click());await settle();publish=async()=> 'local-mention-post';
 await act(()=>button('发布动态').click());await settle();expect(lastPublication.mentionsEnabled===true&&lastPublication.body.includes('seaxx://person/'+peerId)&&(await storage.list('mentions-owner')).length===0,'成对服务确认后发布携带身份和提醒协议，成功才移除本机草稿');
 await choose('写文字');await act(()=>fill('正文','请教同行'));await act(()=>button('@ 用户').click());expect(button('提及用户：互关同行')&&field('正文').value==='请教同行 @','工具栏 @ 与直接输入共用同一个候选流程');
 candidateFailure=true;await act(()=>fill('正文','请教 @失败'));expect(button('重试用户候选')&&field('正文').value==='请教 @失败','查找失败有重试，正文仍可编辑');
 candidateFailure=false;await act(()=>button('重试用户候选').click());expect(button('提及用户：互关同行'),'候选重试恢复真实结果');
 findCandidates=async()=>[];await act(()=>fill('正文','请教 @不存在'));expect(document.getElementById('screen').textContent.includes('没有匹配的用户')&&!button('提及用户：互关同行'),'空结果明确显示，不编造候选');
 findCandidates=()=>new Promise(resolve=>{resolveCandidate=resolve;});await act(()=>fill('正文','请教 @迟到'));const lateCandidate=resolveCandidate;
 findCandidates=async()=>[];await act(()=>fill('正文','请教 @当前'));await act(()=>lateCandidate([{id:peerId,name:'过期候选',role:'',region:'',mutual:false}]));
 expect(!button('提及用户：过期候选')&&field('正文').value==='请教 @当前','迟到的旧查询不能覆盖当前候选或正文');
 await discard();findCandidates=async()=>[{id:peerId,name:'互关同行',role:'品牌运营',region:'洛杉矶',mutual:true}];
 await choose('发活动');await act(()=>fill('活动介绍','活动邀请 @'));await act(()=>button('提及用户：互关同行').click());expect(field('活动介绍').value==='活动邀请 @互关同行 ','活动介绍沿用同一身份绑定流程');await discard();
 sourcePost={id:peerId,authorId:'mentions-owner',title:'编辑提及测试',body:'原有正文'};
 await act(()=>transition({pathname:'edit',params:{id:peerId}}));await settle();await act(()=>fill('正文','编辑邀请 '));await act(()=>button('@ 用户').click());
 expect(field('正文').value==='编辑邀请 @'&&button('提及用户：互关同行'),'改帖的 @ 工具与新建一样在光标处联想用户');
 await act(()=>button('提及用户：互关同行').click());await act(()=>button('完成输入').click());
 expect(document.activeElement!==field('正文')&&!button('完成输入'),'改帖收起键盘后不自动重新聚焦');
 await act(()=>button('保存修改').click());await settle();
 expect(editPayload.mentionsEnabled===true&&editPayload.body.includes('[@互关同行](seaxx://person/'+peerId+')'),'本人编辑保存也使用成对协议，明确绑定新收件人');
 managementEnabled=true;await act(()=>draw('private-owner'));await choose('写文字');await act(()=>fill('正文','只给自己保存的内容'));await act(()=>button('选择帖子可见范围').click());await act(()=>button('仅自己可见').click());
 expect(field('正文').value==='只给自己保存的内容'&&button('选择帖子可见范围').textContent.includes('仅自己可见'),'普通帖子用独立选择面板调整可见范围，保留正文');
 await act(()=>button('存草稿').click());await settle();const privateDraft=(await storage.list('private-owner'))[0];expect((await storage.get('private-owner',privateDraft.id)).form.visibility==='only_me','明确草稿保留私有选择，不自动变公开');
 managementEnabled=false;await choose('草稿箱');await settle();await act(()=>button('继续编辑草稿：'+privateDraft.title).click());await settle();const privateWrites=writes;await act(()=>button('发布动态').click());await settle();
 expect(writes===privateWrites&&!(await storage.get('private-owner',privateDraft.id)).publication&&field('正文').value==='只给自己保存的内容','缺私有服务在远端创建与草稿锁定前停止，不静默公开');
 managementEnabled=true;await act(()=>button('重试').click());await settle();ready=false;publish=async()=>{throw new PublicationUnconfirmedError({postId:peerId,visibility:'only_me'});};await act(()=>button('发布动态').click());await settle();
 expect(lastPublication.visibility==='only_me'&&lastPublication.managementEnabled===true&&(await storage.get('private-owner',privateDraft.id)).publication.reference.visibility==='only_me','私有发布携带准确范围，结果不确定时持久保留私有回执');
 ready=true;await act(()=>button('核对发布结果').click());await settle();expect((await storage.list('private-owner')).length===0&&writes===privateWrites+1,'私有核对只读，确认后才清理对应草稿');
 managedState={postId:peerId,title:'本机管理测试',visibility:'only_me',section:'active',revision:1,manageable:true};sourcePost={id:peerId,authorId:'private-owner',title:'本机管理测试',body:'私有正文',status:'archived'};
 await act(()=>transition({pathname:'edit',params:{id:peerId}}));await settle();await act(()=>fill('正文','保存修改后的私有正文'));await act(()=>button('保存修改').click());await settle();expect(editPayload.managementEnabled===true&&editPayload.body==='保存修改后的私有正文','私有帖子编辑使用同一受保护保存路径');
 await act(()=>transition({pathname:'/post/[id]/manage',params:{id:peerId}}));await settle();await act(()=>button('删除帖子').click());expect(manageChanges===0&&button('移至回收站'),'删除先二次确认，不先改变状态');await act(()=>button('保留原状态').click());expect(manageChanges===0,'取消删除保留原帖');
 await act(()=>button('删除帖子').click());await act(()=>button('移至回收站').click());await settle();expect(managedState.section==='trashed'&&manageChanges===1&&button('恢复帖子'),'确认后进入可恢复回收站，不删除内容');
 await act(()=>button('恢复帖子').click());await act(()=>button('恢复为仅自己可见').click());await settle();expect(managedState.section==='active'&&managedState.visibility==='only_me'&&manageChanges===2,'恢复明确先仅自己可见，不自动回到公开区域');
 manageUncertain=true;await act(()=>button('存档').click());await act(()=>button('确认存档').click());await settle();expect(button('核对帖子状态')&&button('删除帖子').disabled,'未知结果锁住新操作，提供只读核对');const countBeforeCheck=manageChanges;
 manageUncertain=false;managedState={...managedState,section:'archived',revision:managedState.revision+1};await act(()=>button('核对帖子状态').click());await settle();expect(manageChanges===countBeforeCheck&&button('恢复帖子'),'核对只读取服务器状态，不重新存档');
 await act(()=>transition({pathname:'/my-posts',params:{section:'archived'}}));await settle();expect(button('管理帖子：本机管理测试'),'独立本人存档列表显示可管理内容');
 managedState={...managedState,section:'active',visibility:'public',manageable:false};await act(()=>transition({pathname:'/my-posts',params:{section:'active'}}));await settle();expect(button('查看帖子：本机管理测试'),'活动等不可管理条目保留普通详情入口');await act(()=>button('查看帖子：本机管理测试').click());expect(current.path==='/post/[id]','活动条目打开原详情，不进入不可操作的管理页');
 await act(()=>draw('other-private-owner'));await act(()=>transition({pathname:'/post/[id]/manage',params:{id:peerId}}));await settle();expect(!button('删除帖子')&&document.getElementById('screen').textContent.includes('无法管理这篇帖子'),'换账户不沿用上一位用户的管理状态');
 const {HashtagInput}=require('@/components/hashtag-input');let focusEvents=0,blurEvents=0;
 function TypingProbe(){const [value,setValue]=React.useState('');return h(HashtagInput,{accessibilityLabel:'输入绘制检查',value,onChangeText:setValue,onFocus:()=>focusEvents++,onBlur:()=>blurEvents++,style:{height:120,color:'#14233B'}});}
 platform.OS='ios';await act(()=>root.render(h(TypingProbe)));const nativeInput=field('输入绘制检查');
 await act(()=>nativeInput.focus());await act(()=>fill('输入绘制检查','w'));
 expect(nativeInput.value==='w'&&nativeInput.style.color!=='transparent'&&!nativeInput.parentElement.querySelector('[aria-hidden="true"]'),'iOS首字符只有原生输入框绘制，焦点期间没有第二层文字（边界模拟）');
 await act(()=>nativeInput.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true})));await act(()=>fill('输入绘制检查','wo'));await act(()=>fill('输入绘制检查','我 #交流'));await act(()=>nativeInput.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'我'})));
 expect(nativeInput.value==='我 #交流'&&!nativeInput.parentElement.querySelector('[aria-hidden="true"]'),'拼音候选到中文提交保留文字，输入中不叠加高亮镜像（边界模拟）');
 await act(()=>nativeInput.blur());const mirror=nativeInput.parentElement.querySelector('[aria-hidden="true"]');
 expect(nativeInput.style.color==='transparent'&&mirror&&[...mirror.querySelectorAll('span')].some(el=>el.textContent==='#交流'&&el.style.color===highlightColor),'结束手机编辑后恢复当前品牌标签高亮，仍只有一处可见文字');
 await act(()=>nativeInput.focus());await act(()=>fill('输入绘制检查',''));await act(()=>fill('输入绘制检查','w'));
 expect(field('输入绘制检查')===nativeInput&&nativeInput.value==='w'&&!nativeInput.parentElement.querySelector('[aria-hidden="true"]')&&focusEvents===2&&blurEvents===1,'清空后再输首字符不重建输入框，焦点事件照常传给发布页');platform.OS='web';
 // Current multi-image / cover / explicit-draft contract.
 platform.OS='ios';delayDismiss=false;pick=async()=>picked;permission=true;
 await act(()=>draw('append-owner'));picked={canceled:false,assets:[{...image,fileName:'first.png'}]};
 await choose('拍照');await settle();expect(button('继续拍照')&&button('从相册选择')&&button('下一步 (1)'),'首张拍摄后允许继续拍摄和从相册追加');
 picked={canceled:true};await act(()=>button('继续拍照').click());expect(button('下一步 (1)'),'取消追加拍摄保留首张');
 picked={canceled:false,assets:[{...image,fileName:'second.png'}]};await act(()=>button('继续拍照').click());
 picked={canceled:false,assets:Array.from({length:7},(_,i)=>({...image,fileName:'album'+i+'.png'}))};await act(()=>button('从相册选择').click());
 expect(button('下一步 (9)')&&!button('继续拍照')&&!button('从相册选择'),'追加满九张后隐藏两个入口');
 await act(()=>button('下一步').click());await settle();platform.OS='web';
 await act(()=>fill('正文','连续拍摄的合成草稿'));await act(()=>button('存草稿').click());await settle();
 const appended=await storage.get('append-owner',(await storage.list('append-owner'))[0].id);
 expect(appended.form.selectedImages.map(i=>i.fileName).join(',')==='first.png,second.png,album0.png,album1.png,album2.png,album3.png,album4.png,album5.png,album6.png','拍摄和相册混选按顺序进入同一份草稿');
 await act(()=>draw('gallery-owner'));picked={canceled:false,assets:[{...image,fileName:'one.png'},{...image,fileName:'two.png'},{...image,fileName:'three.png'}]};
 await act(()=>button('全局加号').click());await act(()=>button('从相册选择').click());await act(()=>button('下一步').click());
 expect(button('选择第 3 张图片')&&button('选择第 1 张图片，封面'),'多选保留全部图片并直接进入编辑，再到同一正文');
 await act(()=>fill('正文','多图的本机合成正文'));await act(()=>button('选择第 3 张图片').click());await act(()=>button('设为封面').click());await act(()=>button('存草稿').click());await settle();
 let galleryRecord=await storage.get('gallery-owner',(await storage.list('gallery-owner'))[0].id);
 expect(galleryRecord.form.selectedImages.length===3&&galleryRecord.form.selectedImage.fileName==='three.png'&&galleryRecord.form.selectedImages[0].fileName==='three.png','封面顺序与全部图片在真实 IndexedDB 明确保存');
 await act(()=>transition({pathname:'/compose-post',params:{draft:galleryRecord.id}}));await settle();
 await act(()=>button('选择第 1 张图片，封面').click());await act(()=>button('移除图片').click());picked={canceled:false,assets:[{...image,fileName:'four.png'},{...image,fileName:'five.png'}]};await act(()=>button('添加图片').click());await act(()=>button('从相册选择').click());await act(()=>button('下一步').click());await act(()=>button('存草稿').click());await settle();
 galleryRecord=await storage.get('gallery-owner',galleryRecord.id);expect(galleryRecord.form.selectedImages.length===4&&galleryRecord.form.selectedImages.map(item=>item.fileName).join(',')==='one.png,two.png,four.png,five.png','移除封面只移除一张，继续添加不覆盖旧图');
 const heldImages=galleryRecord.form.selectedImages.map(item=>item.fileName).join(',');let badCopy=false;try{await storage.save({...galleryRecord,form:{...galleryRecord.form,selectedImages:[galleryRecord.form.selectedImages[0],{...image,uri:'blob:missing-local-image'}]}});}catch{badCopy=true;}
 expect(badCopy&&(await storage.get('gallery-owner',galleryRecord.id)).form.selectedImages.map(item=>item.fileName).join(',')===heldImages,'后续图片复制失败时旧多图草稿完整保留，不部分覆盖');
 // Existing-post media changes are held during uncertain writes and checked read-only.
 await act(()=>draw('media-edit-owner'));sourcePost={id:peerId,authorId:'media-edit-owner',title:'已发布图片标题',body:'已发布图片正文',updatedAt:'2026-11-17T12:00:00Z',status:'published',coverKind:'image',mediaCount:2,mediaImages:[{path:'owned/first.png',url:image.uri,width:600,height:800,mimeType:'image/png'},{path:'owned/second.png',url:image.uri,width:800,height:600,mimeType:'image/png'}]};
 const repo=mocks['@/data/community-repository'].communityRepository;let mediaWrites=0,mediaChecks=0,lastMediaIntent;
 repo.mediaEditsEnabled=async()=>true;repo.prepareOwnedPostImages=async(owner,id,images)=>images.map(item=>({storage_path:item.storagePath??'new.png',mime_type:'image/png',width:item.width,height:item.height}));repo.saveOwnedPostMedia=async intent=>{mediaWrites++;lastMediaIntent=intent;throw Error('本机模拟：保存回执丢失');};repo.checkOwnedPostMedia=async()=>{mediaChecks++;return true;};
 await act(()=>transition({pathname:'edit',params:{id:peerId}}));await settle();await act(()=>button('选择第 2 张图片').click());await act(()=>button('设为封面').click());await act(()=>fill('标题','已改标题和图片'));await act(()=>button('保存修改').click());await settle();
 expect(mediaWrites===1&&lastMediaIntent.media[0].storage_path==='owned/second.png'&&lastMediaIntent.title==='已改标题和图片'&&button('核对保存结果')&&field('标题').disabled,'换图与文字一次提交；回执未知时保留并锁定原输入');
 await act(()=>button('核对保存结果').click());await settle();expect(mediaWrites===1&&mediaChecks===1&&current.path==='/post/[id]','核对换图结果只读，不重复上传或保存');
 // Review must not write. A rejected event edit stays editable, with the original revision.
 sourcePost={id:peerId,authorId:'media-edit-owner',title:'周末线下交流',body:'活动详细介绍',updatedAt:'2026-11-17T12:00:00Z',status:'published',coverKind:'generated',type:'活动',event:{id:'event-id',updatedAt:'2026-11-17T11:00:00Z',startsAt:'2020-02-18T12:00:00Z',timezone:'UTC',format:'in_person',location:'旧场地',region:'洛杉矶'}};
 let eventWrites=0;
 repo.saveOwnedPostMedia=async intent=>{eventWrites++;lastMediaIntent=intent;if(eventWrites===1)throw new mocks['@/data/community-repository'].EventEditRejected('模拟拒绝');};
 await act(()=>transition({pathname:'edit',params:{id:peerId}}));await settle();await act(()=>fill('活动地点','新场地'));
 await act(()=>button('预览并核对活动').click());
 expect(!button('预览并核对活动').closest('[data-scroll]')&&!button('确认并保存活动').closest('[data-scroll]')&&!button('继续编辑').closest('[data-scroll]'),'活动编辑和预览的底部操作独立于滚动内容');
 expect(!eventWrites&&button('确认并保存活动')&&['旧场地','新场地','确认安排变更'].every(s=>document.querySelector('#screen').textContent.includes(s)),'预览展示新旧安排，确认前不写入');
 await act(()=>button('继续编辑').click());expect(!eventWrites&&field('活动地点').value==='新场地','关闭预览保留输入');
 await act(()=>button('预览并核对活动').click());await act(()=>button('确认并保存活动').click());await settle();
 expect(eventWrites===1&&!field('活动地点').disabled&&field('活动地点').value==='新场地'&&button('预览并核对活动')&&document.querySelector('#screen').textContent.includes('模拟拒绝'),'明确拒绝后保留输入并解锁编辑');
 await act(()=>fill('活动地点','新场地二楼'));await act(()=>fill('开始时间','2030-02-18 11:30'));await act(()=>button('预览并核对活动').click());
 expect(eventWrites===1&&document.querySelector('#screen').textContent.includes('2030-02-18 11:30')&&document.querySelector('#screen').textContent.includes('2020-02-18'),'已开始的活动允许改到未来时间，确认前展示原来时间和新时间');
 await act(()=>button('确认并保存活动').click());await settle();
 expect(eventWrites===2&&Date.parse(lastMediaIntent.event.startsAt)===new Date(2030,1,18,11,30).getTime()&&lastMediaIntent.event.locationName==='新场地二楼'&&lastMediaIntent.event.revision===sourcePost.event.updatedAt&&lastMediaIntent.event.keepMedia&&current.path==='/post/[id]','重新核对后保存最新活动安排并保留原图');
 repo.mediaEditsEnabled=async()=>false;
 // Calendar selection and cancel keep the manually editable field.
 await act(()=>draw('calendar-owner'));await act(()=>button('全局加号').click());await act(()=>button('发活动').click());await settle();await act(()=>fill('开始时间','2028-02-29 09:05'));await act(()=>button('从日历选择活动时间').click());
 expect(field('小时').value==='09'&&field('分钟').value==='05'&&button('2028-02-29'),'日历以原手填日期时间打开，支持闰日');
 await act(()=>button('2028-03-01').click());await act(()=>fill('小时','10'));await act(()=>button('确定').click());expect(field('开始时间').value==='2028-03-01 10:05','选择相邻月份日期和小时后写回同一个活动字段');
 await act(()=>button('从日历选择活动时间').click());await act(()=>button('2028-03-02').click());await act(()=>button('取消').click());expect(field('开始时间').value==='2028-03-01 10:05','取消日历不改变已填时间');
 // Real focus hook: only mounted screen/query/account snapshots are retained.
 const actualHooks=require('@/hooks/use-content-real');let failFeed=false,feedValue=[{id:'public-a',title:'已加载帖子'}];
 mocks['@/data/content-repository'].contentRepository.listHomePosts=async()=>{if(failFeed)throw Error('本机断网');return feedValue;};
 function FocusProbe({view='recommended'}){const result=actualHooks.useHomePosts(view,'');return h('div',{'data-focus-snapshot':JSON.stringify(result.data),'data-focus-loading':String(result.isLoading)},result.error??'ready');}
 function probe(owner,focused,view='recommended'){root.render(h(Account.Provider,{value:owner},h(Focus.Provider,{value:focused},h(FocusProbe,{view}))));}
 await act(()=>probe('focus-owner',true));await settle();expect(document.querySelector('[data-focus-snapshot]').dataset.focusSnapshot.includes('public-a'),'实际读取钩子保留首次成功内容');
 await act(()=>probe('focus-owner',false));failFeed=true;await act(()=>probe('focus-owner',true));await settle();expect(document.querySelector('[data-focus-snapshot]').dataset.focusSnapshot.includes('public-a')&&document.querySelector('[data-focus-loading]').dataset.focusLoading==='false'&&document.getElementById('screen').textContent.includes('仍显示上次加载'),'离开返回且断网时不清空当前信息流，停止加载并提示重试');
 await act(()=>probe('focus-owner',true,'following'));await settle();expect(document.querySelector('[data-focus-snapshot]').dataset.focusSnapshot==='null','切换板块失败不冒用旧板块内容');
 failFeed=false;feedValue=[{id:'account-a',title:'账户甲'}];await act(()=>probe('focus-a',true));await settle();failFeed=true;await act(()=>probe('focus-b',true));await settle();expect(document.querySelector('[data-focus-snapshot]').dataset.focusSnapshot==='null','切换账户不会复用上一账户的页面快照');
 // Leave the real footer mounted across the cutoff, then reschedule the same event.
 const {EventLinks}=require('./event-links'),footerText=()=>document.getElementById('screen').textContent;
 const showFooter=(startsAt,endsAt)=>root.render(h(EventLinks,{primary:true,event:{format:'in_person',registrationUrl:'https://signup.example',startsAt,endsAt}}));
 const cutoff=Date.now()+300;
 await act(()=>showFooter(new Date(cutoff-3600000).toISOString(),new Date(cutoff).toISOString()));
 expect(footerText().includes('前往报名'),'已开始但未到结束时间时仍能报名');
 await React.act(async()=>{await new Promise(resolve=>setTimeout(resolve,Math.max(0,cutoff-Date.now())+50));});
 expect(!footerText().includes('前往报名'),'停在详情页跨过结束时间后自动隐藏报名');
 await act(()=>showFooter('2099-01-01T00:00:00Z','2099-01-01T01:00:00Z'));
 expect(footerText().includes('前往报名'),'同一活动改期到未来后恢复报名');
 await act(()=>root.render(null));
 document.getElementById('status').textContent='全部 '+document.getElementById('results').children.length+' 项通过：真实 React/IndexedDB，本机模拟，非云端或真机验收';
 }catch(error){document.getElementById('status').textContent='失败：'+error.message;throw error;}
};
`;
// Resolve the same code-native palette as the actual app components.
modules['@/constants/brand'] = ts.transpileModule(readFileSync(resolve(root, 'src/constants/brand.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const bootstrap = `const __DEV__=false,process={env:{NODE_ENV:'development'}},mocks={},sources=${JSON.stringify(modules)},loaded={};function require(id){if(mocks[id])return mocks[id];if(loaded[id])return loaded[id].exports;if(!sources[id])throw Error('Missing fixture module: '+id);const module={exports:{}};loaded[id]=module;new Function('module','exports','require','process',sources[id])(module,module.exports,require,process);return module.exports;}`;
const html = '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Composer and drafts local QA</title><style>body{font:16px system-ui;max-width:900px;margin:24px auto}button,input,textarea{margin:6px;padding:10px}#screen{border:1px solid #ddd;padding:16px}li{margin:8px}</style><h1>独立发布与本机草稿箱回归</h1><p>只用本机合成文字/图片与独立 IndexedDB，不连接 Supabase。</p><button id="run">运行检查</button><p id="status">等待检查</p><button id="prepare-reload">准备合成重载草稿</button><button id="verify-reload">核对重载草稿并清理</button><p id="reload-status">重载检查尚未执行</p><ol id="results"></ol><div id="screen"></div><script src="/fixture.js"></script></html>';
createServer((request,response)=>{response.setHeader('Cache-Control','no-store');if(request.url==='/'){response.setHeader('Content-Type','text/html; charset=utf-8');response.end(html);}else if(request.url==='/fixture.js'){response.setHeader('Content-Type','application/javascript');response.end(bootstrap+harness);}else{response.statusCode=404;response.end();}}).listen(Number(process.env.SEAXX_QA_PORT || 0),'127.0.0.1',function(){console.log('Local composer QA: http://127.0.0.1:'+this.address().port);});
