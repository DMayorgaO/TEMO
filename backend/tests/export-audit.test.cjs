const transactional = db => ({...db, transaction: work => work(db)});
const test = require('node:test');
const assert = require('node:assert/strict');
const { CatalogsController } = require('../dist/modules/catalogs/catalogs.controller');
const id = '00000000-0000-4000-8000-000000000001';

test('export request trusts authenticated identity, validates metadata and groups duplicate clicks', async () => {
  const calls = [];
  const controller = new CatalogsController(transactional({ query: async (...args) => { calls.push(args);return {rowCount:1};} }), {});
  const request = { user: { id, roleCode: 'JEFA',sessionVersion:1 }, ip: '::ffff:127.0.0.1' };
  const body = { section: 'Usuarios', format: 'PDF', rows: 7 };
  assert.deepEqual(await controller.auditExport(body, request), { recorded: true });
  assert.deepEqual(calls[0][1], [id, 'PDF', 'Usuarios', 7, '127.0.0.1','JEFA',1]);
  assert.deepEqual(await controller.auditExport(body, request), { recorded: false, grouped: true });
  assert.equal(calls.length, 2);
  for (const invalid of [{ ...body, userId: 'forged' }, { ...body, token: 'secret' }, { ...body, rows: -1 }, { ...body, rows: 1.5 }, { ...body, format: 'ZIP' }, { ...body, section: 'arbitrary' }]) {
    await assert.rejects(controller.auditExport(invalid, request), error => error.getStatus() === 400);
  }
  assert.equal(calls.length, 2);
});

test('export metadata enforces role and format without querying unauthorized data', async () => {
  const calls = [];
  const controller = new CatalogsController(transactional({ query: async (...args) => { calls.push(args);return {rowCount:1};} }), {});
  for (const roleCode of ['CAJERO', 'TRANSFERISTA', 'OTHER']) {
    await assert.rejects(controller.auditExport({ section: 'Auditoria', format: 'EXCEL', rows: 1 }, { user: { id, roleCode } }), error => error.getStatus() === 403);
  }
  await assert.rejects(controller.auditExport({section:'Usuarios',format:'PDF',rows:1},{user:{id,roleCode:'JEFA',sessionVersion:1,mustChangePassword:true}}),error=>error.getStatus()===403);
  assert.equal(calls.length, 0);
  await controller.auditExport({ section: 'Transacciones', format: 'EXCEL', rows: 1 }, { user: { id, roleCode: 'CAJERO',sessionVersion:1 } });
  await assert.rejects(controller.auditExport({ section: 'Grafica de transacciones', format: 'PDF', rows: 1 }, { user: { id, roleCode: 'JEFA' } }), error => error.getStatus() === 400);
  await controller.auditExport({ section: 'Grafica de transacciones', format: 'PNG', rows: 6 }, { user: { id, roleCode: 'JEFA',sessionVersion:1 } });
  assert.equal(calls.length, 3);
});

test('a failed export audit does not suppress a successful immediate retry',async()=>{
  let attempts=0;
  const controller=new CatalogsController(transactional({query:async()=>{if(++attempts===1)throw new Error('audit unavailable');return {rowCount:1};}}),{});
  const request={user:{id,roleCode:'JEFA',sessionVersion:1}};
  const body={section:'Usuarios',format:'PDF',rows:1};
  await assert.rejects(controller.auditExport(body,request),/audit unavailable/);
  assert.deepEqual(await controller.auditExport(body,request),{recorded:true});
  assert.equal(attempts,3);
  assert.deepEqual(await controller.auditExport(body,request),{recorded:false,grouped:true});
});

test('a full grouping cache never silently drops an export request audit',async()=>{
  let queries=0;
  const controller=new CatalogsController(transactional({query:async()=>{queries++;return {rowCount:1};}}),{});
  for(let index=0;index<1000;index++)controller.exportEvents.set(`other-${index}`,Date.now()+60000);
  const result=await controller.auditExport({section:'Usuarios',format:'PDF',rows:1},{user:{id,roleCode:'JEFA',sessionVersion:1}});
  assert.deepEqual(result,{recorded:true});
  assert.equal(queries,2);
  assert.equal(controller.exportEvents.size,1000,'Grouping cache remains bounded');
});

test('late MFA rejection does not group the failed attempt or suppress an authorized retry',async()=>{
  let enrolled=false,attempts=0;
  const controller=new CatalogsController(transactional({query:async sql=>{
    if(sql.startsWith('select 1 from temo.usuario_mfa'))return {rowCount:enrolled?1:0};
    attempts++;return {rowCount:1};
  }}),{});
  const request={user:{id,roleCode:'JEFA',sessionVersion:1}},body={section:'Usuarios',format:'PDF',rows:1};
  await assert.rejects(controller.auditExport(body,request),error=>error.getStatus()===403);
  assert.equal(controller.exportEvents.size,0);
  enrolled=true;
  assert.deepEqual(await controller.auditExport(body,request),{recorded:true});
  assert.deepEqual(await controller.auditExport(body,request),{recorded:false,grouped:true});
  assert.equal(attempts,2);
});
