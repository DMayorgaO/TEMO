import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer as vite } from 'vite';

test('local proxy passes only the socket address and rejects foreign origins',async t=>{
  const host='127.0.0.1';
  const listen=server=>new Promise(resolve=>server.listen(0,host,()=>resolve(server.address().port)));
  const reservation=createServer();
  const port=await listen(reservation);
  await new Promise(resolve=>reservation.close(resolve));
  let calls=0;
  const api=createServer((req,res)=>{
    calls++;
    res.end(JSON.stringify(req.headers));
  });
  const target='http://'+host+':'+await listen(api);
  t.after(()=>api.close());
  process.env.VITE_DEV_LOCAL_PROXY='1';
  process.env.VITE_APP_ENV='development';
  process.env.VITE_API_URL='/api';
  const web=await vite({root:fileURLToPath(new URL('../',import.meta.url)),logLevel:'error',
    optimizeDeps:{noDiscovery:true,include:[]},
    server:{host,port,watch:null,proxy:{'/api':{target,changeOrigin:false}}}});
  t.after(()=>web.close());
  await web.listen();
  const origin='http://'+host+':'+port;
  const url=origin+'/api/health';
  const headers=await (await fetch(url,{headers:{origin,'x-forwarded-for':'192.168.1.15',
    'x-forwarded-host':'example.invalid','x-real-ip':'192.168.1.15',forwarded:'for=192.168.1.15'}})).json();
  assert.equal(headers['x-forwarded-for'],host);
  for(const key of ['x-forwarded-host','x-real-ip','forwarded'])assert.equal(headers[key],undefined);
  assert.equal((await fetch(url,{headers:{origin:'https://example.invalid'}})).status,403);
  assert.equal(calls,1);
});
