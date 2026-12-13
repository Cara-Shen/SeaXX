// Fresh synthetic local PostgreSQL only; no .env or hosted connection.
const { execFileSync } = require('node:child_process');
const { mkdtempSync, readFileSync } = require('node:fs');
const path = require('node:path');
const scratch = mkdtempSync(path.join(require('node:os').tmpdir(), 'seaxx-search-'));
const bin = '/opt/homebrew/opt/postgresql@15/bin', user = 'seaxx_search_local', data = path.join(scratch, 'cluster');
let started = false;
try {
  execFileSync(path.join(bin, 'initdb'), ['-D',data,'-U',user,'--auth-local=trust','--auth-host=reject','--no-locale','--encoding=UTF8'], { stdio:'pipe' });
  execFileSync(path.join(bin, 'pg_ctl'), ['-D',data,'-l',path.join(scratch,'postgres.log'),'-o',`-k ${scratch} -c listen_addresses='' -c unix_socket_permissions=0700`,'-w','start'], { stdio:'pipe' }); started=true;
  const artifact = require('./search-filters-activation-sql.mjs').buildSearchFiltersSql();
  const guard = artifact.slice(artifact.indexOf('do $search_activation$'),artifact.indexOf("notify pgrst,'reload schema';"));
  const replay = `do $replay$ begin begin execute $guard$${guard}$guard$; raise exception 'Replay unexpectedly succeeded'; exception when others then if sqlerrm<>'Post search already exists; do not replay' then raise; end if; end; end $replay$;`;
  const sql = readFileSync(path.resolve(__dirname,'../tests/search-filters.sql'),'utf8').replace('-- SEARCH_ACTIVATION',()=>guard).replace('-- REPLAY_CHECK',()=>replay);
  process.stdout.write(execFileSync(path.join(bin,'psql'),['-X','-qAt','-v','ON_ERROR_STOP=1','-h',scratch,'-U',user,'-d','postgres'],{input:sql,encoding:'utf8',maxBuffer:8*1024*1024}));
} catch(error) { console.error(error.stderr?.toString()||error.message);process.exitCode=1; }
finally { if(started)execFileSync(path.join(bin,'pg_ctl'),['-D',data,'-m','fast','-w','stop'],{stdio:'pipe'}); console.log(`Synthetic fixture: ${scratch}`); }
