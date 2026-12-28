const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const { setTimeout: delay } = require('node:timers/promises');
const backend = path.resolve(__dirname, '..');
const root = path.resolve(backend, '..');
const cli = require.resolve('@nestjs/cli/bin/nest.js');

test('Nest CLI loads the backend compiler rather than its own TypeScript major', () => {
  const loader = pathToFileURL(path.join(path.dirname(cli), '../lib/compiler/typescript-loader.js')).href;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e',
    `import {TypeScriptBinaryLoader} from ${JSON.stringify(loader)}; console.log(new TypeScriptBinaryLoader().load().version);`],
  { cwd: backend, encoding: 'utf8', windowsHide: true });
  assert.equal(result.status, 0, result.stderr);
  const expected = require(require.resolve('typescript/package.json', { paths: [backend] })).version;
  assert.equal(result.stdout.trim(), expected);
  assert.match(expected, /^5\.9\./);
});

test('Nest compilation and watch preserve metadata, type errors and recompilation', { timeout: 30000 }, async () => {
  const dir = fs.mkdtempSync(path.join(root, 'tmp', 'cli-compatibility-'));
  const source = path.join(dir, 'sample.ts');
  const config = path.join(dir, 'tsconfig.json');
  const output = path.join(dir, 'out', 'sample.js');
  const valid = value => `function decorated(target: Function) {}\n@decorated\nexport class Sample { constructor(public amount: number = ${value}) {} }`;
  let child;
  let closed;
  let log = '';
  try {
    fs.writeFileSync(source, valid(1));
    fs.writeFileSync(config, JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'commonjs',
      strict: true, experimentalDecorators: true, emitDecoratorMetadata: true,
      types: [], outDir: path.join(dir, 'out') }, files: [source] }));
    const result = spawnSync(process.execPath, [cli, 'build', '--path', config],
      { cwd: backend, encoding: 'utf8', windowsHide: true, timeout: 15000 });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(fs.readFileSync(output, 'utf8'), /__metadata\("design:paramtypes", \[Number\]\)/);
    child = spawn(process.execPath, [cli, 'build', '--watch', '--path', config],
      { cwd: backend, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    closed = new Promise(resolve => child.once('close', resolve));
    child.stdout.on('data', data => { log += data; });
    child.stderr.on('data', data => { log += data; });
    async function until(predicate) {
      const deadline = Date.now() + 10000;
      while (!predicate() && Date.now() < deadline && child.exitCode === null) await delay(50);
      assert.ok(predicate(), log);
    }
    await until(() => log.includes('Found 0 errors'));
    fs.writeFileSync(source, 'export const amount: number = "invalid";');
    await until(() => log.includes('TS2322'));
    fs.writeFileSync(source, valid(2));
    await until(() => (log.match(/Found 0 errors/g) || []).length >= 2);
    assert.match(fs.readFileSync(output, 'utf8'), /amount = 2/);
  } finally {
    if (child && child.exitCode === null) child.kill();
    if (closed) await closed;
    assert.equal(path.dirname(dir), path.join(root, 'tmp'));
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
