// Synthetic HTTPS origins, all requests intercepted.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const assert=require('node:assert/strict');
const {cookie,origin}=require('../../backend/tests/helpers/session-lab-web.cjs');
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try{
    const ctx=await browser.newContext({serviceWorkers:'block'});
    const api='https://api.temo.test',other='https://other.temo.test';
    const seen=[];
    await ctx.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url()),headers=await req.allHeaders();
      if(![api,origin,other].includes(url.origin))return route.abort();
      seen.push({url:url.href,cookie:headers.cookie});
      const response={'content-type':'text/html'};
      if(headers.origin===origin)Object.assign(response,{'access-control-allow-origin':origin,'access-control-allow-credentials':'true'});
      if(url.origin===api&&headers.origin===origin){
        if(url.pathname==='/start')response['set-cookie']=cookie('synthetic',46800);
        if(url.pathname==='/exit')response['set-cookie']=cookie('',0);
      }
      return route.fulfill({status:200,headers:response,body:'<!doctype html><title>Fixture</title>'});
    });
    const tab=await ctx.newPage();
    await tab.goto(origin);
    const call=(p,path)=>p.evaluate(url=>fetch(url,{credentials:'include'}).then(r=>r.status),api+path);
    assert.equal(await call(tab,'/start'),200);
    const [stored]=await ctx.cookies(api);
    assert.ok(stored?.secure&&stored.httpOnly&&stored.sameSite==='Strict'&&stored.domain==='api.temo.test');
    assert.equal((await ctx.cookies(origin)).length,0);
    const second=await ctx.newPage();
    await second.goto(origin);
    await call(second,'/second');
    assert.ok(seen.some(x=>x.url===api+'/second'&&x.cookie==='__Host-temo-lab=synthetic'));
    await second.goto(api);
    assert.equal(await second.evaluate(()=>document.cookie),'');
    await second.goto(other);
    await call(second,'/foreign').catch(()=>{});
    assert.ok(seen.some(x=>x.url===api+'/foreign'&&x.cookie==='__Host-temo-lab=synthetic'));
    await call(tab,'/exit');
    assert.equal((await ctx.cookies(api)).length,0);
    console.log('OK: host scope, HttpOnly, shared tabs, sibling origin, deletion');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
