// Local declarations and human attestations only. Never connect to provider APIs.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import yaml from 'js-yaml';

const providers=['correo','registrador','github','render','supabase','cloudflare','resend'];
const checks=['titular','mfa','miembros','accesosTecnicos','recuperacion','rotacion'];
const controls=providers.flatMap(provider=>checks.map(check=>provider+'.'+check));
export function newReview(){
  return Object.fromEntries(controls.map(id=>[id,{estado:'pendiente',fecha:null}]));
}
function exact(object,keys){
  return object&&typeof object==='object'&&!Array.isArray(object)&&Object.keys(object).length===keys.length&&
    keys.every(k=>Object.hasOwn(object,k));
}
export function summarize(review,day){
  if(!exact(review,controls))throw Error('Formato de revisión incorrecto.');
  const result={confirmado:0,pendiente:0,corregir:0,remaining:[]};
  for(const id of controls){
    const entry=review[id];
    if(!exact(entry,['estado','fecha'])||!['pendiente','confirmado','corregir'].includes(entry.estado))
      throw Error('Control no válido.');
    const date=entry.fecha;
    if(entry.estado==='pendiente'?date!==null:
      typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>day||
        !Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)
      throw Error('Fecha no válida.');
    result[entry.estado]++;
    if(entry.estado!=='confirmado')result.remaining.push(id);
  }
  return result;
}
const privateApi=['DATABASE_URL','DATABASE_SSL_CA_BASE64','MFA_ENCRYPTION_KEY','CORS_ORIGINS'];
const optionalApi=['BATCH_DRAFT_KEY','RESEND_API_KEY','PASSWORD_RESET_EMAIL_FROM'];
const api={APP_ENV:'production',DATABASE_SSL:'true',DATABASE_POOL_MAX:'5',AUTH_TOKEN_HOURS:'13'};
const web={VITE_APP_ENV:'production',VITE_API_URL:'https://api.miscelaneaolivera.com/api',VITE_SESSION_IDLE_MINUTES:'30'};
export function checkBlueprint(config){
  const fail=()=>{throw Error('Revise servicios y variables de render.yaml.');};
  if(!Array.isArray(config?.services)||config.services.length!==2||config.envVarGroups)fail();
  const declared=[];
  for(const [name,runtime,values] of [['temo-api','node',api],['temo-web','static',web]]){
    const service=config.services.find(s=>s.name===name);
    if(!service||service.type!=='web'||service.runtime!==runtime||service.branch!=='main'||
      service.autoDeploy!==true||!Array.isArray(service.envVars))fail();
    const keys=new Set();
    for(const field of service.envVars){
      const key=field?.key;
      if(typeof key!=='string'||keys.has(key))fail();
      keys.add(key);
      if(name==='temo-api'&&[...privateApi,...optionalApi].includes(key)){
        if(!exact(field,['key','sync'])||field.sync!==false)fail();
        declared.push(key);
      }else if(name==='temo-api'&&key==='AUTH_SECRET'){
        if(!exact(field,['key','generateValue'])||field.generateValue!==true)fail();
      }else{
        if(!exact(field,['key','value']))fail();
        if(key==='NODE_VERSION'){
          if(typeof field.value!=='string'||!/^\d+\.\d+\.\d+$/.test(field.value))fail();
        }else if(name==='temo-web'&&key==='VITE_BATCH_DRAFTS'){
          if(!['0','1'].includes(field.value))fail();
          if(field.value==='1')declared.push(key);
        }else if(!Object.hasOwn(values,key)||values[key]!==field.value)fail();
      }
    }
    const required=['NODE_VERSION',...Object.keys(values),...(name==='temo-api'?[...privateApi,'AUTH_SECRET']:[])];
    if(!required.every(k=>keys.has(k)))fail();
  }
  if(declared.includes('VITE_BATCH_DRAFTS')&&!declared.includes('BATCH_DRAFT_KEY'))fail();
  return {blueprint:'checked',dashboardNotInspected:true,optionalNotDeclared:optionalApi.filter(k=>!declared.includes(k))};
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{
    const mode=process.argv[2]??'--local';
    if(process.argv.length>3||!['--local','--init','--require-review'].includes(mode))throw Error();
    const report=checkBlueprint(yaml.load(readFileSync(new URL('../render.yaml',import.meta.url),'utf8')));
    const file=new URL('../tmp/provider-review.json',import.meta.url);
    if(mode==='--init')writeFileSync(file,JSON.stringify(newReview(),null,2)+'\n',{flag:'wx',mode:0o600});
    const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Managua'}).format(new Date());
    const review=summarize(existsSync(file)?JSON.parse(readFileSync(file,'utf8')):newReview(),day);
    console.log(JSON.stringify({...report,source:'local-only',review}));
    if(mode==='--require-review'&&review.remaining.length)process.exitCode=3;
  }catch{
    console.error('Revisión no aprobada. Compruebe el manifiesto y el formato local. --init nunca sobrescribe un registro existente.');
    process.exitCode=2;
  }
}
