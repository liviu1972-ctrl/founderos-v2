'use strict';
// Logica aplicației founderOS, pe instantaneul din exemplele contractului (programul îl dă în FOUNDEROS_PROGRAM).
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

test('contractul: aplicația founderOS pe 1.7 (`om.aplicatie`) merge pe 1.7 și pe o zecimală mai mare; nu pe 1.6 și nici pe 2.x', () => {
  for (const [v, merge] of [['1.7', true], ['1.8', true], ['1.6', false], ['2.0', false], [undefined, false]]) assert.strictEqual(L.verificaContract({ ...inst, contract: v }) === null, merge, String(v));
});

test('unde merge cazul după un task dintr-un subproces (36a): următoarea din subproces, apoi „apoi” sau activitatea de după locul lui', () => {
  const copie = JSON.parse(JSON.stringify(inst));
  const E = copie.elemente;
  const cazLiv = { ...E.find((e) => e.tip === 'caz'), cheie: 'caz:livrare-proba', id: 'livrare-proba', parinte: 'proces:livrare' };
  cazLiv.campuri = { ...cazLiv.campuri, proces: 'livrare', subprocese: ['retur'] };
  const cazOf = { ...E.find((e) => e.tip === 'caz'), cheie: 'caz:ofertare-proba', id: 'ofertare-proba' };
  cazOf.campuri = { ...cazOf.campuri, proces: 'ofertare', subprocese: ['negociere@calcul-pret'] };
  E.push(cazLiv, cazOf);
  const task = (caz, activitate) => ({ tip: 'task', cheie: 'task:x', campuri: { caz, activitate } });
  const urm = (ix, caz, a) => (L.activitateaUrmatoare(ix, task(caz, a)) || {}).cheie || null;
  let ix = L.indexeaza(copie);
  // principală: cea de după ea; ultima: nimic
  assert.strictEqual(urm(ix, 'ofertare-proba', 'calcul-pret'), 'activitate:ofertare/redactare');
  assert.strictEqual(urm(ix, 'ofertare-proba', 'trimitere'), null);
  // subprocesul cu „apoi”: după ultima lui activitate, „apoi”
  assert.strictEqual(urm(ix, 'livrare-proba', 'primire-retur'), 'activitate:livrare/pregatire');
  // fără „apoi”, cu `dupa: trimitere` (ultima principală): nimic după
  assert.strictEqual(urm(ix, 'ofertare-proba', 'recalculare'), null);
  // fără `dupa`: locul la care a fost cerut (`negociere@calcul-pret`), deci „redactare”
  E.find((e) => e.cheie === 'subproces:ofertare/negociere').campuri.dupa = null;
  ix = L.indexeaza(copie);
  assert.strictEqual(urm(ix, 'ofertare-proba', 'recalculare'), 'activitate:ofertare/redactare');
});

test('ziua unui moment e pe calendarul omului (36a: o observație de la 00:29 apărea „ieri”); un termen fără oră rămâne', () => {
  const dupaMiezulNoptii = new Date(2026, 10, 18, 0, 29).toISOString(); // în UTC poate fi încă 17 nov.
  assert.strictEqual(L.ziLocala(dupaMiezulNoptii), '2026-11-18');
  assert.strictEqual(L.zi(dupaMiezulNoptii), '18 nov.' + (new Date().getFullYear() === 2026 ? '' : ' 2026'));
  assert.strictEqual(L.ziRelativa(dupaMiezulNoptii, false, new Date(2026, 10, 18, 9, 0)), 'azi');
  assert.strictEqual(L.ziLocala('2026-11-20'), '2026-11-20');
  assert.strictEqual(L.ziRelativa('2026-11-18', true, new Date(2026, 10, 18, 23, 30)), 'până azi');
  assert.deepStrictEqual([L.ziLocala(''), L.ziLocala(null), L.ziLocala('altceva')], ['', '', 'altceva']);
});

test('scrierile mele la rând (36a): a doua bifă, plecată cu versiunea de dinainte de recitire, trece la versiunea mea; a unui coleg rămâne conflict', () => {
  const mele = {};
  assert.strictEqual(L.versiuneaDeTrimis(mele, 'task:t1', 10), 10, 'nimic scris încă: versiunea citită');
  L.tineMinteScrierea(mele, 'task:t1', 10, 11);
  assert.strictEqual(L.versiuneaDeTrimis(mele, 'task:t1', 10), 11, 'a doua bifă, din pagina nerecitită');
  L.tineMinteScrierea(mele, 'task:t1', 11, 12);
  assert.strictEqual(L.versiuneaDeTrimis(mele, 'task:t1', 10), 12, 'a treia, tot din pagina veche');
  assert.strictEqual(L.versiuneaDeTrimis(mele, 'task:t1', 12), 12, 'pagina recitită: neschimbat');
  assert.strictEqual(L.versiuneaDeTrimis(mele, 'task:t1', 9), 9, 'o versiune pe care n-am depășit-o eu: conflictul rămâne al serverului');
  assert.strictEqual(L.versiuneaDeTrimis(mele, 'task:t2', 10), 10, 'alt element');
  assert.deepStrictEqual(L.tineMinteScrierea(mele, null, 1, 2), mele, 'fără cheie, nimic');
});

test('1.7: omul cu `aplicatie: zona-de-lucru` n-are founderOS (fără comutator și trimiteri); ceilalți, da', () => {
  assert.deepStrictEqual([inst.om.aplicatie, L.areFounderos(inst)], ['founderos', true]);
  assert.strictEqual(L.areFounderos({ ...inst, om: { ...inst.om, aplicatie: 'zona-de-lucru' } }), false);
  assert.strictEqual(L.areFounderos({ ...inst, om: { id: 'x', nume: 'X' } }), true, 'fără câmp (program mai vechi), ca un membru');
});

// ---------- Zona de lucru (1.4) ----------

const cuTaskurileLui = (om) => {
  const deschise = inst.elemente.filter((e) => e.tip === 'task' && e.responsabil === `om:${om}` && L.deschis(e)).map((e) => e.cheie);
  return L.indexeaza({ ...inst, om: { id: om, nume: om, primaPagina: 'cerere' }, vederi: { ...inst.vederi, taskurileMele: deschise } });
};

test('taskurile mele din Zona: doar cele din cazuri, nu cele ale livrabilelor sau libere', () => {
  const idx = cuTaskurileLui('madalina');
  const mele = L.taskurileMeleDinCazuri(idx, 'madalina');
  assert.ok(mele.length >= 1);
  for (const t of mele) assert.ok(t.campuri.caz && t.responsabil === 'om:madalina', t.cheie);
  assert.ok(!mele.some((t) => t.campuri.livrabil), 'taskul livrabilului e al aplicației founderOS');
  assert.deepStrictEqual(L.taskurileMeleDinCazuri(L.indexeaza(inst), 'liviu'), [], 'taskul liber al lui Liviu nu e al Zonei');
});

test('procesele Zonei: cele din baza, cu cazurile deschise; nu cele din alt sistem fără cazuri aici, nici cele despre founderOS', () => {
  const idx = L.indexeaza(inst);
  const l = L.proceseleZonei(idx);
  assert.deepStrictEqual(l.map((x) => [x.proces.id, x.inBaza]), [['facturare', true], ['livrare', true], ['ofertare', true]]);
  assert.strictEqual(l.find((x) => x.proces.id === 'ofertare').deschise, 1);
  // un proces mutat în MiniCRM, cu un caz început în baza, rămâne până se termină cazul (S50)
  const mutat = JSON.parse(JSON.stringify(inst));
  const ofertare = mutat.elemente.find((e) => e.cheie === 'proces:ofertare');
  ofertare.campuri.sistemDeLucru = { id: 'minicrm', nume: 'MiniCRM', adresa: null };
  mutat.elemente.find((e) => e.cheie === 'proces:facturare').campuri.grup = 'founderos';
  mutat.elemente.find((e) => e.cheie === 'proces:livrare').campuri.sistemDeLucru = { id: 'minicrm', nume: 'MiniCRM', adresa: null };
  assert.deepStrictEqual(L.proceseleZonei(L.indexeaza(mutat)).map((x) => [x.proces.id, x.inBaza, x.deschise]), [['ofertare', false, 1]]);
});

test('drumul cazului: activitățile în ordine, cu starea lor; ramura necerută e posibilă cât cazul e deschis', () => {
  const idx = L.indexeaza(inst);
  const caz = idx.toate('caz').find((c) => c.stare === 'deschis' && c.campuri.proces === 'ofertare');
  const d = L.drumulCazului(idx, caz);
  assert.deepStrictEqual(d.map((x) => [x.activitate.id, x.stare, x.ramura && x.ramura.id]), [
    ['ofertare/calcul-pret', 'gata', null], ['ofertare/redactare', 'acum', null], ['ofertare/trimitere', 'urmeaza', null], ['ofertare/recalculare', 'poate', 'negociere'],
  ]);
  assert.strictEqual(d[3].ramura.daca, 'clientul cere alt preț');
  // cerută, ramura urmează; un caz închis își sare ce n-a făcut
  assert.strictEqual(L.drumulCazului(idx, { ...caz, campuri: { ...caz.campuri, subprocese: ['negociere'] } })[3].stare, 'urmeaza');
  const inchis = idx.toate('caz').find((c) => c.stare === 'inchis');
  assert.deepStrictEqual(L.drumulCazului(idx, inchis).map((x) => x.stare), ['acum', 'sarit', 'sarit', 'sarit']);
});

test('mai mulți titulari pe un rol (17 nov.): toți apar la cine face; ceilalți titulari văd taskul colegului și îl pot lua', () => {
  // „Vânzări” primește doi titulari, Mădălina și Luciana; taskul de calcul e la Mădălina
  const multi = JSON.parse(JSON.stringify(inst));
  const rol = multi.elemente.find((e) => e.cheie === 'rol:vanzari');
  rol.campuri.titulari = ['madalina', 'luciana'];
  const calcul = multi.elemente.find((e) => e.tip === 'task' && e.campuri.activitate === 'calcul-pret');
  Object.assign(calcul, { stare: 'in_lucru', responsabil: 'om:madalina' });
  const idx = L.indexeaza(multi);
  assert.deepStrictEqual(L.titulariRolului(rol), ['madalina', 'luciana']);
  assert.deepStrictEqual(L.titulariRolului({ campuri: { titular: 'ana' } }), ['ana'], 'un instantaneu fără `titulari` are doar `titular`');
  assert.strictEqual(L.cineFace(idx, idx.element('activitate:ofertare/calcul-pret')), 'Mădălina, Luciana, cu asistentul Vera (asistentul rolului Vânzări)');
  const laColegi = L.taskurileColegilorDeRol(idx, 'luciana');
  assert.ok(laColegi.some((t) => t.cheie === calcul.cheie), 'Luciana, celălalt titular, vede taskul Mădălinei');
  assert.ok(laColegi.every((t) => t.responsabil === 'om:madalina' && t.campuri.caz && L.activitateaTaskului(idx, t).campuri.rol === 'vanzari'));
  assert.deepStrictEqual(L.taskurileColegilorDeRol(idx, 'madalina'), [], 'al ei e la „Taskurile mele”, nu la colegi');
  assert.deepStrictEqual(L.taskurileColegilorDeRol(idx, 'liviu'), [], 'cine nu e titular nu-l vede aici');
});

test('cine face o activitate, activitatea de după și ramurile care se pot cere la închidere', () => {
  const idx = L.indexeaza(inst);
  const a = (id) => idx.element(`activitate:ofertare/${id}`);
  // omul întâi, apoi agentul, cu rolul în paranteză (hotărârea lui Liviu, 17 nov., după macheta diagramei)
  assert.strictEqual(L.cineFace(idx, a('calcul-pret')), 'Mădălina, cu asistentul Vera (asistentul rolului Vânzări)');
  assert.strictEqual(L.cineFace(idx, a('redactare')), 'asistentul Vera (asistentul rolului Vânzări), singur · excepțiile la Mădălina');
  assert.strictEqual(L.cineFace(idx, a('trimitere')), 'Mădălina (Vânzări)');
  assert.strictEqual(L.cineFace(idx, idx.element('activitate:facturare/emitere')), 'Luciana (Contabilitate)');
  const parti = L.cineFaceParti(idx, a('calcul-pret'));
  assert.deepStrictEqual([parti.inainte, parti.dupa, parti.oameni, parti.agent], ['Mădălina, cu asistentul Vera (asistentul rolului ', ')', 'Mădălina', 'Vera']);
  assert.strictEqual(L.deUndeRol(idx.element('rol:vanzari')), 'scris în organizație');
  assert.strictEqual(L.deUndeRol({ campuri: { pachet: 'ssm-su@3.0.0' } }), 'din pachetul ssm-su, versiunea 3.0.0');
  assert.strictEqual(L.numeResponsabil(idx, 'rol:vanzari'), 'asistentul Vera (asistentul rolului Vânzări)');
  assert.strictEqual(L.numeResponsabil(idx, 'om:madalina'), 'Mădălina');
  const redactare = idx.toate('task').find((t) => t.campuri.activitate === 'redactare');
  assert.strictEqual(L.activitateaUrmatoare(idx, redactare).id, 'ofertare/trimitere');
  assert.deepStrictEqual(L.subproceseLaInchidere(idx, redactare), [], 'negocierea se cere doar după trimitere');
  const laTrimitere = { ...redactare, campuri: { ...redactare.campuri, activitate: 'trimitere' } };
  assert.deepStrictEqual(L.subproceseLaInchidere(idx, laTrimitere).map((s) => s.titlu), ['negociere']);
  assert.strictEqual(L.activitateaUrmatoare(idx, laTrimitere), null, 'ultima activitate principală');
  assert.deepStrictEqual(['Ana Ilie', 'Mira', '', 'vera maria pop'].map(L.initiale), ['AI', 'M', '?', 'VM']);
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

test('reîmprospătarea (Liviu, 24 nov.): instantaneul se compară întreg, fără momentul citirii', () => {
  assert.ok(L.instantaneuLaFel(inst, { ...inst, la: 'altă dată' }), 'momentul citirii nu contează');
  // o schimbare fără versiune nouă (un proces scris de mână, rezultatul unei rulări): amprenta n-o vede, comparația da
  const faraVersiune = { ...inst, elemente: inst.elemente.map((e, i) => (i === 1 ? { ...e, titlu: `${e.titlu} (schimbat)` } : e)) };
  assert.strictEqual(L.amprenta(inst), L.amprenta(faraVersiune));
  assert.ok(!L.instantaneuLaFel(inst, faraVersiune));
  assert.ok(!L.instantaneuLaFel(inst, { ...inst, dimineata: { altceva: 1 } }), 'și ce e în afara elementelor');
  assert.ok(!L.instantaneuLaFel(inst, null) && !L.instantaneuLaFel(null, inst));
});

test('reîmprospătarea de la 5 minute: redesenez doar cât omul nu scrie și doar când s-a schimbat ceva', () => {
  const liber = { ascunsa: false, focusInCamp: false, scrisNetrimis: false, dialogDeschis: false, schimbat: true };
  assert.strictEqual(L.deRedesenat(liber), true);
  assert.strictEqual(L.deRedesenat({ ...liber, focusInCamp: true }), false, 'focus într-un câmp');
  assert.strictEqual(L.deRedesenat({ ...liber, scrisNetrimis: true }), false, 'un formular cu ceva scris și netrimis');
  assert.strictEqual(L.deRedesenat({ ...liber, ascunsa: true }), false, 'fila ascunsă');
  assert.strictEqual(L.deRedesenat({ ...liber, dialogDeschis: true }), false, 'un dialog sau un asistent care lucrează');
  assert.strictEqual(L.deRedesenat({ ...liber, schimbat: false }), false, 'instantaneul neschimbat');
  assert.strictEqual(L.deRedesenat(null), false);
});

test('ritmul recitirii (2 dec.): ales de om, implicit 2 minute; la 10 minute fără om; pe loc la revenire', () => {
  const MIN = 60000;
  assert.deepStrictEqual(['40-secunde', '2-minute', '5-minute', undefined, 'altceva'].map(L.ritmRecitire), [40000, 2 * MIN, 5 * MIN, 2 * MIN, 2 * MIN]);
  const acum = 100 * MIN;
  // cât lucrează omul: ritmul ales; după 10 minute fără mouse și tastatură: 10 minute
  assert.strictEqual(L.pasulRecitirii({ recitire: '40-secunde', acum, omLa: acum - 9 * MIN }), 40000);
  assert.strictEqual(L.pasulRecitirii({ recitire: '40-secunde', acum, omLa: acum - 10 * MIN }), 10 * MIN);
  assert.strictEqual(L.pasulRecitirii({ recitire: '5-minute', acum, omLa: acum - 60 * MIN }), 10 * MIN);
  // de la ceas: când a trecut pasul, nu cât fila e ascunsă
  const s = { recitire: '2-minute', acum, omLa: acum - MIN, ascunsa: false };
  assert.strictEqual(L.deRecitit({ ...s, la: acum - 119000 }), false);
  assert.strictEqual(L.deRecitit({ ...s, la: acum - 2 * MIN }), true);
  assert.strictEqual(L.deRecitit({ ...s, la: acum - 2 * MIN, ascunsa: true }), false, 'fila ascunsă');
  assert.strictEqual(L.deRecitit({ ...s, omLa: acum - 30 * MIN, la: acum - 9 * MIN }), false, 'noaptea: la 10 minute');
  assert.strictEqual(L.deRecitit({ ...s, omLa: acum - 30 * MIN, la: acum - 10 * MIN }), true);
  // la revenire: pe loc, dacă ce vede e mai vechi decât ritmul ales
  assert.strictEqual(L.deRecititLaRevenire({ recitire: '2-minute', acum, la: acum - 7 * MIN }), true);
  assert.strictEqual(L.deRecititLaRevenire({ recitire: '2-minute', acum, la: acum - MIN }), false);
  // butonul spune cât de proaspăt e ce se vede
  assert.deepStrictEqual([NaN, 5000, MIN, 3 * MIN, 25 * MIN, 61 * MIN].map(L.recititAcum),
    [null, 'recitit acum câteva secunde', 'recitit acum un minut', 'recitit acum 3 minute', 'recitit acum 25 de minute', 'recitit acum mai bine de o oră']);
});

test('răspunsul asistentului (pachetul 19): Markdown desfăcut în blocuri, fără semne rămase; HTML-ul din text rămâne text', () => {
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
test('rolul fără asistent: doar fișa cu „agent: false” spune că nu are; unul necunoscut rămâne al serverului', () => {
  const rol = (id, areAgent) => ({ tip: 'rol', cheie: `rol:${id}`, id, titlu: id, campuri: { areAgent } });
  const idx = L.indexeaza({ ...inst, elemente: [...inst.elemente, rol('vanzari-x', false), rol('nog-x', true)] });
  assert.strictEqual(L.rolCuAgent(idx, 'vanzari-x'), false);
  assert.strictEqual(L.rolCuAgent(idx, 'nog-x'), true);
  assert.strictEqual(L.rolCuAgent(idx, 'personal-asistent'), true);
});

// ---------- Aplicația founderOS: conducerea (1.4) ----------

const ACUM = new Date(2026, 10, 17, 10, 0);

test('„Activitatea mea”: cererile în ordinea din contract, cu felul, butonul și când; apoi schimbările înlocuite', () => {
  const idx = L.indexeaza(inst);
  const c = L.cereri(idx, 'liviu', ACUM);
  assert.deepStrictEqual(c.slice(0, inst.vederi.activitateaMea.length).map((x) => x.element.cheie), inst.vederi.activitateaMea);
  const pe = (tip) => c.find((x) => x.element.tip === tip);
  assert.deepStrictEqual([pe('observatie').fel, pe('observatie').buton, pe('observatie').href.slice(0, 14)], ['O observație de analizat', 'Analizează', '#/observatie/2']);
  assert.deepStrictEqual([pe('livrabil').fel, pe('livrabil').href], ['Livrabilul tău, din proiectul „Implementarea CRM”', '#/livrabil/implementare-crm/import']);
  assert.deepStrictEqual([pe('proiect').fel, pe('proiect').vorba], ['Proiectul tău', 'Un singur loc pentru clienți și oferte.']);
  assert.strictEqual(pe('task').fel, 'Taskul tău');
  const inloc = c.find((x) => x.inlocuire);
  assert.deepStrictEqual([inloc.fel, inloc.buton, inloc.vorba], ['O schimbare a ta, înlocuită', 'Am văzut', inloc.inlocuire.text]);
  assert.ok(!c.some((x) => x.element.tip === 'task' && x.element.campuri.caz), 'nimic din cazuri');
});

test('cererile: taskul din observație, livrabilul de acceptat, taskul unui proces despre founderOS, blocajul unui proces despre founderOS', () => {
  const copie = JSON.parse(JSON.stringify(inst));
  const E = (k) => copie.elemente.find((e) => e.cheie === k);
  const taskLiber = copie.elemente.find((e) => e.tip === 'task' && e.responsabil === 'om:liviu' && !e.campuri.caz);
  const obs = copie.elemente.find((e) => e.tip === 'observatie' && e.stare === 'inchisa');
  Object.assign(obs.campuri, { urmare: 'task', legatura: taskLiber.id });
  const liv = E('livrabil:implementare-crm/lista-campuri');
  liv.stare = 'de_acceptat';
  // facturarea devine proces despre founderOS, cu un caz și taskul lui la Liviu, și o observație de blocaj
  const fact = E('proces:facturare');
  fact.campuri.grup = 'founderos';
  const caz = { tip: 'caz', cheie: 'caz:facturare-2026-11-02', id: 'facturare-2026-11-02', titlu: 'Factura lunii', parinte: fact.cheie, stare: 'deschis', responsabil: null, divizie: null, versiune: null, cale: null, campuri: { proces: 'facturare', deschisLa: '2026-11-17T09:00:00', taskuri: [] } };
  const t = { ...JSON.parse(JSON.stringify(taskLiber)), cheie: 'task:t-20261102-aaaabbbb', id: 't-20261102-aaaabbbb', titlu: 'Emiterea facturii: Factura lunii, 2026-11-17', parinte: caz.cheie };
  t.campuri.caz = caz.id;
  t.campuri.activitate = 'emitere';
  Object.assign(t.campuri, { comentarii: [], descriere: 'Activitatea „Emiterea facturii” din procesul „Facturare”, în cazul „Factura lunii, 2026-11-17” (facturare-2026-11-17).' });
  const blocaj = { ...JSON.parse(JSON.stringify(obs)), cheie: 'observatie:2026-11-17-blocat', id: '2026-11-17-blocat', stare: 'noua', campuri: { ...obs.campuri, de: 'rol:vanzari', despre: caz.cheie, fel: 'blocaj', urmare: null, legatura: null } };
  copie.elemente.push(caz, t, blocaj);
  copie.vederi.activitateaMea = [blocaj.cheie, liv.cheie, taskLiber.cheie, t.cheie];
  const c = L.cereri(L.indexeaza(copie), 'liviu', ACUM);
  assert.deepStrictEqual(c.slice(0, 4).map((x) => x.fel), ['Un proces despre founderOS s-a oprit', 'Un livrabil de acceptat', 'Taskul tău, din observația lui Vera', 'Din procesul „Facturare”, pornit azi']);
  assert.deepStrictEqual([c[1].titlu, c[1].vorba], ['Acceptă „Lista câmpurilor din CRM”', 'Gata când: aprobată de Liviu']);
  // taskul procesului despre founderOS: ce are de făcut (activitatea), fără titlul tehnic cu data în formă de cod
  assert.strictEqual(c[3].titlu, 'Emiterea facturii');
  assert.ok(!/\d{4}-\d{2}-\d{2}/.test(c[3].titlu + c[3].fel + c[3].vorba), 'nici în propoziția de sub titlu (descrierea tehnică a taskului)');
});

test('taskul unui proces despre founderOS, pe limba omului: activitatea, procesul și ziua în cuvinte; alt task: null', () => {
  const copie = JSON.parse(JSON.stringify(inst));
  copie.elemente.find((e) => e.cheie === 'proces:facturare').campuri.grup = 'founderos';
  const caz = { tip: 'caz', cheie: 'caz:f-1', id: 'f-1', titlu: 'Factura lunii, 2026-11-05', parinte: 'proces:facturare', stare: 'deschis', responsabil: null, divizie: null, versiune: null, cale: null, campuri: { proces: 'facturare', deschisLa: '2026-11-05T09:00:00', taskuri: [] } };
  const baza = copie.elemente.find((e) => e.tip === 'task' && !e.campuri.caz);
  const t = { ...JSON.parse(JSON.stringify(baza)), cheie: 'task:t-1', id: 't-1', titlu: 'Emiterea facturii: Factura lunii, 2026-11-05', parinte: caz.cheie };
  Object.assign(t.campuri, { caz: 'f-1', activitate: 'emitere' });
  const fara = { ...JSON.parse(JSON.stringify(t)), cheie: 'task:t-2', id: 't-2', titlu: 'Pasul: Cazul, 2026-11-05' };
  fara.campuri.activitate = 'nu-mai-e';
  copie.elemente.push(caz, t, fara);
  const idx = L.indexeaza(copie);
  const r = L.taskDeProcesFounderos(idx, idx.element('task:t-1'), ACUM);
  assert.deepStrictEqual([r.titlu, r.din, r.proces.id], ['Emiterea facturii', 'Din procesul „Facturare”, pornit pe 5 nov.', 'facturare']);
  assert.strictEqual(L.taskDeProcesFounderos(idx, idx.element('task:t-2'), ACUM).titlu, 'Pasul', 'fără activitate: partea dinaintea cazului');
  assert.strictEqual(L.taskDeProcesFounderos(idx, baza, ACUM), null, 'un task liber rămâne cum e');
  copie.elemente.find((e) => e.cheie === 'proces:facturare').campuri.grup = null;
  const idx2 = L.indexeaza(copie);
  assert.strictEqual(L.taskDeProcesFounderos(idx2, idx2.element('task:t-1'), ACUM), null, 'taskul unui proces al organizației rămâne cum e');
});

test('plăcile: patru, peste aceleași cereri; observațiile de analizat sunt alarma', () => {
  const p = L.placi(L.cereri(L.indexeaza(inst), 'liviu', ACUM));
  assert.deepStrictEqual(p.map((x) => [x.id, x.eticheta, x.numar, x.alarma]), [['observatii', 'de analizat', 1, true], ['taskuri', 'taskurile mele', 2, false], ['livrabile', 'livrabile', 1, false], ['proiecte', 'proiectele mele', 1, false]]);
  assert.deepStrictEqual(L.placi([]).map((x) => [x.numar, x.alarma]), [[0, false], [0, false], [0, false], [0, false]]);
});

test('Sistemul Operațional pe grupuri: macroprocesele, fără macroproces, apoi „founderOS”', () => {
  assert.deepStrictEqual(L.proceseOperational(L.indexeaza(inst)).map((g) => [g.titlu, g.procese.map((p) => p.id), g.founderos]), [['Fluxul de Valoare', ['livrare', 'ofertare'], false], ['Financiar', ['incasari'], false], ['Fără macroproces', ['facturare'], false]]);
  const copie = JSON.parse(JSON.stringify(inst));
  copie.elemente.find((e) => e.cheie === 'proces:facturare').campuri.grup = 'founderos';
  const g = L.proceseOperational(L.indexeaza(copie));
  assert.deepStrictEqual(g.map((x) => [x.titlu, x.procese.map((p) => p.id)]), [['Fluxul de Valoare', ['livrare', 'ofertare']], ['Financiar', ['incasari']], ['founderOS', ['facturare']]]);
  assert.match(g[2].scop, /Rulează singure/);
});

test('ce s-a schimbat la un proces (și la activitățile lui) și din ce observații; ultima rulare a unui proces', () => {
  const copie = JSON.parse(JSON.stringify(inst));
  copie.schimbari = [
    { la: '2026-11-16T10:00:00Z', cine: 'Liviu', cum: 'sesiune', autonom: false, elemente: ['activitate:ofertare/redactare'], subiect: 'pasul TVA', commit: 'a1b2c3d' },
    { la: '2026-11-15T10:00:00Z', cine: 'Liviu', cum: 'sesiune', autonom: false, elemente: ['proces:facturare'], subiect: 'altceva', commit: 'b1b2c3d' },
  ];
  assert.deepStrictEqual(L.schimbarileElementului(copie, 'proces:ofertare').map((s) => s.commit), ['a1b2c3d']);
  assert.deepStrictEqual(L.schimbarileElementului(copie, 'activitate:ofertare/calcul-pret'), []);
  const obs = copie.elemente.find((e) => e.tip === 'observatie' && e.stare === 'inchisa');
  obs.campuri.urmare = 'ajustare';
  assert.deepStrictEqual(L.cereriObservatiei(L.indexeaza(copie), 'proces:ofertare').map((o) => o.id), [obs.id]);
  copie.rulari = [{ la: '2026-11-17T05:00:00Z', proces: 'ofertare', activitate: 'redactare', rol: 'vanzari', rezultat: 'reusita', task: null, cost: 0.4, rezumat: null }, { la: '2026-11-16T05:00:00Z', proces: 'ofertare', activitate: null, rol: 'vanzari', rezultat: 'blocata', task: null, cost: null, rezumat: null }];
  assert.strictEqual(L.ultimaRulare(copie, 'ofertare').rezultat, 'reusita');
  assert.strictEqual(L.ultimaRulare(copie, 'facturare'), null);
});

test('proiectul: livrabilele acceptate din total, fără cele anulate; observația unui task; rolul despre founderOS; zilele', () => {
  const idx = L.indexeaza(inst);
  const pr = L.progresProiect(idx, idx.element('proiect:implementare-crm'));
  assert.deepStrictEqual([pr.acceptate, pr.total, pr.livrabile.map((l) => l.id).sort()], [0, 2, ['implementare-crm/import', 'implementare-crm/lista-campuri']]);
  assert.strictEqual(L.observatiaTaskului(idx, idx.toate('task')[0]), null);
  assert.strictEqual(L.rolDespreFounderos(idx, 'vanzari'), false);
  assert.strictEqual(L.rolDespreFounderos(idx, 'nu-e'), false);
  assert.deepStrictEqual(['2026-11-17', '2026-11-16', '2026-11-03'].map((z) => L.ziRelativa(z, false, ACUM)), ['azi', 'ieri', '3 nov.']);
  assert.deepStrictEqual(['2026-11-17', '2026-11-18', '2026-11-25', '2026-11-10', null].map((z) => L.ziRelativa(z, true, ACUM)), ['până azi', 'până mâine', 'până pe 25 nov.', 'întârziat', '']);
});

test('cine primește un task din aplicație (oamenii și rolurile cu asistent) și elementele modelului de schimbat la închidere', () => {
  const idx = L.indexeaza(inst);
  const r = L.responsabiliOameni(idx).map((x) => x.ref);
  assert.ok(r.includes('om:liviu') && r.includes('rol:vanzari'));
  assert.ok(!r.includes('rol:contabil'), 'un rol fără asistent nu primește taskuri: le primește titularul lui');
  assert.ok(!r.some((x) => /^asistent:/.test(x)));
  const m = L.elementeDeModel(idx);
  assert.deepStrictEqual(m.slice(0, 2).map((x) => x.cheie), ['proces:facturare', 'activitate:facturare/emitere']);
  assert.ok(m.some((x) => x.cheie === 'activitate:ofertare/recalculare'), 'și activitățile ramurilor');
});

// Liviu, 24 nov.: observațiile din Jurnalul personal apăreau în „Activitatea mea” ca taskuri, cu bifa care încheia un task.
test('rândul personal: taskul are bifa și durata; observația și livrabilul, pagina lor și starea, fără bifă', () => {
  const t = L.randulPersonal({ tip: 'task', id: 't1', pagina: '#/task/t1', ziLucru: '2026-11-20', durataMin: 30, eticheta: 'de făcut' }, '2026-11-24');
  assert.deepStrictEqual(t, { fel: 'task', pagina: '#/task/t1', bifa: true, stare: null, durataMin: 30, intarziat: true });
  assert.strictEqual(L.randulPersonal({ tip: 'task', id: 't2', ziLucru: '2026-11-24' }, '2026-11-24').intarziat, false);
  const o = L.randulPersonal({ tip: 'observatie', id: 'o1', pagina: '#/observatie/o1', eticheta: 'de analizat', ziLucru: '2026-11-01', durataMin: 10 }, '2026-11-24');
  assert.deepStrictEqual(o, { fel: 'observatie', pagina: '#/observatie/o1', bifa: false, stare: { text: 'de analizat', cere: true }, durataMin: null, intarziat: false });
  const l = L.randulPersonal({ tip: 'livrabil', id: 'p/l', pagina: '#/livrabil/p/l', eticheta: 'de acceptat' }, '2026-11-24');
  assert.deepStrictEqual([l.fel, l.pagina, l.bifa, l.stare], ['livrabil', '#/livrabil/p/l', false, { text: 'de acceptat', cere: true }]);
  assert.deepStrictEqual(L.randulPersonal({ tip: 'livrabil', id: 'p/m', pagina: '#/livrabil/p/m', eticheta: 'în lucru' }).stare, { text: 'în lucru', cere: false });
});

// Legăturile (7 dec.; macheta o, varianta A): ușa Slack a lui Liviu a murit sâmbătă, 5 dec., la 0:29, și a stat oprită
// două zile fără să se vadă nicăieri.
const LOC_ = (s) => { const [d, o] = s.split(' '); const [y, m, z] = d.split('-').map(Number); const [hh, mm] = o.split(':').map(Number); return new Date(y, m - 1, z, hh, mm).toISOString(); };
const ACUM_L = new Date(2026, 11, 7, 9, 40).getTime(); // luni, 7 dec., 9:40
test('legăturile: momentul pe limba omului (azi, azi-noapte, ieri, ziua săptămânii, data) și „acum 20 de minute”', () => {
  assert.strictEqual(L.momentul(LOC_('2026-12-07 08:14'), ACUM_L), 'azi, la 8:14');
  assert.strictEqual(L.momentul(LOC_('2026-12-07 00:29'), ACUM_L), 'azi-noapte, la 0:29');
  assert.strictEqual(L.momentul(LOC_('2026-12-06 22:05'), ACUM_L), 'ieri, la 22:05');
  assert.strictEqual(L.momentul(LOC_('2026-12-05 00:29'), ACUM_L), 'sâmbătă, la 0:29');
  assert.strictEqual(L.momentul(LOC_('2026-12-05 00:29'), ACUM_L, true), 'sâmbătă, 0:29');
  assert.strictEqual(L.momentul(LOC_('2026-11-29 10:00'), ACUM_L), '29 nov., la 10:00');
  assert.strictEqual(L.momentul(null, ACUM_L), '');
  assert.deepStrictEqual([L.inUrma(20 * 60000), L.inUrma(60000), L.inUrma(3 * 3600000), L.inUrma(10000)], ['acum 20 de minute', 'acum un minut', 'acum 3 ore', 'acum câteva secunde']);
});

const LEG = (canale, programul) => ({ canale, programul: programul || [{ id: 'ceas', fel: 'ceas', bine: true, ales: 'desktop', aici: true, ultima: LOC_('2026-12-07 09:20'), mod: null, comanda: 'node ceas.js ceas --aici' }, { id: 'salvarea', fel: 'salvarea', bine: true, rezultat: 'la-zi', la: LOC_('2026-12-07 09:39') }] });
const USA_ = (o) => Object.assign({ id: 'slack', nume: 'Slack', fel: 'usa', bine: true, deCand: LOC_('2026-12-02 08:14'), niciodata: false, motiv: null, deOm: false, reporniri: null, comanda: 'node conector.js usa porneste slack' }, o);
test('legăturile: totul merge → un rând gri, „Legăturile merg”, cu numele la hover', () => {
  const l = L.legaturi(LEG([USA_(), { id: 'whatsapp', fel: 'whatsapp', bine: true, sincronizare: { la: LOC_('2026-12-07 09:20') } }, { id: 'gmail', nume: 'Gmail', fel: 'cont', bine: true }]), ACUM_L);
  assert.deepStrictEqual([l.rele, l.semn], [0, { rau: false, text: 'Legăturile merg' }]);
  assert.strictEqual(l.tip, 'Slack, WhatsApp, Gmail, Ceasul, Salvarea pe GitHub: merg');
  assert.deepStrictEqual(l.canale.map((x) => x.cum), ['Merge din miercuri, la 8:14.', 'Asociat; arhiva adusă ultima dată azi, la 9:20.', 'Legat.']);
  assert.strictEqual(l.programul[0].cum, 'Bate din oră în oră; ultima dată acum 20 de minute.');
  assert.strictEqual(l.programul[1].cum, 'La zi cu GitHub: azi, la 9:39.');
  assert.strictEqual(l.cuCont, true);
  assert.strictEqual(L.legaturi(null), null, 'un server vechi, fără legături: nimic');
});
test('legăturile: un conector din contul Claude legat, de reconectat sau care nu se poate verifica (8 dec.)', () => {
  const CONT = (o) => Object.assign({ id: 'calendar', nume: 'Google Calendar', fel: 'cont', bine: true }, o);
  const legat = L.legaturi(LEG([CONT({ stare: 'legat', verificat: LOC_('2026-12-07 09:20') })]), ACUM_L).canale[0];
  assert.deepStrictEqual([legat.rau, legat.cum, legat.rol], [false, 'Legat; verificat azi, la 9:20.', 'în contul Claude']);
  const l = L.legaturi(LEG([CONT({ stare: 'de_reconectat', bine: false })]), ACUM_L);
  const r = l.canale[0];
  assert.deepStrictEqual([l.rele, l.semn], [1, { rau: true, text: 'Google Calendar: de reconectat' }]);
  assert.strictEqual(r.rau, true);
  assert.match(r.cum, /^De reconectat: contul Claude cere din nou acordul tău/);
  assert.strictEqual(r.deCe, 'În aplicația Claude: Setări → Conectori, apoi „Connect” la Google Calendar.');
  assert.strictEqual(r.actiune, undefined, 'fără buton: se reconectează în aplicația Claude');
  const n = L.legaturi(LEG([CONT({ stare: 'nu_stiu' })]), ACUM_L);
  assert.deepStrictEqual([n.rele, n.canale[0].rau, n.canale[0].cum], [0, false, 'Nu se poate verifica de aici încă.']);
  assert.strictEqual(L.legaturi(LEG([CONT({})]), ACUM_L).canale[0].cum, 'Legat.', 'un server mai vechi, fără stare: legat');
});
test('legăturile: ușa Slack moartă la 0:29 → portocaliu, de când, butonul „Pornește ușa”; după repornirea ceasului, spusă', () => {
  const l = L.legaturi(LEG([USA_({ bine: false, deCand: LOC_('2026-12-05 00:29'), motiv: 'procesul s-a oprit fără să spună de ce (calculatorul oprit, o eroare)' })]), ACUM_L);
  assert.deepStrictEqual(l.semn, { rau: true, text: 'Slack: ușa e oprită din sâmbătă, 0:29' });
  const u = l.canale[0];
  assert.strictEqual(u.cum, 'Oprită din sâmbătă, la 0:29. Mesajele de atunci așteaptă și le ia când pornește.');
  assert.match(u.deCe, /^Procesul s-a oprit fără să spună de ce .*Ceasul o repornește singur la bătaia următoare; poți și acum\.$/);
  assert.deepStrictEqual(u.actiune, { fel: 'porneste', id: 'slack', text: 'Pornește ușa', comanda: 'node conector.js usa porneste slack' });
  // repornită de ceas: verde, cu urma repornirii
  const r = L.legaturi(LEG([USA_({ deCand: LOC_('2026-12-07 09:10'), reporniri: { n: 1, la: LOC_('2026-12-07 09:10'), cazutaLa: LOC_('2026-12-05 00:29'), max: 3 } })]), ACUM_L).canale[0];
  assert.deepStrictEqual([r.rau, r.cum, r.deCe], [false, 'Merge din azi, la 9:10.', 'Căzută sâmbătă, la 0:29; ceasul a repornit-o azi, la 9:10.']);
  // a căzut de 3 ori azi: ceasul n-o mai pornește
  const t = L.legaturi(LEG([USA_({ bine: false, deCand: LOC_('2026-12-07 09:30'), motiv: 'n-a pornit: token invalid', reporniri: { n: 3, max: 3 } })]), ACUM_L).canale[0];
  assert.match(t.deCe, /^Ceasul a repornit-o de 3 ori azi și a căzut din nou, deci n-o mai pornește singur până mâine\. Ultima dată: n-a pornit: token invalid\.$/);
  // oprită de om
  const o = L.legaturi(LEG([USA_({ bine: false, deOm: true, deCand: LOC_('2026-12-06 22:05'), motiv: 'oprită de om (conector.js usa opreste)' })]), ACUM_L).canale[0];
  assert.strictEqual(o.cum, 'Oprită de tine ieri, la 22:05. Mesajele de atunci așteaptă; ceasul n-o pornește singur.');
});
// S144 (7 dec.; §19, 99): Gmail-ul secundar, conectorul propriu cu autorizare: legat, de reconectat, nelegat
test('S144: legăturile, Gmail-ul secundar: legat cu adresa; de reconectat → portocaliu, „Reconectează”; nelegat → „Leagă”', () => {
  const GP = (o) => Object.assign({ id: 'gmail-secundar', nume: 'Gmail secundar', fel: 'autorizare', bine: true, cont: 'ilinca.personal@gmail.com', niciodata: false, deCand: LOC_('2026-12-01 10:00'), ultima: LOC_('2026-12-07 09:35'), motiv: null, comanda: 'node "C:\\founderos\\personal\\conectori\\gmail-secundar\\server\\autorizare.js" conecteaza --cont ilinca.personal@gmail.com' }, o);
  const bine = L.legaturi(LEG([GP()]), ACUM_L);
  assert.deepStrictEqual([bine.rele, bine.canale[0].cum, bine.canale[0].rol], [0, 'Legat · ilinca.personal@gmail.com; ultima citire azi, la 9:35.', 'ilinca.personal@gmail.com']);
  assert.strictEqual(bine.canale[0].actiune, undefined);
  const rau = L.legaturi(LEG([GP({ bine: false, deCand: LOC_('2026-12-07 06:10'), motiv: 'Google a retras accesul' })]), ACUM_L);
  assert.deepStrictEqual(rau.semn, { rau: true, text: 'Gmail secundar: de reconectat' });
  assert.match(rau.canale[0].cum, /^De reconectat din azi, la 6:10: Google nu mai primește accesul dat/);
  assert.deepStrictEqual(rau.canale[0].actiune, {
    fel: 'reconecteaza', id: 'gmail-secundar', text: 'Reconectează', comanda: GP().comanda,
    spune: 'Se deschide pagina Google în browser: alegi contul și accepți accesul.', deja: 'Pagina Google e deja deschisă în browser: alegi contul și accepți accesul.',
  });
  const nou = L.legaturi(LEG([GP({ bine: false, niciodata: true, cont: null, ultima: null })]), ACUM_L);
  assert.deepStrictEqual([nou.semn.text, nou.canale[0].actiune.text], ['Gmail secundar: nelegat', 'Leagă']);
  // nicio cheie sau token în ce ajunge la pagină: doar adresa și comanda
  assert.doesNotMatch(JSON.stringify(bine), /token|secret/i);
});
// S145 (7 dec.): Google așteaptă acordul omului pentru citire, cerut într-o rulare fără om: portocaliu, fără buton nou
test('S145: legăturile, Gmail-ul secundar: Google așteaptă acordul → rândul spune să ceară o căutare din chat, fără buton', () => {
  const l = L.legaturi(LEG([{ id: 'gmail-secundar', nume: 'Gmail secundar', fel: 'autorizare', bine: false, acord: { unealta: 'search_threads', la: LOC_('2026-12-07 07:00') }, cont: 'ilinca.personal@gmail.com', niciodata: false, deCand: LOC_('2026-12-01 10:00'), ultima: null, motiv: null, comanda: 'x' }]), ACUM_L);
  assert.deepStrictEqual(l.semn, { rau: true, text: 'Gmail secundar: așteaptă acordul tău' });
  assert.strictEqual(l.canale[0].cum, 'Google așteaptă acordul tău pentru citire: deschide un chat și cere asistentului personal o căutare în Gmail-ul secundar.');
  assert.match(l.canale[0].deCe, /Always allow this tool/);
  assert.strictEqual(l.canale[0].actiune, undefined);
});
// S147 (7 dec., cerut de Liviu: „omul trebuie doar să dea clic”): WhatsApp 1.2.7 își declară reconectarea → „Asociază”
test('S147: legăturile, WhatsApp neasociat: „Asociază”, nu comanda; fereastra deschisă → fără buton; încercarea neprinsă, cu ora', () => {
  const WA = (o) => Object.assign({ id: 'whatsapp', fel: 'whatsapp', bine: false, niciodata: false, deCand: LOC_('2026-12-07 06:10'), reconectare: true, asociere: null, comanda: 'node "C:\\x\\whatsapp.js" asociaza' }, o);
  const r = L.legaturi(LEG([WA()]), ACUM_L).canale[0];
  assert.deepStrictEqual([r.actiune.fel, r.actiune.id, r.actiune.text], ['reconecteaza', 'whatsapp', 'Asociază']);
  assert.match(r.cum, /^Neasociat din azi, la 6:10: WhatsApp a închis legătura/);
  assert.strictEqual(r.deCe, 'Se deschide pe calculator o fereastră Chrome cu un cod, și când te uiți la aplicație de pe telefon. Pe telefon: WhatsApp → Dispozitive asociate → Asociază un dispozitiv și scanezi codul. Aștepți să apară lista conversațiilor, apoi închizi fereastra.');
  assert.doesNotMatch(r.deCe, /PowerShell/);
  assert.match(r.actiune.spune, /^S-a deschis pe calculator fereastra Chrome cu codul\. Pe telefon:/);
  assert.strictEqual(r.actiune.deja, 'Fereastra Chrome cu codul e deja deschisă pe calculator.');
  // fereastra deschisă: portocaliu, fără buton, cu ora
  const c = L.legaturi(LEG([WA({ asociere: { stare: 'in_curs', inceput: LOC_('2026-12-07 09:38') } })]), ACUM_L);
  assert.deepStrictEqual([c.semn.text, c.canale[0].actiune, c.canale[0].cum], ['WhatsApp: se asociază', undefined, 'Fereastra Chrome cu codul e deschisă pe calculator din azi, la 9:38.']);
  // fereastra închisă prea devreme: butonul revine, iar rândul o spune
  const n = L.legaturi(LEG([WA({ asociere: { stare: 'neprinsa', inceput: LOC_('2026-12-07 09:20'), sfarsit: LOC_('2026-12-07 09:25') } })]), ACUM_L).canale[0];
  assert.strictEqual(n.actiune.text, 'Asociază');
  assert.match(n.cum, /^Asocierea pornită azi, la 9:20 nu s-a prins: fereastra s-a închis înainte de scanare/);
  const e = L.legaturi(LEG([WA({ asociere: { stare: 'eroare', inceput: LOC_('2026-12-07 09:20'), mesaj: 'nu găsesc Chrome pe acest calculator' } })]), ACUM_L).canale[0];
  assert.match(e.cum, /^Asocierea pornită azi, la 9:20 n-a mers: nu găsesc Chrome pe acest calculator\./);
  // o încercare de dinainte ca WhatsApp să închidă legătura nu se mai spune
  assert.match(L.legaturi(LEG([WA({ asociere: { stare: 'neprinsa', inceput: LOC_('2026-12-01 09:20') } })]), ACUM_L).canale[0].cum, /^Neasociat din azi/);
  // asociat: verde, fără buton
  assert.strictEqual(L.legaturi(LEG([WA({ bine: true, asociere: { stare: 'asociat', inceput: LOC_('2026-12-07 09:20') } })]), ACUM_L).canale[0].actiune, undefined);
});
test('legăturile: WhatsApp neasociat, ceasul tăcut sau în alt mod, GitHub care nu răspunde; mai multe rele → „N legături nu merg”', () => {
  const w = L.legaturi(LEG([{ id: 'whatsapp', fel: 'whatsapp', bine: false, niciodata: false, deCand: LOC_('2026-12-07 06:10'), comanda: 'node "C:\\founderos\\personal\\conectori\\whatsapp\\server\\whatsapp.js" asociaza' }]), ACUM_L);
  assert.deepStrictEqual([w.semn.text, w.canale[0].actiune.fel, w.canale[0].actiune.text], ['WhatsApp: neasociat', 'comanda', 'Asociază din nou']);
  assert.match(w.canale[0].cum, /^Neasociat din azi, la 6:10: WhatsApp a închis legătura/);
  const ceas = (o) => L.legaturi(LEG([], [Object.assign({ id: 'ceas', fel: 'ceas', bine: false, ales: 'desktop', aici: true, ultima: LOC_('2026-12-06 18:00'), mod: null }, o)]), ACUM_L).programul[0];
  assert.deepStrictEqual([ceas({}).cum, ceas({}).semn], ['N-a mai bătut din ieri, la 18:00.', 'Ceasul nu bate']);
  assert.strictEqual(ceas({ ultima: LOC_('2026-12-07 09:00'), mod: 'default' }).cum, 'Ultima bătaie, azi, la 9:00, s-a oprit: programarea e în modul „default”, nu în „Auto”.');
  assert.strictEqual(ceas({ bine: true, aici: false, ales: 'laptop' }).cum, 'Bate pe calculatorul „laptop”.');
  assert.strictEqual(ceas({ ales: null, comanda: 'node ceas.js ceas --aici' }).actiune.text, 'Alege acest calculator');
  const sv = L.legaturi(LEG([], [{ id: 'salvarea', fel: 'salvarea', bine: false, rezultat: 'offline', reusita: LOC_('2026-12-07 08:00') }]), ACUM_L).programul[0];
  assert.deepStrictEqual([sv.semn, sv.cum], ['GitHub nu răspunde', 'GitHub nu răspunde; ultima sincronizare reușită: azi, la 8:00.']);
  const doua = L.legaturi(LEG([USA_({ bine: false, deCand: LOC_('2026-12-05 00:29') }), { id: 'whatsapp', fel: 'whatsapp', bine: false, niciodata: true, comanda: 'x' }]), ACUM_L);
  assert.deepStrictEqual(doua.semn, { rau: true, text: '2 legături nu merg' });
});

// Ceasul în cloud (9 dec.; §8, „Ceasul în cloud”; macheta „ceasul-in-cloud”): rândul „Ceasul”, pe locurile omului.
const CEAS_ = (locuri, o) => Object.assign({ id: 'ceas', fel: 'ceas', bine: true, ales: 'desktop', aici: true, ultima: LOC_('2026-12-07 09:20'), mod: null, comanda: 'node ceas.js ceas --aici', locuri }, o);
const PERS_ = (o) => Object.assign({ id: 'personal', nume: null, personal: true, aici: true, cloud: false }, o);
const ORG_ = (o) => Object.assign({ id: 'delta', nume: 'Delta', personal: false, aici: false, cloud: false }, o);
const ceasCu = (c) => L.legaturi(LEG([], [c]), ACUM_L, { asistent: 'Ada' }).programul[0];
test('ceasul în cloud: doar pe calculator → rândul de până acum, plus „Și cu calculatorul închis?” cu ce-i spui Adei', () => {
  const r = ceasCu(CEAS_([PERS_(), ORG_()]));
  assert.deepStrictEqual([r.rau, r.cum, r.locuri], [false, 'Bate din oră în oră; ultima dată acum 20 de minute.', undefined]);
  assert.strictEqual(r.laCerere.titlu, 'Și cu calculatorul închis?');
  // cu o organizație printre locuri, textul spune și contul ei (146c, 1)
  assert.match(r.laCerere.text, /^Ceasul poate bate și în cloud: .* Locul tău personal bate pe contul tău Claude; o organizație, în contul care ține ceasul ei\./);
  assert.match(ceasCu(CEAS_([PERS_()])).laCerere.text, /^Ceasul poate bate și în cloud, pe contul tău Claude:/);
  assert.match(ceasCu(CEAS_([ORG_()])).laCerere.text, /^Ceasul poate bate și în cloud, în contul care ține ceasul organizației:/);
  assert.doesNotMatch(ceasCu(CEAS_([ORG_()])).laCerere.text, /contul tău Claude/);
  assert.deepStrictEqual(r.laCerere.spune, [{ cui: 'Adei', ce: 'Pornește ceasul în cloud pentru locul meu personal' }, { cui: 'Adei', ce: 'Pornește ceasul în cloud pentru Delta' }]);
  // un server mai vechi, fără locuri: nimic nou
  assert.strictEqual(ceasCu(CEAS_(undefined)).laCerere, undefined);
  // fără agent personal: „asistentului”; numele lui după regula paginii
  assert.strictEqual(L.legaturi(LEG([], [CEAS_([PERS_()])]), ACUM_L).programul[0].laCerere.spune[0].cui, 'asistentului');
  assert.deepStrictEqual([L.alCui('Ada'), L.alCui('Matei'), L.alCui('asistentul de sistem')], ['Adei', 'lui Matei', 'asistentului de sistem']);
});
test('ceasul în cloud: un loc în cloud, celălalt pe calculator → rezumatul pe un rând, locurile la clic, oprirea și pornirea', () => {
  const r = ceasCu(CEAS_([PERS_({ cloud: true, cere: [], ultimaCloud: LOC_('2026-12-07 03:07'), tacut: false, asteapta: [] }), ORG_()]));
  assert.deepStrictEqual([r.rau, r.locuriDeschise, r.laCerere], [false, false, undefined]);
  assert.strictEqual(r.cum, 'Bate în cloud pentru locul tău personal și pe acest calculator pentru Delta.');
  const [p, d] = r.locuri;
  assert.deepStrictEqual([p.nume, p.unde, p.cand, p.deschis], ['Locul tău personal', 'în cloud', 'în cloud azi-noapte, la 3:07', false]);
  assert.match(p.texte[0], /^Rutinele locului rulează în cloud, pe contul tău Claude, și cu calculatorul închis\./);
  // oprirea, ca pornirea: ce-i spui agentului, în chat (§19, 129; butonul e scos)
  assert.deepStrictEqual(p.opreste, { cui: 'Adei', ce: 'Oprește ceasul din cloud pentru locul meu personal', langa: null });
  assert.deepStrictEqual([d.nume, d.unde, d.cand, d.opreste], ['Delta', 'pe calculator', 'ultima bătaie acum 20 de minute', undefined]);
  assert.deepStrictEqual(d.spune, { cui: 'Adei', ce: 'Pornește ceasul în cloud pentru Delta' });
  // toate în cloud, fără calculator ales: oprirea spune că ceasul nu mai bate nicăieri
  const t = ceasCu(CEAS_([PERS_({ cloud: true, cere: [], ultimaCloud: LOC_('2026-12-07 09:07'), asteapta: [] })], { ales: null, aici: false, ultima: null, bine: true }));
  assert.deepStrictEqual([t.rau, t.cum, t.actiune], [false, 'Bate în cloud.', undefined]);
  assert.strictEqual(t.locuri[0].opreste.langa, 'După oprire, ceasul acestui loc nu mai bate nicăieri, până alegi un calculator.');
});
test('ceasul în cloud: o organizație în cloud → contul care ține ceasul ei, rezultatul în caz și task, fără email (146c, 1)', () => {
  const r = ceasCu(CEAS_([PERS_(), ORG_({ cloud: true, cere: [], ultimaCloud: LOC_('2026-12-07 09:07'), asteapta: [] })]));
  const d = r.locuri[1];
  assert.strictEqual(d.texte[0], 'Rutinele organizației rulează în cloud, în contul care ține ceasul ei, și cu calculatorul închis. Rezultatul rămâne în caz și în task; ce nu poate face asistentul vine la titularul rolului, ca task.');
  assert.doesNotMatch(d.texte.join(' '), /email|contul tău Claude/);
});
test('ceasul în cloud: în amândouă, cu o activitate care așteaptă calculatorul; pe pagina asistentului, rândul ei', () => {
  const asteapta = [{ proces: 'furnizor', activitate: 'reaminteste', titlu: 'Reamintire către furnizor', rol: 'personal-asistent', motiv: 'așteaptă calculatorul: cere WhatsApp personal' }];
  const c = CEAS_([PERS_({ cloud: true, cere: ['WhatsApp personal'], ultimaCloud: LOC_('2026-12-07 09:07'), asteapta })]);
  const r = ceasCu(c);
  assert.strictEqual(r.cum, 'Bate în cloud și pe acest calculator: cloudul ia ce poate, calculatorul ce cere WhatsApp personal.');
  const p = r.locuri[0];
  assert.deepStrictEqual([p.unde, p.cand, p.asteapta], ['în amândouă', 'în cloud azi, la 9:07 · aici acum 20 de minute', 'o activitate așteaptă calculatorul']);
  assert.deepStrictEqual(p.texte, ['„Reamintire către furnizor” așteaptă calculatorul: cere WhatsApp personal și rulează o dată, la prima lui bătaie.', 'Ce cere WhatsApp personal rulează doar pe calculator. Restul rulează în cloud, și cu calculatorul închis.']);
  const leg = LEG([], [c]);
  assert.deepStrictEqual(L.asteaptaCalculatorul(leg, 'personal-asistent'), [{ proces: 'furnizor', titlu: '„Reamintire către furnizor”', sub: 'așteaptă calculatorul: cere WhatsApp personal', semn: 'fără task încă',
    dupa: 'rulează o dată, la prima bătaie a calculatorului', tip: 'Cere WhatsApp personal, care e doar pe calculatorul tău. Ceasul de acolo o rulează o dată, la prima lui bătaie.' }]);
  assert.deepStrictEqual([L.asteaptaCalculatorul(leg, 'alt-rol'), L.asteaptaCalculatorul(null, 'x'), L.asteaptaCalculatorul(LEG([]), 'x')], [[], [], []]);
});
test('ceasul în cloud: ștafeta care cere calculatorul → rândul ei pe pagina asistentului, cu cazul și taskul deja făcut', () => {
  const asteapta = [{ proces: 'comanda', activitate: 'reaminteste', titlu: 'Reamintire către furnizor', rol: 'personal-asistent', motiv: 'așteaptă calculatorul: cere WhatsApp personal', stafeta: true, task: '20261210-ab12cd34', caz: 'comanda-20261209-x', cazTitlu: 'Comanda de stofă' }];
  const c = CEAS_([PERS_({ cloud: true, cere: ['WhatsApp personal'], ultimaCloud: LOC_('2026-12-07 09:07'), asteapta })]);
  assert.deepStrictEqual(L.asteaptaCalculatorul(LEG([], [c]), 'personal-asistent'), [{ proces: 'comanda', stafeta: true, task: '20261210-ab12cd34', titlu: '„Reamintire către furnizor”, cazul „Comanda de stofă”',
    sub: 'așteaptă calculatorul: cere WhatsApp personal', semn: 'taskul așteaptă', dupa: 'rulează o dată, la prima bătaie a calculatorului',
    tip: 'Cere WhatsApp personal, care e doar pe calculatorul tău. Ceasul de acolo ia taskul o dată, la prima lui bătaie.' }]);
  // sub „Ceasul”, se numără și se spune ca o scadență
  const p = ceasCu(c).locuri[0];
  assert.deepStrictEqual([p.asteapta, p.texte[0]], ['o activitate așteaptă calculatorul', '„Reamintire către furnizor” așteaptă calculatorul: cere WhatsApp personal și rulează o dată, la prima lui bătaie.']);
});
test('ceasul în cloud: antetul panoului „Legăturile” urmează ceasul; fără niciun loc în cloud, textul de până acum', () => {
  const antet = (c) => L.legaturi(LEG([], [c]), ACUM_L, { asistent: 'Ada' }).antet;
  const AZI = 'Ce ține founderOS legat de lumea ta, pe acest calculator. Programul le verifică singur, fără model.';
  // ca azi: doar pe calculator, un server vechi fără locuri, fără rândul ceasului
  assert.deepStrictEqual([antet(CEAS_([PERS_(), ORG_()])), antet(CEAS_(undefined)), L.legaturi(LEG([]), ACUM_L).antet], [AZI, AZI, AZI]);
  const nor = { cloud: true, cere: [], ultimaCloud: LOC_('2026-12-07 03:07'), tacut: false, asteapta: [] };
  assert.strictEqual(antet(CEAS_([PERS_(), ORG_({ ...nor, nume: 'Tipografia Delta' })])), 'Ce ține founderOS legat de lumea ta. Ceasul bate în cloud pentru Tipografia Delta și pe acest calculator pentru locul tău personal. Programul le verifică singur, fără model.');
  assert.strictEqual(antet(CEAS_([PERS_(nor), ORG_(), ORG_({ id: 'sigma', nume: 'Sigma' })])), 'Ce ține founderOS legat de lumea ta. Ceasul bate în cloud pentru locul tău personal și pe acest calculator pentru celelalte. Programul le verifică singur, fără model.');
  assert.strictEqual(antet(CEAS_([PERS_(nor), ORG_(nor)])), 'Ce ține founderOS legat de lumea ta. Ceasul bate în cloud pentru toate locurile tale. Programul le verifică singur, fără model.');
  assert.strictEqual(antet(CEAS_([PERS_({ ...nor, cere: ['WhatsApp personal'] })])), 'Ce ține founderOS legat de lumea ta. Ceasul bate în cloud și pe acest calculator pentru ce cere WhatsApp personal. Programul le verifică singur, fără model.');
  // calculatorul ales e altul
  assert.match(antet(CEAS_([PERS_(nor), ORG_()], { aici: false, ales: 'laptop' })), /în cloud pentru locul tău personal și pe calculatorul „laptop” pentru Delta\./);
});
test('ceasul în cloud: a tăcut → portocaliu, „Ceasul din cloud a tăcut”, locul desfăcut; încă n-a bătut → gri', () => {
  const l = L.legaturi(LEG([], [CEAS_([PERS_(), ORG_({ cloud: true, cere: [], ultimaCloud: LOC_('2026-12-06 03:07'), tacut: true, asteapta: [] })], { bine: false })]), ACUM_L, { asistent: 'Ada' });
  const r = l.programul[0];
  assert.deepStrictEqual(l.semn, { rau: true, text: 'Ceasul din cloud a tăcut' });
  assert.deepStrictEqual([r.rau, r.locuriDeschise, r.cum], [true, true, 'Ceasul din cloud a tăcut la Delta: n-a mai bătut din ieri, la 3:07.']);
  const d = r.locuri[1];
  assert.deepStrictEqual([d.unde, d.rau, d.deschis, d.cand], ['în cloud, a tăcut', true, true, 'ultima bătaie ieri, la 3:07']);
  assert.deepStrictEqual(d.spune, { cui: 'Adei', ce: 'Repară ceasul în cloud pentru Delta' });
  assert.deepStrictEqual(d.opreste, { cui: 'Adei', ce: 'Oprește ceasul din cloud pentru Delta', langa: null });
  const n = ceasCu(CEAS_([ORG_({ cloud: true, cere: [], ultimaCloud: null, tacut: false, asteapta: [] })]));
  assert.deepStrictEqual([n.rau, n.locuri[0].cand, n.locuri[0].rau], [false, 'în cloud: încă n-a bătut', false]);
  assert.match(n.locuri[0].texte[0], /^Ceasul din cloud n-a bătut încă pentru acest loc\./);
});
test('ceasul în cloud: calculatorul are încă de bătut și nu bate → „Ceasul de pe calculator nu bate”, cu locurile rămase', () => {
  const r = ceasCu(CEAS_([PERS_({ cloud: true, cere: [], ultimaCloud: LOC_('2026-12-07 09:07'), asteapta: [] }), ORG_()], { ales: null, aici: false, ultima: null, bine: false }));
  assert.deepStrictEqual([r.rau, r.semn, r.cum], [true, 'Ceasul de pe calculator nu bate', 'Niciun calculator nu e ales pentru ceas: procesele din Delta nu pornesc singure.']);
  assert.strictEqual(r.actiune.text, 'Alege acest calculator');
});

// „Rutină” peste tot (Liviu, 10 dec.; raportul 146c, 15): procesul pornit de ceas e „rutină” și în organizație;
// cel pornit de om, și fără element, rămâne „proces”. Capitolul organizației nu se schimbă.
test('eticheta „rutină”: și în organizație, doar la procesul pornit de ceas', () => {
  const proces = (fel) => ({ tip: 'proces', campuri: { declansator: { fel } } });
  for (const fel of ['personal', 'organizatie', null]) {
    assert.deepStrictEqual([proces('timp'), proces('email'), proces('om'), undefined].map((p) => L.felulAfisat('proces', fel, p)), ['rutină', 'rutină', 'proces', 'proces']);
  }
  assert.strictEqual(L.felulAfisat('strategie', 'organizatie'), L.TIPURI.strategie);
  assert.strictEqual(L.capitolAfisat('operational', 'organizatie'), 'Sistemul Operațional');
});

// Loginul Claude Code (11 dec.; §13, „Loginul Claude Code”; §19, 139; S198): rândul de deasupra ceasului.
const LOGIN_ = (o) => Object.assign({ id: 'claude-code', fel: 'login', bine: true, stare: 'conectat', expira: null, verificat: LOC_('2026-12-07 09:30'), comanda: 'claude auth login' }, o);
const cuLogin = (x) => L.legaturi(LEG([], [x, { id: 'salvarea', fel: 'salvarea', bine: true, rezultat: 'la-zi', la: LOC_('2026-12-07 09:39') }]), ACUM_L);
test('S198: loginul Claude Code: conectat, expiră curând (joi, mâine), căzut, expirat între citiri și „nu știu”', () => {
  let l = cuLogin(LOGIN_({ expira: LOC_('2027-01-10 10:15') }));
  assert.deepStrictEqual([l.rele, l.programul[0].nume, l.programul[0].rol, l.programul[0].cum], [0, 'Claude Code', 'pornește asistenții când nu ești de față', 'Conectat; loginul ține până pe 10 ianuarie. Verificat azi, la 9:30.']);
  assert.strictEqual(l.tip, 'Claude Code, Salvarea pe GitHub: merg');
  assert.strictEqual(cuLogin(LOGIN_()).programul[0].cum, 'Conectat. Verificat azi, la 9:30.', 'fără `loginExpiresAt`, fără partea din mijloc');
  // expiră joi, 10 dec., la 12:15: portocaliu, cu comanda de copiat
  l = cuLogin(LOGIN_({ bine: false, stare: 'expira_curand', expira: LOC_('2026-12-10 12:15'), pentru: { ceas: true, usi: ['Slack'] } }));
  const r = l.programul[0];
  assert.deepStrictEqual([l.rele, l.semn, r.rau, r.cum], [1, { rau: true, text: 'Loginul Claude Code expiră joi' }, true, 'Loginul de pe acest calculator expiră joi, la 12:15.']);
  assert.match(r.deCe, /^După aceea, ce pornește singur pe acest calculator \(rutinele ceasului, răspunsurile de pe Slack\) nu mai pornește până îl refaci\. Îl poți reface de pe acum\. Deschizi un terminal \(PowerShell\)/);
  assert.deepStrictEqual(r.actiune, { fel: 'comanda', text: 'Refă loginul', comanda: 'claude auth login' });
  assert.strictEqual(cuLogin(LOGIN_({ bine: false, stare: 'expira_curand', expira: LOC_('2026-12-08 08:00') })).semn.text, 'Loginul Claude Code expiră mâine');
  // căzut: cu momentul în care s-a văzut; și ce le ceri agenților din aplicație așteaptă
  const c = cuLogin(LOGIN_({ bine: false, stare: 'cazut', verificat: LOC_('2026-12-07 09:26') }));
  assert.deepStrictEqual([c.semn.text, c.programul[0].cum], ['Loginul Claude Code a expirat', 'Loginul de pe acest calculator a expirat; s-a văzut azi, la 9:26.']);
  assert.match(c.programul[0].deCe, /nu pornește; nici ce le ceri asistenților din această aplicație\. Deschizi un terminal \(PowerShell\), rulezi comanda de mai jos și urmezi pagina din browser\. Rândul se face gri la următoarea recitire a paginii\.$/);
  assert.strictEqual(c.programul[0].actiune.comanda, 'claude auth login');
  // ultima citire spunea „expiră curând”, iar ora a trecut între timp: a expirat
  const t = cuLogin(LOGIN_({ bine: false, stare: 'expira_curand', expira: LOC_('2026-12-07 09:00') }));
  assert.deepStrictEqual([t.semn.text, t.programul[0].cum], ['Loginul Claude Code a expirat', 'Loginul de pe acest calculator a expirat azi, la 9:00.']);
  // nicio citire încă: gri
  const n = cuLogin(LOGIN_({ stare: 'nu_stiu', verificat: null }));
  assert.deepStrictEqual([n.rele, n.programul[0].rau, n.programul[0].cum, n.programul[0].actiune], [0, false, 'Nu se poate verifica de aici încă.', undefined]);
});

test('S198: paranteza spune doar ce pornește aici: ceasul, ușile pe nume, amândouă; un server fără `pentru`, fără paranteză', () => {
  const deCe = (pentru) => cuLogin(LOGIN_({ bine: false, stare: 'cazut', pentru })).programul[0].deCe;
  assert.match(deCe({ ceas: true, usi: [] }), /^Până îl refaci, ce pornește singur pe acest calculator \(rutinele ceasului\) nu pornește;/);
  assert.match(deCe({ ceas: false, usi: ['Slack'] }), /^Până îl refaci, ce pornește singur pe acest calculator \(răspunsurile de pe Slack\) nu pornește;/);
  assert.match(deCe({ ceas: true, usi: ['Slack', 'Teams'] }), /^Până îl refaci, ce pornește singur pe acest calculator \(rutinele ceasului, răspunsurile de pe Slack și Teams\) nu pornește;/);
  assert.match(deCe(undefined), /^Până îl refaci, ce pornește singur pe acest calculator nu pornește;/);
});
