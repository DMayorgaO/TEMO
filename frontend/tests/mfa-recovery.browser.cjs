// Loopback Vite only, synthetic challenge. Never submit a real credential.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
  const {createServer}=await import('vite');
  process.env.VITE_API_URL='/api';
  process.env.VITE_APP_ENV='development';
  const server=await createServer({root:path.resolve(__dirname,'..'),cacheDir:path.resolve(__dirname,'../../tmp/recovery-vite'),
    server:{host:'127.0.0.1',port:0,strictPort:true}});
  let browser;
  try{
    await server.listen();
    browser=await chromium.launch({channel:'msedge',headless:true});
    for(const [width,height] of [[1366,768],[1920,1080]]){
      const page=await browser.newPage({viewport:{width,height}});
      const origin='http://127.0.0.1:'+server.httpServer.address().port;
      await page.route('**/*',route=>{
        const url=new URL(route.request().url());
        if(url.origin!==origin)return route.abort();
        if(!url.pathname.startsWith('/api/'))return route.continue();
        return route.fulfill({json:url.pathname==='/api/auth/login'?
          {mfaRequired:true,challenge:'a'.repeat(43),enrollment:false,expiresIn:300,qrDataUrl:null}:
          {status:'ok',database:'ok'}});
      });
      await page.goto(origin+'/#/login');
      await page.locator('[name=username]').fill('ADMIN_QA');
      await page.locator('input[type=password]').fill('synthetic');
      await page.getByRole('button',{name:'Ingresar'}).click();
      const notice=page.getByText(/se cerrarán tus sesiones anteriores/);
      await page.getByText('Usar código de recuperación').click();
      await notice.waitFor();
      assert.ok(await notice.evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight&&el.scrollWidth<=el.clientWidth));
      await page.getByText('Usar VIP Access').click();
      await notice.waitFor({state:'detached'});
      await page.close();
      console.log('OK',width,height);
    }
  }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});