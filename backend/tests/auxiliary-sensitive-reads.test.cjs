const test=require('node:test'),assert=require('node:assert/strict');
require('reflect-metadata');
const {randomUUID}=require('node:crypto');
const {isSensitiveRead}=require('../dist/common/sensitive-read-policy');
const routes=['/api/shifts/open','/api/shifts/access','/api/shifts/notifications','/api/transfers/context',
 '/api/catalogs/sucursales','/api/catalogs/reglas-comisiones','/api/catalogs/auditoria/estado-captura'];

test('all operational GET handlers are explicitly classified for sensitive response protection',()=>{
 const {PATH_METADATA,METHOD_METADATA}=require('@nestjs/common/constants');
 const {RequestMethod}=require('@nestjs/common');
 // Public reference data only; still authenticated and subject to route guards.
 const reference=new Set(['operational-entities','entidades-bancarias','currencies','monedas','movimientos-bancarios'].map(path=>'/api/catalogs/'+path));
 let count=0;
 for(const [module,name] of [['catalogs','Catalogs'],['transactions','Transactions'],['transfers','Transfers'],['directory','Directory'],['shifts','Shifts'],['dollar-purchases','DollarPurchases']]){
  const controller=require('../dist/modules/'+module+'/'+module+'.controller')[name+'Controller'];
  const base=Reflect.getMetadata(PATH_METADATA,controller);
  for(const key of Object.getOwnPropertyNames(controller.prototype)){
   const handler=controller.prototype[key];if(typeof handler!=='function'||Reflect.getMetadata(METHOD_METADATA,handler)!==RequestMethod.GET)continue;
   const suffix=Reflect.getMetadata(PATH_METADATA,handler),path=('/api/'+base+'/'+suffix).replace(/\/+$/,'');count++;
   for(const method of ['GET','HEAD'])assert.equal(isSensitiveRead(method,path),!reference.has(path),method+' '+path+' requires explicit classification');
  }
 }
 assert.ok(count>=30);
 for(const route of routes)assert.equal(isSensitiveRead('POST',route),false);
});

test('preview HTTP: auxiliary sensitive responses revalidate after preparation and audit only delivery',{skip:!process.env.TEMO_TEST_PREVIEW},async t=>{
 const {Client}=require('pg'),{Controller,Get,Module}=require('@nestjs/common'),{NestFactory,Reflector}=require('@nestjs/core');
 const {AuthGuard}=require('../dist/modules/auth/auth.guard'),{AuthService}=require('../dist/modules/auth/auth.service');
 const {SensitiveResponseInterceptor}=require('../dist/common/sensitive-response.interceptor');
 const {SensitiveReadInterceptor}=require('../dist/common/errors/sensitive-read.interceptor');
 const {runSessionOperationScope}=require('../dist/common/session-operation-scope');
 const c=new Client({connectionString:'postgresql://temo_preview@127.0.0.1:55433/temo_preview'});await c.connect();await c.query('begin');let app;
 try{
  if(process.env.TEMO_TEST_RESTRICTED_ROLE==='1')await require('./helpers/restricted-role.cjs').useRestrictedPreviewRole(c);
  const user=(await c.query(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,contrasena_hash,debe_cambiar_contrasena)
   select id_rol,'Auxiliary','Synthetic',$1,'not-a-login-credential',false from temo.roles where codigo='JEFA'
   returning id_usuario as id,usuario as username,version_sesion as "sessionVersion"`,['auxiliary_'+randomUUID().replaceAll('-','')])).rows[0];user.roleCode='JEFA';
  await c.query("insert into temo.usuario_mfa(id_usuario,secreto_cifrado) values($1,'synthetic-not-otp')",[user.id]);
  let mutation=null,fail=false,prepared=0;
  const db={query:(sql,args)=>{if(fail&&sql.startsWith('select 1 from temo.usuarios'))throw Error('synthetic delivery query failure');return c.query(sql,args);}};
  const auth=new AuthService(db,{get:(k,d)=>k==='AUTH_SECRET'?'synthetic-auxiliary-read-secret-2026':d}),token=auth.issueToken(user);
  const payload={value:'PRIVATE_SYNTHETIC_AUXILIARY',amount:125,branch:'Synthetic'};
  class FixtureController{}
  for(const [index,route] of routes.entries()){
   const key='read'+index;
   Object.defineProperty(FixtureController.prototype,key,{value:async()=>{prepared++;if(mutation)await c.query(mutation,[user.id]);return payload;}});
   Get(route.slice('/api/'.length))(FixtureController.prototype,key,Object.getOwnPropertyDescriptor(FixtureController.prototype,key));
  }
  Controller()(FixtureController);class Fixture{}Module({controllers:[FixtureController]})(Fixture);
  app=await NestFactory.create(Fixture,{logger:false});app.setGlobalPrefix('api');
  app.use((_req,_res,next)=>runSessionOperationScope(next));app.useGlobalGuards(new AuthGuard(new Reflector(),auth));
  app.useGlobalInterceptors(new SensitiveReadInterceptor(db),new SensitiveResponseInterceptor(db));await app.listen(0,'127.0.0.1');const base=await app.getUrl();
  const count=async()=>(await c.query("select count(*)::int n from temo.bitacora where id_usuario=$1 and datos_nuevos->>'evento'='LECTURA_SENSIBLE'",[user.id])).rows[0].n;
  for(const route of routes)for(const method of ['GET','HEAD'])await t.test(method+' '+route,async()=>{
   for(const scenario of ['version','password','mfa','database','valid']){
    await c.query('savepoint scenario');const before=await count(),calls=prepared;
    mutation={version:'update temo.usuarios set version_sesion=version_sesion+1 where id_usuario=$1',password:'update temo.usuarios set debe_cambiar_contrasena=true where id_usuario=$1',mfa:'delete from temo.usuario_mfa where id_usuario=$1'}[scenario]??null;
    fail=scenario==='database';
    try{
     const response=await fetch(base+route,{method,headers:{authorization:'Bearer '+token}}),body=await response.text();
     assert.equal(prepared,calls+1,'authentication passed and handler prepared its response');
     assert.equal(response.status,scenario==='valid'?200:scenario==='database'?500:401,scenario);
     if(scenario==='valid'&&method==='GET')assert.deepEqual(JSON.parse(body),payload);
     else assert.ok(!body.includes('PRIVATE_SYNTHETIC_AUXILIARY'));
     assert.equal(await count(),before+(scenario==='valid'?1:0));
    }finally{mutation=null;fail=false;await c.query('rollback to savepoint scenario');await c.query('release savepoint scenario');}
   }
  });
 }finally{await app?.close();await c.query('rollback');await c.end();}
});
