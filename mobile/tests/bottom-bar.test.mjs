import assert from 'node:assert/strict';
import test from 'node:test';
import { bottomBarInset, POST_CONTROL_HEIGHT, TAB_CONTROL_HEIGHT } from '../src/utils/bottom-bar.ts';

test('portrait iPhone bottom bars compact the upper inset without eliminating the bottom gutter', () => {
  assert.equal(bottomBarInset(34, 'ios'), 22);
  assert.equal(bottomBarInset(24, 'ios'), 20);
  assert.equal(bottomBarInset(59, 'ios'), 47);
  for (let inset = 1; inset <= 100; inset++) {
    const result = bottomBarInset(inset, 'ios');
    assert.ok(result > 0 && result <= inset);
    assert.ok(inset - result <= 12);
  }
});
test('small/landscape insets and phones without a home indicator are unchanged', () => {
  for (const inset of [0, 4, 10, 20]) assert.equal(bottomBarInset(inset, 'ios'), inset);
});
test('Android/Web retain their full system inset instead of using iOS gesture assumptions', () => {
  for (const platform of ['android', 'web']) {
    assert.equal(bottomBarInset(34, platform), 34);
    assert.equal(bottomBarInset(24, platform, true), 24);
  }
});
test('keyboard-aware iPhone composers remove the home-indicator gutter above the keyboard', () => {
  assert.equal(bottomBarInset(34, 'ios', true), 0);
  assert.equal(bottomBarInset(34, 'ios', false), 22);
});
test('invalid measurements cannot produce negative padding or undersized control rows', () => {
  for (const inset of [-34, NaN, Infinity]) assert.equal(bottomBarInset(inset, 'ios'), 0);
  assert.ok(TAB_CONTROL_HEIGHT >= 44);
  assert.ok(POST_CONTROL_HEIGHT >= 44);
  assert.equal(TAB_CONTROL_HEIGHT + bottomBarInset(34, 'ios'), 74);
  assert.equal(POST_CONTROL_HEIGHT + bottomBarInset(34, 'ios', false, 'post'), 64);
});

test('post-only iPhone gutter tightens without changing tab/chat or other platforms', () => {
  assert.equal(bottomBarInset(34, 'ios', false, 'post'), 12);
  assert.equal(bottomBarInset(24, 'ios', false, 'post'), 12);
  assert.equal(bottomBarInset(59, 'ios', false, 'post'), 37);
  for (const inset of [0, 4, 10, 12]) assert.equal(bottomBarInset(inset, 'ios', false, 'post'), inset);
  for (let inset = 1; inset <= 100; inset++) {
    const result = bottomBarInset(inset, 'ios', false, 'post');
    assert.ok(result > 0 && result <= inset);
    assert.ok(inset - result <= 22);
  }
  assert.equal(bottomBarInset(34, 'ios'), 22);
  assert.equal(bottomBarInset(34, 'ios', true, 'post'), 0);
  for (const platform of ['android', 'web']) {
    assert.equal(bottomBarInset(34, platform, false, 'post'), 34);
    assert.equal(bottomBarInset(34, platform, true, 'post'), 34);
  }
});
