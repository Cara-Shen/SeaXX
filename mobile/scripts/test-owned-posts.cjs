// Local socket-only fixture; no app environment, credentials or hosted writes.
const { execFileSync } = require('node:child_process'), { mkdtempSync, readFileSync } = require('node:fs'), path = require('node:path');
const scratch=mkdtempSync(path.join(require('node:os').tmpdir(),'seaxx-owned-posts-')),bin='/opt/homebrew/opt/postgresql@15/bin',user='seaxx_owned_local',data=path.join(scratch,'cluster');let started=false;
const read=name=>readFileSync(path.resolve(__dirname,name),'utf8');
try {
  execFileSync(path.join(bin,'initdb'),['-D',data,'-U',user,'--auth-local=trust','--auth-host=reject','--no-locale','--encoding=UTF8'],{stdio:'pipe'});
  execFileSync(path.join(bin,'pg_ctl'),['-D',data,'-l',path.join(scratch,'postgres.log'),'-o',`-k ${scratch} -c listen_addresses='' -c unix_socket_permissions=0700`,'-w','start'],{stdio:'pipe'});started=true;
  let base=read('../tests/activity-inbox.sql').split("select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);")[0];
  base=base.replace('create table public.posts',"create type public.publication_status as enum('draft','published','hidden','removed','archived');\ncreate table public.posts").replace('author_id uuid references public.profiles,status text','author_id uuid references public.profiles,status public.publication_status');
  base+='\n\\ir ../supabase/migrations/202610150002_activity_inbox.sql\n';
  base+=read('../tests/post-mentions.sql').split('-- MENTIONS_ACTIVATION')[0].replace('-- ACTIVITY_FIXTURE','');
  base+='\n\\ir ../supabase/migrations/202611160003_post_mentions.sql\n';
  const builder=require('./post-management-activation-sql.mjs').buildPostManagementSql;
  const guard=part=>{const text=builder(part);return text.slice(text.indexOf('do $post_management_activation$'),text.indexOf("notify pgrst,'reload schema';"));};
  const replay=part=>`do $replay$ begin begin execute $guard$${guard(part)}$guard$;raise exception 'Replay succeeded';exception when others then if sqlerrm<>'Post ${part} already exists; do not replay' then raise;end if;end;end $replay$;`;
  const projection=read('../supabase/migrations/202610020002_search_projections.sql');
  const search=projection.split('create or replace function public.refresh_organization_search_document')[0]+'\n'+projection.match(/create or replace function public.sync_post_search_document\(\)[\s\S]*?\$\$;/)[0]+'\ncreate trigger posts_sync_search after insert or update or delete on public.posts for each row execute function public.sync_post_search_document();';
  let sql=read('../tests/owned-posts.sql').replace('-- BASE_FIXTURE',()=>base).replace('-- SEARCH_FIXTURE',()=>search).replace('-- MEDIA_ACTIVATION',()=>guard('media')).replace('-- CONTROLS_ACTIVATION',()=>guard('controls')).replace('-- REPLAY_CHECK',()=>replay('media')+'\n'+replay('controls'));
  if(process.argv.includes('--media-edits'))sql=sql.replace('\nrollback;', ()=>'\n'+read('../tests/post-media-edits.sql').replace('\\ir ../supabase/migrations/202611170001_post_media_edits.sql',()=>{const artifact=require('./refinement-activation-sql.mjs').buildRefinementSql('media');return artifact.slice(artifact.indexOf('do $refinement_activation$'),artifact.indexOf("notify pgrst,'reload schema';"));})+require('./refinement-activation-sql.mjs').buildRefinementVerificationSql('media').replace('begin read only;','').replace('commit;','')+'\nrollback;');
  process.stdout.write(execFileSync(path.join(bin,'psql'),['-X','-qAt','-v','ON_ERROR_STOP=1','-h',scratch,'-U',user,'-d','postgres'],{input:sql,encoding:'utf8',cwd:__dirname,maxBuffer:8*1024*1024}));
}catch(error){console.error(error.stderr?.toString()||error.message);process.exitCode=1;}
finally{if(started)execFileSync(path.join(bin,'pg_ctl'),['-D',data,'-m','fast','-w','stop'],{stdio:'pipe'});console.log('Synthetic fixture: '+scratch);}
