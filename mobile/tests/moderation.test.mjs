import test from 'node:test';
import assert from 'node:assert/strict';
import { isFiltered } from '../src/utils/moderation.ts';

test('only a confirmed term rejection unlocks the draft for editing', () => {
  assert.equal(isFiltered({ code: 'SX002' }), true);
  for (const error of [null, undefined, new Error('timeout'), { code: '42501' }]) assert.equal(isFiltered(error), false);
});
