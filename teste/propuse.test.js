'use strict';
// Lucrul pregătit, tranșa 1 (raportul 105): taskul propus de o rulare, cu gesturile lui prin contract (1.16). S124
// (corectat și păstrat), S125 („Nu acum”), S126 („Nu e cazul”, cu de ce), S127 (bagheta, partea scrisă), S129 („Mă
// răzgândesc”); cine poate scrie; evenimentele din 1.14 se citesc la fel. Testele 1.14 („Am făcut deja”, „Nu e
// cazul”, „Anulează”) sunt mutate aici din `teste/nivel-1.test.js`, pe un loc mai mic.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const C = require('../nucleu/contract');
const taskuri = require('../nucleu/taskuri');
const pregatite = require('../nucleu/pregatite');
const antet = require('../nucleu/antet');
const forma = require('../contract/verifica');
const { ziLocala } = require('../nucleu/structura');

const ILINCA = { de: 'om:ilinca', client: 'test' };
const ADA = { de: 'rol:personal-asistent', client: 'test' };
const ZI = 86400000;
const scrie = (loc, fisiere) => { for (const [rel, text] of Object.entries(fisiere)) { fs.mkdirSync(path.dirname(path.join(loc, rel)), { recursive: true }); fs.writeFileSync(path.join(loc, rel), text); } };
const bine = (r, ce) => { assert.ok(r && !r.eroare, `${ce}: ${JSON.stringify(r && r.eroare)}`); return r; };
const ziDupa = (n, d = new Date()) => ziLocala(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));

// Locul personal al Ilincăi (inventat), cu procesul de seară al Adei; fiecare rulare scrie pagina cu taskurile propuse.
function loc() {
  const l = temp('fos-propuse-');
  scrie(l, {
    'loc.yaml': 'id: personal\nnume: "Ilinca Marin"\nfel: personal\nlimba: ro\n', 'membri.yaml': 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n',
    'roluri/personal-asistent/fisa.md': '---\nid: personal-asistent\npersonaj: "Ada"\nfunctie: "Asistent personal"\ntitular: ilinca\n---\n',
    'operational/procese/seara/proces.md': '---\nid: seara\ntitlu: "Seara"\nstare: activ\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  ore: 19-21\ngazda: ilinca\nactivitati: [rezuma]\n---\n',
    'operational/procese/seara/activitati/rezuma.md': '---\nid: rezuma\ntitlu: "Rezumatul serii"\nrol: personal-asistent\nfel_de_lucru: autonom\nunelte_permise: [citeste-whatsapp]\nciteste_din_afara: true\n---\n',
  });
  return l;
}
let nr = 0;
function rulare(l, randuri, { inUrma = 0 } = {}) {
  nr += 1;
  const caz = bine(C.executa(l, 'caz.deschide', { proces: 'seara', titlu: `Seara ${nr}` }, ILINCA), 'caz').element;
  if (inUrma) {
    const { date, corp } = antet.citeste(l, caz.cale);
    antet.scrie(l, caz.cale, { ...date, deschis_la: new Date(Date.parse(date.deschis_la) - inUrma).toISOString().replace(/\.\d{3}Z$/, 'Z') }, corp, { ordine: Object.keys(date) });
  }
  const t = taskuri.toate(l).find((x) => x.caz === caz.id);
  scrie(l, { [`${caz.cale.replace(/\.md$/, '')}/seara.md`]: `## Taskuri propuse\n\n${randuri.map((r) => `- ${r}`).join('\n')}\n` });
  bine(C.executa(l, 'task.incheie', { id: t.id, versiune: t.versiune, rezultat: 'reusita', explicatie: `${randuri.length} taskuri propuse` }, ADA), 'încheiere');
  return { caz, task: t };
}
const rezultatul = (l, o = {}) => C.instantaneu(l, { om: 'ilinca', ...o }).elemente.find((e) => e.cheie === 'proces:seara').campuri.ultimulRezultat;
const propuse = (l, o) => rezultatul(l, o).propuse;
const ex = (l, nume, intrare, A = ILINCA) => C.executa(l, nume, intrare, A);
const evenimente = (l, id) => taskuri.gaseste(l, id).istoric.filter((e) => e.tip === 'propus');

test('„Am făcut deja” și „Nu e cazul” (Liviu, 24 nov.): propunerea se lasă fără task, pe taskul rulării; „Anulează” o readuce', () => {
  const l = loc();
  const { task: run } = rulare(l, ['Introdu-o pe Mihaela Gheorghe în sistem · Echipa · a cerut-o Dan', 'Răspunde la sondajul blocului · Blocul', 'Plătește interfonul · Bloc · până duminică']);
  const taskuriCate = () => C.instantaneu(l, { om: 'ilinca', tot: true }).elemente.filter((e) => e.tip === 'task').length;
  const [p1, p2, p3] = propuse(l);
  assert.deepStrictEqual(propuse(l).map((x) => x.lasat), [null, null, null]);
  const n = taskuriCate();

  const facut = bine(ex(l, 'propus.lasa', { cheie: p1.creare, alegere: 'facut' }), 'făcut deja');
  assert.strictEqual(facut.element.cheie, `task:${run.id}`, 'se scrie pe taskul rulării');
  assert.ok(facut.atinse.some((e) => e.cheie === 'proces:seara'), 'procesul, cu rezultatul la zi, vine în „atinse”');
  bine(ex(l, 'propus.lasa', { cheie: p2.creare, alegere: 'nu-e-cazul' }), 'nu e cazul');
  const lista = propuse(l);
  assert.deepStrictEqual(lista.map((x) => x.lasat && x.lasat.alegere), ['facut', 'nu-e-cazul', null]);
  assert.match(lista[0].lasat.la, /^\d{4}-\d{2}-\d{2}T/);
  assert.deepStrictEqual(lista.map((x) => x.pastrat), [null, null, null]);
  assert.strictEqual(taskuriCate(), n, 'niciun task creat');
  assert.deepStrictEqual(forma.verificaInstantaneu(C.instantaneu(l, { om: 'ilinca' })), []);
  assert.deepStrictEqual(evenimente(l, run.id).map((e) => [e.ce, e.de, e.alegere]), [
    ['A lăsat propunerea „Introdu-o pe Mihaela Gheorghe în sistem”: făcut deja.', 'om:ilinca', 'facut'],
    ['A lăsat propunerea „Răspunde la sondajul blocului”: nu e cazul.', 'om:ilinca', 'nu-e-cazul']]);
  // aceeași alegere, reluată, nu scrie nimic
  const v = taskuri.gaseste(l, run.id).versiune;
  bine(ex(l, 'propus.lasa', { cheie: p2.creare, alegere: 'nu-e-cazul' }), 'reluată');
  assert.strictEqual(taskuri.gaseste(l, run.id).versiune, v);

  // „Anulează” (1.14): fără alegere, propunerea revine
  bine(ex(l, 'propus.lasa', { cheie: p1.creare }), 'anulare');
  assert.deepStrictEqual(propuse(l).map((x) => x.lasat && x.lasat.alegere), [null, 'nu-e-cazul', null]);
  assert.match(taskuri.gaseste(l, run.id).istoric.at(-1).ce, /^A anulat alegerea la propunerea „Introdu-o/);

  // păstrarea din 1.14 (task.creeaza cu cheia) rămâne; o propunere păstrată nu se mai lasă
  const t = bine(ex(l, 'task.creeaza', { titlu: p3.titlu, responsabil: 'om:ilinca', creare: p3.creare, ziLucru: ziLocala() }), 'păstrează').element;
  assert.deepStrictEqual(propuse(l).map((x) => [x.pastrat, x.lasat && x.lasat.alegere]), [[null, null], [null, 'nu-e-cazul'], [t.cheie, null]]);
  const pastrata = ex(l, 'propus.lasa', { cheie: p3.creare, alegere: 'facut' });
  assert.deepStrictEqual([pastrata.eroare.cod, pastrata.eroare.camp], ['validare', 'cheie']);

  // o cheie care nu e: refuzată curat, nimic scris
  const inainte = taskuri.gaseste(l, run.id).versiune;
  for (const cheie of [`propus:${run.id}/9`, 'propus:t-20260101-aaaaaaaa/1', 'altceva']) {
    const r = ex(l, 'propus.lasa', { cheie, alegere: 'facut' });
    assert.deepStrictEqual([r.eroare.cod, r.eroare.camp], ['inexistent', 'cheie'], cheie);
  }
  assert.deepStrictEqual([ex(l, 'propus.lasa', { cheie: p1.creare, alegere: 'poate' }).eroare.camp, ex(l, 'propus.lasa', { alegere: 'facut' }).eroare.camp], ['alegere', 'cheie']);
  assert.strictEqual(taskuri.gaseste(l, run.id).versiune, inainte);
});

test('S124: taskul propus corectat pe loc și păstrat: taskul are valorile omului; istoricul rulării ține ce a scris asistentul și ce s-a schimbat', () => {
  const l = loc();
  const { task: run } = rulare(l, ['Plătește factura de făină · email de la moară · scadentă vineri', 'Sună-l pe Radu']);
  const [p] = propuse(l);
  const joi = ziDupa(2);
  const vineri = ziDupa(3);
  bine(ex(l, 'propus.schimba', { cheie: p.creare, schimbari: [{ parte: 'propunere', campuri: { titlu: 'Plătește factura morii', ziLucru: joi } }] }), 'corectare');
  bine(ex(l, 'propus.schimba', { cheie: p.creare, schimbari: [{ parte: 'propunere', campuri: { ziLucru: vineri } }] }), 'a doua corectare');
  const acum = propuse(l)[0];
  assert.deepStrictEqual([acum.titlu, acum.ziLucru, acum.nota, acum.schimbatPrin, acum.lasat], ['Plătește factura morii', vineri, 'email de la moară · scadentă vineri', 'om', null]);
  assert.deepStrictEqual(acum.propus0, { titlu: 'Plătește factura de făină', ziLucru: null, durataMin: null });
  assert.strictEqual(propuse(l)[1].propus0, null, 'o propunere neatinsă n-are propus0');
  // aceeași valoare, trimisă din nou, nu scrie nimic
  const v = taskuri.gaseste(l, run.id).versiune;
  bine(ex(l, 'propus.schimba', { cheie: p.creare, schimbari: [{ parte: 'propunere', campuri: { ziLucru: vineri } }] }), 'fără schimbare');
  assert.strictEqual(taskuri.gaseste(l, run.id).versiune, v);
  // corectarea nu atinge alegerea: o propunere lăsată rămâne lăsată
  assert.deepStrictEqual(taskuri.propuseLasate(taskuri.gaseste(l, run.id).istoric).size, 0);

  const r = bine(ex(l, 'propus.pastreaza', { cheie: p.creare }), 'păstrează');
  assert.deepStrictEqual(forma.verificaRaspuns('propus.pastreaza', r), []);
  assert.strictEqual(r.element.cheie, `task:${run.id}`);
  assert.deepStrictEqual([r.creat.titlu, r.creat.campuri.ziLucru, r.creat.responsabil, r.creat.campuri.creare], ['Plătește factura morii', vineri, 'om:ilinca', p.creare]);
  assert.strictEqual(propuse(l)[0].pastrat, r.creat.cheie);
  const ev = evenimente(l, run.id);
  assert.deepStrictEqual(ev.map((e) => e.gest), ['corecteaza', 'corecteaza', 'pastreaza']);
  assert.deepStrictEqual(ev[0].schimbat, { titlu: ['Plătește factura de făină', 'Plătește factura morii'], ziLucru: [null, joi] });
  assert.deepStrictEqual(ev[2].schimbat, { titlu: ['Plătește factura de făină', 'Plătește factura morii'], ziLucru: [null, vineri] }, 'față de ce a scris asistentul');
  assert.ok(!ev.some((e) => e.gest !== 'razgandire' && 'alegere' in e && e.gest !== 'nu-acum'), 'corectarea și păstrarea n-au „alegere”');
  // alegerile, în forma comună, cele mai noi întâi
  const al = rezultatul(l).alegeri;
  assert.deepStrictEqual(al.map((x) => x.gest), ['pastreaza', 'corecteaza', 'corecteaza']);
  assert.match(al[0].text, /^Păstrat, titlul: „Plătește factura morii”, (pus|mutat) /);
  assert.strictEqual(al[0].titlu, 'Plătește factura de făină');
  assert.deepStrictEqual(forma.verificaInstantaneu(C.instantaneu(l, { om: 'ilinca' })), []);
  // a doua păstrare: validare; o schimbare după păstrare: validare
  assert.deepStrictEqual([ex(l, 'propus.pastreaza', { cheie: p.creare }).eroare.cod, ex(l, 'propus.schimba', { cheie: p.creare, schimbari: [{ parte: 'propunere', campuri: { titlu: 'Altceva' } }] }).eroare.cod], ['validare', 'validare']);
  // valorile se verifică: durata întreagă 5–480, o zi reală, un titlu
  const q = propuse(l)[1];
  for (const campuri of [{ durataMin: 3 }, { durataMin: 2.5 }, { ziLucru: '2026-02-30' }, { titlu: '   ' }]) {
    assert.strictEqual(ex(l, 'propus.schimba', { cheie: q.creare, schimbari: [{ parte: 'propunere', campuri }] }).eroare.cod, 'validare', JSON.stringify(campuri));
  }
});

test('S125: „Nu acum” nu se mai numără azi; mâine revine pe placă cu aceeași cheie, chiar dacă rularea nouă n-o propune; rularea nouă o are în text', () => {
  const l = loc();
  const { task: run } = rulare(l, ['Plătește factura de făină', 'Sună-l pe Radu'], { inUrma: 3600000 });
  const [p] = propuse(l);
  const maine = ziDupa(1);
  bine(ex(l, 'propus.lasa', { cheie: p.creare, alegere: 'nu-acum' }), 'nu acum');
  const e = evenimente(l, run.id).at(-1);
  assert.deepStrictEqual([e.gest, e.alegere, e.pana], ['nu-acum', 'nu-acum', maine], 'implicit, mâine');
  assert.match(e.ce, /^A amânat propunerea „Plătește factura de făină” până pe \d+ [a-z.]+$/);
  assert.deepStrictEqual(propuse(l)[0].lasat && [propuse(l)[0].lasat.alegere, propuse(l)[0].lasat.pana], ['nu-acum', maine]);
  assert.strictEqual(pregatite.lucrul(l, p.creare).stare, 'amanat');
  // o zi din trecut nu se poate; „pana” doar la „Nu acum”
  assert.strictEqual(ex(l, 'propus.lasa', { cheie: p.creare, alegere: 'nu-acum', pana: ziDupa(-1) }).eroare.camp, 'pana');
  assert.strictEqual(ex(l, 'propus.lasa', { cheie: p.creare, alegere: 'facut', pana: maine }).eroare.camp, 'pana');

  // a doua zi: o rulare nouă, cu alte propuneri
  rulare(l, ['Lista de cumpărături']);
  const tomorrow = new Date(Date.now() + ZI);
  const azi = rezultatul(l);
  assert.deepStrictEqual(azi.propuse.map((x) => x.titlu), ['Lista de cumpărături'], 'azi, amânata nu e pe placă');
  const r = rezultatul(l, { acum: tomorrow });
  assert.deepStrictEqual(r.propuse.map((x) => [x.titlu, x.creare]), [['Lista de cumpărături', r.propuse[0].creare], ['Plătește factura de făină', p.creare]]);
  const revenita = r.propuse[1];
  assert.deepStrictEqual([revenita.lasat, revenita.amanat && revenita.amanat.pana], [null, maine], 'a revenit: de ales, cu „amânat”');
  assert.strictEqual(pregatite.lucrul(l, p.creare, { acum: tomorrow }).stare, 'propus');
  assert.deepStrictEqual(forma.verificaInstantaneu(C.instantaneu(l, { om: 'ilinca', acum: tomorrow })), []);
  // păstrată a doua zi, rămâne pe placă, păstrată
  const pastrat = bine(C.executa(l, 'propus.pastreaza', { cheie: p.creare }, ILINCA), 'păstrată după ce a revenit');
  const dupa = rezultatul(l, { acum: tomorrow }).propuse.find((x) => x.creare === p.creare);
  assert.strictEqual(dupa.pastrat, pastrat.creat.cheie);
  // textul rulării următoare: alegerile, date de program
  const text = pregatite.randuriAlegeri(l, { proces: 'seara', acum: tomorrow });
  assert.match(text, /^Alegerile omului la propunerile acestui proces, ultimele 14 zile/);
  assert.match(text, /„Plătește factura de făină” · nu acum: revine pe \d+ [a-z.]+, apoi păstrat/);
});

test('S126: „Nu e cazul”, apoi „de ce”: alegerea se scrie pe loc, motivul după; rularea următoare îl are în text', () => {
  const l = loc();
  const { task: run } = rulare(l, ['Sună-l pe Radu · grupul Echipa']);
  const [p] = propuse(l);
  bine(ex(l, 'propus.lasa', { cheie: p.creare, alegere: 'nu-e-cazul' }), 'nu e cazul');
  bine(ex(l, 'propus.lasa', { cheie: p.creare, alegere: 'nu-e-cazul', motiv: 'l-am sunat aseară' }), 'de ce');
  const v = taskuri.gaseste(l, run.id).versiune;
  bine(ex(l, 'propus.lasa', { cheie: p.creare, alegere: 'nu-e-cazul', motiv: ' l-am  sunat aseară ' }), 'același motiv');
  assert.strictEqual(taskuri.gaseste(l, run.id).versiune, v, 'același motiv nu scrie din nou');
  assert.deepStrictEqual(evenimente(l, run.id).map((e) => [e.gest, e.motiv || null]), [['nu-e-cazul', null], ['nu-e-cazul', 'l-am sunat aseară']]);
  assert.strictEqual(propuse(l)[0].lasat.motiv, 'l-am sunat aseară');
  assert.match(evenimente(l, run.id).at(-1).ce, /: nu e cazul \(„l-am sunat aseară”\)\.$/);
  // motivul doar la „Nu e cazul”, cel mult 300 de caractere
  assert.strictEqual(ex(l, 'propus.lasa', { cheie: p.creare, alegere: 'facut', motiv: 'așa' }).eroare.camp, 'motiv');
  assert.strictEqual(ex(l, 'propus.lasa', { cheie: p.creare, alegere: 'nu-e-cazul', motiv: 'x'.repeat(301) }).eroare.camp, 'motiv');
  const text = pregatite.randuriAlegeri(l, { proces: 'seara' });
  assert.match(text, /„Sună-l pe Radu” · nu e cazul, apoi nu e cazul: „l-am sunat aseară”/);
  assert.ok(text.length <= 1200);
});

test('S127: bagheta pe un task propus, partea scrisă: „Păstrează schimbarea” scrie cu „prin: bagheta” și rândul; lucrul rămâne propus', () => {
  const l = loc();
  const { task: run } = rulare(l, ['Lista de cumpărături']);
  const [p] = propuse(l);
  const L = pregatite.lucrul(l, p.creare);
  const vechi = pregatite.schemaRefacerii('task-propus', L);
  assert.deepStrictEqual(vechi, { cheie: 'propunere', titlu: 'Lista de cumpărături', ziLucru: null, durataMin: null });
  const nou = pregatite.valideazaRefacerea('task-propus', vechi, { cheie: 'propunere', titlu: 'Lista de cumpărături', ziLucru: null, durataMin: 10 });
  const dif = pregatite.diferente(vechi, nou);
  assert.deepStrictEqual(dif, [{ parte: 'propunere', camp: 'durataMin', vechi: null, nou: 10 }]);
  const schimbari = pregatite.schimbariDin(dif);
  assert.deepStrictEqual(schimbari, [{ parte: 'propunere', campuri: { durataMin: 10 } }]);
  bine(ex(l, 'propus.schimba', { cheie: p.creare, schimbari, prin: 'bagheta', rand: 'fă-l de 10 minute' }), 'păstrează schimbarea');
  const e = evenimente(l, run.id).at(-1);
  assert.deepStrictEqual([e.gest, e.prin, e.rand, e.schimbat], ['bagheta', 'bagheta', 'fă-l de 10 minute', { durataMin: [null, 10] }]);
  const acum = propuse(l)[0];
  assert.deepStrictEqual([acum.durataMin, acum.schimbatPrin, acum.pastrat, acum.lasat], [10, 'bagheta', null, null]);
  assert.strictEqual(pregatite.lucrul(l, p.creare).stare, 'propus');
  assert.strictEqual(rezultatul(l).alegeri[0].text, 'Cu bagheta („fă-l de 10 minute”): ? → 10 minute');
  // rândul baghetei: pe un rând, cel mult 300 de caractere, doar cu „prin: bagheta”
  for (const rand of ['a\nb', 'x'.repeat(301)]) assert.strictEqual(ex(l, 'propus.schimba', { cheie: p.creare, schimbari, prin: 'bagheta', rand }).eroare.camp, 'rand');
});

test('S129: „Mă răzgândesc”: o alegere lăsată revine; un task păstrat și neatins se șterge și propunerea revine; unul lucrat rămâne', () => {
  const l = loc();
  const { task: run } = rulare(l, ['Plătește interfonul', 'Confirmă ședința', 'Trimite extrasul Anei']);
  const [p1, p2, p3] = propuse(l);
  bine(ex(l, 'propus.lasa', { cheie: p1.creare, alegere: 'nu-e-cazul', motiv: 'am plătit-o ieri' }), 'nu e cazul');
  const r1 = bine(ex(l, 'propus.razgandeste', { cheie: p1.creare }), 'răzgândire');
  assert.deepStrictEqual(forma.verificaRaspuns('propus.razgandeste', r1), []);
  assert.strictEqual(propuse(l)[0].lasat, null);
  assert.deepStrictEqual([evenimente(l, run.id).at(-1).gest, evenimente(l, run.id).at(-1).alegere], ['razgandire', null]);
  // nimic de întors: nu scrie nimic
  const v = taskuri.gaseste(l, run.id).versiune;
  bine(ex(l, 'propus.razgandeste', { cheie: p1.creare }), 'iar');
  assert.strictEqual(taskuri.gaseste(l, run.id).versiune, v);

  // păstrat și neatins: taskul se șterge (în „sterse”), propunerea revine
  const t = bine(ex(l, 'propus.pastreaza', { cheie: p2.creare }), 'păstrează').creat;
  const r2 = bine(ex(l, 'propus.razgandeste', { cheie: p2.creare }), 'răzgândire după păstrare');
  assert.deepStrictEqual(r2.sterse, [t.cheie]);
  assert.ok(!fs.existsSync(path.join(l, t.cale)));
  assert.deepStrictEqual([propuse(l)[1].pastrat, propuse(l)[1].lasat], [null, null]);
  assert.strictEqual(evenimente(l, run.id).at(-1).sters, t.id);
  // păstrată din nou: alt task, nu cel șters
  const t2 = bine(ex(l, 'propus.pastreaza', { cheie: p2.creare }), 'păstrează din nou').creat;
  assert.notStrictEqual(t2.id, t.id);

  // păstrat și lucrat (o bifă, o schimbare): rămâne, cu mesajul spus
  const t3 = bine(ex(l, 'propus.pastreaza', { cheie: p3.creare }), 'păstrează').creat;
  bine(ex(l, 'task.modifica', { id: t3.id, versiune: 1, prioritate: 'ridicata' }), 'lucrat');
  const r3 = ex(l, 'propus.razgandeste', { cheie: p3.creare });
  assert.deepStrictEqual([r3.eroare.cod, r3.eroare.mesaj], ['validare', 'S-a lucrat deja la „Trimite extrasul Anei”; rămâne cum e.']);
  assert.ok(fs.existsSync(path.join(l, t3.cale)));
});

test('asistentul propune, omul hotărăște: un rol nu păstrează, nu lasă și nu se răzgândește; își poate reface propunerea', () => {
  const l = loc();
  rulare(l, ['Plătește interfonul']);
  const [p] = propuse(l);
  for (const [nume, intrare] of [['propus.pastreaza', { cheie: p.creare }], ['propus.lasa', { cheie: p.creare, alegere: 'facut' }], ['propus.razgandeste', { cheie: p.creare }]]) {
    const r = ex(l, nume, intrare, ADA);
    assert.deepStrictEqual([r.eroare.cod, r.eroare.camp], ['interzis', 'de'], nume);
  }
  bine(ex(l, 'propus.schimba', { cheie: p.creare, schimbari: [{ parte: 'propunere', campuri: { durataMin: 10 } }] }, ADA), 'asistentul își reface propunerea');
  // asistentul omului scrie la vorba lui
  bine(ex(l, 'propus.lasa', { cheie: p.creare, alegere: 'facut' }, { de: 'asistent:ilinca', client: 'test' }), 'asistentul omului');
  // un gest fără obiect la felul lucrului
  const scoate = ex(l, 'propus.schimba', { cheie: p.creare, schimbari: [{ scoate: 'propunere' }] });
  assert.deepStrictEqual([scoate.eroare.cod, scoate.eroare.mesaj], ['validare', '„scoate” nu are obiect la taskul propus de o rulare.']);
});

test('evenimentele din 1.14 se citesc la fel; un eveniment fără „alegere” (corectarea, bagheta, păstrarea) nu atinge alegerea', () => {
  const ist = [
    { la: '2026-11-25T08:00:00Z', de: 'om:ilinca', tip: 'propus', ce: 'A lăsat propunerea „A”: făcut deja.', client: 'interfata:baza', propus: 'propus:t-20261125-aaaaaaaa/1', alegere: 'facut' },
    { la: '2026-11-25T08:01:00Z', de: 'om:ilinca', tip: 'propus', ce: 'A lăsat propunerea „B”: nu e cazul.', client: 'interfata:baza', propus: 'propus:t-20261125-aaaaaaaa/2', alegere: 'nu-e-cazul' },
    { la: '2026-11-25T08:02:00Z', de: 'om:ilinca', tip: 'propus', ce: 'A anulat alegerea la propunerea „B”.', client: 'interfata:baza', propus: 'propus:t-20261125-aaaaaaaa/2', alegere: null },
    { la: '2026-12-01T08:00:00Z', de: 'om:ilinca', tip: 'propus', ce: 'A corectat propunerea „A”.', client: 'interfata:baza', propus: 'propus:t-20261125-aaaaaaaa/1', gest: 'corecteaza', prin: 'om', schimbat: { durataMin: [null, 10] } },
  ];
  const m = taskuri.propuseLasate(ist);
  assert.deepStrictEqual([...m.keys()], ['propus:t-20261125-aaaaaaaa/1']);
  assert.deepStrictEqual(m.get('propus:t-20261125-aaaaaaaa/1'), { alegere: 'facut', la: '2026-11-25T08:00:00Z', de: 'om:ilinca', motiv: null, pana: null });
  assert.deepStrictEqual(pregatite.alegeri('task-propus', { istoric: ist }).map((x) => [x.gest, x.titlu, x.text]), [
    ['corecteaza', 'A', 'Corectat: ? → 10 minute'], ['razgandire', 'B', 'Răzgândit: propunerea e iar de ales'], ['nu-e-cazul', 'B', 'Nu e cazul'], ['facut', 'A', 'Făcut deja']]);

  // pe disc: un task al rulării cu evenimentele scrise de un program 1.14 se citește, iar instantaneul e valid
  const l = loc();
  const { task: run } = rulare(l, ['A', 'B']);
  const S = taskuri.gaseste(l, run.id);
  const k1 = `propus:${run.id}/1`;
  const k2 = `propus:${run.id}/2`;
  S.istoric.push({ la: '2026-11-25T08:00:00Z', de: 'om:ilinca', tip: 'propus', ce: 'A lăsat propunerea „A”: făcut deja.', client: 'interfata:baza', propus: k1, alegere: 'facut' },
    { la: '2026-11-25T08:01:00Z', de: 'om:ilinca', tip: 'propus', ce: 'A lăsat propunerea „B”: nu e cazul.', client: 'interfata:baza', propus: k2, alegere: 'nu-e-cazul' });
  fs.writeFileSync(path.join(l, S.cale), taskuri.compune(S));
  assert.deepStrictEqual(propuse(l).map((x) => [x.lasat && x.lasat.alegere, x.lasat && x.lasat.motiv, x.propus0, x.amanat]), [['facut', null, null, null], ['nu-e-cazul', null, null, null]]);
  assert.deepStrictEqual(forma.verificaInstantaneu(C.instantaneu(l, { om: 'ilinca' })), []);
  // și se continuă din 1.16 pe ele
  bine(ex(l, 'propus.razgandeste', { cheie: k2 }), 'răzgândire');
  assert.strictEqual(propuse(l)[1].lasat, null);
});
