// Verification only: never starts the application or connects to a database.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
require('reflect-metadata');
const ts = require(require.resolve('typescript', { paths: [path.join(__dirname, '../backend')] }));
const { PATH_METADATA, METHOD_METADATA, GUARDS_METADATA } = require('@nestjs/common/constants');
const { RequestMethod } = require('@nestjs/common');
const { Reflector } = require('@nestjs/core');
const root = path.resolve(__dirname, '..');
const { IS_PUBLIC_ENDPOINT } = require('../backend/dist/modules/auth/public.decorator');
const { AuthGuard } = require('../backend/dist/modules/auth/auth.guard');
const { isSensitiveRead } = require('../backend/dist/common/sensitive-read-policy');
const { isExportRequest } = require('../backend/dist/common/report-workload-policy');

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const target = path.join(dir, entry.name);
    assert.ok(!entry.isSymbolicLink(), 'Unexpected source link: ' + target);
    return entry.isDirectory() ? files(target) : target.endsWith('.ts') && !target.endsWith('.d.ts') ? [target] : [];
  });
}

function discover() {
  const routes = [];
  const controllers = new Map();
  const modules = new Map();
  for (const file of files(path.join(root, 'backend/src'))) {
    const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    if (file === path.join(root, 'backend/src/main.ts')) {
      const prefixes = [];
      const walk = node => {
        if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'setGlobalPrefix') prefixes.push(node);
        ts.forEachChild(node, walk);
      };
      walk(source);
      assert.equal(prefixes.length, 1, 'Review API prefix configuration');
      assert.equal(prefixes[0].arguments[0]?.text, 'api', 'Review changed API prefix');
      const config = prefixes[0].arguments[1];
      assert.ok(config && ts.isObjectLiteralExpression(config), 'Review prefix exclusions');
      const exclusions = config.properties.find(p => p.name?.getText(source) === 'exclude')?.initializer;
      assert.ok(exclusions && ts.isArrayLiteralExpression(exclusions) && exclusions.elements.length === 1, 'Review prefix exclusions');
      const exclusion = exclusions.elements[0];
      assert.ok(ts.isObjectLiteralExpression(exclusion));
      assert.equal(exclusion.properties.find(p => p.name?.getText(source) === 'path')?.initializer?.text, '');
      assert.equal(exclusion.properties.find(p => p.name?.getText(source) === 'method')?.initializer?.getText(source), 'RequestMethod.GET');
    }
    const imports = new Map();
    for (const node of source.statements) {
      if (ts.isImportDeclaration(node) && node.moduleSpecifier.text === '@nestjs/common') {
        const bindings = node.importClause?.namedBindings;
        if (bindings && ts.isNamedImports(bindings)) for (const spec of bindings.elements) {
          imports.set(spec.name.text, (spec.propertyName ?? spec.name).text);
        }
      }
    }
    for (const node of source.statements) {
      if (!ts.isClassDeclaration(node)) continue;
      for (const decorator of ts.getDecorators(node) ?? []) {
        const call = decorator.expression;
        if (!ts.isCallExpression(call)) continue;
        const kind = imports.get(call.expression.getText(source));
        if (kind === 'Module') {
          const config = call.arguments[0];
          assert.ok(ts.isObjectLiteralExpression(config), 'Review nonliteral module ' + file);
          const property = name => config.properties.find(p => p.name?.getText(source) === name)?.initializer;
          const names = name => {
            const list = property(name);
            if (!list) return [];
            assert.ok(ts.isArrayLiteralExpression(list), 'Review dynamic module ' + file);
            return list.elements.map(element => element.getText(source));
          };
          modules.set(node.name.text, { imports: names('imports'), controllers: names('controllers') });
        }
        if (kind !== 'Controller') continue;
        assert.ok(node.name && !node.heritageClauses?.length, 'Review anonymous/inherited controller ' + file);
        const name = node.name.text;
        assert.ok(!controllers.has(name), 'Duplicate controller name ' + name);
        const compiled = file.replace(path.join('backend', 'src'), path.join('backend', 'dist')).replace(/\.ts$/, '.js');
        const controller = require(compiled)[name];
        assert.ok(controller, 'Build missing controller ' + name);
        controllers.set(name, controller);
        const bases = [Reflect.getMetadata(PATH_METADATA, controller)].flat();
        assert.ok(bases.every(base => typeof base === 'string'), 'Invalid controller paths ' + name);
        const literalPaths = argument => {
          if (!argument) return ['/'];
          const values = ts.isArrayLiteralExpression(argument) ? [...argument.elements] : [argument];
          assert.ok(values.every(value => ts.isStringLiteral(value)), 'Review dynamic route in ' + name);
          return values.map(value => value.text);
        };
        assert.deepEqual(bases, literalPaths(call.arguments[0]), 'Rebuild controller paths ' + name);
        const sourceHandlers = [];
        for (const member of node.members) for (const methodDecorator of ts.getDecorators(member) ?? []) {
          const methodCall = methodDecorator.expression;
          if (!ts.isCallExpression(methodCall)) continue;
          const verb = imports.get(methodCall.expression.getText(source))?.toUpperCase();
          if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS', 'ALL'].includes(verb)) continue;
          const key = member.name?.getText(source);
          const handler = controller.prototype[key];
          assert.ok(handler, 'Rebuild new handler ' + name + '.' + key);
          assert.equal(RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler)], verb, 'Rebuild route method ' + name + '.' + key);
          assert.deepEqual([Reflect.getMetadata(PATH_METADATA, handler)].flat(), literalPaths(methodCall.arguments[0]), 'Rebuild route path ' + name + '.' + key);
          sourceHandlers.push(key);
        }
        const compiledHandlers = Object.getOwnPropertyNames(controller.prototype).filter(key => {
          const handler = Object.getOwnPropertyDescriptor(controller.prototype, key)?.value;
          return typeof handler === 'function' && Reflect.hasMetadata(METHOD_METADATA, handler);
        });
        assert.deepEqual(compiledHandlers.sort(), sourceHandlers.sort(), 'Source/build route mismatch ' + name);
        for (const key of Object.getOwnPropertyNames(controller.prototype)) {
          const handler = Object.getOwnPropertyDescriptor(controller.prototype, key)?.value;
          if (typeof handler !== 'function') continue;
          const methodId = Reflect.getMetadata(METHOD_METADATA, handler);
          if (methodId === undefined) continue;
          const method = RequestMethod[methodId];
          assert.ok(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].includes(method), 'Review HTTP method ' + method);
          for (const base of bases) for (const suffix of [Reflect.getMetadata(PATH_METADATA, handler)].flat()) {
            assert.equal(typeof suffix, 'string');
            const routePath = name === 'AppController' && base === '/' && suffix === '/' && method === 'GET'
              ? '/' : ('/api/' + base + '/' + suffix).replace(/\/+/g, '/').replace(/\/$/, '');
            const publicAccess = new Reflector().getAllAndOverride(IS_PUBLIC_ENDPOINT, [handler, controller]) === true;
            const guards = [...(Reflect.getMetadata(GUARDS_METADATA, controller) ?? []), ...(Reflect.getMetadata(GUARDS_METADATA, handler) ?? [])];
            for (const actualMethod of method === 'GET' ? ['GET', 'HEAD'] : [method]) {
              routes.push({ id: `${actualMethod} ${routePath}`, method: actualMethod, path: routePath,
                controller, handler, handlerName: name + '.' + key, public: publicAccess, guards,
                source: path.relative(root, file).replaceAll('\\', '/'), implicitHead: actualMethod === 'HEAD' && method === 'GET' });
            }
          }
        }
      }
    }
  }
  const registered = new Set();
  const visited = new Set();
  function visit(name) {
    if (visited.has(name)) return;
    visited.add(name);
    const module = modules.get(name);
    if (!module) return; // Imported external modules have no TEMO controllers.
    for (const controller of module.controllers) {
      assert.ok(controllers.has(controller), 'Review controller registration ' + controller);
      assert.ok(!registered.has(controller), 'Duplicate controller registration ' + controller);
      registered.add(controller);
    }
    for (const dependency of module.imports) visit(dependency);
  }
  assert.ok(modules.has('AppModule'));
  visit('AppModule');
  assert.deepEqual([...registered].sort(), [...controllers.keys()].sort(), 'Unregistered controller or unreviewed module wiring');
  assert.equal(new Set(routes.map(route => route.id)).size, routes.length, 'Duplicate route/implicit HEAD');
  return routes.sort((a, b) => a.id.localeCompare(b.id));
}

function verifyInventory(routes, policy) {
  const expected = new Map(policy.routes.map(row => [row[0] + ' ' + row[1], row]));
  assert.equal(expected.size, policy.routes.length, 'Duplicate policy');
  assert.deepEqual(routes.map(r => r.id).sort(), [...expected.keys()].sort(), 'Routes missing a policy or stale policy');
  for (const route of routes) {
    const row = expected.get(route.id);
    const profile = policy.profiles[row[3]];
    const category = policy.categories[row[4]];
    assert.ok(profile && category && row[5], 'Incomplete classification ' + route.id);
    assert.equal(route.handlerName, row[2], route.id + ' handler changed');
    assert.equal(route.public, profile.public, route.id + ' public access changed');
    assert.deepEqual(route.guards.map(g => g.constructor.name), profile.guards, route.id + ' guards changed');
    assert.equal(isSensitiveRead(route.method, route.path), row[4] === 'sensitive', route.id + ' sensitive classification changed');
    assert.equal(isExportRequest(route.method, route.path), row[4] === 'export', route.id + ' export classification changed');
    for (const evidence of category.evidence) assert.ok(fs.existsSync(path.join(root, evidence)), 'Missing evidence ' + evidence);
  }
}

async function verifyAccess(routes, policy) {
  const { AuthModule } = require('../backend/dist/modules/auth/auth.module');
  const { APP_GUARD } = require('@nestjs/core');
  assert.ok((Reflect.getMetadata('providers', AuthModule) ?? []).some(p => p.provide === APP_GUARD && p.useClass === AuthGuard), 'Global AuthGuard missing');
  let checks = 0;
  for (const route of routes) {
    const row = policy.routes.find(row => row[0] + ' ' + row[1] === route.id);
    const profile = policy.profiles[row[3]];
    for (const role of [null, 'JEFA', 'CAJERO', 'TRANSFERISTA', 'OTRO']) for (const mustChangePassword of [false, true]) {
      const request = { headers: role ? { authorization: 'Bearer synthetic.token.value' } : {},
        method: route.method, route: { path: route.path }, query: {} };
      const user = { id: '00000000-0000-4000-8000-000000000001', roleCode: role, sessionVersion: 1, mustChangePassword };
      const context = { getClass: () => route.controller, getHandler: () => route.handler,
        switchToHttp: () => ({ getRequest: () => request }) };
      let allowed = false;
      try {
        const global = new AuthGuard(new Reflector(), { validateAccessToken: async () => user });
        allowed = await global.canActivate(context);
        for (const guard of route.guards) {
          assert.equal(typeof guard.canActivate, 'function', 'Review guard requiring injection');
          if (!await guard.canActivate(context)) allowed = false;
        }
      } catch (error) {
        if (![401, 403].includes(error.getStatus?.())) throw error;
        allowed = false;
      }
      const expected = profile.public || Boolean(role && profile.roles.includes(role) && (!mustChangePassword || profile.passwordChange));
      assert.equal(allowed, expected, route.id + ' role=' + role + ' passwordChange=' + mustChangePassword);
      checks++;
    }
  }
  return checks;
}

function render(routes, policy) {
  const lines = ['# Inventario de acceso HTTP de TEMO', '',
    'Generado desde controladores compilados y política revisada. Regenerar: `node scripts/check-route-policies.cjs --write-doc`.', '',
    'Cada GET incluye HEAD implícito de Express. La clasificación acredita la frontera HTTP, no permisos SQL por registro (SEG-02). Roles: JEFA = Administrador; OTRO = perfil vigente sin acceso operativo. «básica» permite cambio obligatorio; HEAD de /auth/me mantiene las restricciones actuales del guard global.', '',
    'Las rutas públicas de autenticación validan credenciales/desafíos en el servicio; pública no significa operación libre. OPTIONS preflight se gestiona por CORS, no por un controlador de negocio. Rutas desconocidas conservan 404; ninguna ruta se habilita por este inventario.', '',
    'Parámetros con lista cerrada existente: escritura de catálogos admite roles/users/banks/branches/accounts/movements/commissions; exportación admite esos recursos y audit. Otros recursos se rechazan (400), no son rutas habilitadas pendientes de asignar un rol. Traspasos admite accept/reject/cancel, además de comprobar actor y estado. SEG-02 debe contrastar estas listas con los servicios y sus casos negativos.', '',
    '## Categorías y evidencia existente', ''];
  for (const [key, category] of Object.entries(policy.categories)) lines.push(`- **${key}**: ${category.description}. Evidencia relacionada: ${category.evidence.map(file => '[' + path.basename(file) + '](../' + file + ')').join(', ')}.`);
  lines.push('', '## Rutas', '', '| Método y ruta | Manejador | Acceso HTTP | Categoría | Efectos / alcance por comprobar |', '|---|---|---|---|---|');
  for (const route of routes) {
    const row = policy.routes.find(row => row[0] + ' ' + row[1] === route.id);
    const profile = policy.profiles[row[3]];
    const access = profile.public ? 'Público' : profile.roles.join(', ') + (profile.passwordChange ? ' (básica)' : '');
    lines.push(`| ${route.id} | ${route.handlerName} | ${access} | ${row[4]} | ${row[5]} |`);
  }
  lines.push('', 'Responsable técnico: desarrollo; responsable de decisiones de permisos: titular. Estado de todas las filas: inventariadas y comprobadas en frontera HTTP; cobertura de servicio/SQL y sus límites: consultar MATRIZ_PERMISOS_SEG02.md y la ruta de seguridad vigente. No son rutas nuevas ni permisos nuevos.', '');
  return lines.join('\n');
}

module.exports = { discover, verifyInventory, verifyAccess, render };
