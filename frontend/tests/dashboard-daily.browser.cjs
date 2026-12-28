const {transactionTableFixture}=require('./transaction-table-fixture.cjs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');const assert=require('node:assert/strict');
const user={id:'11111111-1111-4111-8111-111111111111',fullName:'ADMIN QA',roleCode:'JEFA',roleName:'Administrador',permissions:['VER_DASHBOARD']};
(async()=>{const browser=await chromium.launch({headless:true,channel:process.platform==='win32'?'msedge':undefined});try{
for(const [width,height] of [[1366,768],[1920,1080]]){
 const context=await browser.newContext({viewport:{width,height},timezoneId:'America/Managua'});await context.addInitScript(u=>{sessionStorage.setItem('temo:auth-token','header.'+btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+960}))+'.signature');sessionStorage.setItem('temo:auth-user',JSON.stringify(u));},user);
 const requests=[],errors=[];await context.route('**/api/**',async route=>{const url=new URL(route.request().url()),p=url.pathname.replace(/^.*\/api/,'');let body=[];
 if(p==='/auth/me')body={user};else if(p==='/transactions/pending')body=['2026-11-29','2026-11-27'].flatMap(day=>[0,1,2].map(i=>({database_id:day+'-'+i,id:'PEN-'+day+'-'+i,fecha_creacion:day+'T18:00:00Z',contraparte:'CLIENTE QA '+i,entidad:'BAC',movimiento:'Dep�sito',codigo_movimiento:'DC',monto_original:i===0?'100':i===1?'20':'70',saldo_pendiente:i===0?'40':i===1?'20':'0',moneda:i===1?'USD':'NIO',tipo:i===1?'POR_PAGAR':'POR_COBRAR',estado:i===2?'PAGADO':i===0?'ABONADO':'PENDIENTE',cajero:'CAJERO QA',sucursal:'SUCURSAL QA'})));
 else if(p==='/shifts/dashboard'){
 const day=url.searchParams.get('day')||'2026-11-29';requests.push(day);const value=day==='2026-11-29'?90:190;
 const base={branch_id:'b',branch:'SUCURSAL QA',cashier_id:'c',cashier:'CAJERO QA'};
 body={today:'2026-11-29',tableDay:day,from:'2026-11-23',to:'2026-11-29',observedAt:'2026-11-29T20:00:00Z',counts:[],banks:[],accounts:[],balances:[],lafise:[],reconciliation:[],cashDifferences:[{...base,shift_id:'s',state:'ABIERTO',registeredNio:10,differenceNio:value,differenceUsd:value/36.4,complete:true},{...base,cashier_id:'d',cashier:'SIN CONTEO QA',shift_id:'t',state:'ABIERTO',registeredNio:0,differenceNio:null,differenceUsd:null,complete:false}],pendings:[{...base,type:'POR_COBRAR',currency:'NIO',state:'ABONADO',count:2,original:'100',outstanding:'40'},{...base,type:'POR_ENTREGAR',currency:'USD',state:'PENDIENTE',count:1,original:'20',outstanding:'20'},{...base,type:'POR_COBRAR',currency:'NIO',state:'PAGADO',count:1,original:'70',outstanding:'0'}]};
 }await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(transactionTableFixture(url,body))});});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:3188/#/dashboard');
 const cash=page.locator('.report-cash-differences'),pending=page.locator('.report-pending-summary');await cash.getByText('Sobra C$ 90.00',{exact:true}).waitFor();assert.equal(await cash.getByText('Sin conteo completo',{exact:true}).count(),2);
 await pending.getByText('CLIENTE QA 0',{exact:true}).waitFor();assert.equal(await pending.locator('tbody tr').count(),2);await pending.locator('label').filter({hasText:'Mostrar pagados'}).click();await pending.getByText('CLIENTE QA 2',{exact:true}).waitFor();assert.equal(await pending.locator('tbody tr').count(),3);assert.ok((await pending.locator('.table-consolidation').innerText()).includes('C$ 40.00'));
 await page.getByLabel('Fecha general',{exact:true}).fill('2026-11-27');await cash.getByText('Sobra C$ 190.00',{exact:true}).waitFor();assert.equal(requests.at(-1),'2026-11-27');
 const headings=await pending.locator('thead th').allTextContents();
 assert.ok(headings.some(h=>h.includes('PENDIENTE')));assert.ok(headings.some(h=>h.includes('ACCIONES')||h.includes('Acciones')));
 for(const excluded of ['ID','MOVIMIENTO','ESTADO'])assert.ok(!headings.some(h=>h.trim()===excluded));
 await pending.getByPlaceholder('Buscar pendientes').fill('CLIENTE QA 1');await pending.getByText('Mostrando 1 de 1 registros',{exact:true}).waitFor();assert.equal(await pending.locator('tbody tr').count(),1);await pending.getByPlaceholder('Buscar pendientes').fill('');await pending.getByText('CLIENTE QA 0',{exact:true}).waitFor();
 const boxes=await Promise.all(['.report-bank-balances','.report-cash-differences','.report-reconciliation','.report-lafise','.report-pending-summary'].map(sel=>page.locator(sel).boundingBox()));
 assert.equal(Math.round(boxes[0].y),Math.round(boxes[1].y));assert.equal(Math.round(boxes[1].y),Math.round(boxes[2].y));assert.ok(boxes[0].x<boxes[1].x&&boxes[1].x<boxes[2].x);assert.equal(Math.round(boxes[3].y),Math.round(boxes[4].y));assert.ok(boxes[4].width>boxes[3].width*1.8);
 await page.clock.install();
 const expiry=await page.evaluate(()=>JSON.parse(atob(sessionStorage.getItem('temo:auth-token').split('.')[1])).exp);
 await page.clock.setSystemTime((expiry-840)*1000);await page.clock.runFor(16000);await page.getByText(/Primer aviso: su sesión vence/).waitFor();
 await page.clock.setSystemTime((expiry-240)*1000);await page.clock.runFor(16000);await page.getByText(/Último aviso: su sesión vence/).waitFor();assert.equal(await page.getByText(/Primer aviso: su sesión vence/).count(),0);
 await page.screenshot({path:`tmp/dashboard-daily-${width}.png`,fullPage:true});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);await context.close();
}}finally{await browser.close();}console.log('General day, cashier cash differences, missing counts, paid toggle and totals passed in both desktop sizes.');})().catch(e=>{console.error(e);process.exitCode=1;});
