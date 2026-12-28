// Standalone synthetic Nest application. No TEMO services, credentials or database.
require('reflect-metadata');
const {Controller,Get,Post,Module}=require('@nestjs/common');
const {NestFactory}=require('@nestjs/core');
const {ReadWorkloadInterceptor}=require('../../dist/common/read-workload.interceptor');
const {ExportLimitInterceptor}=require('../../dist/common/export-limit.interceptor');
const {once}=require('node:events');
const {setTimeout:delay}=require('node:timers/promises');
const assert=require('node:assert/strict');

async function measure(){
  const waiters=[],pending=[];
  const limit=new ReadWorkloadInterceptor(),exportsLimit=new ExportLimitInterceptor();
  let calls=0,holding=true;
  class Fixture{
    async read(){calls++;if(holding)await new Promise(resolve=>waiters.push(resolve));return [];}
    async exportRows(){return this.read();}
    write(){return {synthetic:true};}
  }
  for(const [name,decorator] of [['read',Get('transactions/pending')],['exportRows',Post('transactions/export-filtered')],['write',Post('transactions/batch')]]){
    decorator(Fixture.prototype,name,Object.getOwnPropertyDescriptor(Fixture.prototype,name));
  }
  Controller()(Fixture);
  class App{}
  Module({controllers:[Fixture]})(App);
  const app=await NestFactory.create(App,{logger:false});
  app.setGlobalPrefix('api');
  app.use((req,res,next)=>{req.user={id:req.headers['x-fixture']};next();});
  app.useGlobalInterceptors(limit,exportsLimit);
  try{
    await app.listen(0,'127.0.0.1');
    const base=await app.getUrl();
    const send=async(path,actor='same',method=path==='pending'?'GET':'POST')=>{
      const response=await fetch(base+'/api/transactions/'+path,{method,headers:{'x-fixture':actor},
        redirect:'error',signal:AbortSignal.timeout(15000)});
      await response.arrayBuffer();
      return response.status;
    };
    async function hold(path,actor){
      const expected=waiters.length+1;
      pending.push(send(path,actor).catch(()=>0));
      for(let i=0;i<300&&waiters.length<expected;i++)await delay(5);
      assert.equal(waiters.length,expected);
    }
    await hold('export-filtered','same');await hold('export-filtered','same');
    assert.equal(await send('export-filtered'),429);
    await hold('pending','same');await hold('pending','same');
    assert.equal(await send('pending','same','HEAD'),429);
    for(let i=0;i<12;i++)await hold('pending','other'+i);
    assert.equal(await send('pending','overflow'),429);
    assert.equal(await send('batch'),201);
    assert.equal(calls,16);
    const release=once(process,'message');
    process.send({stage:'held',actor:limit.activeActors.get('same'),total:limit.active,exports:exportsLimit.actors.get('same').active});
    assert.equal((await release)[0],'release');
    holding=false;
    waiters.splice(0).forEach(resolve=>resolve());
    assert.deepEqual(await Promise.all(pending),[201,201,...Array(14).fill(200)]);
    assert.equal(await send('pending'),200);
    for(let i=2;i<30;i++)assert.equal(await send('export-filtered'),201);
    assert.equal(await send('export-filtered'),429);
    assert.equal(limit.active,0);assert.equal(limit.activeActors.size,0);
  }finally{
    holding=false;waiters.splice(0).forEach(resolve=>resolve());
    await Promise.allSettled(pending);await app.close();
  }
}
if(process.send){
  process.on('disconnect',()=>process.exit(1));
  measure().then(()=>process.send({stage:'done'},()=>process.exit(0))).catch(error=>{
    console.error('Synthetic capacity check failed',error.code||error.name);
    process.exit(1);
  });
}
