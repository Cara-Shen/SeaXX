import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
const require = createRequire(import.meta.url);
const theme = { background: '#F8FAFA', backgroundElement: '#FFFFFF', primary: '#58C9D5', primaryStrong: '#126B78', text: '#142F35', textSecondary: '#526E73', border: '#DDE8E9', error: '#BE3A42' };

// Actual component functions/elements with an explicit hook-state runner.
// Native input/image/transport are simulated, not live Web or iPhone acceptance.
function fixture(file, overrides = {}) {
  const slots = [], effects = []; let cursor = 0;
  const hooks = {
    useState(initial) { const index = cursor++; if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial; return [slots[index], value => { slots[index] = typeof value === 'function' ? value(slots[index]) : value; }]; },
    useRef(initial) { return hooks.useState(() => ({ current: initial }))[0]; }, useEffect(callback) { effects.push(callback); }, useCallback(callback) { return callback; },
  };
  const dependency = id => {
    if (id === '@/data/post-media-repository') return { postMediaRepository: { source: uri => uri, path: () => null, renew: async uri => uri } };
    if (id in overrides) return overrides[id];
    if (id === 'react') return hooks;
    if (id === 'react/jsx-runtime') return require(id);
    if (id === '@/constants/policies') return require('../src/constants/policies.ts');
    if (id === '@/components/policy-links') return { PolicyLinks: 'PolicyLinks' };
    if (id === '@/constants/brand') return require('../src/constants/brand.ts');
    if (id === '@/constants/theme') return { Fonts: {}, Radius: {}, Spacing: { two: 8, three: 16, four: 20 }, MaxContentWidth: 600 };
    if (id === '@/hooks/use-theme') return { useTheme: () => theme };
    if (id === 'react-native') return { View: 'View', Text: 'Text', TextInput: 'TextInput', Pressable: 'Pressable', ScrollView: 'ScrollView', KeyboardAvoidingView: 'KeyboardAvoidingView', Platform: { OS: 'web' }, ActivityIndicator: 'ActivityIndicator', useColorScheme: () => 'light', StyleSheet: { create: x => x, absoluteFill: {}, hairlineWidth: 1 } };
    if (id === 'expo-constants') return { default: { expoConfig: {} } };
    if (id === 'expo-image') return { Image: 'Image' };
    if (id === 'expo-router') return { router: { canGoBack: () => false, replace() {}, push() {} }, Link: 'Link' };
    if (id === 'react-native-safe-area-context') return { SafeAreaProvider: 'SafeAreaProvider', SafeAreaView: 'SafeAreaView' };
    if (id.endsWith('themed-text')) return { ThemedText: 'Text' };
    if (id.endsWith('social-icon')) return { SocialIcon: 'SocialIcon' };
    if (id.endsWith('fish-avatar')) return { FishAvatar: 'FishAvatar' };
    if (id.endsWith('user-avatar')) return { UserAvatar: 'UserAvatar' };
    if (id.endsWith('generated-post-cover')) return { GeneratedPostCover: 'GeneratedPostCover' };
    if (id === '@/components/product-ui' || id === './product-ui') return { MobileTopBar: 'MobileTopBar', EmptyState: 'EmptyState', PageHeader: 'PageHeader', PrimaryButton: 'PrimaryButton', Screen: 'Screen', ActionNotice: 'ActionNotice', LoadingState: 'LoadingState' };
    if (id === '@/components/auth-screen') return { AuthInputField: 'AuthInputField', AuthTextAction: 'AuthTextAction', PasswordField: 'PasswordField' };
    if (id === '@/components/fish-avatar') return { FishAvatar: 'FishAvatar' };
    if (id === '@/data/supabase-storage') return { authStorage: { getItem: () => null } };
    if (id === '@/components/registration-photo') return { RegistrationPhoto: 'RegistrationPhoto' };
    if (id === '@/components/avatar-preset-picker') return { AvatarPresetPicker: 'AvatarPresetPicker' };
    if (id === '@/data/avatar-repository') return { avatarRepository: { presetsEnabled: async () => true } };
    if (id.startsWith('@/utils/')) return require(`../src/utils/${id.slice(8)}.ts`);
    if (id === '@/auth/credentials') return require('../src/auth/credentials.ts');
    throw Error('Unexpected boundary ' + id);
  };
  const source = ts.transpileModule(readFileSync(new URL('../src/' + file, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const module = { exports: {} }; new Function('require', 'module', 'exports', source)(dependency, module, module.exports);
  return { exports: module.exports, effects, render(component, props = {}) { cursor = 0; return component(props); } };
}
function nodes(element) { return !element || typeof element !== 'object' ? [] : [element, ...[element.props?.children].flat(Infinity).flatMap(nodes)]; }
const find = (element, type) => nodes(element).find(node => node.type === type);

const modalNative = {
  Modal: 'Modal', View: 'View', Pressable: 'Pressable', ScrollView: 'ScrollView',
  TextInput: 'TextInput', KeyboardAvoidingView: 'KeyboardAvoidingView', Platform: { OS: 'ios' },
  StyleSheet: { create: styles => styles, hairlineWidth: 1 }, useColorScheme: () => 'dark',
};

test('quiet pages retain white in light mode and follow the dark canvas when switched', () => {
  let dark = false;
  const f = fixture('components/product-ui.tsx', {
    'react-native': { ...modalNative, useColorScheme: () => dark ? 'dark' : 'light' },
    '@/hooks/use-theme': { useTheme: () => dark ? { ...theme, background: '#0F171E' } : theme },
  });
  const background = () => f.render(f.exports.Screen, { quiet: true }).props.style.backgroundColor;
  assert.equal(background(), '#FFFFFF');
  dark = true;
  assert.equal(background(), '#0F171E');
});

test('about and all three policy screens own their modal safe area and close via the top bar', () => {
  for (const file of ['app/settings.tsx', 'components/policy-links.tsx']) {
    const f = fixture(file, {
      'react-native': modalNative, '@/data/admin-repository': { adminRepository: {} },
      '@/hooks/use-moderation-read': { useModerationRead: () => ({}) },
      '@/auth/auth-context': { useAuth: () => ({ session: null }) },
      '@/components/recommendation-preferences': { RecommendationPreferences: 'Preferences' },
    });
    const about = file === 'app/settings.tsx';
    const render = () => f.render(about ? f.exports.default().type : f.exports.PolicyLinks);
    for (const title of about ? ['关于 SeaXX'] : ['社区规则', '用户协议', '隐私政策']) {
      nodes(render()).find(n => n.type === 'Pressable' && find(n, 'Text')?.props.children === title).props.onPress();
      const modal = find(render(), 'Modal');
      assert.equal(modal.props.visible, true);
      assert.equal(modal.props.children.type, 'SafeAreaProvider');
      const bar = find(find(modal, 'SafeAreaView'), 'MobileTopBar');
      assert.equal(bar.props.title, title);
      bar.props.onBack();
      assert.ok(!find(render(), 'Modal')?.props.visible);
    }
  }
});

test('calendar header and each of six weeks stay on seven equal columns across year boundary', () => {
  const f = fixture('components/event-time-picker.tsx', { 'react-native': modalNative });
  const render = () => f.render(f.exports.EventTimePicker, { value: '2099-12-15 16:30' });
  for (const date of ['2099-12-15', '2100-01-01', '2100-02-01']) {
    const tree = render();
    const rows = nodes(tree).filter(n => n.type === 'View' && n.props.style?.flexDirection === 'row' && n.props.children?.length === 7);
    assert.equal(rows.length, 7);
    for (const row of rows) {
      assert.notEqual(row.props.style.flexWrap, 'wrap');
      for (const child of row.props.children) assert.equal([child.props.style].flat()[0].flex, 1);
    }
    const col = (new Date(date).getUTCDay() + 6) % 7;
    assert.ok(rows.slice(1).some(row => row.props.children[col].props.accessibilityLabel === date));
    nodes(tree).find(n => n.props?.accessibilityLabel === '下个月').props.onPress();
  }
});

test('password starts masked; toggles without replacing value/change handler or input identity', () => {
  const f = fixture('components/auth-screen.tsx'); let edited;
  const props = { value: 'synthetic-password', onChangeText: value => edited = value };
  let tree = f.render(f.exports.PasswordField, props);
  const original = find(tree, 'TextInput'); assert.equal(original.props.secureTextEntry, true);
  const button = find(tree, 'Pressable'); assert.equal(button.props.accessibilityLabel, '显示密码');
  assert.ok(button.props.style({ pressed: false })[0].minWidth >= 44); button.props.onPress();
  tree = f.render(f.exports.PasswordField, props);
  const visible = find(tree, 'TextInput'); assert.equal(visible.props.secureTextEntry, false);
  assert.equal(visible.key, original.key); assert.equal(visible.props.value, props.value); assert.equal(visible.props.onChangeText, props.onChangeText);
  visible.props.onChangeText('edited'); assert.equal(edited, 'edited');
  assert.equal(find(tree, 'Pressable').props.accessibilityLabel, '隐藏密码');
  find(tree, 'Pressable').props.onPress(); assert.equal(find(f.render(f.exports.PasswordField, props), 'TextInput').props.secureTextEntry, true);
});
test('password visibility control reports disabled while credentials are submitting', () => {
  const f = fixture('components/auth-screen.tsx'); const tree = f.render(f.exports.PasswordField, { value: 'retained', editable: false });
  assert.equal(find(tree, 'TextInput').props.editable, false); assert.equal(find(tree, 'Pressable').props.disabled, true);
});
test('image error has a deliberate isolated retry and restores ready state without navigation', () => {
  const f = fixture('components/product-ui.tsx'); let retries = 0, loaded;
  const props = { uri: 'synthetic-only', label: '测试图片', onRetry: () => retries++, onLoad: (w,h) => loaded = [w,h] };
  const attempt = f.exports.ContentImage(props).type;
  let tree = f.render(attempt, props); assert.ok(nodes(tree).some(node => node.props.children === '图片加载中…'));
  find(tree, 'Image').props.onError(); tree = f.render(attempt, props);
  const retry = find(tree, 'Pressable'); let stopped = false;
  assert.equal(retry.props.accessibilityLabel, '重试加载图片'); retry.props.onPress({ stopPropagation: () => stopped = true });
  assert.equal(stopped, true); assert.equal(retries, 1);
  tree = f.render(attempt, props); assert.equal(find(tree, 'Image').props.cachePolicy, 'none');
  find(tree, 'Image').props.onLoad({ source: { width: 400, height: 600 } }); tree = f.render(attempt, props);
  assert.deepEqual(loaded, [400,600]); assert.equal(find(tree, 'Pressable'), undefined);
  assert.notEqual(f.exports.ContentImage(props).key, f.exports.ContentImage({ ...props, uri: 'different-image' }).key);
});
test('image that never loads stops presenting a perpetual loading placeholder', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const f = fixture('components/product-ui.tsx');
  const props = { uri: 'never-loads', label: '本机合成图片' }, component = f.exports.ContentImage(props).type;
  f.render(component, props); const cleanup = f.effects.at(-1)(); t.mock.timers.tick(20_000);
  const tree = f.render(component, props); assert.equal(find(tree, 'Pressable').props.accessibilityLabel, '重试加载图片'); cleanup();
});
test('login is white-first; failed sign-in retains credentials and single-flight prevents duplicate submission', async () => {
  let calls = 0, settle;
  const request = new Promise(resolve => settle = resolve);
  const f = fixture('app/sign-in.tsx', { '@/auth/auth-context': { useAuth: () => ({ isConfigured: true, signIn: async () => { calls++; return request; }, signUp: assert.fail }) } });
  const render = () => f.render(f.exports.default);
  let tree = render(); assert.equal(find(tree, 'SafeAreaView').props.style.backgroundColor, '#FFFFFF');
  assert.equal(find(tree, 'Screen'), undefined); assert.equal(find(tree, 'MobileTopBar').props.title, '登录');
  nodes(tree).find(node => node.props.label === '邮箱').props.onChangeText('person@example.invalid');
  find(tree, 'PasswordField').props.onChangeText('synthetic-password'); tree = render();
  const submit = find(tree, 'PrimaryButton').props.onPress;
  const pending = submit(); await submit(); tree = render();
  assert.equal(calls, 1); assert.equal(find(tree, 'PrimaryButton').props.busy, true);
  assert.equal(find(tree, 'PrimaryButton').props.label, '正在登录…');
  settle({ error: '登录失败，请重试。' }); await pending; tree = render();
  assert.equal(find(tree, 'PrimaryButton').props.busy, false);
  assert.equal(find(tree, 'PasswordField').props.value, 'synthetic-password');
  assert.equal(nodes(tree).find(node => node.props.label === '邮箱').props.value, 'person@example.invalid');
  assert.equal(find(tree, 'ActionNotice').props.tone, 'error');
});

test('password clear is explicit, retains the eye state and locks with submission', () => {
  const f = fixture('components/auth-screen.tsx'); let next = 'initial';
  const render = props => f.render(f.exports.PasswordField, props);
  const props = { value: ' password ', onChangeText: value => next = value };
  let tree = render(props);
  const clear = nodes(tree).find(node => typeof node.type === 'function' && node.props.label === '密码');
  assert.ok(clear); clear.props.onPress(); assert.equal(next, '');
  assert.equal(find(tree, 'TextInput').props.value, ' password ');
  assert.equal(nodes(render({ value: '', onChangeText: props.onChangeText })).filter(node => typeof node.type === 'function' && node.props.label === '密码').length, 0);
  tree = render({ ...props, editable: false });
  assert.equal(nodes(tree).find(node => typeof node.type === 'function' && node.props.label === '密码').props.disabled, true);
});

test('account input clear uses the controlled handler, and iOS credential inputs request ASCII without uppercasing', () => {
  const f = fixture('components/auth-screen.tsx', { 'react-native': { View: 'View', TextInput: 'TextInput', Pressable: 'Pressable', ScrollView: 'ScrollView', KeyboardAvoidingView: 'KeyboardAvoidingView', Platform: { OS: 'ios' }, useColorScheme: () => 'light', StyleSheet: { create: value => value } } });
  let next;
  const tree = f.render(f.exports.AuthInputField, { label: '邮箱', value: 'wrong@example.invalid', onChangeText: value => next = value });
  nodes(tree).find(node => typeof node.type === 'function' && node.props.label === '邮箱').props.onPress();
  assert.equal(next, ''); assert.equal(find(tree, 'TextInput').props.autoCapitalize, 'none');
  const passwordFixture = fixture('components/auth-screen.tsx', { 'react-native': { View: 'View', TextInput: 'TextInput', Pressable: 'Pressable', Platform: { OS: 'ios' }, useColorScheme: () => 'light', StyleSheet: { create: value => value } } });
  const password = passwordFixture.render(passwordFixture.exports.PasswordField, { value: 'retained', onChangeText() {} });
  assert.equal(find(password, 'TextInput').props.keyboardType, 'ascii-capable');
});

test('a confirmed session remount exits sign-in once without painting another form or redirecting to avatar setup', () => {
  for (const requested of [false, true]) {
    const routes = [];
    const session = { user: { id: 'local-owner', user_metadata: { avatar_setup_requested: requested } } };
    const f = fixture('app/sign-in.tsx', {
      '@/auth/auth-context': { useAuth: () => ({ isConfigured: true, isLoading: false, session }) },
      'expo-router': { router: { canGoBack: () => false, replace: path => routes.push(path) } },
    });
    const tree = f.render(f.exports.default);
    assert.equal(find(tree, 'PasswordField'), undefined); assert.equal(find(tree, 'LoadingState').props.label, '正在进入账户…');
    for (const effect of f.effects) effect();
    assert.deepEqual(routes, ['/profile']);
    for (const effect of f.effects) effect();
    assert.equal(routes.length, 1);
  }
});
test('registration confirmation is a success notice rather than a red failure', async () => {
  const f = fixture('app/sign-in.tsx', { '@/auth/auth-context': { useAuth: () => ({ isConfigured: true, signIn: assert.fail, signUp: async () => ({ error: null, needsEmailConfirmation: true }) }) } });
  const render = () => f.render(f.exports.default);
  let tree = render(); nodes(tree).filter(node => node.type === 'Pressable').at(-1).props.onPress(); tree = render();
  nodes(tree).find(node => node.props.label === '邮箱').props.onChangeText('person@example.invalid');
  find(tree, 'PasswordField').props.onChangeText('synthetic-password'); tree = render();
  assert.equal(find(tree, 'PrimaryButton').props.disabled, true);
  nodes(tree).find(node => node.props.accessibilityRole === 'checkbox').props.onPress(); tree = render();
  await find(tree, 'PrimaryButton').props.onPress(); tree = render();
  assert.equal(find(tree, 'ActionNotice').props.tone, 'success'); assert.match(find(tree, 'ActionNotice').props.message, /注册成功/);
});

function policyGateFixture(membership, submit = assert.fail) {
  const f = fixture('components/policy-gate.tsx', {
    'expo-router': { usePathname: () => '/' },
    'react-native': { Modal: 'Modal', View: 'View', ScrollView: 'ScrollView', AppState: { addEventListener: () => ({ remove() {} }) } },
    'react-native-safe-area-context': { SafeAreaProvider: 'SafeAreaProvider', SafeAreaView: 'SafeAreaView' },
    './policy-links': { PolicyLinks: 'PolicyLinks' },
    './product-ui': { PrimaryButton: 'PrimaryButton', ActionNotice: 'ActionNotice', LoadingState: 'LoadingState' },
    '@/data/moderation-repository': { moderationRepository: { membership }, moderationRpc: submit },
  });
  const render = () => f.render(f.exports.PolicyGate);
  return { render, async read() {
    render();
    f.effects.at(-1)();
    await new Promise(resolve => setImmediate(resolve));
    return render();
  } };
}

test('an unconfirmed policy read leaves the app open at startup and after a failed refresh', async () => {
  for (const reason of [new Error('offline'), { code: 'PGRST202' }]) {
    let fail = true;
    const gate = policyGateFixture(async () => {
      if (fail) throw reason;
      return { status: 'active', accepted: false };
    });
    assert.equal(gate.render(), null);
    assert.equal(await gate.read(), null);
    fail = false;
    assert.ok(find(await gate.read(), 'Modal'));
    fail = true;
    assert.equal(await gate.read(), null);
  }
});

test('explicitly unaccepted policies open the modal and a failed submission can be retried there', async () => {
  let attempts = 0;
  const gate = policyGateFixture(async () => ({ status: 'active', accepted: false }), async () => {
    if (++attempts === 1) throw Error('offline');
  });
  const acceptButton = tree => nodes(tree).find(node => node.props.label === '同意并继续');
  await acceptButton(await gate.read()).props.onPress();
  const retry = gate.render();
  assert.ok(find(retry, 'Modal'));
  assert.ok(find(retry, 'ActionNotice'));
  await acceptButton(retry).props.onPress();
  assert.equal(gate.render(), null);
});

test('inactive membership opens the suspension notice even with accepted policies', async () => {
  const gate = policyGateFixture(async () => ({ status: 'inactive', accepted: true }));
  const tree = await gate.read();
  assert.ok(find(tree, 'Modal'));
  assert.ok(nodes(tree).some(node => node.props.children === '账号已因违规被暂停'));
});

test('accepted policies on an active account leave the app open', async () => {
  const gate = policyGateFixture(async () => ({ status: 'active', accepted: true }));
  assert.equal(await gate.read(), null);
});

test('blocked profiles fall back only on a missing RPC, never after a permission denial', async () => {
  const calls = [];
  let code = 'PGRST202';
  const legacyRow = { profile_id: 'blocked', display_name: '测试' };
  const { moderationRepository } = fixture('data/moderation-repository.ts', {
    './supabase': { supabase: { rpc(name) { calls.push(name); return name; } } },
    '@/utils/messaging-request': { runMessagingRequest: async name => name === 'read_my_blocks'
      ? { data: [legacyRow] } : { error: { code } } },
  }).exports;
  assert.deepEqual(await moderationRepository.blocks(), [legacyRow]);
  assert.deepEqual(calls, ['read_my_block_details', 'read_my_blocks']);
  calls.length = 0;
  code = '42501';
  await assert.rejects(moderationRepository.blocks(), /读取失败/);
  assert.deepEqual(calls, ['read_my_block_details']);
});
