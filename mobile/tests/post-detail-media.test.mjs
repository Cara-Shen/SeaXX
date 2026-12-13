import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
function component(file, mocks = {}) {
  const compiled = ts.transpileModule(readFileSync(new URL('../src/' + file, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(name => {
    if (name === '@/data/post-media-repository') return { postMediaRepository: { path: () => null, renew: async uri => uri } };
    if (name === '@/constants/brand') return require('../src/constants/brand.ts');
    if (name in mocks) return mocks[name];
    if (name === 'react/jsx-runtime') return require(name);
    if (name === 'react') return { useState: value => [typeof value === 'function' ? value() : value, () => {}], useEffect: () => {}, useCallback: fn => fn, useMemo: fn => fn(), useRef: value => ({ current: value }) };
    if (name === 'react-native') return { Modal: 'Modal', View: 'View', Text: 'Text', ScrollView: 'ScrollView', Pressable: 'Pressable', Image: 'Image', ActivityIndicator: 'ActivityIndicator', PanResponder: { create: () => ({ panHandlers: {} }) }, StyleSheet: { create: value => value, absoluteFill: {} } };
    if (name === 'react-native-safe-area-context') return { SafeAreaProvider: 'ModalSafeAreaProvider', SafeAreaView: 'SafeAreaView' };
    if (name === '@/components/product-ui') return { PostCover: 'PostCover' };
    if (name === '@/components/post-image-preview') return { PostImagePreview: 'PostImagePreview' };
    if (name === '@/data/image-edit') return { applyPostImageEdit: () => { throw Error('Unexpected image processing'); } };
    if (name === '@/data/image-edit-capability') return { canProcessPostImage: () => true };
    if (name === '@/utils/image-edit') return { originalImageEdit: () => ({ crop: 'original', zoom: 1, turns: 0 }), imageEditPreview: () => ({ scale: 0 }) };
    if (name === '@/utils/image-viewer') return { imageCanvas: () => ({ width: 0, height: 0 }) };
    if (name === 'expo-image') return { Image: 'Image' };
    if (name === './product-ui') return { ContentImage: 'ContentImage' };
    throw Error('Unexpected module: ' + name);
  }, module, module.exports);
  return module.exports;
}
const { PostDetailMedia, hasGeneratedPostCover } = component('components/post-detail-media.tsx');
const post = { id: 'one', title: '关键标题', coverKind: 'generated' };

test('Detail renders stored generated styles without requiring an uploaded URL', () => {
  for (const coverStyle of ['paper', 'note', 'collage', 'pool']) {
    const node = PostDetailMedia({ post: { ...post, coverStyle } });
    assert.equal(node.type, 'PostCover');
    assert.equal(node.props.kind, 'generated');
    assert.equal(node.props.title, post.title);
    assert.equal(node.props.coverStyle, coverStyle);
    assert.equal(node.props.seed, 'one');
    assert.equal(node.props.style.aspectRatio, 1);
  }
});
test('legacy text posts retain deterministic automatic covers', () => {
  assert.equal(hasGeneratedPostCover({}), true);
  assert.equal(PostDetailMedia({ post: { ...post, coverKind: undefined } }).props.coverStyle, undefined);
});
test('uploaded photos retain actual image viewing instead of a generated replacement', () => {
  const onOpen = () => {};
  const photo = { ...post, coverKind: 'image', coverUrl: 'local-photo' };
  assert.equal(hasGeneratedPostCover(photo), false);
  const node = PostDetailMedia({ post: photo, onOpen });
  assert.equal(node.type, 'PostImagePreview');
  assert.equal(node.props.uri, 'local-photo');
  assert.equal(node.props.onOpen, onOpen);
});
test('video posters remain distinct from generated images', () => {
  const node = PostDetailMedia({ post: { ...post, coverKind: 'video', coverUrl: 'local-poster' } });
  assert.equal(node.type, 'PostCover');
  assert.equal(node.props.kind, 'video');
  assert.equal(node.props.imageUrl, 'local-poster');
});
test('known missing uploaded media is not silently replaced by a title image', () => {
  for (const coverKind of ['image', 'video']) {
    assert.equal(hasGeneratedPostCover({ coverKind }), false);
    const retry = () => {};
    const missing = PostDetailMedia({ post: { ...post, coverKind }, onRetry: retry });
    assert.equal(missing.props.kind, coverKind); assert.equal(missing.props.onRetry, retry); assert.equal(missing.props.imageUrl, undefined);
  }
});
test('native image editor measures its own full-screen modal safe area', () => {
  const { PostImageEditor } = component('components/post-image-editor.tsx');
  const modal = PostImageEditor({ image: { uri: 'local', width: 600, height: 800 }, onCancel() {}, onDone() {} });
  assert.equal(modal.type, 'Modal');
  assert.equal(modal.props.presentationStyle, 'fullScreen');
  assert.equal(modal.props.children.type, 'ModalSafeAreaProvider');
  assert.equal(modal.props.children.props.initialMetrics, undefined);
  assert.equal(modal.props.children.props.children.type, 'SafeAreaView');
});
test('photo-first editor labels confirmation as Next without changing completion behavior', () => {
  const { PostImageEditor } = component('components/post-image-editor.tsx');
  const modal = PostImageEditor({ image: { uri: 'local', width: 600, height: 800 }, doneLabel: '下一步', onCancel() {}, onDone() {} });
  const bar = modal.props.children.props.children.props.children[0];
  assert.equal(bar.props.children[2].props.label, '下一步');
});
test('old development binary shows an actionable warning before editing and keeps cancel/original available', () => {
  const { PostImageEditor } = component('components/post-image-editor.tsx', { '@/data/image-edit-capability': { canProcessPostImage: () => false, imageEditUpdateMessage: '更新开发版，原图仍保留' } });
  const modal = PostImageEditor({ image: { uri: 'local', width: 600, height: 800 }, onCancel() {}, onDone() {} });
  const nodes = [];
  const walk = node => { if (Array.isArray(node)) return node.forEach(walk); if (!node?.props) return; nodes.push(node); walk(node.props.children); };
  walk(modal);
  assert.equal(nodes.find(node => node.props.label === '取消编辑').props.disabled, false);
  assert.equal(nodes.find(node => node.props.label === '原图').props.disabled, false);
  assert.equal(nodes.find(node => node.props.label === '1:1').props.disabled, true);
  assert.equal(nodes.find(node => node.props.label === '旋转').props.disabled, true);
  assert.ok(nodes.some(node => node.props.children === '更新开发版，原图仍保留'));
});
test('large-photo viewer also measures its own full-screen modal safe area', () => {
  const state = value => [typeof value === 'boolean' ? true : value, () => {}];
  const { PostImagePreview } = component('components/post-image-preview.tsx', { react: { useState: state, useEffect: () => {}, useRef: value => ({ current: value }) } });
  const preview = PostImagePreview({ uri: 'local', title: '图片' });
  const viewerElement = preview.props.children[1];
  const modal = viewerElement.type(viewerElement.props);
  assert.equal(modal.type, 'Modal');
  assert.equal(modal.props.children.type, 'ModalSafeAreaProvider');
  assert.equal(modal.props.children.props.children.type, 'SafeAreaView');
});
