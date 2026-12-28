// Run from the repository root after build. All SQL data is session-local.
const {Pool}=require('pg');
const fs=require('node:fs');
const http=require('node:http');
const assert=require('node:assert/strict');
const {TransactionsService}=require('../backend/dist/modules/transactions/transactions.service');
const {readPendingPage}=require('../backend/dist/modules/transactions/pending-table.query');
const paged=!process.argv.includes('--legacy');
const actor={id:'11111111-1111-4111-8111-111111111111',roleCode:'JEFA',fullName:'QA',permissions:['VER_PENDING']};
const now=()=>performance.now();
const round=n=>Math.round(n*10)/10;
const fixture=`
set search_path=pg_catalog;
create temp table usuarios as select '${actor.id}'::uuid id_usuario,'CAJERO QA' nombre_completo;
create temp table sucursales as select 1 id_sucursal,'LOCAL QA' nombre;
create temp table turnos as select 1 id_sucursal,id_usuario id_cajero,gen_random_uuid() id_turno,'ABIERTO' estado,now() fecha_apertura from pg_temp.usuarios;
create temp table entidades_bancarias as select 1 id_entidad,'BAC' codigo;
create temp table cuentas_bancarias as select 1 id_entidad,1 id_cuenta;
create temp table cuentas_movimientos as select 1 id_cuenta,1 id_cuenta_movimiento,'DC' codigo_operativo,'Deposito' nombre_operativo;
create temp table monedas as select 1 id_moneda,'NIO' codigo union all select 2,'USD';
create temp table contrapartes as select i id_contraparte,'CLIENTE QA '||i nombre from generate_series(1,100) i;
create temp table grupos_transacciones as select i codigo_operacion,gen_random_uuid() id_grupo_transacciones from generate_series(1,10000) i;
create temp table transacciones as select gen_random_uuid() id_transaccion,1 orden_grupo,1 id_cuenta_movimiento,g.*,t.id_turno,t.id_cajero,t.id_sucursal,'REGISTRADA' estado from pg_temp.grupos_transacciones g cross join pg_temp.turnos t;
create temp table pagos_pendientes as select gen_random_uuid() id_pendiente,codigo_operacion codigo_pendiente,id_transaccion,1+codigo_operacion%100 id_contraparte,1+codigo_operacion%2 id_moneda,'POR_COBRAR' tipo,case when codigo_operacion%3=0 then 'PAGADO' else 'PENDIENTE' end estado,10::numeric monto_original,case when codigo_operacion%3=0 then 0 else 10 end::numeric saldo_pendiente,now()-codigo_operacion*interval '1 minute' fecha_creacion,now() fecha_modificacion from pg_temp.transacciones;
create unique index on pg_temp.transacciones(id_transaccion);
create unique index on pg_temp.grupos_transacciones(id_grupo_transacciones);
`;
async function setup(pool,n){
  const clients=[];
  try{
    for(let i=0;i<2;i++){
      const c=await pool.connect();clients.push(c);
      await c.query(fixture.replace('1,10000','1,'+n));
      for(const {relname} of (await c.query("select relname from pg_class where relnamespace=pg_my_temp_schema() and relkind='r'")).rows){
        assert.match(relname,/^[a-z_]+$/);
        await c.query('analyze pg_temp.'+relname);
      }
    }
  }finally{for(const c of clients)c.release();}
}
async function read(pool,n){
  const start=now(),c=await pool.connect(),acquired=now();
  let rows;
  try{
    const db={query:(sql,args)=>{
      assert.match(sql,/^\s*(?:select|with base)/i);
      return c.query(sql.replaceAll('temo.','pg_temp.'),args);
    }};
    rows=paged?await readPendingPage(db,actor,{limit:'10'}):await new TransactionsService(db).listPending(actor);
  }finally{c.release();}
  const queried=now();
  if(paged){
    assert.equal(rows.total,n);
    assert.equal(rows.rows.length,10);
    assert.equal(rows.rows[0].id,'PEN-000001');
    assert.equal(rows.summary.POR_COBRAR.count,n-Math.floor(n/3));
  }else{
  assert.equal(rows.length,n);
  assert.equal(rows[0].id,'PEN-000001');
  assert.equal(rows.at(-1).estado,'PAGADO');
  }
  const body=JSON.stringify(rows);
  return {body,pool:acquired-start,sql:queried-acquired,json:now()-queried};
}
function summary(samples){
  return Object.fromEntries(['pool','sql','json','http','parse'].map(k=>{
    const a=samples.map(s=>s[k]).sort((a,b)=>a-b);
    return [k,[.5,.95].map(p=>round(a[Math.ceil(a.length*p)-1]))];
  }));
}
async function run(n){
  const pool=new Pool({host:'127.0.0.1',port:55433,user:'temo_preview',database:'temo_preview',ssl:false,
    max:2,connectionTimeoutMillis:5000,statement_timeout:15000,idleTimeoutMillis:0});
  const server=http.createServer(async(req,res)=>{
    if(req.method!=='GET'||req.url!=='/sample'){res.writeHead(404).end();return;}
    try{
      const {body,pool:wait,sql,json}=await read(pool,n);
      res.writeHead(200,{'Content-Type':'application/json','x-wait':String(wait),'x-sql':String(sql),'x-json':String(json)});
      res.end(body);
    }catch(e){console.error(e.code||e.name);res.writeHead(500).end();}
  });
  try{
    await setup(pool,n);
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const url='http://127.0.0.1:'+server.address().port+'/sample';
    async function sample(){
      const start=now(),r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(20000)});
      assert.equal(r.status,200);
      const data=await r.text(),received=now();
      const parsed=JSON.parse(data);assert.equal(paged?parsed.total:parsed.length,n);
      return {http:received-start,parse:now()-received,pool:+r.headers.get('x-wait'),sql:+r.headers.get('x-sql'),json:+r.headers.get('x-json'),bytes:Buffer.byteLength(data)};
    }
    const first=await sample();
    console.log(JSON.stringify({n,firstHttp:round(first.http),bytes:first.bytes}));
    for(const concurrency of [1,4]){
      const samples=[],cpu=process.cpuUsage(),start=now();
      let peak=0,errors=0;
      await Promise.all(Array.from({length:concurrency},async()=>{
        for(let i=0;i<20/concurrency;i++){
          try{samples.push(await sample());}catch{errors++;}
          peak=Math.max(peak,process.memoryUsage.rss());
        }
      }));
      const used=process.cpuUsage(cpu);
      console.log(JSON.stringify({n,concurrency,count:samples.length,errors,seconds:round((now()-start)/1000),
        cpuMs:round((used.user+used.system)/1000),rssMiB:round(peak/1048576),ms:summary(samples)}));
      assert.equal(errors,0);
    }
    if(!process.argv.includes('--sql-only'))await browserTest(n,(await read(pool,n)).body);
  }finally{server.close();server.closeAllConnections();await pool.end();}
}
async function browserTest(n,body){
  const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'C:/Users/LEGION/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
  const browser=await chromium.launch({headless:true,channel:'msedge'});
  try{
    for(const width of [1366,1920]){
      const ctx=await browser.newContext({viewport:{width,height:width===1366?768:1080},serviceWorkers:'block',timezoneId:'America/Managua'});
      await ctx.addInitScript(user=>{
        sessionStorage.setItem('temo:auth-token','synthetic-only');
        sessionStorage.setItem('temo:auth-user',JSON.stringify(user));
      },actor);
      let calls=0;
      await ctx.route('**/*',route=>{
        const p=new URL(route.request().url()).pathname;
        if(p.startsWith('/api/')){
          const pending=p==='/api/transactions/pending';
          if(pending)calls++;
          return route.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'http://localhost:4000'},
            body:pending?body:JSON.stringify(p==='/api/auth/me'?{user:actor}:p==='/api/shifts/current'?null:[])});
        }
        if(p==='/'||/^\/(assets\/)?[\w.-]+\.(js|css|svg|png|woff2)$/.test(p)){
          const path='frontend/dist'+(p==='/'?'/index.html':p);
          if(fs.existsSync(path))return route.fulfill({path});
        }
        return route.abort();
      });
      const page=await ctx.newPage();
      const visits=[];
      for(let i=0;i<3;i++){
        const start=now(),before=calls;
        await page.goto('http://localhost:4000/#/pendientes');
        if(i)await page.reload();
        await page.getByText('PEN-000001',{exact:true}).first().waitFor({timeout:8000});
        const metric=await page.evaluate(async()=>{
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          const entries=performance.getEntriesByType('resource').filter(e=>e.name.includes('/transactions/pending'));
          return performance.now()-entries.at(-1).responseEnd;
        });
        visits.push({usable:round(now()-start),afterResponse:round(metric),calls:calls-before});
      }
      console.log(JSON.stringify({n,width,visits}));
      await ctx.close();
    }
  }finally{await browser.close();}
}
module.exports={setup,actor};
if(require.main===module)(async()=>{for(const n of [1000,10000])await run(n);})().catch(e=>{
  console.error(e.name,e.code||'',e.stack?.split('\n').find(line=>line.includes('benchmark-pending'))?.trim());
  process.exitCode=1;
});

