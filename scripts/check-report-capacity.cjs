// Local projection. No provider calls, environment values or network access.
const {readFileSync}=require('node:fs');
const {load}=require('js-yaml');
const {reportLimits}=require('../backend/dist/common/report-workload-policy');

function project(blueprint,processes,overlap=0) {
  const services=blueprint?.services?.filter(s=>s.name==='temo-api'&&s.type==='web');
  const pools=services?.length===1?services[0].envVars?.filter(v=>v.key==='DATABASE_POOL_MAX'):null;
  if(pools?.length!==1||!/^([1-9]|1[0-9]|20)$/.test(String(pools[0].value))||
    !['string','number'].includes(typeof pools[0].value)) throw Error('Revisar DATABASE_POOL_MAX en render.yaml.');
  if(!Number.isSafeInteger(processes)||processes<1||!Number.isSafeInteger(overlap)||overlap<0)
    throw Error('Cantidad de procesos inválida.');
  const peak=processes+overlap;
  if(!Number.isSafeInteger(peak*Math.max(20,reportLimits.readsPerProcess,reportLimits.exportsPerWindow)))
    throw Error('Proyección fuera de rango.');
  return {
    scope:'escenario local, sin verificar despliegue ni capacidad real',
    processes,overlap,peak,
    poolPerProcess:Number(pools[0].value),
    apiPoolConnections:peak*Number(pools[0].value),
    concurrentReports:peak*reportLimits.readsPerProcess,
    concurrentReportsPerActor:peak*reportLimits.readsPerActor,
    concurrentExportsPerActor:peak*reportLimits.exportsPerActor,
    exportsPerActorAcrossLocalWindows:peak*reportLimits.exportsPerWindow,
    windowSeconds:reportLimits.exportWindowMs/1000,
    sharedCounters:false,
    coordinationReview:peak>1,
  };
}
module.exports={project};
if(require.main===module){
  try{
    const args=process.argv.slice(2);
    if(!args.length||args.length>2||args.some(v=>!/^(0|[1-9][0-9]*)$/.test(v)))throw Error();
    const blueprint=load(readFileSync(require.resolve('../render.yaml'),'utf8'));
    console.log(JSON.stringify(project(blueprint,...args.map(Number)),null,2));
  }catch{
    console.error('Revise render.yaml y use node scripts/check-report-capacity.cjs PROCESOS [ADICIONALES_DURANTE_DESPLIEGUE]');
    process.exitCode=1;
  }
}
