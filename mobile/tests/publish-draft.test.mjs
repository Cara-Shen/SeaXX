import assert from 'node:assert/strict';
import test from 'node:test';
import { createSingleFlight, derivePublishTitle, emptyPublishDraft, hasPublishDraft, preparePublishText } from '../src/utils/publish-draft.ts';

test('blank publishing forms are independent and default taxonomy does not trigger warnings', () => {
  const post = emptyPublishDraft('operations');
  const event = emptyPublishDraft('operations');
  post.title = '动态标题';
  post.tagIds.push('test-tag');
  assert.equal(event.title, '');
  assert.deepEqual(event.tagIds, []);
  assert.equal(hasPublishDraft(event, 'operations'), false);
  assert.equal(hasPublishDraft(post, 'operations'), true);
  assert.equal(hasPublishDraft({...event, title:'  ', body:'\n'}, 'operations'), false);
});

test('all media, taxonomy and event inputs count as unsent content, including hidden links', () => {
  const draft = emptyPublishDraft('operations');
  for (const change of [{body:'内容'}, {selectedImage:{uri:'file://test.png'}}, {topicCode:'events'}, {tagIds:['tag']}, {startsAt:'2026-11-12 18:30'}, {eventFormat:'online'}, {locationName:'LA'}, {region:'CA'}, {onlineUrl:'https://example.com'}, {registrationUrl:'https://example.com/register'}]) {
    assert.equal(hasPublishDraft({...draft, ...change}, 'operations'), true);
  }
});

test('a fresh standalone form does not mutate a previously saved form or its image', () => {
  const saved = { ...emptyPublishDraft('operations'), body: '动态正文', selectedImage: { uri: 'file://test.png' } };
  const fresh = emptyPublishDraft('operations');
  assert.equal(hasPublishDraft(fresh, 'operations'), false);
  fresh.tagIds.push('new-tag');
  assert.equal(saved.body, '动态正文'); assert.equal(saved.selectedImage.uri, 'file://test.png');
  assert.deepEqual(saved.tagIds, []);
});

test('publishing text derives only a missing title, trims inputs and preserves whole Unicode characters', () => {
  assert.deepEqual(preparePublishText(' ', ' 正文第一行\n第二行 '), {title:'正文第一行',body:'正文第一行\n第二行'});
  assert.equal(preparePublishText('', '😀'.repeat(170)).title, '😀'.repeat(160));
  assert.deepEqual(preparePublishText(' 指定标题 ', ' 正文内容 '), {title:'指定标题',body:'正文内容'});
});

test('an optional title falls back to subsequent body lines when the opening is short', () => {
  const body = '求助\n\n想认识做洛杉矶仓储的朋友';
  assert.deepEqual(preparePublishText('', body), {title:'求助 想认识做洛杉矶仓储的朋友', body});
  assert.deepEqual(preparePublishText('', ' Hi\r\n  Looking for collaborators '), {
    title:'Hi Looking for collaborators', body:'Hi\r\n  Looking for collaborators',
  });
  assert.deepEqual(preparePublishText('我的标题', body), {title:'我的标题', body});
});

test('fallback title stays bounded without rewriting the body or accepting whitespace-only titles', () => {
  const body = `😀\n${'😀'.repeat(170)}`;
  const prepared = preparePublishText('', body);
  assert.equal(prepared.title, `😀 ${'😀'.repeat(158)}`);
  assert.equal(Array.from(prepared.title).length, 160);
  assert.equal(prepared.body, body);
  assert.equal(derivePublishTitle(' 正常的开头\r\n后续正文 '), '正常的开头');
  assert.equal(derivePublishTitle(' \n '), '');
  assert.throws(() => preparePublishText('', '字\n   \n字'), /至少需要 4/);
});

test('invalid short and overlong publishing text fails before writes', () => {
  assert.throws(() => preparePublishText('', '😀😀'), /4/);
  assert.throws(() => preparePublishText('短', '正文足够长'), /正文开头/);
  assert.throws(() => preparePublishText('题'.repeat(161), '正文内容'), /160/);
  assert.throws(() => preparePublishText('有效标题', '文'.repeat(30001)), /30000/);
});

test('single-flight starts synchronously and rejects duplicate work while publishing', async () => {
  const gate = createSingleFlight();
  let release;
  let calls = 0;
  const first = gate.run(async () => { calls++; return await new Promise((resolve) => { release = resolve; }); });
  assert.equal(gate.busy, true);
  assert.equal(await gate.run(async () => { calls++; }), undefined);
  release('post-id');
  assert.equal(await first, 'post-id');
  assert.equal(calls, 1);
  assert.equal(gate.busy, false);
});

test('a failed submission releases the gate and preserves input for deliberate retry', async () => {
  const gate = createSingleFlight();
  const draft = {...emptyPublishDraft(), title:'有效标题', body:'正文内容'};
  await assert.rejects(gate.run(async () => { throw new Error('Network failure'); }));
  assert.equal(gate.busy, false);
  assert.equal(draft.body, '正文内容');
  assert.equal(await gate.run(async () => 'retried-id'), 'retried-id');
});
