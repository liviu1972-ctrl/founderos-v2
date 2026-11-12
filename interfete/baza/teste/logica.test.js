'use strict';
// Logica interfeței de bază, pe instantaneul din exemplele contractului (programul îl dă în FOUNDEROS_PROGRAM).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const L = require('../pagina/logica.js');

const program = process.env.FOUNDEROS_PROGRAM || path.join(__dirname, '..', '..', '..');
const exemple = JSON.parse(fs.readFileSync(path.join(program, 'contract', 'exemple.json'), 'utf8'));
const inst = exemple.instantaneu;

test('versiunea contractului: aceeași merge, alta oprește interfața', () => {
  assert.strictEqual(L.verificaContract(inst), null);
  assert.match(L.verificaContract({ ...inst, contract: '2.0' }), /nu se deschide/);
});

test('indexul: copiii în ordinea din instantaneu, după tip', () => {
  const idx = L.indexeaza(inst);
  for (const cheie of inst.vederi.operational) assert.ok(idx.element(cheie), cheie);
  const proces = inst.elemente.find((e) => e.tip === 'proces' && idx.copii(e.cheie, 'activitate').length);
  const ordine = inst.elemente.filter((e) => e.parinte === proces.cheie && e.tip === 'activitate').map((e) => e.cheie);
  assert.deepStrictEqual(idx.copii(proces.cheie, 'activitate').map((e) => e.cheie), ordine);
});

test('etichetele: fiecare stare din contract are una, cu diacritice', () => {
  for (const e of inst.elemente.filter((x) => x.stare)) assert.ok(L.STARI[e.tip] && L.STARI[e.tip][e.stare], `${e.tip}: ${e.stare}`);
  assert.strictEqual(L.stare({ tip: 'task', stare: 'de_facut' }), 'de făcut');
  assert.strictEqual(L.zi('2026-03-05'), '5 mar.' + (new Date().getFullYear() === 2026 ? '' : ' 2026'));
});

test('felul de lucru al unui task de caz e al activității lui', () => {
  const idx = L.indexeaza(inst);
  const t = inst.elemente.find((e) => e.tip === 'task' && e.campuri.caz && e.campuri.activitate && L.activitateaTaskului(idx, e));
  assert.ok(t, 'exemplul are un task de caz');
  assert.strictEqual(L.felulTaskului(idx, t), L.activitateaTaskului(idx, t).campuri.felDeLucru);
  assert.match(L.contextTask(idx, t), /^caz: /);
});

test('procesele unui rol: cele cu o activitate a lui, cu declanșatorul gata scris', () => {
  const idx = L.indexeaza(inst);
  const rol = inst.elemente.find((e) => e.tip === 'rol' && inst.elemente.some((a) => a.tip === 'activitate' && a.campuri.rol === e.id));
  const p = L.proceseleRolului(idx, rol.id);
  assert.ok(p.length);
  for (const x of p) { assert.ok(x.declansator); assert.ok(x.activitati.every((a) => a.campuri.rol === rol.id)); }
});

test('conflictul: diferența dintre ciorna omului și elementul de acum, cu ce a schimbat altcineva', () => {
  const citit = { titlu: 'Oferta', versiune: 2, campuri: { termen: '2026-11-14' } };
  const actual = { titlu: 'Oferta pentru Zefir', versiune: 3, campuri: { termen: '2026-11-14' } };
  const d = L.diferente({ id: 't', versiune: 2, titlu: 'Oferta nouă', termen: '2026-11-20' }, actual, citit);
  assert.deepStrictEqual(d.map((x) => [x.camp, x.schimbatDeAltcineva]), [['titlu', true], ['termen', false]]);
});

test('responsabilii: oamenii și rolurile, fără asistenții personali', () => {
  const idx = L.indexeaza(inst);
  const r = L.responsabili(idx);
  assert.ok(r.length);
  assert.ok(r.every((x) => /^(om|rol):/.test(x.ref)));
});
