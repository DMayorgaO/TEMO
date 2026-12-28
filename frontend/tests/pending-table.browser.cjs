// Fully intercepted local build. Synthetic SQL fixtures only.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const {Pool}=require('pg');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {setup,actor}=require('../../scripts/benchmark-pending-capacity.cjs');
const {readPendingPage}=require('../../backend/dist/modules/transactions/pending-table.query');
(async()=>{
 const pool=new Pool({host:'127.0.0.1',port:55433,user:'temo_preview',database:'temo_preview',max:2,statement_timeout:10000});
 const browser=await chromium.launch({headless:true,channel:process.platform==='win32'?'msedge':undefined});
 try{
  await setup(pool,100);
  const c=await pool.connect();
  try{
   const db={query:(sql,args)=>c.query(sql.replaceAll('temo.','pg_temp.'),args)};
   const context=await browser.newContext({viewport:{width:1366,height:768},timezoneId:'America/Managua',serviceWorkers:'block'});
   await context.addInitScript(user=>{
     sessionStorage.setItem('temo:auth-token','synthetic-only');
     sessionStorage.setItem('temo:auth-user',JSON.stringify(user));
   },actor);
   const calls=[],errors=[];
   let release;
   await context.route('**/*',async route=>{
     const url=new URL(route.request().url()),p=url.pathname;
     if(!p.startsWith('/api/')){
       const file='frontend/dist'+(p==='/'?'/index.html':p);
       return (p==='/'||p.startsWith('/assets/')||p==='/LOGO_TEMO.png')&&fs.existsSync(file)?route.fulfill({path:file}):route.abort();
     }
     let body=p==='/api/auth/me'?{user:actor}:p==='/api/shifts/current'?null:[];
     if(p==='/api/transactions/pending'){
       const q=Object.fromEntries(url.searchParams);
       assert.ok(q.limit);
       calls.push(q);
       body=await readPendingPage(db,actor,q);
       if(q.search==='PEN-000002')await new Promise(resolve=>{release=resolve;});
     }
     await route.fulfill({contentType:'application/json',body:JSON.stringify(body)}).catch(()=>{});
   });
   const page=await context.newPage();
   page.setDefaultTimeout(6000);
   page.on('pageerror',e=>errors.push(e.name));
   await page.goto('http://localhost:4000/#/pendientes');
   const row=id=>page.getByText(id,{exact:true});
   await row('PEN-000001').waitFor();
   assert.equal(calls.length,1);
   await row('67 pendientes abiertos').waitFor();
   const table=page.locator('.pending-table');
   await table.locator('tbody input[type=checkbox]').first().check();
   await page.locator('.pagination-bar button').last().click();
   await row('PEN-000100').waitFor();
   assert.equal(calls.at(-1).offset,'90');
   await table.locator('tbody input[type=checkbox]').first().check();
   await page.locator('.pagination-bar button').first().click();
   await row('PEN-000001').waitFor();
   assert.equal(await table.locator('tbody input[type=checkbox]').first().isChecked(),true);
   await c.query("update pg_temp.pagos_pendientes set estado='PAGADO' where codigo_pendiente=91");
   await page.locator('.pending-settlement-button').first().click();
   await page.getByText(/La selección cambió/).waitFor();
   assert.equal(calls.at(-1).ids.split(',').length,2);
   const search=page.locator('[name=pending-search]');
   await search.fill('PEN-000002');
   for(let i=0;i<100&&!release;i++)await page.waitForTimeout(20);
   assert.ok(release);
   await search.fill('PEN-000004');
   await row('PEN-000004').waitFor();
   release();await page.waitForTimeout(150);
   assert.equal(await row('PEN-000004').count(),1);
   assert.equal(await row('PEN-000002').count(),0);
   assert.deepEqual(errors,[]);
   console.log('Paging, selection across pages, stale batch rejection and delayed response passed.');
  }finally{c.release();}
 }finally{await browser.close();await pool.end();}
})().catch(e=>{console.error(e);process.exitCode=1;});
