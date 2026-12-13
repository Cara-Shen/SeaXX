import test from 'node:test';
import assert from 'node:assert/strict';
import { bodyReferenceSegments, bodyTagSource, changedBodyCursor, insertBodyTool, parseBodyReferences, rebaseBodyReferences, serializeBodyReferences, validBodyReferences } from '../src/utils/body-references.ts';
import { derivePublishTitle, emptyPublishDraft } from '../src/utils/publish-draft.ts';
import { bodyTagLabels } from '../src/utils/body-tags.ts';
import { readSavedDraft } from '../src/utils/saved-drafts.ts';
const id = '12345678-1234-4123-8123-123456789012';
const person = { kind: 'person', id, name: '同名用户' };
test('selected users carry stable IDs and serialize only at explicit publication', () => {
  const result = insertBodyTool('一起交流 ', [], '', { start: 5, end: 5 }, person);
  assert.equal(result.text, '一起交流 @同名用户 ');
  const stored = serializeBodyReferences(result.text, result.references);
  assert.equal(stored, `一起交流 [@同名用户](seaxx://person/${id}) `);
  assert.deepEqual(parseBodyReferences(stored), { text: result.text, references: result.references });
  assert.equal(bodyReferenceSegments(result.text, result.references)[1].reference.id, id);
  assert.equal(parseBodyReferences('@同名用户').references.length, 0);
});
test('cursor replacement, prefix changes and editing an identity never relink by name', () => {
  assert.equal(changedBodyCursor('', '完整输入'), 4);
  assert.equal(changedBodyCursor('前后', '前中后'), 2);
  assert.equal(insertBodyTool('hello', [], '#', { start: 5, end: 5 }).text, 'hello #');
  const result = insertBodyTool('hello replace!', [], '', { start: 6, end: 13 }, person);
  const next = '前缀' + result.text;
  const refs = rebaseBodyReferences(result.text, next, result.references);
  assert.equal(refs[0].start, 8);
  assert.equal(rebaseBodyReferences(next, next.replace('同名用户', '别人'), refs).length, 0);
  const tail = insertBodyTool(result.text, result.references, ' #招聘', { start: result.text.length, end: result.text.length });
  assert.equal(tail.references.length, 1);
});
test('quotes restore readable names; unsupported external links/code are never executable references', () => {
  const result = insertBodyTool('正文 ', [], '', { start: 3, end: 3 }, { kind: 'post', id, name: '分享[标题]\n第二行' });
  const stored = serializeBodyReferences(result.text, result.references);
  assert.equal(parseBodyReferences(stored).text, result.text);
  assert.equal(parseBodyReferences(`\`${stored}\` [标题](https://evil.test/) [用户](seaxx://person/not-an-id)`).references.length, 0);
  assert.throws(() => insertBodyTool('', [], '', { start: 0, end: 0 }, { ...person, id: 'bad' }), /无法引用/);
});
test('hashtags inside linked names are not canonical tags and ordinary hashtags still work', () => {
  const result = insertBodyTool('正文 #运营 ', [], '', { start: 7, end: 7 }, { ...person, name: '#名字' });
  assert.deepEqual(bodyTagLabels(bodyTagSource(result.text, result.references)), ['运营']);
  assert.deepEqual(bodyTagLabels(serializeBodyReferences(result.text, result.references)), ['运营']);
});
test('draft roundtrip retains exact public references, rejecting malformed ranges', () => {
  const result = insertBodyTool('正文 ', [], '', { start: 3, end: 3 }, person);
  const record = { version: 1, id: 'draft-probe-1', ownerId: 'owner', mode: 'post', updatedAt: new Date().toISOString(), form: { ...emptyPublishDraft(), body: result.text, references: result.references } };
  assert.deepEqual(readSavedDraft(JSON.parse(JSON.stringify(record)), 'owner').form.references, result.references);
  assert.throws(() => readSavedDraft({ ...record, form: { ...record.form, references: [{ ...result.references[0], id: 'bad' }] } }, 'owner'), /引用信息/);
  assert.equal(validBodyReferences('abc', [{ start: 0, end: 10, kind: 'person', id, label: 'abc' }]).length, 0);
});
test('serialized overhead cannot bypass storage bounds; derived titles contain no hidden IDs', () => {
  const result = insertBodyTool('x'.repeat(29990), [], '', { start: 0, end: 0 }, person);
  assert.throws(() => serializeBodyReferences(result.text, result.references), /长度限制/);
  assert.equal(derivePublishTitle(`[@同名用户](seaxx://person/${id}) 一起交流`), '@同名用户 一起交流');
});
