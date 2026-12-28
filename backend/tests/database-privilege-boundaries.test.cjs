const test=require('node:test'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto'),{Client}=require('pg');
const {useRestrictedPreviewRole}=require('./helpers/restricted-role.cjs');
const {inspectDatabasePrivileges}=require('../dist/modules/database/database-security');

test('privilege screening catches column grants and switchable object owners', {skip:!process.env.TEMO_TEST_PREVIEW},async t=>{
 const c=new Client({connectionString:'postgresql://temo_preview@127.0.0.1:55433/temo_preview',options:'-c search_path=temo,extensions,public',statement_timeout:15000});
 await c.connect();await c.query('begin');let api,owner;
 const originalOwner=(await c.query("select nspowner from pg_namespace where nspname='temo'")).rows[0].nspowner;
 try{
  api=await useRestrictedPreviewRole(c);owner='scope_owner_'+randomUUID().replaceAll('-','');
  const object='privilege_'+randomUUID().replaceAll('-','');
  await c.query('reset role');await c.query(`create role ${owner} nologin noinherit`);
  await c.query(`create table temo.${object}(value integer)`);
  await c.query(`create function temo.${object}() returns integer language sql as 'select 1'`);
  await c.query(`set local role ${api}`);
  for(const [name,grant,blocker,probe] of [
   ['audit column update',`grant update(accion) on temo.bitacora to ${api}`,'audit_mutation','update temo.bitacora set accion=accion where false'],
   ['migration column update',`grant update(name) on public.preview_migrations to ${api}`,'migration_mutation',"update public.preview_migrations set name='synthetic' where false"],
   ['migration column insert',`grant insert(name) on public.preview_migrations to ${api}`,'migration_mutation',"insert into public.preview_migrations(name) select 'synthetic' where false"],
  ])await t.test(name,async()=>{
   await c.query('savepoint boundary');try{
    await c.query('reset role');await c.query(grant);await c.query(`set local role ${api}`);
    const report=await inspectDatabasePrivileges(c);assert.ok(report.blockers.includes(blocker));
    // Capability is real, despite lacking a table-level grant. No row is changed.
    await c.query(probe);
   }finally{await c.query('rollback to savepoint boundary');await c.query('release savepoint boundary');}
  });
  for(const kind of ['table','function'])await t.test(`NOINHERIT membership can switch to ${kind} owner`,async()=>{
   await c.query('savepoint boundary');try{
    await c.query('reset role');
    await c.query(kind==='table'?`alter table temo.${object} owner to ${owner}`:`alter function temo.${object}() owner to ${owner}`);
    await c.query(`grant usage on schema temo to ${owner}`);
    await c.query(`grant ${owner} to ${api} with inherit false, set true`);
    await c.query(`set local role ${api}`);
    const report=await inspectDatabasePrivileges(c);
    assert.ok(report.blockers.includes(kind==='table'?'owned_objects':'owned_routines'));
    await c.query(`set local role ${owner}`);
    await c.query(kind==='table'?`alter table temo.${object} add column probe integer`:`alter function temo.${object}() stable`);
   }finally{await c.query('rollback to savepoint boundary');await c.query('release savepoint boundary');}
  });
  await t.test('switchable schema owner is rejected without inherited CREATE',async()=>{
   await c.query('savepoint boundary');try{
    await c.query('reset role');await c.query(`alter schema temo owner to ${owner}`);
    await c.query(`grant ${owner} to ${api} with inherit false, set true`);
    await c.query(`set local role ${api}`);
    assert.ok((await inspectDatabasePrivileges(c)).blockers.includes('switchable_scope_owner'));
    await c.query(`set local role ${owner}`);await c.query(`create table temo.${object}_probe(value integer)`);
   }finally{await c.query('rollback to savepoint boundary');await c.query('release savepoint boundary');}
  });
  await t.test('membership with neither inheritance nor SET does not confer ownership',async()=>{
   await c.query('savepoint boundary');try{
    await c.query('reset role');await c.query(`alter table temo.${object} owner to ${owner}`);
    await c.query(`grant ${owner} to ${api} with inherit false, set false`);await c.query(`set local role ${api}`);
    assert.equal((await inspectDatabasePrivileges(c)).suitableForRestrictedApi,true);
   }finally{await c.query('rollback to savepoint boundary');await c.query('release savepoint boundary');}
  });
  await t.test('executable SECURITY DEFINER is a blocker even without table ownership',async()=>{
   await c.query('savepoint boundary');try{
    await c.query('reset role');await c.query(`alter function temo.${object}() security definer`);await c.query(`set local role ${api}`);
    assert.ok((await inspectDatabasePrivileges(c)).blockers.includes('callable_definer'));
    assert.equal((await c.query(`select temo.${object}() value`)).rows[0].value,1);
   }finally{await c.query('rollback to savepoint boundary');await c.query('release savepoint boundary');}
  });
  for(const capability of ['pg_read_server_files','pg_write_server_files','pg_execute_server_program','pg_read_all_data'])await t.test(`predefined capability ${capability} is not an API permission`,async()=>{
   await c.query('savepoint boundary');try{
    await c.query('reset role');await c.query(`grant ${capability} to ${api} with inherit false, set true`);
    await c.query(`set local role ${api}`);
    assert.ok((await inspectDatabasePrivileges(c)).blockers.includes('predefined_role_capabilities'));
    // Never read server files or execute a program to demonstrate this capability.
   }finally{await c.query('rollback to savepoint boundary');await c.query('release savepoint boundary');}
  });
  await t.test('ordinary restricted role remains suitable and diagnostics stay read only',async()=>{
   await c.query('savepoint readonly');await c.query('set local transaction_read_only=on');
   try{const report=await inspectDatabasePrivileges(c);assert.equal(report.suitableForRestrictedApi,true);assert.deepEqual(report.blockers,[]);}
   finally{await c.query('rollback to savepoint readonly');await c.query('release savepoint readonly');}
  });
 }finally{
  try{
   await c.query('rollback');
   assert.equal((await c.query('select count(*)::int n from pg_roles where rolname=any($1::text[])',[[api,owner].filter(Boolean)])).rows[0].n,0);
   assert.equal((await c.query("select nspowner from pg_namespace where nspname='temo'")).rows[0].nspowner,originalOwner);
  }finally{await c.end();}
 }
});
