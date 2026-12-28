const test=require('node:test'),assert=require('node:assert/strict');
const {Client}=require('pg');
const {profile,createExplicitPreviewRole,validateInventory,signature,qualified,scopeDatabase}=require('./helpers/explicit-sql-profile.cjs');
const {inspectDatabasePrivileges}=require('../dist/modules/database/database-security');
test('Explicit API profile: capabilities, drift, denial and rollback',{skip:!process.env.TEMO_TEST_PREVIEW},async t=>{
 const c=new Client({connectionString:'postgresql://temo_preview@127.0.0.1:55433/temo_preview',options:'-c search_path=temo,extensions,public',statement_timeout:15000});
 await c.connect();let role;
 const acl=async()=>(await c.query(`select 'relation' kind,oid::text id,relacl::text acl from pg_class where relnamespace in (select oid from pg_namespace where nspname in ('temo','public','extensions'))
 union all select 'routine',oid::text,proacl::text from pg_proc where pronamespace in (select oid from pg_namespace where nspname in ('temo','public','extensions'))
 union all select 'type',oid::text,typacl::text from pg_type where typnamespace=(select oid from pg_namespace where nspname='temo')
 union all select 'schema',oid::text,nspacl::text from pg_namespace where nspname in ('temo','public','extensions')
 union all select 'database',oid::text,datacl::text from pg_database where datname=current_database() order by 1,2`)).rows;
 const before=await acl();
 try{
  await t.test('requires an outer transaction before changing permissions',async()=>{
   await assert.rejects(()=>createExplicitPreviewRole(c),e=>e.code==='25P01');assert.deepEqual(await acl(),before);
  });
  await c.query('begin');role=await createExplicitPreviewRole(c);
  await t.test('service adapter keeps nested and parallel work in the candidate role',async()=>{
   const db={query:(...args)=>c.query(...args),transaction:work=>work(c)};
   scopeDatabase(c,db,role);
   const who=async()=>{assert.equal((await db.query('select current_user role')).rows[0].role,role);};
   await Promise.all([who(),who(),db.transaction(async client=>{
    assert.equal((await client.query('select current_user role')).rows[0].role,role);await who();
   })]);
   await assert.rejects(()=>db.query('select * from temo.dispositivos where false'),e=>e.code==='42501');
   await who();assert.equal((await c.query('select current_user=session_user maintenance')).rows[0].maintenance,true);
  });
  // The cloud registry is absent in preview. Create a synthetic registry solely
  // to prove absence of automatic grants; it disappears with the outer rollback.
  if(!(await c.query("select to_regclass('public.temo_migrations_cloud') present")).rows[0].present)
   await c.query('create table public.temo_migrations_cloud(name text)');
  await t.test('effective capabilities match every explicit relation grant',async()=>{
   for(const o of profile.relations)for(const privilege of o.kind==='S'?['USAGE','SELECT','UPDATE']:['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']){
    const fn=o.kind==='S'?'has_sequence_privilege':'has_table_privilege';
    assert.equal((await c.query(`select ${fn}($1,$2,$3) allowed`,[role,qualified(o),privilege])).rows[0].allowed,o.privileges.includes(privilege),`${o.name}: ${privilege}`);
   }
  });
  await t.test('only the two required password routines are directly executable',async()=>{
   for(const o of profile.functions)assert.equal((await c.query('select has_function_privilege($1,$2,\'EXECUTE\') allowed',[role,signature(o)])).rows[0].allowed,o.execute,signature(o));
  });
  await t.test('enum usage is explicit',async()=>{
   for(const o of profile.types)assert.equal((await c.query('select has_type_privilege($1,$2,\'USAGE\') allowed',[role,qualified(o)])).rows[0].allowed,o.usage);
  });
  await t.test('privilege screening accepts candidate without ownership',async()=>{
   await c.query(`set local role ${role}`);
   try{assert.deepEqual((await inspectDatabasePrivileges(c)).blockers,[]);}
   finally{await c.query('reset role');}
  });
  const denied=async sql=>{
   await c.query('savepoint denied');
   try{await c.query(`set local role ${role}`);await assert.rejects(()=>c.query(sql),e=>e.code==='42501');}
   finally{await c.query('rollback to savepoint denied');await c.query('release savepoint denied');}
  };
  for(const [name,sql] of [
   ['audit mutation','update temo.bitacora set accion=accion where false'],
   ['receipt deletion','delete from temo.solicitudes_financieras where false'],
   ['unused table reading','select * from temo.dispositivos where false'],
   ['TEMO migration mutation','delete from temo.migraciones_sistema where false'],
   ['preview migration mutation','delete from public.preview_migrations where false'],
   ['cloud migration mutation','delete from public.temo_migrations_cloud where false'],
   ['schema DDL','create table temo.profile_forbidden(value integer)'],
   ['temporary DDL','create temporary table profile_forbidden(value integer)'],
   // Zero is also below this sequence's minimum: an accidentally granted
   // UPDATE must fail the permission assertion without resetting real values.
   ['sequence resetting',"select setval('temo.bitacora_numero_seq',0)"],
   ['unneeded crypto',"select public.digest('synthetic','sha256')"],
  ])await t.test(`rejects ${name}`,()=>denied(sql));
  await t.test('password hashing and verification work with explicit grants',async()=>{
   await c.query(`set local role ${role}`);
   try{assert.equal((await c.query("with hash as (select public.crypt('synthetic',public.gen_salt('bf',4)) h) select public.crypt('synthetic',h)=h ok from hash")).rows[0].ok,true);}
   finally{await c.query('reset role');}
  });
  for(const [name,sql] of [
   ['new relation','create table temo.profile_inventory_probe(value integer)'],
   ['new routine',"create function temo.profile_inventory_probe() returns integer language sql as 'select 1'"],
   ['new enum',"create type temo.profile_inventory_probe as enum ('TEST')"],
   ['definer change','alter function temo.validar_turno_grupo_transaccion() security definer'],
   ['routine body change',"create or replace function temo.validar_turno_grupo_transaccion() returns trigger language plpgsql as 'begin return new; end'"],
  ])await t.test(`inventory rejects ${name}`,async()=>{
   await c.query('savepoint drift');try{await c.query(sql);await assert.rejects(()=>validateInventory(c),/inventory drift/);}
   finally{await c.query('rollback to savepoint drift');await c.query('release savepoint drift');}
  });
 }finally{
  try{await c.query('rollback');assert.deepEqual(await acl(),before);if(role)assert.equal((await c.query('select count(*)::int n from pg_roles where rolname=$1',[role])).rows[0].n,0);}
  finally{await c.end();}
 }
});
