const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Client } = require('pg');
const { CatalogsService } = require('../dist/modules/catalogs/catalogs.service');
const options = { connectionString: 'postgresql://temo_preview@127.0.0.1:55433/temo_preview', options: '-c search_path=temo,extensions,public' };
const denied = error => error.getStatus?.() === 403;
const fixture = async c => ({ ...(await c.query(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,contrasena_hash,debe_cambiar_contrasena)
  select id_rol,'Catalog MFA','Synthetic',$1,'not-a-login-credential',false from temo.roles where codigo='JEFA'
  returning id_usuario as id,version_sesion as "sessionVersion"`, ['catalog_mfa_' + randomUUID().replaceAll('-', '')])).rows[0], roleCode: 'JEFA' });
const enroll = (c, actor) => c.query("insert into temo.usuario_mfa(id_usuario,secreto_cifrado) values($1,'synthetic-not-otp')", [actor.id]);
const transaction = c => async work => {
  await c.query('savepoint attempt');
  try { const result = await work(c); await c.query('release savepoint attempt'); return result; }
  catch (error) { await c.query('rollback to savepoint attempt'); await c.query('release savepoint attempt'); throw error; }
};

test('preview: all catalog mutations require current administrative MFA and preserve state on rejection', { skip: !process.env.TEMO_TEST_PREVIEW }, async t => {
  const c = new Client(options); await c.connect(); await c.query('begin');
  try {
    if (process.env.TEMO_TEST_RESTRICTED_ROLE === '1') await require('./helpers/restricted-role.cjs').useRestrictedPreviewRole(c);
    const actor = await fixture(c), service = new CatalogsService({ transaction: transaction(c) });
    const snapshot = async () => ({
      actor: (await c.query('select version_sesion,contrasena_hash,debe_cambiar_contrasena from temo.usuarios where id_usuario=$1', [actor.id])).rows,
      audit: (await c.query('select count(*)::int n from temo.bitacora where id_usuario=$1', [actor.id])).rows,
      banks: (await c.query('select count(*)::int n from temo.entidades_bancarias')).rows,
    });
    for (const resource of ['users', 'roles', 'banks', 'branches', 'accounts', 'movements', 'commissions']) {
      await t.test(resource + ' rejects absent MFA before validation or mutation', async () => {
        const before = await snapshot();
        await assert.rejects(service.save(resource, undefined, { code: 'QAMFA', name: 'Synthetic' }, actor), denied);
        assert.deepEqual(await snapshot(), before);
      });
    }
    for (const [name, act] of [
      ['password reset', () => service.resetUserPassword(actor.id, 'TemporaryPassword123!', actor, '', '')],
      ['session revocation', () => service.revokeUserSessions(actor.id, actor)],
    ]) await t.test(name + ' rejects absent MFA', async () => {
      const before = await snapshot(); await assert.rejects(act(), denied); assert.deepEqual(await snapshot(), before);
    });
    await t.test('enrolled administrator can save; removed enrollment blocks the same session', async () => {
      await enroll(c, actor);
      const bank = await service.save('banks', undefined, { code: 'QAMFA', name: 'Synthetic' }, actor);
      assert.ok(bank.id);
      await c.query('delete from temo.usuario_mfa where id_usuario=$1', [actor.id]);
      const before = await snapshot();
      await assert.rejects(service.save('banks', bank.id, { code: 'QAMFA', name: 'Changed' }, actor), denied);
      assert.deepEqual(await snapshot(), before);
      assert.equal((await c.query('select nombre_largo from temo.entidades_bancarias where id_entidad=$1', [bank.id])).rows[0].nombre_largo, 'Synthetic');
    });
  } finally { await c.query('rollback'); await c.end(); }
});

test('preview: administrative authorization observes MFA removal committed during a row wait', { skip: !process.env.TEMO_TEST_PREVIEW }, async () => {
  const first = new Client(options), second = new Client(options);
  await first.connect(); await second.connect(); let actor, pending;
  try {
    actor = await fixture(first); await enroll(first, actor);
    await first.query('begin');
    await first.query('delete from temo.usuario_mfa where id_usuario=$1', [actor.id]);
    await second.query('begin'); await second.query("set local statement_timeout='5s'");
    const service = new CatalogsService({ transaction: transaction(second) });
    // Capture immediately so a failed regression cannot cause an unhandled rejection.
    pending = service.save('banks', undefined, { code: 'QAMFAWAIT', name: 'Must not save' }, actor).then(value => ({ value }), error => ({ error }));
    let waiting = false;
    for (let i = 0; i < 100; i++) {
      if ((await first.query('select 1 from pg_locks where pid=$1 and not granted', [second.processID])).rowCount) { waiting = true; break; }
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    assert.equal(waiting, true, 'authorization must wait for the enrollment row');
    await first.query('commit');
    assert.ok(denied((await pending).error));
    assert.equal((await second.query('select count(*)::int n from temo.bitacora where id_usuario=$1', [actor.id])).rows[0].n, 0);
    assert.equal((await second.query("select count(*)::int n from temo.entidades_bancarias where codigo='QAMFAWAIT'")).rows[0].n, 0);
  } finally {
    await first.query('rollback'); if (pending) await pending;
    await second.query('rollback');
    if (actor) { await first.query('delete from temo.usuario_mfa where id_usuario=$1', [actor.id]); await first.query('delete from temo.usuarios where id_usuario=$1', [actor.id]); }
    await first.end(); await second.end();
  }
});

test('preview: enrollment cannot disappear until the administrative transaction finishes', { skip: !process.env.TEMO_TEST_PREVIEW }, async () => {
  const first = new Client(options), second = new Client(options);
  await first.connect(); await second.connect(); let actor;
  try {
    actor = await fixture(first); await enroll(first, actor);
    await first.query('begin');
    const service = new CatalogsService({ transaction: transaction(first) });
    await service.save('banks', undefined, { code: 'QAMFAHOLD', name: 'Synthetic' }, actor);
    await second.query('begin'); await second.query("set local lock_timeout='150ms'");
    await assert.rejects(second.query('delete from temo.usuario_mfa where id_usuario=$1', [actor.id]), error => error.code === '55P03');
    await second.query('rollback'); await first.query('rollback');
    await second.query('delete from temo.usuario_mfa where id_usuario=$1', [actor.id]);
    assert.equal((await second.query('select count(*)::int n from temo.bitacora where id_usuario=$1', [actor.id])).rows[0].n, 0);
  } finally {
    await first.query('rollback'); await second.query('rollback');
    if (actor) { await first.query('delete from temo.usuario_mfa where id_usuario=$1', [actor.id]); await first.query('delete from temo.usuarios where id_usuario=$1', [actor.id]); }
    await first.end(); await second.end();
  }
});
