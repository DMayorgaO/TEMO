const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const {randomBytes}=require('node:crypto'),{Client}=require('pg');
const {DatabaseService}=require('../dist/modules/database/database.service');
const {inspectDatabasePrivileges}=require('../dist/modules/database/database-security');
const {createExplicitPreviewRole}=require('./helpers/explicit-sql-profile.cjs');

test('Dedicated API login on disposable PostgreSQL 18',{skip:process.env.TEMO_TEST_LOGIN!=='1'},async t=>{
 const root=path.resolve(__dirname,'../../tmp');
 const dir=fs.mkdtempSync(path.join(root,'seg03c-'));
 const secret=()=>randomBytes(32).toString('hex');
 const password=secret(),key=secret(),host='127.0.0.1',port=55439,user='fixture_admin';
 const run=(tool,args,input,pass)=>{
  const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^PG/i.test(k)));
  if(pass)env.PGPASSWORD=pass;
  const r=spawnSync('C:/Program Files/PostgreSQL/18/bin/'+tool+'.exe',args,{windowsHide:true,stdio:tool==="pg_ctl"?"ignore":"pipe",input,env,timeout:tool==='pg_dump'?60000:undefined,maxBuffer:32*1024*1024});
  if(r.status!==0)throw Error(tool+' failed '+r.status+' '+(r.stderr?.toString().match(/ERROR: [^\r\n]+/)?.[0]||''));
  return r.stdout;
 };
 const admin=new Client({host,port,user,password,database:'temo_preview',options:'-c search_path=temo,extensions,public'});
 const stop=()=>run('pg_ctl',['-D',dir,'-m','fast','-w','stop']);
 let db;
 try{
  const schema=run('pg_dump',['-w','-h',host,'-p','55433','-U','temo_preview','-s','-O','-x','temo_preview']);
  const pwfile=dir+'.pw';
  fs.writeFileSync(pwfile,password+'\n',{flag:'wx',mode:0o600});
  try{run('initdb',['-D',dir,'-U',user,'-A','scram-sha-256','--pwfile='+pwfile,'-E','UTF8','--locale=C']);}
  finally{fs.unlinkSync(pwfile);}
  run('pg_ctl',['-D',dir,'-l',path.join(dir,'server.log'),'-o','-p 55439 -h 127.0.0.1','-w','start']);
  const args=['-w','-h',host,'-p',String(port),'-U',user,'temo_preview'];
  run('createdb',args,null,password);
  run('psql',['-X','-v','ON_ERROR_STOP=1',...args],schema,password);
  await admin.connect();
  if(process.env.TEMO_TEST_RELEASE_DRAFTS==='1')await t.test('057 to 060: rollback and apply in the empty clone',
    sub=>require('./helpers/draft-migration-rehearsal.cjs')(admin,dir,sub,
      ()=>new Client({host,port,user,password,database:'temo_preview'})));
  await admin.query('begin');
  const role=await createExplicitPreviewRole(admin,dir,true);
  await admin.query('alter default privileges revoke execute on functions from public');
  await admin.query('alter default privileges revoke usage on types from public');
  await admin.query('alter role '+role+" login password '"+key+"'");
  await admin.query('commit');
  const service=p=>new DatabaseService({get:(k,d)=>({APP_ENV:'development',DATABASE_URL:'postgresql://'+role+':'+p+'@127.0.0.1:55439/temo_preview',DATABASE_POOL_MAX:2}[k]??d)});
  db=service(key);
  await t.test('temo_api cannot acquire maintenance powers or alter history',async()=>{
   assert.equal(role,'temo_api');
   const {rows:[flags]}=await db.query(`select rolcanlogin and not (rolsuper or rolcreatedb or rolcreaterole or rolreplication or rolbypassrls or rolinherit) safe,
     not exists(select 1 from pg_auth_members where member=r.oid) isolated
     from pg_roles r where rolname=current_user and current_user=session_user and current_user='temo_api'`);
   assert.deepEqual(flags,{safe:true,isolated:true});
   for(const sql of ['set role fixture_admin','create table temo.invalid(id int)','create role invalid_login',
     'update temo.bitacora set id_usuario=id_usuario where false','delete from temo.bitacora where false',
     'truncate temo.bitacora','alter table temo.bitacora add column invalid text','select * from temo.dispositivos limit 0']){
    await assert.rejects(db.transaction(async c=>{await c.query(sql);throw Error('Unexpected permission');}),{code:'42501'});
   }
  });
  if(process.env.TEMO_TEST_RELEASE_DRAFTS==='1')await t.test('release check detects missing DELETE and disabled cleanup',async()=>{
   const sql=fs.readFileSync(path.resolve(__dirname,'../../docs/VERIFICACION_ROL_SEG13B.sql'),'utf8');
   const check=async(permissions_ok,triggers_ok)=>{
    assert.deepEqual((await db.query(sql)).rows,[{permissions_ok,triggers_ok}]);
   };
   await check(true,true);
   await admin.query('revoke delete on temo.borradores_lote from '+role);
   try{await check(false,true);}finally{await admin.query('grant delete on temo.borradores_lote to '+role);}
   await admin.query('alter table temo.usuarios disable trigger borrar_lotes_revocados');
   try{await check(true,false);}finally{await admin.query('alter table temo.usuarios enable trigger borrar_lotes_revocados');}
   await check(true,true);
  });
  if(process.env.TEMO_TEST_RELEASE_DRAFTS==='1')await t.test('read-only report separates restricted login from maintenance',async()=>{
   const {inspectConnection}=await import('../../scripts/check-render-api.mjs');
   const limited=new Client({host,port,user:role,password:key,database:'temo_preview'});
   try{
    await limited.connect();
    const report=await inspectConnection(limited);
    assert.equal(report.restricted,true);
    assert.equal(report.directLogin,true);
    assert.equal(report.draftChecks,true);
    assert.equal(report.backendTls,false);
    assert.equal((await inspectConnection(admin)).restricted,false);
   }finally{await limited.end();}
  });
  await t.test('SCRAM rejects incorrect secret without fallback',async()=>{
   const bad=service(secret());
   try{await assert.rejects(bad.query('select 1'),{code:'28P01'});}finally{await bad.onModuleDestroy();}
  });
  const identity=async client=>{
   const {rows:[r]}=await client.query('select current_user u,session_user s,pg_backend_pid() pid,pg_sleep(0.1)');
   assert.equal(r.u,role);assert.equal(r.s,role);
   assert.deepEqual((await inspectDatabasePrivileges(client)).blockers,[]);
   return r.pid;
  };
  await t.test('two independent pool sessions',async()=>{
   assert.equal(new Set(await Promise.all([db.transaction(identity),db.transaction(identity)])).size,2);
  });
  await t.test('rollback and reuse after forbidden operation',async()=>{
   await assert.rejects(db.transaction(async c=>{
    await c.query("insert into temo.sucursales(codigo,nombre,estado) values('QA','QA','ACTIVO')");
    await c.query('delete from temo.bitacora where false');
   }),{code:'42501'});
   assert.equal((await db.query('select 1 from temo.sucursales')).rowCount,0);
   await db.transaction(identity);
  });
  const combined=process.env.TEMO_TEST_RECOVERY==='1'&&process.env.TEMO_TEST_DRAFT_STORE==='1';
  if(process.env.TEMO_TEST_RECOVERY==='1'&&!combined){
   await t.test('encrypted recovery into a new database',async t=>{
    await require('./helpers/recovery-drill.cjs')({admin,db,role,key,run,args,password,t});
   });
  }
  await t.test('future objects remain restricted',async()=>{
   await admin.query("create table temo.future(id serial); create function temo.future_fn() returns integer language sql as 'select 1'; create type temo.future_enum as enum ('QA')");
   for(const sql of ['select * from temo.future','select temo.future_fn()', "select nextval('temo.future_id_seq')",'create table temo.unwanted(i int)','delete from public.preview_migrations where false'])
    await assert.rejects(db.query(sql),{code:'42501'});
   assert.equal((await db.query("select has_type_privilege('temo.future_enum','usage') ok")).rows[0].ok,false);
  });
  if(process.env.TEMO_TEST_DRAFT_STORE==='1'){
   await t.test('encrypted draft persistence, concurrent tabs, expiry and receipt rollback',
    draftTest=>require('./helpers/draft-store-drill.cjs')({admin,role,db,loginSecret:key,
     onCut:combined?state=>draftTest.test('restore encrypted drafts and distinguish receipts across cutoff',async sub=>{
      await require('./helpers/recovery-drill.cjs')({admin,db,role,key,run,args,password,t:sub,state});
     }):undefined,reconnect:()=>service(key)}));
  }
  await t.test('retired login cannot reconnect after pool drain',async()=>{
   await db.onModuleDestroy();db=null;
   await admin.query('alter role '+role+' nologin');
   db=service(key);
   await assert.rejects(db.query('select 1'),{code:'28000'});
  });
 }finally{
  try{await db?.onModuleDestroy();}finally{
   await admin.end();
   if(fs.existsSync(path.join(dir,'postmaster.pid')))stop();
   assert.equal(fs.existsSync(path.join(dir,'postmaster.pid')),false);
   if(path.dirname(dir)===root&&/^seg03c-[a-zA-Z0-9]+$/.test(path.basename(dir)))fs.rmSync(dir,{recursive:true});
  }
 }
});
