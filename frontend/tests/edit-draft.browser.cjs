const {transactionTableFixture}=require('./transaction-table-fixture.cjs');
// Independent synthetic sessions and a shared intercepted backend; never sends real financial writes.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const assert=require('node:assert/strict');
const userId='11111111-1111-4111-8111-111111111111',shiftId='22222222-2222-4222-8222-222222222222';
const id='33333333-3333-4333-8333-333333333333',groupId='44444444-4444-4444-8444-444444444444';
const initialVersion=9007199254740993n;
const model={version:initialVersion,amount:10,annulled:false,effects:0,receipts:new Map()};
const counts={NIO:{total:1000,lines:[{denomination:10,piles25:0,loose:100}]},USD:{total:0,lines:[]}};
const shift={database_id:shiftId,id:'TUR-000100',estado:'ABIERTO',sucursal:'SUCURSAL QA',caja:'Caja QA',cajero:'CAJERO QA',cambio_nio:'0',cashCounts:{ACTUAL:counts},expectedCash:{NIO:1000,USD:0},balances:[],
  availableAccounts:[{account_id:shiftId,account:'BAC NIO',entity:'BAC',currency:'NIO'}],availableMovements:[{entity:'BAC',code:'DC',name:'Deposito',direction:'Ingreso',accountDirection:'Salida',affectsAccount:true,currencies:['NIO']}]};
const snapshot=()=>({version:String(model.version),amount:model.amount,annulled:model.annulled});
const transaction=(s,missing=false)=>({edit_version:missing?undefined:s.version,database_id:id,id:'TRA-000100-01',id_grupo_transacciones:groupId,orden_grupo:1,shift_id:shiftId,fecha_transaccion:new Date().toISOString(),monto:String(s.amount),moneda:'NIO',direccion:'ENTRA',estado:s.annulled?'ANULADA':'REGISTRADA',entidad:'BAC',codigo_movimiento:'DC',movimiento:'Deposito',cajero:'CAJERO QA',sucursal:shift.sucursal,descripcion:'Fixture',liquidacion:{}});
const detail=(s,missing=false)=>({editVersion:missing?undefined:s.version,transaction:transaction(s,missing),rates:{buy:36.4,sell:37},settlement:{independent:true,primaryDirection:'ENTRA',primaryRateKind:'COMPRA',changeRateKind:'COMPRA',expectedChange:{NIO:0,USD:0},primaryCounts:{NIO:[{denomination:10,piles25:0,loose:s.amount/10}],USD:[]},changeCounts:{NIO:[],USD:[]}}});
const {transferPayload,groupEditPayload}=require('../../backend/dist/modules/transactions/batch-draft-store');
(async()=>{
 const browser=await chromium.launch({headless:true,channel:process.platform==='win32'?'msedge':undefined});
 try{for(const width of [1366,1920])for(const transfer of [false,true]){
  const context=await browser.newContext({viewport:{width,height:width===1366?768:1080},timezoneId:'America/Managua'});
  const user={id:userId,fullName:'QA',roleCode:'CAJERO',roleName:'Cajero',permissions:['VER_TRANSFERS','VER_TRANSACTIONS','VER_CASH_COUNT']};
  await context.addInitScript(user=>{sessionStorage.setItem('temo:auth-token','synthetic-edit-session');sessionStorage.setItem('temo:auth-user',JSON.stringify(user));},user);
  const extra=detail(snapshot());
  extra.transaction={...extra.transaction,database_id:userId,id:'TRA-000100-02',orden_grupo:2};
  const tr={database_id:id,id:'TRF-000001',id_turno:shiftId,edit_version:String(initialVersion),fecha_transferencia:new Date().toISOString(),tipo:'EFECTIVO',direccion:'SALE',moneda:'NIO',monto:'100',descripcion:'QA original',estado:'ACTIVO',id_cuenta:null,cajero:'CAJERO QA',sucursal:'QA',caja:'QA',cashLines:[{denomination:100,piles25:0,loose:1}]};
  let remote={status:'empty'},stale=false;const writes=[],errors=[];
  await context.route('**/api/**',async route=>{
    const req=route.request(),p=new URL(req.url()).pathname.slice(4);let body=[];
    if(p.endsWith('/edit-draft')){
      const {id:record,version,command}=req.postDataJSON();
      assert.equal(version,String(initialVersion));assert.equal(record,transfer?id:groupId);
      if(stale)return route.fulfill({status:409,json:{message:'Versión anterior'}});
      if(command.action==='save'){
        const input=command.input;
        assert.equal(input.revision,remote.revision??null);
        const draft=(transfer?transferPayload:groupEditPayload).parse(input.draft);
        remote={status:'review',requestId:input.requestId,revision:crypto.randomUUID(),draft};
        body={status:'saved',revision:remote.revision};
      }else body=remote;
    }else if(req.method()==='PUT'){
      writes.push(req.postDataJSON());
      if(writes.length===1)return route.abort('connectionclosed');
      body=transfer?tr:{updated:1,voided:1};
    }else if(p==='/auth/me')body={user};
    else if(p==='/shifts/access')body={active:shift,prepared:null};
    else if(p==='/shifts/current')body=shift;
    else if(p==='/shifts')body=[shift];
    else if(p==='/transactions/table')body=[transaction(snapshot())];
    else if(p.endsWith('/group-detail'))body={editVersion:String(initialVersion),details:[detail(snapshot()),extra],compensations:[]};
    else if(p==='/transfers')body=[tr];
    else if(p==='/transfers/'+id)body=tr;
    else if(p==='/transfers/context')body={shifts:[{id:shiftId,code:shift.id,branch_id:shiftId,branch:'QA',cashier:'QA',register:'QA'}],accounts:[]};
    await route.fulfill({json:transactionTableFixture(req.url(),body)});
  });
  const page=await context.newPage();page.setDefaultTimeout(9500);page.on('pageerror',e=>errors.push(e.message));
  const open=async()=>{
    await page.getByText('Mostrar inactivos',{exact:true}).click();
    await page.locator('tbody tr').filter({hasText:transfer?tr.id:'TRA-000100-01'}).getByTitle('Editar',{exact:true}).click();
  };
  await page.goto('http://127.0.0.1:3188/#/'+(transfer?'transferencias':'transacciones'));
  await open();
  const modal=page.locator(transfer?'.transfer-modal':'.transaction-modal-panel');
  const field=modal.locator(transfer?'.transfer-form-description input':'[data-transaction-amount]');
  await field.fill(transfer?'QA changed':'20');
  if(!transfer)await modal.locator('[data-cash-scope="received"][data-cash-currency="NIO"][data-cash-row="6"][data-cash-column="1"]').fill('2');
  if(!transfer){
    await modal.getByTitle('Quitar transaccion').last().click();
    await page.locator('.system-dialog-backdrop').getByRole('button',{name:'Anular',exact:true}).click();
    await modal.getByText(/Se anularan 1/).waitFor();
  }
  await modal.getByText('Borrador protegido').waitFor();
  const reference=remote.requestId;
  await page.reload();await open();
  if(!transfer)await page.getByText(/marcadas para anular/).waitFor();
  await page.getByRole('button',{name:'Recuperar',exact:true}).click();
  await modal.getByText('Borrador protegido').waitFor();
  assert.ok((await field.inputValue()).includes(transfer?'QA changed':'20'));
  assert.equal(writes.length,0);
  stale=width===1920;
  await modal.getByRole('button',{name:'Guardar',exact:true}).click();
  if(stale){
    await modal.getByText(/No se confirmó el borrador/).waitFor();
    assert.equal(writes.length,0);
  }else{
    await modal.getByText(/RED-CON-002/).waitFor();
    stale=true;
    await modal.getByRole('button',{name:'Guardar',exact:true}).click();
    await modal.waitFor({state:'hidden'});
    assert.equal(writes.length,2);assert.deepEqual(writes[0],writes[1]);
    if(!transfer)assert.deepEqual(writes[0].voidIds,[userId]);
    assert.equal(writes[0].requestId,reference);assert.equal(writes[0].expectedVersion,String(initialVersion));
    if(!transfer)assert.equal(writes[0].updates[0].data.amount,20);
  }
  assert.deepEqual(errors,[]);await context.close();
  console.log('Edit draft passed',width,transfer?'transfer':'group');
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
