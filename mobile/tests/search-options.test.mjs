import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultPostSearch, fixturePostSearch, validatePostSearch } from '../src/utils/search-options.ts';
const now = Date.parse('2026-11-16T12:00:00Z');
const row = (id, days, extra = {}) => ({ id, post: { title: id, publishedAt: new Date(now - days * 86400000).toISOString(), ...extra } });
test('post search accepts only supported dates/media/order and retains options', () => {
  assert.equal(validatePostSearch(defaultPostSearch), defaultPostSearch);
  for (const patch of [{ days: 2 }, { days: null }, { media: 'video' }, { sort: 'most_liked' }]) assert.throws(() => validatePostSearch({ ...defaultPostSearch, ...patch }));
});
test('fixture filters apply before the result limit, with an exact lower date boundary', () => {
  const rows = [...Array.from({ length: 35 }, (_, i) => row(String(i), 20)), row('recent', 7)];
  assert.deepEqual(fixturePostSearch(rows, { ...defaultPostSearch, days: 7 }, now).map(r => r.id), ['recent']);
  assert.equal(rows.length, 36);
  assert.deepEqual(fixturePostSearch([row('future', -1), { id: 'unknown', post: { title: 'undated' } }], { ...defaultPostSearch, days: 7 }, now), []);
});
test('image and text filters do not mistake legacy video for text; latest sort is non-mutating', () => {
  const rows = [row('old', 10, { coverKind: 'image' }), row('new', 1, { coverKind: 'generated' }), row('video', 2, { coverKind: 'video' })];
  assert.deepEqual(fixturePostSearch(rows, { ...defaultPostSearch, media: 'image' }, now).map(r => r.id), ['old']);
  assert.deepEqual(fixturePostSearch(rows, { ...defaultPostSearch, media: 'text' }, now).map(r => r.id), ['new']);
  assert.deepEqual(fixturePostSearch(rows, { ...defaultPostSearch, sort: 'latest' }, now).map(r => r.id), ['new', 'video', 'old']);
  assert.deepEqual(rows.map(r => r.id), ['old', 'new', 'video']);
});
