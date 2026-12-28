const assert=require('node:assert/strict');
const {randomBytes,randomUUID}=require('node:crypto');
const {readFileSync}=require('node:fs');
const {setTimeout:delay}=require('node:timers/promises');
const {sessionLab}=require('./session-lab.cjs');

module.exports=async function cases({t,auth,admin,db,users,login,role,adminToken,shared,mfaKey,passwordQA}){
  assert.equal(Number(admin.connectionParameters.port),55439);
  assert.match(role,/^temo_profile_test_[a-f0-9]{32}$/);
  const one=async(sql,args)=>(await admin.query(sql,args)).rows[0];
  assert.equal((await one("select to_regclass('session_lab.sessions') is not null ok")).ok,true);
  const draftSetup=[
    ["to_regclass('temo.borradores_lote') is not null",'057_batch_drafts'],
    ["exists(select 1 from information_schema.columns where table_schema='temo' and table_name='borradores_lote' and column_name='clase')",'058_transfer_drafts'],
    ["exists(select 1 from pg_trigger where tgname='borrar_edicion_confirmada')",'059_edit_drafts'],
    ["exists(select 1 from pg_trigger where tgname='borrar_liquidacion_confirmada')",'060_payment_drafts'],
  ];
  for(const [check,file] of draftSetup){
    if(!(await one('select '+check+' present')).present)
      await admin.query(readFileSync(require.resolve('../../../database/init/'+file+'.sql'),'utf8'));
  }
  await admin.query('grant select,insert,update,delete on temo.borradores_lote to '+role);
  const owner=users.CAJERO;
  await admin.query(`insert into temo.sucursales(codigo,nombre) values('LAB','LAB');
    insert into temo.cajas(id_sucursal,codigo,nombre) select id_sucursal,'BOX','BOX' from temo.sucursales;
    insert into temo.monedas(codigo,nombre,simbolo) values('NIO','Cordoba','C$');
    insert into temo.denominaciones(id_moneda,valor,etiqueta) select id_moneda,100,'100' from temo.monedas`);
  await admin.query("insert into temo.jornadas(fecha,id_sucursal,id_usuario_apertura) select current_date,id_sucursal,$1 from temo.sucursales",[owner]);
  const {shift}=await one(`insert into temo.turnos(id_jornada,id_sucursal,id_caja,id_cajero,id_usuario_apertura)
    select id_jornada,id_sucursal,id_caja,$1,$1 from temo.cajas join temo.jornadas using(id_sucursal) returning id_turno shift`,[owner]);
  await admin.query(`insert into temo.arqueos(id_turno,id_caja,tipo,id_moneda,monto_total,id_usuario_creacion)
    select id_turno,id_caja,'ACTUAL',id_moneda,1000,id_cajero from temo.turnos cross join temo.monedas;
    insert into temo.arqueos_denominaciones(id_arqueo,id_denominacion,cantidad,monto,montones_25,sueltos)
    select id_arqueo,id_denominacion,10,1000,0,10 from temo.arqueos cross join temo.denominaciones`);
  await admin.query(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,contrasena_hash,debe_cambiar_contrasena)
    select id_rol,'QA','Peer','LABPEER',crypt($1,gen_salt('bf',4)),false from temo.roles where codigo='CAJERO'`,[passwordQA]);
  const draftKey=randomBytes(32),ops=auth.operations(draftKey);
  const access=async()=> (await login('CAJERO')).token;
  const stay=await access(),peer=(await login('LABPEER')).token;
  const status=n=>e=>e.getStatus?.()===n;
  const close=token=>auth.close(token,{action:'SELF',requestId:randomUUID()});
  const cmd=()=>({requestId:randomUUID(),shiftId:shift,type:'EFECTIVO',direction:'EGRESO',currency:'NIO',
    amount:100,description:'QA',cashLines:[{denomination:100,piles25:0,loose:1}]});
  const draft=requestId=>({requestId,shiftId:shift,revision:null,draft:{type:'EFECTIVO',direction:'EGRESO',
    currency:'NIO',accountId:'',amount:'100',description:'LAB_PRIVATE',piles:{nio100:{loose:'1'}}}});
  const snapshot=()=>one(`select monto_total::int balance,cantidad::int bills,
    (select count(*)::int from temo.transferencias) transfers,
    (select count(*)::int from temo.movimientos_efectivo) movements,
    (select count(*)::int from temo.solicitudes_financieras) receipts,
    (select count(*)::int from temo.bitacora where tabla='transferencias') audits
    from temo.arqueos join temo.arqueos_denominaciones using(id_arqueo)`);
  const reports=async()=> (await one("select count(*)::int n from temo.bitacora where accion='EXPORTAR'")).n;
  const selection={format:'EXCEL',ids:[shift]};
  const scoped=overrides=>sessionLab({query:db.query.bind(db),transaction:db.transaction.bind(db),...overrides},shared,mfaKey).operations(draftKey);
  const waitLock=async count=>{
    for(let i=0;i<180;i++){
      if((await one("select count(*)::int n from pg_locks where locktype='advisory' and not granted and objid=741260810")).n>=count)return;
      await delay(15);
    }
    assert.fail('Expected real advisory lock wait');
  };
  const before=await snapshot();
  assert.equal(before.balance,1000);
  await t.test('peer cannot debit another shift, read its draft or export it',async()=>{
    await assert.rejects(ops.transfer(peer,cmd()),status(403));
    await assert.rejects(ops.exportShifts(peer,selection),status(403));
    await assert.rejects(ops.save(peer,draft(randomUUID())),status(403));
    assert.deepEqual(await snapshot(),before);
    assert.equal(await reports(),0);
  });
  await t.test('revocation queued first prevents all financial effects',async()=>{
    const token=await access();
    let revoked,attempt;
    await admin.query('begin');
    try{
      await admin.query('select pg_advisory_xact_lock(741260810)');
      revoked=close(token);
      await waitLock(1);
      attempt=assert.rejects(ops.transfer(token,cmd()),status(401));
      await waitLock(2);
      await admin.query('commit');
      await Promise.all([revoked,attempt]);
    }finally{await admin.query('rollback');await Promise.allSettled([revoked,attempt]);}
    assert.deepEqual(await snapshot(),before);
    await auth.validate(stay);
  });
  const payment=cmd(),input=draft(payment.requestId);
  await t.test('individual logout isolates encrypted draft and preserves recovery for another authorized login',async()=>{
    const token=await access();
    const saved=await ops.save(token,input);
    const raw=await one('select contenido from temo.borradores_lote');
    assert.ok(!raw.contenido.includes(Buffer.from('LAB_PRIVATE')));
    await close(token);
    await assert.rejects(ops.load(token,shift),status(401));
    await assert.rejects(ops.save(token,input),status(401));
    await assert.rejects(ops.discard(token,{shiftId:shift,requestId:input.requestId,revision:saved.revision}),status(401));
    assert.equal(await ops.load(peer,shift),null);
    const recovered=await ops.load(stay,shift);
    assert.equal(recovered.revision,saved.revision);
    assert.equal(recovered.requestId,payment.requestId);
    assert.deepEqual(recovered.draft,input.draft);
    await assert.rejects(ops.discard(stay,{shiftId:shift,requestId:input.requestId,revision:randomUUID()}),status(409));
  });
  await t.test('audit failure rolls back cash, receipt and draft cleanup',async()=>{
    await admin.query('revoke insert on temo.bitacora from '+role);
    try{await assert.rejects(ops.transfer(stay,payment),{code:'42501'});}
    finally{await admin.query('grant insert on temo.bitacora to '+role);}
    assert.deepEqual(await snapshot(),before);
    assert.equal((await ops.load(stay,shift)).requestId,payment.requestId);
  });
  await t.test('logout after draft read prevents delivery',async()=>{
    const token=await access();
    const late=scoped({transaction:async work=>{
      const result=await db.transaction(work);
      assert.equal(result.requestId,payment.requestId);
      await close(token);
      return result;
    }});
    await assert.rejects(late.load(token,shift),status(401));
    assert.equal((await ops.load(stay,shift)).requestId,payment.requestId);
  });
  await t.test('expiry after SQL insert rolls back the operation',async ctx=>{
    const token=await access();
    const expiry=Date.now()+14*3600*1000;
    let inserted=false;
    const late=scoped({transaction:work=>db.transaction(client=>work({
      query:async(sql,...args)=>{
        const result=await client.query(sql,...args);
        if(!inserted&&/insert +into +temo[.]transferencias\b/i.test(sql)){
          inserted=true;
          ctx.mock.method(Date,'now',()=>expiry);
        }
        return result;
      }
    }))});
    try{await assert.rejects(late.transfer(token,payment),status(401));}
    finally{ctx.mock.restoreAll();}
    assert.ok(inserted);
    assert.deepEqual(await snapshot(),before);
    assert.equal((await ops.load(stay,shift)).requestId,payment.requestId);
  });
  let confirmed;
  await t.test('write first commits once before logout, retry requires a valid session',async()=>{
    const token=await access();
    let closing;
    const locked=scoped({transaction:work=>db.transaction(async c=>{
      const result=await work(c);
      closing=close(token);
      await waitLock(1);
      assert.deepEqual(await snapshot(),before);
      return result;
    })});
    try{confirmed=await locked.transfer(token,payment);}finally{await closing;}
    await assert.rejects(ops.transfer(token,payment),status(401));
    assert.ok(confirmed.database_id);
    assert.equal((await ops.transfer(stay,payment)).database_id,confirmed.database_id);
    await assert.rejects(ops.transfer(stay,{...payment,description:'changed'}),status(409));
    assert.deepEqual(await snapshot(),{balance:900,bills:9,transfers:1,movements:1,receipts:1,audits:1});
    assert.equal(await ops.load(stay,shift),null);
  });
  await t.test('a revoked reader cannot receive detail',async()=>{
    assert.ok(await ops.detail(stay,confirmed.database_id));
    const token=await access();
    let fired=false;
    const late=scoped({query:async(sql,args)=>{
      const result=await db.query(sql,args);
      if(!fired&&!sql.includes('session_lab.sessions')){fired=true;await close(token);}
      return result;
    }});
    await assert.rejects(late.detail(token,confirmed.database_id),status(401));
    assert.ok(fired);
  });
  await t.test('revoke before or after export audit blocks delivery',async()=>{
    for(const after of [false,true]){
      const token=await access();
      const late=scoped({transaction:async work=>{
        if(!after)await close(token);
        const result=await db.transaction(work);
        if(after)await close(token);
        return result;
      }});
      await assert.rejects(late.exportShifts(token,selection),status(401));
      assert.equal(await reports(),Number(after));
    }
    assert.equal((await ops.exportShifts(stay,selection)).length,1);
    assert.equal(await reports(),2);
  });
  await t.test('global revocation invalidates remaining access and draft',async()=>{
    const prior=await snapshot();
    await ops.save(stay,draft(randomUUID()));
    await auth.close(adminToken,{action:'ALL',confirmed:true,requestId:randomUUID(),targetId:owner});
    await assert.rejects(ops.load(stay,shift),status(401));
    assert.equal(await ops.load(await access(),shift),null);
    assert.deepEqual(await snapshot(),prior);
  });
};
