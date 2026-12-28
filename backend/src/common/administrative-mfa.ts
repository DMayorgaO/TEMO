import { ForbiddenException } from '@nestjs/common';
import { PoolClient } from 'pg';

// Call only after locking and revalidating the current user/role/version.
// A separate statement observes enrollment after an identity-lock wait.
export async function lockAdministrativeMfa(client: PoolClient, actor: { id: string; roleCode: string }) {
  if (actor.roleCode !== 'JEFA') return;
  const current = await client.query(`select 1 from temo.usuario_mfa
    where id_usuario=$1 for share`, [actor.id]);
  if (current.rowCount !== 1) throw new ForbiddenException('Su acceso administrativo cambio. Inicie sesion nuevamente.');
}
