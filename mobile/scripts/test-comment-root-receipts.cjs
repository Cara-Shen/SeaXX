// Fresh Unix-socket-only local PostgreSQL, no application/cloud configuration.
// BASELINE=1 deliberately reproduces the pre-fix INSERT RETURNING failure.
const { execFileSync } = require('node:child_process');
const { mkdtempSync, readFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const bin = '/opt/homebrew/opt/postgresql@15/bin';
const scratch = mkdtempSync(path.join(tmpdir(), 'seaxx-comment-receipt-'));
let started = false;
try {
  execFileSync(bin + '/initdb', ['-D', scratch + '/data', '--auth-local=trust', '--auth-host=reject', '--no-locale', '--encoding=UTF8'], { stdio: 'pipe' });
  execFileSync(bin + '/pg_ctl', ['-D', scratch + '/data', '-l', scratch + '/server.log', '-o', `-k ${scratch} -c listen_addresses='' -c unix_socket_permissions=0700`, '-w', 'start'], { stdio: 'pipe' });
  started = true;
  const source = readFileSync(path.resolve(__dirname, '../tests/comment-discussion.sql'), 'utf8');
  const base = source.split('\\ir ../supabase/migrations/202610130001_comment_discussion.sql')[0];
  const discussion = readFileSync(path.resolve(__dirname, '../supabase/migrations/202610130001_comment_discussion.sql'), 'utf8');
  let repair = process.env.BASELINE === '1' ? '' : readFileSync(path.resolve(__dirname, '../supabase/migrations/202610140002_comment_root_receipts.sql'), 'utf8');
  let metadata = '';
  if (process.env.GUARD === '1') {
    const artifact = require('./comment-root-receipts-sql.mjs').buildRootReceiptRepairSql();
    repair = artifact.slice(artifact.indexOf('do $root_receipt_repair$'), artifact.indexOf("notify pgrst,'reload schema';"));
    metadata = 'create table auth.users(id uuid);create table auth.identities(id uuid);create table auth.sessions(id uuid);create schema storage;create table storage.objects(id uuid);';
  }
  const probe = readFileSync(path.resolve(__dirname, '../tests/comment-root-receipts.sql'), 'utf8');
  process.stdout.write(execFileSync(bin + '/psql', ['-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-h', scratch, '-d', 'postgres'], { encoding: 'utf8', input: base + discussion + metadata + probe.replace('-- APPLY_ROOT_RECEIPT_REPAIR', repair) }));
} catch (error) { console.error(error.stderr?.toString() || error.message); process.exitCode = 1; }
finally {
  if (started) execFileSync(bin + '/pg_ctl', ['-D', scratch + '/data', '-m', 'fast', '-w', 'stop'], { stdio: 'pipe' });
  console.log('Temporary database stopped; evidence: ' + scratch);
}
