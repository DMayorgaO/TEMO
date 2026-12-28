const assert=require('node:assert/strict');
const {randomUUID,createHash}=require('node:crypto');
const {setTimeout:delay}=require('node:timers/promises');
const {TOTP}=require('otpauth');
const {MfaSecretVault}=require('../../dist/modules/auth/mfa-secret-vault');
const {AuthService}=require('../../dist/modules/auth/auth.service');
const {mfaVerifySchema}=require('../../dist/modules/auth/auth.schemas');

module.exports=async function cases({t,auth,admin,db,users,login,role,shared,mfaKey,key,verifyInChild,passwordQA}){
  const status=n=>e=>e.getStatus?.()===n;
  const targetId=users.CAJERO;
  const version=async id=>(await admin.query('select version_sesion v from temo.usuarios where id_usuario=$1',[id])).rows[0].v;
  const verify=tokens=>verifyInChild({role,key,shared,mfaKey,tokens});
  const all=()=>({action:'ALL',confirmed:true,targetId,requestId:randomUUID()});
  const one=sessionId=>({...all(),action:'ONE',sessionId});
  const self=()=>({action:'SELF',requestId:randomUUID()});
  const audit=async id=>(await admin.query(`select id_usuario,id_registro,datos_nuevos from temo.bitacora
    where accion='CERRAR_SESION' and datos_nuevos->>'referencia'=$1`,[id])).rows;
  const receipts=async id=>(await admin.query('select 1 from session_lab.closures where request_id=$1',[id])).rowCount;
  const primary=async()=>{
    const {rows:[user]}=await admin.query(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,correo,contrasena_hash,debe_cambiar_contrasena)
      select id_rol,'Admin','Lab',$1,$2,crypt($3,gen_salt('bf',4)),false from temo.roles where codigo='JEFA'
      returning id_usuario id,usuario name`,['LAB_'+randomUUID().replaceAll('-',''),randomUUID()+'@example.invalid',passwordQA]);
    const challenge=await login(user.name);
    const {rows:[r]}=await admin.query('select secreto_cifrado from temo.desafios_mfa where token_hash=$1',
      [createHash('sha256').update(challenge.challenge).digest('hex')]);
    const seed=new MfaSecretVault(mfaKey).decrypt(user.id,r.secreto_cifrado);
    const input=mfaVerifySchema.parse({challenge:challenge.challenge,code:new TOTP({secret:seed}).generate()});
    const {token}=await auth.verifyMfa(input.challenge,input.code,input.recoveryCode,'127.0.0.1','fixture');
    return {...user,token};
  };
  const boss=await primary();
  const close=body=>auth.close(boss.token,body);
  const access=async()=>{
    const existing=(await admin.query('select public_id from session_lab.sessions where user_id=$1',[targetId])).rows.map(r=>r.public_id);
    const {token}=await login('CAJERO');
    const {rows:[r]}=await admin.query('select public_id from session_lab.sessions where user_id=$1 and not (public_id=any($2::uuid[]))',[targetId,existing]);
    return {token,id:r.public_id};
  };
  const a=await access(),b=await access();
  await t.test('strict scope, confirmation, basic account restrictions and hidden foreign sessions',async()=>{
    const basic=await login('TRANSFERISTA');
    for(const token of [basic.token,a.token]){
      await assert.rejects(auth.close(token,all()),status(403));
      await assert.rejects(auth.close(token,one(a.id)),status(403));
    }
    for(const data of [{...self(),targetId},{...all(),confirmed:false},{...one(a.id),actor:users.JEFA},
      {...all(),version:2},{...all(),sessionId:a.id},{...one(a.id),sessionId:'bad'}])
      await assert.rejects(close(data),status(400));
    await assert.rejects(close({...one(a.id),targetId:users.TRANSFERISTA}),status(404));
    await assert.rejects(close(one(randomUUID())),status(404));
    assert.equal((await auth.close(basic.token,self())).affected,1);
    await assert.rejects(auth.validate(basic.token),status(401));
    await auth.validate(a.token);
  });
  await t.test('own logout closes one session, preserves version and rejects revoked retries',async()=>{
    const v=await version(targetId),cmd=self();
    assert.equal((await auth.close(a.token,cmd)).affected,1);
    await assert.rejects(auth.close(a.token,cmd),status(401));
    await assert.rejects(auth.close(b.token,cmd),status(409));
    assert.deepEqual(await verify([a.token,b.token]),[false,true]);
    assert.equal(await version(targetId),v);
    assert.equal((await audit(cmd.requestId)).length,1);
  });
  await t.test('runtime profile cannot reopen, replace or erase a closure',async()=>{
    await assert.rejects(db.query('update session_lab.sessions set revoked_at=null where public_id=$1',[a.id]),{code:'23514'});
    await assert.rejects(db.query('update session_lab.closures set affected=0'),{code:'42501'});
    await assert.rejects(db.query('delete from session_lab.closures'),{code:'42501'});
    await assert.rejects(auth.validate(a.token),status(401));
  });
  await t.test('administrative close targets one live session, duplicate actions do not duplicate audit',async()=>{
    const c=await access(),cmd=one(c.id),v=await version(targetId);
    const results=await Promise.all([close(cmd),close(cmd)]);
    assert.deepEqual(results,[{success:true,affected:1},{success:true,affected:1}]);
    assert.equal(await receipts(cmd.requestId),1);
    const events=await audit(cmd.requestId);
    assert.equal(events.length,1);
    assert.equal(events[0].id_usuario,boss.id);
    assert.equal(events[0].id_registro,targetId);
    assert.deepEqual(events[0].datos_nuevos,{evento:'CIERRE_SESION',motivo:'ONE',referencia:cmd.requestId,sesion:c.id,cantidad:1});
    const duplicate=one(c.id);
    assert.equal((await close(duplicate)).affected,0);
    assert.equal((await audit(duplicate.requestId)).length,0);
    await assert.rejects(close({...cmd,sessionId:b.id}),status(409));
    assert.deepEqual(await verify([b.token,c.token]),[true,false]);
    assert.equal(await version(targetId),v);
  });
  await t.test('audit or receipt failure rolls back every change',async()=>{
    const v=await version(targetId);
    for(const relation of ['temo.bitacora','session_lab.closures']){
      await admin.query('revoke insert on '+relation+' from '+role);
      try{
        for(const cmd of [self(),one(b.id),all()]){
          await assert.rejects(auth.close(cmd.action==='SELF'?b.token:boss.token,cmd),{code:'42501'});
          await auth.validate(b.token);
          assert.equal(await version(targetId),v);
          assert.equal(await receipts(cmd.requestId),0);
          assert.equal((await audit(cmd.requestId)).length,0);
        }
      }finally{await admin.query('grant insert on '+relation+' to '+role);}
    }
  });
  await t.test('concurrent global requests increment once and replay preserves later login',async()=>{
    const v=await version(targetId),cmd=all(),c=await access();
    const [x,y]=await Promise.all([close(cmd),close(cmd)]);
    assert.deepEqual(x,y);assert.ok(x.affected>=2);
    assert.equal(await version(targetId),v+1);
    const fresh=await access();
    assert.deepEqual(await close(cmd),x);
    assert.deepEqual(await verify([b.token,c.token,fresh.token,boss.token]),[false,false,true,true]);
    assert.equal((await audit(cmd.requestId)).length,1);
    assert.equal(await receipts(cmd.requestId),1);
    await assert.rejects(close({...cmd,targetId:users.TRANSFERISTA}),status(409));
  });
  await t.test('outstanding recovery code and unfinished MFA are cancelled atomically on logout',async()=>{
    const person=await primary();
    const recover=new AuthService(db,{get:(k,d)=>k==='AUTH_SECRET'?shared:d});
    let delivered;
    recover.sendRecoveryEmail=async(_address,_name,code)=>{delivered=code;};
    await recover.requestPasswordRecovery(person.name,'127.0.0.1','fixture');
    assert.ok(delivered);
    await login(person.name);
    const outstanding=async()=> (await admin.query(`select
      (select count(*)::int from temo.recuperaciones_contrasena where id_usuario=$1 and consumido_en is null) codes,
      (select count(*)::int from temo.desafios_mfa where id_usuario=$1 and consumido_en is null) challenges`,[person.id])).rows[0];
    assert.deepEqual(await outstanding(),{codes:1,challenges:1});
    const cmd=self(),v=await version(person.id);
    await admin.query('revoke insert on temo.bitacora from '+role);
    try{await assert.rejects(auth.close(person.token,cmd),{code:'42501'});}
    finally{await admin.query('grant insert on temo.bitacora to '+role);}
    assert.deepEqual(await outstanding(),{codes:1,challenges:1});
    await auth.close(person.token,cmd);
    assert.deepEqual(await outstanding(),{codes:0,challenges:0});
    await assert.rejects(recover.confirmPasswordRecovery(person.name,delivered,passwordQA+'2','127.0.0.1','fixture'),status(400));
    assert.equal(await version(person.id),v);
  });
  await t.test('an administrative replay leaves later challenges and codes intact',async()=>{
    const person=await primary();
    const sessionId=(await admin.query('select public_id from session_lab.sessions where user_id=$1',[person.id])).rows[0].public_id;
    const cmd={...one(sessionId),targetId:person.id};
    await login(person.name);
    await close(cmd);
    await assert.rejects(auth.validate(person.token),status(401));
    const recovery=new AuthService(db,{get:(k,d)=>k==='AUTH_SECRET'?shared:d});
    recovery.sendRecoveryEmail=async()=>{};
    await recovery.requestPasswordRecovery(person.name,'127.0.0.1','fixture');
    await login(person.name);
    await close(cmd);
    await close({...cmd,requestId:randomUUID()});
    const counts=(await admin.query(`select
      (select count(*)::int from temo.recuperaciones_contrasena where id_usuario=$1 and consumido_en is null) codes,
      (select count(*)::int from temo.desafios_mfa where id_usuario=$1 and consumido_en is null) challenges`,[person.id])).rows[0];
    assert.deepEqual(counts,{codes:1,challenges:1});
  });
  await t.test('late revocation during lock wait denies administrative closure',async()=>{
    const person=await primary(),cmd=all(),v=await version(targetId);
    await admin.query('begin');
    let operation;
    try{
      await admin.query('select pg_advisory_xact_lock(741260810)');
      operation=assert.rejects(auth.close(person.token,cmd),status(401));
      let blocked=false;
      for(let i=0;i<150&&!blocked;i++){
        blocked=(await admin.query("select exists(select 1 from pg_locks where locktype='advisory' and not granted and objid=741260810) as blocked")).rows[0].blocked;
        if(!blocked)await delay(20);
      }
      assert.ok(blocked);
      await admin.query('update session_lab.sessions set revoked_at=clock_timestamp() where user_id=$1',[person.id]);
      await admin.query('commit');
      await operation;
    }finally{await admin.query('rollback');await operation;}
    assert.equal(await version(targetId),v);
    assert.equal(await receipts(cmd.requestId),0);
    assert.equal((await audit(cmd.requestId)).length,0);
  });
  await t.test('simultaneous administrators cannot both revoke each other',async()=>{
    const x=await primary(),y=await primary();
    const results=await Promise.allSettled([auth.close(x.token,{...all(),targetId:y.id}),auth.close(y.token,{...all(),targetId:x.id})]);
    assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
    assert.equal(results.find(r=>r.status==='rejected').reason.getStatus(),401);
    assert.equal((await verify([x.token,y.token])).filter(Boolean).length,1);
  });
  return boss.token;
};
