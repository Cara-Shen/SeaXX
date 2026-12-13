// Fresh local Unix-socket-only PostgreSQL. No app .env, cloud or credentials.
const { execFileSync } = require('node:child_process');
const { mkdtempSync, readFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const bin = '/opt/homebrew/opt/postgresql@15/bin';
const scratch = mkdtempSync(path.join(tmpdir(), 'seaxx-chat-inbox-'));
const data = path.join(scratch, 'cluster'), user = 'seaxx_local_qa';
let started = false;
try {
 execFileSync(path.join(bin,'initdb'),['-D',data,'-U',user,'--auth-local=trust','--auth-host=reject','--no-locale','--encoding=UTF8'],{stdio:'pipe'});
 execFileSync(path.join(bin,'pg_ctl'),['-D',data,'-l',path.join(scratch,'postgres.log'),'-o',`-k ${scratch} -c listen_addresses='' -c unix_socket_permissions=0700`,'-w','start'],{stdio:'pipe'}); started=true;
 const { buildChatInboxActivationSql }=require('./chat-inbox-activation-sql.mjs');
 const artifact=buildChatInboxActivationSql();
 const guard=artifact.slice(artifact.indexOf('do $chat_activation$'),artifact.indexOf("notify pgrst,'reload schema';"));
 let sql=readFileSync(path.resolve(__dirname,'../tests/chat-inbox.sql'),'utf8').replace(/\\ir (.*)/g,(_,relative)=>relative.endsWith('202610150003_chat_inbox_controls.sql')?guard:readFileSync(path.resolve(__dirname,'../tests',relative),'utf8'));
 const messageArtifact=require('./refinement-activation-sql.mjs').buildRefinementSql('messages');
 const messageGuard=messageArtifact.slice(messageArtifact.indexOf('do $refinement_activation$'),messageArtifact.indexOf("notify pgrst,'reload schema';"));
 // The local inbox fixture starts before the accepted nickname migration.
 sql=sql.replaceAll("else 'momo' end","else 'xx' end");
 const extension=readFileSync(path.resolve(__dirname,'../tests/direct-message-actions.sql'),'utf8').replace(/\\ir (.*)/g,(_,relative)=>relative.endsWith('202611170002_direct_message_actions.sql')?messageGuard:readFileSync(path.resolve(__dirname,'../tests',relative),'utf8'));
 const verification=require('./refinement-activation-sql.mjs').buildRefinementVerificationSql('messages').replace('begin read only;','').replace('commit;','');
 sql=sql.replace('\nrollback;', ()=>'\n'+extension+'\n'+verification+'\nrollback;');
 const output=execFileSync(path.join(bin,'psql'),['-X','-qAt','-v','ON_ERROR_STOP=1','-h',scratch,'-p','5432','-U',user,'-d','postgres'],{input:sql,encoding:'utf8'});
 const receipt=output.split('\n').filter(line=>line.startsWith('{')).map(line=>JSON.parse(line)).find(row=>row.migration==='202611170002_direct_message_actions.sql');
 if(receipt?.functions.length!==12||receipt.functions.some(row=>Object.entries(row).some(([key,value])=>key!=='name'&&value!==true)))throw Error('Independent function verification failed');
 process.stdout.write(output);
} catch(error) { console.error(error.stderr?.toString()||error.message); process.exitCode=1; }
finally { if(started)execFileSync(path.join(bin,'pg_ctl'),['-D',data,'-m','fast','-w','stop'],{stdio:'pipe'}); console.log(`Local QA stopped; scratch retained: ${scratch}`); }
