import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { Brand, Night, byScheme } from '../src/constants/brand.ts';
import ts from 'typescript';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
function component(file) {
 const module={exports:{}};
 const source=ts.transpileModule(read(`../src/components/${file}.tsx`),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const dependency=name=>{
  if(name==='react/jsx-runtime')return require(name);
  if(name==='@/constants/brand')return { Brand, byScheme };
  if(name==='@/constants/theme')return {Fonts:{},Radius:{},Spacing:{},MaxContentWidth:720};
  if(name==='@/hooks/use-theme')return {useTheme:()=>({primary:Brand.blue,primaryStrong:Brand.blueStrong,onPrimary:Brand.onBlue,text:Brand.ink})};
  if(name==='react-native')return {View:'View',Text:'Text',Pressable:'Pressable',useColorScheme: () => 'light', StyleSheet:{create:x=>x,absoluteFill:{}},Platform:{OS:'web',select:x=>x.web??x.default}};
  if(name==='expo-image')return {Image:'Image'};
  if(name.endsWith('seaxx-avatar.png'))return {uri:'local-brand-asset'};
  if(name==='./themed-text')return {ThemedText:'Text'};
  return {};
 };
 new Function('require','module','exports',source)(dependency,module,module.exports);
 return module.exports;
}

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
function luminance(hex) {
 const rgb=hex.slice(1).match(/../g).map(c=>parseInt(c,16)/255).map(c=>c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4);
 return rgb[0]*0.2126+rgb[1]*0.7152+rgb[2]*0.0722;
}
const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+0.05)/(Math.min(luminance(a),luminance(b))+0.05);
test('SeaXX palette matches the color-managed reference screen values',()=>{
 assert.equal(Brand.name,'SeaXX');assert.equal(Brand.blue,'#58C9D5');assert.equal(Brand.yellow,'#FEE813');
 for(const value of Object.values(Brand).filter(v=>v.startsWith('#')))assert.match(value,/^#[0-9A-F]{6}$/);
});
test('brand fill and link text pairs meet normal text contrast without white on pale cyan',()=>{
 for(const [ink,surface]of [[Brand.onBlue,Brand.blue],[Brand.blueStrong,Brand.white],[Brand.blueStrong,Brand.blueSoft],[Brand.onYellow,Brand.yellow],[Brand.onYellow,Brand.yellowSoft]])assert.ok(contrast(ink,surface)>=4.5,`${ink} on ${surface}`);
 assert.ok(contrast(Brand.white,Brand.blue)<3);
 assert.ok(read('../src/components/themed-text.tsx').includes("themeColor === 'primary' ? 'primaryStrong'"));
});
test('install assets use the new opaque square mark without changing distribution identity',()=>{
 const app=JSON.parse(read('../app.json')).expo;
 const [,splash]=app.plugins.find(item=>item[0]==='expo-splash-screen');
 assert.equal(splash.backgroundColor,Brand.white);assert.equal(splash.dark.backgroundColor,Night.surface);assert.equal(splash.dark.image,splash.image);
 assert.equal(app.name,'SeaXX');assert.equal(app.ios.bundleIdentifier,'com.seaxx.app');assert.match(app.ios.buildNumber,/^[1-9]\d*$/);assert.equal(app.scheme,'seaxx');
 assert.equal(app.ios.icon,'./assets/images/icon.png');assert.equal(app.android.adaptiveIcon.backgroundColor,Brand.blue);
 for(const [file,size,opaque]of [['../assets/images/icon.png',1024,true],['../assets/brand/seaxx-avatar.png',256,true],['../assets/images/favicon.png',64,true],['../assets/images/splash-icon.png',512,true],['../assets/images/android-icon-foreground.png',1024,false],['../assets/images/android-icon-monochrome.png',1024,false]]){
  const bytes=readFileSync(new URL(file,import.meta.url));assert.equal(bytes.readUInt32BE(16),size);assert.equal(bytes.readUInt32BE(20),size);assert.equal(bytes[25],opaque?2:6);
 }
 const vector=read('../assets/brand/seaxx-icon.svg');assert.ok(vector.includes(Brand.blue));assert.ok(vector.includes('sea-ribbon-fish'));assert.ok(!vector.includes('<image'));
});
test('brand surfaces use shared tokens and preserve independent functional icon meanings',()=>{
 const avatar=read('../src/components/fish-avatar.tsx');assert.ok(avatar.includes('seaxx-avatar.png'));assert.ok(!avatar.includes('fishStripe'));
 for(const file of ['../src/app/sign-in.tsx','../src/app/settings.tsx','../src/components/profile-account.tsx'])assert.ok(!read(file).includes('by SeaXX'));
 const walk=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(new URL(`${e.name}/`,dir)):e.name.endsWith('.tsx')?[readFileSync(new URL(e.name,dir),'utf8')]:[]);
 for(const source of walk(new URL('../src/',import.meta.url)))assert.ok(!/#126BFF|#0754CC/i.test(source));
 const navigation=read('../src/components/navigation-icon.web.tsx');assert.ok(navigation.includes('home'));assert.ok(navigation.includes('messages'));
});
test('actual primary button renders dark text on the reference fill and keeps its action semantics',()=>{
 let calls=0;
 const button=component('product-ui').PrimaryButton({label:'发布',onPress:()=>calls++});
 const style=Object.assign({},...button.props.style({pressed:false}));
 assert.equal(style.backgroundColor,Brand.blue);assert.equal(button.props.children.props.style.color,Brand.onBlue);
 assert.equal(button.props.accessibilityLabel,'发布');button.props.onPress();assert.equal(calls,1);
});
test('actual themed text renders primary links in the readable same-hue variant',()=>{
 const element=component('themed-text').ThemedText({themeColor:'primary',children:'#同行'});
 assert.equal(element.props.style[0].color,Brand.blueStrong);assert.equal(element.props.children,'#同行');
});
test('brand refresh mark remains independent from selectable user avatars',()=>{
 const avatar=component('fish-avatar').FishAvatar({size:30});
 assert.equal(avatar.props.style[1].width,30);assert.equal(avatar.props.children.props.source.uri,'local-brand-asset');
 assert.ok(read('../src/components/user-avatar.tsx').includes('DefaultAvatar'));
 assert.ok(!read('../src/components/user-avatar.tsx').includes('FishAvatar'));
 assert.ok(read('../scripts/build-brand-assets.cjs').includes('seaxx-icon-reference.png'));
});
