'use strict';
// Contractul 1.21, `modelRulare` la rol (hotărârea lui Liviu, 1 dec.: „la fiecare agent modelul”): pe ce model rulează
// singur un agent, cu aceeași funcție ca ceasul (`ceas.modelulRularii`), numele pentru om și de unde vine alegerea.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const C = require('../nucleu/contract');
const forma = require('../contract/verifica');

function loc(locYaml) {
  const l = temp('founderos-model-agent-');
  for (const [rel, t] of Object.entries({
    '.git/.gol': '',
    'loc.yaml': `id: delta\nfel: organizatie\nresponsabil: om:luciana\n${locYaml || ''}`,
    'membri.yaml': 'membri:\n  - id: luciana\n    nume: Luciana Pop\n    nivel: admin\n',
    'roluri/vanzari/fisa.md': '---\nid: vanzari\npersonaj: "Uhura"\ntitular: luciana\n---\n',
    'roluri/calitate/fisa.md': '---\nid: calitate\npersonaj: "Vera"\ntitular: luciana\nmodel: opus\n---\n',
    'roluri/tipar/fisa.md': '---\nid: tipar\nagent: false\ntitular: luciana\n---\n',
  })) { fs.mkdirSync(path.dirname(path.join(l, rel)), { recursive: true }); fs.writeFileSync(path.join(l, rel), t); }
  return l;
}
const modelul = (l, rol) => C.instantaneu(l, { om: 'luciana' }).elemente.find((e) => e.cheie === `rol:${rol}`).campuri.modelRulare;

test('modelRulare: din fișa asistentului, din organizație sau al programului („cel ieftin”), cu numele pentru om; null fără asistent', () => {
  const l = loc();
  assert.deepStrictEqual(modelul(l, 'calitate'), { model: 'opus', nume: 'Opus', din: 'fisa' });
  assert.deepStrictEqual(modelul(l, 'vanzari'), { model: 'sonnet', nume: 'Sonnet', din: 'program' });
  assert.strictEqual(modelul(l, 'tipar'), null);
  // la fel ca ceasul
  assert.strictEqual(modelul(l, 'vanzari').model, require('../nucleu/ceas').modelulRularii(l, { rol: 'vanzari' }));
  // organizația: `model` din loc.yaml, apoi „cel ieftin” al ei; fișa rămâne înainte
  assert.deepStrictEqual(modelul(loc('model: haiku\n'), 'vanzari'), { model: 'haiku', nume: 'Haiku', din: 'organizatie' });
  assert.deepStrictEqual(modelul(loc('modele:\n  ieftin: claude-haiku-4-5\n'), 'vanzari'), { model: 'claude-haiku-4-5', nume: 'Haiku', din: 'organizatie' });
  assert.deepStrictEqual(modelul(loc('model: haiku\n'), 'calitate').din, 'fisa');
  // forma din contract
  assert.deepStrictEqual(forma.verificaInstantaneu(C.instantaneu(l, { om: 'luciana' })), []);
});
