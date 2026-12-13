import assert from 'node:assert/strict';
import test from 'node:test';
import { confirmPublication, PublicationUnconfirmedError } from '../src/utils/publication-confirmation.ts';

const reference = { postId: 'local-post', eventId: 'local-event' };
test('confirmed write does not add a second request', async () => {
  let writes = 0, reads = 0;
  await confirmPublication(reference, async () => { writes++; }, async () => { reads++; return true; });
  assert.equal(writes, 1); assert.equal(reads, 0);
});
test('lost final response is reconciled by an authoritative read, never another write', async () => {
  let writes = 0, reads = 0;
  await confirmPublication(reference, async () => { writes++; throw Error('lost response'); }, async () => { reads++; return true; });
  assert.equal(writes, 1); assert.equal(reads, 1);
});
test('unconfirmed or partially published state carries exact records for read-only checking', async () => {
  for (const read of [async () => false, async () => { throw Error('offline'); }]) {
    await assert.rejects(confirmPublication(reference, async () => { throw Error('lost'); }, read), error => {
      assert.ok(error instanceof PublicationUnconfirmedError);
      assert.deepEqual(error.reference, reference); assert.match(error.message, /核对发布结果/); return true;
    });
  }
});
