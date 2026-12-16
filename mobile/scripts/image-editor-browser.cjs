// Local synthetic images, actual React/editor/adapter and installed Expo Web pixel
// transforms. Native view/lifecycle shims only; no Auth, upload or Supabase.
const { createServer } = require('node:http');
const { readFileSync, readdirSync } = require('node:fs');
const { resolve, posix } = require('node:path');
const ts = require('typescript');
const root = resolve(__dirname, '..'), modules = {};
function add(id, file, typed = false) {
  const source = readFileSync(resolve(root, file), 'utf8');
  modules[id] = typed ? ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText : source;
}
add('react', 'node_modules/react/cjs/react.development.js');
add('react/jsx-runtime', 'node_modules/react/cjs/react-jsx-runtime.development.js');
add('react-dom', 'node_modules/react-dom/cjs/react-dom.development.js');
add('react-dom/client', 'node_modules/react-dom/cjs/react-dom-client.development.js');
add('scheduler', 'node_modules/scheduler/cjs/scheduler.development.js');
for (const file of ['image-edit', 'post-image']) add('@/utils/' + file, 'src/utils/' + file + '.ts', true);
add('@/data/image-edit', 'src/data/image-edit.ts', true);
add('@/data/image-edit-capability', 'src/data/image-edit-capability.ts', true);
add('editor', 'src/components/post-image-editor.tsx', true);
function sdk(directory = '') {
  for (const entry of readdirSync(resolve(root, 'node_modules/expo-image-manipulator/src', directory), { withFileTypes: true })) {
    const name = posix.join(directory, entry.name);
    if (entry.isDirectory()) sdk(name);
    else if (name.endsWith('.ts')) add('sdk/' + name.slice(0, -3), 'node_modules/expo-image-manipulator/src/' + name, true);
  }
}
sdk();
const harness = `
const React=require('react'), h=React.createElement, {createRoot}=require('react-dom/client');
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
function css(value){const flat=Array.isArray(value)?Object.assign({},...value.filter(Boolean).map(css)):{...value};if(Array.isArray(flat.transform))flat.transform=flat.transform.map(item=>Object.entries(item).map(([key,val])=>key+'('+val+')').join(' ')).join(' ');return flat;}
function View({children,style,onLayout,pointerEvents,accessibilityLabel,...props}){
 const ref=React.useRef(null);React.useLayoutEffect(()=>{if(!onLayout)return;const update=()=>{const rect=ref.current.getBoundingClientRect();onLayout({nativeEvent:{layout:{width:rect.width,height:rect.height}}});};update();const observer=new ResizeObserver(update);observer.observe(ref.current);return()=>observer.disconnect();},[]);
 return h('div',{ref,'aria-label':accessibilityLabel,...props,style:{display:'flex',flexDirection:'column',boxSizing:'border-box',position:'relative',pointerEvents,...css(style)}},children);
}
function NativeImage({source,style,onLoad,onError}){return h('img',{src:source.uri,draggable:false,onLoad:event=>onLoad?.({nativeEvent:{source:{width:event.target.naturalWidth,height:event.target.naturalHeight}}}),onError,style:{objectFit:'contain',...css(style)}});}
function PanResponder(config){let start=null;const touches=new Map();const native=()=>({nativeEvent:{touches:[...touches.values()]}});return {panHandlers:{onPointerDown:event=>{event.stopPropagation();if(!config.onStartShouldSetPanResponder())return;start??={x:event.clientX,y:event.clientY};touches.set(event.pointerId,{pageX:event.clientX,pageY:event.clientY});config.onPanResponderGrant(native());},onPointerMove:event=>{event.stopPropagation();if(!start)return;touches.set(event.pointerId,{pageX:event.clientX,pageY:event.clientY});config.onPanResponderMove(native(),{dx:event.clientX-start.x,dy:event.clientY-start.y});},onPointerUp:event=>{event.stopPropagation();touches.delete(event.pointerId);if(!touches.size){start=null;config.onPanResponderRelease?.();}}}};}
mocks['react-native']={useColorScheme:()=> 'light',View,ScrollView:({horizontal,contentContainerStyle,style,children})=>h('div',{style:{display:'flex',flexDirection:horizontal?'row':'column',...css(style),...css(contentContainerStyle)}},children),
 Image:NativeImage,Modal:({children,onRequestClose})=>h('div',{'data-editor':'true',onKeyDown:event=>event.key==='Escape'&&onRequestClose(),style:{height:700,display:'flex',flexDirection:'column'}},children),
 Pressable:({children,onPress,disabled,style,accessibilityLabel,accessibilityState})=>h('button',{'aria-label':accessibilityLabel,'aria-pressed':accessibilityState?.selected,disabled,onClick:onPress,style:{border:0,background:'transparent',...css(style)}},children),
 Text:({children,style,accessibilityRole})=>h('span',{role:accessibilityRole,style:css(style)},children),ActivityIndicator:()=>h('span',null,'加载中'),
 PanResponder:{create:PanResponder},StyleSheet:{create:value=>value,absoluteFill:{position:'absolute',top:0,left:0,right:0,bottom:0}},};
mocks['react-native-safe-area-context']={SafeAreaProvider:View,SafeAreaView:props=>h(View,{...props,style:[props.style,{paddingTop:59,paddingBottom:34}],'data-modal-safe-area':'true'})};
class SharedObject{release(){}}
mocks['expo']={NativeModule:class{},SharedObject,SharedRef:SharedObject,requireOptionalNativeModule:()=>null};
mocks['react-native'].Platform={OS:'web'};
mocks['expo-modules-core']={registerWebModule:Class=>new Class(),CodedError:class extends Error{}};
const sdkModule=require('sdk/NativeImageManipulatorModule.web').default;
let fail=false, loads=0;
mocks['expo-image-manipulator']={SaveFormat:require('sdk/ImageManipulator.types').SaveFormat,ImageManipulator:{manipulate:uri=>{loads++;if(fail)return {rotate(){},crop(){},renderAsync:async()=>{throw Error('本机模拟处理失败');},release(){}};return sdkModule.manipulate(uri);}}};
const {applyPostImageEdit}=require('@/data/image-edit'),{originalImageEdit}=require('@/utils/image-edit'),Editor=require('editor').PostImageEditor;
const canvas=document.createElement('canvas');canvas.width=800;canvas.height=600;const ctx=canvas.getContext('2d');
for(const [color,x,y] of [['#ff0000',0,0],['#00ff00',400,0],['#0000ff',0,300],['#ffff00',400,300]]){ctx.fillStyle=color;ctx.fillRect(x,y,400,300);}
const original={uri:canvas.toDataURL('image/png'),width:800,height:600,mimeType:'image/png'};
const root=createRoot(document.getElementById('screen'));let result=null,cancels=0,doneCount=0;
function draw(image=original){root.render(h(Editor,{image,onCancel:()=>{cancels++;root.render(null);},onDone:value=>{doneCount++;result=value;root.render(null);}}));}
const settle=()=>new Promise(resolve=>setTimeout(resolve,20));
async function step(action){await React.act(async()=>{action();await settle();});}
async function waitReady(){for(let i=0;i<100;i++){await React.act(async()=>{await settle();});const done=button('完成编辑');if(done&&!done.disabled)return;}throw Error('Editor did not load');}
function button(label){return [...document.querySelectorAll('#screen button')].find(node=>node.getAttribute('aria-label')===label);}
function expect(ok,label){if(!ok)throw Error(label);const row=document.createElement('li');row.textContent='通过：'+label;document.getElementById('results').append(row);}
async function pixels(image){const photo=new Image();photo.src=image.uri;await photo.decode();const c=document.createElement('canvas');c.width=photo.naturalWidth;c.height=photo.naturalHeight;const context=c.getContext('2d');context.drawImage(photo,0,0);return {width:c.width,height:c.height,pixel:(x,y)=>[...context.getImageData(x,y,1,1).data].slice(0,3).join(',')};}
document.getElementById('run').onclick=async()=>{
 document.getElementById('run').disabled=true;
 try{
  const unchanged=await applyPostImageEdit(original,originalImageEdit());expect(unchanged===original&&loads===0,'原图不裁剪、不重新编码');
  const rotated=await applyPostImageEdit(original,{...originalImageEdit(),turns:1});const rotation=await pixels(rotated);
  expect(rotation.width===600&&rotation.height===800&&rotation.pixel(50,50)==='0,0,255'&&rotation.pixel(550,50)==='255,0,0','实际 Expo Web 像素旋转 90 度且尺寸正确');
  const cropped=await applyPostImageEdit(original,{...originalImageEdit(),crop:'square',zoom:2});const crop=await pixels(cropped);
  expect(crop.width===300&&crop.height===300&&crop.pixel(25,25)==='255,0,0'&&crop.pixel(275,275)==='255,255,0','实际裁剪与缩放保存正确区域');
  const moved=await applyPostImageEdit(original,{...originalImageEdit(),crop:'square',zoom:2,x:1,y:0});const move=await pixels(moved);
  expect(move.pixel(25,25)==='0,255,0'&&move.pixel(275,275)==='0,255,0','移动裁剪位置改变实际输出，不只是预览');
  const reset=await applyPostImageEdit(cropped,originalImageEdit());expect(reset===original&&reset.uri===original.uri,'编辑后重置回原始文件，不累积裁剪');
  await step(()=>draw());await waitReady();
  const safe=document.querySelector('[data-modal-safe-area]'),cancelRect=button('取消编辑').getBoundingClientRect(),doneRect=button('完成编辑').getBoundingClientRect();
  expect(cancelRect.top-safe.getBoundingClientRect().top>=59&&doneRect.top-safe.getBoundingClientRect().top>=59&&cancelRect.height>=44&&doneRect.height>=44,'合成 59pt 顶部安全区下操作栏在系统区下方，取消/完成至少 44pt（非真机测量）');
  await step(()=>button('1:1').click());await step(()=>button('旋转').click());await step(()=>button('取消编辑').click());
  expect(cancels===1&&doneCount===0&&!document.querySelector('[data-editor]'),'取消编辑不确认、不替换原图');
  await step(()=>draw());await waitReady();await step(()=>button('1:1').click());await step(()=>button('放大').click());await step(()=>button('旋转').click());await step(()=>button('重置').click());await step(()=>button('完成编辑').click());
  expect(result===original&&doneCount===1,'真实组件裁剪/缩放/旋转后重置，完成返回原图');
  result=null;await step(()=>draw());await waitReady();await step(()=>button('1:1').click());
  await step(()=>{button('完成编辑').click();button('完成编辑')?.click();});
  for(let i=0;i<100&&!result;i++)await React.act(async()=>{await settle();});
  expect(result?.width===600&&result?.height===600&&doneCount===2,'完成实际生成图片，重复点击只确认一次');
  result=null;await step(()=>draw());await waitReady();await step(()=>button('旋转').click());fail=true;await step(()=>button('完成编辑').click());
  expect(document.querySelector('[role="alert"]')?.textContent.includes('模拟处理失败')&&!button('取消编辑').disabled&&doneCount===2,'处理失败保留编辑面板和原图，可取消或重试');
  fail=false;await step(()=>button('取消编辑').click());
  await step(()=>draw(cropped));await waitReady();expect(button('1:1').getAttribute('aria-pressed')==='true','重新编辑保留上次选择，仍以原始文件为来源');
  const dragFrame=()=>document.querySelector('[aria-label="图片裁剪预览，单指移动，双指缩放"]');
  await step(()=>dragFrame().dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:200,clientY:200})));
  await step(()=>dragFrame().dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:-200,clientY:200})));
  await step(()=>dragFrame().dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:-800,clientY:200})));
  await step(()=>dragFrame().dispatchEvent(new PointerEvent('pointerup',{bubbles:true,clientX:-800,clientY:200})));
  result=null;await step(()=>button('完成编辑').click());for(let i=0;i<100&&!result;i++)await React.act(async()=>{await settle();});
  const dragged=await pixels(result);expect(result.imageEdit.x===1&&dragged.pixel(25,25)==='0,255,0','真实组件连续拖动经过重渲染后，确认保存正确的裁剪区域');
  result=null;await step(()=>draw());await waitReady();
  const pointer=(node,type,id,x,y)=>node.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:id,clientX:x,clientY:y}));
  await step(()=>{pointer(dragFrame(),'pointerdown',1,100,100);pointer(dragFrame(),'pointerdown',2,200,100);});
  await step(()=>pointer(dragFrame(),'pointermove',2,300,100));
  await step(()=>{pointer(dragFrame(),'pointerup',1,100,100);pointer(dragFrame(),'pointerup',2,300,100);});
  await step(()=>button('完成编辑').click());for(let i=0;i<100&&!result;i++)await React.act(async()=>{await settle();});
  expect(result.imageEdit.crop==='free'&&result.imageEdit.zoom===2&&result.width===400&&result.height===300,'真实手势回调双指缩放后生成正确尺寸图片');
  result=null;await step(()=>draw());await waitReady();await step(()=>button('自由').click());
  const handle=document.querySelector('[aria-label="拖动右下角调整裁剪比例"]');
  await step(()=>pointer(handle,'pointerdown',1,200,200));await step(()=>pointer(handle,'pointermove',1,300,200));await step(()=>pointer(handle,'pointerup',1,300,200));
  await step(()=>button('完成编辑').click());for(let i=0;i<100&&!result;i++)await React.act(async()=>{await settle();});
  expect(result.imageEdit.crop==='free'&&result.imageEdit.ratio>800/600&&result.width/result.height>800/600,'自由裁剪拖动边角改变比例，实际导出相同区域比例');
  mocks['react-native'].Platform.OS='ios';
  await step(()=>draw());await waitReady();
  expect(button('1:1').disabled&&button('旋转').disabled&&!button('取消编辑').disabled&&[...document.querySelectorAll('[role="alert"]')].some(el=>el.textContent.includes('未包含图片编辑组件')),'模拟缺原生组件：提前说明更新，禁用不可用变换并保留取消');
  await step(()=>button('完成编辑').click());expect(result===original,'模拟旧开发版仍可完成原图，不导入缺失模块');
  mocks['react-native'].Platform.OS='web';await step(()=>draw(result));await waitReady();
  document.getElementById('status').textContent='全部 '+document.getElementById('results').children.length+' 项通过；当前下方是可操作的本机图片编辑预览。';
 }catch(error){document.getElementById('status').textContent='失败：'+error.message;throw error;}
};
`;
// Resolve the same code-native palette as the actual app components.
modules['@/constants/brand'] = ts.transpileModule(readFileSync(resolve(root, 'src/constants/brand.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const bootstrap=`const process={env:{NODE_ENV:'development'}},mocks={},sources=${JSON.stringify(modules)},loaded={};function normalized(id,base){if(!id.startsWith('.'))return id;const parts=(base.slice(0,base.lastIndexOf('/')+1)+id).split('/'),out=[];for(const part of parts){if(part==='..')out.pop();else if(part!=='.')out.push(part);}return out.join('/');}function require(id,base=''){id=normalized(id,base);if(mocks[id])return mocks[id];if(loaded[id])return loaded[id].exports;if(!sources[id])throw Error('Missing fixture module '+id);const module={exports:{}};loaded[id]=module;new Function('module','exports','require','process',sources[id])(module,module.exports,name=>require(name,id),process);return module.exports;}`;
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>本机图片编辑验收</title><style>body{font:14px system-ui;margin:16px;color:#14233b}#screen{max-width:390px;margin:16px auto;border:1px solid #ddd}li{margin:7px}button{cursor:pointer}button:disabled{cursor:default}</style><h1>图片编辑：组件与真实 Web 像素检查</h1><p>仅使用本机生成的四色图片，不连接账户、云端或上传。原生视图边界为模拟。</p><button id="run">运行图片编辑检查</button><p id="status">等待检查</p><ol id="results"></ol><div id="screen"></div><script src="/fixture.js"></script></html>`;
createServer((req,res)=>{res.setHeader('Cache-Control','no-store');if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);}else if(req.url==='/fixture.js'){res.setHeader('Content-Type','application/javascript');res.end(bootstrap+harness);}else{res.statusCode=404;res.end();}}).listen(0,'127.0.0.1',function(){console.log('Image editor QA: http://127.0.0.1:'+this.address().port);});
