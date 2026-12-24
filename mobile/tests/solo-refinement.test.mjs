import { eventDateBadge } from '../src/utils/event-time.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import * as React from 'react';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { eventLinks, registrationDeadline, localEventTime, prepareEventDetails } from '../src/utils/event-discovery.ts';
import { splitPlace, withPlace } from '../src/utils/post-place.ts';
import { coverStyles, coverTypography, prepareCoverText } from '../src/utils/cover-style.ts';
import { Brand, Night, byScheme } from '../src/constants/brand.ts';
import { registerAccount } from '../src/auth/registration.ts';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
function load(file, mocks) {
  const module = { exports: {} };
  const code = ts.transpileModule(read('src/' + file), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  }}).outputText;
  new Function('require','module','exports', code)(id => {
    assert.ok(id in mocks, 'unexpected dependency ' + id);
    return mocks[id];
  }, module, module.exports);
  return module.exports;
}

test('event footer prioritizes registration and leaves only a distinct meeting link on the ticket', () => {
  const content = ({ children }) => children;
  const { EventLinks } = load('components/event-links.tsx', {
    react: React, 'react/jsx-runtime': jsx,
    'react-native': { View: content, Pressable: content, Platform: { OS: 'ios' }, StyleSheet: { create: s => s, flatten: s => s } },
    '@/hooks/use-theme': { useTheme: () => Brand },
    '@/utils/event-discovery': { eventLinks, registrationDeadline },
    './themed-text': { ThemedText: content },
    './external-link': { ExternalLink: ({ href, children }) => jsx.jsx('a', { href, children }) },
  });
  const event = { startsAt: '2099-01-01T12:00:00Z', format: 'hybrid', onlineUrl: 'https://meet.example', registrationUrl: 'https://signup.example/form' };
  const render = (primary, changes = {}) => renderToStaticMarkup(jsx.jsx(EventLinks, { primary, event: { ...event, ...changes } }));
  assert.match(render(true), /href="https:\/\/signup.example\/form".*前往报名.*signup.example/);
  assert.doesNotMatch(render(true), /meet.example/);
  assert.match(render(false), /线上参与链接.*meet.example/);
  assert.doesNotMatch(render(false), /signup.example/);
  const shared = { registrationUrl: event.onlineUrl + '/' };
  assert.equal(render(false, shared), '');
  assert.match(render(true, shared), /前往报名.*meet.example/);
  assert.match(render(true, { registrationUrl: 'javascript:void(0)' }), /线上参与.*meet.example/);
  assert.equal(render(true, { format: 'in_person', registrationUrl: '' }), '');
  const started = { startsAt: '2020-01-01T12:00:00Z' };
  assert.equal(render(true, { ...started, format: 'in_person', endsAt: '2020-01-01T13:00:00Z' }), '报名已截止');
  assert.match(render(true, { ...started, endsAt: event.startsAt }), /前往报名/);
  assert.match(render(true, started), /报名已截止/);
  assert.doesNotMatch(render(true, started), /前往报名|signup.example/);
  assert.equal(render(true, { cancelled: true }), '');
  assert.equal(render(false, { cancelled: true }), '');
  assert.match(render(true, { ...started, ...shared }), /线上参与.*meet.example/);
  assert.equal(render(false, started), '');
});

test('event start rolls past while composing, unchanged historical edits retain the original instant', () => {
  const instant = new Date(2026, 11, 14, 12).getTime();
  const original = { startsAt: new Date(instant).toISOString(), timezone: 'UTC', wall: localEventTime(new Date(instant).toISOString()) };
  const input = { startsAt: original.wall, format: 'in_person', locationName: 'LA' };
  assert.ok(prepareEventDetails(input, instant).data);
  assert.match(prepareEventDetails(input, instant + 1).errors.startsAt, /早于/);
  assert.equal(prepareEventDetails(input, instant + 1, original).data.timezone, 'UTC');
  assert.equal(prepareEventDetails({ ...input, startsAt: localEventTime(new Date(instant - 60000).toISOString()) }, instant, original).data, null);
});

test('the owner can move an already started event to the future but never to another past time', () => {
  const now = new Date(2026, 11, 14, 12).getTime();
  const wall = offset => localEventTime(new Date(now + offset).toISOString());
  const original = { startsAt: new Date(now - 3600000).toISOString(), timezone: 'UTC', wall: wall(-3600000) };
  const input = { startsAt: wall(3600000), format: 'online' };
  assert.equal(Date.parse(prepareEventDetails(input, now, original).data.startsAt), now + 3600000);
  assert.match(prepareEventDetails({ ...input, startsAt: wall(-60000) }, now, original).errors.startsAt, /早于/);
  assert.match(prepareEventDetails(input, now + 3600001, original).errors.startsAt, /早于/);
});

test('a catalog place round trips separately without splitting the last word or consuming hand-written pins', () => {
  const body = 'test post\n📍 自己写的地点\n#标签';
  const first = splitPlace(withPlace(body, 'los-angeles'));
  assert.equal(first.city.id, 'los-angeles');
  assert.equal(first.body, body);
  assert.equal(withPlace(first.body), body);
  assert.equal(splitPlace(body).body, body);
  const middle = withPlace('test pos', 'los-angeles') + '\nt';
  assert.equal(splitPlace(middle).body, middle);
});

test('every cover style shrinks for long text without treating 20 as a cutoff', () => {
  const long = '字'.repeat(80);
  assert.equal(prepareCoverText(long), long);
  for (const style of coverStyles) {
    const large = coverTypography('短标题', 180, style.id, 160);
    const small = coverTypography(long, 180, style.id, 160);
    assert.ok(small.fontSize > 0 && small.fontSize < large.fontSize);
    assert.ok(small.lineHeight * 6 <= 160);
  }
});

test('system appearance retains light tokens and separates night foreground and surface colors', () => {
  const colors = byScheme(night => ({ text: night?.ink ?? Brand.ink, background: night?.surface ?? Brand.white }));
  assert.deepEqual(colors.light, { text: Brand.ink, background: Brand.white });
  assert.deepEqual(colors.dark, { text: Night.ink, background: Night.surface });
  assert.equal(JSON.parse(read('app.json')).expo.userInterfaceStyle, 'automatic');
});

test('registration preview stays out of Auth and only appears for the same verified session until cleared', async () => {
  const state = [];
  let cursor, watch, signup;
  const auth = {
    signUp: async input => { signup = input; return { data: { user: { id: 'member' }, session: null }, error: null }; },
    onAuthStateChange: callback => { watch = callback; return { data: {} }; },
  };
  const { AuthProvider } = load('auth/auth-context.tsx', {
    '@/utils/chat-drafts': { clearChatDrafts() {} },
    react: {
      createContext: () => ({}), useMemo: fn => fn(), useEffect: fn => { if (!watch) fn(); },
      useState(initial) {
        const i = cursor++;
        if (!(i in state)) state[i] = initial;
        return [state[i], value => { state[i] = typeof value === 'function' ? value(state[i]) : value; }];
      },
    },
    'react/jsx-runtime': { jsx: (_, props) => props.value }, 'react-native': { Platform: { OS: 'web' } },
    '@/data/supabase': { supabase: { auth, rpc: async () => ({ data: true }) } },
    '@/data/post-media-repository': { postMediaRepository: { resetViewer() {} } },
    '@/utils/profile-avatar': { profileAvatarCache: { invalidate() {} } },
    '@/auth/session-bootstrap': { createSessionBootstrap: observe => ({ active: true, load() {}, observe }) },
    '@/auth/password-recovery': { createPasswordRecovery: () => null },
    '@/auth/registration': { registerAccount }, '@/auth/credentials': {},
  });
  const render = () => { cursor = 0; return AuthProvider({}); };
  const photo = { uri: 'file:///local-only.jpg' };
  const choose = () => render().signUp('', 'member@example.invalid', 'fixture-password', 'ray-v1', undefined, photo);
  const signIn = (id, verified = true) => watch('SIGNED_IN', { user: { id, email_confirmed_at: verified ? 'confirmed' : null } });
  await choose();
  assert.ok(!JSON.stringify(signup).includes(photo.uri));
  assert.equal(render().registrationPhoto, undefined);
  signIn('member', false);
  assert.equal(render().registrationPhoto, undefined);
  signIn('member');
  assert.equal(render().registrationPhoto, photo);
  signIn('someone-else');
  assert.equal(render().registrationPhoto, undefined);
  signIn('member');
  assert.equal(render().registrationPhoto, undefined);
  await choose();
  render().clearRegistrationPhoto();
  assert.equal(render().registrationPhoto, undefined);
  await choose();
  watch('SIGNED_OUT', null);
  signIn('member');
  assert.equal(render().registrationPhoto, undefined);
});

test('mail landing page removes credentials and reports errors without printing tokens', () => {
  const script = read('public/email-confirmed.html').split('<script>')[1].split('</script>')[0];
  for (const [hash, expected] of [['#type=signup&access_token=secret', '邮箱已验证'], ['#error=denied', '验证链接已失效或无法使用']]) {
    const fields = { guide: {}, result: {} };
    let cleaned;
    runInNewContext(script, { URLSearchParams, location: { pathname: '/email-confirmed.html', hash, search: '?code=secret' },
      history: { replaceState: (_, __, path) => { cleaned = path; } }, document: { getElementById: id => fields[id] } });
    assert.equal(cleaned, '/email-confirmed.html');
    assert.equal(fields.result.textContent, expected);
    assert.ok(!JSON.stringify(fields).includes('secret'));
  }
});

test('image cache keys survive refreshed signatures only within an authorized viewing session', async () => {
  let n = 0;
  const bucket = { createSignedUrls: async paths => ({ data: paths.map(path => ({ path, signedUrl: 'signed-' + (++n) })) }) };
  const { postMediaRepository: repo } = load('data/post-media-repository.ts', {
    './supabase': { supabase: { storage: { from: () => bucket }, rpc: () => ({ retry: () => ({ abortSignal: () => ({ data: 'signed-post-media-v1' }) }) }) } },
    '@/utils/request-once': { requestOnce: fn => fn() },
  });
  const sign = async () => (await repo.urls(['path'])).get('path');
  const first = await sign(), second = await sign();
  assert.notEqual(first, second);
  const key = repo.source(first).cacheKey;
  assert.ok(key);
  assert.equal(key, repo.source(second).cacheKey);
  repo.resetViewer();
  assert.equal(repo.source(first), first);
  assert.notEqual(key, repo.source(await sign()).cacheKey);
});

test('ticket date matches the event timezone on opposite sides of midnight', () => {
  const startsAt = '2027-01-01T01:30:00Z';
  assert.deepEqual(eventDateBadge({ startsAt, timezone: 'America/Los_Angeles' }), { month: '12', day: '31' });
  assert.deepEqual(eventDateBadge({ startsAt, timezone: 'Asia/Shanghai' }), { month: '1', day: '01' });
  assert.equal(eventDateBadge({ startsAt: 'invalid', timezone: 'UTC' }), null);
});
