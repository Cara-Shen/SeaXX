import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildDefaultNameSql } from '../scripts/default-name-sql.mjs';

const migration = readFileSync(new URL('../supabase/migrations/202610120001_default_display_name.sql', import.meta.url), 'utf8');
test('default-name migration only replaces the five existing function bodies without changing permissions', () => {
  assert.equal((migration.match(/create or replace function/g) ?? []).length, 5);
  assert.equal(/\b(grant|revoke|alter table|drop|delete from|update public\.|update auth\.)\b/i.test(migration.replace(/^--.*$/gm, '')), false);
  assert.equal(/'momo'|'新用户'/.test(migration), false);
  assert.match(migration, /coalesce\(nullif\(btrim\(new\.raw_user_meta_data ->> 'display_name'\), ''\), 'xx'\)/);
});

test('chat default-name migration preserves authorization and private-name masking', () => {
  assert.match(migration, /case when peer\.is_public then peer\.display_name else 'xx' end/);
  assert.match(migration, /case when p\.is_public then p\.display_name else 'xx' end/);
  assert.match(migration, /public\.dm_can_read_thread\(p_thread_id\)/);
  assert.match(migration, /public\.event_group_access\(p_event_id\)/);
  assert.equal((migration.match(/security definer set search_path = ''/g) ?? []).length, 5);
});

test('Dev rename artifact restricts exactly eight sealed personas and protects unrelated data', () => {
  const sql = buildDefaultNameSql();
  assert.match(sql, /hvzsbfvbepvcmofinexr/);
  for (let i = 1; i <= 8; i++) assert.ok(sql.includes(`xx·示例0${i}`));
  assert.equal(sql.includes('xx·示例09'), false);
  assert.match(sql, /Seed identity\/name changed or already renamed/);
  assert.match(sql, /Existing function differs from reviewed source/);
  assert.match(sql, /Function signature\/security changed/);
  assert.match(sql, /Unrelated data changed; rolling back/);
  assert.match(sql, /where id=\(target->>'id'\)::uuid/);
  assert.equal(/\b(delete from|truncate|grant|revoke)\s/i.test(sql.replace(/^--.*$/gm, '')), false);
});
