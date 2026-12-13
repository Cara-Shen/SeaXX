// Local-only component harness: real React/React DOM, mocked native image,
// focus/auth and avatar reads. No app session, Supabase, upload or cloud write.
// Run with Node 24 from mobile/. Open the printed loopback URL and Run checks.
const { createServer } = require('node:http');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ts = require('typescript');
const root = resolve(__dirname, '..');
const modules = {};
const add = (id, path, typescript = false) => {
  const source = readFileSync(resolve(root, path), 'utf8');
  modules[id] = typescript ? ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  } }).outputText : source;
};
add('react', 'node_modules/react/cjs/react.development.js');
add('react/jsx-runtime', 'node_modules/react/cjs/react-jsx-runtime.development.js');
add('react-dom', 'node_modules/react-dom/cjs/react-dom.development.js');
add('react-dom/client', 'node_modules/react-dom/cjs/react-dom-client.development.js');
add('scheduler', 'node_modules/scheduler/cjs/scheduler.development.js');
add('@/utils/profile-avatar', 'src/utils/profile-avatar.ts', true);
add('@/utils/avatar-presets', 'src/utils/avatar-presets.ts', true);
modules['./avatar-presets.ts']=modules['@/utils/avatar-presets'];
add('@/utils/focused-request', 'src/utils/focused-request.ts', true);
add('user-avatar', 'src/components/user-avatar.tsx', true);

const harness = `
const React = require('react');
const {createRoot} = require('react-dom/client');
const {profileAvatarCache: cache} = require('@/utils/profile-avatar');
const h = React.createElement;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const root = createRoot(document.getElementById('avatars'));
const photoA = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56"><rect width="56" height="56" fill="#126bff"/><text x="18" y="38" fill="white" font-size="32">A</text></svg>');
const photoB = photoA.replace('%3EA%3C', '%3EB%3C');
let model = {viewer: 'owner', focused: true, loading: false, path: 'photo-a'};
let remote = photoA;
let loader = async () => remote;
let reads = 0;
const Context = React.createContext(model);
mocks['@/auth/auth-context'] = {useAuth: () => {const m = React.useContext(Context); return {session: m.viewer ? {user:{id:m.viewer}} : null, isLoading:m.loading};}};
mocks['expo-router'] = {useIsFocused: () => React.useContext(Context).focused};
mocks['expo-image'] = {Image: ({source, accessibilityLabel, onError, style}) => h('img', {src:source.uri, 'aria-label':accessibilityLabel, onError, style})};
mocks['./fish-avatar'] = {FishAvatar: () => h('span', {'aria-label':'蓝色小鱼头像'}, '默认小鱼')};
mocks['./default-avatar'] = {DefaultAvatar: ({preset}) => h('span', {'aria-label':'默认头像：'+preset}, '默认海洋头像')};
mocks['@/data/avatar-repository'] = {avatarRepository:{url: () => {reads++; return loader();}}};
// Resolve the component only after its boundary mocks are ready.
function draw() {
  root.render(h(Context.Provider, {value:{...model}},
    h('section', null, h('p', null, '个人页（使用已确认路径）'), h('div', {id:'saved'}, h(require('user-avatar').UserAvatar, {profileId:'person', avatarPath:model.path, size:56})),
    h('p', null, '共享头像（仅使用公开资料 ID）'), h('div', {id:'shared'}, h(require('user-avatar').UserAvatar, {profileId:'person', size:56})))));
}
const settle = () => new Promise(resolve => setTimeout(resolve, 0));
async function step(action) {await React.act(async () => {action(); await settle();});}
function image(id) {return document.querySelector('#'+id+' img')?.getAttribute('src') ?? null;}
function expect(condition, label) {
  if (!condition) throw new Error(label);
  const row = document.createElement('li'); row.textContent = '通过：'+label;
  document.getElementById('results').append(row);
}
document.getElementById('run').onclick = async () => {
  const run = document.getElementById('run'); run.disabled = true;
  try {
    if (photoA === photoB) throw new Error('Fixture images must differ');
    await step(draw);
    expect(image('saved')===photoA && image('shared')===photoA, '首次加载两个头像一致，读取合并');
    expect(reads===1, '同一账户/用户只请求一次');
    remote = null;
    await step(() => {model.path=''; cache.invalidate('person'); draw();});
    expect(!image('saved') && !image('shared'), '恢复默认，无需刷新或离开页面');
    remote = photoB;
    await step(() => {model.path='photo-b'; cache.invalidate('person'); draw();});
    expect(image('saved')===photoB && image('shared')===photoB, '更换图片，无需导航或刷新');
    let finish;
    loader = () => new Promise(resolve => {finish=resolve;});
    await step(() => {cache.invalidate('person');});
    expect(!image('saved') && !image('shared'), '等待新读取时不展示旧版本');
    const old = finish;
    loader = async () => null;
    await step(() => {remote=null; model.path=''; cache.invalidate('person'); draw();});
    await step(() => old(photoA));
    expect(!image('saved') && !image('shared'), '旧请求晚到不会覆盖已恢复的小鱼');
    await step(() => {remote=photoB; loader=async()=>remote; model.path='photo-b'; cache.invalidate('person'); draw();});
    await step(() => {remote=null; model.viewer=null; model.path=undefined; cache.invalidate(); draw();});
    expect(!image('saved') && !image('shared'), '账户切换不沿用原账户照片');
    const beforeBlur=reads;
    await step(() => {model.focused=false; draw();});
    await step(() => {remote=photoA; cache.invalidate('person');});
    expect(reads===beforeBlur, '离开页面后不发起刷新读取');
    await step(() => {model.focused=true; draw();});
    expect(image('saved')===photoA && image('shared')===photoA, '返回页面读取当前版本');
    loader=async()=>{throw new Error('offline');};
    await step(() => cache.invalidate('person'));
    expect(!image('saved') && !image('shared'), '网络错误安全降级为默认小鱼');
    document.getElementById('status').textContent='全部 10 项组件检查通过（本地模拟，不代表云端或真机验收）';
  } catch(error) {document.getElementById('status').textContent='失败：'+error.message;}
};
`;
// Boundary modules are deliberately absent from the source map and filled by
// the fixture above; no production repository or authentication is bundled.
// Resolve the same code-native palette as the actual app components.
modules['@/constants/brand'] = ts.transpileModule(readFileSync(resolve(root, 'src/constants/brand.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const bootstrap = `const process={env:{NODE_ENV:'development'}};const mocks={};const sources=${JSON.stringify(modules)};const loaded={};function require(id){if(mocks[id])return mocks[id];if(loaded[id])return loaded[id].exports;if(!sources[id])throw Error('Fixture module missing: '+id);const module={exports:{}};loaded[id]=module;new Function('module','exports','require','process',sources[id])(module,module.exports,require,process);return module.exports;}`;
const client = bootstrap + harness;
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Avatar sync — local QA</title><style>body{font:16px system-ui;margin:24px auto;max-width:720px;padding:0 20px;color:#14233b}button{padding:12px 18px;background:#126bff;color:white;border:0;border-radius:10px}section{background:#f7f8fa;padding:16px;border-radius:14px}li{margin:8px 0}img{border-radius:18px}</style><h1>头像同步组件回归</h1><p>仅本地合成数据；不连接 Supabase，不修改账户。</p><button id="run">运行组件检查</button><p id="status">等待检查</p><div id="avatars"></div><ol id="results"></ol><script src="/fixture.js"></script></html>`;
const server = createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.url === '/') {res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(html);}
  else if (req.url === '/fixture.js') {res.setHeader('Content-Type', 'application/javascript; charset=utf-8'); res.end(client);}
  else {res.statusCode=404; res.end();}
});
server.listen(0, '127.0.0.1', () => console.log('Local avatar QA: http://127.0.0.1:'+server.address().port));
