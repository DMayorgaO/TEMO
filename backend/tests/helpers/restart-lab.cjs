// Synthetic fixtures only. Each invocation starts without the prior process's state.
const fs=require('node:fs');
const path=require('node:path');
const {randomBytes,createHash}=require('node:crypto');
const {spawnSync}=require('node:child_process');
const {append,recover}=require('./confirmation-log.cjs');

function lab(t){
  const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'seg04k-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  for(const name of ['data','keys','pins','witness'])fs.mkdirSync(path.join(root,name),{mode:0o700});
  function run(request){
    const result=spawnSync(process.execPath,[__filename],{
      cwd:root,input:JSON.stringify(request),encoding:'utf8',timeout:30000,
      env:{SystemRoot:process.env.SystemRoot},windowsHide:true
    });
    if(result.error)throw result.error;
    if(result.status===77)throw Error('INTERRUPTED');
    if(result.status!==0)throw Error('EVIDENCE_UNAVAILABLE');
    return JSON.parse(result.stdout);
  }
  run({init:true});
  return {root,run};
}

const write=(file,value)=>fs.writeFileSync(file,value,{flag:'wx',flush:true,mode:0o600});
const hash=value=>createHash('sha256').update(value).digest('hex');
async function worker({init,events,interrupt,restored}){
  if(!/^seg04k-[a-zA-Z0-9]+$/.test(path.basename(process.cwd())))throw Error();
  if(init){
    write('keys/key',randomBytes(32));
    return true;
  }
  const key=fs.readFileSync('keys/key');
  try{
    const n=fs.readdirSync('pins').length;
    if(key.length!==32 || fs.readdirSync('data').length!==n ||
      fs.readdirSync('witness').length!==2*n)throw Error();
    const pins=[];
    for(let i=0;i<n;i++){
      const pin=fs.readFileSync('pins/'+i,'utf8');
      if(!/^[a-f0-9]{64}$/.test(pin) || fs.readFileSync('witness/start'+i,'utf8')!==String(i)
        || fs.readFileSync('witness/end'+i,'utf8')!==hash(i+':'+pin)
        || hash(fs.readFileSync('data/'+i))!==pin)throw Error();
      pins.push(pin);
    }
    if(events){
      for(const event of events){
        const i=pins.length;
        write('witness/start'+i,String(i));
        append('data',key,pins,event);
        if(interrupt==='data')process.exit(77);
        write('pins/'+i,pins[i]);
        if(interrupt==='pin')process.exit(77);
        write('witness/end'+i,hash(i+':'+pins[i]));
        if(interrupt==='ack')process.exit(77);
      }
      return true;
    }
    const {rows,unresolved}=recover('data',key,pins);
    const summary={count:rows.length,unresolved};
    if(restored){
      if(unresolved.length)throw Error();
      const {reconcileTransfers}=await import('../../../scripts/lib/recovery-targets.mjs');
      summary.restored=restored.length;
      summary.issues=reconcileTransfers(rows,restored);
    }
    return summary;
  }finally{key.fill(0);}
}
if(require.main===module){
  worker(JSON.parse(fs.readFileSync(0,'utf8'))).then(value=>process.stdout.write(JSON.stringify(value)),
    ()=>{process.exitCode=1;});
}
module.exports=lab;
