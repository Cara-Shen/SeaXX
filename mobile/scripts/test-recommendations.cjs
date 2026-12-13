// Synthetic fresh local PostgreSQL only; no .env, cloud or app accounts.
const { execFileSync } = require('node:child_process');
const { mkdtempSync, readFileSync } = require('node:fs');
const path = require('node:path');
const scratch = mkdtempSync(path.join(require('node:os').tmpdir(), 'seaxx-recommendations-'));
const bin = '/opt/homebrew/opt/postgresql@15/bin', user = 'seaxx_recommendation_local', data = path.join(scratch, 'cluster');
let started = false;
try {
  execFileSync(path.join(bin, 'initdb'), ['-D', data, '-U', user, '--auth-local=trust', '--auth-host=reject', '--no-locale', '--encoding=UTF8'], { stdio: 'pipe' });
  execFileSync(path.join(bin, 'pg_ctl'), ['-D', data, '-l', path.join(scratch, 'postgres.log'), '-o', `-k ${scratch} -c listen_addresses='' -c unix_socket_permissions=0700`, '-w', 'start'], { stdio: 'pipe' }); started = true;
  const root = path.resolve(__dirname, '..'), read = file => readFileSync(path.join(root, file), 'utf8');
  const artifact = require('./recommendation-activation-sql.mjs').buildRecommendationSql();
  const guard = artifact.slice(artifact.indexOf('do $recommendation_activation$'), artifact.indexOf("notify pgrst,'reload schema';"));
  const replay = `do $replay$ begin begin execute $guard$${guard}$guard$; raise exception 'Replay unexpectedly succeeded'; exception when others then if sqlerrm<>'Recommendation already exists; do not replay' then raise; end if; end; end $replay$;`;
  const commentVisibility = read('supabase/migrations/202610130001_comment_discussion.sql').match(/create function public\.comment_visible\([^]*?\$\$;/)[0];
  const sql = read('tests/recommendations.sql').replace('-- DISCOVERY_BASELINE', () => read('supabase/migrations/202611100002_discovery_metrics.sql'))
    .replace('-- COMMENT_VISIBILITY', () => commentVisibility).replace('-- RECOMMENDATION_ACTIVATION', () => guard).replace('-- REPLAY_CHECK', () => replay);
  process.stdout.write(execFileSync(path.join(bin, 'psql'), ['-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-h', scratch, '-U', user, '-d', 'postgres'], { input: sql, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }));
} catch (error) { console.error(error.stderr?.toString() || error.message); process.exitCode = 1; }
finally { if (started) execFileSync(path.join(bin, 'pg_ctl'), ['-D', data, '-m', 'fast', '-w', 'stop'], { stdio: 'pipe' }); console.log(`Local fixture retained: ${scratch}`); }
