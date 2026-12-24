import test from 'node:test';
import assert from 'node:assert/strict';
import { clearChatDrafts, readDraft, subscribeDrafts, writeDraft } from '../src/utils/chat-drafts.ts';
import { destination, moveImage } from '../src/utils/media-order.ts';
import { splitDisplayPlace, withPlace } from '../src/utils/post-place.ts';
import { canJoinGroup, groupAccessLabel } from '../src/utils/event-groups.ts';
import { eventLinks } from '../src/utils/event-discovery.ts';

test('draft lives only in the current session, isolated by owner and peer', () => {
  let changes = 0;
  const stop = subscribeDrafts(() => changes++);
  writeDraft(null, 'b', 'guest');
  writeDraft('a', undefined, 'pending');
  assert.equal(changes, 0);
  writeDraft('a', 'b', ' 第一行\n第二行 ');
  writeDraft('a', 'c', 'different conversation');
  writeDraft('b', 'a', 'different owner');
  assert.equal(readDraft('a', 'b'), ' 第一行\n第二行 ');
  writeDraft('a', 'b', '');
  assert.equal(readDraft('a', 'b'), '');
  assert.equal(readDraft('a', 'c'), 'different conversation');
  assert.equal(readDraft('b', 'a'), 'different owner');
  stop();
  clearChatDrafts();
  assert.equal(changes, 4);
  assert.equal(readDraft('a', 'c'), '');
  assert.equal(readDraft('b', 'a'), '');
});

test('a drag moves the crop and identity together and leaves the undo snapshot intact', () => {
  const [a, b, c] = ['A', 'B', 'C'].map(uri => ({ uri, storagePath: 'original/' + uri, width: 300, height: 400 }));
  const initial = [a, b, c];
  assert.equal(moveImage(initial, 1, destination(1, 25, 3)), initial);
  const next = moveImage(initial, 2, destination(2, -95, 3));
  assert.deepEqual(next, [a, c, b]);
  assert.equal(next[1], c);
  assert.deepEqual(moveImage(next, 2, destination(2, -700, 3)), [b, a, c]);
  assert.deepEqual(moveImage(next, 0, destination(0, 700, 3)), [c, b, a]);
  assert.deepEqual(initial, [a, b, c]);
});

test('only an unambiguous legacy catalog line in an event is lifted out for display', () => {
  const legacy = 'test pos\n📍 洛杉矶 · Los Angeles, CA\nt';
  assert.equal(splitDisplayPlace(legacy, true).city.id, 'los-angeles');
  assert.equal(splitDisplayPlace(legacy, true).body, 'test pos\nt');
  assert.equal(splitDisplayPlace(legacy, false).body, legacy);
  for (const value of [legacy + legacy, legacy.replace('CA', 'TX'), legacy.replace('CA', 'CA other')]) {
    assert.equal(splitDisplayPlace(value, true).body, value);
  }
  assert.equal(splitDisplayPlace(withPlace('正文', 'los-angeles'), true).body, '正文');
});

test('cancelled event removes both links and bars join and rejoin', () => {
  const event = { cancelled: true, startsAt: '2099-01-01', format: 'online', onlineUrl: 'https://meet.example', registrationUrl: 'https://signup.example' };
  assert.deepEqual(eventLinks(event), []);
  for (const membership of [null, 'left', 'removed']) {
    const state = { enabled: true, cancelled: true, membership };
    assert.equal(canJoinGroup(state), false);
    assert.doesNotMatch(groupAccessLabel(state), /再次加入可恢复/);
  }
});
