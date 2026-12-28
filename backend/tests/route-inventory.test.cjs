const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { discover, verifyInventory, verifyAccess, render } = require('../../scripts/route-inventory.cjs');
const policy = require('../security/route-policies.json');
const routes = discover();

test('all registered source controllers have reviewed method/path policies and current documentation', () => {
  verifyInventory(routes, policy);
  const doc = fs.readFileSync(path.join(__dirname, '../../docs/INVENTARIO_RUTAS_SEGURIDAD.md'), 'utf8').replaceAll('\r\n', '\n');
  assert.equal(doc, render(routes, policy));
});

test('actual global and local guards match every declared role and password-change policy', async () => {
  assert.equal(await verifyAccess(routes, policy), routes.length * 10);
});

test('new handler, controller, verb, implicit HEAD or stale policy fail verification', () => {
  const route = routes.find(r => r.id === 'GET /api/directory');
  for (const added of [
    { ...route, id: 'GET /api/directory/new', path: '/api/directory/new' },
    { ...route, id: 'GET /api/new-module', path: '/api/new-module', handlerName: 'NewController.list' },
    { ...route, id: 'DELETE /api/directory', method: 'DELETE' },
  ]) assert.throws(() => verifyInventory([...routes, added], policy), /missing a policy/);
  assert.throws(() => verifyInventory(routes.filter(r => r.id !== 'HEAD /api/directory'), policy), /missing a policy/);
  const changed = structuredClone(policy);
  changed.routes.push(['POST', '/api/stale', 'OldController.write', 'finance', 'financial', 'stale']);
  assert.throws(() => verifyInventory(routes, changed), /stale policy/);
});

test('public expansion, missing guards and reassigned handlers fail without changing route paths', () => {
  const id = 'GET /api/directory';
  for (const replacement of [{ public: true }, { guards: [] }, { handlerName: 'DirectoryController.unsafe' }]) {
    const changed = routes.map(route => route.id === id ? { ...route, ...replacement } : route);
    assert.throws(() => verifyInventory(changed, policy), /changed/);
  }
});

test('a wider role policy fails against real guards; classification alone grants nothing', async () => {
  const changed = structuredClone(policy);
  changed.profiles['catalog-admin'].roles.push('CAJERO');
  await assert.rejects(verifyAccess(routes, changed), /role=CAJERO/);
});

test('GET and implicit HEAD preserve the cash-count initialization classification', () => {
  for (const method of ['GET', 'HEAD']) {
    const row = policy.routes.find(row => row[0] === method && row[1] === '/api/shifts/current');
    assert.match(row[5], /inicializar arqueos/);
  }
});

test('build requires route verification and read/export classifications cannot silently drift', () => {
  assert.ok(require('../package.json').scripts.build.endsWith('&& node ../scripts/check-route-policies.cjs'));
  for (const routePath of ['/api/directory', '/api/transactions/export']) {
    const changed = structuredClone(policy);
    changed.routes.find(row => row[1] === routePath)[4] = 'reference';
    assert.throws(() => verifyInventory(routes, changed), /classification changed/);
  }
});
