import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildColdStartSql, approvedProject, approvedPackSha256 } from '../scripts/cold-start-sql.mjs';

const pack = JSON.parse(readFileSync(new URL('../content/cold-start-20261012.json',import.meta.url),'utf8'));

test('SQL generator seals only the exact approved Dev content, not real-team drafts', () => {
  const sql = buildColdStartSql(pack);
  assert.ok(sql.includes(approvedProject));
  assert.ok(sql.includes(approvedPackSha256));
  assert.match(sql, /begin isolation level repeatable read;/);
  assert.match(sql, /commit;\n-- A read receipt/);
  assert.match(sql, /payload->'demo_posts'/);
  assert.equal(sql.includes("payload->'launch_drafts'"), false);
  const modified = structuredClone(pack);
  modified.demo_posts[0].title = '未经确认的新内容';
  assert.throws(() => buildColdStartSql(modified), /specifically approved/);
});

test('SQL refuses collisions and checks original content and interactions before commit', () => {
  const sql = buildColdStartSql(pack);
  assert.match(sql, /Batch target collision or prior import/);
  assert.match(sql, /Preflight baseline changed/);
  assert.match(sql, /Existing content or interaction preservation failed/);
  assert.equal(/on conflict.*do update/i.test(sql), false);
  assert.equal(/^\s*(create table|alter table|grant |revoke )/im.test(sql), false);
  assert.equal(/^\s*(delete from|truncate )/im.test(sql), false);
  assert.equal(/insert into public\.(comments|post_likes|profile_follows|dm_messages|event_group_messages|events)/i.test(sql), false);
});

test('SQL keeps demo logins unavailable and stores a restricted exact-post manifest', () => {
  const sql = buildColdStartSql(pack);
  assert.match(sql, /demo_email,null,null,'2099-12-31/);
  assert.match(sql, /auth\.identities where user_id=any\(person_ids\)/);
  assert.match(sql, /auth\.sessions where user_id=any\(person_ids\)/);
  assert.match(sql, /'seaxx_seed',jsonb_build_object/);
  assert.match(sql, /'seed_only',true,'imported_at',transaction_timestamp\(\),'post_ids'/);
  assert.match(sql, /public\.set_owned_post_tags/);
});
