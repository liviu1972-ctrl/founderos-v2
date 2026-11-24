'use strict';
// Logica paginilor memoriei organizației (2.12.0, contractul 1.13; macheta m): rezumatele rândurilor, cuvintele pe
// limba omului, alegerile cu recomandarea întâi, unde stă contrazicerea în dimineață și „Țin de”. Pe memoria și pe
// dimineața din exemplele contractului (programul le dă în FOUNDEROS_PROGRAM).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const LO = require('../pagina/memoria-org-logica.js');

const program = process.env.FOUNDEROS_PROGRAM || path.join(__dirname, '..', '..', '..');
const exemple = JSON.parse(fs.readFileSync(path.join(program, 'contract', 'exemple.json'), 'utf8'));
const MO = exemple.memorieOrganizatie;
const DIM = exemple.dimineata;
const AZI = '2026-11-24';

test('cuvintele: zilele, numerele, genitivul prenumelui', () => {
  assert.deepStrictEqual([LO.zi('2026-11-23', AZI), LO.zi('2025-06-03', AZI), LO.zi(null, AZI)], ['23 nov.', '3 iun. 2025', '']);
  assert.deepStrictEqual([LO.cate(1, 'o hotărâre', 'hotărâri'), LO.cate(7, 'o hotărâre', 'hotărâri'), LO.cate(21, 'un fapt', 'fapte')], ['o hotărâre', '7 hotărâri', '21 de fapte']);
  assert.deepStrictEqual([LO.al('Luciana Pop'), LO.al('Sergiu Ene'), LO.al('Andreea')], ['Lucianei', 'lui Sergiu', 'Andreei']);
  assert.strictEqual(LO.mii(5200), '5.200');
});

test('rezumatele rândurilor, din rezumatul memoriei (instantaneul) și pentru o organizație nouă', () => {
  const rez = MO.rezumat;
  assert.strictEqual(LO.rezumatInvatat(rez, AZI), 'azi-noapte: un fapt nou, o hotărâre, o observație');
  assert.strictEqual(LO.rezumatCeStie(rez, AZI), 'azi-noapte: un fapt nou, o hotărâre, o observație · 3 pagini de cunoaștere, una veche');
  assert.strictEqual(LO.frazaCeStie(rez), 'Regulamentul, 2 hotărâri, 3 pagini de cunoaștere și standardele a 3 procese.');
  assert.strictEqual(LO.rezumatRegulament(rez.regulament, AZI, null, 'Luciana Pop'), 'o pagină · 8 reguli');
  assert.strictEqual(LO.rezumatRegulament({ ...rez.regulament, schimbatLa: '2026-11-23' }, AZI, 'Luciana Pop'), 'o pagină · 8 reguli · schimbat pe 23 nov., de Luciana');
  assert.strictEqual(LO.rezumatRegulament({ ...rez.regulament, caractere: 5200, peste: true }, AZI), 'peste o pagină (5.200 de caractere) · 8 reguli');
  assert.strictEqual(LO.rezumatHotarari(rez.hotarari, AZI, 'Luciana Pop'), '2 hotărâri · ultima pe 23 nov., a Lucianei');
  assert.strictEqual(LO.rezumatCunoastere(rez.cunoastere), '3 pagini pe subiecte · 9 fapte, fiecare cu sursa lui');
  assert.strictEqual(LO.rezumatStandarde(rez.standarde, AZI), '4 procese, 3 cu standard');
  assert.strictEqual(LO.rezumatStandarde({ ...rez.standarde, cuStandard: 4, schimbatLa: '2026-11-19' }, AZI), '4 procese · ultimul schimbat pe 19 nov.');
  // organizația nouă: fiecare rând spune ce va fi acolo
  const gol = { responsabil: 'om:luciana', regulament: { reguli: 0, caractere: 0, peste: false, schimbatLa: null, schimbatDe: null }, hotarari: { numar: 0, valabile: 0, ultima: null }, cunoastere: { pagini: 0, note: 0, vechi: 0 }, standarde: { procese: 0, cuStandard: 0, schimbatLa: null }, somn: { ultima: null, noptiFara: null, ultimaNoapte: null } };
  assert.strictEqual(LO.gol(gol), true);
  assert.deepStrictEqual([LO.rezumatCeStie(gol, AZI), LO.rezumatInvatat(gol, AZI), LO.rezumatRegulament(gol.regulament, AZI, null, 'Luciana Pop'), LO.rezumatHotarari(gol.hotarari, AZI), LO.rezumatCunoastere(gol.cunoastere), LO.rezumatStandarde(gol.standarde, AZI)],
    ['nimic încă · se umple din lucrul vostru, în fiecare noapte', 'nimic încă', 'gol · îl scrie Luciana', 'niciuna încă', 'nicio pagină încă', 'niciun proces încă']);
  assert.strictEqual(LO.ceAAdus({ data: AZI, fapte: 2, schimbari: 1, hotarari: 0, observatii: 3, note: 1 }), '2 fapte noi, un fapt schimbat, 3 observații, o notă a unei discuții');
});

test('pagina cunoașterii: rezumatul, cu rolul, omul, faptele și ziua; termenul pe limba omului', () => {
  const p = MO.cunoastere.find((x) => x.veche);
  assert.ok(p, 'o pagină veche în exemple');
  assert.strictEqual(LO.subPagina(p, 'Producție', AZI), `rolul Producție · Sergiu · ${p.numarNote} fapte · ${LO.zi(p.ultima, AZI)}`);
  assert.deepStrictEqual([LO.seVerifica('trimestrial'), LO.seVerifica('lunar'), LO.seVerifica(null)], ['la 3 luni', 'lunar', 'nespus']);
});

test('două vorbe diferite: alegerile cu recomandarea întâi, textul de după închidere', () => {
  const r = DIM.deInchis.flatMap((g) => g.randuri).find((x) => x.fel === 'contrazicere');
  const a = LO.alegeri(r.alegeri, r.recomandare);
  assert.deepStrictEqual(a.map((x) => [x.text, x.recomandata]), [['Rămâne ce a spus Andreea', true], ['Rămâne ce a spus Luciana', false], ['Amândouă, fiecare la cazul ei', false]]);
  assert.strictEqual(a[0].alegere, 'rămâne ce a spus Andreea', 'alegerea trimisă e textul programului, întocmai');
  assert.strictEqual(LO.cineASpus(r.vorbe), 'Luciana și Andreea');
  assert.strictEqual(LO.textInchis('rămâne ce a spus Andreea', r.vorbe, 'amândouă, fiecare la cazul ei'), 'Rămâne vorba Andreei. Vorba Lucianei trece în istoric la noapte; Luciana află dimineața, printr-un rând.');
  assert.strictEqual(LO.textInchis('amândouă, fiecare la cazul ei', r.vorbe, 'amândouă, fiecare la cazul ei'), 'Rămân amândouă, fiecare la cazul ei. Luciana și Andreea află dimineața, printr-un rând.');
  assert.deepStrictEqual(LO.alegeri(['a', 'b'], null).map((x) => x.text), ['A', 'B'], 'fără recomandare, ordinea observației');
  // motivul: sprijinul din memorie pe limba omului; numele unei note nu se arată
  assert.strictEqual(LO.motivul(r.motiv), 'legătoria scoate cel mult 1.200 de broșuri pe zi');
  assert.deepStrictEqual([LO.motivul('regulamentul cere PDF (reguli.md)'), LO.motivul('așa s-a hotărât (2026-11-20-ofertele-in-pdf)'), LO.motivul(null)], ['regulamentul cere PDF (regulamentul)', 'așa s-a hotărât (o hotărâre)', '']);
});

test('dimineața: contrazicerea e cererea mare doar când nimic nu e înaintea ei; altfel, un rând; observația ei nu apare de două ori', () => {
  const d = LO.despartite(DIM);
  assert.strictEqual(d.contraziceri.length, 1);
  assert.deepStrictEqual(d.unCuvant.map((x) => x.fel).sort(), ['nota-de-reverificat', 'pagina-veche']);
  const c = d.contraziceri[0];
  const obs = { element: { cheie: `observatie:${c.observatie}` } };
  const liv = { element: { cheie: 'livrabil:catalog/final' } };
  const task = { element: { cheie: 'task:t-20261124-aaaaaaaa' } };
  const prima = LO.ordinea([obs, liv, task], d.contraziceri);
  assert.deepStrictEqual([prima.mare === c, prima.contraziceriRand.length, prima.cereri.map((x) => x.element.cheie)], [true, 0, [liv.element.cheie, task.element.cheie]]);
  const dupa = LO.ordinea([liv, obs, task], d.contraziceri);
  assert.deepStrictEqual([dupa.mare, dupa.contraziceriRand, dupa.cereri.map((x) => x.element.cheie)], [null, [c], [liv.element.cheie, task.element.cheie]]);
  // de ea răspunde, dar nu e printre cererile lui (nu e titularul rolului): întâi
  assert.strictEqual(LO.ordinea([liv], d.contraziceri).mare, c);
  assert.deepStrictEqual(LO.despartite(null), { contraziceri: [], unCuvant: [], deAflat: [], adunate: [] });
});

test('„Țin de”: cele noi rând cu rând, cele din zilele trecute într-un rând; ce s-a ales acum nu se mai numără', () => {
  const lista = { organizatii: [{ id: 'delta', nume: 'Tipografia Delta', peCalculator: true,
    noi: [{ nume: 'n-a1', text: 'A', sursa: 'discuția „Planul săptămânii”', provenienta: 'spus de om', data: AZI }, { nume: 'n-a2', text: 'B', sursa: 'discuția „Planul săptămânii”', provenienta: 'dedus de model', data: AZI }],
    vechi: [{ nume: 'n-b1', text: 'C', sursa: 'x', provenienta: 'spus de om', data: '2026-11-17' }, { nume: 'n-b2', text: 'D', sursa: 'x', provenienta: 'spus de om', data: '2026-11-17' }], adunat: '2 lucruri țin de Tipografia Delta, nehotărâte' }], nehotarate: 4 };
  const [o] = LO.tinDe(lista, {});
  assert.deepStrictEqual([o.deAles.length, o.vechiNehotarate.length, o.adunat], [2, 2, '2 lucruri țin de Tipografia Delta, nehotărâte']);
  const [o2] = LO.tinDe(lista, { 'n-a1': 'du', 'n-b1': 'inchis' });
  assert.deepStrictEqual([o2.deAles.map((x) => x.nume), o2.noi.length, o2.adunat], [['n-a2'], 2, 'Un lucru ține de Tipografia Delta, nehotărât']);
  assert.strictEqual(LO.etichetaTinDe(lista), '4 țin de Tipografia Delta');
  assert.strictEqual(LO.etichetaTinDe({ organizatii: [] }), null);
  assert.deepStrictEqual([LO.deUndeTinDe(lista.organizatii[0].noi[0], 'Iris'), LO.deUndeTinDe(lista.organizatii[0].noi[1], 'Iris')], ['din discuția „Planul săptămânii”', 'dedus de Iris din discuția „Planul săptămânii”']);
});
