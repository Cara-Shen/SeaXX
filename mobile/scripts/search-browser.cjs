// Actual React Search/components/focus hook; native/router/Auth/repository boundaries
// are local mocks. No cloud search, login, history upload or interaction write.
const { createServer } = require('node:http');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ts = require('typescript'), root = resolve(__dirname, '..'), sources = {};
function add(id, file, typed = false) { const s = readFileSync(resolve(root, file), 'utf8'); sources[id] = typed ? ts.transpileModule(s, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText : s; }
for (const [id,file] of Object.entries({react:'react/cjs/react.development.js','react/jsx-runtime':'react/cjs/react-jsx-runtime.development.js','react-dom':'react-dom/cjs/react-dom.development.js','react-dom/client':'react-dom/cjs/react-dom-client.development.js',scheduler:'scheduler/cjs/scheduler.development.js'})) add(id,'node_modules/'+file);
for (const [id,file] of Object.entries({search:'app/search.tsx','@/components/search-results':'components/search-results.tsx','@/components/search-filters-panel':'components/search-filters-panel.tsx','./search-result-tile':'components/search-result-tile.tsx','./home-feed-card':'components/home-feed-card.tsx','./home-masonry':'components/home-masonry.tsx','@/hooks/use-content':'hooks/use-content.ts','@/utils/search-entry':'utils/search-entry.ts','@/utils/search-options':'utils/search-options.ts','@/utils/focused-request':'utils/focused-request.ts','@/utils/home-masonry':'utils/home-masonry.ts','@/utils/post-presentation':'utils/post-presentation.ts','@/utils/profile-social':'utils/profile-social.ts','@/constants/brand':'constants/brand.ts'})) add(id,'src/'+file,true);
for (const name of ['topic-tags', 'body-tags']) add('./' + name + '.ts', 'src/utils/' + name + '.ts', true);
const bootstrap=`const process={env:{NODE_ENV:'development'}},sources=${JSON.stringify(sources)},mocks={},loaded={};function require(id){if(mocks[id])return mocks[id];if(loaded[id])return loaded[id].exports;if(!sources[id])throw Error('Missing mock '+id);const m={exports:{}};loaded[id]=m;new Function('require','module','exports','process',sources[id])(require,m,m.exports,process);return m.exports;}`;
const harness=`
const React=require('react'),h=React.createElement,{createRoot}=require('react-dom/client'),root=createRoot(document.getElementById('screen')),Focus=React.createContext(true);
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let account='owner',route='search',calls=[],pushes=[],service=true,fail=false,slowResolve,retryVersion=0;
const id=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),now=Date.now();
const posts=[1,2,3,4].map(n=>({id:id(n),authorId:id(10),title:'仓储复盘 '+n,excerpt:'合成正文',author:'同行',type:'经验',topic:'',meta:'',publishedAt:new Date(now-n*86400000).toISOString(),coverKind:n%2?'image':'generated',coverWidth:800,coverHeight:n%2?1200:800}));
const data=[...posts.map(post=>({id:post.id,kind:'post',title:post.title,summary:post.excerpt,meta:'',post})),{id:id(11),kind:'profile',title:'仓储同行',summary:'合成介绍',meta:'运营 · 洛杉矶'},{id:id(12),kind:'event',eventPostId:id(4),title:'仓储交流活动',summary:'合成活动',meta:'线上'}];
function View({children,onLayout,testID,style}){React.useEffect(()=>{onLayout?.({nativeEvent:{layout:{width:360}}});},[]);return h('div',{'data-testid':testID,'data-width':style?.width},children);}
function Press({children,onPress,disabled,accessibilityLabel,accessibilityRole,accessibilityState,...props}){return h('button',{onClick:onPress,disabled,'aria-label':accessibilityLabel,role:accessibilityRole,'aria-selected':props['aria-selected']??accessibilityState?.selected,'aria-pressed':props['aria-pressed'],'aria-checked':props['aria-checked']??accessibilityState?.checked},children);}
const text=({children})=>h('span',null,children),input=React.forwardRef(({value,onChangeText,onSubmitEditing,accessibilityLabel},ref)=>h('input',{ref,value,'aria-label':accessibilityLabel,onChange:e=>onChangeText(e.target.value),onKeyDown:e=>{if(e.key==='Enter')onSubmitEditing?.();}}));
mocks['react-native']={useColorScheme:()=> 'light',View,ScrollView:View,KeyboardAvoidingView:View,Pressable:Press,TextInput:input,Modal:({children,visible})=>visible?h('div',{'data-modal':true},children):null,Keyboard:{dismiss(){}},Platform:{OS:'web'},StyleSheet:{create:x=>x,hairlineWidth:1,absoluteFill:{}}};
mocks['react-native-safe-area-context']={SafeAreaView:View};
mocks['@/auth/auth-context']={useAuth:()=>({session:account?{user:{id:account}}:null})};
const navigate=path=>{pushes.push(path);route='detail';draw();};
mocks['expo-router']={router:{push:navigate,canGoBack:()=>true,back:()=>{route='closed';draw();},replace:navigate},useLocalSearchParams:()=>({}),useFocusEffect:callback=>{const focused=React.useContext(Focus);React.useEffect(()=>focused?callback():undefined,[callback,focused]);},Link:({children,href})=>React.cloneElement(children,{onPress:()=>navigate(href)})};
const {fixturePostSearch}=require('@/utils/search-options');
mocks['@/data/content-repository']={contentRepository:{searchFiltersEnabled:async()=>{retryVersion++;if(service==='error')throw Error('synthetic service failure');return service;},search:async(query,kinds,options)=>{calls.push({query,kinds,options});if(query==='慢')return new Promise(resolve=>{slowResolve=resolve;});if(fail)throw Error('合成网络失败');const rows=query==='空'?[]:data.filter(r=>kinds.includes(r.kind));return options?fixturePostSearch(rows,options,now):rows;}}};
mocks['@/hooks/use-home-likes']={useHomeLikes:()=>({states:new Map(posts.map(p=>[p.id,{count:0,liked:false}])),ready:true,error:null,toggle:()=>{throw Error('Unexpected genuine interaction');}})};
mocks['@/data/social-repository']={SOCIAL_UNAVAILABLE:'synthetic service unavailable'};
const product={EmptyState:({title})=>h('p',null,title),LoadingState:({label})=>h('p',{'data-loading':true},label),ErrorState:({message,onRetry})=>h('div',null,h('p',null,message),h('button',{onClick:onRetry},'重试')),PrimaryButton:({label,onPress})=>h('button',{onClick:onPress},label),PostCover:({title})=>h('div',null,title)};
mocks['@/components/product-ui']=product;mocks['./product-ui']=product;
mocks['@/components/social-icon']={SocialIcon:()=>null};mocks['./social-icon']={SocialIcon:()=>null};mocks['@/components/themed-text']={ThemedText:text};mocks['./themed-text']={ThemedText:text};mocks['./user-avatar']={UserAvatar:()=>h('span',null,'头像')};mocks['./home-post-cover']={HomePostCover:({post})=>h('div',{'data-cover':post.id},post.title)};mocks['./post-text']={PostText:()=>null,PostHashtags:()=>null};mocks['@/components/discovery-topics']={DiscoveryTopics:()=>h('p',null,'独立话题区域')};
const Search=require('search').default;
function draw(){root.render(h(Focus.Provider,{value:route==='search'},h('div',{hidden:route!=='search'},h(Search)),route==='detail'?h('button',{onClick:()=>{route='search';draw();}},'返回搜索结果'):null));}
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));async function step(fn){await React.act(async()=>{fn();await tick();});}
const button=name=>{const scope=document.querySelector('[data-modal]')??document.getElementById('screen');return[...scope.querySelectorAll('button')].find(e=>!e.closest('[hidden]')&&(e.getAttribute('aria-label')===name||e.textContent===name));};
function fill(value){const e=document.querySelector('input[aria-label="搜索关键词"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,value);e.dispatchEvent(new Event('input',{bubbles:true}));}
function expect(ok,label){if(!ok)throw Error(label);const li=document.createElement('li');li.textContent='通过：'+label;document.getElementById('results').append(li);}
async function search(term){await step(()=>fill(term));await step(()=>button('提交搜索').click());}
document.getElementById('run').onclick=async()=>{document.getElementById('run').disabled=true;try{
 await step(draw);expect(calls.length===0&&document.getElementById('screen').textContent.includes('搜索历史'),'空入口不提交内容查询，历史与话题独立');
 await search('仓储');expect(document.querySelectorAll('[data-testid="home-column-0"]').length===1&&document.querySelectorAll('[data-testid="home-column-1"]').length===1&&document.querySelectorAll('[data-cover]').length===4,'帖子复用首页双列和完整卡片');
 expect(document.getElementById('screen').textContent.includes('用户')&&document.getElementById('screen').textContent.includes('活动'),'全部显示帖子并可切换用户和活动');
 expect(calls.at(-1).kinds.join(',')==='post'&&calls.at(-1).options.sort==='relevance'&&button('筛选帖子'),'帖子分类使用受支持的全量筛选查询');
 await step(()=>button('筛选帖子').click());await step(()=>button('最新').click());await step(()=>button('查看结果').click());expect(calls.at(-1).options.sort==='latest','最新排序传入实际查询');
 const before=calls.length;await step(()=>button('筛选帖子').click());await step(()=>button('近7天').click());await step(()=>button('有图片').click());expect(calls.length===before&&button('近7天').getAttribute('aria-checked')==='true'&&button('不限时间').getAttribute('aria-checked')==='false','筛选草稿选择不提前查询，单选状态可被辅助功能识别');
 await step(()=>button('关闭搜索筛选').click());expect(calls.at(-1).options.days===0,'取消筛选不改已应用状态');
 await step(()=>button('筛选帖子').click());await step(()=>button('近7天').click());await step(()=>button('有图片').click());await step(()=>button('查看结果').click());expect(calls.at(-1).options.days===7&&calls.at(-1).options.media==='image'&&document.querySelectorAll('[data-cover]').length===2,'确认后时间与图片条件一起生效');
 await step(()=>button('打开帖子：仓储复盘 1').click());expect(pushes.at(-1).params.id===id(1)&&route==='detail','帖子卡片打开对应详情');await step(()=>button('返回搜索结果').click());expect(document.querySelector('input').value==='仓储'&&calls.at(-1).options.media==='image'&&calls.at(-1).options.sort==='latest','从详情返回保留关键词、分类及筛选');
 await step(()=>button('清除帖子筛选').click());expect(calls.at(-1).options.days===0&&calls.at(-1).options.media==='all'&&calls.at(-1).options.sort==='relevance','清除筛选恢复默认排序');
 const slotWidth=()=>button('搜索活动').parentElement.lastElementChild.dataset.width;
 const width=slotWidth();
 await step(()=>button('搜索用户').click());expect(Number(width)>=64&&slotWidth()===width&&!button('筛选帖子'),'切换分类保留筛选宽度，隐藏时无按钮');expect(calls.at(-1).kinds[0]==='profile'&&calls.at(-1).options===undefined&&!document.querySelector('[data-testid="home-masonry"]'),'用户结果使用清晰列表及正确类型查询');
 await step(()=>button('打开用户：仓储同行').click());expect(pushes.at(-1).pathname==='/person/[id]'&&pushes.at(-1).params.id===id(11),'用户结果跳转公开主页');await step(()=>button('返回搜索结果').click());
 await step(()=>button('搜索活动').click());await step(()=>button('打开活动：仓储交流活动').click());expect(pushes.at(-1).pathname==='/post/[id]'&&pushes.at(-1).params.id===id(4),'活动优先跳转对应公开帖子');await step(()=>button('返回搜索结果').click());
 await search('空');expect(document.getElementById('screen').textContent.includes('没有找到相关帖子')&&button('搜索全部').getAttribute('aria-selected')==='true'&&!document.querySelector('[data-loading]'),'「全部」空结果只说明帖子，保留分类入口');
 await step(()=>button('搜索用户').click());expect(document.getElementById('screen').textContent.includes('没有找到相关用户'),'用户空结果说明当前分类');
 await step(()=>button('搜索活动').click());expect(document.getElementById('screen').textContent.includes('没有找到相关活动'),'活动空结果说明当前分类');
 fail=true;await search('失败');expect(document.querySelector('input').value==='失败'&&button('重试'),'失败保留输入并提供明确重试');fail=false;await step(()=>button('重试').click());expect(document.querySelectorAll('[data-cover]').length===4,'只读重试恢复结果');
 await search('慢');await search('仓储');await step(()=>slowResolve([{id:id(99),kind:'profile',title:'迟到错误结果',summary:'',meta:''}]));expect(!document.getElementById('screen').textContent.includes('迟到错误结果'),'旧关键词迟到结果不覆盖新查询');
 await step(()=>button('返回搜索入口').click());await step(()=>button('清除本次搜索历史').click());expect(button('确认清除搜索历史')&&button('取消清除搜索历史'),'清空历史先确认');await step(()=>button('取消清除搜索历史').click());expect(button('搜索历史：仓储'),'取消清空保留历史');
 await step(()=>button('清除本次搜索历史').click());await step(()=>button('确认清除搜索历史').click());expect(document.getElementById('screen').textContent.includes('还没有搜索记录'),'确认后清空本账号内存历史');
 account='second';service=false;await step(draw);await search('仓储');expect(!button('筛选帖子')&&calls.at(-1).options===undefined&&document.getElementById('screen').textContent.includes('尚待启用'),'缺新服务仍保留普通搜索，不显示无效筛选按钮');
 account='third';service='error';await step(draw);await search('仓储');expect(button('重试')&&document.querySelector('input').value==='仓储','能力查询失败可单独重试，输入保留');service=true;const previous=retryVersion;await step(()=>button('重试').click());expect(retryVersion>previous&&button('筛选帖子'),'能力重试成功再显示有效筛选');
 document.getElementById('status').textContent='全部 '+document.getElementById('results').children.length+' 项通过：实际搜索组件与焦点读取，本机边界模拟。';
}catch(error){document.getElementById('status').textContent='失败：'+error.message;throw error;}};
`;
const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Search local QA</title><style>body{font:15px system-ui;max-width:900px;margin:20px auto}button,input{padding:10px;margin:4px}#screen{border:1px solid #ddd;padding:12px}li{margin:6px}[data-modal]{border:2px solid #58C9D5;padding:12px}</style><h1>搜索与筛选本机回归</h1><p>全部为合成数据与模拟服务，无云端或真实互动。</p><button id="run">运行搜索检查</button><p id="status">等待检查</p><ol id="results"></ol><div id="screen"></div><script src="/fixture.js"></script></html>';
createServer((req,res)=>{res.setHeader('Cache-Control','no-store');if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);}else if(req.url==='/fixture.js'){res.setHeader('Content-Type','application/javascript');res.end(bootstrap+harness);}else{res.statusCode=404;res.end();}}).listen(0,'127.0.0.1',function(){console.log('Search QA http://127.0.0.1:'+this.address().port);});
