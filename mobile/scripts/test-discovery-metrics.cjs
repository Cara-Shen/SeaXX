// Fresh isolated Unix-socket PostgreSQL only; never reads .env or cloud keys.
const { execFileSync, execFile } = require('node:child_process');
const { mkdtempSync, readFileSync } = require('node:fs');
const path = require('node:path');
const scratch = mkdtempSync(path.join(require('node:os').tmpdir(), 'seaxx-discovery-'));
const bin = '/opt/homebrew/opt/postgresql@15/bin', user = 'seaxx_discovery_local', data = path.join(scratch, 'cluster');
let started = false;
void (async () => { try {
  execFileSync(path.join(bin, 'initdb'), ['-D', data, '-U', user, '--auth-local=trust', '--auth-host=reject', '--no-locale', '--encoding=UTF8'], { stdio: 'pipe' });
  execFileSync(path.join(bin, 'pg_ctl'), ['-D', data, '-l', path.join(scratch, 'postgres.log'), '-o', `-k ${scratch} -c listen_addresses='' -c unix_socket_permissions=0700`, '-w', 'start'], { stdio: 'pipe' }); started = true;
  const artifact = require('./discovery-activation-sql.mjs').buildDiscoveryMetricsSql();
  const guard = artifact.slice(artifact.indexOf('do $discovery_activation$'), artifact.indexOf("notify pgrst,'reload schema';"));
  const replay = `do $replay$ begin begin execute $guard$${guard}$guard$; raise exception 'Unexpected replay success'; exception when others then if sqlerrm<>'Discovery already exists; do not replay' then raise; end if; end; end $replay$;`;
  const sql = readFileSync(path.join(__dirname, '../tests/discovery-metrics.sql'), 'utf8').replace('-- DISCOVERY_ACTIVATION_INSERT', () => guard).replace('-- DISCOVERY_REPLAY_INSERT', () => replay);
  const args = ['-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-h', scratch, '-U', user, '-d', 'postgres'];
  process.stdout.write(execFileSync(path.join(bin, 'psql'), args, { input: sql, encoding: 'utf8' }));
  const ticket = execFileSync(path.join(bin, 'psql'), args, { input: `select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false); update public.post_view_windows set last_counted_at=now()-interval '25 hours'; select public.discovery_begin_view('20000000-0000-4000-8000-000000000001'); update public.post_view_windows set started_at=now()-interval '4 seconds';`, encoding: 'utf8' }).trim().split('\n').at(-1);
  if (!/^[0-9a-f-]{36}$/.test(ticket)) throw Error('No concurrency ticket');
  const confirm = `select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false); set role authenticated; select public.discovery_confirm_view('20000000-0000-4000-8000-000000000001','${ticket}');`;
  const results = await Promise.all([1, 2].map(() => new Promise((resolve, reject) => { const child = execFile(path.join(bin, 'psql'), args, { encoding: 'utf8' }, (error, stdout, stderr) => error ? reject(Error(stderr || error.message)) : resolve(stdout.trim().split('\n').at(-1))); child.stdin.end(confirm); })));
  if (results.sort().join(',') !== 'f,t') throw Error('Concurrent confirmation double-counted');
  const total = execFileSync(path.join(bin, 'psql'), args, { input: "select public.discovery_post_views('20000000-0000-4000-8000-000000000001');", encoding: 'utf8' }).trim();
  if (total !== '3') throw Error('Concurrent total differs');
  console.log('Two simultaneous local confirms: exactly one increment; total=3');
} catch (error) { console.error(error.stderr?.toString() || error.message); process.exitCode = 1; }
finally { if (started) execFileSync(path.join(bin, 'pg_ctl'), ['-D', data, '-m', 'fast', '-w', 'stop'], { stdio: 'pipe' }); console.log(`Local QA files retained: ${scratch}`); } })();
