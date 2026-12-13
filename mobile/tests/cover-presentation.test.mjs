import assert from 'node:assert/strict';
import test from 'node:test';
import { readCoverPresentation } from '../src/utils/read-cover-presentation.ts';
test('optional new column falls back only when absent, preserving old style', async () => {
  const fields = [];
  const db = { from: () => ({ select(value) { fields.push(value); return { in: async () => value.includes('cover_text') ? { error: { code: '42703' } } : { data: [{ id: 'one', cover_style: 'pool' }] } }; } }) };
  assert.deepEqual((await readCoverPresentation(db, ['one'])).get('one'), { coverStyle: 'pool', coverText: undefined });
  assert.equal(fields.length, 2);
});
test('permission and transport failures never silently replace independent copy', async () => {
  for (const code of ['42501', 'network']) {
    let calls = 0;
    const db = { from() { calls++; return { select: () => ({ in: async () => ({ error: { code } }) }) }; } };
    await assert.rejects(readCoverPresentation(db, ['one'])); assert.equal(calls, 1);
  }
});
