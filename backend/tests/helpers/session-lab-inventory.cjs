const {ForbiddenException}=require('@nestjs/common');
const {runSessionOperationScope}=require('../../dist/common/session-operation-scope');
function family(agent){
  const a=String(agent).slice(0,512);
  const browser=/Edg\//.test(a)?'Edge':/Chrome\//.test(a)?'Chrome':/Firefox\//.test(a)?'Firefox':/Safari\//.test(a)?'Safari':'Desconocido';
  const os=/Windows/.test(a)?'Windows':/Android/.test(a)?'Android':/iPhone|iPad/.test(a)?'iOS':/Macintosh/.test(a)?'macOS':/Linux/.test(a)?'Linux':'Desconocido';
  return browser+' / '+os;
}
function inventory(db,auth,digest){
  let errors=0;
  const identify=token=>digest(auth.verifyToken(token).sid);
  function run(token,work){
    return runSessionOperationScope(async()=>{
      const user=await auth.validateAccessToken(token);
      if(user.mustChangePassword)throw new ForbiddenException();
      const result=await db.transaction(async c=>{
        await c.query('select pg_advisory_xact_lock_shared(741260810)');
        await auth.validateAccessToken(token,c);
        const {rows:[me]}=await c.query('select public_id,ordinal from session_lab.sessions where fingerprint=$1',[identify(token)]);
        const data=await work(c,user,me);
        await auth.validateAccessToken(token,c);
        return data;
      });
      await auth.validateAccessToken(token);
      return result;
    });
  }
  return {
    list:(token,target)=>run(token,async(c,user,me)=>{
      if(user.roleCode!=='JEFA')throw new ForbiddenException();
      return (await c.query(`select public_id, left(public_id::text,8) alias,environment,issued_at,
        date_bin('5 minutes',coalesce(seen,issued_at),timestamptz '2000-01-01 UTC') last_seen,
        expires_at,public_id=$2 own from session_lab.active where user_id=$1 order by ordinal desc`,[target,me.public_id])).rows;
    }),
    poll:token=>run(token,async(c,user,me)=>{
      const args=[user.id,me.ordinal,me.public_id];
      const notices=await c.query(`with claimed as (
        insert into session_lab.notices(recipient,event)
        select $3,s.public_id from session_lab.sessions s where s.user_id=$1 and s.ordinal>$2
        and not exists(select 1 from session_lab.notices n where n.recipient=$3 and n.event=s.public_id)
        order by s.ordinal limit 20 on conflict do nothing returning event)
        select environment,issued_at from claimed join session_lab.sessions on public_id=event order by ordinal`,args);
      const prior=await c.query(`select environment,issued_at from session_lab.sessions where user_id=$1 and ordinal<$2
        and least(expires_at,revoked_at)>clock_timestamp()-interval '7 days' order by ordinal desc limit 1`,args.slice(0,2));
      return {notices:notices.rows,previous:prior.rows[0]??null};
    }),
    // Auxiliary only. Schedule independently of financial requests.
    touch:async token=>{
      await auth.validateAccessToken(token);
      try{return await db.transaction(async c=>{
        await c.query("set local lock_timeout='100ms'");
        return (await c.query(`update session_lab.sessions set seen=clock_timestamp()
          where fingerprint=$1 and revoked_at is null and expires_at>clock_timestamp()
          and (seen is null or seen<=clock_timestamp()-interval '5 minutes')`,[identify(token)])).rowCount;
      });}catch{errors++;return 0;}
    },
    errors:()=>errors
  };
}
function maintenance(client){
  let errors=0;
  return {errors:()=>errors,async clean(){
    if(Number(client.connectionParameters?.port)!==55439)throw Error('Disposable only');
    try{return (await client.query(`with batch as (
      select public_id from session_lab.sessions where not hold
      and least(expires_at,revoked_at)<clock_timestamp()-interval '7 days'
      order by least(expires_at,revoked_at) limit 100 for update skip locked)
      delete from session_lab.sessions using batch where sessions.public_id=batch.public_id`)).rowCount;}
    catch(error){errors++;throw error;}
  }};
}
module.exports={family,inventory,maintenance};
