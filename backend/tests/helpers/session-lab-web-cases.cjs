const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {TOTP}=require('otpauth');
const {MfaSecretVault}=require('../../dist/modules/auth/mfa-secret-vault');
const {origin}=require('./session-lab-web.cjs');
module.exports=async({t,auth,admin,users,login,adminToken,mfaKey})=>{
  const web=auth.web,owner=(await auth.validate(adminToken)).id;
  const state=async()=> (await admin.query('select * from temo.usuario_mfa where id_usuario=$1',[owner])).rows[0];
  const totp=new TOTP({secret:new MfaSecretVault(mfaKey).decrypt(owner,(await state()).secreto_cifrado)});
  const request=async token=>{
    const header=await web.issue(token);
    assert.ok(/; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=\d+$/.test(header));
    const headers={origin,cookie:header.split(';')[0],'content-type':'application/json'};
    headers['x-temo-csrf']=await web.bootstrap({method:'GET',headers});
    return {method:'POST',headers};
  };
  const a=await request(adminToken),targetId=users.CAJERO;
  const target=(await login('CAJERO')).token;
  const b=await request(target);
  const sessionId=(await auth.inventory.list(adminToken,targetId))[0].public_id;
  const one={action:'ONE',requestId:randomUUID(),targetId,sessionId,confirmed:true};
  const all={action:'ALL',requestId:randomUUID(),targetId,confirmed:true};
  const denied=e=>e.getStatus?.()===403;
  const receipts=async()=> (await admin.query('select 1 from session_lab.closures where request_id=any($1::uuid[])',[[one.requestId,all.requestId]])).rowCount;
  await t.test('reject foreign origin, mixed credentials, missing proof and cross-session proof before MFA',async()=>{
    const prior=(await state()).intentos_fallidos;
    for(const patch of [{origin:null},{origin:'https://other.temo.test'},{authorization:'Bearer synthetic'},
      {cookie:''},{cookie:a.headers.cookie+'; '+a.headers.cookie},{'content-type':'text/plain'},
      {'x-temo-csrf':undefined},{'x-temo-csrf':b.headers['x-temo-csrf']}]){
      await assert.rejects(web.submit({...a,headers:{...a.headers,...patch}},one,'000000'),denied);
    }
    await assert.rejects(web.submit({...a,method:'GET'},all,'000000'),denied);
    await assert.rejects(web.submit(a,one),denied);
    await assert.rejects(web.submit(b,all,'000000'),denied);
    assert.equal((await state()).intentos_fallidos,prior);
    assert.equal(await receipts(),0);
    await auth.validate(target);
  });
  await t.test('fresh codes for ONE and ALL, no replay and no new session',async ctx=>{
    const before=(await auth.inventory.list(adminToken,owner)).length;
    let clock=Date.now()+60000;
    ctx.mock.method(Date,'now',()=>clock);
    const code=totp.generate({timestamp:clock});
    assert.equal((await web.submit(a,one,code)).affected,1);
    await assert.rejects(auth.validate(target),e=>e.getStatus()===401);
    await assert.rejects(web.submit(a,all,code),denied);
    assert.equal((await state()).intentos_fallidos,1);
    assert.equal(await receipts(),1);
    clock+=30000;
    assert.ok((await web.submit(a,all,totp.generate({timestamp:clock}))).affected>0);
    assert.equal(await receipts(),2);
    assert.equal((await state()).intentos_fallidos,0);
    assert.equal((await auth.inventory.list(adminToken,owner)).length,before);
  });
  await t.test('repeated invalid verification persists lockout without closing sessions',async()=>{
    const command={...all,requestId:randomUUID()};
    const current=(await login('CAJERO')).token;
    const past=totp.generate();
    for(let i=0;i<5;i++)await assert.rejects(web.submit(a,command,past),denied);
    assert.ok((await state()).bloqueado_hasta>Date.now());
    await assert.rejects(web.submit(a,command,past),denied);
    assert.equal((await state()).intentos_fallidos,5);
    await auth.validate(current);
    const req=await request(current);
    const result=await web.submit(req,{action:'SELF',requestId:randomUUID()});
    assert.ok(result.clear.endsWith('Max-Age=0'));
    await assert.rejects(web.bootstrap({...req,method:'GET'}),e=>e.getStatus()===401);
  });
};
