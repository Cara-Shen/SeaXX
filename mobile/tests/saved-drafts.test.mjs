import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { emptyPublishDraft, publishImages } from '../src/utils/publish-draft.ts';
import * as helpers from '../src/utils/saved-drafts.ts';

const record = (extra = {}) => ({ version: 1, id: 'local-draft-1', ownerId: 'owner', mode: 'event', updatedAt: '2026-10-12T12:00:00Z', form: { ...emptyPublishDraft(), title: '活动草稿', body: '正文 #交流', startsAt: '2026-11-12 18:30', locationName: '示例地点', selectedImage: { uri: 'file:///album/photo.jpg', width: 600, height: 800, mimeType: 'image/jpeg', originalImage: { uri: 'file:///album/original.jpg', width: 800, height: 600 } } }, ...extra });
test('saved draft metadata preserves event facts, tags, style and incomplete writing without publishing validation', () => {
  const value = record();
  value.form.coverStyle = 'note'; value.form.body = '未写完';
  assert.deepEqual(helpers.readSavedDraft(value, 'owner'), value);
  assert.equal(helpers.draftSummary(value).hasImage, true);
  assert.equal(helpers.draftSummary(value).mode, 'event');
});

test('preview uses cover style, first line or image count without repeating the heading', () => {
  const value = record({ mode: 'post' });
  value.form.title = '';
  value.form.body = '';
  value.form.selectedImages = [value.form.selectedImage, { ...value.form.selectedImage, uri: 'file:///second.jpg' }];
  assert.equal(helpers.draftSummary(value).title, '2 张照片');
  value.form.selectedImages = [];
  value.form.selectedImage = null;
  value.form.body = '第一行\n余下内容';
  assert.equal(helpers.draftSummary(value).title, '第一行');
  assert.equal(helpers.draftSummary(value).excerpt, '余下内容');
  value.form.coverStyle = 'note';
  value.form.coverText = '另一张封面';
  const summary = helpers.draftSummary(value);
  assert.equal(summary.coverStyle, 'note');
  assert.equal(summary.title, '另一张封面');
  assert.equal(summary.excerpt, value.form.body);
});

test('preview identifies an untitled photo draft and an expired event retains its original start', () => {
  const value = record();
  value.form.title = '';
  value.form.body = '';
  value.form.coverText = '旧活动海报';
  value.form.startsAt = '2001-01-02 10:30';
  const saved = helpers.readSavedDraft(value, 'owner');
  assert.equal(saved.form.startsAt, value.form.startsAt);
  const summary = helpers.draftSummary(saved);
  assert.equal(summary.count, 1);
  assert.equal(summary.thumbnail, value.form.selectedImage.uri);
  assert.equal(summary.title, '旧活动海报');
});
test('drafts reject other owners, path traversal and malformed records', () => {
  for (const value of [record({ ownerId: 'other' }), record({ id: '../outside' }), record({ version: 2 }), record({ form: {} })]) assert.throws(() => helpers.readSavedDraft(value, 'owner'));
  assert.throws(() => helpers.draftOwner('../outside'));
  assert.throws(() => helpers.draftId('..'));
});
test('old drafts load and new cover copy survives without replacing title/body, including unfinished copy', () => {
  const value = record(); value.form.coverText = '封面与正文不同';
  const loaded = helpers.readSavedDraft(value, 'owner');
  assert.equal(loaded.form.coverText, '封面与正文不同');
  assert.equal(loaded.form.title, value.form.title); assert.equal(loaded.form.body, value.form.body);
  value.form.coverText = '字'.repeat(81); assert.equal(helpers.readSavedDraft(value, 'owner').form.coverText.length, 81);
  for (const invalid of [123, {}, '字'.repeat(161)]) { value.form.coverText = invalid; assert.throws(() => helpers.readSavedDraft(value, 'owner')); }
  delete value.form.coverText; assert.equal(helpers.readSavedDraft(value, 'owner').form.coverText, undefined);
});
test('drafts retain the request for paired mention delivery, rejecting malformed flags', () => {
  const value = record(); value.form.mentionsRequested = true;
  assert.equal(helpers.readSavedDraft(value, 'owner').form.mentionsRequested, true);
  value.form.mentionsRequested = 'true'; assert.throws(() => helpers.readSavedDraft(value, 'owner'));
});
test('private draft and uncertain receipt remain private; events and malformed visibility cannot inherit it', () => {
  const value = record({ mode: 'post', publication: { reference: { postId: 'private-post', visibility: 'only_me' } } });
  value.form.visibility = 'only_me';
  const restored = helpers.readSavedDraft(value, 'owner');
  assert.equal(restored.form.visibility, 'only_me');
  assert.equal(restored.publication.reference.visibility, 'only_me');
  assert.throws(() => helpers.readSavedDraft({ ...value, mode: 'event' }, 'owner'));
  value.form.visibility = 'friends'; assert.throws(() => helpers.readSavedDraft(value, 'owner'));
});
test('durable image metadata never duplicates picker File/EXIF objects inside the stored record', () => {
  const value = record();
  value.form.selectedImage.file = { syntheticBytes: 'not metadata' };
  value.form.selectedImage.exif = { synthetic: 'not retained' };
  value.form.selectedImage.originalImage.file = { syntheticBytes: 'also excluded' };
  const saved = helpers.readSavedDraft(value, 'owner').form.selectedImage;
  assert.equal('file' in saved, false); assert.equal('exif' in saved, false);
  assert.equal('file' in saved.originalImage, false); assert.equal(saved.uri, value.form.selectedImage.uri);
});
test('publication holds and exact references survive restoration without becoming a new editable post', () => {
  const value = record({ publication: { reference: { postId: 'existing-post', eventId: 'existing-event' } } });
  assert.deepEqual(helpers.readSavedDraft(value, 'owner').publication, value.publication);
  assert.ok(helpers.draftSummary(value).publication);
});

function nativeFixture() {
  const values = new Map(), files = new Map([['file:///album/photo.jpg', 'edited-pixels'], ['file:///album/original.jpg', 'original-pixels']]);
  const dirs = new Set(); let failMetadata = false, failCopy = false;
  const uri = parts => parts.map(part => typeof part === 'string' ? part : part.uri).join('/');
  class Directory {
    constructor(...parts) { this.uri = uri(parts); }
    get exists() { return dirs.has(this.uri); }
    create() { dirs.add(this.uri); }
    delete() { assert.ok(this.uri.startsWith('file:///documents/seaxx-drafts-v1/owner/')); for (const key of files.keys()) if (key.startsWith(this.uri + '/')) files.delete(key); dirs.delete(this.uri); }
  }
  class File {
    constructor(...parts) { this.uri = uri(parts); }
    get exists() { return files.has(this.uri); }
    copy(target) { if (failCopy || !this.exists) throw Error('synthetic copy failure'); files.set(target.uri, files.get(this.uri)); }
    delete() { assert.ok(this.uri.startsWith('file:///documents/seaxx-drafts-v1/owner/')); files.delete(this.uri); }
  }
  const storage = { getAllKeys: async () => [...values.keys()], getItem: async key => values.get(key) ?? null,
    setItem: async (key, value) => { if (failMetadata) throw Error('synthetic quota failure'); values.set(key, value); }, removeItem: async key => values.delete(key) };
  const source = readFileSync(new URL('../src/data/draft-storage.ts', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(name => {
    if (name === 'expo-sqlite/kv-store') return storage;
    if (name === 'expo-file-system') return { File, Directory, Paths: { document: 'file:///documents' } };
    if (name === '@/utils/publish-draft') return { publishImages };
    if (name === '@/utils/saved-drafts') return helpers;
    throw Error('Unexpected dependency: ' + name);
  }, module, module.exports);
  return { storage: module.exports.draftStorage, values, files, failMetadata: () => { failMetadata = true; }, failCopy: () => { failCopy = true; } };
}
test('native saved image and its edit original are copied into durable account-owned storage', async () => {
  const fixture = nativeFixture();
  const saved = await fixture.storage.save(record());
  assert.notEqual(saved.form.selectedImage.uri, record().form.selectedImage.uri);
  assert.equal(fixture.files.get(saved.form.selectedImage.uri), 'edited-pixels');
  assert.equal(fixture.files.get(saved.form.selectedImage.originalImage.uri), 'original-pixels');
  fixture.files.delete('file:///album/photo.jpg'); fixture.files.delete('file:///album/original.jpg');
  assert.equal((await fixture.storage.get('owner', saved.id)).form.selectedImage.uri, saved.form.selectedImage.uri);
  assert.equal((await fixture.storage.list('owner')).length, 1);
  assert.deepEqual(await fixture.storage.list('other'), []);
  await assert.rejects(fixture.storage.get('other', saved.id));
});
test('copy and metadata failures retain the previous readable draft and do not alter album files', async () => {
  for (const failure of ['failCopy', 'failMetadata']) {
    const fixture = nativeFixture(), first = await fixture.storage.save(record()); fixture[failure]();
    await assert.rejects(fixture.storage.save(record({ form: { ...record().form, body: '新内容' } })));
    assert.equal((await fixture.storage.get('owner', first.id)).form.body, '正文 #交流');
    assert.equal(fixture.files.get('file:///album/photo.jpg'), 'edited-pixels');
    assert.equal(fixture.files.get('file:///album/original.jpg'), 'original-pixels');
  }
});
test('native metadata-only publication hold does not replace or delete the selected saved image', async () => {
  const fixture = nativeFixture(), first = await fixture.storage.save(record());
  await fixture.storage.markPublication('owner', first.id, { reference: { postId: 'published-post' }, published: true });
  const next = await fixture.storage.get('owner', first.id);
  assert.deepEqual(next.publication, { reference: { postId: 'published-post' }, published: true });
  assert.equal(next.form.selectedImage.uri, first.form.selectedImage.uri);
  assert.equal(fixture.files.get(next.form.selectedImage.uri), 'edited-pixels');
});
test('removing a photo and explicitly saving clears only the draft copy, not the album', async () => {
  const fixture = nativeFixture(), first = await fixture.storage.save(record());
  await fixture.storage.save({ ...first, form: { ...first.form, selectedImage: null } });
  assert.equal((await fixture.storage.get('owner', first.id)).form.selectedImage, null);
  assert.equal(fixture.files.has(first.form.selectedImage.uri), false);
  assert.equal(fixture.files.has('file:///album/photo.jpg'), true);
});
test('explicit local draft deletion is exact and never deletes album photographs', async () => {
  const fixture = nativeFixture(), first = await fixture.storage.save(record());
  await fixture.storage.remove('owner', first.id);
  assert.deepEqual(await fixture.storage.list('owner'), []);
  assert.equal(fixture.files.has('file:///album/photo.jpg'), true);
  assert.equal(fixture.files.has('file:///album/original.jpg'), true);
});

test('multi-image drafts copy every photo and original, keep cover order and retain old version on a later copy failure', async () => {
  const fixture = nativeFixture(), value = record();
  value.form.selectedImages = [value.form.selectedImage, { uri: 'file:///album/second.jpg', width: 800, height: 600 }];
  fixture.files.set('file:///album/second.jpg', 'second-pixels');
  const saved = await fixture.storage.save(value);
  assert.equal(publishImages(saved.form).length, 2);
  const restored = await fixture.storage.get('owner', saved.id);
  assert.deepEqual(publishImages(restored.form).map(image => fixture.files.get(image.uri)), ['edited-pixels', 'second-pixels']);
  assert.equal(fixture.files.get(restored.form.selectedImage.originalImage.uri), 'original-pixels');
  const next = { ...restored, form: { ...restored.form, selectedImages: [publishImages(restored.form)[1], { uri: 'file:///missing.jpg', width: 100, height: 100 }] } };
  await assert.rejects(fixture.storage.save(next));
  assert.deepEqual(publishImages((await fixture.storage.get('owner', saved.id)).form).map(image => fixture.files.get(image.uri)), ['edited-pixels', 'second-pixels']);
  const reordered = [publishImages(restored.form)[1], publishImages(restored.form)[0]];
  const covered = await fixture.storage.save({ ...restored, form: { ...restored.form, selectedImage: reordered[0], selectedImages: reordered } });
  assert.equal(fixture.files.get(covered.form.selectedImage.uri), 'second-pixels');
  assert.equal(fixture.files.has('file:///album/second.jpg'), true);
});
test('malformed multi-image records do not silently fall back to one photo', () => {
  const value = record();
  for (const selectedImages of [null, {}, [null], Array(10).fill(value.form.selectedImage), [{ uri: 'file:///broken', width: 0, height: 100 }]]) {
    assert.throws(() => helpers.readSavedDraft({ ...value, form: { ...value.form, selectedImages } }, 'owner'));
  }
});
