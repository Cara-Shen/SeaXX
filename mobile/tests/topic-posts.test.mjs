import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
const require = createRequire(import.meta.url);
function fixture({ matches = [{ id: 'tagged' }], failure = false, media = [], styles = [], styleError = null, mediaError = null, styleGate } = {}) {
  const calls = [], module = { exports: {} };
  const db = { from(table) { const call = { table }; calls.push(call); return {
    select(fields) { call.fields = fields; return this; }, eq(key, value) { call.eq = { key, value }; return this; },
    ilike(key, value) { call.ilike = { key, value }; return this; }, order() { call.ordered = true; return this; }, limit(value) { call.limit = value; return this; }, in(key, value) { call.ids = value; return this; },
    then(resolve, reject) {
      call.started = true;
      const result = call.fields === 'id, post_tags!inner(tags!inner(label))' ? { data: matches, error: failure ? { code: '42501' } : null }
        : table === 'post_media' ? { data: media, error: mediaError }
        : call.fields.startsWith('id, cover_style') ? { data: styles, error: styleError }
        : { data: [{ id: 'tagged', status: 'published', title: '已关联标签', body: '正文', updated_at: '2026-10-12', profiles: { display_name: 'xx' }, post_tags: [{ tags: { label: '测试_标签' } }] }], error: null };
      return (call.fields.startsWith('id, cover_style') && styleGate ? styleGate.then(() => result) : Promise.resolve(result)).then(resolve, reject);
    },
  }; }, storage: { from: () => ({ getPublicUrl: path => ({ data: { publicUrl: `https://fixture.invalid/${path}` } }) }) } };
  const compiled = ts.transpileModule(readFileSync(new URL('../src/data/content-repository.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', compiled)(name => {
    if (name === './post-media-repository') return { postMediaRepository: { urls: async paths => new Map(paths.map(path => [path, db.storage.from('post-media').getPublicUrl(path).data.publicUrl])) } };
    if (name === './supabase') return { hasSupabaseConfig: true, supabase: db };
    if (name === './fixtures') return { people: [], posts: [], resources: [] };
    if (name === './recommendation-repository') return { recommendationRepository: { postIds: async () => null } };
    if (name === './social-repository') return { socialRepository: { counts: async () => new Map([['tagged', 2]]) } };
    if (name.startsWith('@/utils/')) return require('../src/utils/' + name.slice(8) + '.ts');
    throw Error('Unexpected dependency: ' + name);
  }, module, module.exports);
  return { repository: module.exports.contentRepository, calls };
}
test('topic collections filter actual published tag associations before limiting and retain complete presentation', async () => {
  const { repository, calls } = fixture();
  const [post] = await repository.listTopicPosts('＃测试_标签');
  assert.deepEqual(calls[0].eq, { key: 'status', value: 'published' });
  assert.deepEqual(calls[0].ilike, { key: 'post_tags.tags.label', value: '测试\\_标签' });
  assert.equal(calls[0].limit, 30); assert.deepEqual(calls[1].ids, ['tagged']);
  assert.equal(post.likeCount, 2); assert.equal(post.coverKind, 'generated'); assert.deepEqual(post.tags, ['测试_标签']);
});
test('an empty or failed topic lookup never falls back to unrelated keyword/general-feed content', async () => {
  const empty = fixture({ matches: [] }); assert.deepEqual(await empty.repository.listTopicPosts('空话题'), []); assert.equal(empty.calls.length, 1);
  await assert.rejects(fixture({ failure: true }).repository.listTopicPosts('失败话题'), /读取失败/);
});
test('public cover presentation reads existing stored dimensions in the same bounded media query', async () => {
  const { repository, calls } = fixture({ media: [{ post_id: 'tagged', storage_path: 'portrait.jpg', media_kind: 'image', width: 1200, height: 1600 }] });
  const [post] = await repository.listTopicPosts('测试');
  assert.equal(post.coverWidth, 1200); assert.equal(post.coverHeight, 1600);
  assert.equal(post.coverUrl, 'https://fixture.invalid/portrait.jpg');
  assert.ok(calls.find(call => call.table === 'post_media').fields.includes('width, height'));
});

test('public cover style and media reads start together, without waiting on a slow style response', async () => {
  let release;
  const styleGate = new Promise(resolve => { release = resolve; });
  const { repository, calls } = fixture({ styleGate });
  const pending = repository.listTopicPosts('测试');
  try {
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(calls.find(call => call.fields.startsWith('id, cover_style'))?.started, true);
    assert.equal(calls.find(call => call.table === 'post_media')?.started, true);
    assert.equal(calls.filter(call => call.table === 'post_media').length, 1);
  } finally { release(); }
  assert.equal((await pending)[0].likeCount, 2);
});

test('missing optional style columns keep actual public image metadata and legacy readability', async () => {
  for (const code of ['42703', 'PGRST204']) {
    const { repository } = fixture({ styleError: { code }, media: [{ post_id: 'tagged', storage_path: 'photo.jpg', media_kind: 'image', width: 800, height: 600 }] });
    const [post] = await repository.listTopicPosts('测试');
    assert.equal(post.coverStyle, undefined);
    assert.equal(post.coverKind, 'image');
    assert.equal(post.coverUrl, 'https://fixture.invalid/photo.jpg');
  }
});

test('missing legacy media capability keeps the fetched post and its confirmed cover style', async () => {
  for (const code of ['42P01', 'PGRST205']) {
    const { repository } = fixture({ mediaError: { code }, styles: [{ id: 'tagged', cover_style: 'note' }] });
    const [post] = await repository.listTopicPosts('测试');
    assert.equal(post.title, '已关联标签'); assert.equal(post.coverStyle, 'note');
    assert.equal(post.coverUrl, undefined);
  }
});

test('parallel cover reads never hide permission or transport failures as successful empty media', async () => {
  for (const options of [{ styleError: { code: '42501', message: 'style denied' } }, { mediaError: { code: '42501', message: 'media denied' } }]) {
    await assert.rejects(fixture(options).repository.listTopicPosts('测试'), /denied/);
  }
});

test('batched media keeps the first stored preview, total count and video metadata', async () => {
  const { repository, calls } = fixture({ media: [
    { post_id: 'tagged', storage_path: 'video.mp4', poster_path: 'poster.jpg', media_kind: 'video', duration_ms: 65000, width: 800, height: 600 },
    { post_id: 'tagged', storage_path: 'second.jpg', media_kind: 'image' },
  ] });
  const [post] = await repository.listTopicPosts('测试');
  assert.equal(post.coverUrl, 'https://fixture.invalid/poster.jpg');
  assert.equal(post.coverKind, 'video'); assert.equal(post.mediaCount, 2); assert.equal(post.durationLabel, '1:05');
  assert.equal(calls.find(call => call.table === 'post_media').ordered, true);
});
