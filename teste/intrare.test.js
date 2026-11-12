'use strict';
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { jsonDin } = require('../nucleu/intrare');

const RADACINA = path.join(__dirname, '..');

test('JSON-ul unei comenzi: din argument, și cu \\" (forma care merge în PowerShell 5.1), din fișier și de la intrarea standard (hotărârea din 12 nov.)', () => {
  const a = ['creeaza', '{"titlu": "Ofertă"}'];
  assert.deepStrictEqual([jsonDin(a), a], [{ titlu: 'Ofertă' }, ['creeaza']]);
  // Bash lasă \" așa cum e; PowerShell 7.3+ la fel: textul nu e JSON, dar devine după \" → "
  assert.deepStrictEqual(jsonDin(['{\\"titlu\\": \\"Ofertă\\"}']), { titlu: 'Ofertă' });
  // un \" legitim, într-un JSON valid, rămâne al textului
  assert.deepStrictEqual(jsonDin(['{"titlu": "Oferta \\"Gamma\\""}']), { titlu: 'Oferta "Gamma"' });
  const f = path.join(temp('fos-intrare-'), 'cerere.json');
  fs.writeFileSync(f, '﻿{"titlu": "Din fișier, cu diacritice: ș, ț"}');
  const b = ['t-1', '--json', f];
  assert.deepStrictEqual([jsonDin(b), b], [{ titlu: 'Din fișier, cu diacritice: ș, ț' }, ['t-1']]);
  assert.deepStrictEqual(jsonDin(['t-1', '-'], { stdin: () => '{"versiune": 2}' }), { versiune: 2 });
  assert.deepStrictEqual(jsonDin(['lista']), {});
  assert.throws(() => jsonDin(['{titlu: X}']), (e) => e.cod === 'validare' && /nu e JSON valid.*\\"/.test(e.message));
});

test('comanda, pe viu: task.js creează din forma cu \\", din --json și de la intrarea standard', () => {
  const loc = temp('fos-intrare-loc-');
  fs.writeFileSync(path.join(loc, 'loc.yaml'), 'id: x\nfel: organizatie\n');
  const env = { ...process.env, FOUNDEROS_OM: 'liviu' };
  const task = (args, input) => JSON.parse(spawnSync(process.execPath, [path.join(RADACINA, 'task.js'), ...args, '--loc', loc], { env, input, encoding: 'utf8' }).stdout);
  assert.strictEqual(task(['creeaza', '{\\"titlu\\": \\"Sună clientul\\", \\"responsabil\\": \\"om:liviu\\"}']).titlu, 'Sună clientul');
  const f = path.join(loc, 'cerere.json');
  fs.writeFileSync(f, JSON.stringify({ titlu: 'Din fișier', responsabil: 'om:liviu' }));
  assert.strictEqual(task(['creeaza', '--json', f]).titlu, 'Din fișier');
  assert.strictEqual(task(['creeaza', '-'], JSON.stringify({ titlu: 'De la intrare', responsabil: 'om:liviu' })).titlu, 'De la intrare');
});

test('JSON-ul rupt de PowerShell 5.1 în mai multe argumente dă forma care merge, nu o eroare despre un câmp', () => {
  assert.throws(() => jsonDin(['creeaza', '{titlu:', 'Sună', 'clientul,', 'responsabil:', 'om:liviu}']), (e) => e.cod === 'validare' && /ruptă în mai multe argumente/.test(e.message));
});
