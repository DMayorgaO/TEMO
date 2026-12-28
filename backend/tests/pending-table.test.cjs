const test=require('node:test');
const assert=require('node:assert/strict');
const {Pool}=require('pg');
const {setup,actor}=require('../../scripts/benchmark-pending-capacity.cjs');
const {readPendingPage}=require('../dist/modules/transactions/pending-table.query');
const {TransactionsController}=require('../dist/modules/transactions/transactions.controller');
const {TransactionsService}=require('../dist/modules/transactions/transactions.service');

test('page contract rejects invalid filters and unauthorized roles before SQL',async()=>{
  for(const q of [{limit:'201'},{limit:'0'},{offset:'-1'},{offset:'2147483648'},{search:['x']},
    {sort:'unknown'},{direction:'none'},{paid:'1'},{startTime:'25:00'},{endDate:'2026-02-29'},
    {day:'2026-13-01'},{currency:'EUR'},{ids:'bad'},{other:'ignored'}]){
    await assert.rejects(readPendingPage({},actor,q),e=>e.getStatus()===400);
  }
  for(const patch of [{mustChangePassword:true},{roleCode:'OTHER'}])
    await assert.rejects(readPendingPage({},{...actor,...patch},{}),e=>e.getStatus()===403);
});

test('local pending pages preserve scoped rows, amounts, filters and totals', {skip:!process.env.TEMO_TEST_PREVIEW},async t=>{
  const pool=new Pool({host:'127.0.0.1',port:55433,user:'temo_preview',database:'temo_preview',max:2,statement_timeout:10000});
  try{
    await setup(pool,100);
    const c=await pool.connect();
    try{
      const db={query:(sql,args)=>c.query(sql.replaceAll('temo.','pg_temp.'),args)};
      const controller=new TransactionsController(db,new TransactionsService(db));
      const get=(q,user=actor)=>controller.pending({user},{limit:'10',...q});
      const all=await controller.pending({user:actor},{});
      assert.equal(all.length,100);
      await t.test('page boundaries, accessible selections, full totals including empty page',async()=>{
        const p=await get({}),last=await get({offset:'90'}),empty=await get({offset:'100'});
        assert.equal(p.total,100);assert.equal(p.rows.length,10);assert.equal(last.rows.at(-1).id,'PEN-000100');
        assert.deepEqual(p.summary.POR_COBRAR,{count:67,NIO:340,USD:330});
        assert.deepEqual(empty.summary,p.summary);assert.deepEqual(empty.rows,[]);
        const ids=[p.rows[0].database_id,last.rows.at(-1).database_id];
        assert.deepEqual((await get({ids:ids.join(',')})).rows.map(r=>r.database_id),ids);
        assert.equal(typeof p.rows[0].saldo_pendiente,'string');
      });
      await t.test('cashier scope, active shift and review isolation',async()=>{
        const cashier={...actor,roleCode:'CAJERO'};
        const other={...cashier,id:'22222222-2222-4222-8222-222222222222'};
        assert.equal((await get({},cashier)).total,100);
        assert.equal((await get({ids:all[0].database_id},other)).total,0);
        await c.query("update pg_temp.turnos set estado='CERRADO'");
        assert.equal((await get({},cashier)).total,0);
        await c.query("update pg_temp.turnos set estado='EN_REVISION'");
        assert.equal((await get({},cashier)).total,100);
        assert.equal((await get({},other)).total,0);
      });
      await t.test('literal search, dates in Managua, column filters and page ties',async()=>{
        await c.query("update pg_temp.contrapartes set nombre='Árbol' where id_contraparte=2");
        await c.query("update pg_temp.pagos_pendientes set fecha_creacion='2026-12-12T05:59:00Z'");
        assert.equal((await get({search:'arbol'})).total,1);
        assert.equal((await get({search:'%'})).total,0);
        assert.equal((await get({cajero:'local',entidad:'bac',paid:'false',currency:'USD'})).total,33);
        assert.equal((await get({day:'2026-12-12'})).total,0);
        assert.equal((await get({startDate:'2026-12-11',endDate:'2026-12-11',startTime:'23:59',endTime:'23:59'})).total,100);
        const ids=new Set();
        for(let i=0;i<100;i+=10)for(const row of (await get({offset:String(i)})).rows)ids.add(row.database_id);
        assert.equal(ids.size,100);
        await c.query("update pg_temp.pagos_pendientes set tipo='POR_PAGAR',saldo_pendiente=1.25 where codigo_pendiente=1");
        assert.deepEqual((await get({contraparte:'arbol'})).summary.POR_PAGAR,{count:1,NIO:0,USD:1.25});
      });
    }finally{c.release();}
  }finally{await pool.end();}
});
