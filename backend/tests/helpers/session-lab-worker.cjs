const {sessionLab}=require('./session-lab.cjs');
const {DatabaseService}=require('../../dist/modules/database/database.service');
if(process.send)process.once('message',async({role,key,shared,mfaKey,tokens})=>{
  if(!/^temo_profile_test_[a-f0-9]{32}$/.test(role)||!/^[a-f0-9]{64}$/.test(key))process.exit(1);
  const db=new DatabaseService({get:(k,d)=>({APP_ENV:'development',DATABASE_URL:'postgresql://'+role+':'+key+'@127.0.0.1:55439/temo_preview',DATABASE_POOL_MAX:1}[k]??d)});
  try{
    const auth=sessionLab(db,shared,mfaKey),results=[];
    for(const token of tokens){
      try{await auth.validate(token);results.push(true);}
      catch(e){if(e.getStatus?.()!==401)throw e;results.push(false);}
    }
    process.send(results);
  }catch{process.exitCode=1;}
  finally{await db.onModuleDestroy();process.disconnect();}
});
