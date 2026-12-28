// Sends only PostgreSQL SSLRequest and a TLS handshake. Never starts a session.
import net from 'node:net';
import tls from 'node:tls';
import {pathToFileURL} from 'node:url';
import database from '../backend/dist/config/database.config.js';
import {assessRuntime} from './check-runtime-security.mjs';

const trustErrors=new Set(['DEPTH_ZERO_SELF_SIGNED_CERT','SELF_SIGNED_CERT_IN_CHAIN',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE','UNABLE_TO_GET_ISSUER_CERT','UNABLE_TO_GET_ISSUER_CERT_LOCALLY','CERT_UNTRUSTED']);
function handshake(host,port,options,deadline) {
  return new Promise(resolve=>{
    let secure,done=false;
    const raw=net.createConnection({host,port});
    const timer=setTimeout(()=>finish('timeout'),deadline);
    function finish(result){
      if(done)return;
      done=true;clearTimeout(timer);
      secure?.destroy();raw.destroy();resolve(result);
    }
    raw.once('error',()=>finish('network'));
    raw.once('close',()=>finish('closed'));
    raw.once('connect',()=>raw.write(Buffer.from('0000000804d2162f','hex')));
    raw.once('data',data=>{
      if(data.length!==1||data[0]!==83)return finish('no-tls');
      try{
        secure=tls.connect({...options,socket:raw,servername:net.isIP(host)?undefined:host,rejectUnauthorized:true});
        secure.once('secureConnect',()=>finish(secure.authorized?'verified':'unverified'));
        secure.once('error',e=>finish(trustErrors.has(e.code)?'untrusted-ca':
          e.code==='ERR_TLS_CERT_ALTNAME_INVALID'?'wrong-name':'tls-error'));
      }catch{finish('tls-error');}
    });
  });
}

export async function verifyTransport(options,deadline=5000){
  const url=new URL(options.connectionString);
  const host=url.hostname.replace(/^\[|\]$/g,'');
  const port=Number(url.port||5432);
  if(options.ssl?.rejectUnauthorized!==true||typeof options.ssl.checkServerIdentity!=='function')throw Error('TLS required');
  const check=ssl=>handshake(host,port,ssl,deadline);
  const report={positive:await check(options.ssl),negative:'not-run',identity:'not-run',passed:false};
  if(report.positive!=='verified')return report;
  // Empty trust store for this isolated connection only. Never weaken the API.
  report.negative=await check({...options.ssl,ca:[]});
  if(report.negative!=='untrusted-ca')return report;
  report.identity=await check({...options.ssl,checkServerIdentity:(_,cert)=>tls.checkServerIdentity('temo-negative.invalid',cert)});
  report.passed=report.identity==='wrong-name';
  return report;
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{
    const runtime=assessRuntime(process.version,process.env,process.execArgv);
    if(process.argv.length!==3||process.argv[2]!=='--render-pooler'||process.env.RENDER!=='true'||
       process.env.APP_ENV!=='production'||runtime.tlsVerificationDisabled||!runtime.patchedForOctoberAdvisory)throw Error();
    const options=database.buildDatabaseOptions({get:(key,fallback)=>process.env[key]??fallback});
    const url=new URL(options.connectionString);
    if(!url.hostname.endsWith('.pooler.supabase.com')||!['','5432','6543'].includes(url.port))throw Error();
    const result=await verifyTransport(options);
    console.log(JSON.stringify({runtime,customCa:!!options.ssl.ca,scope:'node-to-pooler-only',...result}));
    if(!result.passed)process.exitCode=2;
  }catch{
    console.error('Prueba no aprobada. Revise entorno, destino, versión de Node y configuración TLS.');
    process.exitCode=2;
  }
}
