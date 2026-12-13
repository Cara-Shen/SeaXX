import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { defaultPostSearch } from '../src/utils/search-options.ts';
const require = createRequire(import.meta.url), id = '10000000-0000-4000-8000-000000000001';
function fixture(response, posts = []) {
  const calls = [], db = {
    async rpc(name, params) { calls.push({ name, params }); return response; },
    from(table) { const call = { table }; calls.push(call); return { select(fields) { call.fields = fields; return this; }, eq() { return this; }, in() { return this; }, order() { return this; }, then(resolve, reject) { return Promise.resolve({ data: table === 'posts' && !call.fields.startsWith('id, cover_style') ? posts : [], error: null }).then(resolve, reject); } }; },
  };
  const source = ts.transpileModule(readFileSync(new URL('../src/data/content-repository.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', source)(name => {
    if (name === './post-media-repository') return { postMediaRepository: { urls: async () => new Map() } };
    if (name === './supabase') return { hasSupabaseConfig: true, supabase: db };
    if (name === './fixtures') return { people: [], posts: [], resources: [] };
    if (name === './social-repository') return { socialRepository: {} };
    if (name === './recommendation-repository') return { recommendationRepository: {} };
    if (name.startsWith('@/utils/')) return require('../src/utils/' + name.slice(8) + '.ts');
    throw Error('Unexpected dependency: ' + name);
  }, module, module.exports);
  return { repo: module.exports.contentRepository, calls };
}
test('only a known search version enables filters; missing capability differs from read failure', async () => {
  assert.equal(await fixture({ data: 'post-search-v1', error: null }).repo.searchFiltersEnabled(), true);
  assert.equal(await fixture({ data: null, error: { code: 'PGRST202' } }).repo.searchFiltersEnabled(), false);
  for (const r of [{ data: 'unknown', error: null }, { data: null, error: { code: 'network' } }, { data: null, error: { code: '42501' } }]) await assert.rejects(fixture(r).repo.searchFiltersEnabled());
});
test('new post search sends supported filters, not an actor or client-side top30 filter', async () => {
  const f = fixture({ data: [], error: null });
  assert.deepEqual(await f.repo.search('仓储', ['post'], { sort: 'latest', days: 7, media: 'image' }), []);
  assert.deepEqual(f.calls, [{ name: 'search_public_posts_v1', params: { p_query: '仓储', p_sort: 'latest', p_days: 7, p_media: 'image', p_limit: 30 } }]);
});
test('filtered failures never retry without filters or turn malformed responses into empty success', async () => {
  for (const response of [{ data: null, error: { code: 'PGRST202' } }, { data: null, error: null }, { data: [{ kind: 'profile', post_id: id, title: 'bad' }], error: null }, { data: [{ kind: 'post', post_id: 'bad', title: 'bad' }], error: null }]) {
    const f = fixture(response); await assert.rejects(f.repo.search('仓储', ['post'], defaultPostSearch)); assert.equal(f.calls.length, 1);
  }
  const f = fixture({ data: [], error: null }); await assert.rejects(f.repo.search('仓储', ['profile'], defaultPostSearch)); assert.equal(f.calls.length, 0);
});
test('legacy type search keeps its RPC and inaccessible post projections do not become fake covers', async () => {
  const f = fixture({ data: [{ kind: 'post', post_id: id, title: 'stale' }], error: null });
  assert.deepEqual(await f.repo.search('仓储', ['post']), []);
  assert.equal(f.calls[0].name, 'search_public_documents');
});
test('search hydration keeps canonical post presentation and the server row order', async () => {
  const f = fixture({ data: [{ kind: 'post', post_id: id, title: 'indexed title', summary: 'indexed text' }], error: null }, [{ id, author_id: id, status: 'published', title: 'current title', body: 'current body', content_type: 'experience', updated_at: '2026-11-16', profiles: { display_name: 'Author' } }]);
  const rows = await f.repo.search('仓储', ['post'], defaultPostSearch);
  assert.equal(rows[0].post.title, 'current title'); assert.equal(rows[0].post.coverKind, 'generated'); assert.equal(rows[0].summary, 'current body');
});
