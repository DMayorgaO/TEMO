const {randomUUID}=require('node:crypto');
const {DatabaseService}=require('../../dist/modules/database/database.service');
const {financialRequest}=require('../../dist/common/financial-request');
const url='postgresql://temo_preview@127.0.0.1:55433/temo_preview';
function database(){
 const values={DATABASE_URL:url,APP_ENV:'development',DATABASE_POOL_MAX:1,DATABASE_STATEMENT_TIMEOUT_MS:10000};
 return new DatabaseService({get:(k,d)=>values[k]??d});
}
async function invoke(db,{schema,actor,operation,requestId,amount=10},phase){
 if(!/^qa_interrupt_[a-f0-9]{32}$/.test(schema))throw Error('Invalid fixture');
 const result=await db.transaction(async client=>{
  const scoped={query:(sql,args)=>client.query(sql.replaceAll('temo.',schema+'.'),args)};
  const receipt=await financialRequest(scoped,{actor,operation,requestId,payload:{amount},roles:['CAJERO']},async()=>{
   const id=randomUUID();
   await client.query('insert into '+schema+'.effects values($1,$2,$3)',[requestId,id,amount]);
   await client.query('insert into '+schema+'.audit values($1,$2)',[requestId,id]);
   return {id,amount};
  },async()=>{if(phase==='forbidden')throw Error('scope denied');});
  if(phase==='before')process.exit(71);
  return receipt;
 });
 if(phase==='after')process.exit(72);
 return result;
}
if(require.main===module){
 const [phase,data]=process.argv.slice(2);
 invoke(database(),JSON.parse(data),phase).then(()=>process.exit(1),()=>process.exit(2));
}
module.exports={database,invoke};
