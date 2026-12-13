import assert from 'node:assert/strict';
import test from 'node:test';
import { cityOptions, findCities, selectedCity } from '../src/utils/city-options.ts';
import { createSearchSession, rememberSearch, searchTerm } from '../src/utils/search-entry.ts';
import { commentRefSegments, insertCommentText, mentionText, postQuote } from '../src/utils/comment-extras.ts';

test('Chinese, English and aliases select the same canonical Los Angeles region', () => {
  for (const query of ['洛杉矶', 'Los Angeles', ' ＬＡ ', '洛城']) assert.equal(findCities(query)[0]?.region, 'Los Angeles, CA');
  assert.equal(selectedCity('los-angeles')?.region, 'Los Angeles, CA');
  assert.equal(selectedCity('洛杉矶'), undefined);
  assert.equal(selectedCity('invalid'), undefined);
});
test('city suggestions are bounded catalog choices, never submit unknown free text', () => {
  assert.equal(findCities('').length, cityOptions.length);
  assert.equal(findCities('纽约')[0]?.id, 'new-york');
  assert.deepEqual(findCities('未知城市'), []);
});
test('search submits trimmed text and rejects Unicode-overlong queries', () => {
  assert.equal(searchTerm('  Shopify  '), 'Shopify');
  assert.equal(searchTerm('   '), '');
  assert.equal(searchTerm('🐟'.repeat(80)).length, 160);
  assert.throws(() => searchTerm('🐟'.repeat(81)), /80/);
});
test('search history is recent-first, case-normalized and capped without changing query spelling', () => {
  const original = ['Shopify', '洛杉矶'];
  assert.deepEqual(rememberSearch(original, ' shopify '), ['shopify', '洛杉矶']);
  assert.deepEqual(original, ['Shopify', '洛杉矶']);
  let history = [];
  for (let n = 0; n < 12; n++) history = rememberSearch(history, `搜索${n}`);
  assert.equal(history.length, 8); assert.equal(history[0], '搜索11');
});
test('in-memory history is account-isolated, copied and independently clearable', () => {
  const store = createSearchSession();
  store.remember('A', '洛杉矶'); store.remember('B', 'Shopify');
  const read = store.read('A'); read.push('not saved');
  assert.deepEqual(store.read('A'), ['洛杉矶']);
  store.clear('A'); assert.deepEqual(store.read('A'), []);
  assert.deepEqual(store.read('B'), ['Shopify']); assert.deepEqual(store.read('guest'), []);
});
test('mention inserts display-name text only and rejects empty or overlong names', () => {
  assert.equal(mentionText(' 林岚\n '), '@林岚 ');
  assert.equal(mentionText('Mia Chen'), '@Mia Chen ');
  assert.throws(() => mentionText(' ')); assert.throws(() => mentionText('字'.repeat(81)));
});
test('post quotes contain a validated installed-app link and short one-line title', () => {
  const id = 'd4000000-0000-4000-8000-000000000001';
  const quote = postQuote(id, '标题\n第二行');
  assert.equal(quote, `\n「标题 第二行」\nseaxx://post/${id}\n`);
  assert.throws(() => postQuote('https://example.com', 'title'));
  assert.throws(() => postQuote('draft-id', 'title'));
});
test('comment insertion preserves surrounding draft/cursor and enforces the existing total limit', () => {
  assert.deepEqual(insertCommentText('前旧后', '@林岚 ', { start: 1, end: 2 }), { text: '前@林岚 后', cursor: 5 });
  assert.equal(insertCommentText('🐟', ' @Mia ').text, '🐟 @Mia ');
  assert.throws(() => insertCommentText('字'.repeat(3000), '更多'), /3000/);
});
test('comment link parsing preserves raw text, accepts only exact internal post links', () => {
  const id = 'd4000000-0000-4000-8000-000000000001';
  const text = `看看\nseaxx://post/${id}。\n#出海`;
  const parts = commentRefSegments(text);
  assert.equal(parts.map((part) => part.text).join(''), text);
  assert.equal(parts.filter((part) => part.postId).length, 1);
  for (const invalid of [`https://example.com/seaxx://post/${id}`, `seaxx://post/${id}/edit`, 'seaxx://post/private-id', 'seaxx://chat/private-id']) assert.equal(commentRefSegments(invalid).some((part) => part.postId), false);
});
