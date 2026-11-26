'use strict';
// Nivelul 1 (§13, §22; contractul 1.8): Pagina omului și pagina agentului, întâi pentru asistent. Funcțiile care
// transformă date (fereastra declanșatorului, caietul, onboardingul, costul, rezultatul unui proces automat, agenda,
// nivelul, adunarea „Activității mele”) și scenariile S52, S54, S57 și S67 (partea de asistent). Oamenii sunt
// inventați: Ilinca Marin, cu asistenta Ada, membră în Atelier Nord.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
Object.assign(process.env, { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com', FOUNDEROS_OM: 'ilinca' });
process.env.FOUNDEROS_CLAUDE_HOME = temp('fos-n1-claude-');
process.env.FOUNDEROS_STARE = temp('fos-n1-stare-');
const C = require('../nucleu/contract');
const A = require('../nucleu/agentul');
const { nivelul } = require('../nucleu/nivel');
const act = require('../nucleu/activitate');
const forma = require('../contract/verifica');
const taskuri = require('../nucleu/taskuri');

const ILINCA = { de: 'om:ilinca', client: 'test' };
const ADA = { de: 'rol:personal-asistent', client: 'test' };
const scrie = (loc, fisiere) => { for (const [rel, text] of Object.entries(fisiere)) { fs.mkdirSync(path.dirname(path.join(loc, rel)), { recursive: true }); fs.writeFileSync(path.join(loc, rel), text); } };
const bine = (r, ce) => { assert.ok(r && !r.eroare, `${ce}: ${JSON.stringify(r && r.eroare)}`); return r; };
const locNou = (cale, nume, fel, rest = []) => execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), cale, '--nume', nume, '--fel', fel, '--om', 'ilinca', '--nume-om', 'Ilinca Marin', ...rest], { stdio: 'pipe' });
const zi = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Procesul de dimineață al asistentei, cu declanșator pe timp și o activitate autonomă care doar citește.
const DIMINEATA = {
  'operational/procese/dimineata/proces.md': '---\nid: dimineata\ntitlu: "Dimineața"\nstare: activ\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  ore: 7-9\ngazda: ilinca\nactivitati: [pregateste]\n---\n',
  'operational/procese/dimineata/activitati/pregateste.md': '---\nid: pregateste\ntitlu: "Pagina dimineții"\nrol: personal-asistent\nfel_de_lucru: autonom\nunelte_permise: [citeste-email, citeste-calendar]\nciteste_din_afara: true\n---\n',
};
function personal(radacina = temp('fos-n1-')) {
  const loc = path.join(radacina, 'personal');
  locNou(loc, 'Ilinca Marin', 'personal', ['--asistent', 'Ada']);
  return { radacina, loc };
}
// O rulare a procesului de dimineață, cu pagina ei în folderul cazului și rândul în `memorie/rulari/`.
function rulareDimineata(loc, { pagina, rezumat, la = new Date() }) {
  const caz = bine(C.executa(loc, 'caz.deschide', { proces: 'dimineata', titlu: `Dimineața, ${zi(la)}` }, ILINCA), 'caz');
  scrie(loc, { [`${caz.element.cale.replace(/\.md$/, '')}/dimineata.md`]: pagina });
  bine(C.executa(loc, 'task.incheie', { id: caz.task.id, versiune: caz.task.versiune, rezultat: 'reusita', explicatie: rezumat }, ADA), 'încheiere');
  require('../nucleu/ceas').scrieRand(loc, { inceput: la.toISOString(), id: 'dimineata', rezultat: 'reusita', task: caz.task.cale, cost: 0.04, rezumat });
  return caz;
}

// ---------- funcțiile care transformă date ----------

test('fereastra declanșatorului, pe limba omului; ora exactă nu se spune (§19, 66, punctul 6)', () => {
  assert.strictEqual(A.cand({ fel: 'timp', cadenta: 'zilnic', ore: '7-9' }), 'în fiecare dimineață, între 7 și 9');
  assert.strictEqual(A.cand({ fel: 'timp', cadenta: 'zilnic', ore: '19-21' }), 'în fiecare seară, între 19 și 21');
  assert.strictEqual(A.cand({ fel: 'timp', cadenta: 'zilnic', fereastra: 'zi-lucratoare' }), 'în fiecare zi lucrătoare');
  assert.strictEqual(A.cand({ fel: 'timp', cadenta: 'saptamanal', ore: '7-9' }), 'o dată pe săptămână, dimineața, între 7 și 9');
  assert.strictEqual(A.cand({ fel: 'timp', cadenta: 'lunar', ziua: '1', fereastra: 'zi-lucratoare' }), 'o dată pe lună, pe 1, în zi lucrătoare');
  assert.strictEqual(A.cand({ fel: 'timp', cadenta: 'la-3-zile' }), 'la 3 zile');
  assert.strictEqual(A.cand({ fel: 'email', de_la: 'banca@exemplu.ro' }), 'la emailurile de la banca@exemplu.ro');
  assert.strictEqual(A.cand({ fel: 'om' }), null);
  assert.strictEqual(A.cadentaScurt({ fel: 'timp', cadenta: 'zilnic' }), 'în fiecare zi');
});

test('caietul: notele se numără și se datează doar unde au titluri cu dată; altfel, doar titlurile (§19, 66, punctul 3)', () => {
  const loc = temp('fos-n1-caiet-');
  scrie(loc, { 'roluri/a/caiet.md': '# Caietul\n\n## 2026-11-17 · Dimineața vrei întâi ce cere răspuns\n\nText.\n\n## 19 nov. · Lemnul de nuc, de la Vlad\n\n## Fără dată\n' });
  assert.deepStrictEqual(A.caietul(loc, 'a', { an: 2026 }), { numar: 2, note: [{ titlu: 'Lemnul de nuc, de la Vlad', data: '2026-11-19' }, { titlu: 'Dimineața vrei întâi ce cere răspuns', data: '2026-11-17' }] });
  scrie(loc, { 'roluri/b/caiet.md': '# Caietul\n\n- Grupurile citite: blocul, clasa, familia\n- Vlad vinde nucul\n' });
  assert.deepStrictEqual(A.caietul(loc, 'b'), { numar: null, note: [{ titlu: 'Grupurile citite: blocul, clasa, familia', data: null }, { titlu: 'Vlad vinde nucul', data: null }] });
  scrie(loc, { 'roluri/c/caiet/2026-11-12-furnizori.md': '---\ntitlu: "Furnizorii, pe scurt"\ndata: 2026-11-12\n---\n' });
  assert.deepStrictEqual(A.caietul(loc, 'c'), { numar: 1, note: [{ titlu: 'Furnizorii, pe scurt (2026-11-12)', data: '2026-11-12' }] });
  assert.deepStrictEqual(A.caietul(loc, 'nu-exista'), { numar: null, note: [] });
});

test('onboardingul asistentului: pașii minimului, din lista lui de confirmări; fără codul reprizei (§19, 66, punctul 2)', () => {
  const loc = temp('fos-n1-onb-');
  assert.strictEqual(A.mersulOnboardingului(loc), null);
  scrie(loc, { 'cunoastere/profil/de-confirmat.md': '# De confirmat\n\n## Minimul onboardingului\n\n- [x] Sursele: emailul măcar (R0)\n- [ ] Cine ești (R1)\n- [X] Primul câștig\n\nMai târziu: valorile.\n\n## Repriza 0\n\n- [ ] altceva\n' });
  assert.deepStrictEqual(A.mersulOnboardingului(loc), [{ titlu: 'Sursele: emailul măcar', facut: true }, { titlu: 'Cine ești', facut: false }, { titlu: 'Primul câștig', facut: true }]);
});

test('costul agentului: luna în curs, rulările lui și sesiunile din pagină cu el; nimic din chat (§19, 66, punctul 4)', () => {
  const acum = new Date('2026-11-19T12:00:00Z');
  const rulari = [{ la: '2026-11-18T06:00:00Z', rol: 'personal-asistent', cost: 0.04 }, { la: '2026-11-19T06:00:00Z', rol: 'personal-asistent', cost: null }, { la: '2026-10-30T06:00:00Z', rol: 'personal-asistent', cost: 1 }, { la: '2026-11-19T06:00:00Z', rol: 'altul', cost: 2 }];
  const apasari = [{ la: '2026-11-19T09:00:00Z', fel: 'sesiune', rezumat: 'rolul personal-asistent; răspunsul', cost: 0.1 }, { la: '2026-11-19T09:00:00Z', fel: 'sesiune', rezumat: 'fără rol; x', cost: 3 }, { la: '2026-11-19T09:00:00Z', fel: 'bagheta', rezumat: null, cost: 0.01 }];
  assert.deepStrictEqual(A.costul('personal-asistent', { rulari, apasari, acum }), { luna: '2026-11', total: 0.14, faraCost: 1, rulari: { numar: 2, cost: 0.04 }, sesiuni: { numar: 1, cost: 0.1 } });
  assert.deepStrictEqual(A.costul('nimeni', { rulari, apasari, acum }), { luna: '2026-11', total: null, faraCost: 0, rulari: { numar: 0, cost: null }, sesiuni: { numar: 0, cost: null } });
});

test('agenda zilei și taskurile propuse, din pagina de rezultat a șabloanelor „dimineața” și „seara”', () => {
  const dim = '3 emailuri cer răspuns.\n\n## Te așteaptă\n\n- 09:30 un email de la bancă\n\n## Agenda zilei\n\n- 10:00–10:30 · Apel cu contabila · cu Ana\n- 13:00 · Prânz cu Sorin\n\n## Restul\n';
  assert.deepStrictEqual(A.agenda(dim), [{ ora: '10:00–10:30', titlu: 'Apel cu contabila · cu Ana' }, { ora: '13:00', titlu: 'Prânz cu Sorin' }]);
  assert.deepStrictEqual(A.agenda('fără ore aici'), []);
  const sea = '## Grupurile\n\n- Blocul: interfonul\n\n## Taskuri propuse\n\n- Plătește interfonul · Bloc Teilor 12 · 150 de lei până duminică\n- Confirmă ședința de la școală\n';
  assert.deepStrictEqual(A.propuse(null, sea), [{ titlu: 'Plătește interfonul', nota: 'Bloc Teilor 12 · 150 de lei până duminică', ziLucru: null, durataMin: null }, { titlu: 'Confirmă ședința de la școală', nota: null, ziLucru: null, durataMin: null }]);
  const t = { campuri: { contributii: [{ rezumat: 'x', materiale: [{ fel: 'task-propus', titlu: 'Sună la școală', ziLucru: '2026-11-20', durataMin: 15 }] }] } };
  assert.deepStrictEqual(A.propuse(t, null), [{ titlu: 'Sună la școală', nota: null, ziLucru: '2026-11-20', durataMin: 15 }]);
});

test('nivelul se socotește din ce există: 1 personal, 2 organizația, 3 un specialist pornit (nu agentul Yobi), 4 un caz lucrat asistat, 5 o activitate autonomă activă', () => {
  const org = { tip: 'organizatie', cheie: 'organizatie:o', id: 'o', campuri: {} };
  const rol = (id, x = {}) => ({ tip: 'rol', cheie: `rol:${id}`, id, stare: x.stare || 'pornit', campuri: { areAgent: x.areAgent !== false, pachet: x.pachet || null } });
  const proces = (id, stare = 'activ', grup = null) => ({ tip: 'proces', cheie: `proces:${id}`, id, stare, campuri: { grup, sistemDeLucru: { id: 'baza' } } });
  const act = (id, fel) => ({ tip: 'activitate', cheie: `activitate:${id}`, id, campuri: { felDeLucru: fel } });
  assert.deepStrictEqual(nivelul([org], 'personal'), { numar: 1, nume: 'Asistentul' });
  assert.deepStrictEqual(nivelul([org], 'organizatie'), { numar: 2, nume: 'Organizația' });
  assert.strictEqual(nivelul([org, rol('metoda'), rol('x', { pachet: 'metoda@1.0.0' }), rol('y', { stare: 'pregatit' }), rol('z', { areAgent: false }), rol('personal-asistent')], 'organizatie').numar, 2, 'agentul Yobi, un rol pregătit sau fără agent nu duc la 3');
  assert.strictEqual(nivelul([org, rol('calitate')], 'organizatie').numar, 3);
  const caz = { tip: 'caz', cheie: 'caz:c1', id: 'c1', campuri: { proces: 'control' } };
  const task = (stare) => ({ tip: 'task', cheie: 'task:t1', id: 't1', stare, campuri: { caz: 'c1', activitate: 'dim' } });
  assert.strictEqual(nivelul([org, proces('control'), act('control/dim', 'asistat'), caz, task('in_lucru')], 'organizatie').numar, 2, 'un task deschis nu e un caz lucrat');
  assert.strictEqual(nivelul([org, proces('control'), act('control/dim', 'asistat'), caz, task('incheiata')], 'organizatie').numar, 4);
  assert.strictEqual(nivelul([org, proces('control', 'proba'), act('control/fisa', 'autonom')], 'organizatie').numar, 2, 'un proces în probă nu duce la 5');
  assert.strictEqual(nivelul([org, proces('raport', 'activ', 'founderos'), act('raport/scrie', 'autonom')], 'organizatie').numar, 2, 'nici un proces despre founderOS');
  assert.strictEqual(nivelul([org, proces('control'), act('control/fisa', 'autonom')], 'organizatie').numar, 5);
});

// ---------- instantaneul locului personal (contractul 1.8) ----------

test('S67 (asistentul): pagina asistentei are din contract ce face singură, ce știe, ce are voie și cât costă; fără bibliotecă', () => {
  const { loc } = personal();
  scrie(loc, { ...DIMINEATA, 'roluri/personal-asistent/caiet.md': '# Caietul\n\n## 2026-11-17 · Dimineața vrei întâi emailurile care cer răspuns\n' });
  rulareDimineata(loc, { pagina: 'Pagina dimineții.\n\n## Agenda zilei\n\n- 10:00–10:30 · Apel cu contabila\n', rezumat: '6 emailuri, 2 așteaptă răspuns; o întâlnire azi, prima la 10:00.' });
  const s = C.instantaneu(loc, { om: 'ilinca' });
  assert.deepStrictEqual(forma.verificaInstantaneu(s), []);
  assert.deepStrictEqual(s.loc.nivel, { numar: 1, nume: 'Asistentul' });
  const r = s.elemente.find((e) => e.cheie === 'rol:personal-asistent');
  assert.deepStrictEqual([r.campuri.personaj, r.campuri.unelte, r.campuri.onboarding], ['Ada', ['email', 'calendar', 'fisiere'], 'de-facut']);
  assert.ok(Array.isArray(r.campuri.onboardingPasi) && r.campuri.onboardingPasi.length > 3 && r.campuri.onboardingPasi.every((x) => !x.facut), 'pașii minimului, niciunul făcut');
  assert.deepStrictEqual(r.campuri.caiet, { numar: 1, note: [{ titlu: 'Dimineața vrei întâi emailurile care cer răspuns', data: '2026-11-17' }] });
  assert.deepStrictEqual([r.campuri.cost.rulari, r.campuri.cost.sesiuni.numar], [{ numar: 1, cost: 0.04 }, 0]);
  assert.ok(!('biblioteca' in r.campuri), 'asistentul n-are bibliotecă (§7)');
  // ce face singură: procesul de dimineață, cu fereastra, rezultatul (pe un rând și întreg) și agenda
  const p = s.elemente.find((e) => e.cheie === 'proces:dimineata');
  assert.strictEqual(p.campuri.declansator.cand, 'în fiecare dimineață, între 7 și 9');
  const u = p.campuri.ultimulRezultat;
  assert.deepStrictEqual([u.rezultat, u.rezumat, u.agenda], ['reusita', '6 emailuri, 2 așteaptă răspuns; o întâlnire azi, prima la 10:00.', [{ ora: '10:00–10:30', titlu: 'Apel cu contabila' }]]);
  assert.match(u.text, /^Pagina dimineții\./);
  assert.ok(p.campuri.urmatoareaRulare === null || /^\d{4}-\d{2}-\d{2}$/.test(p.campuri.urmatoareaRulare));
  assert.strictEqual(s.rulari[0].rol, 'personal-asistent', 'rularea e a asistentei');
  // verificarea instalării, din `nucleu/instalare.js`, când e în program
  if (s.instalare) assert.ok(s.instalare.pasi.length && s.instalare.pasi.every((x) => ['facut', 'de_facut'].includes(x.stare)));
});

// ---------- genul personajului (22 nov., §13) ----------

// Pagina omului, încărcată ca în browser (fără DOM): doar vorbele și rândurile care nu desenează nimic.
function paginaOmului(roluri) {
  const vm = require('vm');
  const ctx = vm.createContext({ setInterval: () => 0, LaCerere: () => ({}) });
  vm.runInContext(fs.readFileSync(path.join(PROGRAM, 'interfete', 'baza', 'pagina', 'omul.js'), 'utf8'), ctx);
  return ctx.PaginaOmului({ L: {}, stare: { idx: { toate: (tip) => (tip === 'rol' ? roluri : []) } }, h: () => null, ic: () => null }, {});
}
const rolCu = (personaj, gen) => ({ tip: 'rol', cheie: 'rol:personal-asistent', id: 'personal-asistent', campuri: { personaj, gen } });

test('genul asistentului: `gen:` din fișă ajunge în contract; feminin sau masculin, altfel null', () => {
  const { loc } = personal();
  const fisa = path.join(loc, 'roluri', 'personal-asistent', 'fisa.md');
  const text = fs.readFileSync(fisa, 'utf8');
  const genul = () => C.instantaneu(loc, { om: 'ilinca' }).elemente.find((e) => e.cheie === 'rol:personal-asistent').campuri.gen;
  assert.strictEqual(genul(), null, 'fără rând: null');
  fs.writeFileSync(fisa, text.replace(/^personaj: .*$/m, 'personaj: "Janice"\ngen: feminin'));
  const s = C.instantaneu(loc, { om: 'ilinca' });
  assert.deepStrictEqual(forma.verificaInstantaneu(s), []);
  assert.strictEqual(genul(), 'feminin');
  fs.writeFileSync(fisa, text.replace(/^personaj: .*$/m, 'personaj: "Luca"\ngen: Masculin'));
  assert.strictEqual(genul(), 'masculin');
  fs.writeFileSync(fisa, text.replace(/^personaj: .*$/m, 'personaj: "Luca"\ngen: neutru'));
  assert.strictEqual(genul(), null, 'altă valoare: null');
});

test('genul asistentului pe pagină: întâi fișa, apoi prenumele; genitivul numelui rămâne „lui Janice”', () => {
  const fem = paginaOmului([rolCu('Janice', 'feminin')]);
  assert.deepStrictEqual({ ...fem.vorbe('Janice') }, { asistent: 'asistenta ta', singur: 'singură', ea: 'ea', ei: 'ei', pagina: 'Pagina ei' });
  assert.strictEqual(fem.alCui('Janice'), 'lui Janice');
  const masc = paginaOmului([rolCu('Luca', 'masculin')]);
  assert.deepStrictEqual({ ...masc.vorbe('Luca') }, { asistent: 'asistentul tău', singur: 'singur', ea: 'el', ei: 'lui', pagina: 'Pagina lui' });
  assert.strictEqual(masc.alCui('Luca'), 'lui Luca');
  // fără `gen`, ghicitul de până acum: „Ada” feminin („Adei”), „Janice” masculin
  const fara = paginaOmului([rolCu('Ada', null), rolCu('Janice', null)]);
  assert.strictEqual(fara.vorbe('Ada').asistent, 'asistenta ta');
  assert.strictEqual(fara.alCui('Ada'), 'Adei');
  assert.strictEqual(fara.vorbe('Janice').asistent, 'asistentul tău');
  // fără instantaneu (pagina înainte de prima citire): tot ghicitul
  const ctx = require('vm').createContext({ setInterval: () => 0, LaCerere: () => ({}) });
  require('vm').runInContext(fs.readFileSync(path.join(PROGRAM, 'interfete', 'baza', 'pagina', 'omul.js'), 'utf8'), ctx);
  assert.strictEqual(ctx.PaginaOmului({ L: {}, stare: {}, h: () => null, ic: () => null }, {}).vorbe('Ada').singur, 'singură');
});

// ---------- poza agentului (22 nov., §7, §13) ----------

// Un PNG de 1×1, valid.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

test('poza agentului în contract: `imagine` cu ștampila fișierului când e poză lângă fișă; null fără ea sau peste 2 MB', () => {
  const { loc } = personal();
  const dir = path.join(loc, 'roluri', 'personal-asistent');
  const imaginea = () => C.instantaneu(loc, { om: 'ilinca' }).elemente.find((e) => e.cheie === 'rol:personal-asistent').campuri.imagine;
  assert.strictEqual(imaginea(), null, 'fără poză: null');
  fs.writeFileSync(path.join(dir, 'poza.jpg'), PNG);
  const cuJpg = imaginea();
  assert.match(cuJpg, /^\/server\/poza\/personal-asistent\?v=\d+$/);
  assert.strictEqual(A.pozaRolului(loc, 'personal-asistent').tip, 'image/jpeg');
  // la mai multe, prima în ordinea png, jpg, jpeg, webp; ștampila e a fișierului ales
  fs.writeFileSync(path.join(dir, 'poza.png'), PNG);
  const t = new Date('2026-11-22T10:00:00Z');
  fs.utimesSync(path.join(dir, 'poza.png'), t, t);
  assert.strictEqual(imaginea(), `/server/poza/personal-asistent?v=${t.getTime()}`);
  assert.strictEqual(A.pozaRolului(loc, 'personal-asistent').tip, 'image/png');
  assert.deepStrictEqual(forma.verificaInstantaneu(C.instantaneu(loc, { om: 'ilinca' })), []);
  // prea mare: litera rămâne (null), chiar dacă mai e o poză după ea în ordine
  fs.writeFileSync(path.join(dir, 'poza.png'), Buffer.alloc(A.POZA_MAX + 1));
  assert.strictEqual(imaginea(), null, 'peste 2 MB: null');
  // un folder cu numele pozei nu e fișier
  fs.rmSync(path.join(dir, 'poza.png'));
  fs.rmSync(path.join(dir, 'poza.jpg'));
  fs.mkdirSync(path.join(dir, 'poza.png'));
  assert.strictEqual(imaginea(), null, 'nu e fișier: null');
  assert.strictEqual(A.pozaRolului(loc, '../personal-asistent'), null, 'id fără separatoare');
});

// Un DOM de jucărie, cât îi trebuie lui `comun.js` și `omul.js` ca să deseneze un avatar.
class ElementFals {
  constructor(tag) { Object.assign(this, { tag, atribute: {}, copii: [], ascultatori: {}, className: '' }); }
  setAttribute(k, v) { this.atribute[k] = String(v); }
  getAttribute(k) { return k in this.atribute ? this.atribute[k] : null; }
  appendChild(c) { this.copii.push(c); return c; }
  removeChild(c) { this.copii = this.copii.filter((x) => x !== c); return c; }
  get firstChild() { return this.copii[0] || null; }
  addEventListener(tip, f) { this.ascultatori[tip] = f; }
  get textContent() { return this.copii.map((c) => c.textContent).join(''); }
  set textContent(t) { this.copii = [{ nodeType: 3, textContent: String(t) }]; }
  get classList() {
    const lista = () => this.className.split(/\s+/).filter(Boolean);
    return { add: (c) => { this.className = [...new Set([...lista(), c])].join(' '); }, remove: (c) => { this.className = lista().filter((x) => x !== c).join(' '); }, contains: (c) => lista().includes(c) };
  }
}
function paginaCuDom(roluri) {
  const vm = require('vm');
  const nimic = () => {};
  const ctx = vm.createContext({ setInterval: () => 0, addEventListener: nimic, location: { hash: '' }, LaCerere: () => ({}), window: { addEventListener: nimic },
    document: { body: new ElementFals('body'), querySelector: () => null, getElementById: () => null, addEventListener: nimic, createElement: (t) => new ElementFals(t), createTextNode: (s) => ({ nodeType: 3, textContent: String(s) }) } });
  for (const f of ['logica.js', 'comun.js', 'omul.js']) vm.runInContext(fs.readFileSync(path.join(PROGRAM, 'interfete', 'baza', 'pagina', f), 'utf8'), ctx);
  const P = ctx.Pagina({ deseneaza: nimic });
  const dupaCheie = Object.fromEntries(roluri.map((r) => [r.cheie, r]));
  P.stare.idx = { element: (c) => dupaCheie[c] || null, actor: (c) => (dupaCheie[c] ? { nume: dupaCheie[c].campuri.personaj, titlu: 'Asistent personal' } : null), toate: (tip) => (tip === 'rol' ? roluri : []) };
  return { P, O: ctx.PaginaOmului(P, {}) };
}
test('butonul „Reîmprospătează” (Liviu, 24 nov.): lângă căutare; un clic recitește locul și desenează pagina, fără reîncărcare', async () => {
  const vm = require('vm');
  const nimic = () => {};
  const lateral = new ElementFals('aside');
  const cauta = new ElementFals('label');
  cauta.className = 'cauta';
  cauta.parentNode = lateral;
  lateral.copii.push(cauta);
  lateral.insertBefore = (nou, inainte) => { lateral.copii.splice(lateral.copii.indexOf(inainte), 0, nou); return nou; };
  const inst = JSON.parse(fs.readFileSync(path.join(PROGRAM, 'contract', 'exemple.json'), 'utf8')).instantaneu;
  const cereri = [];
  const fetch = (cale, o) => { cereri.push(`${o.method} ${cale}`); return Promise.resolve({ status: 200, json: () => Promise.resolve(cale === '/contract/instantaneu' ? { ...inst, la: 'acum' } : {}) }); };
  const ctx = vm.createContext({ setInterval: () => 0, setTimeout: () => 0, clearTimeout: nimic, addEventListener: nimic, fetch, location: { hash: '' }, window: { addEventListener: nimic, scrollY: 0, scrollTo: nimic },
    document: { body: new ElementFals('body'), querySelector: (s) => (s === '.lateral .cauta' ? cauta : null), getElementById: () => null, addEventListener: nimic, createElement: (t) => new ElementFals(t), createTextNode: (s) => ({ nodeType: 3, textContent: String(s) }) } });
  for (const f of ['logica.js', 'comun.js']) vm.runInContext(fs.readFileSync(path.join(PROGRAM, 'interfete', 'baza', 'pagina', f), 'utf8'), ctx);
  let desenari = 0;
  let extra = 0;
  const P = ctx.Pagina({ deseneaza: () => { desenari += 1; }, reciteste: () => { extra += 1; return Promise.resolve(false); } });
  // căutarea și butonul stau pe un rând, în locul căutării
  const rand = lateral.copii[0];
  assert.strictEqual(rand.className, 'cauta-rand');
  assert.strictEqual(rand.copii[0], cauta);
  const buton = rand.copii[1];
  assert.deepStrictEqual([buton.tag, buton.getAttribute('aria-label'), buton.getAttribute('title'), buton.getAttribute('type')], ['button', 'Reîmprospătează', 'Reîmprospătează', 'button']);
  P.stare.inst = inst;
  P.stare.ciorna = true;
  assert.strictEqual(await buton.ascultatori.click(), true);
  assert.deepStrictEqual(cereri, ['POST /server/sincronizare', 'GET /contract/instantaneu']);
  assert.deepStrictEqual([desenari, extra, P.stare.inst.la, P.stare.ciorna, buton.disabled], [1, 1, 'acum', false, false]);
  assert.strictEqual(ctx.document.body.copii.find((c) => c.getAttribute('id') === 'spune').textContent, 'La zi.');
  // serverul oprit: pagina rămâne cum e, iar butonul arată discret că n-a mers
  ctx.fetch = () => Promise.reject(new Error('oprit'));
  assert.strictEqual(await buton.ascultatori.click(), false);
  assert.strictEqual(desenari, 1);
  assert.ok(buton.classList.contains('n-a-mers'));
  assert.match(buton.getAttribute('title'), /nu răspunde/);
});

const rolCuPoza = (personaj, imagine) => ({ tip: 'rol', cheie: 'rol:personal-asistent', id: 'personal-asistent', campuri: { personaj, gen: null, imagine } });

test('poza agentului pe pagină: `<img>` în chenarul literei când rolul are `imagine`; litera fără ea sau când poza nu se încarcă', () => {
  const ADRESA = '/server/poza/personal-asistent?v=1';
  const { P, O } = paginaCuDom([rolCuPoza('Ada', ADRESA)]);
  for (const a of [P.avatar('rol:personal-asistent'), P.avatar('rol:personal-asistent', true), O.avatarAgent('Ada'), O.avatarAgent('Ada', true)]) {
    assert.ok(a.classList.contains('avatar') && a.classList.contains('agent') && a.classList.contains('cu-poza'), a.className);
    assert.strictEqual(a.copii.length, 1);
    const img = a.copii[0];
    assert.strictEqual(img.tag, 'img');
    assert.deepStrictEqual([img.getAttribute('src'), img.getAttribute('alt'), img.getAttribute('loading')], [ADRESA, '', 'lazy']);
    // poza care nu se încarcă: revine litera
    img.ascultatori.error();
    assert.strictEqual(a.textContent, 'A');
    assert.ok(!a.classList.contains('cu-poza'));
  }
  // explicația de la hover rămâne
  assert.match(P.avatar('rol:personal-asistent').getAttribute('data-tip'), /^agentul Ada/);
  const fara = paginaCuDom([rolCuPoza('Ada', null)]);
  for (const a of [fara.P.avatar('rol:personal-asistent'), fara.O.avatarAgent('Ada', true)]) {
    assert.strictEqual(a.textContent, 'A');
    assert.ok(!a.copii.some((c) => c.tag === 'img'));
  }
  // un om nu are poză de agent
  assert.ok(!P.avatar('om:ilinca').copii.some((c) => c.tag === 'img'));
});

test('„Păstrează”: o propunere a procesului de seară devine task personal o singură dată (cheia de creare)', () => {
  const { loc } = personal();
  scrie(loc, {
    'operational/procese/seara/proces.md': '---\nid: seara\ntitlu: "Seara"\nstare: activ\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  ore: 19-21\ngazda: ilinca\nactivitati: [rezuma]\n---\n',
    'operational/procese/seara/activitati/rezuma.md': '---\nid: rezuma\ntitlu: "Rezumatul serii"\nrol: personal-asistent\nfel_de_lucru: autonom\nunelte_permise: [citeste-whatsapp]\nciteste_din_afara: true\n---\n',
  });
  const caz = bine(C.executa(loc, 'caz.deschide', { proces: 'seara', titlu: 'Seara' }, ILINCA), 'caz');
  scrie(loc, { [`${caz.element.cale.replace(/\.md$/, '')}/seara.md`]: '## Grupurile\n\n- Blocul\n\n## Taskuri propuse\n\n- Plătește interfonul · Bloc · până duminică\n- Confirmă ședința\n' });
  bine(C.executa(loc, 'task.incheie', { id: caz.task.id, versiune: caz.task.versiune, rezultat: 'reusita', explicatie: '3 grupuri, 2 taskuri propuse' }, ADA), 'încheiere');
  const propuse = () => C.instantaneu(loc, { om: 'ilinca' }).elemente.find((e) => e.cheie === 'proces:seara').campuri.ultimulRezultat.propuse;
  const [p1] = propuse();
  assert.deepStrictEqual([p1.titlu, p1.pastrat], ['Plătește interfonul', null]);
  const t = bine(C.executa(loc, 'task.creeaza', { titlu: p1.titlu, responsabil: 'om:ilinca', creare: p1.creare, ziLucru: zi(new Date()) }, ILINCA), 'păstrează').element;
  const din2 = bine(C.executa(loc, 'task.creeaza', { titlu: p1.titlu, responsabil: 'om:ilinca', creare: p1.creare, ziLucru: zi(new Date()) }, ILINCA), 'a doua oară').element;
  assert.strictEqual(din2.id, t.id, 'aceeași păstrare nu face al doilea task');
  assert.deepStrictEqual(propuse().map((x) => x.pastrat), [t.cheie, null]);
});

test('„Am făcut deja” și „Nu e cazul” (Liviu, 24 nov.): propunerea se lasă fără task, pe taskul rulării; „Anulează” o readuce', () => {
  const { loc } = personal();
  scrie(loc, {
    'operational/procese/seara/proces.md': '---\nid: seara\ntitlu: "Seara"\nstare: activ\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  ore: 19-21\ngazda: ilinca\nactivitati: [rezuma]\n---\n',
    'operational/procese/seara/activitati/rezuma.md': '---\nid: rezuma\ntitlu: "Rezumatul serii"\nrol: personal-asistent\nfel_de_lucru: autonom\nunelte_permise: [citeste-whatsapp]\nciteste_din_afara: true\n---\n',
  });
  const caz = bine(C.executa(loc, 'caz.deschide', { proces: 'seara', titlu: 'Seara' }, ILINCA), 'caz');
  scrie(loc, { [`${caz.element.cale.replace(/\.md$/, '')}/seara.md`]: '## Taskuri propuse\n\n- Introdu-o pe Mihaela Gheorghe în sistem · Echipa · a cerut-o Dan\n- Răspunde la sondajul blocului · Blocul\n- Plătește interfonul · Bloc · până duminică\n' });
  bine(C.executa(loc, 'task.incheie', { id: caz.task.id, versiune: caz.task.versiune, rezultat: 'reusita', explicatie: '2 grupuri, 3 taskuri propuse' }, ADA), 'încheiere');
  const propuse = () => C.instantaneu(loc, { om: 'ilinca' }).elemente.find((e) => e.cheie === 'proces:seara').campuri.ultimulRezultat.propuse;
  const taskuriCate = () => C.instantaneu(loc, { om: 'ilinca', tot: true }).elemente.filter((e) => e.tip === 'task').length;
  const [p1, p2, p3] = propuse();
  assert.deepStrictEqual(propuse().map((x) => x.lasat), [null, null, null]);
  const n = taskuriCate();

  const facut = bine(C.executa(loc, 'propus.lasa', { cheie: p1.creare, alegere: 'facut' }, ILINCA), 'făcut deja');
  assert.strictEqual(facut.element.cheie, `task:${caz.task.id}`, 'se scrie pe taskul rulării');
  assert.ok(facut.atinse.some((e) => e.cheie === 'proces:seara'), 'procesul, cu rezultatul la zi, vine în „atinse”');
  bine(C.executa(loc, 'propus.lasa', { cheie: p2.creare, alegere: 'nu-e-cazul' }, ILINCA), 'nu e cazul');
  const l = propuse();
  assert.deepStrictEqual(l.map((x) => x.lasat && x.lasat.alegere), ['facut', 'nu-e-cazul', null]);
  assert.match(l[0].lasat.la, /^\d{4}-\d{2}-\d{2}T/);
  assert.deepStrictEqual(l.map((x) => x.pastrat), [null, null, null]);
  assert.strictEqual(taskuriCate(), n, 'niciun task creat');
  assert.deepStrictEqual(forma.verificaInstantaneu(C.instantaneu(loc, { om: 'ilinca' })), []);
  // în istoricul taskului rulării, un rând pe care îl citește rularea următoare
  const ist = taskuri.gaseste(loc, caz.task.id).istoric.filter((e) => e.tip === 'propus');
  assert.deepStrictEqual(ist.map((e) => [e.ce, e.de, e.alegere]), [
    ['A lăsat propunerea „Introdu-o pe Mihaela Gheorghe în sistem”: făcut deja.', 'om:ilinca', 'facut'],
    ['A lăsat propunerea „Răspunde la sondajul blocului”: nu e cazul.', 'om:ilinca', 'nu-e-cazul']]);
  // aceeași alegere, reluată, nu scrie nimic
  const v = taskuri.gaseste(loc, caz.task.id).versiune;
  bine(C.executa(loc, 'propus.lasa', { cheie: p2.creare, alegere: 'nu-e-cazul' }, ILINCA), 'reluată');
  assert.strictEqual(taskuri.gaseste(loc, caz.task.id).versiune, v);

  // „Anulează”: fără alegere, propunerea revine
  bine(C.executa(loc, 'propus.lasa', { cheie: p1.creare }, ILINCA), 'anulare');
  assert.deepStrictEqual(propuse().map((x) => x.lasat && x.lasat.alegere), [null, 'nu-e-cazul', null]);
  assert.match(taskuri.gaseste(loc, caz.task.id).istoric.at(-1).ce, /^A anulat alegerea la propunerea „Introdu-o/);

  // păstrarea rămâne cum era; o propunere păstrată nu se mai lasă
  const t = bine(C.executa(loc, 'task.creeaza', { titlu: p3.titlu, responsabil: 'om:ilinca', creare: p3.creare, ziLucru: zi(new Date()) }, ILINCA), 'păstrează').element;
  assert.deepStrictEqual(propuse().map((x) => [x.pastrat, x.lasat && x.lasat.alegere]), [[null, null], [null, 'nu-e-cazul'], [t.cheie, null]]);
  const pastrata = C.executa(loc, 'propus.lasa', { cheie: p3.creare, alegere: 'facut' }, ILINCA);
  assert.deepStrictEqual([pastrata.eroare.cod, pastrata.eroare.camp], ['validare', 'cheie']);

  // o cheie care nu e: refuzată curat, nimic scris
  const inainte = taskuri.gaseste(loc, caz.task.id).versiune;
  for (const cheie of [`propus:${caz.task.id}/9`, 'propus:t-20260101-aaaaaaaa/1', 'altceva']) {
    const r = C.executa(loc, 'propus.lasa', { cheie, alegere: 'facut' }, ILINCA);
    assert.deepStrictEqual([r.eroare.cod, r.eroare.camp], ['inexistent', 'cheie'], cheie);
  }
  assert.deepStrictEqual([C.executa(loc, 'propus.lasa', { cheie: p1.creare, alegere: 'poate' }, ILINCA).eroare.camp, C.executa(loc, 'propus.lasa', { alegere: 'facut' }, ILINCA).eroare.camp], ['alegere', 'cheie']);
  assert.strictEqual(taskuri.gaseste(loc, caz.task.id).versiune, inainte);
});

test('S52: taskul dictat „sun la bancă, joi, un sfert de oră” apare joi în „Activitatea mea”; fără proiecte, alegerea lipsește', () => {
  const { loc } = personal();
  const azi = new Date();
  const joi = new Date(azi); joi.setDate(azi.getDate() + ((4 - azi.getDay() + 7) % 7 || 7));
  const t = bine(C.executa(loc, 'task.creeaza', { titlu: 'Sun la bancă', responsabil: 'om:ilinca', ziLucru: zi(joi), durataMin: 15 }, ADA), 'task dictat').element;
  assert.deepStrictEqual([t.campuri.ziLucru, t.campuri.durataMin, t.campuri.proiect], [zi(joi), 15, null]);
  const randuri = (cand) => act.randurile(C.instantaneu(loc, { om: 'ilinca' }), 'ilinca', zi(cand));
  const inainte = new Date(joi); inainte.setDate(joi.getDate() - 1);
  assert.deepStrictEqual(randuri(inainte).randuri.map((x) => x.titlu), [], 'nu apare înainte de joi');
  assert.strictEqual(randuri(inainte).maine, 1, 'miercuri: „Mâine: un task personal”');
  const r = randuri(joi).randuri;
  assert.deepStrictEqual(r.map((x) => [x.titlu, x.din, x.durataMin, x.pagina]), [['Sun la bancă', 'personal', 15, `#/task/${t.id}`]]);
  assert.ok(!r.some((x) => x.tip === 'proiect'), 'omul nu are proiecte: formularul nu arată alegerea');
});

test('S54: omul rămâne la nivelul 1: după trei luni, Pagina omului n-are nicio parte goală și niciun capitol de organizație', () => {
  const { loc } = personal();
  scrie(loc, DIMINEATA);
  const acum = new Date();
  for (let i = 90; i >= 0; i -= 30) rulareDimineata(loc, { pagina: '## Agenda zilei\n\n- 09:00 · Ședința de dimineață\n', rezumat: 'O întâlnire azi.', la: new Date(acum.getTime() - i * 86400000) });
  for (let i = 0; i < 3; i++) bine(C.executa(loc, 'task.creeaza', { titlu: `Taskul ${i + 1}`, responsabil: 'om:ilinca', ziLucru: zi(acum), durataMin: 30 }, ILINCA), 'task');
  const s = C.instantaneu(loc, { om: 'ilinca' });
  const a = act.activitatea(loc, 'ilinca');
  assert.deepStrictEqual([s.loc.nivel.numar, a.locuri.length, a.locuri[0].fel], [1, 1, 'personal'], 'nicio organizație');
  // niciun proces în afara celor pe care asistenta le face singură, nicio strategie, niciun proiect, niciun rol care nu
  // e personal
  const auto = s.elemente.filter((e) => e.tip === 'proces' && ['timp', 'email'].includes(e.campuri.declansator.fel));
  assert.ok(s.elemente.filter((e) => e.tip === 'proces').every((p) => auto.includes(p)));
  assert.ok(!s.elemente.some((e) => ['strategie', 'proiect'].includes(e.tip) || (e.tip === 'rol' && !/^personal-/.test(e.id))));
  // o observație scrisă de asistentă (24 nov.): o propunere de schimbare, pe pagina ei, nu un capitol
  const o = bine(C.executa(loc, 'observatie.adauga', { text: 'Agenda ar fi mai bună cu drumul spre birou.', subiect: 'Drumul în agendă', fel: 'oportunitate', despre: 'proces:dimineata' }, ADA), 'observație').element;
  const pag = aplicatiaPersonala(loc);
  const meniu = pag.randuri().map((x) => x[1]);
  // meniul: „Rutinele mele”, cu rutinele asistentei; „Proiectele mele”, de la început (25 nov.); niciun nume de organizație
  assert.deepStrictEqual(meniu, ['Acasă', 'Activitatea mea', 'Calendarul', 'Asistenții tăi', 'Ada, asistenta ta', 'Ale tale', 'Rutinele mele', 'Proiectele mele']);
  // nicio parte goală: „Rutinele mele” are rutina asistentei, iar propunerea e pe placa ei, cu alegerile
  assert.match(pag.O.rutinele().map((e) => e.textContent).join(' | '), /Ce face Ada singură \| rutinăDimineața/);
  const placa = pag.O.acasa('asistent');
  assert.ok(gaseste(placa, (e) => e.className === 'propus' && e.textContent.includes('Drumul în agendă')).length, `propunerea ${o.id}, pe placa Adei`);
  // fiecare placă are ce arăta: taskurile de azi, rezultatul asistentei, agenda zilei
  assert.strictEqual(a.locuri[0].randuri.length, 3);
  // somnul agenților (`consolidare`, grup founderos) e și el în locul personal, dar nu are placă pe pagină
  assert.deepStrictEqual(auto.find((p) => p.campuri.grup !== 'founderos').campuri.ultimulRezultat.agenda, [{ ora: '09:00', titlu: 'Ședința de dimineață' }]);
});

test('S57: „Activitatea mea” adunată: un task personal și o observație din organizație, cu „<organizația> · din Jurnal” și trecerea acolo', async () => {
  const { radacina, loc } = personal();
  const org = path.join(radacina, 'organizatii', 'atelier-nord');
  locNou(org, 'Atelier Nord', 'organizatie');
  const obs = bine(C.executa(org, 'observatie.adauga', { text: 'Birourile mici din Cluj cer mobilier pe măsură.', subiect: 'Birouri mici în Cluj', fel: 'oportunitate' }, { de: 'om:radu', client: 'test' }), 'observație').element;
  bine(C.executa(org, 'proiect.creeaza', { titlu: 'Sistemul de calitate', id: 'calitate', responsabil: 'om:ilinca', stare: 'activ' }, ILINCA), 'proiect');
  bine(C.executa(org, 'livrabil.creeaza', { proiect: 'calitate', titlu: 'Procesul de control, scris', id: 'proces-control', responsabil: 'om:radu', stare: 'de_acceptat' }, ILINCA), 'livrabil');
  bine(C.executa(loc, 'task.creeaza', { titlu: 'Cere oferta pentru nuc', responsabil: 'om:ilinca', ziLucru: zi(new Date()), durataMin: 30 }, ILINCA), 'task personal');
  const a = await act.activitateaCuPorturi(loc, 'ilinca', { pornite: [{ port: 4555, loc: org }] });
  const [aici, acolo] = a.locuri;
  assert.deepStrictEqual([aici.curent, aici.randuri.map((x) => x.din)], [true, ['personal']]);
  assert.deepStrictEqual([acolo.nume, acolo.nivel, acolo.adresa], ['Atelier Nord', { numar: 2, nume: 'Organizația' }, 'http://127.0.0.1:4555/'], 'organizația, cu nivelul ei și adresa aplicației pornite');
  const o = acolo.randuri.find((x) => x.tip === 'observatie');
  assert.deepStrictEqual([o.titlu, o.din, o.eticheta, o.pagina], ['Birouri mici în Cluj', 'din Jurnal', 'de analizat', `#/observatie/${obs.id}`]);
  const l = acolo.randuri.find((x) => x.tip === 'livrabil');
  assert.deepStrictEqual([l.din, l.eticheta, l.pagina], ['din proiectul „Sistemul de calitate”', 'de acceptat', '#/livrabil/calitate/proces-control']);
  assert.ok(acolo.randuri.some((x) => x.tip === 'proiect' && x.id === 'calitate'), 'proiectul lui, și pentru „Task nou”');
  // fără serverul organizației pornit, rămâne comanda cu care se pornește
  const b = act.activitatea(loc, 'ilinca');
  assert.deepStrictEqual([b.locuri[1].adresa, /interfata\.js" porneste --loc/.test(b.locuri[1].comanda)], [null, true]);
});

// Liviu, 24 nov.: observațiile din Jurnalul locului personal apăreau în „Activitatea mea” ca taskuri („Taskul nu e aici”).
test('locul personal: o observație deschisă din Jurnal vine ca observație, cu pagina ei și „de analizat”; taskul de azi, ca task', () => {
  const { loc } = personal();
  const obs = bine(C.executa(loc, 'observatie.adauga', { text: 'Furnizorul de lemn întârzie mereu.', subiect: 'Lemnul întârzie', fel: 'problema' }, ILINCA), 'observație').element;
  const t = bine(C.executa(loc, 'task.creeaza', { titlu: 'Sun furnizorul', responsabil: 'om:ilinca', ziLucru: zi(new Date()), durataMin: 15 }, ILINCA), 'task').element;
  const r = act.randurile(C.instantaneu(loc, { om: 'ilinca' }), 'ilinca', zi(new Date())).randuri;
  const o = r.find((x) => x.id === obs.id);
  assert.deepStrictEqual([o.tip, o.pagina, o.eticheta], ['observatie', `#/observatie/${obs.id}`, 'de analizat']);
  const x = r.find((y) => y.id === t.id);
  assert.deepStrictEqual([x.tip, x.pagina], ['task', `#/task/${t.id}`]);
});

// Liviu, 22 nov.: după onboarding, fără nicio organizație făcută, vedea locul pachetelor la „Organizațiile mele”.
test('atelierul (`atelier: true` în loc.yaml) vine marcat în „Activitatea mea”, cu rândurile lui; o organizație obișnuită, nu', () => {
  const { radacina, loc } = personal();
  const atelier = path.join(radacina, 'organizatii', 'pachete');
  const org = path.join(radacina, 'organizatii', 'atelier-nord');
  locNou(atelier, 'Pachetele de probă', 'organizatie');
  locNou(org, 'Atelier Nord', 'organizatie');
  fs.appendFileSync(path.join(atelier, 'loc.yaml'), 'atelier: true\n');
  const obs = bine(C.executa(atelier, 'observatie.adauga', { text: 'Cartea rolului de vânzări s-a schimbat.', subiect: 'Cartea de vânzări', fel: 'problema' }, { de: 'om:radu', client: 'test' }), 'observație').element;
  const a = act.activitatea(loc, 'ilinca');
  assert.deepStrictEqual(a.locuri.map((l) => [l.id, l.fel, l.atelier]), [['personal', 'personal', false], ['atelier-nord', 'organizatie', false], ['pachete', 'organizatie', true]]);
  assert.deepStrictEqual(a.locuri[2].randuri.map((x) => [x.tip, x.pagina]), [['observatie', `#/observatie/${obs.id}`]], 'ce îl așteaptă în atelier tot ajunge la el');
  // comutatorul „Atelierele” (setarea omului): ascunse implicit; arătate, pagina le numără la „Organizațiile mele”
  const setari = require('../nucleu/setari');
  assert.strictEqual(a.ateliere, 'ascunse');
  setari.scrie(loc, { ateliere: 'aratate' });
  assert.strictEqual(act.activitatea(loc, 'ilinca').ateliere, 'aratate');
  assert.match(fs.readFileSync(path.join(loc, 'setari.yaml'), 'utf8'), /^ateliere: aratate /m);
  assert.throws(() => setari.scrie(loc, { ateliere: 'da' }), (e) => e.cod === 'validare');
});

test('„Task nou” legat de proiectul unei organizații se scrie acolo, prin serverul paginii omului; altfel e refuzat', async () => {
  const { radacina, loc } = personal();
  const org = path.join(radacina, 'organizatii', 'atelier-nord');
  locNou(org, 'Atelier Nord', 'organizatie');
  bine(C.executa(org, 'proiect.creeaza', { titlu: 'Sistemul de calitate', id: 'calitate', responsabil: 'om:ilinca', stare: 'activ' }, ILINCA), 'proiect');
  const S = require('../nucleu/server-interfata');
  const serv = S.creeazaServer({ loc, port: 0, om: 'ilinca' });
  const url = await serv.porneste();
  try {
    const cheie = /founderos-cheie" content="([a-f0-9]+)/.exec(await (await fetch(url)).text())[1];
    const trimite = (corp) => fetch(`${url}server/task-organizatie`, { method: 'POST', headers: { 'x-cheie': cheie, 'Content-Type': 'application/json' }, body: JSON.stringify(corp) }).then(async (r) => ({ cod: r.status, json: await r.json() }));
    const r = await trimite({ loc: 'atelier-nord', titlu: 'Fotografiile fișei', proiect: 'calitate', ziLucru: zi(new Date()), durataMin: 30 });
    assert.strictEqual(r.cod, 200, JSON.stringify(r.json));
    assert.deepStrictEqual([r.json.element.responsabil, r.json.element.campuri.proiect, r.json.element.campuri.durataMin], ['om:ilinca', 'calitate', 30]);
    assert.ok(C.instantaneu(org, { om: 'ilinca' }).elemente.some((e) => e.cheie === r.json.element.cheie), 'taskul e al organizației');
    assert.ok(!C.instantaneu(loc, { om: 'ilinca' }).elemente.some((e) => e.cheie === r.json.element.cheie), 'nimic nu se copiază în locul personal');
    assert.strictEqual((await trimite({ loc: 'atelier-nord', titlu: 'Fără proiect' })).cod, 400, 'fără proiect, nu se scrie acolo');
    assert.strictEqual((await trimite({ loc: 'alta', titlu: 'X', proiect: 'calitate' })).cod, 400, 'doar o organizație a omului');
  } finally { await serv.opreste(); }
});

// ---------- locul personal, cu nume pe măsura omului (hotărârea lui Liviu, 24 nov.) ----------

// Pagina omului pe un loc adevărat: instantaneul și operațiile merg prin contract, ca prin serverul paginii.
function aplicatiaPersonala(loc) {
  const vm = require('vm');
  const nimic = () => {};
  const meniu = new ElementFals('nav');
  const adresa = { hash: '' };
  const fetch = (cale, o) => {
    const corp = o && o.body ? JSON.parse(o.body) : undefined;
    const j = cale === '/contract/instantaneu' ? C.instantaneu(loc, { om: 'ilinca' }) : cale.startsWith('/contract/operatie/') ? C.executa(loc, cale.slice('/contract/operatie/'.length), corp, ILINCA) : {};
    return Promise.resolve({ status: 200, json: () => Promise.resolve(JSON.parse(JSON.stringify(j))) });
  };
  const ctx = vm.createContext({ setInterval: () => 0, setTimeout: () => 0, clearTimeout: nimic, addEventListener: nimic, fetch, location: adresa, LaCerere: () => ({ rand: () => null, randuri: () => null }), window: { addEventListener: nimic, scrollY: 0, scrollTo: nimic },
    document: { body: new ElementFals('body'), querySelector: () => null, getElementById: (id) => (id === 'meniu' ? meniu : null), addEventListener: nimic, createElement: (t) => new ElementFals(t), createTextNode: (s) => ({ nodeType: 3, textContent: String(s) }) } });
  for (const f of ['logica.js', 'comun.js', 'omul.js']) vm.runInContext(fs.readFileSync(path.join(PROGRAM, 'interfete', 'baza', 'pagina', f), 'utf8'), ctx);
  const P = ctx.Pagina({ deseneaza: nimic });
  const O = ctx.PaginaOmului(P, { randeaza: nimic });
  const incarca = () => { P.stare.inst = JSON.parse(JSON.stringify(C.instantaneu(loc, { om: 'ilinca' }))); P.stare.idx = ctx.Logica.indexeaza(P.stare.inst); };
  incarca();
  // rândurile meniului: [adresa, textul]; titlurile grupurilor, cu adresa null
  const randuri = () => { incarca(); O.rama([]); return meniu.copii.map((c) => [c.getAttribute('href'), c.textContent]); };
  return { P, O, adresa, incarca, randuri };
}
// Elementele unui desen, în adâncime, după o condiție.
const gaseste = (x, cond) => (Array.isArray(x) ? x : [x]).flatMap((e) => (!e || typeof e !== 'object' ? [] : [...(cond(e) ? [e] : []), ...gaseste(e.copii || [], cond)]));

test('etichetele afișate, după felul locului: pe locul personal „rutină”, „arie a vieții”, „propunere de schimbare”; în organizație, ca înainte', () => {
  const L = require('../interfete/baza/pagina/logica');
  assert.deepStrictEqual(['proces', 'strategie', 'observatie', 'proiect', 'livrabil', 'task', 'task propus'].map((t) => L.felulAfisat(t, 'personal')),
    ['rutină', 'arie a vieții', 'propunere de schimbare', 'proiect', 'livrabil', 'task', 'task propus']);
  for (const fel of ['organizatie', null, undefined]) {
    assert.deepStrictEqual(Object.keys(L.TIPURI).map((t) => L.felulAfisat(t, fel)), Object.values(L.TIPURI), 'în organizație, numele canonice');
  }
  assert.deepStrictEqual(['operational', 'crestere', 'jurnal', 'strategii', 'roluri'].map((c) => L.capitolAfisat(c, 'personal')), ['Rutinele mele', 'Proiectele mele', 'Propuneri de schimbare', 'Ariile vieții', 'Rolurile']);
  assert.deepStrictEqual(['operational', 'crestere', 'jurnal', 'roluri'].map((c) => L.capitolAfisat(c, 'organizatie')), ['Sistemul Operațional', 'Sistemul de Creștere', 'Jurnalul Operațional', 'Rolurile']);
  // Zona de lucru are aceeași hartă (piesa comună)
  assert.strictEqual(require('../interfete/zona-de-lucru/pagina/logica').felulAfisat('proces', 'personal'), 'rutină');
});

test('meniul locului personal: „Asistenții tăi”; „Ale tale” cu „Rutinele mele” de la prima rutină și „Proiectele mele” de la început (Liviu, 25 nov.); fără „Rolurile” și fără Jurnal', () => {
  const { loc } = personal();
  const a = aplicatiaPersonala(loc);
  const fara = ['Sistemul Operațional', 'Sistemul de Creștere', 'Rolurile', 'Jurnalul Operațional'];
  const text = (r) => r.map((x) => x[1]);
  let r = a.randuri();
  assert.deepStrictEqual(r.slice(0, 5), [['#/', 'Acasă'], ['#/placa/activitate', 'Activitatea mea'], ['#/placa/calendar', 'Calendarul'], [null, 'Asistenții tăi'], ['#/placa/asistent', 'Ada, asistenta ta']]);
  assert.deepStrictEqual(r.slice(5), [[null, 'Ale tale'], ['#/crestere', 'Proiectele mele']], 'nimic al lui încă: doar „Proiectele mele”, gol');
  // procesele pe care asistenta le face singură se numără: de la prima rutină, „Rutinele mele”
  scrie(loc, DIMINEATA);
  r = a.randuri();
  assert.deepStrictEqual(r.slice(5), [[null, 'Ale tale'], ['#/operational', 'Rutinele mele'], ['#/crestere', 'Proiectele mele']]);
  // o observație pe disc nu deschide nimic în meniu
  bine(C.executa(loc, 'observatie.adauga', { text: 'Agenda de dimineață ar fi mai bună cu drumul spre birou.', subiect: 'Drumul în agendă', fel: 'oportunitate', despre: 'proces:dimineata' }, ADA), 'observație');
  r = a.randuri();
  for (const t of fara) assert.ok(!text(r).includes(t), `fără „${t}”`);
  // primul proiect: meniul rămâne același
  bine(C.executa(loc, 'proiect.creeaza', { titlu: 'Maratonul', responsabil: 'om:ilinca' }, ILINCA), 'proiect');
  r = a.randuri();
  assert.deepStrictEqual(r.slice(5), [[null, 'Ale tale'], ['#/operational', 'Rutinele mele'], ['#/crestere', 'Proiectele mele']]);
  for (const t of fara) assert.ok(!text(r).includes(t), `fără „${t}”`);
});

test('adresele locului personal: rolurile duc la asistent; „Rutinele mele”, Jurnalul și propunerea rămân, cu numele lor', () => {
  const { loc } = personal();
  scrie(loc, DIMINEATA);
  const a = aplicatiaPersonala(loc);
  assert.deepStrictEqual([['roluri'], ['rol', 'personal-asistent'], ['rol', 'altceva'], ['jurnal'], ['operational'], ['observatie', 'x', 'schimba'], ['task', 't']].map((p) => [...a.O.drum(p)]),
    [['agent', 'personal-asistent'], ['agent', 'personal-asistent'], ['agent', 'personal-asistent'], ['jurnal'], ['operational'], ['observatie', 'x', 'schimba'], ['task', 't']]);
  // „Rutinele mele”: ce face omul (gol, cu rândul liniștit) și ce face Ada singură; somnul locului nu apare
  const pagina = a.O.rutinele();
  const tot = pagina.map((e) => e.textContent).join(' | ');
  assert.match(tot, /^Rutinele mele \| .* \| Ce fac eu \| O rutină nouă o faci vorbind cu Ada, în chat: fă-mi o rutină [^|]+\. \| Ce face Ada singură \| rutinăDimineața/);
  assert.doesNotMatch(tot, /Somnul|consolidare/i);
  // o rutină a omului (fără declanșator automat) trece la „Ce fac eu”, cu pagina ei
  scrie(loc, { 'operational/procese/facturi/proces.md': '---\nid: facturi\ntitlu: "Plata facturilor"\nstare: activ\ndeclansator:\n  fel: om\nactivitati: []\n---\n' });
  a.incarca();
  const leg = gaseste(a.O.rutinele(), (e) => e.tag === 'a' && e.getAttribute('href') === '#/proces/facturi');
  assert.strictEqual(leg.length, 1);
  assert.match(leg[0].textContent, /^rutinăPlata facturilor/);
});

test('propunerile de schimbare, pe placa asistentei: trei alegeri; „Nu e cazul” închide cu `nimic`, „Fă un task” face taskul și închide cu `task`; cifra plăcii scade', async () => {
  const { loc } = personal();
  scrie(loc, DIMINEATA);
  const o1 = bine(C.executa(loc, 'observatie.adauga', { text: 'Agenda de dimineață ar fi mai bună cu drumul spre birou.', subiect: 'Drumul în agendă', fel: 'oportunitate', despre: 'proces:dimineata' }, ADA), 'o1').element;
  const o2 = bine(C.executa(loc, 'observatie.adauga', { text: 'Cererea de la bancă așteaptă de o săptămână.', subiect: 'Sună la bancă', fel: 'problema', despre: 'activitate:dimineata/pregateste' }, ADA), 'o2').element;
  const a = aplicatiaPersonala(loc);
  const placa = () => { a.incarca(); const d = a.O.acasa('asistent'); const p = gaseste(d, (e) => e.tag === 'button' && /\bplaca\b/.test(e.className) && /Ada, asistenta ta/.test(e.textContent))[0]; return { d, nr: gaseste(p, (e) => /^nr\b/.test(e.className))[0].textContent, et: p.textContent }; };
  let p = placa();
  assert.strictEqual(p.nr, '2');
  assert.match(p.et, /2 propuneri de schimbare/);
  const randuri = gaseste(p.d, (e) => e.className === 'propus');
  assert.strictEqual(randuri.length, 2);
  const r1 = randuri.find((e) => /Drumul în agendă/.test(e.textContent));
  assert.match(r1.textContent, /^propunere de schimbareDrumul în agendă.*la rutina „Dimineața”/);
  assert.deepStrictEqual(gaseste(r1, (e) => e.tag === 'button').map((b) => b.textContent), ['Schimbă așa', 'Fă un task', 'Nu e cazul']);
  assert.strictEqual(gaseste(r1, (e) => e.tag === 'a')[0].getAttribute('href'), `#/observatie/${o1.id}`);
  // „Schimbă așa”: pagina propunerii, pe ieșirea schimbării cu agentul
  await gaseste(r1, (e) => e.tag === 'button' && e.textContent === 'Schimbă așa')[0].ascultatori.click();
  assert.strictEqual(a.adresa.hash, `#/observatie/${o1.id}/schimba`);
  // „Nu e cazul”
  await gaseste(r1, (e) => e.tag === 'button' && e.textContent === 'Nu e cazul')[0].ascultatori.click();
  const j = require('../nucleu/jurnal');
  assert.deepStrictEqual([j.gaseste(loc, o1.id).stare, j.gaseste(loc, o1.id).urmare], ['inchisa', 'nimic']);
  p = placa();
  assert.strictEqual(p.nr, '1');
  assert.match(p.et, /o propunere de schimbare/);
  // „Fă un task”: taskul omului, de azi, cu textul propunerii; propunerea se închide legată de el
  const r2 = gaseste(p.d, (e) => e.className === 'propus')[0];
  assert.match(r2.textContent, /la rutina „Dimineața”, pasul „Pagina dimineții”/);
  await gaseste(r2, (e) => e.tag === 'button' && e.textContent === 'Fă un task')[0].ascultatori.click();
  const inchisa = j.gaseste(loc, o2.id);
  assert.deepStrictEqual([inchisa.stare, inchisa.urmare], ['inchisa', 'task']);
  const t = taskuri.gaseste(loc, inchisa.legatura);
  assert.deepStrictEqual([t.titlu, t.responsabil, t.ziLucru], ['Sună la bancă', 'om:ilinca', zi(new Date())]);
  assert.match(t.descriere || fs.readFileSync(path.join(loc, t.cale), 'utf8'), /Cererea de la bancă/);
  p = placa();
  assert.strictEqual(p.nr, '0');
  assert.strictEqual(gaseste(p.d, (e) => e.className === 'propus').length, 0);
  // „Toate propunerile” rămâne, spre lista întreagă
  assert.strictEqual(gaseste(p.d, (e) => e.tag === 'a' && e.textContent === 'Toate propunerile')[0].getAttribute('href'), '#/jurnal');
});

test('blocajul somnului, pe placa asistentei: „Somnul locului s-a oprit”, fără „Schimbă așa”', () => {
  const { loc } = personal();
  const caz = bine(C.executa(loc, 'caz.deschide', { proces: 'consolidare', titlu: 'Somnul' }, ILINCA), 'caz').element;
  bine(C.executa(loc, 'observatie.adauga', { text: 'Somnul locului s-a oprit la „Consolidarea”: memoria e prea mare.', subiect: 'consolidare-blocat', fel: 'blocaj', despre: `caz:${caz.id}` }, ADA), 'blocaj');
  const a = aplicatiaPersonala(loc);
  const rand = gaseste(a.O.acasa('asistent'), (e) => e.className === 'propus')[0];
  assert.match(rand.textContent, /^propunere de schimbareSomnul locului s-a oprit/);
  assert.deepStrictEqual(gaseste(rand, (e) => e.tag === 'button').map((b) => b.textContent), ['Fă un task', 'Nu e cazul']);
});

test('regulile agentului: locul personal primește varianta lui (la facere și la aducerea la zi); o organizație, textul de până acum', () => {
  const { genereaza } = require('../adaptoare/claude/genereaza');
  const sectiunea = (t) => /## Cum se lucrează aici\n[\s\S]*$/.exec(t)[0].trimEnd();
  const SABLON_ORG = fs.readFileSync(path.join(PROGRAM, 'sabloane', 'loc', 'AGENTS.md'), 'utf8');
  const SABLON_PERS = fs.readFileSync(path.join(PROGRAM, 'sabloane', 'om', 'loc', 'AGENTS.md'), 'utf8');
  // bugetul (§18): o pagină, cât varianta organizației
  assert.ok(SABLON_PERS.length <= SABLON_ORG.length, `varianta personală are ${SABLON_PERS.length} de caractere`);
  const { radacina, loc } = personal();
  const p = path.join(loc, 'AGENTS.md');
  const text = fs.readFileSync(p, 'utf8');
  assert.strictEqual(sectiunea(text), sectiunea(SABLON_PERS));
  assert.match(text, /„propunere de schimbare”/);
  assert.match(text, /jurnal\.js adauga '<json>' --loc <calea lui>/);
  assert.match(text, /^# Ilinca Marin\n\nHarta locului „Ilinca Marin” \(personal\)/);
  assert.doesNotMatch(text, /\{\{/);
  // un loc personal făcut înainte, cu regulile organizației: la chemarea următoare primește varianta lui
  fs.writeFileSync(p, text.replace(sectiunea(text), sectiunea(SABLON_ORG)));
  genereaza(loc);
  assert.strictEqual(sectiunea(fs.readFileSync(p, 'utf8')), sectiunea(SABLON_PERS));
  // o organizație rămâne cu textul ei
  const org = path.join(radacina, 'organizatii', 'atelier-nord');
  locNou(org, 'Atelier Nord', 'organizatie');
  assert.strictEqual(sectiunea(fs.readFileSync(path.join(org, 'AGENTS.md'), 'utf8')), sectiunea(SABLON_ORG));
  genereaza(org);
  assert.strictEqual(sectiunea(fs.readFileSync(path.join(org, 'AGENTS.md'), 'utf8')), sectiunea(SABLON_ORG));
});

// ---------- 2.17.0 (Liviu, 26 nov.): placa strânsă, de unde vine taskul, titlurile scrise ca nume de fișier ----------

test('S53d: placa asistentei strânsă; ce e de ales rămâne deschis; fiecare task personal spune de unde vine', () => {
  const { loc } = personal();
  scrie(loc, DIMINEATA);
  const caz = rulareDimineata(loc, { rezumat: '3 emailuri, 1 așteaptă răspuns.', pagina: '## Taskuri propuse\n\n- Trimite extrasul Anei · email de la Ana · îl cere azi\n- Confirmă ședința de bloc · grupul Blocul · ai promis ieri\n- Sună la bancă · email de la bancă · azi\n' });
  const k = (i) => `propus:${caz.task.id}/${i}`;
  bine(C.executa(loc, 'task.creeaza', { titlu: 'Trimite extrasul Anei', responsabil: 'om:ilinca', creare: k(1), ziLucru: zi(new Date()) }, ILINCA), 'păstrat');
  bine(C.executa(loc, 'propus.lasa', { cheie: k(2), alegere: 'facut' }, ILINCA), 'făcut deja');
  bine(C.executa(loc, 'task.creeaza', { titlu: 'Cere oferta pentru nuc', responsabil: 'om:ilinca', ziLucru: zi(new Date()) }, { de: 'asistent:ilinca', client: 'test' }), 'scris de asistentă');
  bine(C.executa(loc, 'observatie.adauga', { text: 'Agenda ar fi mai bună cu drumul spre birou.', subiect: 'Drumul în agendă', fel: 'oportunitate', despre: 'proces:dimineata' }, ADA), 'observație');

  // „Activitatea mea”: „personal · <de unde>”
  const r = Object.fromEntries(act.activitatea(loc, 'ilinca').locuri[0].randuri.map((x) => [x.titlu, [x.din, x.sursa]]));
  assert.deepStrictEqual(r['Trimite extrasul Anei'], ['personal', 'email de la Ana']);
  assert.deepStrictEqual(r['Cere oferta pentru nuc'], ['personal', 'de la Ada']);
  assert.deepStrictEqual(r['Drumul în agendă'], ['personal', 'de la Ada'], 'propunerea de schimbare: a cui, nu „din Jurnal”');

  // placa: rutina e un rând strâns; ce e ales stă înăuntru, ce e de ales rămâne deschis
  const pag = aplicatiaPersonala(loc);
  const placa = pag.O.acasa('asistent');
  const [rutina] = gaseste(placa, (e) => e.tag === 'details' && /rand-strans/.test(e.className) && !/propuneri/.test(e.className) && e.textContent.includes('Dimineața'));
  assert.ok(rutina, 'rutina, ca rând strâns');
  assert.strictEqual(rutina.getAttribute('open'), null, 'strânsă la deschidere');
  assert.match(rutina.copii[0].textContent, /Dimineața · azi, \d{1,2}:\d{2}3 emailuri, 1 așteaptă răspuns\.2 taskuri propuse, alese$/);
  const [deAles] = gaseste(placa, (e) => /de-ales/.test(e.className));
  assert.match(deAles.textContent, /Ada propune un task.*Sună la bancă/);
  assert.ok(!deAles.textContent.includes('Trimite extrasul Anei'), 'cel păstrat stă în rândul strâns');
  // propunerile de schimbare: un rând, „Ada propune o schimbare · de ales”
  const [prop] = gaseste(placa, (e) => e.tag === 'details' && /propuneri-schimbare/.test(e.className));
  assert.match(prop.copii[0].textContent, /^Ada propune o schimbarede ales/);
  assert.ok(gaseste(prop, (e) => e.className === 'propus' && e.textContent.includes('Drumul în agendă')).length);
});

test('titlul unei observații: subiectul scris ca nume de fișier nu e titlu; se ia textul', () => {
  const t = C.titluObservatie;
  assert.strictEqual(t({ subiect: 'Rezumatul serii fără WhatsApp', text: 'x' }), 'Rezumatul serii fără WhatsApp');
  assert.strictEqual(t({ subiect: 'activitatea-mea-arata-observatiile-ca-taskuri', text: 'Activitatea mea arăta observațiile ca taskuri, cu bifa.' }), 'Activitatea mea arăta observațiile ca taskuri, cu bifa.');
  assert.strictEqual(t({ subiect: 'ceasul-sare-dimineata', text: '' }), 'Ceasul sare dimineata');
  assert.strictEqual(t({ subiect: null, text: '', id: '2026-11-26-citire' }), '2026 11 26 citire');
  assert.strictEqual(t({ subiect: 'Somnul', text: 'x' }), 'Somnul', 'un cuvânt fără cratimă rămâne');
});
