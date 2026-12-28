import {execFileSync} from 'node:child_process';
import {lstat,writeFile,readFile} from 'node:fs/promises';
import path from 'node:path';
import {releaseManifest,sha256} from './lib/release-candidate.mjs';
import {releaseSecrets} from './lib/release-secrets.mjs';
import {checkDelivery,artifacts,compareWeb,testsPassed} from './lib/delivery-gate.mjs';

const root=path.resolve(import.meta.dirname,'..');
const [mode='--development',digest,evidence,...extra]=process.argv.slice(2);
let stage='argumentos';
function run(label,args,env={}){
  stage=label;
  console.log('Verificando',label);
  return execFileSync(process.execPath,args,{cwd:root,encoding:'utf8',timeout:600000,
    windowsHide:true,stdio:['ignore','pipe','pipe'],maxBuffer:32*1024*1024,env:{...process.env,...env}});
}
try{
  if(!(await lstat(path.join(root,'tmp'))).isDirectory())throw Error();
  if(mode==='--compare-web'){
    if(extra.length||!/^[a-f0-9]{64}$/.test(digest)||!/^web-[a-z0-9-]+\.json$/.test(evidence))throw Error();
    stage='comparación web';
    const local=async name=>{
      const file=path.join(root,'tmp',name);
      if(!(await lstat(file)).isFile())throw Error();
      return readFile(file);
    };
    const bytes=await local('delivery-'+digest+'.json');
    if(sha256(bytes)!==digest)throw Error();
    const report=JSON.parse(bytes),remote=JSON.parse(await local(evidence));
    if(report.mode!=='candidate'||report.revision!==remote.revision)throw Error();
    compareWeb(report.files,remote.hashes);
    console.log('Huellas web y revisión coincidentes con la evidencia aportada.');
  }else{
    if(!['--development','--candidate'].includes(mode)||digest!==undefined||!process.env.npm_execpath)throw Error();
    const npm=process.env.npm_execpath;
    const steps={
      async source(){
        stage='manifiesto Git y secretos';
        console.log('Verificando',stage);
        return releaseManifest(root,await releaseSecrets(root));
      },
      build:()=>run('build',[npm,'run','build']),
      lint:()=>run('lint',[npm,'run','lint']),
      async artifacts(){
        stage='integridad de artefactos';
        return artifacts(root,await releaseSecrets(root));
      },
      tests(){
        const backend=testsPassed(run('pruebas backend',['--test','--test-reporter=tap','--test-concurrency=1',
          ...['delivery-gate','release-candidate','runtime-security','postgres-tls','individual-session'].map(n=>'backend/tests/'+n+'.test.cjs')],
          {TEMO_TEST_SESSION_LAB:'1'}));
        const frontend=testsPassed(run('pruebas frontend',['--experimental-strip-types','--test','--test-reporter=tap',
          ...['dashboard-daily','session-cache','volatile-draft'].map(n=>'frontend/tests/'+n+'.test.mjs')]));
        console.log({backend,frontend});
        return {backend,frontend};
      },
      audit(runtime){
        return JSON.parse(run(runtime?'dependencias de ejecución':'dependencias completas',
          [npm,'audit','--json','--fetch-retries=1','--audit-level=none',runtime?'--omit=dev':'--include=dev']));
      }
    };
    const report=await checkDelivery(steps,mode==='--candidate');
    stage='evidencia local';
    const bytes=JSON.stringify({...report,node:process.version,at:new Date().toISOString()},null,2)+'\n';
    const id=sha256(bytes);
    await writeFile(path.join(root,'tmp','delivery-'+id+'.json'),bytes,{flag:'wx'});
    console.log({mode:report.mode,changes:report.changes,files:report.files.length,runtime:report.runtime,full:report.full,id,published:false});
  }
}catch(error){
  if(error.message==="Se requiere una revisión limpia")console.error(error.message);
  console.error('Control de entrega rechazado en',stage);
  process.exitCode=1;
}
