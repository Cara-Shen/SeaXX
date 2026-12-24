import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';
import { parsePostSaveCounts, parseReceivedSaveCount } from '../src/utils/post-save-counts.ts';
import { coverTitle, coverTypography, resolveCoverStyle } from '../src/utils/cover-style.ts';
import { buildEngagementPolishSql } from '../scripts/engagement-polish-sql.mjs';
const require = createRequire(import.meta.url);
function load(path, mocks) {
  mocks = { 'expo-router': {}, '@/auth/auth-context': { useAuth: () => ({ session: null }) }, '@/data/messaging-repository': {}, '@/utils/chat-content': {}, '@/utils/focused-request': {}, './user-avatar': {}, './direct-recipient-picker': {}, '@/constants/brand': require('../src/constants/brand.ts'), ...mocks };
  const module = { exports: {} };
  const source = ts.transpileModule(readFileSync(new URL('../src/' + path, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  new Function('require', 'module', 'exports', source)(name => mocks[name] ?? (name === 'react/jsx-runtime' ? require(name) : (() => { throw Error(name); })()), module, module.exports);
  return module.exports;
}
function nodes(node) { return !node?.props ? [] : [node, ...[node.props.children].flat(Infinity).flatMap(nodes)]; }

test('cover never paints speculative large type; first measured frame uses actual half-column width', () => {
  let width = null;
  const { GeneratedPostCover } = load('components/generated-post-cover.tsx', {
    react: { useState: () => [width, next => { width = next; }] },
    'react-native': { View: 'View', useColorScheme: () => 'light', StyleSheet: { create: value => value, absoluteFill: {} } },
    '@/constants/theme': { Fonts: { rounded: 'local' } },
    '@/utils/cover-style': { coverTitle, coverTypography, resolveCoverStyle },
    './themed-text': { ThemedText: 'Text' },
  });
  const props = { title: '如果只能保留一项复盘指标' };
  const first = GeneratedPostCover(props);
  assert.equal(nodes(first).filter(node => node.type === 'Text').length, 0);
  first.props.onLayout({ nativeEvent: { layout: { width: 185 } } });
  const text = nodes(GeneratedPostCover(props)).find(node => node.type === 'Text');
  assert.deepEqual(text.props.style[1], coverTypography(props.title, 185));
  first.props.onLayout({ nativeEvent: { layout: { width: 150 } } });
  assert.deepEqual(nodes(GeneratedPostCover(props)).find(node => node.type === 'Text').props.style[1], coverTypography(props.title, 150));
  first.props.onLayout({ nativeEvent: { layout: { width: 0 } } });
  assert.equal(nodes(GeneratedPostCover(props)).filter(node => node.type === 'Text').length, 0);
});
test('post-save counts confirm zero but reject missing, duplicate, unrequested and malformed aggregates', () => {
  assert.deepEqual([...parsePostSaveCounts([{ post_id: 'one', save_count: 0 }], ['one'])], [['one', 0]]);
  assert.equal(parsePostSaveCounts([], ['one']).has('one'), false);
  for (const value of [null, {}, [{ post_id: 'other', save_count: 0 }], [{ post_id: 'one', save_count: '1' }], [{ post_id: 'one', save_count: -1 }], [{ post_id: 'one', save_count: 1.5 }], [{ post_id: 'one', save_count: 1 }, { post_id: 'one', save_count: 1 }]]) assert.throws(() => parsePostSaveCounts(value, ['one']));
  assert.equal(parseReceivedSaveCount(null), null);
  assert.equal(parseReceivedSaveCount({ received_saves: 0 }), 0);
  for (const value of [[], {}, { received_saves: '1' }, { received_saves: -1 }, { received_saves: Number.MAX_SAFE_INTEGER + 1 }]) assert.throws(() => parseReceivedSaveCount(value));
});
test('save aggregate repository reads only bounded RPCs, with missing-service distinct from real zero', async () => {
  const calls = [];
  let response = { data: [{ post_id: 'one', save_count: 0 }], error: null };
  const { socialRepository } = load('data/social-repository.ts', {
    './supabase': { supabase: { rpc: async (name, params) => { calls.push({ name, params }); return response; } } },
    '@/utils/profile-social': {}, '@/utils/post-save-counts': { parsePostSaveCounts, parseReceivedSaveCount },
  });
  assert.equal((await socialRepository.saveCounts(['one', 'one'])).get('one'), 0);
  assert.deepEqual(calls[0], { name: 'post_save_counts', params: { p_post_ids: ['one'] } });
  response = { data: { received_saves: 3 }, error: null };
  assert.deepEqual(await socialRepository.receivedSaves('author'), { available: true, count: 3 });
  assert.deepEqual(calls[1], { name: 'profile_received_saves', params: { p_profile_id: 'author' } });
  response = { data: null, error: { code: 'PGRST202' } };
  assert.equal(await socialRepository.saveCounts(['one']), null);
  assert.deepEqual(await socialRepository.receivedSaves('author'), { available: false, count: null });
  response = { data: null, error: { code: '42501' } };
  await assert.rejects(socialRepository.saveCounts(['one']), /加载失败/);
  await assert.rejects(socialRepository.receivedSaves('author'), /加载失败/);
});
test('app share is destination-first without a content card or fake contacts; explicit OS choice retains the accurate payload', async () => {
  let shares = 0, closed = 0, sent;
  const { ContentSharePanel } = load('components/content-share-panel.tsx', {
    react: { useState: () => [null, () => {}], useEffect: () => {}, useRef: value => ({ current: value }) },
    'react-native': { Modal: 'Modal', View: 'View', ScrollView: 'ScrollView', Pressable: 'Pressable', Platform: { OS: 'web' }, Share: { share: async value => { shares++; sent = value; } }, useColorScheme: () => 'light', StyleSheet: { create: value => value } },
    'react-native-safe-area-context': { SafeAreaProvider: 'Provider', SafeAreaView: 'SafeArea' },
    './social-icon': { SocialIcon: 'Icon' }, './themed-text': { ThemedText: 'Text' },
  });
  const content = { title: '原帖', message: '甲：评论\nseaxx://post/one' };
  const panel = ContentSharePanel({ content, onClose: () => { closed++; }, onError: assert.fail });
  assert.equal(shares, 0); assert.equal(nodes(panel).find(node => node.type === 'Modal').props.visible, true);
  assert.equal(nodes(panel).some(node => node.props.selectable || node.props.children === content.message || node.props.children === '内容卡片'), false);
  assert.ok(nodes(panel).some(node => node.props.children === '最近联系人'));
  assert.equal(nodes(panel).filter(node => node.props.accessibilityLabel?.includes('待接入')).every(node => !node.props.onPress), true);
  await nodes(panel).find(node => node.props.accessibilityLabel === '打开系统更多分享方式').props.onPress();
  assert.equal(shares, 1);
  assert.equal(sent, content);
  const moreLabel = nodes(panel).find(node => node.props.children === '更多分享方式');
  assert.equal(moreLabel.props.style.includeFontPadding, false);
  assert.equal(moreLabel.props.style.textAlignVertical, 'center');
  nodes(panel).find(node => node.props.accessibilityLabel === '取消分享').props.onPress(); assert.equal(closed, 1);
});
test('routine post engagement success does not add a footer banner; errors and uncertain-reply recovery remain', () => {
  const source = readFileSync(new URL('../src/app/post/[id].tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /评论已发送|回复已发送|回复已确认|setActionMessage\(saved/);
  assert.match(source, /暂未查到本次回复/);
  assert.match(source, /已从你的首页隐藏，可在这里恢复/);
  assert.match(source, /actionError \?\? actionMessage/);
});
test('confirmed report toast expires without blocking touches and cancels its timer on account/page unmount', t => {
  let update, cleanup, timerCallback, cleared;
  t.mock.method(globalThis, 'setTimeout', (callback, ms) => { assert.equal(ms, 3200); timerCallback = callback; return 7; });
  t.mock.method(globalThis, 'clearTimeout', timer => { cleared = timer; });
  const { ReportToast } = load('components/report-toast.tsx', {
    react: { useState: () => [true, value => { update = value; }], useEffect: callback => { cleanup = callback(); } },
    'react-native': { View: 'View', useColorScheme: () => 'light', StyleSheet: { create: value => value } },
    'react-native-safe-area-context': { SafeAreaView: 'SafeArea' }, './themed-text': { ThemedText: 'Text' },
  });
  const toast = ReportToast(); assert.equal(toast.props.pointerEvents, 'none');
  assert.ok(nodes(toast).some(node => node.props.accessibilityRole === 'alert'));
  timerCallback(); assert.equal(update, false);
  cleanup(); assert.equal(cleared, 7);
});
test('Expo compiler retains new-comment/account/manual-retry invalidation on both native and web builds', () => {
  const babel = require('@babel/core');
  const filename = new URL('../src/hooks/use-comment-engagement.ts', import.meta.url).pathname;
  for (const platform of ['ios', 'web']) for (const isDev of [true, false]) {
    const output = babel.transformFileSync(filename, { configFile: false, babelrc: false, presets: ['babel-preset-expo'], caller: {
      name: 'metro', platform, supportsStaticESM: true, supportsReactCompiler: true, isDev,
    } }).code.replace(/\s/g, '');
    assert.ok(output.includes('[postId,accountId,comments,actions,revision]'), platform + ':' + isDev);
    assert.ok(output.includes('useFocusEffect(useCallback('));
    assert.equal(output.includes('react/compiler-runtime'), false); // Only this hook is opted out, not the app.
  }
});
test('comment like pending feedback preserves confirmed count/selection and changes only opacity, including unlike and zero', () => {
  const comment = { id: 'one', author: '甲', body: '正文' };
  const { CommentThreadList } = load('components/comment-thread-list.tsx', {
    react: { useState: initial => [initial, () => {}], useEffect: () => {}, useRef: value => ({ current: value }) },
    'react-native': { Modal: 'Modal', View: 'View', ScrollView: 'ScrollView', Pressable: 'Pressable', Platform: { OS: 'web' }, useColorScheme: () => 'light', StyleSheet: { create: value => value } },
    'react-native-safe-area-context': { SafeAreaProvider: 'Provider', SafeAreaView: 'SafeArea' }, 'expo-router': {},
    '@/utils/comment-discussion': { commentThreads: () => [{ root: comment, replies: [] }] }, '@/utils/profile-social': { socialCountLabel: String },
    './user-avatar': { UserAvatar: 'Avatar' }, './comment-text': {}, './social-icon': { SocialIcon: 'Icon' }, './themed-text': { ThemedText: 'Text' },
  });
  function action(count, liked, pendingId) {
    const panel = CommentThreadList({ comments: [comment], ready: true, canReply: true, pendingId, states: new Map([['one', { count, liked, hidden: false, saved: false }]]) });
    const row = nodes(panel).find(node => typeof node.type === 'function' && node.type.name === 'CommentRow');
    return nodes(row.type(row.props)).find(node => node.props.accessibilityLabel === `${liked ? '取消点赞' : '点赞'}甲的评论`);
  }
  for (const count of [0, 7]) for (const liked of [false, true]) {
    const before = action(count, liked, null), pending = action(count, liked, 'one');
    assert.deepEqual(nodes(pending).filter(n => n.type === 'Text').map(n => n.props.children), nodes(before).filter(n => n.type === 'Text').map(n => n.props.children));
    assert.equal(pending.props.accessibilityState.selected, liked);
    assert.equal(pending.props.disabled, true); assert.equal(pending.props.accessibilityState.busy, true);
    assert.equal(Object.assign({}, ...pending.props.style.filter(Boolean)).opacity, 0.55);
    assert.equal(Object.assign({}, ...before.props.style.filter(Boolean)).opacity, undefined);
  }
});
test('save-count migration is read-only, owner-guards private profiles and never grants raw saved rows', () => {
  const sql = readFileSync(new URL('../supabase/migrations/202610140001_post_save_counts.sql', import.meta.url), 'utf8');
  assert.match(sql, /security definer set search_path=''/);
  assert.match(sql, /n\.author_id=p\.id and n\.status='published'/);
  assert.match(sql, /p\.is_public or p\.id=auth\.uid\(\)/);
  assert.match(sql, /p_post_ids\[1:100\]/);
  assert.equal(/grant .*on (?:public\.)?saved_items|insert into|update public\.|delete from|create policy|alter table/i.test(sql), false);
});
test('iOS share waits for the app modal to dismiss before opening another presentation', async () => {
  let shares = 0, closed = 0;
  const { ContentSharePanel } = load('components/content-share-panel.tsx', {
    react: { useState: () => [null, () => {}], useEffect: () => {}, useRef: value => ({ current: value }) },
    'react-native': { Modal: 'Modal', View: 'View', ScrollView: 'ScrollView', Pressable: 'Pressable', Platform: { OS: 'ios' }, Share: { share: async () => { shares++; } }, useColorScheme: () => 'light', StyleSheet: { create: value => value } },
    'react-native-safe-area-context': { SafeAreaProvider: 'Provider', SafeAreaView: 'SafeArea' },
    './social-icon': { SocialIcon: 'Icon' }, './themed-text': { ThemedText: 'Text' },
  });
  const panel = ContentSharePanel({ content: { title: '原帖', message: '分享正文' }, onClose: () => { closed++; }, onError: assert.fail });
  nodes(panel).find(node => node.props.accessibilityLabel === '打开系统更多分享方式').props.onPress();
  assert.equal(closed, 1); assert.equal(shares, 0);
  nodes(panel).find(node => node.type === 'Modal').props.onDismiss(); assert.equal(shares, 1);
  nodes(panel).find(node => node.type === 'Modal').props.onDismiss(); assert.equal(shares, 1);
});
test('approved activation contains exactly three migrations, preserves existing rows and unrelated permissions, refuses replay', () => {
  const sql = buildEngagementPolishSql();
  for (const value of ['hvzsbfvbepvcmofinexr', '202610120003_profile_social_counts.sql', '202610130001_comment_discussion.sql', '202610140001_post_save_counts.sql', 'Already activated/partial activation; do not replay', 'Existing application/Auth/media data changed; rollback', 'Unrelated function/table/RLS permissions changed', 'Unexpected PUBLIC function execution']) assert.ok(sql.includes(value), value);
  assert.equal(sql.includes('202610120002_account_numbers.sql'), false);
  assert.equal((sql.match(/Reviewed function mismatch:/g) ?? []).length, 14);
  assert.ok(sql.includes("to_jsonb(r)-%L")); // Nullable new comment column is excluded, original fields still fingerprinted.
});
test('root-receipt repair retains shared visibility and limits the tuple exception to the active author on public posts', () => {
  const sql = readFileSync(new URL('../supabase/migrations/202610140002_comment_root_receipts.sql', import.meta.url), 'utf8');
  for (const guard of ['public.comment_visible(id)', 'parent_id is null and reply_to_id is null', "author_id=auth.uid() and status='published'", "self.status='active'", "p.status='published' and a.status='active' and a.is_public"]) assert.ok(sql.includes(guard), guard);
  assert.equal(/grant |insert into|update public\.|delete from|alter table .*disable/i.test(sql), false);
  assert.equal((sql.match(/create policy/g) ?? []).length, 1);
});
test('comment menu waits for iOS dismissal and Web focus-trap release, while Android keeps its supported immediate path', () => {
  for (const platform of ['web', 'ios', 'android']) {
    let stateIndex = 0, replies = 0, closed = 0;
    const comment = { id: 'one', author: '甲', body: '正文' };
    const { CommentThreadList } = load('components/comment-thread-list.tsx', {
      react: { useState: () => [stateIndex++ ? comment : {}, () => { closed++; }], useEffect: () => {}, useRef: value => ({ current: value }) },
      'react-native': { Modal: 'Modal', View: 'View', ScrollView: 'ScrollView', Pressable: 'Pressable', Platform: { OS: platform }, useColorScheme: () => 'light', StyleSheet: { create: value => value } },
      'react-native-safe-area-context': { SafeAreaProvider: 'Provider', SafeAreaView: 'SafeArea' },
      'expo-router': {}, '@/utils/comment-discussion': { commentThreads: () => [] }, '@/utils/profile-social': {},
      './user-avatar': { UserAvatar: 'Avatar' }, './comment-text': {}, './social-icon': { SocialIcon: 'Icon' }, './themed-text': { ThemedText: 'Text' },
    });
    const panel = CommentThreadList({ comments: [], states: new Map(), ready: true, canReply: true, onReply: target => { assert.equal(target, comment); replies++; } });
    nodes(panel).find(node => node.props.accessibilityLabel === '菜单回复评论').props.onPress();
    assert.equal(closed, 1); assert.equal(replies, platform === 'android' ? 1 : 0);
    nodes(panel).find(node => node.type === 'Modal').props.onDismiss();
    assert.equal(replies, 1);
    nodes(panel).find(node => node.type === 'Modal').props.onDismiss();
    assert.equal(replies, 1);
  }
});

test('a targeted third reply expands, but a deleted root has no actions and closes all reply targets', () => {
  const root = { id: 'root', deleted: true };
  const replies = ['one', 'two', 'three'].map(id => ({ id, parentId: root.id, body: id, author: '甲' }));
  const { CommentThreadList } = load('components/comment-thread-list.tsx', {
    react: { useState: initial => [initial, () => {}], useEffect() {}, useRef: current => ({ current }) },
    'react-native': { Modal: 'Modal', View: 'View', ScrollView: 'ScrollView', Pressable: 'Pressable', Platform: { OS: 'ios' }, useColorScheme: () => 'light', StyleSheet: { create: value => value } },
    'react-native-safe-area-context': { SafeAreaProvider: 'Provider', SafeAreaView: 'SafeArea' },
    '@/utils/comment-discussion': { commentThreads: () => [{ root, replies }] }, '@/utils/profile-social': { socialCountLabel: String },
    './comment-text': { CommentText: 'Content' }, './social-icon': {}, './themed-text': { ThemedText: 'Text' },
  });
  const props = { comments: [root, ...replies], states: new Map(), ready: true, canReply: true, onReply: assert.fail };
  const rows = targetId => nodes(CommentThreadList({ ...props, targetId })).filter(n => n.type.name === 'CommentRow');
  assert.equal(rows(undefined).length, 2);
  const expanded = rows('three');
  assert.deepEqual(expanded.map(row => row.props.comment.id), ['one', 'two', 'three']);
  for (const row of expanded) {
    assert.equal(row.props.canReply, false);
    nodes(row.type(row.props)).find(n => n.props.accessibilityHint === '长按打开评论菜单').props.onPress();
  }
});

test('rich messages use the same long press on the inner target and keep opening separate', () => {
  let kind, values, menus = 0, opens = 0;
  const { ChatMessageContent } = load('components/chat-message-content.tsx', {
    react: { useCallback: fn => fn, useState: initial => [values.length ? values.shift() : initial, () => {}] },
    'react-native': { Modal: 'Modal', View: 'View', Pressable: 'Pressable', useColorScheme: () => 'dark', StyleSheet: { create: value => value } },
    'react-native-safe-area-context': { SafeAreaProvider: 'Provider', SafeAreaView: 'SafeArea' },
    'expo-router': { useFocusEffect() {}, router: { push() { opens++; } } },
    '@/data/chat-media-repository': {}, '@/data/content-repository': {}, '@/data/supabase': {},
    '@/utils/chat-content': { parseChatContent: () => ({ kind, id: 'a', postId: 'b' }) },
    './product-ui': { ContentImage: 'Image', PostCover: 'Cover' }, './themed-text': { ThemedText: 'Text' },
  });
  const props = { body: 'test', mine: true, onLongPress() { menus++; } };
  kind = 'text';
  assert.equal(ChatMessageContent(props).props.style.color, require('../src/constants/brand.ts').Night.ink);
  for (kind of ['post', 'comment', 'image']) {
    values = kind === 'image' ? ['https://fixture.invalid', false] : [{ title: 'title', body: 'body' }, 'ready'];
    const content = ChatMessageContent(props);
    const target = nodes(content.type(content.props)).find(n => n.type === 'Pressable');
    target.props.onLongPress();
    assert.equal(target.props.delayLongPress, 450);
  }
  assert.equal(menus, 3);
  assert.equal(opens, 0);
});
