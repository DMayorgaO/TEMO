const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const {randomBytes}=require('node:crypto');
const {Client}=require('pg');

test('disposable PostgreSQL 18: actual TLS, verified connection and fixture SQL',
 {skip:process.env.TEMO_TEST_LOCAL_TLS!=='1'},async()=>{
  const root=path.resolve(__dirname,'../../tmp');
  const dir=fs.mkdtempSync(path.join(root,'seg08a-'));
  const db=path.join(dir,'data');
  const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>
    /^(PATH|SYSTEMROOT|WINDIR|TEMP|TMP|USERPROFILE|APPDATA|LOCALAPPDATA|PROGRAMFILES|PROGRAMDATA|COMSPEC)$/i.test(k)));
  function run(tool,args,extra={}){
    const file=tool==='openssl'?'C:/Program Files/Git/usr/bin/openssl.exe':
      tool==='node'?process.execPath:'C:/Program Files/PostgreSQL/18/bin/'+tool+'.exe';
    const r=spawnSync(file,args,{cwd:dir,env:{...env,...extra},windowsHide:true,stdio:'ignore',timeout:60000});
    if(r.status!==0)throw Error('Fixture failed: '+tool+' '+r.status);
  }
  const password=randomBytes(32).toString('hex');
  try{
    const pw=path.join(dir,'password');
    fs.writeFileSync(pw,password+'\n',{flag:'wx',mode:0o600});
    run('initdb',['-D',db,'-U','fixture','-A','scram-sha-256','--pwfile='+pw,'-E','UTF8','--locale=C']);
    fs.unlinkSync(pw);
    run('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=QA',
      '-addext','basicConstraints=critical,CA:TRUE','-keyout','ca.key','-out','ca.pem']);
    run('openssl',['req','-newkey','rsa:2048','-nodes','-subj','/CN=localhost',
      '-keyout','data/server.key','-out','server.csr']);
    fs.writeFileSync(path.join(dir,'extensions'),'subjectAltName=IP:127.0.0.1\nbasicConstraints=CA:FALSE\nextendedKeyUsage=serverAuth\n');
    run('openssl',['x509','-req','-in','server.csr','-CA','ca.pem','-CAkey','ca.key',
      '-CAcreateserial','-days','1','-extfile','extensions','-out','data/server.crt']);
    run('pg_ctl',['-D',db,'-l',path.join(dir,'server.log'),'-o','-p 55438 -h 127.0.0.1 -c ssl=on','-w','start']);
    const {verifiedTestDatabase}=await import('../../scripts/verified-test-database.mjs');
    const {verifyTransport}=await import('../../scripts/check-postgres-tls.mjs');
    const url='postgresql://fixture:'+password+'@127.0.0.1:55438/postgres';
    const ca={DATABASE_SSL_CA_PATH:path.join(dir,'ca.pem')};
    const config=verifiedTestDatabase(url,ca);
    assert.equal((await verifyTransport(config)).passed,true);
    const untrusted=new Client(verifiedTestDatabase(url,{}));
    try{
      await assert.rejects(untrusted.connect(),err=>['UNABLE_TO_VERIFY_LEAF_SIGNATURE',
        'SELF_SIGNED_CERT_IN_CHAIN','UNABLE_TO_GET_ISSUER_CERT_LOCALLY'].includes(err.code));
    }finally{await untrusted.end();}
    const client=new Client(config);
    try{
      await client.connect();
      assert.equal(client.connection.stream.authorized,true);
      assert.equal((await client.query('select ssl from pg_stat_ssl where pid=pg_backend_pid()')).rows[0].ssl,true);
    }finally{await client.end();}
    const scripts=path.resolve(__dirname,'../../scripts');
    run('node',[path.join(scripts,'test-pending-cash-summary.mjs')],{...ca,TEMO_TEST_DATABASE_URL:url});
    run('node',[path.join(scripts,'test-preferential-cash.mjs')]);
  }finally{
    if(fs.existsSync(path.join(db,'postmaster.pid')))run('pg_ctl',['-D',db,'-m','fast','-w','stop']);
    const actual=fs.realpathSync(dir);
    if(path.dirname(actual)!==fs.realpathSync(root)||!/^seg08a-[a-zA-Z0-9]{6}$/.test(path.basename(actual)))throw Error('Unexpected fixture path');
    fs.rmSync(actual,{recursive:true,maxRetries:5,retryDelay:150});
  }
});
