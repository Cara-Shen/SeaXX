import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { AVATAR_PRESETS, avatarPresetFromPath, fallbackAvatarPreset, isAvatarPresetId, presetAvatarPath, randomAvatarPreset } from '../src/utils/avatar-presets.ts';
import { requireOwnedAvatarPath } from '../src/utils/profile-avatar.ts';
import { finishAvatarOnboarding, needsAvatarOnboarding } from '../src/utils/avatar-onboarding.ts';
const require = createRequire(import.meta.url);
const owner = 'd0000000-0000-4000-8000-000000000001';
const read = file => readFileSync(new URL(file, import.meta.url),'utf8');

test('six versioned sea-creature presets are distinct allowlisted paths, not arbitrary URLs',()=>{
 assert.equal(AVATAR_PRESETS.length,6);assert.equal(new Set(AVATAR_PRESETS.map(p=>p.id)).size,6);
 for(const p of AVATAR_PRESETS){assert.ok(isAvatarPresetId(p.id));assert.equal(avatarPresetFromPath(presetAvatarPath(p.id)),p.id);requireOwnedAvatarPath(owner,presetAvatarPath(p.id));}
 for(const value of [null,undefined,'','preset/whale-v2','preset/../whale-v1','preset/whale-v1/extra','preset/whale-v1?x=1','https://evil.invalid/whale-v1','whale-v1'])assert.equal(avatarPresetFromPath(value),null);
 for(const value of ['preset/whale-v2','preset/../whale-v1','https://evil.invalid/x'])assert.throws(()=>requireOwnedAvatarPath(owner,value));
 assert.throws(()=>requireOwnedAvatarPath('invalid-owner','preset/whale-v1'));
 assert.throws(()=>presetAvatarPath('new-unregistered-id'));
});
test('random assignment has six equal buckets; stable fallback never rerolls per render',()=>{
 for(let i=0;i<6;i++)assert.equal(randomAvatarPreset(()=>(i+.5)/6),AVATAR_PRESETS[i].id);
 assert.equal(randomAvatarPreset(()=>0),'whale-v1');assert.equal(randomAvatarPreset(()=>.999999),'nautilus-v1');
 for(const v of [-1,1,Infinity,NaN])assert.throws(()=>randomAvatarPreset(()=>v));
 assert.equal(fallbackAvatarPreset(owner),fallbackAvatarPreset(owner));
 assert.ok(isAvatarPresetId(fallbackAvatarPreset()));
 assert.equal(new Set(Array.from({length:60},(_,i)=>fallbackAvatarPreset(`account-${i}`))).size,6);
});
test('all preset raster assets are bounded, opaque and distinct with independent illustration palettes',()=>{
 const hashes=new Set(),backgrounds=new Set();
 for(const p of AVATAR_PRESETS){
  const bytes=readFileSync(new URL(`../assets/avatars/${p.id}.png`,import.meta.url));
  assert.equal(bytes.readUInt32BE(16),256);assert.equal(bytes.readUInt32BE(20),256);assert.equal(bytes[25],2);assert.ok(bytes.length<100_000);
  hashes.add(createHash('sha256').update(bytes).digest('hex'));
  const svg=read(`../assets/avatars/${p.id}.svg`);backgrounds.add(svg.match(/<path fill="(#[A-Fa-f0-9]+)"/)[1]);assert.ok(!svg.includes('<image'));
 }
 assert.equal(hashes.size,6);assert.ok(backgrounds.size>=5);
});
test('onboarding completion is optional, account-local and never mutates Auth metadata',()=>{
 const entries=new Map(),storage={getItem:k=>entries.get(k)??null,setItem:(k,v)=>entries.set(k,v)};
 const metadata={avatar_setup_requested:true};
 assert.equal(needsAvatarOnboarding({},owner,storage),false);assert.equal(needsAvatarOnboarding(metadata,owner,storage),true);
 assert.ok(finishAvatarOnboarding(owner,storage));assert.equal(needsAvatarOnboarding(metadata,owner,storage),false);
 assert.equal(needsAvatarOnboarding(metadata,'other-user',storage),true);assert.deepEqual(metadata,{avatar_setup_requested:true});
 assert.equal(finishAvatarOnboarding(owner,undefined),false);assert.equal(needsAvatarOnboarding(metadata,owner,undefined),true);
 const broken={getItem(){throw Error('local storage unavailable')},setItem(){throw Error('local storage unavailable')}};
 assert.equal(needsAvatarOnboarding(metadata,owner,broken),true);assert.equal(finishAvatarOnboarding(owner,broken),false);
});
function component(file){
 const module={exports:{}};
 const code=ts.transpileModule(read(`../src/components/${file}.tsx`),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 new Function('require','module','exports',code)(id=>{
  if(id==='react/jsx-runtime')return require(id);
  if(id==='react-native')return{View:'View',Pressable:'Pressable',StyleSheet:{create:x=>x}};
  if(id==='expo-image')return{Image:'Image'};
  if(id==='@/utils/avatar-presets')return{AVATAR_PRESETS};
  if(id==='@/constants/brand')return require('../src/constants/brand.ts');
  if(id==='./default-avatar')return{DefaultAvatar:'DefaultAvatar'};
  if(id==='./themed-text')return{ThemedText:'Text'};
  if(id.endsWith('.png'))return{uri:id};
  throw Error('Unexpected dependency '+id);
 },module,module.exports);return module.exports;
}
test('actual preset controls expose six labeled selected/disabled radio choices without uploads',()=>{
 let selected;
 const picker=component('avatar-preset-picker').AvatarPresetPicker({value:'ray-v1',onChange:id=>selected=id});
 assert.equal(picker.props.accessibilityRole,'radiogroup');assert.equal(picker.props.children.length,6);
 for(const item of picker.props.children){assert.equal(item.props.accessibilityRole,'radio');assert.ok(item.props.accessibilityLabel.endsWith('头像'));}
 assert.equal(picker.props.children[1].props.accessibilityState.selected,true);
 picker.props.children[3].props.onPress();assert.equal(selected,'shell-v1');
 const locked=component('avatar-preset-picker').AvatarPresetPicker({value:'ray-v1',onChange(){throw Error('locked')},disabled:true});
 assert.ok(locked.props.children.every(x=>x.props.disabled&&x.props.accessibilityState.disabled));
});
test('actual default avatar uses each bundled image with a local accessible creature label',()=>{
 for(const p of AVATAR_PRESETS){const item=component('default-avatar').DefaultAvatar({preset:p.id,size:36});assert.ok(item.props.source.uri.endsWith(`${p.id}.png`));assert.equal(item.props.style.width,36);assert.ok(item.props.accessibilityLabel.includes(p.label));}
});
