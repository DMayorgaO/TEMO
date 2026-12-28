import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { ServiceUnavailableException } from '@nestjs/common';
import type { PoolClient } from 'pg';

export function draftBinding(kind:string, user:string, role:string, version:number, shift:string, request:string) {
  return Buffer.from(JSON.stringify([kind, user, role, version, shift, request]));
}

type Saved = {
  id_turno:string; id_solicitud:string; clase:string; revision:string;
  contenido:Buffer; creado:string; actualizado:string; vence:string;
};

// Called only after consuming a valid administrator recovery code under the user lock.
// Preserve the original authenticated payload (including its issue time) byte for byte.
function rebind(row:Saved, user:string, version:number, key:Buffer) {
  const kind=row.clase==='TRANSFERENCIA'?'TEMO:transfer:v1':row.clase;
  if(row.clase!=='TRANSFERENCIA'&&!/^(EDIT|PAY):[a-f0-9]{64}$/.test(kind))
    throw new ServiceUnavailableException('Clase de borrador no disponible.');
  const aad=(v:number)=>draftBinding(kind,user,'JEFA',v,row.id_turno,row.id_solicitud);
  const sealed=row.contenido;
  const decipher=createDecipheriv('aes-256-gcm',key,sealed.subarray(0,12));
  decipher.setAAD(aad(version));
  decipher.setAuthTag(sealed.subarray(-16));
  const plain=decipher.update(sealed.subarray(12,-16));
  try {
    decipher.final();
    const iv=randomBytes(12);
    const cipher=createCipheriv('aes-256-gcm',key,iv);
    cipher.setAAD(aad(version+1));
    return Buffer.concat([iv,cipher.update(plain),cipher.final(),cipher.getAuthTag()]);
  } finally { plain.fill(0); }
}

export async function rotateRecoveredSession(client:PoolClient,user:string,version:number,key?:string) {
  const exists=(await client.query("select to_regclass('temo.borradores_lote') is not null as present")).rows[0].present;
  const rows=exists?(await client.query<Saved>(`select id_turno,id_solicitud,clase,revision,contenido,
      creado::text,actualizado::text,vence::text from temo.borradores_lote
      where id_usuario=$1 and version_sesion=$2 and contenido is not null and vence>clock_timestamp()
      order by id_solicitud for update`,[user,version])).rows:[];
  // The normal revocation trigger purges the old version. Restore only authenticated
  // active drafts in the same transaction. Never carry them over on an ordinary logout.
  const changed=await client.query(`update temo.usuarios set version_sesion=version_sesion+1
    where id_usuario=$1 and version_sesion=$2`,[user,version]);
  if(changed.rowCount!==1)throw new ServiceUnavailableException('La cuenta ha cambiado.');
  for(const row of rows){
    let encrypted:Buffer;
    try {
      if(!key||!/^[a-f0-9]{64}$/.test(key))throw Error();
      encrypted=rebind(row,user,version,Buffer.from(key,'hex'));
    }catch{
      throw new ServiceUnavailableException('No se pudieron conservar los borradores. La recuperación no se completó.');
    }
    await client.query(`insert into temo.borradores_lote
      (id_usuario,id_turno,id_solicitud,version_sesion,revision,contenido,clase,creado,actualizado,vence)
      select $1,$2,$3,$4,$5,$6,$7,$8,$9,$10 where $10::timestamptz>clock_timestamp()`,
      [user,row.id_turno,row.id_solicitud,version+1,row.revision,encrypted,row.clase,row.creado,row.actualizado,row.vence]);
  }
}
