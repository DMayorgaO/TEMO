require('reflect-metadata');
const test=require('node:test'),assert=require('node:assert/strict');
const {Controller,Post,Get,Module}=require('@nestjs/common');
const {NestFactory}=require('@nestjs/core');
const {ReadWorkloadInterceptor}=require('../dist/common/read-workload.interceptor');
const {ExportLimitInterceptor}=require('../dist/common/export-limit.interceptor');

test('all export families and pending reads share process capacity without blocking financial writes',async()=>{
 const routes=['transactions/export','transactions/export-filtered','shifts/export','shifts/dashboard/export','catalogs/export/:resource','catalogs/auditoria/exportaciones'];
 let hold=true,fail=false,calls=0;const waiters=[],pending=[];
 class FixtureController{}
 const add=(name,path,decorator)=>{Object.defineProperty(FixtureController.prototype,name,{value:async function(){calls++;if(hold)await new Promise(r=>waiters.push(r));if(fail)throw Error('synthetic');return {ok:true};}});decorator(path)(FixtureController.prototype,name,Object.getOwnPropertyDescriptor(FixtureController.prototype,name));};
 routes.forEach((p,i)=>add('export'+i,p,Post));add('pending','transactions/pending',Get);
 Object.defineProperty(FixtureController.prototype,'batch',{value:()=>({accepted:true})});Post('transactions/batch')(FixtureController.prototype,'batch',Object.getOwnPropertyDescriptor(FixtureController.prototype,'batch'));
 Controller()(FixtureController);class Fixture{}Module({controllers:[FixtureController]})(Fixture);
 const app=await NestFactory.create(Fixture,{logger:false});app.setGlobalPrefix('api');app.use((req,res,next)=>{req.user={id:req.headers['x-fixture-actor']||'actor'};next();});app.useGlobalInterceptors(new ReadWorkloadInterceptor(),new ExportLimitInterceptor());
 try{
  await app.listen(0,'127.0.0.1');const base=await app.getUrl();
  const request=(path,actor,method='POST')=>fetch(base+'/api/'+path.replace(':resource','roles'),{method,headers:{'x-fixture-actor':actor},signal:AbortSignal.timeout(10000)});
  for(let i=0;i<16;i++)pending.push(request(routes[i%routes.length],'actor'+i));
  const deadline=Date.now()+5000;while(waiters.length<16&&Date.now()<deadline)await new Promise(r=>setTimeout(r,10));assert.equal(waiters.length,16);
  // Do not await an unexpectedly admitted handler while held: release fixture work first.
  hold=false;
  for(const path of routes){const result=await request(path,'overflow');assert.equal(result.status,429,path);assert.equal(result.headers.get('retry-after'),'1');}
  for(const method of ['GET','HEAD'])assert.equal((await request('transactions/pending','overflow',method)).status,429);
  assert.equal(calls,16,'capacity rejection must precede the handler');
  assert.equal((await request('transactions/batch','overflow')).status,201);
  waiters.shift()();await pending[0];
  for(const path of routes)assert.equal((await request(path,'released')).status,201,path);
  fail=true;assert.equal((await request('transactions/pending','failed','GET')).status,500);fail=false;
  assert.equal((await request('transactions/pending','recovered','GET')).status,200);
 }finally{hold=false;waiters.splice(0).forEach(r=>r());await Promise.allSettled(pending);await app.close();}
});
