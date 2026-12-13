import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as swipe from '../src/utils/home-swipe.ts';
const { createHomeSwipe, homeFeedTabs } = swipe;
test('swipes follow header order in both directions, one adjacent page only', () => {
  assert.deepEqual(homeFeedTabs.map(tab => tab.value), ['recommended', 'following', 'local']);
  for (const [view, endX, next] of [['recommended', 20, 'following'], ['following', 20, 'local'], ['local', 300, 'following'], ['following', 300, 'recommended']]) {
    const gesture = createHomeSwipe(view, 160, 200, 390);
    assert.equal(gesture.move(endX, 205), true);
    assert.equal(gesture.end(endX, 205), next);
    assert.equal(gesture.end(endX, 205), undefined);
  }
});
test('outer swipes do not wrap or become a child-card tap', () => {
  for (const [view, endX] of [['recommended', 300], ['local', 20]]) {
    const gesture = createHomeSwipe(view, 160, 200, 390);
    assert.equal(gesture.move(endX, 201), true);
    assert.equal(gesture.end(endX, 201), undefined);
  }
});
test('taps, short drags and diagonals do not switch feeds', () => {
  assert.equal(createHomeSwipe('recommended', 160, 200, 390).move(163, 204), false);
  assert.equal(createHomeSwipe('recommended', 160, 200, 390).end(158, 201), undefined);
  assert.equal(createHomeSwipe('recommended', 160, 200, 390).end(120, 203), undefined);
  assert.equal(createHomeSwipe('recommended', 160, 200, 390).end(60, 100), undefined);
});
test('vertical scrolling or pull-to-refresh locks vertical intent before sideways drift', () => {
  for (const dy of [-30, 30]) {
    const gesture = createHomeSwipe('recommended', 160, 200, 390);
    assert.equal(gesture.move(162, 200 + dy), false);
    assert.equal(gesture.move(30, 200 + dy), false);
    assert.equal(gesture.end(30, 200 + dy), undefined);
  }
});
test('system edges, multi-touch, cancellation and invalid geometry never switch', () => {
  for (const x of [0, 23, 368, 390, NaN]) assert.equal(createHomeSwipe('following', x, 200, 390).end(x - 100, 200), undefined);
  const multi = createHomeSwipe('recommended', 160, 200, 390);
  assert.equal(multi.move(140, 201, 2), false);
  assert.equal(multi.end(10, 201), undefined);
  const cancelled = createHomeSwipe('recommended', 160, 200, 390);
  cancelled.move(130, 201); cancelled.cancel();
  assert.equal(cancelled.end(10, 201), undefined);
  assert.equal(createHomeSwipe('recommended', 160, 200, 0).end(10, 201), undefined);
});
test('gesture distances adapt at narrow and wide widths', () => {
  assert.equal(createHomeSwipe('recommended', 160, 200, 320).end(103, 200), 'following');
  assert.equal(createHomeSwipe('recommended', 160, 200, 600).end(103, 200), undefined);
  assert.equal(createHomeSwipe('recommended', 160, 200, 600).end(60, 200), 'following');
});

function hookFixture() {
  const callbacks = [], cleanups = [], module = { exports: {} };
  const code = ts.transpileModule(readFileSync(new URL('../src/hooks/use-home-swipe.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require','module','exports',code)(name => {
    if (name === 'react') return { useState: fn => [fn(), () => {}], useMemo: fn => fn(), useEffect: fn => cleanups.push(fn()) };
    if (name === 'react-native') return { PanResponder: { create: config => ({ panHandlers: config }) } };
    if (name === '@/utils/home-swipe') return swipe;
    throw Error('Unexpected dependency ' + name);
  }, module, module.exports);
  const result = module.exports.useHomeSwipe('recommended', next => callbacks.push(next));
  result.onLayout({ nativeEvent: { layout: { width: 390 } } });
  return { ...result, callbacks, dispose: () => cleanups.forEach(fn => fn?.()) };
}
const event = (x, y, count = 1) => ({ nativeEvent: { pageX: x, pageY: y, touches: Array.from({ length: count }, () => ({ pageX: x, pageY: y })), changedTouches: [{ pageX: x, pageY: y }] } });
test('actual hook ignores PanResponder grant displacement reset and uses release changedTouches', () => {
  const { panHandlers: p, callbacks } = hookFixture();
  assert.equal(p.onStartShouldSetPanResponderCapture(event(160, 200)), false);
  assert.equal(p.onMoveShouldSetPanResponderCapture(event(140, 200)), true);
  p.onPanResponderMove(event(100, 201));
  p.onPanResponderRelease(event(70, 201, 0), { dx: 0, dy: 0 });
  p.onPanResponderRelease(event(70, 201, 0));
  assert.deepEqual(callbacks, ['following']);
});
test('actual hook keeps taps/vertical gestures with children and cancels interruption/resize', () => {
  const { panHandlers: p, callbacks, onLayout } = hookFixture();
  p.onStartShouldSetPanResponderCapture(event(160, 200));
  assert.equal(p.onMoveShouldSetPanResponderCapture(event(162, 240)), false);
  p.onPanResponderRelease(event(10, 241, 0));
  p.onStartShouldSetPanResponderCapture(event(160, 200));
  p.onMoveShouldSetPanResponderCapture(event(140, 200)); p.onPanResponderTerminate(); p.onPanResponderRelease(event(10, 200, 0));
  p.onStartShouldSetPanResponderCapture(event(160, 200));
  onLayout({ nativeEvent: { layout: { width: 600 } } }); p.onPanResponderRelease(event(10, 200, 0));
  assert.deepEqual(callbacks, []);
});
test('removed account workspace never receives a late completed swipe', () => {
  const { panHandlers: p, callbacks, dispose } = hookFixture();
  p.onStartShouldSetPanResponderCapture(event(160, 200));
  p.onMoveShouldSetPanResponderCapture(event(140, 200)); dispose();
  p.onPanResponderRelease(event(10, 200, 0));
  assert.deepEqual(callbacks, []);
});
test('Web compatibility click is consumed after horizontal, vertical or short drag, not a fresh tap', () => {
  const { panHandlers: p, shouldBlockClick } = hookFixture();
  for (const [x, y] of [[60, 200], [160, 100], [140, 200]]) {
    p.onStartShouldSetPanResponderCapture(event(160, 200));
    p.onMoveShouldSetPanResponderCapture(event(x, y));
    p.onPanResponderRelease(event(x, y, 0));
    assert.equal(shouldBlockClick(), true);
    assert.equal(shouldBlockClick(), false);
  }
  p.onStartShouldSetPanResponderCapture(event(160, 200));
  p.onMoveShouldSetPanResponderCapture(event(60, 200));
  p.onPanResponderTerminate();
  assert.equal(shouldBlockClick(), true);
  p.onStartShouldSetPanResponderCapture(event(160, 200));
  p.onMoveShouldSetPanResponderCapture(event(162, 201));
  assert.equal(shouldBlockClick(), false);
});
