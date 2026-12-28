import {lstat,readdir,readFile} from 'node:fs/promises';
import path from 'node:path';
import {assertReleasePath,assertReleaseContent,sha256,verifyReleaseManifest} from './release-candidate.mjs';

export function auditCounts(report,runtime){
  const counts=report?.metadata?.vulnerabilities;
  const levels=['info','low','moderate','high','critical'];
  if(report?.error||report?.auditReportVersion!==2||!counts||
    !levels.every(k=>Number.isSafeInteger(counts[k])&&counts[k]>=0)||
    levels.reduce((n,k)=>n+counts[k],0)!==counts.total||
    (runtime?counts.total:counts.moderate+counts.high+counts.critical))
    throw Error('Auditoría incompleta o fuera de política');
  return counts;
}

export function testsPassed(output){
  const count=k=>{
    const matches=[...output.matchAll(new RegExp('^# '+k+' ([0-9]+)\\r?$','gm'))];
    if(matches.length!==1)throw Error('Resumen de pruebas inválido');
    return Number(matches[0][1]);
  };
  const passed=count('pass');
  if(!passed||count('tests')!==passed||['fail','cancelled','skipped','todo'].some(count))
    throw Error('Pruebas incompletas');
  return passed;
}

export async function artifacts(root,secrets){
  const files=[];
  async function walk(dir){
    if(!(await lstat(path.join(root,dir))).isDirectory())throw Error('Directorio inválido');
    for(const entry of (await readdir(path.join(root,dir))).sort()){
      const file=dir+'/'+entry;
      const full=path.join(root,file),stat=await lstat(full);
      if(stat.isDirectory()){await walk(file);continue;}
      if(!stat.isFile())throw Error('Artefacto no regular');
      assertReleasePath(file.replace('/dist/','/'));
      const data=await readFile(full);
      assertReleaseContent(file,data,secrets);
      files.push({path:file,sha256:sha256(data),bytes:data.length});
    }
  }
  for(const dir of ['backend','frontend']){
    if(!(await lstat(path.join(root,dir))).isDirectory())throw Error('Raíz inválida');
    await walk(dir+'/dist');
  }
  for(const required of ['backend/dist/main.js','frontend/dist/index.html'])
    if(!files.some(f=>f.path===required&&f.bytes>0))throw Error('Falta entrada compilada');
  for(const extension of ['.css','.js'])
    if(!files.some(f=>f.path.startsWith('frontend/dist/assets/')&&f.path.endsWith(extension)&&f.bytes>0))
      throw Error('Faltan recursos web');
  return files;
}

export function compareWeb(files,hashes){
  const expected=files.filter(f=>f.path.startsWith('frontend/dist/')).map(f=>({
    asset:f.path.slice('frontend/dist'.length),sha256:f.sha256
  }));
  const sorted=rows=>rows.map(({asset,sha256})=>({asset,sha256})).sort((a,b)=>a.asset<b.asset?-1:a.asset>b.asset?1:0);
  if(!expected.length||!Array.isArray(hashes))throw Error('Sin evidencia web');
  verifyReleaseManifest(sorted(expected),sorted(hashes));
}

export async function checkDelivery(steps,candidate){
  const source=await steps.source();
  if(candidate&&(!source.branch||source.changed.length||source.deleted.length))throw Error('Se requiere una revisión limpia');
  await steps.build();
  const files=await steps.artifacts();
  await steps.lint();
  const tests=await steps.tests();
  const runtime=auditCounts(await steps.audit(true),true);
  const full=auditCounts(await steps.audit(false),false);
  verifyReleaseManifest(files,await steps.artifacts());
  verifyReleaseManifest(source,await steps.source());
  return {format:1,mode:candidate?'candidate':'development',revision:source.base,
    sourceDigest:sha256(JSON.stringify(source)),changes:source.changed.length,files,tests,runtime,full,published:false};
}
