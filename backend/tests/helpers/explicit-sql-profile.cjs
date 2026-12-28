const {randomUUID,createHash}=require('node:crypto');
const {AsyncLocalStorage}=require('node:async_hooks');
const base=require('../../security/api-sql-profile.json');
const profile={...base,relations:[...base.relations],functions:[...base.functions]};
const drafts=require('../../security/api-sql-profile-057.json');
const {rolePlan,ident,signature,qualified}=require('../../security/api-role-plan.cjs');
async function validateInventory(c){
 const relations=(await c.query("select n.nspname schema,c.relname name,c.relkind kind from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='temo' and c.relkind in ('r','p','v','m','S','f') order by 1,2")).rows;
 const functions=(await c.query("select n.nspname schema,p.proname name,pg_get_function_identity_arguments(p.oid) arguments,p.prosecdef definer,pg_get_functiondef(p.oid) definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('temo','public','extensions') order by 1,2,3")).rows.map(({definition,...row})=>({...row,definitionSha256:createHash('sha256').update(definition).digest('hex')}));
 const types=(await c.query("select n.nspname schema,t.typname name from pg_type t join pg_namespace n on n.oid=t.typnamespace where n.nspname='temo' and t.typtype='e' order by 1,2")).rows;
 const migrated=relations.some(r=>r.name==='borradores_lote');
 profile.relations=base.relations.concat(migrated?drafts.relations:[]);
 profile.functions=base.functions.concat(migrated?drafts.functions:[]);
 const normalize=items=>items.map(x=>JSON.stringify(x)).sort().join('\n');
 for(const [name,actual,expected] of [
  ['relations',relations,profile.relations.map(({schema,name,kind})=>({schema,name,kind}))],
  ['functions',functions,profile.functions.map(({schema,name,arguments:args,definer,definitionSha256})=>({schema,name,arguments:args,definer,definitionSha256}))],
  ['types',types,profile.types.map(({schema,name})=>({schema,name}))],
 ])if(normalize(actual)!==normalize(expected))throw Error(`SQL profile inventory drift: ${name}`);
}
// Test-only: outer rollback is mandatory. Never a production provisioner.
async function createExplicitPreviewRole(c,isolatedDir,namedLogin=false){
 if(namedLogin&&!isolatedDir)throw Error('Named login requires disposable cluster');
 if(isolatedDir){
  const path=require('node:path');
  const dir=path.resolve(isolatedDir);
  if(path.dirname(dir)!==path.resolve(__dirname,'../../../tmp')||!/^seg03c-[a-zA-Z0-9]+$/.test(path.basename(dir))||
     c.connectionParameters.port!=55439||path.resolve((await c.query('show data_directory')).rows[0].data_directory)!==dir)
   throw Error('Expected disposable cluster');
 }
 const connection=c.connectionParameters;
 if(!connection||connection.database!=='temo_preview'||connection.host!=='127.0.0.1'||Number(connection.port)!==(isolatedDir?55439:55433))throw Error('Explicit profile requires loopback temo_preview');
 const scope=(await c.query('select current_database() db')).rows[0];
 if(scope.db!=='temo_preview')throw Error('Explicit profile requires temo_preview');
 // SAVEPOINT fails outside a transaction, before changing any ACL or role.
 await c.query('savepoint explicit_profile_transaction_required');
 await validateInventory(c);
 const role=namedLogin?'temo_api':'temo_profile_test_'+randomUUID().replaceAll('-','');
 const [create,...grants]=rolePlan(profile,role);
 await c.query(create);
 for(const {nspname} of (await c.query("select nspname from pg_namespace where nspname in ('temo','public','extensions')")).rows){
  await c.query(`revoke create on schema ${ident(nspname)} from public`);
 }
 await c.query('revoke create,temporary on database temo_preview from public');
 for(const o of profile.relations){
  const kind=o.kind==='S'?'sequence':'table';
  await c.query(`revoke all on ${kind} ${qualified(o)} from public`);
 }
 for(const o of profile.functions){
  await c.query(`revoke execute on function ${signature(o)} from public`);
 }
 for(const o of profile.types){
  await c.query(`revoke usage on type ${qualified(o)} from public`);
 }
 for(const sql of grants)await c.query(sql);
 await c.query('release savepoint explicit_profile_transaction_required');
 return role;
}
// Serializes role switching on the fixture connection. Fixtures use c directly;
// every application query/transaction runs with the candidate role, including triggers.
function scopeDatabase(c,db,role){
 const original={query:db.query,transaction:db.transaction};let tail=Promise.resolve();
 const context=new AsyncLocalStorage();
 const run=work=>{
  if(context.getStore())return work();
  const result=tail.then(async()=>{
   await c.query('savepoint explicit_application');
   try{await c.query(`set local role ${ident(role)}`);const value=await context.run(true,work);await c.query('reset role');await c.query('release savepoint explicit_application');return value;}
   catch(error){await c.query('rollback to savepoint explicit_application');await c.query('release savepoint explicit_application');throw error;}
  });tail=result.catch(()=>{});return result;
 };
 db.query=(...args)=>run(()=>original.query(...args));
 db.transaction=(...args)=>run(()=>original.transaction(...args));
}
module.exports={profile,validateInventory,createExplicitPreviewRole,scopeDatabase,signature,qualified};
