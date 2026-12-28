// Synthetic volume only. Never seed the shared preview or a connected provider.
const assert = require('node:assert/strict');
const path = require('node:path');
const {randomUUID} = require('node:crypto');

module.exports = async function volume(admin,state,t) {
  const {rows:[where]}=await admin.query(`select current_database() db,current_user usr,
    host(inet_server_addr()) host,inet_server_port() port,current_setting('data_directory') dir`);
  const dir=path.resolve(where.dir);
  assert.equal(path.dirname(dir),path.resolve(__dirname,'../../../tmp'));
  assert.match(path.basename(dir),/^seg03c-[a-zA-Z0-9]+$/);
  assert.equal(where.host,'127.0.0.1');
  assert.equal(where.port,55439);
  assert.equal(where.usr,'fixture_admin');
  assert.equal(where.db,'temo_preview');
  assert.ok(state?.pending?.shiftId);
  const params=[state.pending.shiftId,state.actor.id];
  const size=async()=>Number((await admin.query('select pg_database_size(current_database()) bytes')).rows[0].bytes);
  await admin.query("insert into temo.monedas(codigo,nombre,simbolo) values('NIO','QA NIO','C$'),('USD','QA USD','$') on conflict(codigo) do nothing");
  const target=135*1024*1024;
  let count=0;
  const load=async(n,after=null)=>{
    await admin.query(`with inserted as (
      insert into temo.transferencias(id_turno,id_usuario_creacion,tipo,direccion,id_moneda,monto,descripcion)
      select $1,$2,'EFECTIVO',case when i%4<2 then 'ENTRA' else 'SALE' end::temo.direccion_monto,
        m.id_moneda,((i%97000)+1)::numeric/100,coalesce($5::text,'QA-VOL-'||i)
      from generate_series($3::int+1,$3::int+$4::int) i
      join temo.monedas m on m.codigo=case when i%2=1 then 'NIO' else 'USD' end
      returning id_transferencia,direccion,monto,descripcion,id_moneda
    ) insert into temo.bitacora(id_usuario,accion,tabla,id_registro,datos_nuevos)
      select $2,'APROBAR','qa_volumen',id_transferencia,
        jsonb_build_object('registro',to_jsonb(i),'referencia',gen_random_uuid(),'detalle',repeat('detalle de transferencia sintetica ',14))
      from inserted i`,[...params,count,n,after]);
  };
  while(await size()<target && count<120000){
    await load(4000);
    count+=4000;
  }
  const bytes=await size();
  assert.ok(count>0 && bytes>=target);
  const totals=async c=>(await c.query(`select m.codigo,t.direccion,count(*)::int n,
    sum(t.monto*100)::bigint::text cents,count(b.id_registro)::int audited
    from temo.transferencias t join temo.monedas m using(id_moneda)
    left join temo.bitacora b on b.tabla='qa_volumen' and b.id_registro=t.id_transferencia
    where t.descripcion like 'QA-VOL-%' group by 1,2 order by 1,2`)).rows;
  const expected=await totals(admin);
  assert.equal(expected.length,4);
  for(const row of expected){
    assert.equal(row.n,count/4);
    assert.equal(row.audited,row.n);
    let cents=0;
    for(let i=1;i<=count;i++){
      if((i%2?'NIO':'USD')===row.codigo && (i%4<2?'ENTRA':'SALE')===row.direccion)cents+=i%97000+1;
    }
    assert.equal(row.cents,String(cents));
  }
  const reference='QA-LATE-'+randomUUID();
  const late=async c=>(await c.query(`select id_transferencia from temo.transferencias where descripcion=$1`,[reference])).rows;
  const {meetsRecoveryTargets}=await import('../../../scripts/lib/recovery-targets.mjs');
  const ledger=async c=>(await c.query(`select t.id_transferencia id,t.id_turno shift,m.codigo currency,t.direccion direction,t.monto::text amount
    from temo.transferencias t join temo.monedas m using(id_moneda)`)).rows;
  const {run}=require('./restart-lab.cjs')(t);
  const save=event=>run({events:[event]});
  {
    const baseline=await ledger(admin);
    assert.equal(baseline.length,count);
    const events=[];
    for(let i=0;i<count;i+=2000)events.push({kind:'cut',batch:baseline.slice(i,i+2000)});
    run({events});
  }
  t.diagnostic(JSON.stringify({bytes,count,expected}));
  return {
    async afterCut(){
      const amount=String((count+1)%97000+1).padStart(3,'0');
      save({kind:'prepare',ref:reference,row:{amount:amount.slice(0,-2)+'.'+amount.slice(-2)+'00',
        currency:'NIO',direction:'ENTRA',shift:params[0]}});
      const checkUncertain=()=>{
        const evidence=run({});
        assert.deepEqual(evidence.unresolved,[reference]);
        assert.equal(evidence.count,count);
      };
      await admin.query('begin');
      try{
        await load(1,reference);
        assert.equal((await late(admin)).length,1);
      }finally{await admin.query('rollback');}
      assert.deepEqual(await late(admin),[]);
      checkUncertain();
      // Controlled fixture only. Rollback was proven before issuing the committed case.
      await load(1,reference);
      const confirmed=await late(admin);
      assert.equal(confirmed.length,1);
      checkUncertain();
      const post=(await ledger(admin)).filter(row=>row.id===confirmed[0].id_transferencia);
      assert.equal(post.length,1);
      save({kind:'confirm',ref:reference,row:post[0]});

    },
    async verify(reader){
      assert.deepEqual(await totals(reader),expected);
      const {count:confirmed,unresolved,issues,restored}=run({restored:await ledger(reader)});
      assert.deepEqual(unresolved,[]);
      assert.equal(confirmed,count+1);
      assert.deepEqual(await late(reader),[]);

      assert.deepEqual(issues,{missing:1,duplicate:0,changed:0,unexpected:0});
      assert.equal(meetsRecoveryTargets({issues,coverageVerified:false,integrityVerified:true,unresolved:1,fullDurationMs:null}),false);
      t.diagnostic(JSON.stringify({confirmed,restored,issues}));
      t.diagnostic('RPO_ZERO_NOT_MET: one committed post-cut transfer missing from restored copy; no replay');
    }
  };
};
