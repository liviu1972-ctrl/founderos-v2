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

test('contractul: o interfață 1.3 merge pe 1.3 și pe o zecimală mai mare; nu pe 1.2 și nici pe 2.x', () => {
  for (const [v, merge] of [['1.3', true], ['1.4', true], ['1.2', false], ['2.0', false], [undefined, false]]) assert.strictEqual(L.verificaContract({ ...inst, contract: v }) === null, merge, String(v));
});

test('„te așteaptă”, 1.3: schimbările omului înlocuite la unire, nevăzute, din orice element; nu ale altora, nu cele văzute', () => {
  const x = (id, pentru, vazuta = null) => ({ id, la: `2026-11-13T10:0${id.slice(-1)}:00Z`, camp: 'termenul', valoare: '2026-11-20', pentru, inlocuitDe: 'om:ana', vazuta, text: 't' });
  const e = (tip, id, inlocuiri) => ({ tip, cheie: `${tip}:${id}`, id, titlu: id, parinte: null, stare: null, responsabil: null, divizie: null, versiune: 1, cale: null, campuri: { inlocuiri } });
  const idx = L.indexeaza({ ...inst, elemente: [e('task', 't1', [x('i00000001', 'om:liviu'), x('i00000002', 'om:liviu', '2026-11-13T11:00:00Z')]), e('proiect', 'p', [x('i00000003', 'om:ana')]), e('observatie', 'o', [x('i00000004', 'om:liviu')]), e('proces', 'fara', undefined)] });
  assert.deepStrictEqual(L.inlocuiriNevazute(idx, 'liviu').map((y) => [y.element.cheie, y.inlocuire.id]), [['observatie:o', 'i00000004'], ['task:t1', 'i00000001']]);
  // exemplele contractului: rândul văzut nu mai apare, celălalt da
  assert.deepStrictEqual(L.inlocuiriNevazute(L.indexeaza(inst), 'liviu').map((y) => y.inlocuire.id), ['i0a1b2c3e']);
});

test('„te așteaptă”: taskurile altora unde omul verifică, participă, continuă sau are un pas; nu ale lui și nu cele închise', () => {
  const t = (id, campuri, extra = {}) => ({ tip: 'task', cheie: `task:${id}`, id, titlu: id, parinte: null, stare: 'de_facut', responsabil: 'om:ana', divizie: null, versiune: 1, cale: null, campuri: { pasi: [], participanti: [], verificator: null, continua: null, cos: null, ...campuri }, ...extra });
  const idx = L.indexeaza({ ...inst, elemente: [
    t('v', { verificator: 'om:liviu' }, { stare: 'de_verificat' }), t('p', { participanti: ['om:liviu'] }), t('c', { continua: 'om:liviu' }),
    t('pas', { pasi: [{ id: 'p1', text: 'x', gata: false, executant: 'om:liviu' }] }), t('pas-gata', { pasi: [{ id: 'p1', text: 'x', gata: true, executant: 'om:liviu' }] }),
    t('al-meu', { verificator: 'om:liviu' }, { responsabil: 'om:liviu' }), t('inchis', { verificator: 'om:liviu' }, { stare: 'incheiata' }), t('nimic', {}),
  ] });
  assert.deepStrictEqual(L.teAsteapta(idx, 'liviu').map((x) => [x.task.id, x.de]), [['v', 'de verificat de tine'], ['p', 'participi'], ['c', 'continui tu'], ['pas', 'ai un pas']]);
});

test('căutarea în pagină: fără diacritice și fără litere mari, toate cuvintele, întâi cele cu cuvântul în titlu', () => {
  const idx = L.indexeaza(inst);
  const oriceTask = inst.elemente.find((e) => e.tip === 'task');
  const cuvant = oriceTask.titlu.split(/\s+/).find((w) => w.length > 3);
  const fara = cuvant.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  const r = L.cauta(idx, fara);
  assert.ok(r.some((e) => e.cheie === oriceTask.cheie), `„${fara}” găsește „${oriceTask.titlu}”`);
  assert.deepStrictEqual(L.cauta(idx, '   '), []);
  assert.deepStrictEqual(L.cauta(idx, 'zzzz-nu-exista'), []);
  assert.ok(!r.some((e) => e.tip === 'organizatie'));
});

test('rulările unui rol și amprenta instantaneului (recitirea la 30 de secunde)', () => {
  const cu = { ...inst, rulari: [{ la: '2026-11-12T10:00:00Z', proces: 'x', activitate: null, rol: 'vanzari', rezultat: 'reusita', task: null, cost: 0.2, rezumat: 'a' }, { la: '2026-11-11T10:00:00Z', proces: 'y', activitate: null, rol: 'altul', rezultat: 'esuata', task: null, cost: null, rezumat: null }] };
  assert.deepStrictEqual(L.rularileRolului(cu, 'vanzari').map((r) => r.proces), ['x']);
  assert.deepStrictEqual(L.rularileRolului({ ...inst, rulari: undefined }, 'vanzari'), []);
  assert.strictEqual(L.amprenta(inst), L.amprenta({ ...inst, la: 'altă dată' }), 'momentul citirii nu contează');
  const schimbat = { ...inst, elemente: inst.elemente.map((e, i) => (i === 1 ? { ...e, versiune: (e.versiune || 0) + 1 } : e)) };
  assert.notStrictEqual(L.amprenta(inst), L.amprenta(schimbat));
});

test('răspunsul agentului (pachetul 19): Markdown desfăcut în blocuri, fără semne rămase; HTML-ul din text rămâne text', () => {
  const b = L.markdown('## Ce am făcut\n\nAm bifat **doi pași** și am scris `task.js`.\nRândul doi, *cursiv*.\n\n- primul\n- [x] al doilea\n  continuat\n1. unu\n2. doi\n\n| Pas | Cine |\n|---|---|\n| bifat | **Hobbs** |\n\n```\ncod <b>\n```\n<script>x</script>');
  assert.deepStrictEqual(b.map((x) => x.fel), ['titlu', 'paragraf', 'lista', 'lista', 'tabel', 'cod', 'paragraf']);
  assert.deepStrictEqual(b[0].rand, [{ fel: 'text', text: 'Ce am făcut' }]);
  assert.deepStrictEqual(b[1].randuri[0].map((x) => x.fel), ['text', 'tare', 'text', 'cod', 'text']);
  assert.strictEqual(b[1].randuri[0][1].text, 'doi pași');
  assert.deepStrictEqual(b[1].randuri[1][1], { fel: 'cursiv', text: 'cursiv' });
  assert.deepStrictEqual([b[2].ordonata, b[2].elemente.length, b[2].elemente[1].bifa], [false, 2, true]);
  assert.strictEqual(b[2].elemente[1].rand.map((x) => x.text).join(''), 'al doilea continuat');
  assert.deepStrictEqual([b[3].ordonata, b[3].elemente.length], [true, 2]);
  assert.deepStrictEqual(b[4].randuri.length, 2, 'rândul de separare nu e rând');
  assert.deepStrictEqual(b[4].randuri[1][1], [{ fel: 'tare', text: 'Hobbs' }]);
  assert.strictEqual(b[5].text, 'cod <b>');
  assert.deepStrictEqual(b[6].randuri[0], [{ fel: 'text', text: '<script>x</script>' }]);
  const tot = JSON.stringify(b);
  assert.ok(!/\*\*|`/.test(tot), 'niciun ** sau ` rămas');
  assert.deepStrictEqual(L.inline('starea de_facut_azi rămâne'), [{ fel: 'text', text: 'starea de_facut_azi rămâne' }]);
  assert.deepStrictEqual(L.markdown(''), []);
});

// Raportul 20: la o activitate a unui rol fără agent (`agent: false`), pagina oferea „Pornește agentul (Vânzări)”.
test('rolul fără agent: doar fișa cu „agent: false” spune că nu are; unul necunoscut rămâne al serverului', () => {
  const rol = (id, areAgent) => ({ tip: 'rol', cheie: `rol:${id}`, id, titlu: id, campuri: { areAgent } });
  const idx = L.indexeaza({ ...inst, elemente: [...inst.elemente, rol('vanzari-x', false), rol('nog-x', true)] });
  assert.strictEqual(L.rolCuAgent(idx, 'vanzari-x'), false);
  assert.strictEqual(L.rolCuAgent(idx, 'nog-x'), true);
  assert.strictEqual(L.rolCuAgent(idx, 'personal-asistent'), true);
});
