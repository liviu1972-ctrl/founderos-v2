'use strict';
// Omul de la calculator, potrivit cu membri.yaml al locului (proba 11, al doilea om).
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { omulDeAici } = require('../nucleu/om');

function loc() {
  const d = temp('founderos-om-');
  fs.writeFileSync(path.join(d, 'membri.yaml'), 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n  - id: ilinca\n    nume: Ilinca Stan\n    nivel: standard\n');
  return d;
}

test('numele Git al omului dă id-ul lui din membri.yaml, pe nume sau pe id', () => {
  const d = loc();
  const vechi = process.env.FOUNDEROS_OM;
  try {
    process.env.FOUNDEROS_OM = 'Ilinca Stan';
    assert.deepStrictEqual(omulDeAici(d), { om: 'ilinca', numeOm: 'Ilinca Stan' });
    process.env.FOUNDEROS_OM = 'ilinca';
    assert.deepStrictEqual(omulDeAici(d), { om: 'ilinca', numeOm: 'Ilinca Stan' });
    process.env.FOUNDEROS_OM = 'Mădălina Pop';
    assert.deepStrictEqual(omulDeAici(d), { om: 'madalina-pop', numeOm: 'Mădălina Pop' }, 'fără potrivire rămâne numele');
  } finally { if (vechi === undefined) delete process.env.FOUNDEROS_OM; else process.env.FOUNDEROS_OM = vechi; }
});
