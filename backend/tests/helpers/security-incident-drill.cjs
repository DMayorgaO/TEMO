// SEG-12A. Only the synthetic cluster already provisioned by individual-session.
const assert=require('node:assert/strict');
const {createHash,randomUUID}=require('node:crypto');
const {TOTP}=require('otpauth');
const {MfaSecretVault}=require('../../dist/modules/auth/mfa-secret-vault');
const {CatalogsService}=require('../../dist/modules/catalogs/catalogs.service');

module.exports=async({t,auth,admin,db,users,role,key,shared,mfaKey,verifyInChild,login,passwordQA})=>{
  assert.equal(Number(admin.connectionParameters.port),55439);
  const one=async(sql,args)=>(await admin.query(sql,args)).rows[0];
  const verify=tokens=>verifyInChild({role,key,shared,mfaKey,tokens});
  const denied=e=>e.getStatus?.()===401;
  const service=new CatalogsService(db);
  const name='QA_'+randomUUID().replaceAll('-','');
  const {id}=await one(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,contrasena_hash,debe_cambiar_contrasena)
    select id_rol,'Drill','Admin',$1,crypt($2,gen_salt('bf',4)),false from temo.roles where codigo='JEFA'
    returning id_usuario id`,[name,passwordQA]);
  const challenge=await login(name);
  const row=await one('select secreto_cifrado from temo.desafios_mfa where token_hash=$1',
    [createHash('sha256').update(challenge.challenge).digest('hex')]);
  const otp=new TOTP({secret:new MfaSecretVault(mfaKey).decrypt(id,row.secreto_cifrado)});
  const enrolled=await auth.verifyMfa(challenge.challenge,otp.generate(),'','127.0.0.1','drill');
  const actor=await auth.validate(enrolled.token);
  const owner=users.CAJERO;
  const tokens=async()=>[(await login('CAJERO')).token,(await login('CAJERO')).token];
  const peer=(await login('LABPEER')).token;
  const snapshot=async()=>one(`select t.id_turno,t.estado,a.monto_total,
    (select count(*) from temo.transferencias) transfers,
    (select count(*) from temo.movimientos_efectivo) movements,
    (select count(*) from temo.solicitudes_financieras) receipts
    from temo.turnos t join temo.arqueos a using(id_turno) where t.id_cajero=$1`,[owner]);
  const before=await snapshot();
  assert.ok(before?.id_turno);
  const lost=await tokens();
  await t.test('no containment confirmation when the audit write fails',async()=>{
    assert.match(role,/^temo_profile_test_[a-f0-9]{32}$/);
    await admin.query('revoke insert on temo.bitacora from '+role);
    try{await assert.rejects(service.revokeUserSessions(owner,actor),{code:'42501'});}
    finally{await admin.query('grant insert on temo.bitacora to '+role);}
    assert.deepEqual(await verify([...lost,peer]),[true,true,true]);
    assert.deepEqual(await snapshot(),before);
  });
  await t.test('lost workstation: global containment reaches a second process, preserving unrelated access',async()=>{
    assert.deepEqual(await verify([...lost,peer]),[true,true,true]);
    await service.revokeUserSessions(owner,actor);
    assert.deepEqual(await verify([...lost,peer]),[false,false,true]);
    assert.ok(await one(`select 1 from temo.bitacora where id_usuario=$1 and id_registro=$2
      and datos_nuevos->>'evento'='REVOCAR_SESIONES'`,[id,owner]));
    assert.deepEqual(await snapshot(),before);
  });
  const current=await tokens();
  const status=value=>service.save('users',owner,{firstName:'Fixture',lastName:'QA',
    username:'CAJERO',role:'CAJERO',status:value},actor);
  await t.test('offboarding: disable, deny login and prevent old sessions returning after reactivation',async()=>{
    await status('INACTIVO');
    assert.deepEqual(await verify([...current,peer]),[false,false,true]);
    await assert.rejects(login('CAJERO'),denied);
    assert.ok(await one(`select 1 from temo.bitacora where id_usuario=$1 and id_registro=$2
      and datos_nuevos->>'estado'='INACTIVO'`,[id,owner]));
    await status('ACTIVO');
    const replacement=(await login('CAJERO')).token;
    assert.deepEqual(await verify([...lost,...current,peer,replacement]),[false,false,false,false,true,true]);
    assert.deepEqual(await snapshot(),before);
  });
  await t.test('lost authenticator: recover once, contain previous access and retain recovery audit',async()=>{
    const recover=async()=>{
      const next=await login(name);
      assert.equal(next.mfaRequired,true);
      assert.ok(!next.token);
      return auth.verifyMfa(next.challenge,'',enrolled.recoveryCodes[0],'127.0.0.1','drill');
    };
    const draftKey=require('node:crypto').createHmac('sha256',shared).update('incident-drafts').digest();
    const ops=auth.operations(draftKey);
    const shiftId=before.id_turno;
    const input={requestId:randomUUID(),revision:null,shiftId,draft:{type:'EFECTIVO',direction:'EGRESO',
      currency:'NIO',accountId:'',amount:'100',description:'TEST',piles:{nio100:{loose:'1'}}}};
    const cashier=(await login('CAJERO')).token;
    const unrelated=await ops.save(cashier,{...input,requestId:randomUUID()});
    const saved=await ops.save(enrolled.token,input);
    const read=()=>one(`select revision,vence::text,creado::text,actualizado::text,contenido,version_sesion
      from temo.borradores_lote where id_usuario=$1 and id_solicitud=$2`,[id,input.requestId]);
    const original=await read();
    // Simulate a damaged envelope. No code, version or successful audit can be committed.
    await admin.query("update temo.borradores_lote set contenido=set_byte(contenido,0,get_byte(contenido,0)#1) where id_usuario=$1",[id]);
    await assert.rejects(recover(),e=>e.getStatus?.()===503);
    await auth.validate(enrolled.token);
    assert.equal((await read()).version_sesion,original.version_sesion);
    await admin.query('update temo.borradores_lote set contenido=$1 where id_usuario=$2',[original.contenido,id]);
    const expired=randomUUID();
    await admin.query(`insert into temo.borradores_lote(id_usuario,id_turno,id_solicitud,version_sesion,revision,contenido,clase,vence)
      select id_usuario,id_turno,$2,version_sesion,revision,contenido,'PAY:'||repeat('a',64),clock_timestamp()-interval '1 second'
      from temo.borradores_lote where id_usuario=$1`,[id,expired]);
    const {BatchDraftProtection}=require('../../dist/modules/transactions/batch-draft-protection');
    const protectedDrafts=[];
    for(const prefix of ['EDIT','PAY']){
      const kind=prefix+':'+createHash('sha256').update(randomUUID()).digest('hex');
      const vault=new BatchDraftProtection(draftKey,false,{kind});
      const scope={shiftId,requestId:randomUUID()};
      const payload={revision:randomUUID(),draft:{mode:prefix}};
      const issued=Date.now()-3600000;
      await admin.query(`insert into temo.borradores_lote(id_usuario,id_turno,id_solicitud,version_sesion,revision,contenido,clase)
        values($1,$2,$3,$4,$5,$6,$7)`,[id,shiftId,scope.requestId,actor.sessionVersion,payload.revision,vault.seal(actor,scope,payload,issued),kind]);
      protectedDrafts.push({vault,scope,payload,issued});
    }
    // Fail the success audit after rotation. The original challenge must still work.
    const next=await login(name);
    const retry=()=>auth.verifyMfa(next.challenge,'',enrolled.recoveryCodes[0],'127.0.0.1','drill');
    await admin.query('revoke insert on temo.bitacora from '+role);
    try{await assert.rejects(retry(),{code:'42501'});}
    finally{await admin.query('grant insert on temo.bitacora to '+role);}
    assert.ok(original.contenido.equals((await read()).contenido));
    await auth.validate(enrolled.token);
    const recovered=await retry();
    const fresh=await auth.validate(recovered.token);
    for(const {vault,scope,payload,issued} of protectedDrafts){
      const {contenido}=await one('select contenido from temo.borradores_lote where id_usuario=$1 and id_solicitud=$2',[id,scope.requestId]);
      assert.deepEqual(vault.open(fresh,scope,contenido),payload);
      assert.throws(()=>vault.open(actor,scope,contenido));
      assert.throws(()=>vault.open(fresh,{...scope,shiftId:randomUUID()},contenido));
      const clock=t.mock.method(Date,'now',()=>issued+7200000);
      try{assert.throws(()=>vault.open(fresh,scope,contenido));}finally{clock.mock.restore();}
    }
    const rebound=await read();
    assert.equal(rebound.version_sesion,original.version_sesion+1);
    assert.ok(!rebound.contenido.equals(original.contenido));
    for(const field of ['creado','actualizado','vence','revision'])assert.equal(rebound[field],original[field]);
    assert.equal(await one('select 1 from temo.borradores_lote where id_solicitud=$1',[expired]),undefined);
    assert.deepEqual(await verify([enrolled.token,recovered.token,peer]),[false,true,true]);
    await assert.rejects(ops.load(enrolled.token,shiftId),denied);
    const review=await ops.load(recovered.token,shiftId);
    assert.equal(review.status,'review');
    assert.equal(review.revision,saved.revision);
    assert.deepEqual(review.draft,input.draft);
    assert.equal((await ops.load(cashier,shiftId)).revision,unrelated.revision);
    await assert.rejects(recover(),denied);
    const restored=await auth.validate(recovered.token);
    assert.equal(restored.id,id);
    await service.revokeUserSessions(id,restored);
    assert.equal(await read(),undefined);
    assert.equal((await ops.load(cashier,shiftId)).revision,unrelated.revision);
    assert.deepEqual(await verify([enrolled.token,recovered.token,peer]),[false,false,true]);
    assert.equal((await one(`select count(*)::int n from temo.bitacora where id_usuario=$1
      and datos_nuevos->>'evento'='MFA_RECUPERACION'`,[id])).n,1);
    assert.deepEqual(await snapshot(),before);
  });
};
