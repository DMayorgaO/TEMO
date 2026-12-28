// Synthetic sessions and intercepted APIs only.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const shift={database_id:randomUUID(),id:'TUR-000005',sucursal:'QA',caja:'Caja QA',estado:'ABIERTO'};
const notice=(type)=>({id:randomUUID(),kind:'TRANSFER_RECORDED',transfer_type:type,amount:'42',currency:'NIO',transfer_direction:'ENTRA',transfer_entity:'QA',cashier:'QA',branch:'QA',created_at:new Date().toISOString()});
(async()=>{
 const browser=await chromium.launch({headless:true,channel:process.platform==='win32'?'msedge':undefined});
 try{
  for(const [width,height] of [[1366,768],[1920,1080]])for(const roleCode of ['JEFA','CAJERO']){
   const context=await browser.newContext({viewport:{width,height}});
   const admin=roleCode==='JEFA';
   const user={id:randomUUID(),fullName:'QA',roleCode,roleName:'QA',permissions:['VER_CASH_COUNT','VER_TRANSACTIONS']};
   const cash=Array.from({length:10},()=>notice('EFECTIVO'));
   const digital=Array.from({length:10},()=>notice('CUENTA_BANCARIA'));
   let list=admin?[...cash,...digital]:[],active=false;
   const errors=[],posts=[];
   let release;
   const hold=new Promise(resolve=>{release=resolve;});
   await context.addInitScript(user=>{
    sessionStorage.setItem('temo:auth-token','synthetic-not-a-real-session');
    sessionStorage.setItem('temo:auth-user',JSON.stringify(user));
   },user);
   await context.route('**/api/**',async route=>{
    const req=route.request(),p=new URL(req.url()).pathname.replace(/^.*\/api/,'');
    let body=[];
    if(p==='/auth/me')body={user};
    else if(p==='/shifts/access')body={active:active?shift:null,prepared:active?null:shift};
    else if(p.endsWith('/open-prepared')){active=true;body=shift;}
    else if(p==='/shifts/notifications')body=list;
    else if(p.endsWith('/acknowledge')){
     const ids=req.postDataJSON().ids;posts.push(ids);
     if(posts.length===1)await hold;
     if(posts.length===2)return route.abort('connectionclosed');
     list=list.filter(n=>!ids.includes(n.id));
     body={acknowledged:ids.length};
    }else if(p==='/shifts/current')body=null;
    await route.fulfill({json:body});
   });
   const page=await context.newPage();
   page.setDefaultTimeout(6000);
   page.on('pageerror',err=>errors.push(err.message));
   await page.goto('http://127.0.0.1:3188/#/arqueo');
   if(admin){
    const button=page.getByRole('button',{name:'Aceptar resumen'});
    const title=page.locator('.notification-summary h2');
    await button.waitFor();
    assert.equal(await title.textContent(),'Transferencia de Efectivo');
    await button.click();
    await page.getByRole('dialog',{name:'Transferencia Digital'}).waitFor();
    assert.equal(await page.locator('.notification-summary p').first().textContent(),'10 notificaciones');
    release();
    await button.click();
    await page.getByRole('alert').filter({hasText:'No se pudo confirmar'}).waitFor();
    const confirmed=page.waitForResponse(r=>r.url().endsWith('/acknowledge')&&r.ok());
    await button.click();
    await button.waitFor({state:'hidden'});
    await confirmed;
    assert.deepEqual(posts,[cash.map(x=>x.id),digital.map(x=>x.id),digital.map(x=>x.id)]);
    assert.equal(list.length,0);
   }else{
    await page.getByRole('button',{name:'Abrir turno'}).click();
    await page.getByText('Turno iniciado correctamente.').waitFor();
    await page.getByRole('button',{name:'Aceptar',exact:true}).click();
    await page.reload();
    await page.locator('.shift-waiting-screen').waitFor({state:'hidden'});
    assert.equal(await page.locator('.shift-opening-feedback').count(),0);
   }
   assert.deepEqual(errors,[]);
   console.log(roleCode,width,'passed');
   await context.close();
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
