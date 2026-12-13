import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSeedNumberedNameSql } from '../scripts/seed-numbered-name-sql.mjs';

const sql = buildSeedNumberedNameSql();

test('numbered-name correction uses the exact eight sealed IDs and seven-digit labels', () => {
  const targets = JSON.parse(sql.match(/\$targets\$(.*?)\$targets\$/s)[1]);
  assert.equal(targets.length, 8);
  assert.equal(new Set(targets.map(t => t.id)).size, 8);
  for (let i = 1; i <= 8; i++) {
    assert.deepEqual(targets[i - 1], {
      id: `ec120000-0000-4000-8000-${String(i).padStart(12, '0')}`,
      old_name: `xx·示例${String(i).padStart(2, '0')}`,
      new_name: `xx_${String(i).padStart(7, '0')}`,
    });
  }
});

test('numbered-name correction retains batch, non-login and unrelated-data protections', () => {
  for (const guard of ['hvzsbfvbepvcmofinexr', 'seaxx-cold-start-20261012-v1', 'source_sha256',
    'u.email_confirmed_at is null', 'u.banned_until>now()', 'auth.identities', 'auth.sessions',
    'Seed identity/name changed or already numbered', 'Numbered display name already exists',
    'Display-name confirmation mismatch', 'Function content/security changed', 'Unrelated data changed; rolling back']) {
    assert.ok(sql.includes(guard), guard);
  }
  assert.match(sql, /where id=\(target->>'id'\)::uuid/);
  assert.match(sql, /begin isolation level repeatable read/);
  assert.match(sql, /for update of p,u/);
});

test('numbered-name correction does not alter defaults, privileges, content or login state', () => {
  const statements = sql.replace(/^--.*$/gm, '');
  assert.equal(/\b(create|alter|drop|delete|truncate|grant|revoke)\s/i.test(statements), false);
  assert.equal(/update (?:public\.posts|auth\.(?:sessions|identities))/i.test(statements), false);
  assert.equal(/set (?:encrypted_password|banned_until|raw_app_meta_data)/i.test(statements), false);
  assert.equal(sql.includes('202610120001_default_display_name.sql'), false);
});
