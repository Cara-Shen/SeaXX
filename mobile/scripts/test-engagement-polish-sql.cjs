// Local socket-only empty database. Execute the exact activation guard in a
// rollback, not the hosted BEGIN/COMMIT or receipt. Never reads app credentials.
const { execFileSync } = require('node:child_process');
const { mkdtempSync, readFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const bin = '/opt/homebrew/opt/postgresql@15/bin';
const scratch = mkdtempSync(path.join(tmpdir(), 'seaxx-engagement-guard-'));
const data = path.join(scratch, 'cluster');
let started = false;
try {
  execFileSync(path.join(bin, 'initdb'), ['-D', data, '--auth-local=trust', '--auth-host=reject', '--no-locale', '--encoding=UTF8'], { stdio: 'pipe' });
  execFileSync(path.join(bin, 'pg_ctl'), ['-D', data, '-l', path.join(scratch, 'postgres.log'), '-o', `-k ${scratch} -c listen_addresses='' -c unix_socket_permissions=0700`, '-w', 'start'], { stdio: 'pipe' });
  started = true;
  const { buildEngagementPolishSql } = require('./engagement-polish-sql.mjs');
  const artifact = buildEngagementPolishSql();
  const guard = artifact.slice(artifact.indexOf('do $engagement_activation$'), artifact.indexOf("notify pgrst,'reload schema';"));
  const fixture = readFileSync(path.resolve(__dirname, '../tests/comment-discussion.sql'), 'utf8').split('\\ir ../supabase/migrations/202610130001_comment_discussion.sql')[0];
  const schema = `create table auth.users(id uuid); create table auth.identities(id uuid); create table auth.sessions(id uuid); create schema storage; create table storage.objects(id uuid);
alter table public.profiles add column region text; alter table public.posts add column published_at timestamptz;
create table public.saved_items(id uuid,profile_id uuid,post_id uuid);
alter table public.saved_items enable row level security;
` + readFileSync(path.resolve(__dirname, '../supabase/migrations/202610080001_social_feed.sql'), 'utf8');
  const sql = fixture + schema + guard + `
select public.profile_social_counts('22222222-2222-4222-8222-222222222222');
select public.profile_received_saves('22222222-2222-4222-8222-222222222222');
rollback;`;
  process.stdout.write(execFileSync(path.join(bin, 'psql'), ['-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-h', scratch, '-d', 'postgres'], { encoding: 'utf8', input: sql }));
  console.log('Exact three-migration preservation guard PASS (rolled back)');
} catch (error) { console.error(error.stderr?.toString() || error.message); process.exitCode = 1; }
finally {
  if (started) execFileSync(path.join(bin, 'pg_ctl'), ['-D', data, '-m', 'fast', '-w', 'stop'], { stdio: 'pipe' });
  console.log('Local temporary database stopped; evidence: ' + scratch);
}
