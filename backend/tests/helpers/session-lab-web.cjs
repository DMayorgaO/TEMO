// SEG-10F. Disposable adapter only. No HTTP listener.
const {createHmac,timingSafeEqual}=require('node:crypto');
const {ForbiddenException}=require('@nestjs/common');
const {TOTP}=require('otpauth');
const {MfaSecretVault}=require('../../dist/modules/auth/mfa-secret-vault');
const name='__Host-temo-lab';
const origin='https://web.temo.test';
const deny=()=>{throw new ForbiddenException('Solicitud no autorizada');};
const cookie=(token,seconds)=>name+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+seconds;

function web(db,auth,digest,key,secret){
  const vault=new MfaSecretVault(key);
  const csrf=token=>createHmac('sha256',secret).update('csrf-lab-v1\0').update(token).digest('hex');
  const issue=async token=>{
    await auth.validateAccessToken(token);
    return cookie(token,auth.verifyToken(token).exp-Math.floor(Date.now()/1000));
  };
  function read({headers:h,method},expected){
    if(method!==expected||h.origin!==origin||'authorization' in h||typeof h.cookie!=='string')deny();
    const entries=h.cookie.split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'='));
    if(entries.length!==1)deny();
    return entries[0].slice(name.length+1);
  }
  async function verify(c,user,code){
    // Same replay counter and lockout as login. Never issue a second session.
    const {rows:[row]}=await c.query(`select secreto_cifrado,ultimo_paso,
      coalesce(bloqueado_hasta>clock_timestamp(),false) blocked from temo.usuario_mfa
      where id_usuario=$1 for update`,[user.id]);
    if(!row||row.blocked)deny();
    const now=Date.now();
    const delta=new TOTP({secret:vault.decrypt(user.id,row.secreto_cifrado)})
      .validate({token:code,timestamp:now,window:1});
    const step=Math.floor(now/30000)+(delta??0);
    const valid=delta!==null&&step>Number(row.ultimo_paso);
    if(valid)await c.query('update temo.usuario_mfa set ultimo_paso=$2,intentos_fallidos=0,bloqueado_hasta=null where id_usuario=$1',[user.id,step]);
    else await c.query(`update temo.usuario_mfa set
      intentos_fallidos=case when bloqueado_hasta<=clock_timestamp() then 1 else intentos_fallidos+1 end,
      bloqueado_hasta=case when (case when bloqueado_hasta<=clock_timestamp() then 1 else intentos_fallidos+1 end)>=5
        then clock_timestamp()+interval '15 minutes' else null end where id_usuario=$1`,[user.id]);
    await c.query(`insert into temo.bitacora(id_usuario,accion,tabla,id_registro,datos_nuevos)
      values($1,'ACTUALIZAR','usuarios',$1,jsonb_build_object('evento',$2::text))`,
      [user.id,valid?'REAUTENTICACION_OK':'REAUTENTICACION_FALLIDA']);
    return valid;
  }
  const close=require('./session-lab-close.cjs').makeClosure(db,auth,digest,verify);
  return {issue,async bootstrap(request){
    const token=read(request,'GET');
    await auth.validateAccessToken(token);
    return csrf(token);
  },async submit(request,body,code){
    const token=read(request,'POST'),h=request.headers,proof=h['x-temo-csrf'];
    if(h['content-type']!=='application/json'||typeof proof!=='string'||!/^[a-f0-9]{64}$/.test(proof)||
      !timingSafeEqual(Buffer.from(proof),Buffer.from(csrf(token))))deny();
    if(body?.action!=='SELF'&&(typeof code!=='string'||!/^\d{6}$/.test(code)))deny();
    const result=await close(token,body,code);
    return body.action==='SELF'?{...result,clear:cookie('',0)}:result;
  }};
}
module.exports={web,cookie,origin};
