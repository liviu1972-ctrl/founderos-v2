'use strict';
// Logica paginii memoriei agentului (2.11.0, contractul 1.12; memoria-agentilor.md §9; varianta B a machetei): ordinea și
// filtrul notelor, grupele după proveniență, nopțile, rezumatele rândurilor, semnul somnului sărit și textele „Pentru
// verificare” și „Nu e așa”. Pe memoria din exemplele contractului (programul le dă în FOUNDEROS_PROGRAM).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const LM = require('../pagina/memoria-logica.js');

const program = process.env.FOUNDEROS_PROGRAM || path.join(__dirname, '..', '..', '..');
const exemple = JSON.parse(fs.readFileSync(path.join(program, 'contract', 'exemple.json'), 'utf8'));
const MEM = exemple.memorie;
const AZI = '2026-11-22';
const n = (o) => ({ provenienta: 'dedus', intariri: 1, data: '2026-11-01', ultima: '2026-11-01', text: 'x', ...o });

test('zilele și numerele: „2 oct.”, alt an cu anul; „o notă”, „3 note”, „20 de note”', () => {
  assert.strictEqual(LM.zi('2026-10-02', AZI), '2 oct.');
  assert.strictEqual(LM.zi('2025-12-31', AZI), '31 dec. 2025');
  assert.strictEqual(LM.zi(null, AZI), '');
  assert.deepStrictEqual([LM.note(1), LM.note(3), LM.note(19), LM.note(20), LM.note(101), LM.note(120)], ['o notă', '3 note', '19 note', '20 de note', '101 note', '120 de note']);
  assert.strictEqual(LM.numeTema('stil-de-lucru'), 'Stil de lucru');
  assert.strictEqual(LM.fp('pe 2 oct.'), 'pe 2 oct.');
});

test('ordinea: cele mai întărite (apoi cea întărită mai de curând), cele mai noi după ziua aflării', () => {
  const l = [n({ text: 'a', intariri: 1, data: '2026-11-20', ultima: '2026-11-20' }), n({ text: 'b', intariri: 3, data: '2026-09-01', ultima: '2026-10-01' }), n({ text: 'c', intariri: 3, data: '2026-09-02', ultima: '2026-11-01' })];
  assert.deepStrictEqual(LM.ordoneaza(l, 'intarite').map((x) => x.text), ['c', 'b', 'a']);
  assert.deepStrictEqual(LM.ordoneaza(l, 'noi').map((x) => x.text), ['a', 'c', 'b']);
  assert.deepStrictEqual(l.map((x) => x.text), ['a', 'b', 'c'], 'lista primită nu se schimbă');
});

test('filtrul „Doar deduse” și grupele „de unde vin”: spuse de om, verificate, deduse; cele goale lipsesc', () => {
  const l = [n({ text: 'om', provenienta: 'om' }), n({ text: 'v', provenienta: 'sursa' }), n({ text: 'd1', intariri: 2 }), n({ text: 'd2' })];
  assert.deepStrictEqual(LM.filtreaza(l, true).map((x) => x.text), ['d1', 'd2']);
  assert.strictEqual(LM.filtreaza(l, false).length, 4);
  assert.deepStrictEqual(LM.peProvenienta(l, true).map((g) => [g.titlu, g.note.map((x) => x.text)]), [['Spuse de tine · 1', ['om']], ['Verificate · 1', ['v']], ['Deduse · 2', ['d1', 'd2']]]);
  assert.deepStrictEqual(LM.peProvenienta(l, false)[0].titlu, 'Spuse de oameni · 1');
  assert.deepStrictEqual(LM.lista(l, 'sursa', true, true).map((g) => g.titlu), ['Deduse · 2'], 'filtrul înaintea grupelor');
  assert.deepStrictEqual(LM.lista(l.slice(0, 2), 'intarite', true, true), [], 'nimic dedus: nicio listă');
  assert.deepStrictEqual(LM.lista(MEM.peDeRost, 'intarite', false, true)[0].note.map((x) => x.intariri), [...MEM.peDeRost.map((x) => x.intariri)].sort((a, b) => b - a));
  assert.strictEqual(LM.ultimaZi([n({ data: '2026-10-01', ultima: '2026-11-02' }), n({ data: '2026-11-01' })]), '2026-11-02');
});

test('nopțile și somnul: „Azi-noapte” sau „Noaptea spre …”; ce a adus; semnul abia de la două nopți fără somn', () => {
  assert.strictEqual(LM.etichetaNoapte(AZI, AZI), 'Azi-noapte');
  assert.strictEqual(LM.etichetaNoapte('2026-11-21', AZI), 'Noaptea spre 21 nov.');
  assert.deepStrictEqual([LM.ceAdus({ noi: 2, schimbari: 1 }), LM.ceAdus({ noi: 1, schimbari: 0 }), LM.ceAdus({ noi: 0, schimbari: 3 }), LM.ceAdus(null)], ['2 noi, o schimbare', 'un lucru nou', '3 schimbări', null]);
  assert.strictEqual(LM.ultimulSomn(MEM.rezumat, AZI), 'azi-noapte: 2 schimbări');
  assert.strictEqual(LM.ultimulSomn(MEM.rezumat, '2026-11-23'), 'în noaptea spre 22 nov.: 2 schimbări');
  const somn = (noptiFara) => ({ ...MEM.rezumat, somn: { ...MEM.rezumat.somn, ultima: '2026-11-19', noptiFara } });
  assert.strictEqual(LM.somnSarit(somn(1), AZI), null, 'o noapte sărită se face singură în aceeași zi');
  assert.deepStrictEqual(LM.somnSarit(somn(3), AZI), { n: 3, text: '3 nopți fără somn', ultima: '19 nov.' });
  assert.strictEqual(LM.rezumatInvatat(somn(3), AZI), 'ultima oară în noaptea spre 19 nov.');
  assert.strictEqual(LM.somnSarit({ ...MEM.rezumat, somn: { ultima: null, noptiFara: null, ultimaNoapte: null } }, AZI), null, 'fără niciun somn, niciun semn');
  const nou = { ...MEM.rezumat, peDeRost: 0, noteInTeme: 0, istoric: 0, noteleZilei: 0, carti: 0, despre: { fel: 'organizatie', peScurt: false, preferinte: 0, aflat: 0, randuri: 0 }, somn: { ultima: '2026-11-19', noptiFara: 3, ultimaNoapte: null } };
  assert.strictEqual(LM.somnSarit(nou, AZI), null, 'asistentul nou: rândurile lui spun ce va fi acolo, fără avertisment');
  assert.deepStrictEqual([LM.lucruri(1), LM.lucruri(3)], ['un lucru', '3 lucruri']);
});

test('rezumatele rândurilor: „Ce știe”, pe de rost, teme, despre, cărți, istoric; asistentul nou spune ce va fi acolo', () => {
  const r = MEM.rezumat;
  assert.strictEqual(LM.rezumatCeStie(r, AZI, null), '3 pe de rost · o temă · nicio carte · azi-noapte: 2 schimbări');
  assert.strictEqual(LM.rezumatCeStie({ ...r, carti: 5, cartiVechi: 1 }, AZI, 'ssm@3.0.0'), 'meseria, din pachet · 3 pe de rost · o temă · 5 cărți, una veche · azi-noapte: 2 schimbări');
  assert.strictEqual(LM.frazaCeStie(r), '3 note pe de rost din 20, alte 2 într-o temă. Nicio carte încă.');
  assert.strictEqual(LM.frazaCeStie({ ...r, carti: 2, semne: 1, teme: 6, noteInTeme: 12 }), '3 note pe de rost din 20, alte 12 în 6 teme. 2 cărți, cu un semn.');
  assert.strictEqual(LM.rezumatPeDeRost(r, true), '3 din 20 · întâi îndreptările tale');
  assert.strictEqual(LM.rezumatPeDeRost(r, false), '3 din 20 · întâi îndreptările oamenilor');
  assert.strictEqual(LM.rezumatTeme(r), 'o temă · 2 note · le deschide când treaba o cere');
  assert.strictEqual(LM.rezumatDespre(r), 'pe scurt · o preferință · un lucru aflat');
  assert.strictEqual(LM.rezumatDespre({ ...r, despre: { ...r.despre, preferinte: 6, aflat: 4 } }), 'pe scurt · 6 preferințe · 4 lucruri aflate');
  assert.strictEqual(LM.rezumatDespre({ ...r, despre: { fel: 'organizatie', peScurt: false, preferinte: 0, aflat: 0, randuri: 4 } }, 'Tipografia Delta'), '4 lucruri despre Tipografia Delta');
  assert.strictEqual(LM.rezumatCarti({ ...r, carti: 5, cartiVechi: 1, semne: 8, deReverificat: 2 }), '5 cărți, una veche · 8 semne, 2 de reverificat');
  assert.strictEqual(LM.rezumatIstoric(r), 'o notă ieșită din față · caută în ele');
  assert.strictEqual(LM.rezumatIstoric({ ...r, istoric: 8 }), '8 note ieșite din față · caută în ele');
  const nou = { ...r, peDeRost: 0, teme: 0, noteInTeme: 0, istoric: 0, noteleZilei: 0, carti: 0, semne: 0, despre: { fel: 'profil', peScurt: false, preferinte: 0, aflat: 0, randuri: 0 }, somn: { ultima: null, noptiFara: null, ultimaNoapte: null } };
  assert.strictEqual(LM.gol(nou), true);
  assert.strictEqual(LM.rezumatCeStie(nou, AZI, null), 'nimic învățat încă · învață din ce lucrați împreună');
  assert.deepStrictEqual([LM.rezumatInvatat(nou, AZI), LM.rezumatPeDeRost(nou, true), LM.rezumatTeme(nou), LM.rezumatDespre(nou), LM.rezumatCarti(nou), LM.rezumatIstoric(nou)],
    ['nimic încă', 'nimic încă · încap 20', 'nicio temă încă', 'nimic încă', 'nicio carte încă', 'gol']);
});

test('nota desfăcută: numele ei doar la „Pentru verificare”; „Nu e așa” pleacă la asistent cu nota citată; ieșirea din față, în istoric', () => {
  const nota = MEM.peDeRost[0];
  assert.match(LM.pentruVerificare(nota), new RegExp(`^numele notei: ${nota.nume} · pe de rost \\(tema ${nota.tema}\\) · spus de om$`));
  assert.match(LM.nuEAsa(nota, AZI), new RegExp(`despre nota „${nota.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}” \\(${nota.nume}, pe de rost`));
  assert.match(LM.nuEAsa(nota, AZI), /: nu e așa\. Ce e de fapt, îți spune mai jos\.$/);
  const ist = exemple.istoricMemorie.istoric.note[0];
  assert.strictEqual(LM.iesitText(ist, AZI), 'înlocuită pe 22 nov.');
  assert.strictEqual(LM.iesitText(nota, AZI), null);
  assert.strictEqual(LM.provenienta(nota, true), 'spus de tine');
  assert.strictEqual(LM.provenienta({ provenienta: 'sursa' }, true), 'verificat');
  assert.deepStrictEqual(Object.keys(LM.MISCARI).sort(), ['adaugat', 'coborat', 'contopit', 'contopita', 'inlocuit', 'inlocuita', 'intarit', 'retras', 'urcat']);
});

// 2.13.0 (24 nov.): somnul e al locului, nu al unui agent; un singur rând liniștit, cu ultima rulare și costul ei.
test('somnul locului: rândul programului, cu ultima rulare (azi-noapte, ieri, nimic nou, căzut) și costul ei; fără proces, nimic', () => {
  const proces = { tip: 'proces', id: 'consolidare', campuri: { grup: 'founderos', declansator: { cand: 'în fiecare noapte, între 1 și 5' } } };
  const acum = new Date(2026, 10, 24, 10, 0);
  const la = (zi, ora, min) => new Date(2026, 10, zi, ora, min).toISOString();
  const inst = (rulari) => ({ elemente: [proces], rulari });
  assert.strictEqual(LM.somnulLocului({ elemente: [], rulari: [] }, acum), null, 'un loc fără somn');
  assert.strictEqual(LM.somnulLocului({ elemente: [{ ...proces, campuri: { ...proces.campuri, grup: null } }], rulari: [] }, acum), null, 'un proces „consolidare” al locului nu e somnul');
  assert.deepStrictEqual(LM.somnulLocului(inst([]), acum), { text: 'founderOS pune memoria în ordine în fiecare noapte, între 1 și 5.', ultima: 'n-a rulat încă', rau: false });
  const r = (o) => ({ proces: 'consolidare', activitate: null, rol: null, task: null, rezumat: null, cost: null, ...o });
  assert.strictEqual(LM.somnulLocului(inst([r({ la: la(24, 2, 7), rezultat: 'reusita', cost: 0.0412 })]), acum).ultima, 'ultima dată: azi-noapte, la 2:07 · 0,04 $');
  assert.strictEqual(LM.somnulLocului(inst([r({ la: la(23, 3, 15), rezultat: 'sarita', rezumat: 'nimic nou' })]), acum).ultima, 'ultima dată: ieri, la 3:15 · nimic nou, fără model');
  const cazut = LM.somnulLocului(inst([r({ la: la(20, 1, 30), rezultat: 'esuata', rezumat: 'Somnul locului a căzut: x' })]), acum);
  assert.deepStrictEqual([cazut.ultima, cazut.rau], ['ultima dată: 20 nov., la 1:30 · a căzut', true]);
  // doar rularea somnului, cea mai nouă (rulările vin cele mai noi întâi)
  assert.strictEqual(LM.somnulLocului(inst([r({ proces: 'dimineata', la: la(24, 8, 0), rezultat: 'reusita', cost: 1 }), r({ la: la(24, 1, 5), rezultat: 'reusita', cost: 0.1 }), r({ la: la(23, 1, 5), rezultat: 'reusita', cost: 0.2 })]), acum).ultima, 'ultima dată: azi-noapte, la 1:05 · 0,10 $');
});
