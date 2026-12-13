import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildDirectChatMediaSql } from '../scripts/direct-chat-media-sql.mjs';
test('chat-media schema is private, immutable and retains original message send rules', () => {
  const sql=readFileSync(new URL('../supabase/migrations/202610150001_direct_chat_media.sql',import.meta.url),'utf8');
  assert.match(sql,/'direct-message-images', false, 5242880/);
  assert.match(sql,/public\.dm_can_read_thread\(m\.thread_id\)/);
  assert.match(sql,/new\.sender_id::text/);
  assert.match(sql,/is_public/);
  assert.equal(/create or replace|grant .*on public\.dm_messages|for update|for delete|update public\.|delete from|insert into public\.dm_messages/i.test(sql),false);
  assert.match(sql,/revoke all on function public\.dm_relationship\(uuid\) from public, anon/);
});
test('direct-media activation refuses replay and preserves existing application/Auth/storage/schema state', () => {
  const sql=buildDirectChatMediaSql();
  for(const phrase of ['hvzsbfvbepvcmofinexr','Already activated; do not replay','Unrelated schema, grants or storage changed','Unexpected PUBLIC execution','Existing data changed; rolling back','auth.users','auth.identities','auth.sessions','storage.objects'])assert.ok(sql.includes(phrase),phrase);
  assert.equal(sql.includes('202610120002_account_numbers.sql'),false);
  assert.ok(sql.indexOf('commit;')>sql.indexOf('Existing data changed; rolling back'));
});
