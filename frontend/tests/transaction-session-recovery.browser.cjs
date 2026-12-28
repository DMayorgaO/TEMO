// All HTTP is intercepted; no financial writes reach a real account.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const assert=require('node:assert/strict');

const {createTransactionBatchSchema}=require('../../backend/dist/modules/transactions/transaction-batch.schema');

const uid='11111111-1111-4111-8111-111111111111',sid='22222222-2222-4222-8222-222222222222';
const shift={database_id:sid,id:'TUR-000100',estado:'ABIERTO',sucursal:'QA',caja:'QA',cajero:'QA',cambio_nio:'0',balances:[],
 cashCounts:{ACTUAL:{NIO:{total:5000,lines:[]},USD:{total:100,lines:[]}}},expectedCash:{NIO:5000,USD:100},expectedGeneralRate:36.4,
 availableAccounts:['NIO','USD'].map(currency=>({account_id:currency,account:'BAC '+currency,entity:'BAC',currency})),
 availableMovements:[{entity:'BAC',code:'RE',name:'Retiro',direction:'Salida',accountDirection:'Ingreso',affectsAccount:true,currencies:['NIO','USD']},
 {entity:'BAC',code:'DC',name:'Deposito',direction:'Ingreso',accountDirection:'Salida',affectsAccount:true,currencies:['NIO','USD']}]};
(async()=>{const browser=await chromium.launch({headless:true,channel:process.platform==='win32'?'msedge':undefined});
try{for(const [width,height]of [[1366,768],[1920,1080]]){
 const context=await browser.newContext({viewport:{width,height},timezoneId:'America/Managua'});
 const user={id:uid,username:'QA',fullName:'QA',roleCode:'CAJERO',roleName:'Cajero',permissions:['VER_TRANSACTIONS','VER_CASH_COUNT']};
 const token='header.'+Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+240})).toString('base64url')+'.signature';
 await context.addInitScript(({user,token})=>{sessionStorage.setItem('temo:auth-token',token);sessionStorage.setItem('temo:auth-user',JSON.stringify(user));localStorage.setItem('temo:exchange-rate',JSON.stringify({buy:'36.40',sell:'37.00'}));},{user,token});
 const attempts=[],errors=[];let rejectSession=false,loseFirstSave=true,effects=0,initialCheck=true;
 await context.route('**/api/**',async route=>{
  const req=route.request(),p=new URL(req.url()).pathname.replace(/^.*\/api/,'');let body=[];
  if(p==='/auth/login'){rejectSession=false;body={user:req.postDataJSON().username==='OTHER'?{...user,id:'33333333-3333-4333-8333-333333333333'}:user,token:'new-synthetic-session',expiresIn:28800};}
  else if(rejectSession&&p!=='/health'){await route.fulfill({status:401,contentType:'application/json',body:JSON.stringify({message:'Sesion vencida'})});return;}
  else if(p==='/auth/me'){if(initialCheck&&width===1920){initialCheck=false;await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'Temporary test outage'})});return;}body={user};}else if(p==='/shifts/access')body={active:shift,prepared:null};
  else if(p==='/shifts/current')body=shift;else if(p==='/shifts')body=[shift];
  else if(p==='/transactions/table')body={rows:[],total:0,totals:{}};
  else if(p==='/transactions/batch'){
   const input=createTransactionBatchSchema.parse(req.postDataJSON());attempts.push(input);
   if(attempts.length===1)effects++;else assert.deepEqual(input,attempts[0],'uncertain replay must retain exact financial intent and request id');
   if(loseFirstSave){loseFirstSave=false;rejectSession=true;await route.fulfill({status:401,contentType:'application/json',body:JSON.stringify({message:'Sesion vencida'})});return;}
   body=attempts.length===2?(width===1366?{}:{groupId:sid,transactions:[{id:uid},{id:uid}]}):{groupId:sid,transactions:[{id:uid},{id:'33333333-3333-4333-8333-333333333333'}]};
  }
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:3188/#/transacciones');
 const modal=page.locator('.transaction-modal-panel');const add=()=>page.getByRole('button',{name:'Agregar',exact:true}).click();
 await add();await modal.getByText(/su sesión vence/).waitFor();
 const fill=async()=>{await modal.locator('.transaction-form-movement select').selectOption({label:'Deposito'});await modal.locator('[data-transaction-amount]').fill('3655');await modal.locator('[data-cash-scope="received"][data-cash-currency="USD"][data-cash-row="0"][data-cash-column="1"]').fill('1');};
 await fill();await modal.getByRole('button',{name:'D',exact:true}).click();await page.locator('.system-dialog-backdrop').getByRole('button',{name:'Confirmar',exact:true}).click();
 await modal.getByRole('button',{name:'Agregar otra transaccion'}).click();await fill();
 await modal.getByRole('button',{name:'Guardar 2 transacciones',exact:true}).click();await page.getByRole('heading',{name:'Iniciar sesión',exact:true}).waitFor();
 assert.equal(attempts.length,1);assert.equal(effects,1);
 assert.ok(!(await page.evaluate(()=>JSON.stringify({...sessionStorage,...localStorage}))).includes('3655'),'financial draft is never persisted to browser storage');
 await page.locator('input[name="username"]').fill('QA');await page.locator('input[name="password"]').fill('synthetic-password');await page.getByRole('button',{name:'Ingresar',exact:true}).click();
 await page.evaluate(()=>{window.location.hash='/transacciones';});await add();await modal.getByText(/Borrador recuperado/).waitFor();
 assert.equal(await modal.getByRole('button',{name:'D',exact:true}).getAttribute('aria-pressed'),'true');assert.ok((await modal.locator('[data-transaction-amount]').inputValue()).includes('3,655'));
 await modal.getByRole('button',{name:'Guardar 2 transacciones',exact:true}).click();await modal.getByText(/Confirmación incompleta/).waitFor();
 assert.equal(attempts.length,2);assert.equal(effects,1);
 await modal.getByRole('button',{name:'Guardar 2 transacciones',exact:true}).click();await modal.waitFor({state:'hidden'});assert.equal(attempts.length,3);assert.equal(effects,1);
 await add();assert.equal(await modal.getByRole('button',{name:'D',exact:true}).getAttribute('aria-pressed'),'false');assert.equal(await modal.locator('[data-transaction-amount]').inputValue(),'');
 await modal.locator('[data-transaction-amount]').fill('123');
 await page.evaluate(()=>window.dispatchEvent(new Event('temo:session-expired')));await page.getByRole('heading',{name:'Iniciar sesión',exact:true}).waitFor();
 await page.locator('input[name="username"]').fill('OTHER');await page.locator('input[name="password"]').fill('synthetic-password');await page.getByRole('button',{name:'Ingresar',exact:true}).click();
 await page.evaluate(()=>{window.location.hash='/transacciones';});await add();assert.equal(await modal.locator('[data-transaction-amount]').inputValue(),'');
 await modal.getByRole('button',{name:'Cancelar',exact:true}).click();assert.deepEqual(errors,[]);await context.close();
}}finally{await browser.close();}console.log('Session recovery preserves two tabs, rates, cash and request id without duplicate effects or browser storage at both desktop sizes.');})().catch(e=>{console.error(e);process.exitCode=1;});

