// Test-only adapter to the compiled TEMO login. Never import from src.
const {createHash,randomBytes,createHmac}=require('node:crypto');
const {UnauthorizedException}=require('@nestjs/common');
const {AuthService}=require('../../dist/modules/auth/auth.service');
const {MfaService}=require('../../dist/modules/auth/mfa.service');
const {bindVerifiedSessionExpiry}=require('../../dist/common/session-operation-scope');
const digest=sid=>createHash('sha256').update(sid).digest();
const denied=()=>new UnauthorizedException('Sesión no vigente.');
const lifetime=13*3600;

function sessionLab(db,secret,mfaKey){
  if(!/^[a-f0-9]{96}$/.test(secret))throw Error('Missing disposable key');
  // Separate signing domain: the legacy validator must not accept this credential.
  const settings={AUTH_SECRET:createHmac('sha256',secret).update('TEMO-session-lab-v1').digest('hex'),
    BATCH_DRAFT_KEY:createHmac('sha256',secret).update('incident-drafts').digest('hex'),AUTH_TOKEN_HOURS:'13',MFA_ENCRYPTION_KEY:mfaKey,APP_ENV:'development'};
  const config={get:(key,fallback)=>settings[key]??fallback};
  class LabAuth extends AuthService {
    async completeLogin(user,ip,agent){
      const claims=await db.transaction(async client=>{
        // Run the original locks, access update, attempt and mandatory audit
        // on this same connection. Suppress legacy token creation entirely.
        const scoped=new AuthService({transaction:work=>work(client)},config,this.mfa);
        scoped.issueToken=()=>undefined;
        await scoped.completeLogin(user,ip,agent);
        const sid=randomBytes(32).toString('base64url');
        const iat=Math.floor(Date.now()/1000),exp=iat+lifetime;
        const mfa=user.roleCode==='JEFA';
        const inserted=await client.query(`insert into session_lab.sessions
          (fingerprint,user_id,role_id,role_code,version,mfa,basic,issued_at,expires_at,environment)
          select $1,u.id_usuario,u.id_rol,r.codigo,u.version_sesion,$2,u.debe_cambiar_contrasena,to_timestamp($3),to_timestamp($4),$10
          from temo.usuarios u join temo.roles r using(id_rol)
          where u.id_usuario=$5 and u.id_rol=$6 and u.version_sesion=$7 and r.codigo=$8
          and u.estado='ACTIVO' and r.estado='ACTIVO' and u.debe_cambiar_contrasena=$9
          and to_timestamp($3)<=clock_timestamp()+interval '30 seconds' and to_timestamp($4)>clock_timestamp()`,
          [digest(sid),mfa,iat,exp,user.id,user.roleId,user.sessionVersion,user.roleCode,user.mustChangePassword,require('./session-lab-inventory.cjs').family(agent)]);
        if(inserted.rowCount!==1)throw denied();
        return {sub:user.id,username:user.username,version:user.sessionVersion,iat,exp,sid,mfa};
      });
      if(claims.exp<=Math.floor(Date.now()/1000))throw denied();
      return {token:this.signToken(claims),expiresIn:lifetime,user};
    }

    async validateAccessToken(token,reader=db){
      if(typeof token!=='string')throw denied();
      const p=this.verifyToken(token);
      if(typeof p.sid!=='string'||!/^[-_A-Za-z0-9]{43}$/.test(p.sid)||
        typeof p.mfa!=='boolean'||p.exp-p.iat!==lifetime)throw denied();
      const {rows}=await reader.query(`select u.id_usuario id,u.id_rol role_id,r.codigo role_code,r.nombre role_name,
        u.nombre_completo full_name,u.usuario username,u.debe_cambiar_contrasena must_change_password,
        u.version_sesion session_version,null::text profile_photo,
        array(select perm.codigo from temo.roles_permisos rp join temo.permisos perm using(id_permiso)
          where rp.id_rol=u.id_rol and perm.estado='ACTIVO' order by perm.codigo) permission_codes
        from session_lab.sessions s join temo.usuarios u on u.id_usuario=s.user_id
        join temo.roles r on r.id_rol=u.id_rol and r.id_rol=s.role_id and r.codigo=s.role_code
        where s.fingerprint=$1 and s.user_id=$2 and u.usuario=$3 and s.version=$4 and u.version_sesion=s.version
        and s.basic=u.debe_cambiar_contrasena and s.mfa=$5 and s.issued_at=to_timestamp($6)
        and s.expires_at=to_timestamp($7) and s.expires_at>clock_timestamp() and s.revoked_at is null
        and u.estado='ACTIVO' and r.estado='ACTIVO'
        and (r.codigo<>'JEFA' or (s.mfa and exists(select 1 from temo.usuario_mfa f where f.id_usuario=u.id_usuario)))`,
        [digest(p.sid),p.sub,p.username,p.version,p.mfa,p.iat,p.exp]);
      if(rows.length!==1||p.exp<=Math.floor(Date.now()/1000))throw denied();
      bindVerifiedSessionExpiry(p.exp);
      return this.buildAuthenticatedUser(rows[0]);
    }
  }
  const auth=new LabAuth(db,config,new MfaService(db,config));
  return Object.freeze({login:auth.login.bind(auth),verifyMfa:auth.verifyMfa.bind(auth),
    validate:token=>auth.validateAccessToken(token),
    web:require('./session-lab-web.cjs').web(db,auth,digest,mfaKey,secret),
    inventory:require('./session-lab-inventory.cjs').inventory(db,auth,digest),
    operations:key=>require('./session-lab-operations.cjs').operations(db,auth,digest,key),
    close:require('./session-lab-close.cjs').makeClosure(db,auth,digest)});
}
module.exports={sessionLab};
