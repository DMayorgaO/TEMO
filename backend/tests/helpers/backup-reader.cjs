// Only for the disposable PostgreSQL cluster in dedicated-login.test.cjs.
const assert=require('node:assert/strict');
const path=require('node:path');
const {randomBytes}=require('node:crypto');
const {Client}=require('pg');
const {profile,qualified}=require('./explicit-sql-profile.cjs');

module.exports=async function backupReader(admin,run,args,t){
  const {rows:[identity]}=await admin.query(`select current_database() db,current_user usr,
    inet_server_port() port,host(inet_server_addr()) host,current_setting('data_directory') dir`);
  const dir=path.resolve(identity.dir);
  assert.equal(path.dirname(dir),path.resolve(__dirname,'../../../tmp'));
  assert.match(path.basename(dir),/^seg03c-[a-zA-Z0-9]+$/);
  assert.equal(identity.db,'temo_preview');
  assert.equal(identity.usr,'fixture_admin');
  assert.equal(identity.port,55439);
  assert.equal(identity.host,'127.0.0.1');
  assert.deepEqual(args,['-w','-h','127.0.0.1','-p','55439','-U','fixture_admin','temo_preview']);
  const password=randomBytes(32).toString('hex');
  await admin.query(`create role temo_backup login noinherit nosuperuser nocreatedb nocreaterole
    noreplication nobypassrls connection limit 1 password '${password}';
    alter role temo_backup set default_transaction_read_only=on;
    grant connect on database temo_preview to temo_backup;
    grant usage on schema temo to temo_backup`);
  const tables=profile.relations.filter(x=>x.kind==='r').map(qualified);
  const sequences=profile.relations.filter(x=>x.kind==='S').map(qualified);
  // One additional synthetic table and sequence in the combined rehearsal.
  if((await admin.query("select to_regclass('temo.future') present")).rows[0].present){
    tables.push('temo.future');
    sequences.push('temo.future_id_seq');
  }
  tables.push('public.preview_migrations');
  await admin.query('grant select on table '+tables.join(',')+' to temo_backup');
  await admin.query('grant select on sequence '+sequences.join(',')+' to temo_backup');
  const c=new Client({host:identity.host,port:identity.port,user:'temo_backup',password,database:identity.db});
  const extract=()=>run('pg_dump',['-Fc',...args.slice(0,-2),'temo_backup',identity.db],null,password);
  await c.connect();
  try{
    await t.test('backup reader has no memberships or elevated flags',async()=>{
      assert.deepEqual((await c.query(`select current_user as login,current_setting('transaction_read_only') ro,
        rolsuper or rolcreatedb or rolcreaterole or rolreplication or rolbypassrls or rolinherit
        or exists(select 1 from pg_auth_members where member=r.oid) elevated
        from pg_roles r where rolname=current_user`)).rows,[{login:'temo_backup',ro:'on',elevated:false}]);
      await c.query('select * from temo.bitacora limit 0');
    });
    await t.test('ACLs block mutations independently of read-only mode',async()=>{
      await c.query('set default_transaction_read_only=off');
      for(const sql of ['set role temo_api','set role fixture_admin','create role unwanted',
        'create table temo.unwanted_backup(i int)','create temp table unwanted(i int)',
        'delete from temo.bitacora where false','update temo.bitacora set id_usuario=id_usuario where false',
        'insert into temo.bitacora default values','truncate temo.bitacora',
        'select nextval($$'+sequences[0]+'$$)','delete from public.preview_migrations where false']){
        await assert.rejects(c.query(sql),{code:'42501'});
      }
      assert.equal((await c.query(`select count(*)::int n from pg_class where relnamespace='temo'::regnamespace
        and relkind='r' and (not has_table_privilege(oid,'SELECT') or
        has_table_privilege(oid,'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES'))`)).rows[0].n,0);
    });
  }finally{await c.end();}
  await t.test('missing SELECT prevents a partial backup',async()=>{
    await admin.query('revoke select on temo.bitacora from temo_backup');
    try{assert.throws(extract,/pg_dump failed 1/);}
    finally{await admin.query('grant select on temo.bitacora to temo_backup');}
  });
  return async()=>{
    try{return extract();}
    finally{await admin.query('alter role temo_backup nologin');}
  };
};
