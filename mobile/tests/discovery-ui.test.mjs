import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import * as recommendation from '../src/utils/tag-recommendations.ts';
import * as references from '../src/utils/body-references.ts';
import * as bodyTags from '../src/utils/body-tags.ts';
import * as topicTags from '../src/utils/topic-tags.ts';
import * as focused from '../src/utils/focused-request.ts';
import * as profileSocial from '../src/utils/profile-social.ts';
import { Brand, byScheme } from '../src/constants/brand.ts';
const require = createRequire(import.meta.url);
const turn = () => new Promise(resolve => setImmediate(resolve));
function fixture(file, repo, overrides = {}) {
  const state = [], effects = [], visibility = new Map(); let cursor = 0, focus, qualified, stopped = 0;
  const hooks = { useState(initial) { const index = cursor++; if (!(index in state)) state[index] = typeof initial === 'function' ? initial() : initial; return [state[index], next => state[index] = typeof next === 'function' ? next(state[index]) : next]; }, useRef(initial) { return hooks.useState(() => ({ current: initial }))[0]; }, useCallback(fn, deps) {
    const saved = hooks.useRef(null);
    if (!saved.current || !deps || deps.some((value, i) => !Object.is(value, saved.current.deps[i]))) saved.current = { fn, deps };
    return saved.current.fn;
  }, useEffect: fn => effects.push(fn) };
  const appState = { currentState: 'active', addEventListener(name, callback) { visibility.set(name, callback); return { remove: () => visibility.delete(name) }; } };
  const native = { View: 'View', Pressable: 'Pressable', AppState: appState, Platform: { OS: 'ios' }, useColorScheme: () => 'light', StyleSheet: { create: value => value, hairlineWidth: 1 } };
  const routes = [];
  const dependencies = { react: hooks, 'react/jsx-runtime': require('react/jsx-runtime'), 'react-native': native,
    'expo-router': { useFocusEffect: fn => focus = fn, useLocalSearchParams: () => ({ mode: 'blocks' }), router: { push: route => routes.push(route) } }, '@/constants/brand': { Brand, byScheme },
    '@/data/discovery-repository': { discoveryRepository: repo }, '@/utils/tag-recommendations': recommendation,
    '@/utils/body-references': references, '@/utils/body-tags': bodyTags, '@/utils/topic-tags': topicTags,
    '@/utils/focused-request': focused, '@/utils/profile-social': profileSocial,
    '@/utils/discovery-metrics': { startQualifiedView: options => { qualified = options; return () => stopped++; } },
    './product-ui': { ErrorState: 'ErrorState', LoadingState: 'LoadingState' }, './themed-text': { ThemedText: 'Text' }, ...overrides };
  const source = ts.transpileModule(readFileSync(new URL('../src/components/' + file, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', source)(name => { if (!(name in dependencies)) throw Error('Unexpected dependency ' + name); return dependencies[name]; }, module, module.exports);
  return { exports: module.exports, effects, routes, state, render(name, props = {}) { cursor = 0; return (typeof name === 'function' ? name : module.exports[name])(props); }, focus: () => focus(), get qualified() { return qualified; }, get stopped() { return stopped; }, changeVisibility(value) { appState.currentState = value; visibility.get('change')?.(value); } };
}
const nodes = value => !value || typeof value !== 'object' ? [] : [value, ...[value.props?.children].flat(Infinity).flatMap(nodes)];
const text = value => typeof value === 'string' || typeof value === 'number' ? String(value) : !value || typeof value !== 'object' ? '' : [value.props?.children].flat(Infinity).map(text).join('');

test('tag suggestions are optional; expanding does not edit or transmit the draft', () => {
  let chosen;
  const f = fixture('tag-suggestions.tsx', { searchTags: () => assert.fail('No prefix query') });
  const props = { title: 'Amazon经验', body: '普通正文', tags: [{ id: 'a', label: 'Amazon' }], cursor: 4, disabled: false, onChoose: tag => chosen = tag };
  let tree = f.render('TagSuggestions', props);
  assert.ok(text(tree).includes('#Amazon'));
  nodes(tree).find(node => node.props?.accessibilityLabel === '收起推荐标签').props.onPress();
  tree = f.render('TagSuggestions', props);
  assert.ok(!text(tree).includes('#Amazon'));
  nodes(tree).find(node => node.props?.accessibilityLabel === '展开推荐标签').props.onPress();
  tree = f.render('TagSuggestions', props);
  assert.equal(chosen, undefined);
  const choice = nodes(tree).find(node => node.props?.accessibilityLabel === '加入标签 Amazon');
  assert.ok(choice.props.style.minHeight >= 44); choice.props.onPress();
  assert.equal(chosen.id, 'a'); assert.equal(props.body, '普通正文');
  assert.ok(text(tree).includes('按内容匹配'));
  assert.ok(!text(tree).includes('AI'));
});
test('missing heat is not zero or fabricated topics; retry remains read-only', async () => {
  let calls = 0;
  const f = fixture('discovery-topics.tsx', { popularTopics: async () => { calls++; return null; } });
  f.render('DiscoveryTopics'); const stop = f.focus(); await turn();
  const tree = f.render('DiscoveryTopics');
  assert.ok(text(tree).includes('尚未启用'));
  assert.ok(!text(tree).includes('0 篇')); assert.equal(calls, 1); stop();
});
test('real topic rows preserve exact navigation; a successful empty response gets its own state', async () => {
  const f = fixture('discovery-topics.tsx', { popularTopics: async () => [{ label: '海外仓', posts: 3, authors: 2 }] });
  f.render('DiscoveryTopics'); let stop = f.focus(); await turn();
  const tree = f.render('DiscoveryTopics');
  nodes(tree).find(node => node.props?.accessibilityRole === 'link').props.onPress();
  assert.deepEqual(f.routes, [{ pathname: '/topic/[label]', params: { label: '海外仓' } }]); stop();
  const empty = fixture('discovery-topics.tsx', { popularTopics: async () => [] });
  empty.render('DiscoveryTopics'); stop = empty.focus(); await turn();
  assert.ok(text(empty.render('DiscoveryTopics')).includes('还没有近期讨论')); stop();
});
test('late topic reads cannot update a blurred/account-disposed surface', async () => {
  let resolve;
  const f = fixture('discovery-topics.tsx', { popularTopics: () => new Promise(done => resolve = done) });
  f.render('DiscoveryTopics'); const stop = f.focus(); await turn(); stop(); resolve([{ label: '旧账号', posts: 1, authors: 1 }]); await turn();
  assert.ok(!text(f.render('DiscoveryTopics')).includes('旧账号'));
});
test('guest and author view reads show genuine zero without opening a counting ticket', async () => {
  for (const accountId of [undefined, 'author']) {
    const f = fixture('post-view-count.tsx', { viewCount: async () => 0, beginView: () => assert.fail() });
    const props = { postId: 'post', authorId: 'author', accountId };
    f.render('PostViewCount', props); const stop = f.focus(); await turn();
    assert.ok(text(f.render('PostViewCount', props)).includes('0 次浏览'));
    assert.equal(f.qualified, undefined); stop();
  }
});
test('background/blur cancel qualified view and uncertain confirm does readback, not resend', async () => {
  let reads = 0, confirms = 0;
  const f = fixture('post-view-count.tsx', { viewCount: async () => { reads++; return 7; }, beginView: async () => 'ticket', confirmView: async () => { confirms++; throw Error('uncertain'); } });
  const props = { postId: 'post', authorId: 'author', accountId: 'reader' };
  f.render('PostViewCount', props); const stop = f.focus(); await turn();
  assert.ok(f.qualified);
  f.changeVisibility('background'); assert.equal(f.stopped, 1);
  f.changeVisibility('active');
  await assert.rejects(f.qualified.confirm('ticket')); await turn();
  assert.equal(confirms, 1); assert.equal(reads, 2); stop();
});

test('home refocus keeps the snapshot without starting a native pull; manual refresh still animates', async () => {
  let resolve, first = true;
  const load = () => first ? Promise.resolve(['snapshot']) : new Promise(r => { resolve = r; });
  const f = fixture('../hooks/use-content.ts', {}, {
    '@/auth/auth-context': { useAuth: () => ({}) },
    '@/data/content-repository': { contentRepository: { listHomePosts: load } },
  });
  const render = () => f.render('useHomePosts', 'recommended');
  render();
  const leave = f.focus();
  await turn(); leave(); first = false;
  const stop = f.focus();
  await turn();
  assert.deepEqual(render().data, ['snapshot']);
  assert.equal(render().isRefreshing, true);
  assert.equal(render().isManualRefresh, false);
  resolve(['updated']); await turn();
  assert.deepEqual(render().data, ['updated']);
  render().refresh(); await turn();
  assert.equal(render().isManualRefresh, true);
  resolve(['latest']); await turn();
  assert.equal(render().isManualRefresh, false);
  stop();
});

test('only visible block identities get a UserAvatar, with explicit local fallback for a null path', async () => {
  const rows = [
    { profile_id: 'default', account_number: '0000001', avatar_path: null },
    { profile_id: 'preset', account_number: '0000002', avatar_path: 'preset/ray-v1' },
    { profile_id: 'photo', account_number: '0000003', avatar_path: 'photo/avatar.jpg' },
    { profile_id: 'hidden', account_number: null, avatar_path: null },
    { profile_id: 'legacy' },
  ];
  const f = fixture('../app/safety-history.tsx', {}, {
    '@/auth/auth-context': { useAuth: () => ({ session: { user: { id: 'owner' } } }) },
    '@/components/user-avatar': { UserAvatar: 'Avatar' }, '@/components/social-icon': {},
    '@/components/product-ui': { Screen: 'Screen', MobileTopBar: 'TopBar' }, '@/components/themed-text': { ThemedText: 'Text' },
    '@/data/messaging-repository': {}, '@/utils/post-report': {},
    '@/data/moderation-repository': { moderationRepository: { blocks: async () => rows } },
  });
  const screen = f.render('default');
  const render = () => f.render(screen.type, screen.props);
  render();
  const stop = f.focus(); await turn();
  const avatars = nodes(render()).filter(node => node.type === 'Avatar');
  assert.deepEqual(avatars.map(({ props }) => [props.profileId, props.avatarPath]), [
    ['default', ''], ['preset', 'preset/ray-v1'], ['photo', 'photo/avatar.jpg'],
  ]);
  stop();
});

test('inbox pull indicator ends on completion or blur and stays off on refocus and pin', async () => {
  const subscribe = () => () => {};
  const repo = { subscribe, inbox: async () => ({ entries: [], cursor: null }), change: async () => {} };
  const f = fixture('../hooks/use-conversation-inbox.ts', {}, {
    '@/data/conversation-repository': { conversationRepository: repo },
    '@/data/messaging-repository': { messagingRepository: { subscribe } },
    '@/data/event-group-repository': { eventGroupRepository: { subscribe } },
    '@/utils/chat-drafts': {}, '@/utils/conversation-inbox': {},
    '@/utils/direct-messaging': await import('../src/utils/direct-messaging.ts'),
    '@/utils/post-interactions': await import('../src/utils/post-interactions.ts'),
  });
  const render = () => f.render(() => f.exports.useConversationInbox('owner', 'all'));
  render();
  let stop = f.focus();
  try {
    await turn();
    render().refresh();
    assert.equal(render().isManualRefresh, true);
    await turn();
    assert.equal(render().isManualRefresh, false);
    render().refresh(); stop();
    stop = f.focus();
    assert.equal(render().isManualRefresh, false);
    await turn();
    await render().change({ action: 'pin', entry: { id: 'peer' } });
    render(); stop(); stop = f.focus();
    assert.equal(render().isManualRefresh, false);
  } finally { stop(); }
});

test('a denied follow is neutral and disabled, an uncertain follow still offers read-back', async () => {
  for (const code of ['42501', 'network']) {
    const social = fixture('../data/social-repository.ts', {}, {
      './supabase': { supabase: { rpc: async () => ({ error: { code } }) } }, '@/utils/post-save-counts': {},
    }).exports;
    const f = fixture('person-follow-button.tsx', {}, {
      '@/components/themed-text': { ThemedText: 'Text' }, '@/data/social-repository': social,
      '@/data/messaging-repository': { messagingRepository: { relationship: async () => ({ following: false, followed_by: false }) } },
      '@/utils/post-interactions': await import('../src/utils/post-interactions.ts'),
    });
    const props = { accountId: 'owner', profileId: 'peer', refreshKey: 1, name: '对方' };
    const render = () => f.render(f.exports.PersonFollowButton(props).type, props);
    render(); const stop = f.focus();
    try {
      await turn();
      nodes(render()).find(n => n.type === 'Pressable').props.onPress();
      await turn();
      const tree = render();
      assert.equal(nodes(tree).find(n => n.type === 'Pressable').props.disabled, true);
      assert.doesNotMatch(text(tree), /拉黑|黑名单/);
      if (code === '42501') {
        assert.match(text(tree), /暂时无法互动/);
        assert.doesNotMatch(text(tree), /重试|尚未确认/);
      } else assert.match(text(tree), /尚未确认.*重试/);
    } finally { stop(); }
  }
});

test('failed photo, post and comment bubbles keep the message menu separate from tap to retry', async () => {
  const id = '11111111-1111-4111-8111-111111111111';
  const fail = async () => { throw Error('offline'); };
  for (const path of ['post/' + id, 'comment/' + id + '/' + id, 'dm-image/' + id + '/' + id + '.jpg']) {
    const f = fixture('chat-message-content.tsx', {}, {
      '@/data/chat-media-repository': { chatMediaRepository: { url: fail } },
      '@/data/content-repository': { contentRepository: { getPost: fail } },
      '@/data/supabase': { supabase: { from: () => ({ select() { return this; }, eq() { return this; }, maybeSingle: fail }) } },
      '@/utils/chat-content': await import('../src/utils/chat-content.ts'),
      'react-native-safe-area-context': {},
    });
    let menus = 0;
    const bubble = f.exports.ChatMessageContent({ body: 'seaxx://' + path, mine: true, onLongPress: () => menus++ });
    const render = () => f.render(bubble.type, bubble.props);
    render(); const stop = f.focus(); await turn();
    const retry = nodes(render()).find(node => node.type === 'Pressable' && text(node).includes('重试'));
    assert.equal(typeof retry.props.onPress, 'function');
    retry.props.onLongPress();
    assert.equal(menus, 1);
    stop();
  }
});

test('unreadable preferences label the chronological feed as latest and clear the temporary switch', async () => {
  let readable = true;
  const f = fixture('../app/(tabs)/index.tsx', {}, {
    '@/auth/auth-context': { useAuth: () => ({}) },
    '@/data/supabase-storage': { authStorage: { getItem: () => readable ? null : '{' } },
    '@/utils/recommendation-preferences': await import('../src/utils/recommendation-preferences.ts'),
    '@/utils/home-swipe': await import('../src/utils/home-swipe.ts'),
    '@/components/home-region': { useHomeRegion: () => ({}) },
    '@/hooks/use-home-swipe': { useHomeSwipe: () => ({}) },
    '@/hooks/use-content': { useHomePosts: () => ({ data: [] }) },
    '@/hooks/use-home-likes': { useHomeLikes: () => ({}) },
    'react-native-safe-area-context': {}, '@/components/home-masonry': {}, '@/components/home-feed-card': {},
    '@/components/home-swipe-area': {}, '@/components/product-ui': {}, '@/components/social-icon': {}, '@/components/themed-text': {},
  });
  const home = f.exports.default();
  const render = () => f.render(home.type, home.props);
  render(); f.focus();
  nodes(render()).find(n => n.type === 'Pressable' && text(n).includes('查看更多最新发布')).props.onPress();
  readable = false; f.focus();
  const tree = render();
  assert.equal(nodes(tree).find(n => n.props?.accessibilityRole === 'tab').props.accessibilityLabel, '最新发布');
  assert.doesNotMatch(text(tree), /返回综合推荐|查看更多最新发布/);
});
