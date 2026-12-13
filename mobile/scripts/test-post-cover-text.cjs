// Fresh socket-only synthetic database; never uses application configuration.
const { execFileSync } = require('node:child_process');
const { mkdtempSync, readFileSync } = require('node:fs');
const path = require('node:path');
const scratch = mkdtempSync(path.join(require('node:os').tmpdir(), 'seaxx-cover-text-'));
const bin = '/opt/homebrew/opt/postgresql@15/bin', user = 'seaxx_cover_local', data = path.join(scratch,'cluster');
let started = false;
try {
  execFileSync(path.join(bin,'initdb'),['-D',data,'-U',user,'--auth-local=trust','--auth-host=reject','--no-locale','--encoding=UTF8'],{stdio:'pipe'});
  execFileSync(path.join(bin,'pg_ctl'),['-D',data,'-l',path.join(scratch,'postgres.log'),'-o',`-k ${scratch} -c listen_addresses='' -c unix_socket_permissions=0700`,'-w','start'],{stdio:'pipe'});started=true;
  const artifact = require('./post-cover-text-activation-sql.mjs').buildPostCoverTextSql();
  const guard = artifact.slice(artifact.indexOf('do $cover_activation$'),artifact.indexOf("notify pgrst,'reload schema';"));
  const replay = `do $replay$ begin begin execute $guard$${guard}$guard$;raise exception 'Replay succeeded';exception when others then if sqlerrm<>'Post cover text already exists; do not replay' then raise;end if;end;end $replay$;`;
  const sql = readFileSync(path.resolve(__dirname,'../tests/post-cover-text.sql'),'utf8').replace('-- COVER_TEXT_ACTIVATION',()=>guard).replace('-- REPLAY_CHECK',()=>replay);
  process.stdout.write(execFileSync(path.join(bin,'psql'),['-X','-qAt','-v','ON_ERROR_STOP=1','-h',scratch,'-U',user,'-d','postgres'],{input:sql,encoding:'utf8',cwd:__dirname,maxBuffer:8*1024*1024}));
}catch(error){console.error(error.stderr?.toString()||error.message);process.exitCode=1;}
finally{if(started)execFileSync(path.join(bin,'pg_ctl'),['-D',data,'-m','fast','-w','stop'],{stdio:'pipe'});console.log(`Synthetic fixture: ${scratch}`);}
