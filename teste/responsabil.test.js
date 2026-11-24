'use strict';
// Cel mai apropiat responsabil (metodologia 1.3, §2 și §9; docs/memoria-organizatiei.md §4): tabelul din metodologie,
// urcarea, observația despre un rol, organizația cu un singur om. Din v1 (`punte-fise-responsabil.test.js`, „Ale mele”):
// omul răspunde de ce are scris pe numele lui și de ce continuă asistentul lui.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const r = require('../nucleu/responsabil');

const RADACINA = path.join(__dirname, '..');

function scrie(dir, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}

const MEMBRI = ['liviu', 'madalina', 'luciana', 'andreea', 'radu', 'ana', 'ioana'];
const membri = (ids, admin = []) => `membri:\n${ids.map((x) => `  - id: ${x}\n    nume: ${x}\n${admin.includes(x) ? '    nivel: admin\n' : ''}`).join('')}`;

// Organizația cu toți responsabilii scriși, pe ambele sisteme.
function plin({ loc: locYaml = 'id: delta\nfel: organizatie\nresponsabil: om:liviu\nadmin_agenti: liviu\n', oameni = MEMBRI } = {}) {
  const loc = temp('founderos-responsabil-');
  scrie(loc, {
    'loc.yaml': locYaml,
    'membri.yaml': membri(oameni, ['liviu']),
    'roluri/vanzari/fisa.md': '---\nid: vanzari\ntitular: madalina\n---\n',
    'roluri/negociator/fisa.md': '---\nid: negociator\ntitular: [luciana, andreea]\n---\n',
    'roluri/ssm/fisa.md': '---\nid: ssm\n---\n',
    'operational/macroprocese/flux-de-valoare.md': '---\nid: flux-de-valoare\ntitlu: "Fluxul de Valoare"\ncod: MP01\nresponsabil: om:andreea\n---\n',
    'operational/procese/ofertare/proces.md': '---\nid: ofertare\ntitlu: "Ofertare"\nmacroproces: flux-de-valoare\nresponsabil: rol:vanzari\nactivitati: [calcul-pret]\nsubprocese:\n  - { id: negociere, dupa: calcul-pret, cand: "clientul cere alt preț", activitati: [recalculare], responsabil: negociator }\n---\n',
    'operational/procese/ofertare/activitati/calcul-pret.md': '---\nid: calcul-pret\nrol: vanzari\n---\n',
    'operational/procese/ofertare/activitati/recalculare.md': '---\nid: recalculare\nrol: negociator\n---\n',
    'crestere/strategii/digitalizare.md': '---\nid: digitalizare\ntitlu: "Digitalizare"\nresponsabil: om:radu\n---\n',
    'crestere/proiecte/crm/proiect.md': '---\ntip: proiect\nid: crm\ntitlu: "CRM"\nstrategie: digitalizare\nresponsabil: om:ana\nstare: activ\n---\n',
    'crestere/proiecte/crm/livrabile/lista.md': '---\ntip: livrabil\nid: lista\ntitlu: "Lista"\nresponsabil: om:ioana\nstare: de_facut\n---\n',
  });
  return loc;
}

const scurt = (c) => ({ om: c.seOcupa.om, rol: c.seOcupa.rol, la: c.seOcupa.la, vad: c.vad.map((x) => x.om) });

test('tabelul din metodologie (§9): cine se ocupă și cine vede, pe fiecare rând', () => {
  const loc = plin();
  const tabel = {
    'subproces:ofertare/negociere': { om: 'luciana', rol: 'negociator', la: 'subproces:ofertare/negociere', vad: ['madalina', 'liviu'] },
    'proces:ofertare': { om: 'madalina', rol: 'vanzari', la: 'proces:ofertare', vad: ['andreea', 'liviu'] },
    'activitate:ofertare/calcul-pret': { om: 'madalina', rol: 'vanzari', la: 'proces:ofertare', vad: ['andreea', 'liviu'] },
    'caz:ofertare-20261112-ab12cd34': { om: 'madalina', rol: 'vanzari', la: 'proces:ofertare', vad: ['andreea', 'liviu'] },
    'macroproces:flux-de-valoare': { om: 'andreea', rol: null, la: 'macroproces:flux-de-valoare', vad: ['liviu'] },
    'livrabil:crm/lista': { om: 'ioana', rol: null, la: 'livrabil:crm/lista', vad: ['ana', 'radu', 'liviu'] },
    'proiect:crm': { om: 'ana', rol: null, la: 'proiect:crm', vad: ['radu', 'liviu'] },
    'strategie:digitalizare': { om: 'radu', rol: null, la: 'strategie:digitalizare', vad: ['liviu'] },
  };
  for (const [el, asteptat] of Object.entries(tabel)) assert.deepStrictEqual(scurt(r.cine(loc, el)), asteptat, el);
  // nimic anume: responsabilul organizației, fără nimeni deasupra
  for (const nimic of [null, undefined, '', 'organizatie']) assert.deepStrictEqual(scurt(r.cine(loc, nimic)), { om: 'liviu', rol: null, la: 'organizatie', vad: [] });
  // la un rol cu doi titulari răspund amândoi; primul e cel care primește
  assert.deepStrictEqual(r.responsabil(loc, 'subproces:ofertare/negociere').oameni, ['luciana', 'andreea']);
  // activitatea din subproces: subprocesul e cel mai apropiat
  assert.strictEqual(r.responsabil(loc, 'activitate:ofertare/recalculare').la, 'subproces:ofertare/negociere');
  // ce s-a găsit, cum era scris, și dacă a urcat
  const p = r.responsabil(loc, 'activitate:ofertare/calcul-pret');
  assert.deepStrictEqual([p.scris, p.din, p.urcat, p.singur], ['rol:vanzari', 'responsabil', true, false]);
  assert.strictEqual(r.responsabil(loc, 'proces:ofertare').urcat, false);
  assert.deepStrictEqual(r.lant(loc, 'activitate:ofertare/recalculare'), ['activitate:ofertare/recalculare', 'subproces:ofertare/negociere', 'proces:ofertare', 'macroproces:flux-de-valoare', 'organizatie']);
  assert.deepStrictEqual(r.lant(loc, 'livrabil:crm/lista'), ['livrabil:crm/lista', 'proiect:crm', 'strategie:digitalizare', 'organizatie']);
});

test('urcarea: un responsabil care lipsește trece răspunderea la cel de deasupra (S63)', () => {
  const loc = plin();
  // subproces fără responsabil, al unui proces fără responsabil: macroprocesul
  scrie(loc, { 'operational/procese/ofertare/proces.md': '---\nid: ofertare\nmacroproces: flux-de-valoare\nactivitati: [calcul-pret]\nsubprocese:\n  - { id: negociere, activitati: [recalculare] }\n---\n' });
  assert.deepStrictEqual(scurt(r.cine(loc, 'subproces:ofertare/negociere')), { om: 'andreea', rol: null, la: 'macroproces:flux-de-valoare', vad: ['liviu'] });
  // fără responsabil la macroproces: organizația
  scrie(loc, { 'operational/macroprocese/flux-de-valoare.md': '---\nid: flux-de-valoare\n---\n' });
  assert.deepStrictEqual(scurt(r.cine(loc, 'activitate:ofertare/recalculare')), { om: 'liviu', rol: null, la: 'organizatie', vad: [] });
  // un rol fără titular e ca un responsabil care lipsește; la fel un om care nu mai e membru
  scrie(loc, { 'operational/procese/ofertare/proces.md': '---\nid: ofertare\nmacroproces: flux-de-valoare\nresponsabil: rol:ssm\nactivitati: [calcul-pret]\n---\n' });
  assert.strictEqual(r.responsabil(loc, 'proces:ofertare').la, 'organizatie');
  scrie(loc, { 'crestere/proiecte/crm/proiect.md': '---\ntip: proiect\nid: crm\nstrategie: digitalizare\nresponsabil: om:george\nstare: activ\n---\n' });
  assert.deepStrictEqual(scurt(r.cine(loc, 'proiect:crm')), { om: 'radu', rol: null, la: 'strategie:digitalizare', vad: ['liviu'] });
  // elementul care nu există: cel de deasupra (livrabilul lipsă urcă la proiectul lui, apoi la strategie), altfel organizația
  for (const el of ['proces:nu-exista', 'proiect:nu-exista', 'livrabil:crm/nu-exista', 'caz:alt-proces-2026-11-12', 'macroproces:x', 'strategie:x']) assert.strictEqual(r.responsabil(loc, el).om, el.startsWith('livrabil') ? 'radu' : 'liviu', el);
  // o formă necunoscută nu e element
  assert.strictEqual(r.element('task:t-20261112-abcd2345'), null);
  assert.strictEqual(r.responsabil(loc, 'altceva').la, 'organizatie');
});

test('organizația fără responsabil scris: administratorul agenților, apoi un administrator, apoi primul membru', () => {
  assert.deepStrictEqual(Object.values((({ om, din, scris }) => ({ om, din, scris }))(r.responsabil(plin({ loc: 'id: delta\nfel: organizatie\nadmin_agenti: madalina\n' }), null))), ['madalina', 'admin_agenti', null]);
  // administratorul agenților care nu e membru nu răspunde: primul administrator din membri.yaml
  assert.deepStrictEqual([r.responsabil(plin({ loc: 'id: delta\nfel: organizatie\nadmin_agenti: george\n' })).om, r.responsabil(plin({ loc: 'id: delta\nfel: organizatie\n' })).din], ['liviu', 'admin']);
  // fără nimic scris: nimeni, iar programul nu se oprește
  const gol = temp('founderos-responsabil-');
  scrie(gol, { 'loc.yaml': 'id: x\nfel: organizatie\n' });
  assert.deepStrictEqual([r.responsabil(gol, 'proces:ofertare').om, r.cine(gol, 'proces:ofertare').vad], [null, []]);
  // locul personal e al omului lui
  const pers = temp('founderos-responsabil-');
  scrie(pers, { 'loc.yaml': 'id: personal\nfel: personal\n', 'membri.yaml': membri(['ilinca']) });
  assert.strictEqual(r.responsabil(pers, 'proces:ofertare').om, 'ilinca');
});

test('despre un rol: titularul, apoi responsabilul organizației (memoria-organizatiei §4)', () => {
  const loc = plin();
  assert.deepStrictEqual(scurt(r.cine(loc, 'rol:vanzari')), { om: 'madalina', rol: 'vanzari', la: 'rol:vanzari', vad: ['liviu'] });
  assert.deepStrictEqual(scurt(r.cine(loc, 'rol:ssm')), { om: 'liviu', rol: null, la: 'organizatie', vad: [] });
  assert.strictEqual(r.responsabil(loc, 'rol:nu-exista').om, 'liviu');
});

test('organizația cu un singur om: el răspunde de toate, fără nimeni deasupra', () => {
  const loc = plin({ oameni: ['liviu'] });
  for (const el of ['proces:ofertare', 'subproces:ofertare/negociere', 'livrabil:crm/lista', 'rol:vanzari', 'strategie:digitalizare', null]) {
    const c = r.cine(loc, el);
    assert.deepStrictEqual([c.seOcupa.om, c.seOcupa.oameni, c.seOcupa.singur, c.vad], ['liviu', ['liviu'], true, []], String(el));
  }
  assert.strictEqual(r.responsabil(plin(), 'proces:ofertare').singur, false);
});

test('v1, „Ale mele”: omul răspunde de ce e pe numele lui, direct, prin rol sau prin asistentul lui', () => {
  const loc = plin();
  assert.strictEqual(r.raspunde(loc, 'proiect:crm', 'radu'), false);
  scrie(loc, { 'crestere/proiecte/crm/proiect.md': '---\ntip: proiect\nid: crm\nresponsabil: om:radu\nstare: activ\n---\n' });
  assert.strictEqual(r.raspunde(loc, 'proiect:crm', 'radu'), true);
  scrie(loc, { 'crestere/proiecte/crm/proiect.md': '---\ntip: proiect\nid: crm\nresponsabil: asistent:radu\nstare: activ\n---\n' });
  assert.strictEqual(r.raspunde(loc, 'proiect:crm', 'radu'), true, 'o continuă');
  assert.strictEqual(r.raspunde(loc, 'subproces:ofertare/negociere', 'andreea'), true, 'al doilea titular al rolului');
});

test('comanda model.js responsabil', () => {
  const loc = plin();
  const rul = (...a) => spawnSync(process.execPath, [path.join(RADACINA, 'model.js'), 'responsabil', ...a, '--loc', loc], { encoding: 'utf8' });
  const p = rul('proces:ofertare');
  assert.strictEqual(p.status, 0, p.stdout);
  assert.deepStrictEqual(scurt(JSON.parse(p.stdout)), { om: 'madalina', rol: 'vanzari', la: 'proces:ofertare', vad: ['andreea', 'liviu'] });
  assert.strictEqual(JSON.parse(rul().stdout).seOcupa.om, 'liviu');
  const gresit = rul('proces');
  assert.deepStrictEqual([gresit.status, JSON.parse(gresit.stdout).eroare], [1, 'validare']);
});
