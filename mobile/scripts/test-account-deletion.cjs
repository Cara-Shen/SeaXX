// Disposable local Postgres. Only Auth, Storage and the search extension are simulated.
const { execFileSync } = require('node:child_process');
const { mkdtempSync, readFileSync, readdirSync, rmSync } = require('node:fs');
const path = require('node:path');
const { tmpdir } = require('node:os');
const bin = process.env.PG_BINDIR || '/opt/homebrew/opt/postgresql@15/bin';
const scratch = mkdtempSync(path.join(tmpdir(), 'seaxx-close-'));
const cluster = path.join(scratch, 'cluster');
const databaseUser = 'local_deletion_fixture';
const run = (command, args, options = {}) => execFileSync(path.join(bin, command), args, { encoding: 'utf8', ...options });
let started = false;
try {
  run('initdb', ['-D', cluster, '-U', databaseUser, '--auth-local=trust', '--auth-host=reject', '--no-locale', '--encoding=UTF8']);
  run('pg_ctl', ['-D', cluster, '-l', path.join(scratch,'log'), '-o', `-k ${scratch} -c listen_addresses='' -c unix_socket_permissions=0700`, '-w', 'start']);
  started = true;
  const connection = ['-Xq', '-v', 'ON_ERROR_STOP=1', '-h', scratch, '-U', databaseUser, '-d', 'postgres'];
  for (const name of ['comment-discussion', 'direct-messaging', 'company-event-groups']) {
    run('psql', [...connection, '-f', path.join(__dirname, '../tests', name + '.sql')]);
    console.log(name + ' fixture passed');
  }
  const dir = path.resolve(__dirname, '../supabase/migrations');
  const setup = readFileSync(path.join(__dirname, '../tests/account-deletion-fixture.sql'), 'utf8');
  const sql = readdirSync(dir).filter(name => name.endsWith('.sql')).sort().map(name => {
    const body = readFileSync(path.join(dir, name), 'utf8');
    return body.replace('create extension if not exists pgroonga with schema extensions;', '')
      .replace('using pgroonga(searchable_text)', '(searchable_text)');
  });
  const assertions = ['account-deletion', 'moderation', 'solo-refinement', 'build12'].map(name => readFileSync(path.join(__dirname, '../tests', name + '.sql'), 'utf8'));
  run('psql', connection,
    { input: ['begin;', setup, ...sql, ...assertions, 'rollback;'].join('\n'), stdio: ['pipe', 'inherit', 'inherit'] });
} finally {
  if (started) run('pg_ctl', ['-D', cluster, '-m', 'fast', '-w', 'stop']);
  rmSync(scratch, { recursive: true, force: true });
}
