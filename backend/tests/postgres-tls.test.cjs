const test=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const net=require('node:net'),tls=require('node:tls');
const {Client}=require('pg');
const {buildDatabaseOptions}=require('../dist/config/database.config');
const options=(url,cert)=>buildDatabaseOptions({get:(k,d)=>({
  DATABASE_URL:url,DATABASE_SSL:'true',APP_ENV:'production',
  DATABASE_SSL_CA_BASE64:Buffer.from(cert).toString('base64'),
  DATABASE_CONNECT_TIMEOUT_MS:2500,
})[k]??d});

function certificate(ip){
  const openssl=process.platform==='win32'?'C:/Program Files/Git/usr/bin/openssl.exe':'openssl';
  const result=spawnSync(openssl,['req','-newkey','ec','-pkeyopt','ec_paramgen_curve:P-256',
    '-x509','-nodes','-days','1','-subj','/CN=temo.invalid','-addext','basicConstraints=critical,CA:TRUE',
    '-addext','subjectAltName=IP:'+ip,'-keyout','-','-out','-'],{encoding:'utf8',windowsHide:true});
  if(result.status!==0)throw Error('OpenSSL fixture generation failed');
  const key=result.stdout.match(/-----BEGIN[ ]PRIVATE KEY-----[\s\S]*?-----END PRIVATE KEY-----/)?.[0];
  const cert=result.stdout.match(/-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/)?.[0];
  if(!key||!cert)throw Error('Missing in-memory fixture');
  return {key,cert};
}
const good=certificate('127.0.0.1'),other=certificate('127.0.0.2');

// Loopback only. Simulate the upgrade and minimal ready response, without a database.
async function fixture(t,identity=good,mode='tls'){
  let startup=0;
  const sockets=new Set();
  const server=net.createServer(raw=>{
    sockets.add(raw);raw.on('close',()=>sockets.delete(raw));raw.on('error',()=>{});
    raw.once('data',packet=>{
      if(packet.toString('hex')!=='0000000804d2162f')return raw.destroy();
      if(mode==='stall')return;
      if(mode==='close')return raw.destroy();
      if(mode==='plain')return raw.end('N');
      raw.write('S');
      const channel=new tls.TLSSocket(raw,{isServer:true,secureContext:tls.createSecureContext(identity)});
      channel.on('error',()=>channel.destroy());
      channel.once('data',()=>{
        startup++;
        channel.write(Buffer.from('5200000008000000005a0000000549','hex'));
      });
    });
  });
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
  t.after(()=>{for(const s of sockets)s.destroy();server.close();});
  return {url:'postgresql://fixture:synthetic@127.0.0.1:'+server.address().port+'/fixture',startup:()=>startup};
}

test('real pg client accepts trusted identity and refuses unrelated CA and wrong IP before startup',async t=>{
  const a=await fixture(t),b=await fixture(t,other);
  const ok=new Client(options(a.url,good.cert));
  try{await ok.connect();assert.equal(ok.connection.stream.authorized,true);}finally{await ok.end();}
  assert.equal(a.startup(),1);
  for(const [target,cert,code] of [[a,other.cert,'DEPTH_ZERO_SELF_SIGNED_CERT'],[b,other.cert,'ERR_TLS_CERT_ALTNAME_INVALID']]){
    const bad=new Client(options(target.url,cert));
    try{await assert.rejects(bad.connect(),e=>e.code===code);}finally{await bad.end();}
  }
  assert.equal(a.startup(),1);assert.equal(b.startup(),0);
});

test('diagnostic distinguishes trust and identity failures without sending a startup packet',async t=>{
  const {verifyTransport}=await import('../../scripts/check-postgres-tls.mjs');
  const a=await fixture(t);
  assert.deepEqual(await verifyTransport(options(a.url,good.cert)),
    {positive:'verified',negative:'untrusted-ca',identity:'wrong-name',passed:true});
  const bad=await verifyTransport(options(a.url,other.cert));
  assert.equal(bad.passed,false);assert.equal(bad.positive,'untrusted-ca');
  assert.equal(a.startup(),0);
});
for(const [mode,expected] of [['plain','no-tls'],['close','closed'],['stall','timeout']]){
  test(mode+' cannot count as certificate rejection',async t=>{
    const {verifyTransport}=await import('../../scripts/check-postgres-tls.mjs');
    const a=await fixture(t,good,mode);
    const result=await verifyTransport(options(a.url,good.cert),500);
    assert.equal(result.positive,expected);assert.equal(result.passed,false);
    assert.equal(result.negative,'not-run');assert.equal(a.startup(),0);
  });
}
test('strict CA bundle and helper configuration, no plaintext outside loopback',async()=>{
  const {verifiedTestDatabase}=await import('../../scripts/verified-test-database.mjs');
  const url='postgresql://synthetic.invalid/fixture';
  for(const cert of [good.cert+'\nextra',good.cert+'\n'+good.key,'-----BEGIN CERTIFICATE-----']){
    assert.throws(()=>options(url,cert),e=>!e.message.includes('BEGIN'));
  }
  assert.equal(options(url,good.cert+'\n'+other.cert).ssl.minVersion,'TLSv1.2');
  assert.throws(()=>buildDatabaseOptions({get:(k,d)=>k==='DATABASE_URL'?url:d}));
  assert.throws(()=>verifiedTestDatabase(url+'?sslmode=disable',{}));
  assert.equal(verifiedTestDatabase(url,{}).ssl.rejectUnauthorized,true);
});
test('external diagnostic refuses local execution and does not print connection data',()=>{
  const result=spawnSync(process.execPath,[require.resolve('../../scripts/check-postgres-tls.mjs'),'--render-pooler'],
    {env:{RENDER:'false',DATABASE_URL:'synthetic-private'},encoding:'utf8',windowsHide:true});
  assert.equal(result.status,2);assert.ok(!result.stderr.includes('synthetic-private'));
});
