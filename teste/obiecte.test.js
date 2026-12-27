'use strict';
// Obiectele organizației și promisiunea de valoare (metodologia 1.4, §3 și §3a; nucleu/obiecte.js): formatul, citirea
// îngăduitoare, responsabilul socotit, golurile „de lămurit” (fără să oprească nimic) și verificarea formei. Un scenariu
// din §17 pe fiecare gol nou: S134 (predarea fără criteriu), S135 (două nume pentru același lucru), S136 (organizația
// fără promisiune).
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const m = require('../nucleu/model');
const o = require('../nucleu/obiecte');

const RADACINA = path.join(__dirname, '..');

function scrie(dir, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}

// Tipografia Delta, inventată: „Ofertare”, cu calificarea leadului (vânzări) și redactarea ofertei (ofertant).
function delta({ cuPromisiune = false, cuCriteriu = false } = {}) {
  const loc = temp('founderos-obiecte-');
  scrie(loc, {
    'loc.yaml': 'id: delta\nnume: "Tipografia Delta"\nfel: organizatie\nadmin_agenti: ana\nresponsabil: om:ana\n',
    'membri.yaml': 'membri:\n  - id: ana\n    nume: Ana\n    nivel: admin\n  - id: dan\n    nume: Dan\n',
    'roluri/vanzari/fisa.md': '---\nid: vanzari\nfunctie: "Vânzări"\ntitular: dan\n---\n',
    'roluri/ofertant/fisa.md': '---\nid: ofertant\nfunctie: "Ofertare"\ntitular: ana\n---\n',
    'operational/procese/ofertare/proces.md': '---\nid: ofertare\ntitlu: "Ofertare"\nresponsabil: om:dan\nrezultat: "oferta trimisă"\nactivitati: [calificare, redactare]\n---\n',
    'operational/procese/ofertare/activitati/calificare.md': `---\nid: calificare\ntitlu: "Calificarea leadului"\nrol: vanzari\nintrare: { obiect: lead, stare: necalificat }\nrezultat: { obiect: lead, stare: calificat }\n${cuCriteriu ? 'criteriu_predare: "are buget, termen și persoană de contact"\n' : ''}---\n`,
    'operational/procese/ofertare/activitati/redactare.md': '---\nid: redactare\ntitlu: "Crearea ofertei"\nrol: ofertant\nintrare: { obiect: lead, stare: calificat }\nrezultat:\n  - { obiect: oferta, stare: ciorna }\n  - "în Drive"\n---\n',
    'operational/obiecte/lead.md': '---\nid: lead\ntitlu: "Lead"\nalte_nume: [client potențial]\nstari:\n  - { id: necalificat, titlu: "necalificat" }\n  - { id: calificat, titlu: "calificat", criteriu: "are buget și termen" }\nunde: "MiniCRM"\n---\n\nCineva care ar putea cumpăra.\n',
    'operational/obiecte/oferta.md': '---\nid: oferta\ntitlu: "Ofertă"\nstari:\n  - { id: ciorna, titlu: "ciornă" }\n  - trimisă\n---\n\nPrețul și condițiile propuse unui client.\n',
  });
  if (cuPromisiune) scrie(loc, { 'promisiune.md': '---\npromisiunea: "Tipăriturile ajung la client gata de folosit, în 48 de ore."\nresponsabil: om:ana\nrevizuire: anual\nprofiluri:\n  - { cui: "asistenții de evenimente", nevoia: "materiale la timp", produsul: "tipar digital", unicitatea: "48 de ore", beneficiul: "evenimentul pornește la oră" }\n---\n\nCiorna de la onboarding.\n' });
  return loc;
}

test('trimiterile unei activități: textul de azi, forma { obiect, stare }, liste amestecate; criteriul de predare', () => {
  assert.deepStrictEqual(o.trimiteri('cererea clientului'), { obiecte: [], text: 'cererea clientului', faraObiect: 0 });
  assert.deepStrictEqual(o.trimiteri({ obiect: 'lead', stare: 'calificat' }), { obiecte: [{ obiect: 'lead', stare: 'calificat' }], text: null, faraObiect: 0 });
  assert.deepStrictEqual(o.trimiteri([{ obiect: 'oferta' }, 'în Drive', { stare: 'x' }, '']), { obiecte: [{ obiect: 'oferta', stare: null }], text: 'în Drive', faraObiect: 1 });
  assert.deepStrictEqual(o.trimiteri(null), { obiecte: [], text: null, faraObiect: 0 });
  assert.strictEqual(o.criteriuPredare({ criteriu_predare: 'PDF-ul în Drive' }), 'PDF-ul în Drive');
  // citit îngăduitor și din forma rezultatului
  assert.strictEqual(o.criteriuPredare({ rezultat: { obiect: 'oferta', criteriu_predare: 'verificată' } }), 'verificată');
  assert.strictEqual(o.criteriuPredare({ rezultat: 'text' }), null);
  assert.deepStrictEqual([o.slug('Ofertă trimisă'), o.slug('  Client potențial '), o.slug('')], ['oferta-trimisa', 'client-potential', '']);
});

test('obiectele: forma, stările scrise ca text, găsite după id, nume și alte nume; textul gata de arătat', () => {
  const loc = delta();
  const L = o.obiecte(loc);
  assert.deepStrictEqual(L.map((x) => x.id), ['lead', 'oferta']);
  assert.deepStrictEqual(L[0], { id: 'lead', titlu: 'Lead', alteNume: ['client potențial'], stari: [{ id: 'necalificat', titlu: 'necalificat', criteriu: null }, { id: 'calificat', titlu: 'calificat', criteriu: 'are buget și termen' }], unde: 'MiniCRM', repere: [], text: 'Cineva care ar putea cumpăra.', cale: 'operational/obiecte/lead.md' });
  // o stare scrisă ca text: id-ul din nume
  assert.deepStrictEqual(L[1].stari[1], { id: 'trimisa', titlu: 'trimisă', criteriu: null });
  assert.strictEqual(o.gaseste(L, 'Client potențial').id, 'lead');
  assert.strictEqual(o.gaseste(L, 'Ofertă').id, 'oferta');
  assert.strictEqual(o.gaseste(L, 'factura'), null);
  assert.deepStrictEqual(o.rezolva(L, { obiect: 'oferta', stare: 'trimisă' }), { obiect: 'oferta', scris: 'oferta', stare: 'trimisa', stareScrisa: 'trimisă', text: 'Ofertă (trimisă)' });
  assert.deepStrictEqual(o.rezolva(L, { obiect: 'factura', stare: 'emisa' }), { obiect: null, scris: 'factura', stare: null, stareScrisa: 'emisa', text: 'factura (emisa)' });
  // activitatea: textul intrării și al rezultatului, cu obiectele întâi; formele, așa cum sunt scrise
  const a = m.activitate(loc, 'ofertare', 'redactare');
  assert.deepStrictEqual([a.intrare, a.rezultat, a.intrari, a.rezultate, a.criteriuPredare], ['Lead (calificat)', 'Ofertă (ciornă); în Drive', [{ obiect: 'lead', stare: 'calificat' }], [{ obiect: 'oferta', stare: 'ciorna' }], null]);
  assert.throws(() => o.obiect(loc, 'factura'), (e) => e.cod === 'lipsa');
  assert.throws(() => o.obiect(loc, '../lead'), (e) => e.cod === 'lipsa');
  assert.strictEqual(o.obiect(loc, 'lead').titlu, 'Lead');
});

test('cine face și cine primește un obiect; responsabilul lui, socotit: al procesului care îl face, altfel al organizației', () => {
  const loc = delta();
  const F = o.folosiri(loc);
  assert.deepStrictEqual(F.get('lead'), { fac: [{ proces: 'ofertare', activitate: 'calificare', stare: 'calificat' }], primesc: [{ proces: 'ofertare', activitate: 'calificare', stare: 'necalificat' }, { proces: 'ofertare', activitate: 'redactare', stare: 'calificat' }] });
  assert.deepStrictEqual(F.get('oferta'), { fac: [{ proces: 'ofertare', activitate: 'redactare', stare: 'ciorna' }], primesc: [] });
  // responsabilul procesului „Ofertare” e Dan
  assert.deepStrictEqual([o.responsabil(loc, 'lead').om, o.responsabil(loc, 'lead').la], ['dan', 'proces:ofertare']);
  // un obiect pe care nu-l face nimeni e al organizației
  scrie(loc, { 'operational/obiecte/factura.md': '---\nid: factura\ntitlu: "Factură"\n---\n' });
  assert.deepStrictEqual([o.responsabil(loc, 'factura').om, o.responsabil(loc, 'factura').la], ['ana', 'organizatie']);
  assert.ok(require('../nucleu/responsabil').element('obiect:factura'));
});

test('S134 (§17): o predare la alt rol fără criteriu apare „de lămurit” la activitate; cu criteriul, nu mai apare; nimic nu se oprește', () => {
  const loc = delta({ cuPromisiune: true });
  const G = m.goluri(loc, m.proces(loc, 'ofertare'));
  assert.deepStrictEqual(G, [{ grav: 'lamurit', element: 'activitate:ofertare/calificare', parte: null, intrebare: 'Când e gata ce predă „Calificarea leadului”, ca „Ofertare” să-l poată prelua?' }]);
  assert.deepStrictEqual(m.verifica(loc), [], 'golul nu e o problemă a modelului');
  const cu = delta({ cuPromisiune: true, cuCriteriu: true });
  assert.deepStrictEqual(m.goluri(cu, m.proces(cu, 'ofertare')), []);
  assert.strictEqual(m.activitate(cu, 'ofertare', 'calificare').criteriuPredare, 'are buget, termen și persoană de contact');
  // același rol, fără predare: nu se cere criteriu
  scrie(cu, { 'roluri/ofertant/fisa.md': '---\nid: ofertant\ntitular: ana\n---\n', 'operational/procese/ofertare/activitati/redactare.md': '---\nid: redactare\ntitlu: "Crearea ofertei"\nrol: vanzari\n---\n' });
  fs.writeFileSync(path.join(cu, 'operational/procese/ofertare/activitati/calificare.md'), '---\nid: calificare\ntitlu: "Calificarea leadului"\nrol: vanzari\n---\n');
  assert.deepStrictEqual(m.goluri(cu, m.proces(cu, 'ofertare')), []);
});

test('golurile din obiecte: obiectul numit și nescris, starea necunoscută, obiectul pe care nu-l face nimeni', () => {
  const loc = delta({ cuPromisiune: true, cuCriteriu: true });
  scrie(loc, {
    'operational/procese/ofertare/activitati/redactare.md': '---\nid: redactare\ntitlu: "Crearea ofertei"\nrol: ofertant\nintrare: { obiect: lead, stare: vip }\nrezultat: { obiect: deviz, stare: ciorna }\n---\n',
  });
  assert.deepStrictEqual(m.goluri(loc, m.proces(loc, 'ofertare')).map((g) => [g.element, g.parte, g.intrebare]), [
    ['activitate:ofertare/redactare', 'obiect', 'Ce înseamnă „Lead” în starea „vip”? Nu e printre stările lui.'],
    ['activitate:ofertare/redactare', 'obiect', 'Ce înseamnă „deviz”, la „Crearea ofertei”? Nu e încă printre obiectele organizației.'],
  ]);
  // „oferta” nu mai e rezultatul nimănui
  assert.deepStrictEqual(o.goluriOrganizatie(loc), [{ grav: 'lamurit', element: 'obiect:oferta', parte: 'obiect', intrebare: 'Ce activitate face „Ofertă”? Nu e încă rezultatul niciunei activități.' }]);
  // textul rămâne de arătat: obiectul nescris, cum e scris
  assert.strictEqual(m.activitate(loc, 'ofertare', 'redactare').rezultat, 'deviz (ciorna)');
  assert.deepStrictEqual(m.verifica(loc), []);
});

test('S135 (§17): două obiecte cu un nume comun se văd ca dublură, o singură dată pe pereche', () => {
  const loc = delta({ cuPromisiune: true, cuCriteriu: true });
  scrie(loc, { 'operational/obiecte/prospect.md': '---\nid: prospect\ntitlu: "Prospect"\nalte_nume: [Client potențial]\n---\n' });
  const G = o.goluriOrganizatie(loc);
  assert.deepStrictEqual(G.filter((g) => g.intrebare.includes('același lucru')), [{ grav: 'lamurit', element: 'obiect:lead', parte: 'obiect', intrebare: '„Lead” și „Prospect” sunt același lucru? Amândouă se numesc „client potențial”.' }]);
  // același titlu, alt id
  scrie(loc, { 'operational/obiecte/lead-nou.md': '---\nid: lead-nou\ntitlu: "lead"\n---\n' });
  assert.ok(o.goluriOrganizatie(loc).some((g) => g.intrebare === '„Lead” și „lead” sunt același lucru? Amândouă se numesc „lead”.'));
});

test('S136 (§17): organizația fără promisiune are un singur rând „de lămurit”; locul personal nu are promisiune', () => {
  const loc = delta({ cuCriteriu: true });
  assert.deepStrictEqual(o.goluriOrganizatie(loc), [{ grav: 'lamurit', element: 'organizatie:delta', parte: null, intrebare: 'Ce rezultat obține clientul de la „Tipografia Delta”? Organizația nu are încă promisiunea de valoare.' }]);
  // o promisiune fără textul promisiunii e tot lipsă
  scrie(loc, { 'promisiune.md': '---\nrevizuire: anual\n---\n' });
  assert.strictEqual(o.goluriOrganizatie(loc).length, 1);
  scrie(loc, { 'promisiune.md': '---\npromisiunea: "Gata în 48 de ore."\n---\n' });
  assert.deepStrictEqual(o.goluriOrganizatie(loc), []);
  const personal = temp('founderos-obiecte-');
  scrie(personal, { 'loc.yaml': 'id: personal\nfel: personal\n', 'membri.yaml': 'membri:\n  - id: ana\n    nume: Ana\n', 'promisiune.md': '---\npromisiunea: "x"\n---\n' });
  assert.deepStrictEqual([o.goluriOrganizatie(personal), o.promisiune(personal)], [[], null]);
  assert.deepStrictEqual(m.verifica(personal), ['promisiune.md: locul personal nu are promisiune de valoare; ea e a unei organizații']);
});

test('promisiunea de valoare: forma, profilurile; verificarea revizuirii, a responsabilului și a profilurilor', () => {
  const loc = delta({ cuPromisiune: true, cuCriteriu: true });
  assert.deepStrictEqual(o.promisiune(loc), {
    promisiunea: 'Tipăriturile ajung la client gata de folosit, în 48 de ore.', responsabil: 'om:ana', revizuire: 'anual',
    profiluri: [{ cui: 'asistenții de evenimente', nevoia: 'materiale la timp', produsul: 'tipar digital', unicitatea: '48 de ore', beneficiul: 'evenimentul pornește la oră' }],
    text: 'Ciorna de la onboarding.', cale: 'promisiune.md',
  });
  scrie(loc, { 'promisiune.md': '---\npromisiunea: "x"\nresponsabil: ana\nrevizuire: saptamanal\nprofiluri: agentii\n---\n' });
  assert.deepStrictEqual(m.verifica(loc), [
    'promisiune.md: revizuire „saptamanal”: lunar, trimestrial, semestrial, anual',
    'promisiune.md: responsabil „ana”: om:<id> sau rol:<id>',
    'promisiune.md: profiluri e o listă de forma „- { cui, nevoia, produsul, unicitatea, beneficiul }”',
  ]);
});

test('verificarea formei obiectelor: id-ul, stările fără id sau scrise de două ori, o formă fără obiect, rânduri necitite', () => {
  const loc = delta({ cuPromisiune: true, cuCriteriu: true });
  scrie(loc, {
    'operational/obiecte/comanda.md': '---\nid: comenzi\ntitlu: "Comandă"\nstari:\n  - { titlu: "" }\n  - { id: noua }\n  - { id: noua }\n  - { id: "Gata!" }\n---\n',
    'operational/obiecte/Mare.md': '---\ntitlu: "Mare"\n---\n',
    'operational/obiecte/stricat.md': '---\nid: stricat\ntitlu: "x" rest\n---\n',
    'operational/procese/ofertare/activitati/redactare.md': '---\nid: redactare\ntitlu: "Crearea ofertei"\nrol: ofertant\nintrare: { stare: calificat }\nrezultat: { obiect: oferta, stare: ciorna }\n---\n',
  });
  assert.deepStrictEqual(m.verifica(loc), [
    'operational/obiecte/Mare.md: numele fișierului („Mare”) nu e un id: litere mici, cifre și cratimă',
    'operational/obiecte/comanda.md: id-ul din antet („comenzi”) nu e numele fișierului („comanda”)',
    'operational/obiecte/comanda.md: o stare n-are nici id, nici titlu',
    'operational/obiecte/comanda.md: starea „noua” e scrisă de mai multe ori',
    'operational/obiecte/comanda.md: starea „Gata!” nu are un id: litere mici, cifre și cratimă',
    'operational/obiecte/stricat.md, rândul 3: după valoarea lui „titlu” a rămas „rest”, necitit („titlu: "x" rest”)',
    'operational/procese/ofertare/activitati/redactare.md: intrare are o formă fără „obiect” (de forma { obiect, stare })',
  ]);
});

test('harta: un rând scurt cu obiectele (numărul și numele), în marginea hărții', () => {
  const loc = delta({ cuPromisiune: true, cuCriteriu: true });
  assert.match(m.hartaOrganizatiei(loc), /\n\nObiectele organizației \(2\): Lead, Ofertă\.\n/);
  // multe obiecte: rândul nu trece de 300 de caractere, restul se numără
  const multe = {};
  for (let i = 0; i < 60; i++) multe[`operational/obiecte/obiect-${String(i).padStart(2, '0')}.md`] = `---\ntitlu: "Obiectul numărul ${i}"\n---\n`;
  scrie(loc, multe);
  const r = o.randHarta(loc);
  assert.ok(r.length <= 300, r.length);
  assert.match(r, /^Obiectele organizației \(62\): .* și încă \d+\.$/);
  assert.ok(m.hartaOrganizatiei(loc).length <= 2600);
  // fără obiecte, rândul nu apare
  assert.strictEqual(o.randHarta(temp('founderos-obiecte-')), '');
});

test('comanda model.js: obiecte, obiect, promisiune; verifica spune „De lămurit” fără să schimbe codul de ieșire', () => {
  const loc = delta();
  const r = (...a) => spawnSync(process.execPath, [path.join(RADACINA, 'model.js'), ...a, '--loc', loc], { encoding: 'utf8' });
  const ob = JSON.parse(r('obiecte').stdout);
  assert.deepStrictEqual(ob.map((x) => [x.id, x.responsabil, x.fac.length, x.primesc.length]), [['lead', 'dan', 1, 2], ['oferta', 'dan', 1, 0]]);
  assert.strictEqual(JSON.parse(r('obiect', 'lead').stdout).titlu, 'Lead');
  assert.strictEqual(r('obiect', 'factura').status, 1);
  assert.strictEqual(r('promisiune').stdout, 'null\n');
  const v = r('verifica');
  assert.deepStrictEqual([v.status, v.stdout], [0, 'Nicio problemă.\n'
    + 'De lămurit (activitate:ofertare/calificare): Când e gata ce predă „Calificarea leadului”, ca „Ofertare” să-l poată prelua?\n'
    + 'De lămurit (organizatie:delta): Ce rezultat obține clientul de la „Tipografia Delta”? Organizația nu are încă promisiunea de valoare.\n']);
});
