const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { discover, verifyInventory, verifyAccess, render } = require('./route-inventory.cjs');
const policy = require('../backend/security/route-policies.json');

(async () => {
  const routes = discover();
  verifyInventory(routes, policy);
  const checks = await verifyAccess(routes, policy);
  const document = path.join(__dirname, '../docs/INVENTARIO_RUTAS_SEGURIDAD.md');
  const content = render(routes, policy);
  if (process.argv.includes('--write-doc')) fs.writeFileSync(document, content);
  else assert.equal(fs.readFileSync(document, 'utf8').replaceAll('\r\n', '\n'), content, 'Inventory document is stale; review policies and regenerate it');
  console.log(`Route policy verification: ${routes.length} method/path entries, ${checks} guard decisions; inventory matches.`);
})().catch(error => { console.error(error.message); process.exitCode = 1; });
