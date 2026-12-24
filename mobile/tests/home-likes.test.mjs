import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
function fixture(countResponse, likeResponse = { data: [], error: null }) {
  const calls = [];
  const client = {
    rpc(name, params) { calls.push({ name, params }); return Promise.resolve(countResponse); },
    from(table) {
      const query = { select(columns) { calls.push({ table, columns }); return this; }, eq(column, value) { calls.push({ column, value }); return this; }, in(column, values) { calls.push({ column, values }); return Promise.resolve(likeResponse); } };
      return query;
    },
  };
  const source = readFileSync(new URL('../src/data/social-repository.ts', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(() => ({ supabase: client }), module, module.exports);
  return { repository: module.exports.socialRepository, calls };
}
const counts = { data: [{ post_id: 'one', like_count: '8' }, { post_id: 'two', like_count: 0 }], error: null };
test('Home likes batch aggregates and only current-owner requested rows', async () => {
  const { repository, calls } = fixture(counts, { data: [{ post_id: 'one' }], error: null });
  assert.deepEqual(await repository.feedLikes(['one', 'two'], 'owner'), new Map([['one', { liked: true, count: 8 }], ['two', { liked: false, count: 0 }]]));
  assert.deepEqual(calls, [
    { name: 'post_like_counts', params: { p_post_ids: ['one', 'two'] } },
    { table: 'post_likes', columns: 'post_id' }, { column: 'profile_id', value: 'owner' }, { column: 'post_id', values: ['one', 'two'] },
  ]);
});
test('guest Home uses public totals without reading private likes', async () => {
  const { repository, calls } = fixture(counts);
  assert.equal((await repository.feedLikes(['one'])).get('one').liked, false);
  assert.equal(calls.length, 1);
});
test('empty Home performs no social reads', async () => {
  const { repository, calls } = fixture(counts);
  assert.deepEqual(await repository.feedLikes([], 'owner'), new Map());
  assert.equal(calls.length, 0);
});
test('missing aggregates are not fabricated zeros; missing service remains unavailable', async () => {
  const { repository } = fixture(counts);
  assert.equal((await repository.feedLikes(['one', 'absent'], 'owner')).has('absent'), false);
  const missing = fixture({ data: null, error: { code: 'PGRST202' } });
  assert.equal(await missing.repository.feedLikes(['one'], 'owner'), null);
  assert.equal(missing.calls.length, 4); // Both independent reads start together.
});
test('failed private/public Home reads never masquerade as unliked or zero', async () => {
  await assert.rejects(fixture(counts, { data: null, error: { code: '42501' } }).repository.feedLikes(['one'], 'owner'), /状态加载失败/);
  await assert.rejects(fixture({ data: null, error: { code: '42501' } }).repository.feedLikes(['one'], 'owner'), /数量加载失败/);
});

function cardFixture() {
  const routes = [];
  const source = readFileSync(new URL('../src/components/home-feed-card.tsx', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const module = { exports: {} };
  const dependency = name => name === '@/constants/brand' ? require('../src/constants/brand.ts') : name === 'react/jsx-runtime' ? require(name)
    : name === 'expo-router' ? { router: { push: value => routes.push(value) } }
    : name === 'react-native' ? { Pressable: 'Pressable', View: 'View', useColorScheme: () => 'light', StyleSheet: { create: value => value } }
    : name === '@/utils/post-presentation' ? { postLabels: () => [], missingPostLabels: () => [] }
    : name === '@/utils/profile-social' ? require('../src/utils/profile-social.ts')
    : Object.fromEntries(['PostCover','HomePostCover','UserAvatar','PostHashtags','PostText','SocialIcon','ThemedText'].map(key => [key, key]));
  new Function('require', 'module', 'exports', compiled)(dependency, module, module.exports);
  return { Card: module.exports.HomeFeedCard, routes };
}
const nodes = element => !element || typeof element !== 'object' ? [] : [element, ...[element.props?.children].flat(Infinity).flatMap(nodes)];
test('Home heart is an independent named action with actual selection and 44pt target', () => {
  const { Card, routes } = cardFixture();
  let likes = 0;
  const tree = nodes(Card({ post: { id: 'one', title: '帖子', author: '作者' }, like: { liked: true, count: 8 }, likeDisabled: false, likePending: false, onLike: () => likes++ }));
  const heart = tree.find(node => node.props?.accessibilityLabel === '取消点赞：帖子');
  assert.equal(heart.props.accessibilityRole, 'button');
  assert.equal(heart.props.accessibilityState.selected, true);
  assert.equal(heart.props.style({ pressed: false })[0].minHeight, 44);
  heart.props.onPress(); assert.equal(likes, 1); assert.deepEqual(routes, []);
  assert.equal(tree.find(node => node.type === 'SocialIcon').props.name, 'heartFilled');
});
test('pending heart exposes busy/disabled without inventing a count', () => {
  const { Card } = cardFixture();
  const tree = nodes(Card({ post: { id: 'one', title: '帖子', author: '作者' }, likeDisabled: true, likePending: true, onLike: () => {} }));
  const heart = tree.find(node => node.props?.accessibilityLabel === '点赞：帖子');
  assert.equal(heart.props.disabled, true);
  assert.equal(heart.props.accessibilityState.busy, true);
  assert.equal(tree.some(node => node.type === 'ThemedText' && node.props.children === '…'), false);
});
test('compact Home card is image/title/avatar/real like only and keeps named independent actions', () => {
  const { Card, routes } = cardFixture();
  let likes = 0;
  const tree = nodes(Card({ compact: true, post: { id: 'one', authorId: 'author', title: '短标题', author: '很长的用户名字', excerpt: '不要在首页重复正文', tags: ['招聘'] }, like: { liked: true, count: 12900 }, likeDisabled: false, likePending: false, onLike: () => likes++ }));
  assert.equal(tree.filter(n => n.type === 'HomePostCover').length, 1);
  assert.equal(tree.some(n => ['PostText', 'PostHashtags'].includes(n.type)), false);
  assert.equal(tree.find(n => n.type === 'UserAvatar').props.size, 20);
  const title = tree.find(n => n.type === 'ThemedText' && n.props.children === '短标题');
  assert.equal(title.props.numberOfLines, 2);
  assert.ok(tree.some(n => n.type === 'ThemedText' && n.props.children === '1.2万'));
  const heart = tree.find(n => n.props?.accessibilityLabel === '取消点赞：短标题');
  assert.equal(heart.props.accessibilityHint, '共 12900 个赞');
  assert.equal(heart.props.style({ pressed: false })[0].minHeight, 44);
  heart.props.onPress(); assert.equal(likes, 1); assert.equal(routes.length, 0);
  tree.find(n => n.props?.accessibilityLabel === '查看很长的用户名字的主页').props.onPress();
  assert.deepEqual(routes[0], { pathname: '/person/[id]', params: { id: 'author' } });
});
