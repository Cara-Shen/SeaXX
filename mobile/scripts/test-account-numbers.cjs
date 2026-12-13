// Dedicated temporary local PostgreSQL cluster; no app config or cloud access.
const assert = require('node:assert/strict');
const { execFileSync, execFile } = require('node:child_process');
const { mkdtempSync, readFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { promisify } = require('node:util');
const exec = promisify(execFile);
const bin = '/opt/homebrew/opt/postgresql@15/bin';
const scratch = mkdtempSync(path.join(tmpdir(), 'seaxx-account-numbers-'));
const data = path.join(scratch, 'cluster'), user = 'seaxx_local_qa';
const connection = ['-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-h', scratch, '-p', '5432', '-U', user, '-d', 'postgres'];
let started = false;
(async () => {
  try {
    execFileSync(path.join(bin, 'initdb'), ['-D', data, '-U', user, '--auth-local=trust', '--auth-host=reject', '--no-locale', '--encoding=UTF8'], { stdio: 'pipe' });
    execFileSync(path.join(bin, 'pg_ctl'), ['-D', data, '-l', path.join(scratch, 'postgres.log'), '-o', `-k ${scratch} -c listen_addresses='' -c unix_socket_permissions=0700`, '-w', 'start'], { stdio: 'pipe' });
    started = true;
    const { buildAccountNumberActivationSql } = require('./account-number-activation-sql.mjs');
    const artifact = buildAccountNumberActivationSql(10);
    const guard = artifact.slice(artifact.indexOf('do $account_numbers_activation$'),artifact.indexOf("notify pgrst,'reload schema';"));
    const fixture = readFileSync(path.resolve(__dirname,'../tests/account-numbers.sql'),'utf8')
      .replace('\\ir ../supabase/migrations/202610120002_account_numbers.sql',()=>guard);
    process.stdout.write(execFileSync(path.join(bin, 'psql'), connection, { encoding: 'utf8', input: fixture }));
    const results = await Promise.all(Array.from({ length: 12 }, (_, i) => {
      const id = `a1000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`;
      return exec(path.join(bin, 'psql'), [...connection, '-c', `insert into auth.users(id) values('${id}'); select account_number from public.profiles where id='${id}';`]);
    }));
    const numbers = results.map(result => result.stdout.trim());
    assert.equal(new Set(numbers).size, 12);
    assert.ok(numbers.every(n => /^[0-9]{7}$/.test(n)));
    console.log('12 concurrent registrations: unique seven-digit numbers PASS');
    execFileSync(path.join(bin, 'psql'), [...connection, '-c', `select setval('public.profile_account_number_seq',9999999,true); do $$ declare old_count bigint; begin select count(*) into old_count from auth.users; begin insert into auth.users(id) values('a2000000-0000-4000-8000-000000000001'); raise exception 'Exhausted sequence silently wrapped'; exception when sqlstate '2200H' then null; end; if (select count(*) from auth.users)<>old_count then raise exception 'Partial account survived exhaustion'; end if; end $$;`], { stdio: 'pipe' });
    console.log('Number exhaustion: fails without truncation/reuse/partial account PASS');
  } finally {
    if (started) execFileSync(path.join(bin, 'pg_ctl'), ['-D', data, '-m', 'fast', '-w', 'stop'], { stdio: 'pipe' });
    console.log(`Local QA ${started ? 'cluster stopped; files' : 'files'} retained for inspection: ${scratch}`);
  }
})().catch(error => { console.error(error.stderr?.toString() || error.message); process.exitCode = 1; });
