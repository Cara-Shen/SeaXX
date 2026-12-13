// Fresh Unix-socket-only local PostgreSQL. No application config/cloud access.
const { execFileSync } = require('node:child_process');
const { mkdtempSync, readFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const bin = '/opt/homebrew/opt/postgresql@15/bin';
const scratch = mkdtempSync(path.join(tmpdir(), 'seaxx-profile-social-'));
const data = path.join(scratch, 'cluster'), user = 'seaxx_local_qa';
let started = false;
try {
  execFileSync(path.join(bin,'initdb'),['-D',data,'-U',user,'--auth-local=trust','--auth-host=reject','--no-locale','--encoding=UTF8'],{stdio:'pipe'});
  execFileSync(path.join(bin,'pg_ctl'),['-D',data,'-l',path.join(scratch,'postgres.log'),'-o',`-k ${scratch} -c listen_addresses='' -c unix_socket_permissions=0700`,'-w','start'],{stdio:'pipe'});
  started = true;
  const { buildProfileSocialCountsSql } = require('./profile-social-counts-sql.mjs');
  const artifact = buildProfileSocialCountsSql();
  // Execute the exact DO preservation guard inside the fixture's rollback,
  // excluding outer BEGIN/COMMIT/NOTIFY/receipt (never a hosted receipt).
  const guard = artifact.slice(artifact.indexOf('do $social_counts_activation$'),artifact.indexOf("notify pgrst,'reload schema';"));
  const sql = readFileSync(path.resolve(__dirname,'../tests/profile-social-counts.sql'),'utf8')
    .replace('\\ir ../supabase/migrations/202610080001_social_feed.sql',()=>readFileSync(path.resolve(__dirname,'../supabase/migrations/202610080001_social_feed.sql'),'utf8'))
    .replace('\\ir ../supabase/migrations/202610120003_profile_social_counts.sql',()=>guard);
  process.stdout.write(execFileSync(path.join(bin,'psql'),['-X','-qAt','-v','ON_ERROR_STOP=1','-h',scratch,'-p','5432','-U',user,'-d','postgres'],{encoding:'utf8',input:sql}));
} catch(error) {
  console.error(error.stderr?.toString()||error.message);process.exitCode=1;
} finally {
  if(started) execFileSync(path.join(bin,'pg_ctl'),['-D',data,'-m','fast','-w','stop'],{stdio:'pipe'});
  console.log(`Local QA ${started?'cluster stopped; ':''}files retained: ${scratch}`);
}
