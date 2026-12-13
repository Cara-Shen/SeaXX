import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildAccountNumberActivationSql } from '../scripts/account-number-activation-sql.mjs';

const sql = readFileSync(new URL('../supabase/migrations/202610120002_account_numbers.sql', import.meta.url), 'utf8');
test('account-number schema bounds seven-digit strings without replacing UUID identity', () => {
  assert.match(sql, /add column account_number text/);
  assert.match(sql, /unique\(account_number\)/);
  assert.match(sql, /maxvalue 9999999 start 1 no cycle/);
  assert.match(sql, /check\(account_number ~ '\^\[0-9\]\{7\}\$' and account_number<>'0000000'\)/);
  assert.equal(/alter column id|drop.*constraint|update auth\.users|update public\.posts/i.test(sql), false);
});
test('number backfill preserves timestamps/search under a lock and restores both non-security triggers', () => {
  assert.match(sql, /lock table public.profiles in share row exclusive mode/);
  for (const name of ['profiles_set_updated_at', 'profiles_sync_search']) {
    assert.match(sql, new RegExp(`disable trigger ${name}`));
    assert.match(sql, new RegExp(`enable trigger ${name}`));
  }
  assert.doesNotMatch(sql, /disable trigger all|disable row level security|session_replication_role/i);
});
test('number activation is fresh-only and guards every unrelated row, ACL and original trigger', () => {
  const artifact = buildAccountNumberActivationSql();
  assert.match(artifact, /already present; do not replay/);
  assert.match(artifact, /Unexpected signup trigger/);
  assert.match(artifact, /Existing application\/Auth\/Storage data changed beyond numbers/);
  assert.match(artifact, /next_columns is distinct from old_columns/);
  assert.match(artifact, /next_triggers is distinct from old_triggers/);
  assert.match(artifact, /Allocated map differs/);
  assert.doesNotMatch(artifact, /update auth\.|insert into auth\.users/i);
});
test('server allocation rejects client edits and never grants allocation privileges', () => {
  assert.match(sql, /revoke all on sequence public\.profile_account_number_seq from public, anon, authenticated/);
  assert.match(sql, /raise exception 'Account number is server managed' using errcode='42501'/);
  assert.match(sql, /new\.account_number := lpad\(nextval/);
  assert.match(sql, /new\.display_name := 'xx_'\|\|new\.account_number/);
  assert.equal(/grant update|grant .* on sequence|grant .*assign_profile_account_number/i.test(sql), false);
  assert.match(sql, /Numbered seed batch differs; stop and review/);
});
