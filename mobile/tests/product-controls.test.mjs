import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';

// Exercise the actual exported components/React elements, not source regexes.
// Native/theme/navigation boundaries are mocks; no account or app is loaded.
const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../src/components/product-ui.tsx', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: {
  module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
} }).outputText;
const module = { exports: {} };
const theme = { primary: '#126BFF' };
const dependency = name => {
  if (name === '@/data/post-media-repository') return { postMediaRepository: { source: uri => uri, path: () => null, renew: async uri => uri } };
  if (name === '@/constants/brand') return require('../src/constants/brand.ts');
  if (name === 'react/jsx-runtime') return require(name);
  if (name === 'react') return require(name);
  if (name === 'react-native') return {
    Pressable: 'Pressable', View: 'View', ScrollView: 'ScrollView', TextInput: 'TextInput',
    ActivityIndicator: 'ActivityIndicator', useWindowDimensions: () => ({ width: 390 }),
    useColorScheme: () => 'light', StyleSheet: { create: value => value, flatten: value => value, hairlineWidth: 1 },
  };
  if (name === 'expo-router') return { Link: 'Link' };
  if (name === 'expo-image') return { Image: 'Image' };
  if (name === 'react-native-safe-area-context') return { SafeAreaView: 'SafeAreaView' };
  if (name === '@/hooks/use-theme') return { useTheme: () => theme };
  if (name === '@/constants/theme') return { Fonts: {}, Radius: {}, Spacing: {}, MaxContentWidth: 720, BottomTabInset: 0 };
  if (name === './themed-text') return { ThemedText: 'ThemedText' };
  if (name === './fish-avatar') return { FishAvatar: 'FishAvatar' };
  if (name === './user-avatar') return { UserAvatar: 'UserAvatar' };
  if (name === './generated-post-cover') return { GeneratedPostCover: 'GeneratedPostCover' };
  throw Error('Unexpected component dependency: ' + name);
};
new Function('require', 'module', 'exports', compiled)(dependency, module, module.exports);
const { PrimaryButton, MobileTopBar, PageHeader, ErrorState, LoadingState, ActionNotice, ContentImage, PostCover } = module.exports;
function descendants(element) {
  if (!element || typeof element !== 'object') return [];
  return [element, ...[element.props?.children].flat(Infinity).flatMap(descendants)];
}
function control(element, label) {
  return descendants(element).find(node => node.type === 'Pressable' && node.props.accessibilityLabel === label);
}

test('primary action exposes its current label and button role without replacing the handler', () => {
  const action = () => {};
  const element = PrimaryButton({ label: '保存个人资料', onPress: action });
  assert.equal(element.props.accessibilityRole, 'button');
  assert.equal(element.props.accessibilityLabel, '保存个人资料');
  assert.equal(element.props.accessibilityState.disabled, false);
  assert.equal(element.props.onPress, action);
});
test('disabled primary action reports the real disabled state and dynamic label', () => {
  const element = PrimaryButton({ label: '正在保存…', disabled: true });
  assert.equal(element.props.accessibilityRole, 'button');
  assert.equal(element.props.accessibilityLabel, '正在保存…');
  assert.equal(element.props.disabled, true);
  assert.equal(element.props.accessibilityState.disabled, true);
  assert.equal(element.props.style({ pressed: false })[1].opacity, 0.45);
});
test('secondary-screen back control has a named button role and the original return handler', () => {
  const action = () => {};
  const element = control(MobileTopBar({ title: '聊天', onBack: action }), '返回');
  assert.equal(element?.props.accessibilityRole, 'button');
  assert.equal(element.props.onPress, action);
});
test('page close is a button while pages without close do not invent an action', () => {
  const action = () => {};
  const element = control(PageHeader({ title: '登录', onClose: action }), '关闭');
  assert.equal(element?.props.accessibilityRole, 'button');
  assert.equal(element.props.onPress, action);
  assert.equal(control(PageHeader({ title: '我的' }), '关闭'), undefined);
});
test('shared retry control is explicitly named and preserves deliberate retry behavior', () => {
  const action = () => {};
  const element = control(ErrorState({ message: '读取失败', onRetry: action }), '重试');
  assert.equal(element?.props.accessibilityRole, 'button');
  assert.equal(element.props.onPress, action);
});
test('PostCover forwards selected text styles but never substitutes them for uploaded media', () => {
  const text = descendants(PostCover({ title: '我的工作记录', coverStyle: 'note' }));
  const generated = text.find(node => node.type === 'GeneratedPostCover');
  assert.equal(generated.props.coverStyle, 'note');
  const photo = descendants(PostCover({ title: '照片标题', coverStyle: 'pool', imageUrl: 'local-only-photo', kind: 'image' }));
  assert.equal(photo.some(node => node.type === 'GeneratedPostCover'), false);
  assert.equal(photo.find(node => node.type === ContentImage).props.uri, 'local-only-photo');
});

test('known image/video previews without a URL never fabricate generated artwork or an image request', () => {
  for (const kind of ['image', 'video']) {
    const nodes = descendants(PostCover({ title: '未能读取媒体', kind, coverStyle: 'note' }));
    assert.equal(nodes.some(node => node.type === 'GeneratedPostCover' || node.type === ContentImage), false);
    assert.ok(nodes.some(node => node.props.accessibilityLabel === '媒体预览暂不可用'));
  }
});

test('busy primary action prevents another press and announces busy without an extra content marker', () => {
  const item = PrimaryButton({ label: '正在发送…', busy: true, onPress: assert.fail });
  assert.equal(item.props.disabled, true); assert.equal(item.props.onPress, undefined);
  assert.equal(item.props.accessibilityState.busy, true);
  assert.equal(item.props.children.props.children, '正在发送…');
});
test('shared read retry has a44pt target; compact errors do not invent a send retry', () => {
  let calls = 0;
  const item = ErrorState({ message: '仍保留上次内容', compact: true, onRetry: () => calls++ });
  const button = control(item, '重试'); button.props.onPress();
  assert.equal(calls, 1); assert.ok(button.props.style({ pressed: false })[0].minHeight >= 44);
});
test('skeleton variants are busy and their placeholder shapes are hidden from accessibility', () => {
  for (const variant of ['feed', 'list', 'detail']) {
    const item = LoadingState({ variant });
    assert.equal(item.props.accessibilityState.busy, true);
    assert.ok(descendants(item).some(node => node.props.accessibilityElementsHidden === true));
  }
});
test('uncertain writes use a different notice surface from definite input errors', () => {
  assert.notDeepEqual(ActionNotice({ message: '待核对', tone: 'uncertain' }).props.style, ActionNotice({ message: '请检查输入', tone: 'error' }).props.style);
});
