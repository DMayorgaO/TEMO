const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Client } = require('pg');
const { financialRequest, validateFinancialActor } = require('../dist/common/financial-request');
const operations = ['CREAR_TRANSACCIONES', 'CREAR_TRANSFERENCIA', 'LIQUIDAR_PENDIENTE', 'LIQUIDAR_PENDIENTES',
  'EDITAR_TRANSACCION', 'ANULAR_TRANSACCION', 'EDITAR_GRUPO', 'EDITAR_TRANSFERENCIA', 'ANULAR_TRANSFERENCIA', 'CREAR_DIRECTORIO', 'EDITAR_DIRECTORIO'];
const denied = error => error.getStatus?.() === 403;

test('preview: financial identity, work and receipt replay require current administrator MFA', { skip: !process.env.TEMO_TEST_PREVIEW }, async t => {
  const c = new Client({ connectionString: 'postgresql://temo_preview@127.0.0.1:55433/temo_preview' });
  await c.connect(); await c.query('begin');
  try {
    if (process.env.TEMO_TEST_RESTRICTED_ROLE === '1') await require('./helpers/restricted-role.cjs').useRestrictedPreviewRole(c);
    const actors = {};
    for (const role of ['JEFA', 'CAJERO', 'TRANSFERISTA']) {
      actors[role] = { ...(await c.query(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,contrasena_hash,debe_cambiar_contrasena)
        select id_rol,'Financial MFA','Synthetic',$1,'not-a-login-credential',false from temo.roles where codigo=$2
        returning id_usuario as id,version_sesion as "sessionVersion"`, ['financial_mfa_' + randomUUID().replaceAll('-', ''), role])).rows[0], roleCode: role };
    }
    const actor = actors.JEFA;
    const enroll = () => c.query("insert into temo.usuario_mfa(id_usuario,secreto_cifrado) values($1,'synthetic-not-otp')", [actor.id]);
    const remove = () => c.query('delete from temo.usuario_mfa where id_usuario=$1', [actor.id]);
    const receipts = async () => (await c.query('select count(*)::int n from temo.solicitudes_financieras where id_usuario=$1', [actor.id])).rows[0].n;
    await t.test('cashier and transfer operator retain access without enrollment or an MFA query', async () => {
      for (const role of ['CAJERO', 'TRANSFERISTA']) {
        await validateFinancialActor({ query: (sql, args) => { assert.ok(!sql.includes('usuario_mfa')); return c.query(sql, args); } }, actors[role], [role]);
      }
      await assert.rejects(validateFinancialActor(c, { ...actors.CAJERO, roleCode: 'JEFA' }, ['JEFA']), denied);
    });
    await t.test('real transaction, transfer, directory and shift services reject before domain writes', async () => {
      const db = { query: (sql, args) => c.query(sql, args), transaction: async work => {
        await c.query('savepoint service_attempt');
        try { const result = await work(c); await c.query('release savepoint service_attempt'); return result; }
        catch (error) { await c.query('rollback to savepoint service_attempt'); await c.query('release savepoint service_attempt'); throw error; }
      } };
      const { TransactionsService } = require('../dist/modules/transactions/transactions.service');
      const { TransfersService } = require('../dist/modules/transfers/transfers.service');
      const { DirectoryService } = require('../dist/modules/directory/directory.service');
      const { ShiftsService } = require('../dist/modules/shifts/shifts.service');
      const transactions = new TransactionsService(db), transfers = new TransfersService(db);
      const directory = new DirectoryService(db), shifts = new ShiftsService(db), id = randomUUID();
      for (const run of [
        () => transactions.createBatch({ requestId: randomUUID() }, { actor }),
        () => transfers.create({ requestId: randomUUID() }, actor),
        () => transfers.update(id, { requestId: randomUUID() }, actor),
        () => transfers.void(id, 'Synthetic', actor, { requestId: randomUUID() }),
        () => directory.create({ requestId: randomUUID() }, actor),
        () => directory.update(id, { requestId: randomUUID() }, actor),
        () => shifts.create({}, actor),
        () => shifts.rejectClose(id, actor),
      ]) await assert.rejects(run(), denied);
      assert.equal(await receipts(), 0);
      assert.equal((await c.query('select count(*)::int n from temo.bitacora where id_usuario=$1', [actor.id])).rows[0].n, 0);
    });
    await t.test('writes without requestId also require MFA; SQL failure cannot authorize work', async () => {
      await assert.rejects(financialRequest(c, { actor, operation: 'CREAR_TRANSACCIONES', payload: {}, roles: ['JEFA'] },
        () => assert.fail('work must not run'), () => assert.fail('replay must not run')), denied);
      await enroll();
      await assert.rejects(validateFinancialActor({ query: (sql, args) => {
        if (sql.includes('usuario_mfa')) throw Error('synthetic MFA query failure'); return c.query(sql, args);
      } }, actor, ['JEFA']), /synthetic MFA query failure/);
      await remove();
    });
    for (const operation of operations) await t.test(operation + ': no write or replay after enrollment removal', async () => {
      const input = { actor, operation, requestId: randomUUID(), payload: { amount: 100, currency: 'NIO' }, roles: ['JEFA'] };
      let writes = 0, replays = 0;
      const work = async () => { writes++; return { id: randomUUID(), amount: 100 }; };
      const replay = async () => { replays++; };
      const before = await receipts();
      await assert.rejects(financialRequest(c, input, work, replay), denied);
      assert.equal(writes, 0); assert.equal(await receipts(), before);
      await enroll();
      const original = await financialRequest(c, input, work, replay);
      assert.deepEqual(await financialRequest(c, input, work, replay), original);
      assert.equal(writes, 1); assert.equal(replays, 1); assert.equal(await receipts(), before + 1);
      await assert.rejects(financialRequest(c, { ...input, payload: { amount: 101 } }, work, replay), error => error.getStatus?.() === 409);
      await remove();
      await assert.rejects(financialRequest(c, input, work, replay), denied);
      assert.equal(writes, 1); assert.equal(replays, 1); assert.equal(await receipts(), before + 1);
    });
  } finally { await c.query('rollback'); await c.end(); }
});
