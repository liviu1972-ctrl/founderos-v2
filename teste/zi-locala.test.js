'use strict';
// Raportul 20: ziua din id-urile taskurilor și ale cazurilor, din titlul conversației și din datele de instalare se lua
// din UTC (`toISOString`), deci între miezul nopții și ora 2–3 în România ieșea ziua de ieri („t-20261112-…” pe 13 nov.).
// Acum e ziua din ora calculatorului. Proba rulează în două fusuri, +14 și −12: la orice oră, cel puțin unul are altă
// zi decât UTC, deci testul prinde întoarcerea la UTC oricând ar rula.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { execFileSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
const mediu = { ...process.env, GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com', FOUNDEROS_OM: 'liviu' };

test('ziLocala: ziua în ora calculatorului, nu în UTC', () => {
  const { ziLocala } = require('../nucleu/structura');
  assert.strictEqual(ziLocala(new Date(2026, 10, 13, 0, 30)), '2026-11-13');
  assert.strictEqual(ziLocala(new Date(2026, 0, 1, 1, 0)), '2026-01-01');
});

test('id-ul taskului și al cazului poartă ziua locală, în orice fus', () => {
  const r = temp('fos-zi-');
  const loc = path.join(r, 'organizatii', 'nord');
  execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), loc, '--nume', 'Nord', '--fel', 'organizatie', '--om', 'liviu', '--nume-om', 'Liviu'], { stdio: 'pipe', env: mediu });
  for (const tz of ['Etc/GMT-14', 'Etc/GMT+12']) {
    const cod = `process.env.TZ=${JSON.stringify(tz)};
      const T=require(${JSON.stringify(path.join(PROGRAM, 'nucleu', 'taskuri.js'))});
      const { ziLocala }=require(${JSON.stringify(path.join(PROGRAM, 'nucleu', 'structura.js'))});
      const t=T.creeaza(${JSON.stringify(loc)}, { titlu: 'Proba zilei', responsabil: 'om:liviu' }, { de: 'om:liviu' });
      console.log(JSON.stringify({ id: t.id, zi: ziLocala(), utc: new Date().toISOString().slice(0, 10) }));`;
    const o = JSON.parse(execFileSync('node', ['-e', cod], { encoding: 'utf8', env: mediu }).trim().split('\n').pop());
    assert.ok(o.id.startsWith(`t-${o.zi.replace(/-/g, '')}-`), `${tz}: ${o.id} nu e din ziua locală ${o.zi} (UTC: ${o.utc})`);
  }
});
