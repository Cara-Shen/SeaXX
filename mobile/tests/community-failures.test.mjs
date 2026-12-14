import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';
import { PublicationUnconfirmedError } from '../src/utils/publication-confirmation.ts';

const require = createRequire(import.meta.url);
const owner = 'e2000000-0000-4000-8000-000000000011';
const postInput = { contentType: 'experience', title: '本地故障测试', body: '只存在本机的测试正文', topicCode: 'operations', tagIds: [], image: { uri: 'local-image', mimeType: 'image/png' } };
const profileInput = { displayName: 'momo', roleTitle: '', region: '', industry: '', bio: ' 简介\n第二行 ', expertiseSummary: '保留经验', avatarPath: '' };

// Execute the actual repository with only transport/native-file boundaries
// substituted. No app session, production config, network or hosted writes.
function fixture(options = {}) {
  const calls = [], rows = { posts: null, events: null, profiles: null };
  const db = {
    async rpc(name, params) {
      if (name === 'publish_owned_post_managed') {
        calls.push({ action: 'managedPublish', params });
        if (!options.uncommitted) rows.posts = { ...rows.posts, status: params.p_visibility === 'only_me' ? 'archived' : 'published', visibility: params.p_visibility };
        return { data: rows.posts.id, error: options.lostResponse || options.uncommitted ? { code: 'network' } : null };
      }
      if (name === 'edit_owned_post_managed') {
        calls.push({ action: 'managedEdit', params }); return { error: options.editRpcError ? { code: 'network' } : null };
      }
      if (name === 'publish_owned_post_mentions') {
        calls.push({ action: 'mentionPublish', params });
        if (!options.uncommitted) {
          rows.posts = { ...rows.posts, status: 'published' };
          if (rows.events) rows.events = { ...rows.events, status: 'published' };
        }
        return { data: rows.posts.id, error: options.lostResponse || options.uncommitted ? { code: 'network' } : null };
      }
      if (name === 'edit_owned_post_mentions') {
        calls.push({ action: 'mentionEdit', params });
        return { data: null, error: options.editRpcError ? { code: 'network' } : null };
      }
      if (name === 'edit_owned_post_cover_text') {
        calls.push({ action: 'coverEdit', params });
        return { data: null, error: options.editRpcError ? { code: 'network' } : null };
      }
      assert.ok(['post_cover_styles_enabled', 'post_cover_text_enabled'].includes(name));
      calls.push({ action: 'capability' });
      return options.coverMissing ? { error: { code: 'PGRST202' } } : options.coverError ? { data: false, error: { code: '42501' } } : { data: true, error: null };
    },
    from(table) {
      let action = 'read', payload = null; const filters = {};
      const execute = async () => {
        calls.push({ table, action, filters: { ...filters }, payload });
        if (action === 'delete') throw Error('Unexpected destructive cleanup');
        if (table === 'post_media' || table === 'post_events' || table === 'post_tags') return { data: null, error: null };
        if (action === 'insert') {
          rows[table] = { ...payload, id: `local-${table}`, event_id: payload.event_id ?? null };
          if (options.wrongCover) rows[table].cover_style = 'paper';
          if (options.wrongCoverText) rows[table].cover_text = 'wrong copy';
          return { data: { ...rows[table] }, error: null };
        }
        if (action === 'update' && table === 'profiles') {
          if (options.profileError) return { data: null, error: { message: 'local failure' } };
          rows.profiles = { ...payload, id: options.wrongOwner ? 'other' : owner };
          return { data: rows.profiles, error: null };
        }
        if (action === 'update') {
          if (!options.uncommitted && !(options.partialEvent && table === 'events')) rows[table] = { ...rows[table], ...payload };
          if (options.lostResponse || options.uncommitted || options.partialEvent) {
            if (options.rejectTransport) throw Error('local connection lost');
            return { data: null, error: { message: 'local response lost' } };
          }
          return { data: { ...rows[table] }, error: null };
        }
        if (options.readFailure) throw Error('local read offline');
        const row = rows[table];
        const matches = row && Object.entries(filters).every(([key, value]) => row[key] === value);
        return { data: matches ? { ...row } : null, error: null };
      };
      const query = {
        insert(value) { action = 'insert'; payload = value; return this; },
        update(value) { action = 'update'; payload = value; return this; },
        delete() { action = 'delete'; return this; },
        select() { return this; }, eq(key, value) { filters[key] = value; return this; },
        single: execute, maybeSingle: execute, then(yes, no) { return execute().then(yes, no); },
      };
      return query;
    },
    storage: { from() { return {
      async upload(path, data, config) { calls.push({ action: 'upload', path, config }); return { error: options.uploadError ? { message: 'local upload failed' } : null }; },
      async remove() { calls.push({ action: 'remove' }); throw Error('Unexpected media deletion'); },
    }; } },
  };
  const source = readFileSync(new URL('../src/data/community-repository.ts', import.meta.url), 'utf8');
  const originalRpc = db.rpc.bind(db);
  db.rpc = (...args) => Object.assign(originalRpc(...args), { retry(value) { assert.equal(value, false); return this; }, abortSignal(signal) { assert.ok(signal instanceof AbortSignal); return this; } });
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  const dependency = name => {
    if (name === './post-media-repository') return { postMediaRepository: { urls: async () => new Map() } };
    if (name === './owned-posts-repository') return { ownedPostsRepository: { enabled: async () => Boolean(options.managementEnabled), state: async () => rows.posts?.visibility === 'only_me' && rows.posts.status === 'archived' ? { postId: rows.posts.id, visibility: 'only_me', section: 'active', revision: 1, manageable: true } : null } };
    if (name === './social-repository') return { socialRepository: { counts: async () => undefined } };
    if (name === './supabase') return { supabase: db };
    if (name === './company-repository') return { companyRepository: {
      get: async () => ({ name: '', is_public: false, enabled: false }),
      save: async draft => {
        calls.push({ action: 'atomicCompany', payload: draft });
        if (options.profileError) throw Error('local company failure');
        return { id: options.wrongOwner ? 'other' : owner, display_name: 'Canonical owner',
          role_title: null, region: null, industry: null, bio: draft.bio, expertise_summary: draft.expertiseSummary, avatar_path: null,
          company_name: 'Canonical company', company_public: true };
      },
    } };
    if (name === 'expo/fetch') return { fetch: async () => {
      calls.push({ action: 'readImage' });
      if (options.imageReadFailure) throw Error('local image unavailable');
      return { ok: !options.imageNotFound, arrayBuffer: async () => new Uint8Array(options.invalidImage ? [1, 2, 3] : [137, 80, 78, 71, 13, 10, 26, 10]).buffer };
    } };
    if (name.startsWith('@/utils/')) return require(`../src/utils/${name.slice('@/utils/'.length)}.ts`);
    throw Error(`Unapproved test dependency: ${name}`);
  };
  new Function('require', 'module', 'exports', compiled)(dependency, module, module.exports);
  return { repository: module.exports.communityRepository, calls, rows };
}
const assertNoCleanup = calls => assert.equal(calls.some(call => ['delete', 'remove'].includes(call.action)), false);

test('private publication checks support before writes and uses one managed commit; uncertain receipts retain private intent', async () => {
  const missing = fixture(); await assert.rejects(missing.repository.publishPost(owner, { ...postInput, visibility: 'only_me' }), /可见范围/); assert.equal(missing.calls.length, 0);
  for (const lostResponse of [false, true]) {
    const state = fixture({ managementEnabled: true, lostResponse });
    assert.equal(await state.repository.publishPost(owner, { ...postInput, image: undefined, visibility: 'only_me', managementEnabled: true }), 'local-posts');
    assert.equal(state.rows.posts.status, 'archived'); assert.equal(state.calls.filter(call => call.action === 'managedPublish').length, 1);
    assert.equal(state.calls.some(call => call.action === 'mentionPublish' || call.action === 'update'), false); assertNoCleanup(state.calls);
  }
  const state = fixture({ managementEnabled: true, uncommitted: true });
  await assert.rejects(state.repository.publishPost(owner, { ...postInput, image: undefined, visibility: 'only_me' }), error => error instanceof PublicationUnconfirmedError && error.reference.visibility === 'only_me');
  assertNoCleanup(state.calls);
});
test('managed owned edits keep text, tags and cover in a single guarded request', async () => {
  const state = fixture(); await state.repository.updateOwnedPost(owner, 'local-post', postInput.title, postInput.body, undefined, '封面文案', false, true);
  assert.equal(state.calls.length, 1); assert.equal(state.calls[0].action, 'managedEdit'); assert.equal(state.calls[0].params.p_cover_text, '封面文案');
});

test('mention-aware publication pairs post/event and notifications in one final RPC, including lost-response reconciliation', async () => {
  for (const method of ['publishPost', 'publishEvent']) for (const lostResponse of [false, true]) {
    const state = fixture({ lostResponse });
    assert.equal(await state.repository[method](owner, { ...postInput, image: undefined, mentionsEnabled: true, startsAt: '2096-11-12 18:00', format: 'online' }), 'local-posts');
    assert.equal(state.calls.filter(call => call.action === 'mentionPublish').length, 1);
    assert.equal(state.calls.some(call => call.action === 'update'), false); assertNoCleanup(state.calls);
  }
  const failed = fixture({ uncommitted: true });
  await assert.rejects(failed.repository.publishPost(owner, { ...postInput, image: undefined, mentionsEnabled: true }), PublicationUnconfirmedError);
  assert.equal(failed.calls.filter(call => call.action === 'mentionPublish').length, 1); assertNoCleanup(failed.calls);
});
test('mention-aware owned edits atomically carry cover/text/taxonomy and never fall back on uncertain results', async () => {
  const state = fixture();
  await state.repository.updateOwnedPost(owner, 'local-post', postInput.title, postInput.body, { topicCode: 'operations', tagIds: [], customLabels: ['shipping'] }, ' 封面钩子 ', true);
  assert.deepEqual(state.calls, [{ action: 'mentionEdit', params: { p_post_id: 'local-post', p_title: postInput.title, p_body: postInput.body, p_topic_code: 'operations', p_tag_ids: [], p_custom_labels: ['shipping'], p_set_cover_text: true, p_cover_text: '封面钩子' } }]);
  const failed = fixture({ editRpcError: true });
  await assert.rejects(failed.repository.updateOwnedPost(owner, 'local-post', postInput.title, postInput.body, undefined, undefined, true), /尚未确认.*仍保留/);
  assert.equal(failed.calls.length, 1);
});

test('event poster failures stop before creating canonical event or post records', async () => {
  for (const options of [{ imageReadFailure: true }, { imageNotFound: true }, { invalidImage: true }]) {
    const state = fixture(options);
    await assert.rejects(state.repository.publishEvent(owner, { ...postInput, startsAt: '2096-11-12 18:00', format: 'online' }));
    assert.equal(state.rows.posts, null); assert.equal(state.rows.events, null);
    assert.equal(state.calls.some(call => call.action === 'upload'), false);
  }
});
test('event posters use existing owned media storage and byte-derived image metadata before publication', async () => {
  const state = fixture();
  const id = await state.repository.publishEvent(owner, { ...postInput, startsAt: '2096-11-12 18:00', format: 'online' });
  assert.equal(id, 'local-posts');
  const upload = state.calls.find(call => call.action === 'upload');
  assert.equal(upload.config.contentType, 'image/png');
  assert.ok(upload.path.startsWith(owner + '/local-posts/'));
  const media = state.calls.find(call => call.table === 'post_media' && call.action === 'insert');
  assert.equal(media.payload[0].post_id, id); assert.equal(media.payload[0].mime_type, 'image/png');
  assert.equal(state.rows.events.status, 'published'); assert.equal(state.rows.posts.status, 'published'); assertNoCleanup(state.calls);
});
test('text post/event persist distinct cover copy; photos ignore dormant cover copy', async () => {
  for (const method of ['publishPost', 'publishEvent']) {
    const state = fixture();
    await state.repository[method](owner, { ...postInput, image: undefined, coverText: '  封面钩子  ', startsAt: '2096-11-12 18:00', format: 'online' });
    assert.equal(state.rows.posts.cover_text, '封面钩子');
    assert.equal(state.rows.posts.title, postInput.title); assert.equal(state.rows.posts.body, postInput.body);
    assert.equal(state.rows.posts.status, 'published');
  }
  const state = fixture(); await state.repository.publishPost(owner, { ...postInput, coverText: '字'.repeat(81) });
  assert.equal(state.rows.posts.cover_text, undefined);
});
test('unavailable or invalid independent cover copy never creates remote drafts; mismatched receipt cannot publish', async () => {
  for (const options of [{ coverMissing: true }, { coverError: true }]) {
    const state = fixture(options);
    await assert.rejects(state.repository.publishPost(owner, { ...postInput, image: undefined, coverText: '独立封面' }));
    assert.equal(state.rows.posts, null); assertNoCleanup(state.calls);
  }
  const invalid = fixture();
  await assert.rejects(invalid.repository.publishPost(owner, { ...postInput, image: undefined, coverText: '字'.repeat(81) })); assert.equal(invalid.calls.length, 0);
  const wrong = fixture({ wrongCoverText: true });
  await assert.rejects(wrong.repository.publishPost(owner, { ...postInput, image: undefined, coverText: '独立封面' }), /封面文案未确认/);
  assert.equal(wrong.rows.posts.status, 'draft'); assertNoCleanup(wrong.calls);
});
test('owned copy edits use one atomic RPC for copy/text/tags, support clearing and retain unchanged legacy path', async () => {
  const state = fixture();
  await state.repository.updateOwnedPost(owner, 'local-post', postInput.title, postInput.body, { topicCode: 'operations', tagIds: [], customLabels: ['shipping'] }, ' 封面钩子 ');
  assert.deepEqual(state.calls.find(call => call.action === 'coverEdit').params, { p_post_id: 'local-post', p_title: postInput.title, p_body: postInput.body, p_cover_text: '封面钩子', p_topic_code: 'operations', p_tag_ids: [], p_custom_labels: ['shipping'] });
  await state.repository.updateOwnedPost(owner, 'local-post', postInput.title, postInput.body, undefined, '');
  assert.equal(state.calls.at(-1).params.p_cover_text, null);
  const old = fixture(); await old.repository.updateOwnedPost(owner, 'local-post', postInput.title, postInput.body);
  assert.ok(old.calls.every(call => call.action !== 'capability' && call.action !== 'coverEdit'));
  await assert.rejects(fixture({ editRpcError: true }).repository.updateOwnedPost(owner, 'local-post', postInput.title, postInput.body, undefined, '封面钩子'), /尚未确认.*仍保留/);
});

test('owned taxonomy marks unreadable legacy labels separately without losing association IDs', async () => {
  const state = fixture();
  state.rows.posts = { id: 'legacy', author_id: owner, primary_topic_code: 'operations', topics: null,
    post_tags: [{ tag_id: 'first', tags: null }, { tag_id: 'second', tags: null }, { tag_id: 'third', tags: { id: 'third', slug: 'readable', label: '可读标签' } }] };
  const result = await state.repository.getOwnedPostTaxonomy(owner, 'legacy');
  assert.deepEqual(result.tagIds, ['first', 'second', 'third']);
  assert.deepEqual(result.tags.map(tag => Boolean(tag.labelUnavailable)), [true, true, false]);
  assert.equal(result.tags[2].label, '可读标签');
  assert.equal(state.calls.some(call => call.action !== 'read'), false);
});

test('image read/type failures reject before any draft or upload, leaving caller input unchanged', async () => {
  for (const options of [{ imageReadFailure: true }, { imageNotFound: true }, { invalidImage: true }]) {
    const state = fixture(options);
    await assert.rejects(state.repository.publishPost(owner, postInput));
    assert.equal(state.rows.posts, null); assert.equal(state.calls.some(call => call.action === 'upload'), false);
    assert.equal(postInput.image.uri, 'local-image'); assertNoCleanup(state.calls);
  }
});
test('oversized image metadata never reads the file or creates a draft', async () => {
  const state = fixture();
  await assert.rejects(state.repository.publishPost(owner, { ...postInput, image: { ...postInput.image, fileSize: 104857601 } }), /100 MB/);
  assert.equal(state.calls.length, 0);
});
test('actual PNG bytes override misleading filename/MIME before upload', async () => {
  const state = fixture();
  await state.repository.publishPost(owner, { ...postInput, image: { uri: 'local-image', fileName: 'wrong.jpg', mimeType: 'image/jpeg' } });
  const upload = state.calls.find(call => call.action === 'upload');
  assert.match(upload.path, /\.png$/); assert.equal(upload.config.contentType, 'image/png');
  assert.equal(state.calls[0].action, 'readImage');
});

test('selected text-cover style is validated and saved with its draft before publication', async () => {
  const state = fixture();
  assert.equal(await state.repository.publishPost(owner, { ...postInput, image: undefined, coverStyle: 'note' }), 'local-posts');
  assert.equal(state.rows.posts.cover_style, 'note');
  assert.equal(state.calls[0].action, 'capability');
  assert.equal(state.calls.some(call => call.action === 'upload'), false);
});
test('missing/failed cover capability rejects before draft/upload; unsupported styles never reach transport', async () => {
  for (const options of [{ coverMissing: true }, { coverError: true }]) {
    const state = fixture(options);
    await assert.rejects(state.repository.publishPost(owner, { ...postInput, image: undefined, coverStyle: 'pool' }), /封面/);
    assert.equal(state.calls.length, 1); assert.equal(state.rows.posts, null);
  }
  const state = fixture();
  await assert.rejects(state.repository.publishPost(owner, { ...postInput, image: undefined, coverStyle: 'unknown' }), /可用/);
  assert.equal(state.calls.length, 0);
});
test('auto/photo publishing omits style metadata and remains compatible with an older backend', async () => {
  for (const input of [{ ...postInput, image: undefined }, { ...postInput, coverStyle: 'note' }]) {
    const state = fixture({ coverMissing: true });
    await state.repository.publishPost(owner, input);
    assert.equal('cover_style' in state.rows.posts, false);
    assert.equal(state.calls.some(call => call.action === 'capability'), false);
  }
});
test('mismatched persisted cover cannot silently publish another style', async () => {
  const state = fixture({ wrongCover: true });
  await assert.rejects(state.repository.publishPost(owner, { ...postInput, image: undefined, coverStyle: 'collage' }), /未确认/);
  assert.equal(state.rows.posts.status, 'draft');
  assert.equal(state.calls.some(call => call.action === 'update'), false);
});

test('actual repository reconciles committed image publication after lost response without deletion', async () => {
  const state = fixture({ lostResponse: true });
  assert.equal(await state.repository.publishPost(owner, postInput), 'local-posts');
  assert.equal(state.rows.posts.status, 'published'); assertNoCleanup(state.calls);
  assert.equal(state.calls.filter(call => call.table === 'posts' && call.action === 'insert').length, 1);
  assert.equal(state.calls.filter(call => call.table === 'posts' && call.action === 'update').length, 1);
  const read = state.calls.find(call => call.table === 'posts' && call.action === 'read');
  assert.deepEqual(read.filters, { id: 'local-posts', author_id: owner });
});
test('actual repository also reconciles rejected transports after publication', async () => {
  const state = fixture({ lostResponse: true, rejectTransport: true });
  assert.equal(await state.repository.publishPost(owner, postInput), 'local-posts'); assertNoCleanup(state.calls);
});
test('uncommitted publication remains unconfirmed; later checks only read the same owned post', async () => {
  const state = fixture({ uncommitted: true }); let reference;
  await assert.rejects(state.repository.publishPost(owner, postInput), error => {
    assert.ok(error instanceof PublicationUnconfirmedError); reference = error.reference; return true;
  });
  const writes = state.calls.filter(call => call.action !== 'read').length;
  assert.equal(await state.repository.isPublicationConfirmed(owner, reference), false);
  assert.equal(state.calls.filter(call => call.action !== 'read').length, writes); assertNoCleanup(state.calls);
});
test('failed reconciliation retains uploaded media and publication identity', async () => {
  const state = fixture({ lostResponse: true, readFailure: true });
  await assert.rejects(state.repository.publishPost(owner, postInput), PublicationUnconfirmedError);
  assert.equal(state.rows.posts.status, 'published'); assertNoCleanup(state.calls);
});
test('upload failure never publishes or performs unsafe cleanup', async () => {
  const state = fixture({ uploadError: true });
  await assert.rejects(state.repository.publishPost(owner, postInput), /上传未完成/);
  assert.equal(state.rows.posts.status, 'draft'); assertNoCleanup(state.calls);
  assert.equal(state.calls.some(call => call.action === 'update'), false);
});
test('event publication requires both canonical event and linked post, not partial success', async () => {
  const input = { ...postInput, startsAt: '2096-11-12 18:00', format: 'online', onlineUrl: 'https://example.com', locationName: '', region: '', registrationUrl: '' };
  const complete = fixture({ lostResponse: true });
  assert.equal(await complete.repository.publishEvent(owner, input), 'local-posts'); assertNoCleanup(complete.calls);
  const partial = fixture({ partialEvent: true });
  await assert.rejects(partial.repository.publishEvent(owner, input), PublicationUnconfirmedError);
  assert.equal(partial.rows.posts.status, 'draft'); assert.equal(partial.rows.events.status, 'draft');
  assert.ok(!partial.calls.some(call => call.table === 'posts' && call.action === 'update')); assertNoCleanup(partial.calls);
  assert.equal(await partial.repository.isPublicationConfirmed('other', { postId: 'local-posts', eventId: 'local-events' }), false);
});
test('actual profile save/clear uses canonical returned bio and leaves caller draft intact', async () => {
  const state = fixture(); const saved = await state.repository.updateProfile(owner, profileInput);
  assert.equal(saved.bio, '简介\n第二行'); assert.equal(saved.expertiseSummary, '保留经验');
  assert.equal(profileInput.bio, ' 简介\n第二行 ');
  const cleared = await state.repository.updateProfile(owner, { ...profileInput, bio: '  ' });
  assert.equal(cleared.bio, ''); assert.equal(state.rows.profiles.bio, null);
  for (const call of state.calls) assert.equal(call.filters.id, owner);
});
test('actual profile save errors/wrong-owner returns do not confirm success or consume input', async () => {
  for (const options of [{ profileError: true }, { wrongOwner: true }]) {
    const state = fixture(options); await assert.rejects(state.repository.updateProfile(owner, profileInput));
    assert.equal(profileInput.bio, ' 简介\n第二行 ');
  }
});

test('enabled company save uses one atomic RPC and canonical profile/company confirmation', async () => {
  const state = fixture();
  const draft = { ...profileInput, companyEnabled: true, companyName: ' Draft company ', companyPublic: true };
  const saved = await state.repository.updateProfile(owner, draft);
  assert.equal(saved.displayName, 'Canonical owner'); assert.equal(saved.companyName, 'Canonical company');
  assert.equal(saved.companyPublic, true); assert.equal(saved.companyEnabled, true);
  assert.equal(state.calls.length, 1); assert.equal(state.calls[0].action, 'atomicCompany');
  assert.equal(state.calls[0].payload.companyName, 'Draft company'); assert.equal(draft.companyName, ' Draft company ');
});
test('company save failure/wrong-owner cannot fall back to partial profile-only save', async () => {
  for (const options of [{ profileError: true }, { wrongOwner: true }]) {
    const state = fixture(options);
    await assert.rejects(state.repository.updateProfile(owner, { ...profileInput, companyEnabled: true, companyName: 'Pending' }));
    assert.equal(state.calls.length, 1); assert.equal(state.calls[0].action, 'atomicCompany');
  }
});

test('post/event multi-images retain cover order, owned immutable paths and one metadata batch before publication', async () => {
  const images = [{ uri: 'local-cover', width: 600, height: 800 }, { uri: 'local-second', width: 1000, height: 600 }];
  for (const method of ['publishPost', 'publishEvent']) {
    const state = fixture();
    await state.repository[method](owner, { ...postInput, image: undefined, images, startsAt: '2096-11-12 18:00', format: 'online' });
    const uploads = state.calls.filter(call => call.action === 'upload');
    const media = state.calls.find(call => call.table === 'post_media' && call.action === 'insert');
    assert.equal(uploads.length, 2); assert.equal(new Set(uploads.map(row => row.path)).size, 2);
    assert.deepEqual(media.payload.map(row => [row.sort_order, row.width, row.height]), [[0, 600, 800], [1, 1000, 600]]);
    assert.ok(media.payload.every(row => row.storage_path.startsWith(owner + '/local-posts/') && row.mime_type === 'image/png'));
    assert.equal(state.rows.posts.status, 'published'); assertNoCleanup(state.calls);
  }
  const rejected = fixture();
  await assert.rejects(rejected.repository.publishPost(owner, { ...postInput, images: Array(10).fill(images[0]) }), /9/);
  assert.deepEqual(rejected.calls, []);
  assert.deepEqual(images.map(image => image.uri), ['local-cover', 'local-second']);
});
