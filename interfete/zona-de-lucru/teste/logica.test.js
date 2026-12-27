'use strict';
// Logica Zonei de lucru, pe instantaneul din exemplele contractului (programul îl dă în FOUNDEROS_PROGRAM).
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

test('contractul: Zona de lucru pe 1.7 (`om.aplicatie`) merge pe 1.7 și pe o zecimală mai mare; nu pe 1.6 și nici pe 2.x', () => {
  for (const [v, merge] of [['1.7', true], ['1.8', true], ['1.6', false], ['2.0', false], [undefined, false]]) assert.strictEqual(L.verificaContract({ ...inst, contract: v }) === null, merge, String(v));
});

test('excepția asistentului (36a): taskul unei activități autonome, deschis, la un om; nu și la rol sau închis', () => {
  const idx = L.indexeaza(inst);
  const a = idx.toate('activitate').find((x) => x.campuri.felDeLucru === 'autonom');
  const caz = idx.toate('caz').find((c) => c.campuri.proces === a.id.split('/')[0]) || { id: 'x' };
  const t = (responsabil, st) => ({ tip: 'task', cheie: 'task:t', responsabil, stare: st, campuri: { caz: caz.id, activitate: a.id.split('/')[1] } });
  if (!idx.element(`caz:${caz.id}`)) return; // exemplele n-au caz pe o activitate autonomă
  assert.strictEqual(L.exceptiaAgentului(idx, t('om:liviu', 'de_facut')), true);
  assert.strictEqual(L.exceptiaAgentului(idx, t(`rol:${a.campuri.rol}`, 'de_facut')), false);
  assert.strictEqual(L.exceptiaAgentului(idx, t('om:liviu', 'incheiata')), false);
});

test('1.7: Luciana și Oana (`aplicatie: zona-de-lucru`) nu primesc comutatorul și trimiterile spre founderOS', () => {
  assert.strictEqual(L.areFounderos(inst), true);
  assert.strictEqual(L.areFounderos({ ...inst, om: { ...inst.om, aplicatie: 'zona-de-lucru' } }), false);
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
  // proba 26: taskul unui proces despre founderOS e al aplicației founderOS („Activitatea mea”), nu al Zonei
  const copie = JSON.parse(JSON.stringify(inst));
  copie.elemente.find((e) => e.cheie === 'proces:ofertare').campuri.grup = 'founderos';
  const ale = copie.elemente.filter((e) => e.tip === 'task' && e.responsabil === 'om:madalina' && L.deschis(e)).map((e) => e.cheie);
  assert.deepStrictEqual(L.taskurileMeleDinCazuri(L.indexeaza({ ...copie, vederi: { ...copie.vederi, taskurileMele: ale } }), 'madalina'), []);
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

test('contractul 1.26: cazurile fără ștafetă nu sunt ale Zonei: nici procesul din alt sistem, nici numărul, nici taskurile lor', () => {
  const idx = L.indexeaza(inst);
  // „Încasări” (MiniCRM) are în exemple cazuri lucrate în afara sistemului, deschise aici: nu apare în Zonă
  const afara = idx.toate('caz').filter((c) => c.campuri.proces === 'incasari' && c.stare === 'deschis');
  assert.ok(afara.length && afara.every((c) => c.campuri.faraStafeta === true && !L.alZonei(c)));
  assert.ok(!L.proceseleZonei(idx).some((x) => x.proces.id === 'incasari'));
  // un caz al „Ofertării” făcut fără ștafetă: nu se mai numără, iar taskul lui iese din „Taskurile mele”
  const copie = JSON.parse(JSON.stringify(inst));
  const ofertat = copie.elemente.find((e) => e.tip === 'caz' && e.stare === 'deschis' && e.campuri.proces === 'ofertare');
  ofertat.campuri.faraStafeta = true;
  const i2 = L.indexeaza(copie);
  assert.strictEqual(L.proceseleZonei(i2).find((x) => x.proces.id === 'ofertare').deschise, 0);
  assert.ok(!L.taskurileMeleDinCazuri(i2, 'madalina').some((t) => t.campuri.caz === ofertat.id));
  // un contract mai vechi, fără câmp: cazul e al Zonei
  assert.strictEqual(L.alZonei({ campuri: {} }), true);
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
  // fără caz (vederea „Listă” a procesului): aceleași activități, toate de urmat; ramura, doar dacă se cere
  assert.deepStrictEqual(L.drumulProcesului(idx, idx.element('proces:ofertare')).map((x) => x.stare), ['urmeaza', 'urmeaza', 'urmeaza', 'poate']);
});

test('comutatorul dintre aplicații (35a): doar când organizația are un proces al ei în sistemul de lucru de bază', () => {
  assert.strictEqual(L.folosesteZona(L.indexeaza(inst)), true);
  const altundeva = JSON.parse(JSON.stringify(inst));
  // procesele despre founderOS rulează și ele în baza, dar nevăzut: nu înseamnă că organizația folosește Zona
  altundeva.elemente.filter((e) => e.tip === 'proces').forEach((p) => { if (p.campuri.grup !== 'founderos') p.campuri.sistemDeLucru = { id: 'minicrm', nume: 'MiniCRM', adresa: null }; });
  assert.strictEqual(L.folosesteZona(L.indexeaza(altundeva)), false);
});

test('cine face o activitate, activitatea de după și ramurile care se pot cere la închidere', () => {
  const idx = L.indexeaza(inst);
  const a = (id) => idx.element(`activitate:ofertare/${id}`);
  // omul întâi, apoi agentul, cu rolul în paranteză (hotărârea lui Liviu, 17 nov., după macheta diagramei)
  assert.strictEqual(L.cineFace(idx, a('calcul-pret')), 'Mădălina, cu asistentul Vera (asistentul rolului Vânzări)');
  assert.strictEqual(L.cineFace(idx, a('redactare')), 'asistentul Vera (asistentul rolului Vânzări), singur · excepțiile la Mădălina');
  assert.strictEqual(L.cineFace(idx, a('trimitere')), 'Mădălina (Vânzări)');
  assert.strictEqual(L.cineFace(idx, idx.element('activitate:facturare/emitere')), 'Luciana (Contabilitate)');
  assert.strictEqual(L.numeResponsabil(idx, 'rol:vanzari'), 'asistentul Vera (asistentul rolului Vânzări)');
  // mai mulți titulari: toți apar; celălalt titular vede taskul colegului și îl poate lua
  const multi = JSON.parse(JSON.stringify(inst));
  multi.elemente.find((e) => e.cheie === 'rol:vanzari').campuri.titulari = ['madalina', 'luciana'];
  const calcul = multi.elemente.find((e) => e.tip === 'task' && e.campuri.activitate === 'calcul-pret');
  Object.assign(calcul, { stare: 'in_lucru', responsabil: 'om:madalina' });
  const im = L.indexeaza(multi);
  assert.strictEqual(L.cineFace(im, im.element('activitate:ofertare/calcul-pret')), 'Mădălina, Luciana, cu asistentul Vera (asistentul rolului Vânzări)');
  assert.ok(L.taskurileColegilorDeRol(im, 'luciana').some((t) => t.cheie === calcul.cheie));
  assert.deepStrictEqual(L.taskurileColegilorDeRol(im, 'liviu'), []);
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

test('1.5, decizia la „Gata”: întrebarea și ieșirile taskului, unde duce fiecare; subprocesul unei decizii nu e bifă; sfârșitul cazului', () => {
  const copie = JSON.parse(JSON.stringify(inst));
  const t = copie.elemente.find((e) => e.tip === 'task' && e.campuri.caz);
  Object.assign(t.campuri, { activitate: 'predare' });
  const caz = copie.elemente.find((e) => e.cheie === t.parinte);
  Object.assign(caz.campuri, { proces: 'livrare', sfarsit: 'refuzat' });
  const idx = L.indexeaza(copie);
  const d = L.deciziaTaskului(idx, t);
  assert.strictEqual(d.intrebare, 'Clientul primește marfa?');
  const a = idx.element('activitate:livrare/predare');
  assert.deepStrictEqual(d.iesiri.map((e) => [e.eticheta, L.undeDuce(idx, a, e)]), [['primește', 'mai departe: cazul se încheie cu rezultatul procesului'], ['returnează', 'ramura „Retur”'], ['refuză', 'cazul se închide: Refuzat la livrare']]);
  assert.deepStrictEqual(L.subproceseLaInchidere(idx, t), [], 'returul se alege ca ieșire, nu ca bifă');
  assert.deepStrictEqual(L.sfarsitulCazului(idx, caz), { titlu: 'Refuzat la livrare', rezultat: false });
  // un task fără decizie
  assert.strictEqual(L.deciziaTaskului(L.indexeaza(inst), inst.elemente.find((e) => e.tip === 'task' && e.campuri.activitate === 'calcul-pret')), null);
});

test('legăturile: loginul Claude Code căzut se spune ca în aplicație, cu comanda de copiat (S198)', () => {
  const l = L.legaturi({ canale: [], programul: [{ id: 'claude-code', fel: 'login', bine: false, stare: 'cazut', expira: null, verificat: null, comanda: 'claude auth login' }] }, Date.now());
  assert.deepStrictEqual([l.rele, l.semn.text, l.programul[0].cum, l.programul[0].actiune.comanda], [1, 'Loginul Claude Code a expirat', 'Loginul de pe acest calculator a expirat.', 'claude auth login']);
});
