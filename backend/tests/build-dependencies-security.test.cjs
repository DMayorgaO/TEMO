const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, writeFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const spawn = require('cross-spawn');
const { minify } = require('terser');

test('minification excludes original source content unless explicitly requested', async () => {
  const original = '// SYNTHETIC_PRIVATE_SOURCE\nconsole.log(42);';
  const inputMap = { version: 3, sources: ['original.js'], names: [],
    mappings: 'AAAA', sourcesContent: [original] };
  for (const includeSources of [undefined, false, true]) {
    const result = await minify({ 'input.js': 'console.log(42);' }, {
      sourceMap: { content: inputMap, ...(includeSources === undefined ? {} : { includeSources }) },
    });
    const map = JSON.parse(result.map);
    if (includeSources) assert.deepEqual(map.sourcesContent, [original]);
    else assert.ok(!result.map.includes('SYNTHETIC_PRIVATE_SOURCE'));
    assert.match(result.code, /console\.log\(42\)/);
  }
});

test('Windows batch arguments remain literal and line breaks are rejected', {
  skip: process.platform !== 'win32',
}, () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'temo-spawn-security-'));
  try {
    const script = path.join(dir, 'arguments.cjs');
    const batch = path.join(dir, 'forward.cmd');
    writeFileSync(script, 'process.stdout.write(JSON.stringify(process.argv.slice(2)));');
    writeFileSync(batch, `@echo off\r\n"${process.execPath}" "${script}" %*\r\n`);
    const args = ['plain', 'two words', '" & echo TEMO_LITERAL & "', '%TEMO_LITERAL%', '!TEMO_LITERAL!'];
    const result = spawn.sync(batch, args, { encoding: 'utf8', windowsHide: true,
      env: { ...process.env, TEMO_LITERAL: 'must-not-expand', 'TEMO_LITERAL^': 'must-not-expand' } });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), args);
    for (const value of ['first\nsecond', 'first\rsecond']) {
      assert.throws(() => spawn.sync(batch, [value], { windowsHide: true }), TypeError);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
