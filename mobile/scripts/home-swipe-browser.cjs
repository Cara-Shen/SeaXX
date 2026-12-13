// Actual React Home screen + swipe hook/controller. Native responder, scrolling,
// Auth and repositories are bounded mocks; no cloud connection or real writes.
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
for (const name of ['home-swipe', 'city-options', 'home-masonry']) add('@/utils/' + name, 'src/utils/' + name + '.ts', true);
add('@/hooks/use-home-swipe', 'src/hooks/use-home-swipe.ts', true);
add('@/components/city-picker', 'src/components/city-picker.tsx', true);
add('@/components/home-swipe-area', 'src/components/home-swipe-area.web.tsx', true);
add('@/components/home-masonry', 'src/components/home-masonry.tsx', true);
add('home', 'src/app/(tabs)/index.tsx', true);
add('select-city', 'src/app/select-city.tsx', true);
add('@/components/home-region', 'src/components/home-region.tsx', true);
const harness = `
const React=require('react'),h=React.createElement,{createRoot}=require('react-dom/client'),root=createRoot(document.getElementById('screen'));
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const Account=React.createContext('owner');let pan,queries=[],refreshes=0,likes=0,opens=0,scrollId=0,route='home',currentAccount='owner',navigations=0,backable=true;
function View({children,onLayout,...props}){React.useEffect(()=>{onLayout?.({nativeEvent:{layout:{width:390}}});},[]);return h('div',{'aria-label':props.accessibilityLabel,role:props.accessibilityRole},children);}
function Scroll({children}){const [id]=React.useState(()=>++scrollId);return h('div',{'data-scroll':id},children);}
function Press({children,onPress,disabled,accessibilityRole,accessibilityLabel,accessibilityState,...props}){return h('button',{onClick:onPress,disabled,role:accessibilityRole,'aria-label':accessibilityLabel,'aria-selected':props['aria-selected'],'aria-expanded':accessibilityState?.expanded},children);}
const text=({children})=>h('span',null,children);
mocks['react-native']={View,KeyboardAvoidingView:View,ScrollView:Scroll,Pressable:Press,TextInput:({value,onChangeText,accessibilityLabel})=>h('input',{value,onChange:event=>onChangeText(event.target.value),'aria-label':accessibilityLabel}),ActivityIndicator:()=>h('span',null,'刷新中'),RefreshControl:View,Platform:{OS:'web'},Keyboard:{dismiss(){}},StyleSheet:{create:value=>value,hairlineWidth:1},PanResponder:{create:config=>{pan=config;return{panHandlers:{}};}}};
mocks['react-native-safe-area-context']={SafeAreaView:View};
mocks['@/auth/auth-context']={useAuth:()=>{const id=React.useContext(Account);return{session:id?{user:{id}}:null};}};
mocks['expo-router']={Link:({children})=>children,router:{navigate:path=>{if(path!=='/select-city')throw Error('Unexpected route');navigations++;route='city';draw(currentAccount);},canGoBack:()=>backable,back:()=>{route='home';draw(currentAccount);},replace:path=>{if(path!=='/')throw Error('Unexpected fallback');route='home';draw(currentAccount);}}};
mocks['@/hooks/use-content']={useHomePosts:(view,region,accountId)=>{queries.push({view,region,accountId});return{data:[{id:view,title:view}],isLoading:false,isRefreshing:false,error:null,retry(){},refresh(){refreshes++;}};}};
mocks['@/hooks/use-home-likes']={useHomeLikes:()=>({states:new Map(),ready:true,pendingId:null,toggle:()=>{likes++;}})};
mocks['@/components/home-feed-card']={HomeFeedCard:()=>h('div',null,h('button',{onClick:()=>opens++},'打开合成帖子'),h('button',{onClick:()=>likes++},'点赞合成帖子'))};
mocks['@/components/product-ui']={MobileTopBar:({title,onBack})=>h('header',null,h('button',{onClick:onBack},'返回'),title),EmptyState:({title})=>h('p',null,title),ErrorState:({message})=>h('p',null,message),FishAvatar:()=>h('span',null,'fish'),LoadingState:()=>h('p',null,'加载中')};
mocks['@/components/social-icon']={SocialIcon:()=>null};mocks['@/components/themed-text']={ThemedText:text};mocks['./social-icon']={SocialIcon:()=>null};mocks['./themed-text']={ThemedText:text};
const Home=require('home').default,SelectCity=require('select-city').default,{HomeRegionProvider}=require('@/components/home-region');
const act=async fn=>React.act(async()=>{fn();await new Promise(resolve=>setTimeout(resolve,0));});
const button=name=>[...document.querySelectorAll('#screen button')].find(el=>!el.closest('[hidden]')&&(el.getAttribute('aria-label')===name||el.textContent===name));
const selected=()=>document.querySelector('[role="tab"][aria-selected="true"]').textContent;
const event=(x,y,n=1)=>({nativeEvent:{pageX:x,pageY:y,touches:Array.from({length:n},()=>({pageX:x,pageY:y})),changedTouches:[{pageX:x,pageY:y}]}});
function gesture(points){const start=points[0];pan.onStartShouldSetPanResponderCapture(event(start[0],start[1]));let claimed=false;for(const [x,y,n=1] of points.slice(1))claimed=pan.onMoveShouldSetPanResponderCapture(event(x,y,n))||claimed;const end=points.at(-1);pan.onPanResponderRelease(event(end[0],end[1],0));return claimed;}
function draw(account='owner'){currentAccount=account;root.render(h(Account.Provider,{value:account},h(HomeRegionProvider,{key:account??'guest'},h('div',{hidden:route!=='home'},h(Home)),route==='city'?h('div',{'data-route':'city'},h(SelectCity)):null)));}
function queryCity(value){const input=document.querySelector('input[aria-label="查找城市"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}));}
function expect(ok,label){if(!ok)throw Error(label);const li=document.createElement('li');li.textContent='通过：'+label;document.getElementById('results').append(li);}
document.getElementById('run').onclick=async()=>{
 document.getElementById('run').disabled=true;
 try{
 await act(()=>draw());expect(selected()==='推荐','初始推荐与顶部顺序一致');const initialScroll=document.querySelector('[data-scroll]').getAttribute('data-scroll');
 await act(()=>gesture([[200,200],[170,202],[90,203]]));expect(selected()==='关注'&&queries.at(-1).view==='following','左滑切换关注并切换实际 Home 查询参数');
 expect(document.querySelector('[data-scroll]').getAttribute('data-scroll')!==initialScroll,'切换信息流重新建立滚动容器，不沿用另一页的位置');
 await act(()=>gesture([[200,200],[170,202],[90,203]]));expect(selected()==='同城'&&button('选择洛杉矶')&&route==='city','再次左滑进入同城并打开独立选城页');
 expect(document.querySelectorAll('[data-route="city"] header').length===1&&!button('关闭城市选择'),'独立选城页只有一个返回标题栏，不重复紧凑面板标题');
 await act(()=>button('返回').click());expect(route==='home'&&queries.at(-1).region===''&&button('选择地区'),'取消选城不产生地区，首页保留明确重新选择入口');
 await act(()=>button('选择地区').click());await act(()=>queryCity('nyc'));expect(button('选择纽约')&&!button('选择洛杉矶'),'独立页面复用规范城市的中英文别名搜索');
 await act(()=>queryCity('unknown-city'));expect(!button('选择纽约')&&document.querySelector('[data-route="city"]').textContent.includes('暂无匹配城市')&&queries.at(-1).region==='','未知输入显示空状态，不提交任意地区');
 await act(()=>queryCity(''));await act(()=>button('选择洛杉矶').click());expect(queries.at(-1).region==='Los Angeles, CA'&&route==='home'&&button('切换地区'),'城市点选直接返回，信息栏和规范地区查询一致');
 await act(()=>button('切换地区').click());await act(()=>queryCity('nyc'));await act(()=>button('返回').click());expect(queries.at(-1).region==='Los Angeles, CA'&&route==='home','搜索后返回保留原城市');
 const localScroll=document.querySelector('[data-scroll]').getAttribute('data-scroll');await act(()=>button('切换地区').click());await act(()=>queryCity('纽约'));await act(()=>button('选择纽约').click());expect(queries.at(-1).region==='New York, NY'&&document.querySelector('[data-scroll]').getAttribute('data-scroll')!==localScroll,'换城市刷新规范查询并重建对应滚动容器');
 await act(()=>button('切换地区').click());await act(()=>button('选择洛杉矶').click());
 await act(()=>gesture([[150,200],[180,201],[270,201]]));expect(selected()==='关注'&&!button('切换地区'),'右滑回关注并隐藏同城信息栏');
 const beforeNavigate=navigations;await act(()=>button('同城').click());expect(selected()==='同城'&&queries.at(-1).region==='Los Angeles, CA'&&route==='home'&&navigations===beforeNavigate,'点击仍可切换，已选城市不会丢失或反复打开选择页');
 await act(()=>gesture([[200,200],[170,201],[90,201]]));expect(selected()==='同城'&&opens===0,'最后一页向外滑不循环、不打开帖子');
 await act(()=>button('推荐').click());let claimed;await act(()=>{claimed=gesture([[200,200],[202,240],[80,240]]);});expect(!claimed&&selected()==='推荐'&&refreshes===0,'先上下拖动后偏移不夺取纵向滚动/刷新');
 await act(()=>{claimed=gesture([[200,200],[202,201]]);});expect(!claimed&&selected()==='推荐','普通点击/轻微抖动不切换');
 await act(()=>gesture([[10,200],[100,200]]));expect(selected()==='推荐','屏幕系统边缘不接管导航');
 await act(()=>button('打开合成帖子').click());await act(()=>button('点赞合成帖子').click());expect(opens===1&&likes===1,'普通帖子与点赞点击入口仍可用（本机模拟）');
 const before=document.querySelector('[data-scroll]').getAttribute('data-scroll');await act(()=>button('刷新首页').click());expect(refreshes===1&&document.querySelector('[data-scroll]').getAttribute('data-scroll')===before,'同页刷新不重置当前滚动容器');
 await act(()=>draw(null));await act(()=>gesture([[200,200],[170,201],[90,201]]));expect(selected()==='关注'&&button('登录后关注同行'),'访客滑到关注仍是登录提示，不绕过权限');
 await act(()=>draw('second'));expect(selected()==='推荐'&&queries.at(-1).accountId==='second'&&queries.at(-1).region==='','换账户重置首页和地区，不保留上个账户状态');
 route='city';backable=false;await act(()=>draw('second'));await act(()=>button('选择上海').click());expect(route==='home'&&queries.at(-1).region==='上海','直接进入选城地址无返回历史时安全回首页');
 document.getElementById('status').textContent='全部 '+document.getElementById('results').children.length+' 项通过：实际 React Home/手势 hook，本机原生/仓库边界模拟。';
 }catch(error){document.getElementById('status').textContent='失败：'+error.message;throw error;}
};
`;
// Resolve the same code-native palette as the actual app components.
modules['@/constants/brand'] = ts.transpileModule(readFileSync(resolve(root, 'src/constants/brand.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const bootstrap=`const process={env:{NODE_ENV:'development'}},mocks={},sources=${JSON.stringify(modules)},loaded={};function require(id){if(mocks[id])return mocks[id];if(loaded[id])return loaded[id].exports;if(!sources[id])throw Error('Missing '+id);const module={exports:{}};loaded[id]=module;new Function('module','exports','require','process',sources[id])(module,module.exports,require,process);return module.exports;}`;
const html='<html lang="zh-CN"><meta charset="utf-8"><title>Home swipe local QA</title><style>body{font:15px system-ui;max-width:850px;margin:24px auto}button{padding:12px;margin:4px}li{margin:8px}#screen{border:1px solid #ddd;padding:16px}</style><h1>首页左右切换回归</h1><p>本机合成数据，无云端连接；原生手势与滚动边界模拟，不是真机验收。</p><button id="run">运行首页检查</button><p id="status">等待检查</p><ol id="results"></ol><div id="screen"></div><script src="/fixture.js"></script></html>';
createServer((req,res)=>{res.setHeader('Cache-Control','no-store');if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);}else if(req.url==='/fixture.js'){res.setHeader('Content-Type','application/javascript');res.end(bootstrap+harness);}else{res.statusCode=404;res.end();}}).listen(0,'127.0.0.1',function(){console.log('Home swipe QA: http://127.0.0.1:'+this.address().port);});
