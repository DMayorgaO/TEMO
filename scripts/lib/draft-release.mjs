import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';

// Only this reviewed group can be executed inside the shared transaction.
// Earlier files include transaction control and enum changes with different rules.
const reviewed = new Map([
  ['057_batch_drafts.sql','1beacd682daea63a3e58d2bf15860f59424b07799779ee45f1eea36e09e9be82'],
  ['058_transfer_drafts.sql','f211368a47fdab38beb02039624470d7150dc10edf99211dc2dea7065a83b3d0'],
  ['059_edit_drafts.sql','b1e956fb19e486083fa6114d93d359da42db1f9048d60b9a275ef40a771a6f94'],
  ['060_payment_drafts.sql','cfbf20f52f38c1c57918c6f44d25ca968a03f2b2c571211943384abf0751f5ea'],
]);
const hash = value => createHash('sha256').update(value).digest('hex');
export const draftFiles = Object.freeze([...reviewed.keys()]);

export function checkDraftFiles(files) {
  const group = files.filter(name => /^(05[789]|060)_/.test(name));
  if (JSON.stringify(group) !== JSON.stringify(draftFiles)) throw Error('DRAFT_RELEASE_FILES');
}

async function verifyObjects(client) {
  const {rows:[row]} = await client.query(`
    select pg_get_functiondef('temo.descartar_borradores_lote()'::regprocedure) definition,
      exists(select 1 from pg_attribute where attrelid='temo.borradores_lote'::regclass
        and attname='clase' and attnotnull and not attisdropped) as has_class,
      exists(select 1 from pg_index where indexrelid='temo.borrador_activo_turno'::regclass
        and indrelid='temo.borradores_lote'::regclass and indisunique and indisvalid
        and indnkeyatts=3 and indpred is not null) as has_index,
      exists(select 1 from pg_constraint where conrelid='temo.borradores_lote'::regclass
        and conname='borradores_lote_clase_check' and convalidated
        and position('^(EDIT|PAY):[a-f0-9]{64}$' in pg_get_constraintdef(oid))>0) as has_payments,
      (select count(*) from (values
        ('borrar_lotes_revocados','temo.usuarios',17),
        ('borrar_lote_confirmado','temo.solicitudes_financieras',5),
        ('borrar_transferencia_confirmada','temo.solicitudes_financieras',5),
        ('borrar_edicion_confirmada','temo.solicitudes_financieras',5),
        ('borrar_liquidacion_confirmada','temo.solicitudes_financieras',5)
      ) e(name,relation,kind) join pg_trigger t on t.tgname=e.name and t.tgrelid=e.relation::regclass
      where t.tgfoid='temo.descartar_borradores_lote()'::regprocedure and t.tgtype=e.kind
        and t.tgqual is not null and t.tgenabled in ('O','A') and not t.tgisinternal)::int triggers`);
  const profile = JSON.parse(await readFile(new URL('../../backend/security/api-sql-profile-057.json',import.meta.url),'utf8'));
  if (!row.has_class || !row.has_index || !row.has_payments || row.triggers !== 5 ||
      hash(row.definition) !== profile.functions[0].definitionSha256) throw Error('DRAFT_RELEASE_OBJECTS');
}

export async function applyDraftRelease(client) {
  const entries = await Promise.all(draftFiles.map(async file => {
    const sql = await readFile(new URL('../../database/init/'+file,import.meta.url),'utf8');
    const digest = hash(sql);
    if (digest !== reviewed.get(file)) throw Error('DRAFT_RELEASE_SOURCE '+file);
    return [file,sql,digest];
  }));
  await client.query('BEGIN');
  let committing = false;
  try {
    await client.query("SET LOCAL lock_timeout = '10s'");
    await client.query("SELECT pg_advisory_xact_lock(hashtext('temo-cloud-migrations'))");
    await client.query('LOCK TABLE public.temo_migrations_cloud IN SHARE ROW EXCLUSIVE MODE');
    const history = async () => (await client.query(
      "SELECT archivo,sha256 FROM public.temo_migrations_cloud WHERE archivo ~ '^(05[789]|060)_'")).rows;
    const complete = rows => rows.length === entries.length &&
      entries.every(([file,,digest])=>rows.some(r=>r.archivo===file && r.sha256===digest));
    const rows = await history();
    const applied = rows.length === entries.length;
    if (rows.length && !complete(rows)) throw Error('DRAFT_RELEASE_HISTORY');
    if (!applied) {
      const {rows:[state]} = await client.query(`select
        to_regclass('temo.borradores_lote') is not null or
        to_regprocedure('temo.descartar_borradores_lote()') is not null or
        to_regclass('temo.borrador_activo_turno') is not null as partial`);
      if (state.partial) throw Error('DRAFT_RELEASE_PARTIAL');
      for (const [file,sql,digest] of entries) {
        await client.query(sql);
        const result = await client.query(
          'INSERT INTO public.temo_migrations_cloud (archivo, sha256) VALUES ($1,$2) RETURNING archivo,sha256',
          [file,digest]);
        if (result.rowCount !== 1 || result.rows[0].archivo !== file || result.rows[0].sha256 !== digest)
          throw Error('DRAFT_RELEASE_RECEIPT');
      }
    }
    if (!complete(await history())) throw Error('DRAFT_RELEASE_HISTORY');
    await verifyObjects(client);
    committing = true;
    const result = await client.query('COMMIT');
    if (result.command !== 'COMMIT') throw Error('COMMIT_NOT_CONFIRMED');
    return applied ? 'VERIFICADAS' : 'APLICADAS';
  } catch (error) {
    if (committing) throw Error('057-060: resultado incierto. Verificar esquema e historial antes de continuar.',{cause:error});
    await client.query('ROLLBACK').catch(()=>undefined);
    throw error;
  }
}
