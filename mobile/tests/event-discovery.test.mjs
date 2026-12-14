import assert from 'node:assert/strict';
import test from 'node:test';
import { eventLinks, publishedEventPostId } from '../src/utils/event-discovery.ts';

test('event discovery chooses the newest public post, not an accessible draft', () => {
  const posts = [
    { id: 'draft', status: 'draft', published_at: '2026-12-01T00:00:00Z' },
    { id: 'old', status: 'published', published_at: '2026-10-01T00:00:00Z' },
    { id: 'new', status: 'published', published_at: '2026-11-01T00:00:00Z' },
    { id: 'hidden', status: 'hidden', published_at: '2026-12-02T00:00:00Z' },
  ];
  assert.equal(publishedEventPostId(posts), 'new');
  assert.equal(posts[0].id, 'draft', 'selection does not mutate the input');
  assert.equal(publishedEventPostId([posts[0], posts[3]]), undefined);
  assert.equal(publishedEventPostId(), undefined);
});

test('event post selection is stable for equal publish times', () => {
  const posts = ['b', 'a'].map((id) => ({ id, status: 'published', published_at: null }));
  assert.equal(publishedEventPostId(posts), 'a');
});

test('online and registration URLs remain separate when different', () => {
  const links = eventLinks({ startsAt: '2099-01-01T12:00:00Z', format: 'hybrid', onlineUrl: 'https://meeting.example/room', registrationUrl: 'https://signup.example/event' });
  assert.deepEqual(links.map((link) => link.label), ['线上参与链接', '报名链接']);
  assert.equal(links[0].host, 'meeting.example');
});

test('the same canonical link is shown only once', () => {
  const links = eventLinks({ startsAt: '2099-01-01T12:00:00Z', format: 'online', onlineUrl: ' https://example.com ', registrationUrl: 'https://example.com/' });
  assert.equal(links.length, 1);
  assert.equal(links[0].label, '参与 / 报名链接');
});

test('in-person events do not expose stale online links', () => {
  assert.deepEqual(eventLinks({ startsAt: '2099-01-01T12:00:00Z', format: 'in_person', onlineUrl: 'https://meeting.example' }), []);
  assert.equal(eventLinks({ startsAt: '2099-01-01T12:00:00Z', format: 'in_person', registrationUrl: 'https://signup.example' })[0].label, '报名链接');
});

test('registration closes at the explicit end or, when absent, at the start', () => {
  const event = { format: 'in_person', startsAt: '2026-12-14T12:00:00-08:00', registrationUrl: 'https://signup.example' };
  const start = Date.parse('2026-12-14T20:00:00Z');
  const scheduled = { ...event, endsAt: '2026-12-14T21:00:00Z' };
  assert.equal(eventLinks(event, start - 1)[0].action, '前往报名');
  assert.deepEqual(eventLinks(event, start), []);
  assert.equal(eventLinks(scheduled, start)[0].action, '前往报名');
  assert.deepEqual(eventLinks(scheduled, start + 3600000), []);
  assert.deepEqual(eventLinks({ ...event, startsAt: 'invalid' }, start), []);
  assert.equal(eventLinks({ ...event, startsAt: scheduled.endsAt }, start)[0].action, '前往报名');
});

test('empty, malformed, unsafe-scheme and credential-bearing links are omitted', () => {
  for (const value of ['', '   ', 'not a url', '//example.com', 'https:example.com', 'https:/example.com', 'javascript:alert(1)', 'data:text/html,hello', 'file:///tmp/file', 'https://user:secret@example.com', 'https://exam\nple.com']) {
    assert.deepEqual(eventLinks({ startsAt: '2099-01-01T12:00:00Z', format: 'online', onlineUrl: value, registrationUrl: value }), [], value);
  }
  assert.equal(eventLinks({ startsAt: '2099-01-01T12:00:00Z', format: 'online', onlineUrl: 'http://example.com' }).length, 1);
});
