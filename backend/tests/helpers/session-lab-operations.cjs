// SEG-10D. Standalone adapter for the disposable lab, never imported by the API.
const {UnauthorizedException,ForbiddenException}=require('@nestjs/common');
const {runSessionOperationScope}=require('../../dist/common/session-operation-scope');
const {validateFinancialActor}=require('../../dist/common/financial-request');
const {TransfersService}=require('../../dist/modules/transfers/transfers.service');
const {TransfersController}=require('../../dist/modules/transfers/transfers.controller');
const {ShiftsService}=require('../../dist/modules/shifts/shifts.service');
const {BatchDraftStore}=require('../../dist/modules/transactions/batch-draft-store');

function operations(db,auth,digest,draftKey){
  // Only this factory owns the adapters. No actor, version or SQL comes from a request.
  function run(token,work,delivery=false){
    return runSessionOperationScope(async()=>{
      const actor=await auth.validateAccessToken(token);
      if(actor.mustChangePassword)throw new ForbiddenException();
      const fingerprint=digest(auth.verifyToken(token).sid);
      const scoped={
        query:(sql,args)=>db.query(sql,args),
        transaction:task=>db.transaction(async client=>{
          // Match the identity administration lock, then user, role, MFA and session.
          await client.query('select pg_advisory_xact_lock_shared(741260810)');
          await validateFinancialActor(client,actor,['CAJERO','TRANSFERISTA','JEFA']);
          const pinned=await client.query(`select public_id from session_lab.sessions
            where user_id=$1 and fingerprint=$2 for share`,[actor.id,fingerprint]);
          if(!pinned.rowCount)throw new UnauthorizedException();
          await auth.validateAccessToken(token,client);
          const result=await task(client);
          await auth.validateAccessToken(token,client);
          return result;
        })
      };
      const result=await work(scoped,actor);
      // An already committed export event cannot grant future access to its rows.
      if(delivery)await auth.validateAccessToken(token);
      return result;
    });
  }
  const transfers=database=>new TransfersController(new TransfersService(database));
  const drafts=database=>new BatchDraftStore(database,draftKey,true);
  return Object.freeze({
    transfer:(token,body)=>run(token,(database,user)=>transfers(database).create(body,{user})),
    detail:(token,id)=>run(token,(database,user)=>transfers(database).detail(id,{user}),true),
    exportShifts:(token,body)=>run(token,(database,user)=>new ShiftsService(database).exportRows(body,{user}),true),
    save:(token,input)=>run(token,(database,user)=>drafts(database).save(user,input)),
    load:(token,shift)=>run(token,(database,user)=>drafts(database).load(user,shift),true),
    discard:(token,input)=>run(token,(database,user)=>drafts(database).discard(user,input)),
  });
}
module.exports={operations};
