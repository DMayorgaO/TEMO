const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const yaml=require('js-yaml');
const {validateEnvironment}=require('../dist/config/environment.validation');
const policy=()=>import('../../scripts/check-provider-access.mjs');
const source=()=>yaml.load(readFileSync(resolve(__dirname,'../../render.yaml'),'utf8'));
const config={DATABASE_URL:'postgresql://localhost/example',AUTH_SECRET:'synthetic-login-secret-test-only-12345',
  MFA_ENCRYPTION_KEY:Buffer.alloc(32,1).toString('base64'),BATCH_DRAFT_KEY:Buffer.alloc(32,2).toString('hex'),
  RESEND_API_KEY:'synthetic-email-test-only-123456789'};

test('API keeps four secrets independent even with changed encoding',()=>{
  assert.doesNotThrow(()=>validateEnvironment(config));
  const keys=['AUTH_SECRET','MFA_ENCRYPTION_KEY','BATCH_DRAFT_KEY','RESEND_API_KEY'];
  for(const [i,key] of keys.entries())for(const other of keys.slice(i+1)){
    assert.throws(()=>validateEnvironment({...config,[key]:' '+config[other]+' '}),
      e=>e.message.includes('independientes')&&!e.message.includes(config[other]));
  }
  assert.throws(()=>validateEnvironment({...config,BATCH_DRAFT_KEY:Buffer.alloc(32,1).toString('hex')}));
  assert.throws(()=>validateEnvironment({...config,AUTH_SECRET:Buffer.alloc(32,2).toString('base64url')}));
});

test('local Render manifest does not certify the dashboard',async()=>{
  const {checkBlueprint}=await policy();
  assert.equal(checkBlueprint(source()).dashboardNotInspected,true);
});
test('reject secret literals, public keys, duplicates, implicit inheritance and incomplete draft setup',async()=>{
  const {checkBlueprint}=await policy();
  const marker='synthetic-no-output';
  for(const mutate of [
    (a)=>{a.find(f=>f.key==='DATABASE_URL').value=marker;},
    (a)=>{a.find(f=>f.key==='MFA_ENCRYPTION_KEY').sync=true;},
    (a)=>{a.push(a[0]);},
    (a,b)=>{b.push({key:'VITE_RESEND_API_KEY',value:marker});},
    (a,b)=>{b.push({fromGroup:marker});},
    (a,b)=>{b.push({key:'VITE_BATCH_DRAFTS',value:'1'});},
    (a,b)=>{b.find(f=>f.key==='VITE_API_URL').value+='?token='+marker;},
    (a,b,c)=>{c.services[0].branch=marker;},
  ]){
    const blueprint=source();
    mutate(blueprint.services[0].envVars,blueprint.services[1].envVars,blueprint);
    assert.throws(()=>checkBlueprint(blueprint),e=>!e.message.includes(marker));
  }
});
test('human review starts pending, tracks corrections and requires dated controls',async()=>{
  const {newReview,summarize}=await policy();
  const data=newReview(),day='2026-12-12';
  assert.equal(summarize(data,day).pendiente,42);
  for(const row of Object.values(data)){row.estado='confirmado';row.fecha=day;}
  assert.equal(summarize(data,day).remaining.length,0);
  data['render.mfa'].estado='corregir';
  assert.deepEqual(summarize(data,day).remaining,['render.mfa']);
  for(const fecha of [null,'2026-12-13','2026-02-30','invalid']){
    assert.throws(()=>summarize({...data,'render.mfa':{estado:'confirmado',fecha}},day));
  }
  assert.throws(()=>summarize({...data,token:'synthetic-no-output'},day));
  delete data['render.mfa'];
  assert.throws(()=>summarize(data,day));
});
