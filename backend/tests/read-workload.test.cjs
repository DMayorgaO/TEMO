const test=require('node:test');
const assert=require('node:assert/strict');
const {Subject,of,throwError,lastValueFrom}=require('rxjs');
const {ReadWorkloadInterceptor}=require('../dist/common/read-workload.interceptor');
const host=(id='actor',path='/api/transactions',method='GET')=>{
  const headers={};
  return {headers,switchToHttp:()=>({getRequest:()=>({method,user:id?{id}:undefined,route:{path}}),getResponse:()=>({setHeader:(key,value)=>{headers[key]=value;}})})};
};

test('heavy read slots isolate users and expose retry guidance without affecting writes or shift tools',async()=>{
  const limiter=new ReadWorkloadInterceptor(),source=new Subject(),subscriptions=[];
  try{
    for(let n=0;n<4;n++)subscriptions.push(limiter.intercept(host(),{handle:()=>source}).subscribe());
    const blocked=host();let handled=0;
    await assert.rejects(lastValueFrom(limiter.intercept(blocked,{handle:()=>{handled++;return of([]);}})),error=>error.getStatus()===429);
    assert.equal(blocked.headers['Retry-After'],'1');assert.equal(handled,0);
    await lastValueFrom(limiter.intercept(host('other'),{handle:()=>of([])}));
    for(const path of ['/api/transactions/batch','/api/transactions/pending/pay-batch','/api/shifts/id/close','/api/shifts/id/handovers']){
      await lastValueFrom(limiter.intercept(host('actor',path,'POST'),{handle:()=>of([])}));
    }
    for(const path of ['/api/shifts/current','/api/shifts/id','/api/shifts/notifications','/api/shifts/id/handover-preview','/api/transactions/id/detail']){
      await lastValueFrom(limiter.intercept(host('actor',path),{handle:()=>of([])}));
    }
  }finally{subscriptions.forEach(subscription=>subscription.unsubscribe());}
  assert.equal(limiter.activeActors.size,0);assert.equal(limiter.active,0);
});

test('global read ceiling remains bounded across identities and releases when a request ends',async()=>{
  const limiter=new ReadWorkloadInterceptor(),source=new Subject(),subscriptions=[];
  try{
    for(let n=0;n<16;n++)subscriptions.push(limiter.intercept(host('actor-'+n,'/api/shifts/dashboard'),{handle:()=>source}).subscribe());
    await assert.rejects(lastValueFrom(limiter.intercept(host('extra','/api/dollar-purchases'),{handle:()=>of([])})),error=>error.getStatus()===429);
    subscriptions.pop().unsubscribe();
    await lastValueFrom(limiter.intercept(host('extra','/api/dollar-purchases'),{handle:()=>of([])}));
  }finally{subscriptions.forEach(subscription=>subscription.unsubscribe());}
  assert.equal(limiter.activeActors.size,0);assert.equal(limiter.active,0);
});

test('errors, cancellation, synchronous failures and repeated subscriptions never leak read slots',async()=>{
  const limiter=new ReadWorkloadInterceptor(),context=host();
  await assert.rejects(lastValueFrom(limiter.intercept(context,{handle:()=>throwError(()=>new Error('async'))})),/async/);
  await assert.rejects(lastValueFrom(limiter.intercept(context,{handle:()=>{throw new Error('sync');}})),/sync/);
  const stream=limiter.intercept(context,{handle:()=>of([])});
  for(let n=0;n<50;n++)await lastValueFrom(stream);
  const subject=new Subject(),subscription=limiter.intercept(context,{handle:()=>subject}).subscribe();
  subscription.unsubscribe();
  assert.equal(limiter.activeActors.size,0);assert.equal(limiter.active,0);
});

test('table pages and filtered exports share the heavy-read budget',async()=>{
 const limiter=new ReadWorkloadInterceptor(),source=new Subject(),subscriptions=[];
 try{
  for(let i=0;i<4;i++)subscriptions.push(limiter.intercept(host('actor',i%2?'/api/transactions/table':'/api/transactions/export-filtered',i%2?'GET':'POST'),{handle:()=>source}).subscribe());
  await assert.rejects(lastValueFrom(limiter.intercept(host('actor','/api/transactions/table'),{handle:()=>of([])})),e=>e.getStatus()===429);
  await assert.rejects(lastValueFrom(limiter.intercept(host('actor','/api/transactions/export-filtered','POST'),{handle:()=>of([])})),e=>e.getStatus()===429);
  await lastValueFrom(limiter.intercept(host('actor','/api/transactions/batch','POST'),{handle:()=>of([])}));
 }finally{subscriptions.forEach(s=>s.unsubscribe());}
 assert.equal(limiter.active,0);
});

test('HEAD reports share global and per-actor slots with GET and release on failures',async()=>{
 const limiter=new ReadWorkloadInterceptor(),source=new Subject(),subscriptions=[];
 try{
  for(let i=0;i<16;i++)subscriptions.push(limiter.intercept(host('actor-'+Math.floor(i/4),'/api/transactions/table',i%2?'HEAD':'GET'),{handle:()=>source}).subscribe());
  for(const method of ['GET','HEAD']){
   let calls=0;
   await assert.rejects(lastValueFrom(limiter.intercept(host('extra','/api/dollar-purchases',method),{handle:()=>{calls++;return of([]);}})),e=>e.getStatus()===429);
   assert.equal(calls,0);
  }
 }finally{subscriptions.forEach(s=>s.unsubscribe());}
 for(const path of ['/api/transactions','/api/transactions/table','/api/shifts/dashboard','/api/dollar-purchases']){
  await assert.rejects(lastValueFrom(limiter.intercept(host('actor',path,'HEAD'),{handle:()=>throwError(()=>Error('failed read'))})),/failed read/);
 }
 assert.equal(limiter.active,0);assert.equal(limiter.activeActors.size,0);
});

test('pending GET and HEAD share actor slots with every export family',async()=>{
 const limiter=new ReadWorkloadInterceptor(),source=new Subject(),subscriptions=[];
 const exports=['/api/transactions/export','/api/transactions/export-filtered','/api/shifts/export','/api/shifts/dashboard/export','/api/catalogs/export/:resource','/api/catalogs/auditoria/exportaciones'];
 try{
  for(let i=0;i<4;i++)subscriptions.push(limiter.intercept(host('actor','/api/transactions/pending',i%2?'GET':'HEAD'),{handle:()=>source}).subscribe());
  for(const route of exports)await assert.rejects(lastValueFrom(limiter.intercept(host('actor',route,'POST'),{handle:()=>of([])})),e=>e.getStatus()===429);
  await lastValueFrom(limiter.intercept(host('other','/api/transactions/pending'),{handle:()=>of([])}));
 }finally{subscriptions.forEach(s=>s.unsubscribe());}
 assert.equal(limiter.active,0);assert.equal(limiter.activeActors.size,0);
 for(const route of exports){
  await assert.rejects(lastValueFrom(limiter.intercept(host('actor',route,'POST'),{handle:()=>{throw Error('sync export');}})),/sync export/);
  const subscription=limiter.intercept(host('actor',route,'POST'),{handle:()=>source}).subscribe();subscription.unsubscribe();
 }
 assert.equal(limiter.active,0);assert.equal(limiter.activeActors.size,0);
});

test('workload policy uses exact methods and server templates, excluding financial mutations',()=>{
 const {isReportWorkload,isExportRequest}=require('../dist/common/report-workload-policy');
 for(const path of ['/api/transactions/batch','/api/transactions/pending/pay-batch','/api/shifts/:id/close','/api/transfers','/api/directory']){
  for(const method of ['POST','PATCH','DELETE'])assert.equal(isReportWorkload(method,path),false);
 }
 assert.equal(isReportWorkload('POST','/api/transactions/pending'),false);
 assert.equal(isReportWorkload('GET','/api/transactions/export'),false);
 assert.equal(isExportRequest('POST','/api/catalogs/export/:resource'),true);
 assert.equal(isExportRequest('POST','/api/catalogs/export/roles'),false,'use registered route template');
 assert.equal(isExportRequest('POST','/api/transactions/export-extra'),false);
});
