import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';
const require = createRequire(import.meta.url);
const published = { id: 'local-post', title: '测试封面', body: ' 本机\n正文 ', status: 'published', published_at: '2026-10-12', created_at: '2026-10-12', content_type: 'experience' };

function fixture(options = {}) {
  const calls = [];
  const db = {
    from(table) {
      const call = { table }; calls.push(call);
      const query = {
        select(fields, config) { call.fields = fields; call.config = config; return this; }, eq(key, value) { call.filter = { key, value }; return this; },
        not() { return this; }, order() { return this; }, limit() { return this; }, in(key, values) { call.ids = [...values]; return this; },
        then(resolve, reject) {
          const result = call.config?.head ? { count: options.counts?.[table] ?? 0, error: options.countError ?? null }
            : table === 'post_media' ? { data: options.media ?? [], error: options.mediaError ?? null }
            : table === 'saved_items' ? { data: options.saved ?? [], error: null }
            : call.fields.startsWith('id, cover_style') ? { data: options.styles ?? [], error: options.styleError ?? null }
            : { data: options.posts ?? [published], error: null };
          return Promise.resolve(result).then(resolve, reject);
        },
      };
      return query;
    },
    storage: { from(bucket) { assert.equal(bucket, 'post-media'); return { getPublicUrl(path) { return { data: { publicUrl: `https://local.invalid/${path}` } }; } }; } },
  };
  const source = readFileSync(new URL('../src/data/community-repository.ts', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(name => {
    if (name === './post-media-repository') return { postMediaRepository: { urls: async paths => new Map(paths.map(path => [path, db.storage.from('post-media').getPublicUrl(path).data.publicUrl])) } };
    if (name === './owned-posts-repository') return { ownedPostsRepository: { enabled: async () => false } };
    if (name === './social-repository') return { socialRepository: { counts: async () => undefined } };
    if (name === './supabase') return { supabase: db };
    if (name === './company-repository') return {};
    if (name === 'expo/fetch') return {};
    if (name.startsWith('@/utils/')) return require(`../src/utils/${name.slice(8)}.ts`);
    throw Error(`Unapproved dependency ${name}`);
  }, module, module.exports);
  return { repository: module.exports.communityRepository, calls };
}
test('personal published tiles use stored image and cover style in bounded batch reads', async () => {
  const { repository, calls } = fixture({ styles: [{ id: published.id, cover_style: 'note', cover_text: '独立封面文案' }], media: [{ post_id: published.id, storage_path: 'first.png', media_kind: 'image' }, { post_id: published.id, storage_path: 'second.png', media_kind: 'image' }] });
  const [post] = await repository.listMyPosts('local-owner');
  assert.equal(post.coverUrl, 'https://local.invalid/first.png');
  assert.equal(post.coverKind, 'image'); assert.equal(post.coverStyle, 'note'); assert.equal(post.bodyPreview, '本机 正文');
  assert.equal(post.coverText, '独立封面文案');
  assert.deepEqual(calls[0].filter, { key: 'author_id', value: 'local-owner' });
  assert.equal(calls.length, 3); assert.deepEqual(calls[2].ids, [published.id]);
});
test('saved tiles exclude invisible posts and use the actual public media preview', async () => {
  const { repository, calls } = fixture({ saved: [{ created_at: '2026-10-12', posts: null }, { created_at: '2026-10-12', posts: published }], media: [{ post_id: published.id, storage_path: 'video.mp4', poster_path: 'poster.jpg', media_kind: 'video' }] });
  const posts = await repository.listMySavedPosts('local-owner');
  assert.equal(posts.length, 1); assert.equal(posts[0].coverUrl, 'https://local.invalid/poster.jpg');
  assert.deepEqual(calls[0].filter, { key: 'profile_id', value: 'local-owner' });
  assert.deepEqual(calls[2].ids, [published.id]);
});
test('only confirmed no-media posts use generated covers; optional style stays compatible', async () => {
  const [post] = await fixture({ styleError: { code: '42703' } }).repository.listMyPosts('local-owner');
  assert.equal(post.coverKind, 'generated'); assert.equal(post.coverStyle, undefined); assert.equal(post.coverUnavailable, false);
});
test('media/style failures preserve the list and never invent a replacement photo/title cover', async () => {
  for (const options of [{ mediaError: { code: '42501' } }, { styleError: { code: '42501' } }, { media: [{ post_id: published.id, media_kind: 'video', storage_path: 'v.mp4', poster_path: null }] }]) {
    const [post] = await fixture(options).repository.listMyPosts('local-owner');
    assert.equal(post.id, published.id); assert.equal(post.coverUnavailable, true); assert.equal(post.coverUrl, undefined);
  }
});
test('empty personal lists do not issue media reads', async () => {
  const { repository, calls } = fixture({ posts: [] });
  assert.deepEqual(await repository.listMyPosts('local-owner'), []); assert.equal(calls.length, 1);
});

test('profile collection counts read only their two current owner-scoped collections', async () => {
  const { repository, calls } = fixture({ counts: { posts: 3, saved_items: 2 } });
  assert.deepEqual(await repository.getAccountSummary('local-owner'), { posts: 3, saves: 2 });
  assert.deepEqual(calls.map(call => call.table), ['posts', 'saved_items']);
  assert.ok(calls.every(call => call.config.head && call.config.count === 'exact' && call.filter.value === 'local-owner'));
});

test('profile collection count failures remain errors, not a successful zero', async () => {
  await assert.rejects(fixture({ countError: { message: 'count unavailable' } }).repository.getAccountSummary('local-owner'), /count unavailable/);
});
