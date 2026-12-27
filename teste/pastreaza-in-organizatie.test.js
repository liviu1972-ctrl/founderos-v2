'use strict';
// Taskurile propuse ajung în organizație și mutarea unui task personal (19 dec., docs/arhitectura-cazul-fara-activitati.md,
// punctele 6 și 7; §17 S249–S260): „pentru ce” în rândul propunerii, destinația din oficiu, „Păstrează” într-un caz, un
// caz nou sau ca task liber, destinația corectată, sursa văzută doar de om, o singură păstrare, alegerea pentru rularea
// următoare, organizația care nu e pe calculator, „Mă răzgândesc” și mutarea. Plus funcțiile care transformă date.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const C = require('../nucleu/contract');
const T = require('../nucleu/taskuri');
const Cz = require('../nucleu/cazuri');
const D = require('../nucleu/destinatii');
const P = require('../nucleu/pregatite');
const agentul = require('../nucleu/agentul');
const forma = require('../contract/verifica');

process.env.FOUNDEROS_OM = 'ilinca';
const ILINCA = { de: 'om:ilinca', client: 'test' };
const ADA = { de: 'rol:personal-asistent', client: 'test' };

function scrie(dir, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}
const bine = (r, ce) => { assert.ok(r && !r.eroare, `${ce}: ${JSON.stringify(r && r.eroare)}`); return r; };

const RANDURI = [
  'Trimite oferta · email de la Brutăria Sud · cere azi · → Atelier Nord: comanda Brutăria Sud',
  'Cere avansul · email de la Cofetăria Est · → Atelier Nord: comanda Cofetăria Est',
  'Fotografiile fișei · ți-ai notat · → Atelier Nord: fișa de calitate',
  'Sună la bancă · ți-ai notat · → Personal',
];

// O rădăcină cu locul personal al Ilincăi (rularea de dimineață a Adei, cu propunerile de mai sus) și, dacă `cuOrg`,
// Atelier Nord: procesul „Comandă” fără activități, cu cazul deschis „Comanda Brutăria Sud”, și un proiect activ.
function radacina({ cuOrg = true, randuri = RANDURI } = {}) {
  const r = temp('founderos-pastreaza-');
  const personal = path.join(r, 'personal');
  const org = path.join(r, 'organizatii', 'atelier-nord');
  scrie(personal, {
    'loc.yaml': 'id: personal\nnume: "Ilinca"\nfel: personal\nlimba: ro\n',
    'membri.yaml': 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n',
    'roluri/personal-asistent/fisa.md': '---\nid: personal-asistent\npersonaj: "Ada"\nfunctie: "Asistent personal"\ntitular: ilinca\n---\n',
    'operational/procese/dimineata/proces.md': '---\nid: dimineata\ntitlu: "Dimineața"\nstare: activ\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  ore: 7-9\ngazda: ilinca\nactivitati: [pregateste]\n---\n',
    'operational/procese/dimineata/activitati/pregateste.md': '---\nid: pregateste\ntitlu: "Pagina dimineții"\nrol: personal-asistent\nfel_de_lucru: autonom\n---\n',
  });
  let caz = null;
  if (cuOrg) {
    scrie(org, {
      'loc.yaml': 'id: atelier-nord\nnume: "Atelier Nord"\nfel: organizatie\nlimba: ro\n',
      'membri.yaml': 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n  - id: maria\n    nume: Maria Pop\n    nivel: standard\n',
      'operational/procese/comanda/proces.md': '---\nid: comanda\ntitlu: "Comandă"\nrezultat: "comanda livrată"\nactivitati: []\n---\n',
      'operational/procese/oferta/proces.md': '---\nid: oferta\ntitlu: "Ofertă"\nrezultat: "oferta trimisă"\nactivitati: [scrie]\n---\n',
      'operational/procese/oferta/activitati/scrie.md': '---\nid: scrie\ntitlu: "Scrie oferta"\nfel_de_lucru: manual\n---\n',
    });
    caz = bine(C.executa(org, 'caz.deschide', { proces: 'comanda', titlu: 'Comanda Brutăria Sud' }, ILINCA), 'cazul').element;
    bine(C.executa(org, 'proiect.creeaza', { titlu: 'Sistemul de calitate', id: 'calitate', responsabil: 'om:ilinca', stare: 'activ' }, ILINCA), 'proiectul');
    bine(C.executa(org, 'livrabil.creeaza', { proiect: 'calitate', titlu: 'Fișa de calitate', id: 'fisa' }, ILINCA), 'livrabilul');
  }
  const rulare = bine(C.executa(personal, 'caz.deschide', { proces: 'dimineata', titlu: 'Dimineața' }, ILINCA), 'rularea');
  scrie(personal, { [`${rulare.element.cale.replace(/\.md$/, '')}/dimineata.md`]: `## Taskuri propuse\n\n${randuri.map((x) => `- ${x}`).join('\n')}\n` });
  bine(C.executa(personal, 'task.incheie', { id: rulare.task.id, versiune: rulare.task.versiune, rezultat: 'reusita', explicatie: 'gata' }, ADA), 'rularea încheiată');
  const cheie = (n) => `propus:${rulare.task.id}/${n}`;
  return { r, personal, org, caz, run: rulare.task.id, cheie };
}
const propuse = (personal) => C.instantaneu(personal, { om: 'ilinca' }).elemente.find((e) => e.cheie === 'proces:dimineata').campuri.ultimulRezultat.propuse;
const taskuriOrg = (org) => T.toate(org);

// ---------- funcțiile care transformă date ----------

test('citirea rândului cu „pentru ce”: se desparte la primul „: ” de după loc, doar la o organizație', () => {
  const pagina = `## Taskuri propuse\n\n- A · x · → Atelier Nord: comanda Brutăria Sud\n- B · → Personal\n- C · → Atelier Nord\n- D · → Personal: nimic\n- E · → Atelier Nord: oferta: hotel\n`;
  assert.deepStrictEqual(agentul.propuse(null, pagina).map((p) => [p.titlu, p.unde, p.pentruCe]), [
    ['A', 'Atelier Nord', 'comanda Brutăria Sud'], ['B', 'Personal', null], ['C', 'Atelier Nord', null], ['D', 'Personal', null], ['E', 'Atelier Nord', 'oferta: hotel']]);
  // în materiale, `pentruCe` doar la o organizație
  const t = { campuri: { contributii: [{ materiale: [{ fel: 'task-propus', titlu: 'X', unde: 'Atelier Nord', pentruCe: 'comanda' }, { fel: 'task-propus', titlu: 'Y', unde: 'Personal', pentruCe: 'nu' }] }] } };
  assert.deepStrictEqual(agentul.propuse(t, null).map((p) => [p.unde, p.pentruCe]), [['Atelier Nord', 'comanda'], ['Personal', null]]);
});

test('destinația: forma întreagă, cel mult una din caz, caz nou, proiect; în locul personal, nimic altceva', () => {
  assert.deepStrictEqual(D.forma({ loc: 'personal' }), { loc: 'personal', caz: null, cazNou: null, proiect: null, livrabil: null });
  assert.deepStrictEqual(D.forma({ loc: 'atelier-nord', cazNou: { proces: 'comanda', titlu: '  Comanda   X ' } }).cazNou, { proces: 'comanda', titlu: 'Comanda X', inAfara: false });
  assert.deepStrictEqual(D.forma({ loc: 'atelier-nord', proiect: 'calitate', livrabil: 'fisa' }), { loc: 'atelier-nord', caz: null, cazNou: null, proiect: 'calitate', livrabil: 'fisa' });
  for (const rau of [null, { loc: 'C:\\altceva' }, { loc: 'personal', caz: 'comanda-20261219-abcdefgh' }, { loc: 'a', caz: 'comanda-20261219-abcdefgh', proiect: 'p' }, { loc: 'a', livrabil: 'l' }, { loc: 'a', cazNou: { proces: 'p' } }, { loc: 'a', alt: 1 }]) {
    assert.throws(() => D.forma(rau), (e) => e.cod === 'validare', JSON.stringify(rau));
  }
});

test('destinația din oficiu: cazul care seamănă, altfel caz nou în procesul numit, altfel task liber; fără organizație, personal', () => {
  const orgs = [{ id: 'atelier-nord', nume: 'Atelier Nord', cazuri: [{ id: 'comanda-1', titlu: 'Comanda Brutăria Sud' }, { id: 'comanda-2', titlu: 'Comanda Hotelul Central' }], procese: [{ id: 'comanda', titlu: 'Comandă', inAfara: null }, { id: 'incasari', titlu: 'Încasări', inAfara: 'MiniCRM' }] }];
  const d = (unde, pentruCe) => D.dinOficiu({ unde, pentruCe }, orgs);
  assert.strictEqual(d('Atelier Nord', 'comanda Brutăria Sud').caz, 'comanda-1');
  assert.strictEqual(d('atelier nord', 'COMANDA brutaria sud').caz, 'comanda-1', 'fără diacritice și fără majuscule');
  assert.deepStrictEqual(d('Atelier Nord', 'comanda Cofetăria Est').cazNou, { proces: 'comanda', titlu: 'Comanda Cofetăria Est', inAfara: false });
  assert.deepStrictEqual(d('Atelier Nord', 'încasarea de la Hotel').cazNou, { proces: 'incasari', titlu: 'Încasarea de la Hotel', inAfara: true });
  assert.deepStrictEqual(d('Atelier Nord', 'fișa de calitate'), { loc: 'atelier-nord', caz: null, cazNou: null, proiect: null, livrabil: null });
  assert.deepStrictEqual(d('Atelier Nord', null), { loc: 'atelier-nord', caz: null, cazNou: null, proiect: null, livrabil: null });
  assert.strictEqual(d('Personal', 'x').loc, 'personal');
  assert.strictEqual(d('Altă firmă', 'comanda Brutăria Sud').loc, 'personal');
  assert.strictEqual(D.seamana('comanda Cofetăria Est', 'Comanda Brutăria Sud'), 0, 'un singur cuvânt comun din trei nu ajunge');
  assert.ok(D.procesInText('oferta pentru hotel', 'Ofertare'), 'același cuvânt, altă terminație');
});

test('rândurile de alegeri: unde a ajuns taskul, citit din alegere, fără organizație', () => {
  const ev = (x) => ({ tip: 'propus', la: '2026-12-19T08:00:00Z', de: 'om:ilinca', propus: 'propus:t-20261219-aaaaaaaa/1', ce: 'A păstrat propunerea „Trimite oferta”.', ...x });
  const a = P.alegeri('task-propus', { istoric: [ev({ gest: 'pastreaza', task: 't-20261219-bbbbbbbb', loc: 'atelier-nord', locNume: 'Atelier Nord', caz: 'comanda-20261219-cccccccc', cazTitlu: 'Comanda Brutăria Sud', proces: 'comanda', procesTitlu: 'Comandă' })] });
  assert.strictEqual(a[0].text, 'Păstrat în Atelier Nord, cazul „Comanda Brutăria Sud” (Comandă)');
  const nou = P.alegeri('task-propus', { istoric: [ev({ gest: 'pastreaza', task: 't', loc: 'atelier-nord', locNume: 'Atelier Nord', caz: 'c', cazTitlu: 'Comanda Cofetăria Est', procesTitlu: 'Comandă', cazNou: true })] });
  assert.strictEqual(nou[0].text, 'Păstrat în Atelier Nord, caz nou „Comanda Cofetăria Est” (Comandă)');
  const dorit = P.alegeri('task-propus', { istoric: [ev({ gest: 'pastreaza', task: 't', loc: 'personal', dorit: { unde: 'Atelier Nord', pentruCe: 'comanda' } })] });
  assert.match(dorit[0].text, /^Păstrat, în locul personal \(îl voia în Atelier Nord: comanda/);
  // mutarea nu e un gest pe propunere: doar pentru rularea următoare
  const muta = [ev({ gest: 'muta', task: 't', loc: 'atelier-nord', locNume: 'Atelier Nord' })];
  assert.deepStrictEqual(P.alegeri('task-propus', { istoric: muta }), []);
  assert.strictEqual(P.alegeri('task-propus', { istoric: muta }, { cuMutari: true })[0].text, 'Mutat în Atelier Nord');
  // unde a ajuns: ultima păstrare sau mutare, dacă după ea nu e o răzgândire
  assert.deepStrictEqual(T.pastrareaPropunerii([ev({ gest: 'pastreaza', task: 't1' }), ev({ gest: 'razgandire', alegere: null })], 'propus:t-20261219-aaaaaaaa/1'), { are: true, unde: null });
  assert.strictEqual(T.pastrareaPropunerii([ev({ gest: 'pastreaza', task: 't1', loc: 'atelier-nord' })], 'propus:t-20261219-aaaaaaaa/1').unde.loc, 'atelier-nord');
  assert.deepStrictEqual(T.pastrareaPropunerii([], 'x'), { are: false, unde: null });
});

// ---------- scenariile ----------

test('S249: păstrat într-un caz deschis; propunerea are „pentru ce” și cazul din oficiu; taskul e în Atelier Nord, în caz', () => {
  const { personal, org, caz, cheie } = radacina();
  const p = propuse(personal)[0];
  assert.deepStrictEqual([p.unde, p.pentruCe, p.dinOficiu, p.destinatie, p.pastratIn], ['Atelier Nord', 'comanda Brutăria Sud', { loc: 'atelier-nord', caz: caz.id, cazNou: null, proiect: null, livrabil: null }, null, null]);
  assert.deepStrictEqual(forma.verificaInstantaneu(C.instantaneu(personal, { om: 'ilinca' })), []);
  // pagina trimite destinația din oficiu
  const r = bine(C.executa(personal, 'propus.pastreaza', { cheie: cheie(1), destinatie: p.dinOficiu }, ILINCA), 'păstrează');
  assert.deepStrictEqual(forma.verificaRaspuns('propus.pastreaza', r), []);
  assert.strictEqual(r.creat, null, 'taskul nu e în locul personal');
  const t = taskuriOrg(org).find((x) => x.creare === cheie(1));
  assert.deepStrictEqual([t.titlu, t.caz, t.responsabil, t.solicitant, t.descriere, t.creataDe], ['Trimite oferta', caz.id, 'om:ilinca', 'om:ilinca', 'comanda Brutăria Sud', 'om:ilinca']);
  assert.ok(!T.toate(personal).some((x) => x.creare === cheie(1)), 'nimic în personal');
  assert.ok(Cz.gaseste(org, caz.id).taskuri.includes(t.id), 'cazul ține minte taskul');
  const dupa = propuse(personal)[0];
  assert.deepStrictEqual([dupa.pastrat, dupa.pastratIn.loc, dupa.pastratIn.nume, dupa.pastratIn.caz, dupa.pastratIn.cazTitlu, dupa.pastratIn.procesTitlu], [`task:${t.id}`, 'atelier-nord', 'Atelier Nord', caz.id, 'Comanda Brutăria Sud', 'Comandă']);
  assert.deepStrictEqual(forma.verificaInstantaneu(C.instantaneu(personal, { om: 'ilinca' })), []);
});

test('S250: caz nou din placă: „Păstrează” deschide cazul fără ștafetă și pune taskul în el', () => {
  const { personal, org, cheie } = radacina();
  const p = propuse(personal)[1];
  assert.deepStrictEqual(p.dinOficiu.cazNou, { proces: 'comanda', titlu: 'Comanda Cofetăria Est', inAfara: false });
  bine(C.executa(personal, 'propus.pastreaza', { cheie: cheie(2), destinatie: p.dinOficiu }, ILINCA), 'păstrează');
  const t = taskuriOrg(org).find((x) => x.creare === cheie(2));
  const c = Cz.gaseste(org, t.caz);
  assert.deepStrictEqual([c.titlu, c.proces, c.stare, Cz.faraStafeta(org, c, T.toate(org))], ['Comanda Cofetăria Est', 'comanda', 'deschis', true]);
  assert.strictEqual(propuse(personal)[1].pastratIn.cazNou, true);
  // un proces cu activități nu primește un caz nou de aici; o organizație în care omul nu e: interzis
  const { personal: p2, cheie: k2 } = radacina();
  const ra = C.executa(p2, 'propus.pastreaza', { cheie: k2(2), destinatie: { loc: 'atelier-nord', cazNou: { proces: 'oferta', titlu: 'X' } } }, ILINCA);
  assert.deepStrictEqual([ra.eroare.cod, ra.eroare.camp], ['validare', 'cazNou']);
});

test('S251: task liber în organizație, fără caz și fără proiect; și într-un proiect, cu livrabilul lui', () => {
  const { personal, org, cheie } = radacina();
  const p = propuse(personal)[2];
  assert.deepStrictEqual(p.dinOficiu, { loc: 'atelier-nord', caz: null, cazNou: null, proiect: null, livrabil: null });
  bine(C.executa(personal, 'propus.pastreaza', { cheie: cheie(3) }, ILINCA), 'fără destinație: organizația numită de asistent, ca task liber');
  const t = taskuriOrg(org).find((x) => x.creare === cheie(3));
  assert.deepStrictEqual([t.caz, t.proiect], [null, null]);
  bine(C.executa(personal, 'propus.razgandeste', { cheie: cheie(3) }, ILINCA), 'răzgândit');
  bine(C.executa(personal, 'propus.pastreaza', { cheie: cheie(3), destinatie: { loc: 'atelier-nord', proiect: 'calitate', livrabil: 'fisa' } }, ILINCA), 'în proiect');
  const t2 = taskuriOrg(org).find((x) => x.creare === cheie(3));
  assert.deepStrictEqual([t2.proiect, t2.livrabil, t2.id !== t.id], ['calitate', 'fisa', true]);
  assert.strictEqual(propuse(personal)[2].pastratIn.proiectTitlu, 'Sistemul de calitate');
});

test('S252: destinația corectată rămâne după „Nu acum” și revine cu propunerea', () => {
  const { personal, cheie } = radacina();
  assert.strictEqual(propuse(personal)[3].dinOficiu.loc, 'personal');
  bine(C.executa(personal, 'propus.schimba', { cheie: cheie(4), schimbari: [{ parte: 'propunere', campuri: { destinatie: { loc: 'atelier-nord' } } }] }, ILINCA), 'corectat');
  const azi = new Date();
  const maine = new Date(azi.getFullYear(), azi.getMonth(), azi.getDate() + 1, 9);
  const zi = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  bine(C.executa(personal, 'propus.lasa', { cheie: cheie(4), alegere: 'nu-acum', pana: zi(maine) }, ILINCA), 'nu acum');
  const revenit = agentul.propunerea(personal, cheie(4), { acum: maine });
  assert.deepStrictEqual([revenit.lasat, revenit.amanat && revenit.amanat.pana, revenit.destinatie], [null, zi(maine), { loc: 'atelier-nord', caz: null, cazNou: null, proiect: null, livrabil: null }]);
  // corectarea locului se vede în alegeri, cu numele organizației, și nu e o schimbare a propunerii agentului
  const L = P.lucrul(personal, cheie(4));
  assert.match(L.alegeri.find((x) => x.gest === 'corecteaza').text, /locul: Atelier Nord/);
  assert.strictEqual(L.propus0, null);
  // bagheta nu schimbă locul
  const b = C.executa(personal, 'propus.schimba', { cheie: cheie(4), prin: 'bagheta', rand: 'mută', schimbari: [{ parte: 'propunere', campuri: { destinatie: { loc: 'personal' } } }] }, ILINCA);
  assert.strictEqual(b.eroare.cod, 'validare');
});

test('S253: taskul din organizație nu ia „de unde”; pe Pagina omului, rândul lui arată sursa, citită din personal', () => {
  const { personal, org, cheie } = radacina();
  bine(C.executa(personal, 'propus.pastreaza', { cheie: cheie(1), destinatie: propuse(personal)[0].dinOficiu }, ILINCA), 'păstrează');
  const t = taskuriOrg(org).find((x) => x.creare === cheie(1));
  assert.doesNotMatch(JSON.stringify(t), /email de la Brutăria Sud|cere azi/, 'în organizație nu ajunge nici „de unde”, nici „de ce”');
  const act = require('../nucleu/activitate').activitatea(personal, 'ilinca');
  const randOrg = act.locuri.find((l) => l.nume === 'Atelier Nord').randuri.find((x) => x.id === t.id);
  assert.strictEqual(randOrg.sursa, 'email de la Brutăria Sud');
  assert.match(randOrg.din, /din cazul „Comanda Brutăria Sud”/);
});

test('S254: „Păstrează” de două ori face un singur task; propunerea nu mai e de ales nici în personal', () => {
  const { personal, org, cheie } = radacina();
  const d = propuse(personal)[0].dinOficiu;
  bine(C.executa(personal, 'propus.pastreaza', { cheie: cheie(1), destinatie: d }, ILINCA), 'prima');
  const a2 = C.executa(personal, 'propus.pastreaza', { cheie: cheie(1), destinatie: d }, ILINCA);
  assert.strictEqual(a2.eroare.cod, 'validare');
  // și o scriere întreruptă (taskul e în organizație, alegerea nu s-a scris) găsește același task
  const { personal: p2, org: o2, cheie: k2 } = radacina();
  const prima = require('../nucleu/in-organizatie').scrieTask(p2, { destinatie: { loc: 'atelier-nord' }, task: { titlu: 'Trimite oferta' }, creare: k2(1) }, ILINCA);
  bine(C.executa(p2, 'propus.pastreaza', { cheie: k2(1), destinatie: { loc: 'atelier-nord' } }, ILINCA), 'reluarea');
  assert.deepStrictEqual(taskuriOrg(o2).filter((x) => x.creare === k2(1)).map((x) => x.id), [prima.task]);
  assert.strictEqual(taskuriOrg(org).filter((x) => x.creare === cheie(1)).length, 1);
  const p = propuse(personal)[0];
  assert.ok(p.pastrat && !p.lasat, 'nu se arată ca neales');
  assert.strictEqual(P.lucrul(personal, cheie(1)).stare, 'pastrat');
});

test('S255: a doua zi, textul rulării spune unde a ajuns taskul de ieri', () => {
  const { personal, cheie } = radacina();
  bine(C.executa(personal, 'propus.pastreaza', { cheie: cheie(1), destinatie: propuse(personal)[0].dinOficiu }, ILINCA), 'păstrează');
  const text = P.randuriAlegeri(personal, { proces: 'dimineata' });
  assert.match(text, /„Trimite oferta” · păstrat în Atelier Nord, cazul „Comanda Brutăria Sud” \(Comandă\)/);
  // propunerile la care n-a răspuns revin cu „pentru ce”
  assert.match(P.randuriNeatinse(personal, { proces: 'dimineata' }), /„Cere avansul” · email de la Cofetăria Est · → Atelier Nord: comanda Cofetăria Est$/m);
});

test('S256: din cloud (organizația nu e pe calculator): taskul rămâne personal, cu „ține de Atelier Nord”', () => {
  const { personal, cheie } = radacina({ cuOrg: false });
  require('../nucleu/setari').tineMinteOrganizatiile(personal, [{ id: 'atelier-nord', nume: 'Atelier Nord' }]);
  assert.deepStrictEqual(D.stiute(personal), [{ id: 'atelier-nord', nume: 'Atelier Nord', peCalculator: false }]);
  const p = propuse(personal)[0];
  assert.deepStrictEqual(p.dinOficiu, { loc: 'atelier-nord', caz: null, cazNou: null, proiect: null, livrabil: null }, 'fără organizație pe disc, task liber în ea');
  const r = bine(C.executa(personal, 'propus.pastreaza', { cheie: cheie(1), destinatie: p.dinOficiu }, ILINCA), 'păstrează');
  assert.ok(r.creat, 'taskul e în locul personal');
  const dupa = propuse(personal)[0];
  assert.deepStrictEqual([dupa.pastratIn.loc, dupa.pastratIn.dorit], ['personal', { unde: 'Atelier Nord', pentruCe: 'comanda Brutăria Sud' }]);
  const rand = require('../nucleu/activitate').activitatea(personal, 'ilinca').locuri[0].randuri.find((x) => x.cheie === r.creat.cheie);
  assert.deepStrictEqual(rand.tineDe, { nume: 'Atelier Nord', id: 'atelier-nord', pentruCe: 'comanda Brutăria Sud' });
});

test('S257: „Mă răzgândesc” anulează taskul neatins din organizație și cazul deschis pentru el; unul atins rămâne', () => {
  const { personal, org, cheie } = radacina();
  bine(C.executa(personal, 'propus.pastreaza', { cheie: cheie(2), destinatie: propuse(personal)[1].dinOficiu }, ILINCA), 'păstrează');
  const t = taskuriOrg(org).find((x) => x.creare === cheie(2));
  bine(C.executa(personal, 'propus.razgandeste', { cheie: cheie(2) }, ILINCA), 'răzgândit');
  const dupa = T.gaseste(org, t.id);
  assert.deepStrictEqual([dupa.stare, dupa.explicatie, Cz.gaseste(org, t.caz).stare], ['anulata', 'Scos din propunere.', 'anulat']);
  const p = propuse(personal)[1];
  assert.deepStrictEqual([p.pastrat, p.pastratIn], [null, null], 'propunerea e iar de ales');
  // păstrată din nou: alt task, alt caz
  bine(C.executa(personal, 'propus.pastreaza', { cheie: cheie(2), destinatie: p.dinOficiu }, ILINCA), 'din nou');
  const t2 = taskuriOrg(org).find((x) => x.creare === cheie(2));
  assert.ok(t2.id !== t.id && t2.caz !== t.caz);
  // atins de cineva: rămâne
  bine(C.executa(org, 'task.comenteaza', { id: t2.id, text: 'Am sunat.' }, { de: 'om:maria', client: 'test' }), 'atins');
  const r = C.executa(personal, 'propus.razgandeste', { cheie: cheie(2) }, ILINCA);
  assert.match(r.eroare.mesaj, /S-a lucrat deja la „Cere avansul”; rămâne cum e\./);
});

test('S258: mută în organizație, în caz; cel vechi e anulat cu „Mutat în Atelier Nord.” și trimiterea', () => {
  const { personal, org, caz } = radacina();
  const vechi = T.creeaza(personal, { titlu: 'Pregătește mostrele', responsabil: 'om:ilinca', termen: '2026-12-22', ziLucru: '2026-12-20', durataMin: 30, descriere: 'Trei mostre.' }, ILINCA);
  const r = bine(C.executa(personal, 'task.muta', { id: vechi.id, destinatie: { loc: 'atelier-nord', caz: caz.id } }, ILINCA), 'mută');
  assert.deepStrictEqual(forma.verificaRaspuns('task.muta', r), []);
  const nou = taskuriOrg(org).find((x) => x.creare === `mutat:${vechi.id}`);
  assert.deepStrictEqual([nou.titlu, nou.caz, nou.termen, nou.ziLucru, nou.durataMin, nou.descriere, nou.responsabil], ['Pregătește mostrele', caz.id, '2026-12-22', '2026-12-20', 30, 'Trei mostre.', 'om:ilinca']);
  assert.deepStrictEqual([r.element.stare, r.element.campuri.explicatie, r.element.campuri.mutatIn], ['anulata', 'Mutat în Atelier Nord.', { loc: 'atelier-nord', task: nou.id }]);
  // pe disc, `mutat_in` doar la el; celelalte taskuri rămân întocmai (cheia lipsește)
  assert.match(fs.readFileSync(path.join(personal, T.caleTask(vechi.id)), 'utf8'), /^mutat_in:/m);
  assert.ok(!T.toate(personal).filter((x) => x.id !== vechi.id).some((x) => /^mutat_in:/m.test(fs.readFileSync(path.join(personal, T.caleTask(x.id)), 'utf8'))));
  assert.ok(!T.toate(personal).filter((x) => x.id !== vechi.id).some((x) => x.mutat_in));
  // un task cu caz sau închis nu se mută; nici dintr-o organizație
  const inchis = T.creeaza(personal, { titlu: 'Gata', responsabil: 'om:ilinca' }, ILINCA);
  T.incheie(personal, inchis.id, { versiune: 1, rezultat: 'reusita' }, ILINCA);
  assert.strictEqual(C.executa(personal, 'task.muta', { id: inchis.id, destinatie: { loc: 'atelier-nord' } }, ILINCA).eroare.cod, 'validare');
  // dintr-o propunere păstrată în personal: alegerea „muta” pe taskul rulării, pentru rularea următoare
  const { personal: p2, cheie: k2 } = radacina();
  const pastrat = bine(C.executa(p2, 'propus.pastreaza', { cheie: k2(4) }, ILINCA), 'personal').creat;
  bine(C.executa(p2, 'task.muta', { id: pastrat.id, destinatie: { loc: 'atelier-nord' } }, ILINCA), 'mutat');
  assert.match(P.randuriAlegeri(p2, { proces: 'dimineata' }), /„Sună la bancă” · păstrat, apoi mutat în Atelier Nord/);
  assert.deepStrictEqual([propuse(p2)[3].pastratIn.loc, propuse(p2)[3].pastratIn.mutat], ['atelier-nord', true]);
});

test('S259: mutarea repetată nu face al doilea task', () => {
  const { personal, org } = radacina();
  const vechi = T.creeaza(personal, { titlu: 'Sună furnizorul', responsabil: 'om:ilinca' }, ILINCA);
  bine(C.executa(personal, 'task.muta', { id: vechi.id, destinatie: { loc: 'atelier-nord' } }, ILINCA), 'prima');
  bine(C.executa(personal, 'task.muta', { id: vechi.id, destinatie: { loc: 'atelier-nord' } }, ILINCA), 'a doua');
  assert.strictEqual(taskuriOrg(org).filter((x) => x.creare === `mutat:${vechi.id}`).length, 1);
  // și prin comandă
  const { main } = require('../task.js');
  const r = main(['muta', vechi.id, '--in', 'atelier-nord', '--loc', personal]);
  assert.strictEqual(r.mutat.task, taskuriOrg(org).find((x) => x.creare === `mutat:${vechi.id}`).id);
});

test('S260: comentariile rămân în personal; checklistul se duce cu bifele', () => {
  const { personal, org } = radacina();
  const vechi = T.creeaza(personal, { titlu: 'Lista pentru târg', responsabil: 'om:ilinca', pasi: ['Standul', 'Pliantele'] }, ILINCA);
  T.bifeaza(personal, vechi.id, { versiune: 1, pas: vechi.pasi[0].id }, ILINCA);
  T.comenteaza(personal, vechi.id, { text: 'Doar pentru mine.' }, ILINCA);
  T.contribuie(personal, vechi.id, { rezumat: 'O ciornă.' }, ILINCA);
  bine(C.executa(personal, 'task.muta', { id: vechi.id, destinatie: { loc: 'atelier-nord' } }, ILINCA), 'mută');
  const nou = taskuriOrg(org).find((x) => x.creare === `mutat:${vechi.id}`);
  assert.deepStrictEqual(nou.pasi.map((p) => [p.text, p.gata]), [['Standul', true], ['Pliantele', false]]);
  assert.deepStrictEqual([nou.comentarii, nou.contributii, nou.istoric.length], [[], [], 1]);
  assert.strictEqual(T.gaseste(personal, vechi.id).comentarii[0].text, 'Doar pentru mine.');
});

test('organizațiile, ținute minte în setări la pornire și citite de rularea din cloud; `GET /server/destinatii`', async () => {
  const { personal, caz } = radacina();
  assert.strictEqual(D.tineMinte(personal), true);
  assert.strictEqual(D.tineMinte(personal), false, 'a doua oară, nimic');
  // după proba pe viu (raportul 180, 16.11): și numele proceselor care primesc cazuri
  assert.match(fs.readFileSync(path.join(personal, 'setari.yaml'), 'utf8'), /^organizatii: \[\{ id: atelier-nord, nume: "Atelier Nord", procese: \["Comandă"\] \}\]/m);
  assert.deepStrictEqual(require('../nucleu/setari').organizatiiTinute(personal), [{ id: 'atelier-nord', nume: 'Atelier Nord', procese: ['Comandă'] }]);
  const d = D.citeste(personal);
  assert.deepStrictEqual(d.organizatii.map((o) => [o.id, o.nume, o.cazuri.map((c) => [c.id, c.titlu, c.procesTitlu, c.taskuri]), o.procese, o.proiecte]), [[
    'atelier-nord', 'Atelier Nord', [[caz.id, 'Comanda Brutăria Sud', 'Comandă', 0]],
    [{ id: 'comanda', titlu: 'Comandă', inAfara: null }],
    [{ id: 'calitate', titlu: 'Sistemul de calitate', livrabile: [{ id: 'fisa', titlu: 'Fișa de calitate' }] }]]]);
  const S = require('../nucleu/server-interfata');
  const serv = S.creeazaServer({ loc: personal, port: 0, om: 'ilinca' });
  const url = await serv.porneste();
  try {
    const cheie = /founderos-cheie" content="([a-f0-9]+)/.exec(await (await fetch(url)).text())[1];
    const r = await fetch(`${url}server/destinatii`, { headers: { 'x-cheie': cheie } });
    assert.strictEqual(r.status, 200);
    assert.deepStrictEqual((await r.json()).organizatii[0].id, 'atelier-nord');
  } finally { await serv.opreste(); }
});

// ---------- după proba pe viu (raportul 180; arhitectura, punctul 16, alegerile 11–13) ----------

const ceas = require('../nucleu/ceas');
const { main: taskJs } = require('../task.js');
const PROCEDURA = { id: 'pregateste', titlu: 'Pagina dimineții', rol: 'personal-asistent', procedura: 'Scrii `## Taskuri propuse`.', pasi: [], cale: 'c', unelte: [] };
const LACAT = () => ({ caz: 'c', caleTask: 't', task: 't', inceput: new Date().toISOString() });

test('16.11: numele procesului se prinde în formele lui obișnuite, fără bucăți de cuvânt', () => {
  for (const [text, proces] of [['comanda de tort de nuntă a Cofetăriei Est', 'Comandă'], ['COMANDA Brutăria Sud', 'Comandă'], ['comenzii de ieri', 'Comandă'], ['comenzile de azi', 'Comandă'],
    ['livrarea la hotel', 'Livrarea'], ['livrare la hotel', 'Livrarea'], ['livrările săptămânii', 'Livrarea'], ['încasarea de la Hotel Lac', 'Încasări'], ['incasarile lunii', 'Încasări'], ['oferta pentru hotel', 'Ofertare']]) {
    assert.ok(D.procesInText(text, proces), `${text} / ${proces}`);
  }
  for (const [text, proces] of [['comandamentul pompierilor', 'Comandă'], ['un drum comun', 'Comandă'], ['recomandarea Mariei', 'Comandă'], ['livratorul nou', 'Livrarea'], ['casa de marcat', 'Încasări'], ['fișa de calitate', 'Comandă']]) {
    assert.ok(!D.procesInText(text, proces), `${text} / ${proces}`);
  }
  // defectul 1 al probei: „pentru ce” care numește procesul dă caz nou în el
  const orgs = [{ id: 'atelier-nord', nume: 'Atelier Nord', cazuri: [{ id: 'comanda-1', titlu: 'Comanda Brutăria Sud' }], procese: [{ id: 'comanda', titlu: 'Comandă', inAfara: null }] }];
  assert.deepStrictEqual(D.dinOficiu({ unde: 'Atelier Nord', pentruCe: 'comanda de tort de nuntă a Cofetăriei Est' }, orgs).cazNou, { proces: 'comanda', titlu: 'Comanda de tort de nuntă a Cofetăriei Est', inAfara: false });
});

test('16.11: textul rulării dă lângă fiecare organizație numele proceselor care primesc cazuri, de pe calculator și din cele ținute minte', () => {
  const { personal } = radacina();
  const t = ceas.textRulare({ id: 'dimineata', titlu: 'Dimineața' }, PROCEDURA, LACAT(), 'P', personal);
  assert.match(t, /Organizațiile omului: „Atelier Nord” \(procese care primesc cazuri: Comandă\)\. La fiecare propunere/);
  assert.match(t, /Când munca ține limpede de unul din procesele numite, „pentru ce” îl numește/);
  assert.match(t, /Cazul nu-l alegi și organizația nu o citești/);
  // în cloud: organizația nu e pe disc, numele vin din `setari.yaml`
  const { personal: p2 } = radacina({ cuOrg: false });
  require('../nucleu/setari').tineMinteOrganizatiile(p2, [{ id: 'atelier-nord', nume: 'Atelier Nord', procese: ['Comandă', 'Livrarea', 'Încasări'] }]);
  assert.match(fs.readFileSync(path.join(p2, 'setari.yaml'), 'utf8'), /procese: \["Comandă", "Livrarea", "Încasări"\]/);
  const t2 = ceas.textRulare({ id: 'dimineata', titlu: 'Dimineața' }, PROCEDURA, LACAT(), 'P', p2);
  assert.match(t2, /„Atelier Nord” \(procese care primesc cazuri: Comandă, Livrarea, Încasări\)/);
  // fără procese care primesc cazuri, doar numele, fără propoziția despre procese
  const { personal: p3 } = radacina({ cuOrg: false });
  require('../nucleu/setari').tineMinteOrganizatiile(p3, [{ id: 'delta', nume: 'Delta' }]);
  const t3 = ceas.textRulare({ id: 'dimineata', titlu: 'Dimineața' }, PROCEDURA, LACAT(), 'P', p3);
  assert.match(t3, /Organizațiile omului: „Delta”\. La fiecare/);
  assert.doesNotMatch(t3, /procesele numite/);
  // procedura dimineții spune propoziția
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'sabloane', 'procese', 'dimineata', 'activitati', 'pregateste-dimineata.md'), 'utf8'), /„pentru ce” îl numește \(„livrarea pentru Hotel Lac”, la procesul „Livrarea”\); altfel scrii doar despre ce e/);
});

test('S267: „Păstrează” din chat: task.js propuse și pastreaza, cu fiecare ramură a ordinii; fără caz ales de asistent', () => {
  // propunerile de acum, cu unde ajung fără --in
  const { personal, org, caz, cheie } = radacina();
  const lista = taskJs(['propuse', '--loc', personal]);
  assert.deepStrictEqual(lista.map((x) => [x.cheie, x.titlu, x.unde, x.pentruCe, x.ajunge]), [
    [cheie(1), 'Trimite oferta', 'Atelier Nord', 'comanda Brutăria Sud', 'Atelier Nord, fără caz'],
    [cheie(2), 'Cere avansul', 'Atelier Nord', 'comanda Cofetăria Est', 'Atelier Nord, fără caz'],
    [cheie(3), 'Fotografiile fișei', 'Atelier Nord', 'fișa de calitate', 'Atelier Nord, fără caz'],
    [cheie(4), 'Sună la bancă', 'Personal', null, 'Personal']]);
  // 1. locul din comandă: --in cu numele, ca task fără caz (deși din oficiu ar fi fost cazul „Comanda Brutăria Sud”)
  const a = taskJs(['pastreaza', cheie(1), '--in', 'Atelier Nord', '--loc', personal]);
  const t1 = taskuriOrg(org).find((x) => x.creare === cheie(1));
  assert.deepStrictEqual([t1.caz, t1.proiect, a.loc, a.task], [null, null, 'atelier-nord', t1.id]);
  assert.strictEqual(a.mesaj, 'Păstrat în Atelier Nord, ca task fără caz și fără proiect. Cazul îl alegi din pagină, pe propunere sau pe task.');
  // --personal, deși propunerea numește organizația
  const b = taskJs(['pastreaza', cheie(3), '--personal', '--loc', personal]);
  assert.deepStrictEqual([b.loc, b.mesaj, taskuriOrg(org).some((x) => x.creare === cheie(3))], ['personal', 'Păstrat în locul personal.', false]);
  // 2. destinația corectată de om pe placă (aici, un caz ales de el)
  bine(C.executa(personal, 'propus.schimba', { cheie: cheie(2), schimbari: [{ parte: 'propunere', campuri: { destinatie: { loc: 'atelier-nord', caz: caz.id } } }] }, ILINCA), 'corectat');
  assert.strictEqual(taskJs(['propuse', '--loc', personal]).find((x) => x.cheie === cheie(2)).ajunge, 'Atelier Nord, cazul „Comanda Brutăria Sud” (Comandă)');
  const c = taskJs(['pastreaza', cheie(2), '--loc', personal]);
  assert.strictEqual(c.mesaj, 'Păstrat în Atelier Nord, cazul „Comanda Brutăria Sud” (Comandă).');
  assert.strictEqual(taskuriOrg(org).find((x) => x.creare === cheie(2)).caz, caz.id);
  // 4. fără organizație numită: personal
  const d = taskJs(['pastreaza', cheie(4), '--loc', personal]);
  assert.strictEqual(d.loc, 'personal');
  // cele păstrate nu mai sunt în listă; cu --toate, da, cu starea lor
  assert.deepStrictEqual(taskJs(['propuse', '--loc', personal]), []);
  assert.deepStrictEqual(taskJs(['propuse', '--toate', '--loc', personal]).map((x) => x.stare), ['pastrat', 'pastrat', 'pastrat', 'pastrat']);
  // 3. organizația numită de propunere, ca task fără caz
  const { personal: p2, org: o2, cheie: k2 } = radacina();
  const e = taskJs(['pastreaza', k2(1), '--loc', p2]);
  const t2 = taskuriOrg(o2).find((x) => x.creare === k2(1));
  assert.deepStrictEqual([t2.caz, t2.proiect, e.mesaj.endsWith('Cazul îl alegi din pagină, pe propunere sau pe task.')], [null, null, true]);
  // „Mă răzgândesc” din chat: taskul neatins din organizație se anulează
  const r = taskJs(['razgandeste', k2(1), '--loc', p2]);
  assert.strictEqual(r.mesaj, 'Răzgândit: taskul din Atelier Nord s-a anulat, propunerea e iar de ales.');
  assert.strictEqual(T.gaseste(o2, t2.id).stare, 'anulata');
  // din chat, nici caz, nici proiect; o organizație necunoscută se spune cu cele știute
  assert.throws(() => taskJs(['pastreaza', k2(2), '{"destinatie":{"loc":"atelier-nord","cazNou":{"proces":"comanda","titlu":"X"}}}', '--loc', p2]), (x) => x.cod === 'validare' && /cazul îl alege omul din pagină/.test(x.message));
  assert.throws(() => taskJs(['pastreaza', k2(2), '--in', 'Firma X', '--loc', p2]), (x) => x.cod === 'validare' && /„Firma X” nu e o organizație a ta\. Organizațiile tale: „Atelier Nord” \(atelier-nord\)\./.test(x.message));
  assert.ok(!taskuriOrg(o2).some((x) => x.creare === k2(2)), 'nimic scris');
});

test('16.12: un caz nou nu-l deschide asistentul personal, nici prin operația contractului; cazul ales sau proiectul, da', () => {
  const { personal, org, caz, cheie } = radacina();
  const cazNou = { loc: 'atelier-nord', cazNou: { proces: 'comanda', titlu: 'Tortul de nuntă' } };
  for (const A of [{ de: 'asistent:ilinca', client: 'test' }, { de: 'om:ilinca', client: 'claude' }]) {
    const r = C.executa(personal, 'propus.pastreaza', { cheie: cheie(2), destinatie: cazNou }, A);
    assert.deepStrictEqual([r.eroare.cod, r.eroare.mesaj], ['interzis', 'Un caz nou îl deschide omul, din pagină.'], JSON.stringify(A));
  }
  assert.ok(!taskuriOrg(org).some((x) => x.creare === cheie(2)));
  assert.strictEqual(Cz.toate(org).length, 1, 'niciun caz nou');
  bine(C.executa(personal, 'propus.pastreaza', { cheie: cheie(1), destinatie: { loc: 'atelier-nord', caz: caz.id } }, { de: 'asistent:ilinca', client: 'claude' }), 'cazul ales');
  // pagina (omul) deschide cazul nou
  bine(C.executa(personal, 'propus.pastreaza', { cheie: cheie(2), destinatie: cazNou }, { de: 'om:ilinca', client: 'interfata:baza' }), 'din pagină');
});

test('16.12: task.js muta primește și numele organizației', () => {
  const { personal, org } = radacina();
  const vechi = T.creeaza(personal, { titlu: 'Plătește factura la curent', responsabil: 'om:ilinca' }, ILINCA);
  const r = taskJs(['muta', vechi.id, '--in', 'atelier nord', '--loc', personal]);
  assert.strictEqual(r.mutat.task, taskuriOrg(org).find((x) => x.creare === `mutat:${vechi.id}`).id);
  const alt = T.creeaza(personal, { titlu: 'Altceva', responsabil: 'om:ilinca' }, ILINCA);
  assert.throws(() => taskJs(['muta', alt.id, '--in', 'Atelier Sud', '--loc', personal]), (x) => /„Atelier Sud” nu e o organizație a ta\. Organizațiile tale: „Atelier Nord” \(atelier-nord\)\./.test(x.message));
});

test('16.13: seara, textul rulării are alegerile de azi la propuneri, cu locul lor; a doua zi, nu mai sunt', () => {
  const { personal, cheie } = radacina();
  // procedura dimineții propune taskuri: rândurile ei de azi ajung seara
  fs.writeFileSync(path.join(personal, 'operational/procese/dimineata/activitati/pregateste.md'), '---\nid: pregateste\ntitlu: "Pagina dimineții"\nrol: personal-asistent\nfel_de_lucru: autonom\n---\n\n## Procedura\n\nScrii `## Taskuri propuse`.\n');
  bine(C.executa(personal, 'propus.pastreaza', { cheie: cheie(1), destinatie: propuse(personal)[0].dinOficiu }, ILINCA), 'păstrează');
  const seara = { ...PROCEDURA, id: 'rezuma', titlu: 'Rezumatul zilei', procedura: 'Rezumi ziua.' };
  const t = ceas.textRulare({ id: 'seara', titlu: 'Seara' }, seara, LACAT(), 'P', personal);
  assert.match(t, /^Alegerile omului de azi la propunerile de task \(date de program\):$/m);
  assert.match(t, /„Trimite oferta” · păstrat în Atelier Nord, cazul „Comanda Brutăria Sud” \(Comandă\)/);
  assert.doesNotMatch(t, /Organizațiile omului|n-a răspuns/, 'seara nu propune taskuri');
  // a doua zi seara, alegerile de ieri nu mai sunt
  const maine = new Date(Date.now() + 86400000);
  const t2 = ceas.textRulare({ id: 'seara', titlu: 'Seara' }, seara, { ...LACAT(), inceput: maine.toISOString() }, 'P', personal);
  assert.doesNotMatch(t2, /Alegerile omului de azi/);
  // procedura serii spune rândul, cu locul
  const proc = fs.readFileSync(path.join(__dirname, '..', 'sabloane', 'procese', 'seara', 'activitati', 'rezuma-seara.md'), 'utf8');
  assert.match(proc, /îl spui într-un rând, cu locul lui \(„păstrat în Atelier Nord, cazul …”\)/);
  assert.match(proc, /Organizațiile omului nu le citești/);
});

test('16.12: asistentul personal cu propuneri nealese află din sertarele lui comenzile pentru „Păstrează” din chat; fără propuneri, rândul lipsește', () => {
  const { personal, cheie } = radacina();
  const M = require('../nucleu/memorie');
  const cu = M.sertare(personal, 'personal-asistent').text;
  assert.match(cu, /propuneri de task încă nealese pe placă/);
  assert.match(cu, /`task\.js propuse`/);
  assert.match(cu, /`task\.js pastreaza <cheie>`/);
  assert.match(cu, /cazul nu-l deschizi și nu-l alegi tu/);
  // după ce toate sunt alese, rândul nu mai apare
  for (let n = 1; n <= propuse(personal).length; n++) bine(C.executa(personal, 'propus.lasa', { cheie: cheie(n), alegere: 'nu-e-cazul' }, ILINCA), `lăsată ${n}`);
  assert.doesNotMatch(M.sertare(personal, 'personal-asistent').text, /încă nealese? pe placă/);
});
