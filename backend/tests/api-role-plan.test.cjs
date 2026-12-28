const test=require('node:test'),assert=require('node:assert/strict');
const {rolePlan}=require('../security/api-role-plan.cjs');
const base=require('../security/api-sql-profile.json');
const {execFileSync}=require('node:child_process');
const render=version=>execFileSync(process.execPath,[require.resolve('../security/api-role-plan.cjs'),version],{encoding:'utf8'}).trim().split('\n');
test('offline plans have no login, passwords, ownership or changes to shared ACLs',()=>{
 const a=render('056'),b=render('060');
 assert.equal(b.at(-1),'ROLLBACK;');
 assert.equal(b[1],'BEGIN;');
 assert.match(b[2],/^create role "temo_api" nologin nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls;/);
 for(const line of b.slice(3,-1)){
  assert.match(line,/^grant [^;]+ to "temo_api";$/);
  assert.doesNotMatch(line,/password|grant option|on all |truncate|alter role/i);
 }
 assert.deepEqual(a.filter(x=>!b.includes(x)),[]);
 assert.deepEqual(b.filter(x=>!a.includes(x)),['grant SELECT,INSERT,UPDATE,DELETE on table "temo"."borradores_lote" to "temo_api";']);
});
test('reject unsafe privilege, identifier or definer',()=>{
 assert.throws(()=>rolePlan(base,'invalid;role'));
 assert.throws(()=>rolePlan({...base,relations:[{schema:'temo',name:'test',privileges:['TRUNCATE']}]}));
 assert.throws(()=>rolePlan({...base,functions:[{schema:'temo',execute:true,definer:true}]}));
});
