import assert from 'node:assert/strict';
import test from 'node:test';
import { activeMention, insertMention } from '../src/utils/body-mentions.ts';
import { parseBodyReferences, serializeBodyReferences, insertBodyTool } from '../src/utils/body-references.ts';
const person = { id: '12345678-1234-4123-8123-123456789012', name: '同行 Alice' };
const caret = body => ({ start: body.length, end: body.length });
test('typed @/fullwidth @ activates only the current public-name token', () => {
  for (const body of ['@', '你好 @同行', '（@ali', ' \n＠同行']) assert.ok(activeMention(body, [], caret(body)));
  for (const body of ['cara@example.com', 'https://example.com/@alice', '`@alice`', '```\n@alice', '@alice 已经结束', '@' + 'a'.repeat(41)]) assert.equal(activeMention(body, [], caret(body)), null, body);
  assert.equal(activeMention('@alice', [], { start: 2, end: 4 }), null);
});
test('selection replaces the exact typed range, retains surrounding text and binds stable identity', () => {
  const body = '前文 @ali 后文', selection = { start: 7, end: 7 }, token = activeMention(body, [], selection);
  const result = insertMention(body, [], selection, token, person);
  assert.equal(result.text, '前文 @同行 Alice  后文');
  assert.equal(result.references[0].id, person.id);
  assert.equal(activeMention(result.text, result.references, { start: result.references[0].end, end: result.references[0].end }), null);
  assert.deepEqual(parseBodyReferences(serializeBodyReferences(result.text, result.references)), { text: result.text, references: result.references });
});
test('caret inside an unfinished token replaces its remainder and stale choices do nothing', () => {
  const body = '@alice', selection = { start: 3, end: 3 }, token = activeMention(body, [], selection);
  assert.equal(token.end, body.length);
  assert.equal(insertMention(body, [], selection, token, person).text, '@同行 Alice ');
  assert.equal(insertMention('@bob', [], { start: 4, end: 4 }, token, person), null);
  assert.equal(insertMention(body, [], { start: 0, end: 0 }, token, person), null);
});
test('@ toolbar insertion creates a separate token without binding arbitrary names', () => {
  const result = insertBodyTool('正文', [], '@', { start: 2, end: 2 });
  assert.equal(result.text, '正文 @'); assert.equal(result.references.length, 0);
  assert.equal(activeMention(result.text, [], caret(result.text)).query, '');
});
