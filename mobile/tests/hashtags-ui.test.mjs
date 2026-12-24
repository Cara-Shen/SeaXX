import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { Brand, byScheme } from '../src/constants/brand.ts';
import * as presentation from '../src/utils/post-presentation.ts';
import * as references from '../src/utils/body-references.ts';
const require = createRequire(import.meta.url);
function load(file, os = 'web') {
  const state = []; let cursor = 0;
  const routes = [], offsets = [], module = { exports: {} };
  const compiled = ts.transpileModule(readFileSync(new URL('../src/components/' + file, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  new Function('require', 'module', 'exports', compiled)(name => {
    if (name === '@/constants/brand') return { Brand, byScheme };
    if (name === 'react/jsx-runtime') return require(name);
    if (name === 'react') return { useState(value) { const index = cursor++; return [state[index] ?? value, next => { state[index] = next; offsets.push(next); }]; } };
    if (name === 'react-native') return { Platform: { OS: os }, Text: 'Text', TextInput: 'Input', View: 'View', useColorScheme: () => 'light', StyleSheet: { create: value => value, flatten: value => Object.assign({}, ...[value].flat(Infinity).filter(Boolean)), absoluteFill: { position: 'absolute' } } };
    if (name === 'expo-router') return { router: { push: value => routes.push(value) } };
    if (name === './themed-text') return { ThemedText: 'Text' };
    if (name === '@/utils/post-presentation') return presentation;
    if (name === '@/utils/body-references') return references;
    throw Error('Unexpected module: ' + name);
  }, module, module.exports);
  return { ...module.exports, routes, offsets, render: props => { cursor = 0; return module.exports.HashtagInput(props); } };
}
test('hashtags are painted inline while the real controlled input preserves exact text and accessibility', () => {
  const { HashtagInput, offsets } = load('hashtag-input.tsx');
  const value = '正文\n#出海交流 https://x.test/#anchor';
  const root = HashtagInput({ value, accessibilityLabel: '正文', style: { height: 164, lineHeight: 27, fontSize: 16, color: '#14233B' } });
  const [mirror, input] = root.props.children;
  assert.equal(input.props.value, value); assert.equal(input.props.accessibilityLabel, '正文');
  assert.equal(input.props.style[1].color, 'transparent');
  assert.equal(mirror.props.pointerEvents, 'none'); assert.equal(mirror.props['aria-hidden'], true);
  const parts = mirror.props.children.props.children;
  assert.equal(parts.map(part => part.props.children).join(''), value);
  assert.deepEqual(parts.filter(part => part.props.style?.color === Brand.blueStrong).map(part => part.props.children), ['#出海交流']);
  input.props.onScroll({ nativeEvent: { contentOffset: { y: 27 } } }); assert.deepEqual(offsets, [27]);
});
test('body grows and shrinks between four and eight lines before scrolling', () => {
  const { HashtagInput, offsets } = load('hashtag-input.tsx', 'ios');
  const input = HashtagInput({ value: '长文', style: { lineHeight: 28 } }).props.children[1];
  for (const height of [180, 870, 54]) input.props.onContentSizeChange({ nativeEvent: { contentSize: { height } } });
  assert.deepEqual(offsets, [180, 232, 120]);
});
test('empty Web input keeps its placeholder and starts transparent before the first character', () => {
  const { HashtagInput } = load('hashtag-input.tsx');
  const root = HashtagInput({ value: '', placeholder: '写下内容', style: { height: 164 } });
  assert.equal(root.props.children[0], null); assert.equal(root.props.children[1].props.style[1].color, 'transparent');
  assert.equal(root.props.children[1].props.placeholder, '写下内容');
});
test('reading inline hashtags and appended saved labels open the same topic collection', () => {
  const { PostText, PostHashtags, routes } = load('post-text.tsx');
  let stopped = 0;
  const root = PostText({ text: '正文 #出海交流' });
  root.props.children.find(child => typeof child !== 'string').props.onPress({ stopPropagation() { stopped++; } });
  PostHashtags({ labels: ['出海交流'] }).props.children[0].props.onPress({ stopPropagation() { stopped++; } });
  assert.equal(stopped, 2);
  assert.deepEqual(routes, [{ pathname: '/topic/[label]', params: { label: '出海交流' } }, { pathname: '/topic/[label]', params: { label: '出海交流' } }]);
});
test('selected user references paint blue and reading taps use the exact person, not name search', () => {
  const id = '12345678-1234-4123-8123-123456789012';
  const input = references.insertBodyTool('正文 ', [], '', { start: 3, end: 3 }, { kind: 'person', id, name: '同行' });
  const { HashtagInput } = load('hashtag-input.tsx');
  const root = HashtagInput({ value: input.text, references: input.references });
  const painted = root.props.children[0].props.children.props.children;
  assert.equal(painted.find(part => part.props.children === '@同行').props.style.color, Brand.blueStrong);
  const { PostText, routes } = load('post-text.tsx');
  const text = PostText({ text: references.serializeBodyReferences(input.text, input.references) });
  text.props.children.find(child => typeof child !== 'string').props.onPress({ stopPropagation() {} });
  assert.deepEqual(routes, [{ pathname: '/person/[id]', params: { id } }]);
});

test('native highlights measure the full text and cannot scroll past the last visible line', () => {
  const f = load('hashtag-input.tsx', 'ios');
  const render = () => f.render({ value: '正文\n'.repeat(15) + '#测试', style: { lineHeight: 26 } });
  const [mirror, input] = render().props.children;
  assert.equal(mirror.props.children.props.style.position, 'absolute');
  input.props.onScroll({ nativeEvent: { contentOffset: { y: 510 } } });
  mirror.props.children.props.onLayout({ nativeEvent: { layout: { height: 416 } } });
  const text = render().props.children[0].props.children;
  assert.equal(text.props.style.transform[0].translateY, -(416 - 120));
  assert.equal(text.props.children.at(-1).props.children, '#测试');
});
