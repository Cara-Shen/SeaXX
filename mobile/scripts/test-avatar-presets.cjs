// Isolated local PostgreSQL only. No application env or hosted credentials.
const {execFileSync}=require('node:child_process');
const {mkdtempSync,readFileSync}=require('node:fs');
const path=require('node:path');
const scratch=mkdtempSync(path.join(require('node:os').tmpdir(),'seaxx-avatar-presets-'));
const bin='/opt/homebrew/opt/postgresql@15/bin',user='seaxx_local_avatar',data=path.join(scratch,'cluster');
let started=false;
try{
 execFileSync(path.join(bin,'initdb'),['-D',data,'-U',user,'--auth-local=trust','--auth-host=reject','--no-locale','--encoding=UTF8'],{stdio:'pipe'});
 execFileSync(path.join(bin,'pg_ctl'),['-D',data,'-l',path.join(scratch,'postgres.log'),'-o',`-k ${scratch} -c listen_addresses='' -c unix_socket_permissions=0700`,'-w','start'],{stdio:'pipe'});started=true;
 const {buildAvatarPresetsSql}=require('./avatar-presets-activation-sql.mjs');
 const artifact=buildAvatarPresetsSql();
 const guard=artifact.slice(artifact.indexOf('do $avatar_presets_activation$'),artifact.indexOf("notify pgrst,'reload schema';"));
 let sql=readFileSync(path.join(__dirname,'../tests/avatar-presets.sql'),'utf8').replace(/\\ir (.+)/g,(_,file)=>readFileSync(path.resolve(__dirname,'../tests',file),'utf8'));
 sql=sql.replace('-- ACTIVATION_GUARD_INSERT',()=>guard).replace('-- ACTIVATION_REPLAY_INSERT',()=>`do $replay$ begin begin execute $guard$${guard}$guard$; raise exception 'Unexpected replay success'; exception when others then if sqlerrm<>'Presets already activated; do not replay' then raise; end if; end; end $replay$;`);
 process.stdout.write(execFileSync(path.join(bin,'psql'),['-X','-qAt','-v','ON_ERROR_STOP=1','-h',scratch,'-U',user,'-d','postgres'],{input:sql,encoding:'utf8'}));
}catch(error){console.error(error.stderr?.toString()||error.message);process.exitCode=1;}
finally{if(started)execFileSync(path.join(bin,'pg_ctl'),['-D',data,'-m','fast','-w','stop'],{stdio:'pipe'});console.log(`Local QA ${started?'cluster stopped; ':''}files retained: ${scratch}`);}
