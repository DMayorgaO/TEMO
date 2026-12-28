// Isolated lab only. No HTTP handler or production module imports this adapter.
const {z}=require('zod');
const {BadRequestException,ConflictException,ForbiddenException,NotFoundException,UnauthorizedException}=require('@nestjs/common');
const {runSessionOperationScope}=require('../../dist/common/session-operation-scope');
const {lockAdministrativeMfa}=require('../../dist/common/administrative-mfa');
const uuid=z.string().uuid().transform(v=>v.toLowerCase());
const input=z.discriminatedUnion('action',[
  z.object({action:z.literal('SELF'),requestId:uuid}).strict(),
  z.object({action:z.literal('ONE'),requestId:uuid,confirmed:z.literal(true),targetId:uuid,sessionId:uuid}).strict(),
  z.object({action:z.literal('ALL'),requestId:uuid,confirmed:z.literal(true),targetId:uuid}).strict(),
]);
const unavailable=()=>new NotFoundException('Destino no disponible.');
function authorize(user,action){
  if(action!=='SELF'&&(user.roleCode!=='JEFA'||user.mustChangePassword))throw new ForbiddenException();
}
function makeClosure(db,auth,digest,verify){
  return async(token,body,code)=>runSessionOperationScope(async()=>{
    const actor=await auth.validateAccessToken(token);
    const parsed=input.safeParse(body);
    if(!parsed.success)throw new BadRequestException('Solicitud de cierre inválida.');
    const {action,requestId}=parsed.data;
    authorize(actor,action);
    const target=action==='SELF'?actor.id:parsed.data.targetId;
    const fingerprint=digest(auth.verifyToken(token).sid);
    const result=await db.transaction(async c=>{
      // Same ordering as login and account administration. Read again after waiting.
      await c.query('select pg_advisory_xact_lock(741260810)');
      const owners=await c.query(`select id_usuario from temo.usuarios
        where id_usuario=any($1::uuid[]) order by id_usuario for update`,[[actor.id,target]]);
      await c.query('select id_rol from temo.roles where id_rol=$1 for share',[actor.roleId]);
      await lockAdministrativeMfa(c,actor);
      const locked=await c.query(`select public_id from session_lab.sessions
        where user_id=$1 and fingerprint=$2 for update`,[actor.id,fingerprint]);
      if(!locked.rowCount)throw new UnauthorizedException();
      const user=await auth.validateAccessToken(token,c);
      authorize(user,action);
      if(!owners.rows.some(r=>r.id_usuario===target))throw unavailable();
      const session=action==='SELF'?locked.rows[0].public_id:parsed.data.sessionId??null;
      if(verify&&action!=='SELF'&&!await verify(c,user,code))return null;
      const previous=(await c.query(`select action,target_id,target_session,affected from session_lab.closures
        where actor_id=$1 and request_id=$2`,[user.id,requestId])).rows[0];
      if(previous){
        if(previous.action!==action||previous.target_id!==target||previous.target_session!==session)
          throw new ConflictException('La referencia corresponde a otro cierre.');
        return {success:true,affected:previous.affected};
      }
      if(session){
        const match=await c.query('select public_id from session_lab.sessions where user_id=$1 and public_id=$2 for update',[target,session]);
        if(!match.rowCount)throw unavailable();
      }
      // Recheck after the destination lock and before any effect.
      await auth.validateAccessToken(token,c);
      const changed=await c.query(`update session_lab.sessions s set revoked_at=clock_timestamp()
        from temo.usuarios u where u.id_usuario=$1 and s.user_id=u.id_usuario
        and s.version=u.version_sesion and s.revoked_at is null and s.expires_at>clock_timestamp()
        and ($2::uuid is null or s.public_id=$2)`,[target,session]);
      if(action==='ALL'){
        await c.query('update temo.usuarios set version_sesion=version_sesion+1,fecha_modificacion=clock_timestamp() where id_usuario=$1',[target]);
      }
      if(changed.rowCount||action==='ALL'){
        // Do not invalidate newly issued challenges during a duplicate close.
        await c.query('update temo.recuperaciones_contrasena set consumido_en=clock_timestamp() where id_usuario=$1 and consumido_en is null',[target]);
        await c.query('update temo.desafios_mfa set consumido_en=clock_timestamp() where id_usuario=$1 and consumido_en is null',[target]);
        await c.query(`insert into temo.bitacora(id_usuario,accion,tabla,id_registro,datos_nuevos)
          values($1,'CERRAR_SESION','usuarios',$2,$3::jsonb)`,
          [user.id,target,JSON.stringify({evento:'CIERRE_SESION',motivo:action,referencia:requestId,sesion:session,cantidad:changed.rowCount})]);
      }
      await c.query(`insert into session_lab.closures(actor_id,request_id,target_id,target_session,action,affected)
        values($1,$2,$3,$4,$5,$6)`,[user.id,requestId,target,session,action,changed.rowCount]);
      return {success:true,affected:changed.rowCount};
    });
    // Commit failed-attempt counters and audit before reporting rejection.
    if(!result)throw new ForbiddenException();
    return result;
  });
}
module.exports={makeClosure};
