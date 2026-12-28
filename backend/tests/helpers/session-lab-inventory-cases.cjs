const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {maintenance}=require('./session-lab-inventory.cjs');
module.exports=async({t,auth,admin,db,users,login,adminToken,passwordQA,ip})=>{
  const inv=auth.inventory,id=users.CAJERO;
  const a=(await login('CAJERO')).token;
  const list=()=>inv.list(adminToken,id);
  const {token:b}=await auth.login('CAJERO',passwordQA,ip,'Windows Chrome/99 Edg/123 PRIVATE');
  const [latest]=await list();
  await t.test('only administrators see current inventory with minimal metadata',async()=>{
    await assert.rejects(inv.list(a,id),e=>e.getStatus()===403);
    assert.deepEqual(Object.keys(latest).sort(),['alias','environment','expires_at','issued_at','last_seen','own','public_id']);
    assert.equal(latest.environment,'Edge / Windows');
    assert.equal(latest.own,false);
    assert.equal(latest.expires_at-latest.issued_at,46800000);
    assert.ok((await list()).every(x=>!x.own));
    const owner=(await auth.validate(adminToken)).id;
    assert.equal((await inv.list(adminToken,owner)).filter(x=>x.own).length,1);
  });
  await t.test('two tabs claim one notice, prior access available, other accounts excluded',async()=>{
    const both=await Promise.all([inv.poll(a),inv.poll(a)]);
    assert.deepEqual(both.flatMap(x=>x.notices),[{environment:latest.environment,issued_at:latest.issued_at}]);
    const result=await inv.poll(b);
    assert.equal(result.previous.environment,'Desconocido / Desconocido');
    assert.deepEqual(result.notices,[]);
    await login('LABPEER');
    assert.deepEqual((await inv.poll(b)).notices,[]);
  });
  await t.test('concurrent samples and repeated polls do not extend expiry',async()=>{
    assert.equal((await Promise.all(Array.from({length:20},()=>inv.touch(b)))).reduce((x,y)=>x+y),1);
    assert.equal(inv.errors(),0);
    for(let i=0;i<20;i++)assert.deepEqual((await inv.poll(a)).notices,[]);
    const [now]=await list();
    assert.equal(now.last_seen.getTime()%300000,0);
    assert.deepEqual(now.expires_at,latest.expires_at);
    await admin.query("update session_lab.sessions set seen=now()-interval '6 minutes' where public_id=$1",[latest.public_id]);
    assert.equal(await inv.touch(b),1);
  });
  await t.test('lock contention only drops auxiliary activity',async()=>{
    await admin.query("update session_lab.sessions set seen=null where public_id=$1",[latest.public_id]);
    await admin.query('begin');
    try{
      await admin.query('select 1 from session_lab.sessions where public_id=$1 for update',[latest.public_id]);
      assert.equal(await inv.touch(b),0);
      assert.equal(inv.errors(),1);
      await auth.validate(b);
    }finally{await admin.query('rollback');}
  });
  await t.test('logout removes entry and prevents polling',async()=>{
    await auth.close(b,{action:'SELF',requestId:randomUUID()});
    await assert.rejects(inv.poll(b),e=>e.getStatus()===401);
    assert.ok(!(await list()).some(x=>x.public_id===latest.public_id));
  });
  await t.test('bounded cleanup preserves holds, current access, audit and receipts',async()=>{
    const count=async()=> (await admin.query('select (select count(*) from temo.bitacora) audit,(select count(*) from session_lab.closures) receipts')).rows;
    const prior=await count();
    const cleaner=maintenance(admin);
    await admin.query(`insert into session_lab.sessions(fingerprint,user_id,role_id,role_code,version,mfa,basic,issued_at,expires_at,hold)
      select sha256(gen_random_uuid()::text::bytea),user_id,role_id,role_code,version,mfa,basic,
      now()-interval '9 days',now()-interval '9 days'+interval '13 hours',i=102
      from session_lab.sessions cross join generate_series(1,102) i where public_id=$1`,[latest.public_id]);
    assert.equal(await cleaner.clean(),100);
    assert.equal(await cleaner.clean(),1);
    assert.equal(await cleaner.clean(),0);
    assert.equal(cleaner.errors(),0);
    assert.equal((await admin.query('select 1 from session_lab.sessions where hold or public_id=$1',[latest.public_id])).rowCount,2);
    assert.deepEqual(await count(),prior);
    await auth.validate(a);
    await assert.rejects(db.query('delete from session_lab.sessions'),{code:'42501'});
  });
};
