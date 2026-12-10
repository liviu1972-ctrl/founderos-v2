'use strict';
// Gazda pe agent, refăcută pe pas (hotărârea lui Liviu, 10 dec., revizuită în aceeași zi: „Da, refă-o”; §3, §7, §8
// „Gazda și conturile”, §19 133). Gazda spune un singur lucru: pe al cui calculator rulează ce cere
// calculator. O activitate care nu cere calculator rulează pe ceasul organizației (în cloud, dacă îl are; altfel pe
// calculatorul administratorului agenților), oricare ar fi gazda agentului. Gazda unei activități: omul scris pe proces,
// altfel gazda agentului rolului ei (`gazda:` în fișă), altfel organizația. Scenariile S184–S187. Organizația inventată „Atelierul Nord”:
// Ilinca Marin e administratorul agenților, Ana Pop e la financiar (gazda agentului financiar), Tudor Pavel la vânzări.
// Rescrie testele de la raportul 149, care păzeau „rutina agentului rulează întreagă pe calculatorul gazdei”.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
process.env.FOUNDEROS_CLAUDE_HOME = temp('fos-gazda-claude-');
process.env.FOUNDEROS_OM = 'ilinca';
const R = require('../nucleu/ceas');
const M = require('../nucleu/model');
const cazuri = require('../nucleu/cazuri');
const taskuri = require('../nucleu/taskuri');

const CLOUD = { FOUNDEROS_CALCULATOR: 'cloud' };
const DESKTOP = { FOUNDEROS_CALCULATOR: 'desktop' };
const GIT = ['-c', 'user.name=Proba', '-c', 'user.email=proba@exemplu.test', '-c', 'commit.gpgsign=false'];
const git = (cwd, ...a) => execFileSync('git', [...GIT, ...a], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
// Miercuri, 11 nov. 2026, 5:30, în fereastra „noaptea”
const ACUM = new Date(2026, 10, 11, 5, 30);
const IERI = new Date(2026, 10, 1).toISOString();
// plafoane largi: testele privesc cine ia, nu câte într-o bătaie
const CEAS = 'ceas:\n  max_pe_bataie: 20\n  max_pe_zi: 50\n';

function scrie(dir, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}
// `citeste-email`: un conector al contului (nu cere calculator); `citeste-erp`: o acțiune pe care programul nu o are, a
// unui conector propriu cu cheie, instalat la om (cere calculator)
const activitate = (id, rol, unelte = ['citeste-email']) => `---\nid: ${id}\ntitlu: "${id}"\nrol: ${rol}\nfel_de_lucru: autonom\nunelte_permise: [${unelte.join(', ')}]\n---\n\n## Procedura\n\nNimic în afară.\n`;
const proces = (id, activitati, gazda = 'organizatie') => `---\nid: ${id}\ntitlu: "${id}"\nstare: activ\ncreat_la: ${IERI}\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  fereastra: noaptea\ngazda: ${gazda}\nactivitati: [${activitati.join(', ')}]\n---\n`;
const fisa = (id, titular, gazda = null) => `---\nid: ${id}\nfunctie: "${id}"\ntitular: ${titular}\n${gazda ? `gazda: ${gazda}\n` : ''}---\n`;
const MEMBRI = 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n  - id: ana\n    nume: Ana Pop\n    nivel: standard\n  - id: tudor\n    nume: Tudor Pavel\n    nivel: standard\n';
const locYaml = (cloud) => `id: atelier-nord\nnume: "Atelierul Nord"\nfel: organizatie\nadmin_agenti: ilinca\n${cloud ? `ceas_in_cloud: ${cloud}\n` : ''}${CEAS}`;

// Atelierul Nord: „zilnic” (agentul financiar, fără calculator), „erp” (agentul financiar, cu cheie), „oferte” (vânzări),
// „mixt” (un pas cu cheie al financiarului, unul cu WhatsApp al vânzărilor). Locul personal al omului de la acest
// calculator, alături.
function atelier({ gazdaFinanciar = 'ana', cloud = 'da' } = {}) {
  const r = temp('fos-gazda-');
  const loc = path.join(r, 'organizatii', 'atelier-nord');
  scrie(loc, {
    'loc.yaml': locYaml(cloud),
    'membri.yaml': MEMBRI,
    'roluri/financiar/fisa.md': fisa('financiar', 'ana', gazdaFinanciar),
    'roluri/vanzari/fisa.md': fisa('vanzari', 'tudor'),
    'operational/procese/zilnic/proces.md': proces('zilnic', ['zilnic']),
    'operational/procese/zilnic/activitati/zilnic.md': activitate('zilnic', 'financiar'),
    'operational/procese/erp/proces.md': proces('erp', ['erp']),
    'operational/procese/erp/activitati/erp.md': activitate('erp', 'financiar', ['citeste-erp']),
    'operational/procese/oferte/proces.md': proces('oferte', ['oferte']),
    'operational/procese/oferte/activitati/oferte.md': activitate('oferte', 'vanzari'),
    'operational/procese/mixt/proces.md': proces('mixt', ['mixt-a', 'mixt-b']),
    'operational/procese/mixt/activitati/mixt-a.md': activitate('mixt-a', 'financiar', ['citeste-erp']),
    'operational/procese/mixt/activitati/mixt-b.md': activitate('mixt-b', 'vanzari', ['citeste-whatsapp']),
  });
  git(loc, 'init', '-q', '-b', 'main');
  const personal = path.join(r, 'personal');
  scrie(personal, { 'loc.yaml': `id: personal\nfel: personal\ncalculator_ceas: desktop\n${CEAS}`, 'membri.yaml': 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n' });
  git(personal, 'init', '-q', '-b', 'main');
  // calculatorul altui om: locul lui personal, cu el membru
  const peCalculatorulLui = (om, fn) => {
    const vechi = process.env.FOUNDEROS_OM;
    fs.writeFileSync(path.join(personal, 'membri.yaml'), `membri:\n  - id: ${om}\n    nume: ${om}\n    nivel: admin\n`);
    process.env.FOUNDEROS_OM = om;
    try { return fn(); } finally { process.env.FOUNDEROS_OM = vechi; fs.writeFileSync(path.join(personal, 'membri.yaml'), 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n'); }
  };
  return { r, loc, personal, peCalculatorulLui };
}
const refs = (x) => x.rulari.map((y) => y.ref).sort();
const motivul = (x, ref) => (x.amanate.find((y) => y.ref === ref) || {}).motiv;
const verifica = (loc) => { try { return execFileSync(process.execPath, [path.join(PROGRAM, 'model.js'), 'verifica', '--loc', loc], { encoding: 'utf8' }); } catch (e) { return String(e.stdout); } };
const act = (loc, p, a) => M.activitate(loc, p, a);

// ---------- Gazda activității (funcție care transformă date) ----------

test('gazda activității: omul scris pe proces, altfel gazda agentului rolului ei, altfel organizația; administratorul e organizația', () => {
  const { loc } = atelier();
  assert.strictEqual(M.gazdaRolului(loc, 'financiar'), 'ana');
  assert.strictEqual(M.gazdaRolului(loc, 'vanzari'), null);
  assert.deepStrictEqual(M.gazdaActivitatii(loc, act(loc, 'erp', 'erp')), { gazda: 'ana', din: 'rol' });
  assert.deepStrictEqual(M.gazdaActivitatii(loc, act(loc, 'oferte', 'oferte')), { gazda: 'organizatie', din: 'organizatie' });
  // pe activitate: același proces, două gazde
  assert.deepStrictEqual(M.gazdaActivitatii(loc, act(loc, 'mixt', 'mixt-a')).gazda, 'ana');
  assert.deepStrictEqual(M.gazdaActivitatii(loc, act(loc, 'mixt', 'mixt-b')).gazda, 'organizatie');
  // un om scris pe proces are întâietate, pentru toate activitățile lui
  fs.writeFileSync(path.join(loc, 'operational/procese/mixt/proces.md'), proces('mixt', ['mixt-a', 'mixt-b'], 'tudor'));
  assert.deepStrictEqual(M.gazdaActivitatii(loc, act(loc, 'mixt', 'mixt-a')), { gazda: 'tudor', din: 'proces' });
  assert.deepStrictEqual(M.gazdaActivitatii(loc, act(loc, 'mixt', 'mixt-b')), { gazda: 'tudor', din: 'proces' });
  // gazda egală cu administratorul agenților înseamnă organizația; nu se ia din titular
  fs.writeFileSync(path.join(loc, 'roluri/financiar/fisa.md'), fisa('financiar', 'ana', 'ilinca'));
  assert.deepStrictEqual(M.gazdaActivitatii(loc, act(loc, 'erp', 'erp')), { gazda: 'organizatie', din: 'organizatie' });
  fs.writeFileSync(path.join(loc, 'roluri/financiar/fisa.md'), fisa('financiar', 'ana'));
  assert.deepStrictEqual(M.gazdaActivitatii(loc, act(loc, 'erp', 'erp')), { gazda: 'organizatie', din: 'organizatie' });
});

// ---------- Ceasul: cine ia activitatea ----------

test('S184: pasul fără calculator al agentului Anei îl ia cloudul organizației, nu calculatorul Anei; fără cloud, calculatorul Ilincăi', () => {
  const { loc, personal, peCalculatorulLui } = atelier();
  assert.strictEqual(R.omulActivitatii(loc, M.proces(loc, 'zilnic'), act(loc, 'zilnic', 'zilnic')), 'ilinca');
  assert.ok(refs(R.scadente(loc, { acum: ACUM, env: CLOUD })).includes('atelier-nord/zilnic'));
  // pe calculatorul Anei: nimic din „zilnic”, nici amânat
  const an = peCalculatorulLui('ana', () => R.scadente(personal, { acum: ACUM, env: DESKTOP }));
  assert.ok(!refs(an).includes('atelier-nord/zilnic') && !an.amanate.some((y) => y.ref === 'atelier-nord/zilnic'));
  // pe calculatorul Ilincăi, cu cloudul pornit: amânat, „rulează în cloud”
  assert.strictEqual(motivul(R.scadente(personal, { acum: ACUM, env: DESKTOP }), 'atelier-nord/zilnic'), 'rulează în cloud');
  // fără ceasul în cloud, îl ia calculatorul Ilincăi, nu al Anei
  fs.writeFileSync(path.join(loc, 'loc.yaml'), locYaml(null));
  assert.ok(refs(R.scadente(personal, { acum: ACUM, env: DESKTOP })).includes('atelier-nord/zilnic'));
  assert.ok(!refs(peCalculatorulLui('ana', () => R.scadente(personal, { acum: ACUM, env: DESKTOP }))).includes('atelier-nord/zilnic'));
});

test('S185: pasul cu conector cu cheie al agentului Anei îl ia doar calculatorul Anei; cloudul îl amână, numind-o; „Unde rulează” spune al cui', () => {
  const { loc, personal, peCalculatorulLui } = atelier();
  const c = R.scadente(loc, { acum: ACUM, env: CLOUD });
  assert.ok(!refs(c).includes('atelier-nord/erp'));
  assert.strictEqual(motivul(c, 'atelier-nord/erp'), 'așteaptă calculatorul lui ana, gazda agentului: cere citeste-erp');
  const il = R.scadente(personal, { acum: ACUM, env: DESKTOP });
  assert.ok(!refs(il).includes('atelier-nord/erp') && !il.amanate.some((y) => y.ref === 'atelier-nord/erp'));
  assert.ok(refs(peCalculatorulLui('ana', () => R.scadente(personal, { acum: ACUM, env: DESKTOP }))).includes('atelier-nord/erp'));
  // pornit de mână pe calculatorul Ilincăi: refuzat, cu gazda lui
  assert.throws(() => R.incepe(loc, 'erp', { acum: ACUM, program: PROGRAM, env: DESKTOP }), /activitatea „erp”: are gazda „ana”: o rulează ceasul ei/);
  // „Unde rulează”, același calcul
  const x = (p, a) => R.undeRuleazaActivitatile(loc).find((y) => y.proces === p && y.activitate === a);
  assert.deepStrictEqual([x('erp', 'erp').unde, x('erp', 'erp').gazda, x('erp', 'erp').gazdaDin, x('erp', 'erp').cere], ['calculator', 'ana', 'rol', ['citeste-erp']]);
  assert.strictEqual(R.undeRuleazaText(loc, x('erp', 'erp')), 'pe calculatorul lui ana, gazda agentului (cere citeste-erp)');
  assert.deepStrictEqual([x('zilnic', 'zilnic').unde, x('zilnic', 'zilnic').gazda], ['cloud', null]);
  assert.strictEqual(R.undeRuleazaText(loc, x('zilnic', 'zilnic')), 'în cloud, în contul lui ilinca');
  const t = verifica(loc);
  assert.match(t, /erp\.md: pe calculatorul lui ana, gazda agentului \(cere citeste-erp\)/);
  assert.match(t, /zilnic\.md: în cloud, în contul lui ilinca/);
  // Legăturile: semnul pentru om, din același calcul
  const leg = require('../nucleu/starea-legaturilor').asteaptaCalculatorul(loc, { acum: ACUM.getTime() }).find((y) => y.proces === 'erp');
  assert.strictEqual(leg.motiv, 'așteaptă calculatorul lui ana, gazda agentului: cere citeste-erp');
  const L = require('../interfete/baza/pagina/logica');
  const randuri = L.asteaptaCalculatorul({ programul: [{ fel: 'ceas', locuri: [{ aici: true, asteapta: [{ ...leg, titlu: 'erp' }] }] }] }, 'financiar');
  assert.match(randuri[0].tip, /^Cere citeste-erp, care e doar pe calculatorul lui ana, gazda agentului\./);
  // fără ceasul în cloud, rândul tot se spune (rulează pe alt calculator decât al administratorului)
  fs.writeFileSync(path.join(loc, 'loc.yaml'), locYaml(null));
  const t2 = verifica(loc);
  assert.match(t2, /Unde rulează: .*erp\.md: pe calculatorul lui ana, gazda agentului/);
  assert.ok(!/Unde rulează: .*zilnic\.md/.test(t2), 'ce nu cere calculator, ca înainte: fără rânduri');
});

test('S187: ștafeta cloud → calculatorul Anei → cloud, pe trei pași, cu cazul deschis o singură dată', () => {
  const { loc, personal, peCalculatorulLui } = atelier();
  scrie(loc, {
    'operational/procese/situatia/proces.md': proces('situatia', ['citeste', 'erp-pas', 'raport']),
    'operational/procese/situatia/activitati/citeste.md': activitate('citeste', 'financiar'),
    'operational/procese/situatia/activitati/erp-pas.md': activitate('erp-pas', 'financiar', ['citeste-erp']),
    'operational/procese/situatia/activitati/raport.md': activitate('raport', 'financiar'),
  });
  const cazurile = () => cazuri.toate(loc).filter((C) => C.proces === 'situatia');
  // scadența: doar cloudul o ia (prima activitate nu cere calculator); calculatorul Anei nu deschide cazul
  assert.ok(!refs(peCalculatorulLui('ana', () => R.scadente(personal, { acum: ACUM, env: DESKTOP }))).includes('atelier-nord/situatia'));
  assert.ok(refs(R.scadente(loc, { acum: ACUM, env: CLOUD })).includes('atelier-nord/situatia'));
  const l1 = R.incepe(loc, 'situatia', { acum: ACUM, program: PROGRAM, env: CLOUD });
  const i1 = R.incheie(loc, 'situatia', { rezultat: 'reusita', rezumat: 'emailurile citite', acum: ACUM });
  assert.strictEqual(cazurile().length, 1);
  // pasul 2 cere calculator: cloudul îl amână, numind-o pe Ana; calculatorul Ilincăi nu-l vede; al Anei îl ia
  const st = (x) => x.rulari.filter((y) => y.stafeta).map((y) => y.activitate);
  const c2 = R.scadente(loc, { acum: ACUM, env: CLOUD });
  assert.deepStrictEqual(st(c2), []);
  assert.ok(c2.amanate.some((y) => y.stafeta && y.activitate === 'erp-pas' && y.motiv === 'așteaptă calculatorul lui ana, gazda agentului: cere citeste-erp'));
  assert.ok(!R.scadente(personal, { acum: ACUM, env: DESKTOP }).amanate.concat(R.scadente(personal, { acum: ACUM, env: DESKTOP }).rulari).some((y) => y.activitate === 'erp-pas'));
  const an = peCalculatorulLui('ana', () => R.scadente(personal, { acum: ACUM, env: DESKTOP }));
  assert.deepStrictEqual(st(an), ['erp-pas']);
  peCalculatorulLui('ana', () => {
    R.incepe(loc, 'situatia', { acum: ACUM, program: PROGRAM, env: DESKTOP, task: i1.urmator });
    return R.incheie(loc, 'situatia', { rezultat: 'reusita', rezumat: 'cifrele din ERP, în task', acum: ACUM, task: i1.urmator });
  });
  // pasul 3 nu cere calculator: înapoi în cloud; calculatorul Anei nu-l mai ia
  const t3 = taskuri.toate(loc).find((T) => T.caz === l1.caz && T.activitate === 'raport');
  assert.ok(t3 && t3.responsabil === 'rol:financiar');
  assert.deepStrictEqual(st(peCalculatorulLui('ana', () => R.scadente(personal, { acum: ACUM, env: DESKTOP }))), []);
  assert.deepStrictEqual(st(R.scadente(loc, { acum: ACUM, env: CLOUD })), ['raport']);
  R.incepe(loc, 'situatia', { acum: ACUM, program: PROGRAM, env: CLOUD, task: t3.id });
  const i3 = R.incheie(loc, 'situatia', { rezultat: 'reusita', rezumat: 'raportul scris', acum: ACUM, task: t3.id });
  assert.strictEqual(i3.cazInchis, true);
  assert.strictEqual(cazurile().length, 1, 'un singur caz, deschis o dată');
});

test('un proces cu pași ai doi agenți cu gazde diferite: fiecare pas la gazda lui, nimic la „De lămurit”', () => {
  const { loc } = atelier();
  const p = M.proces(loc, 'mixt');
  assert.strictEqual(R.omulActivitatii(loc, p, act(loc, 'mixt', 'mixt-a')), 'ana');
  assert.strictEqual(R.omulActivitatii(loc, p, act(loc, 'mixt', 'mixt-b')), 'ilinca');
  assert.ok(R.alCeasului(loc, p, act(loc, 'mixt', 'mixt-a'), 'ana', DESKTOP) && !R.alCeasului(loc, p, act(loc, 'mixt', 'mixt-a'), 'ilinca', DESKTOP));
  assert.ok(R.alCeasului(loc, p, act(loc, 'mixt', 'mixt-b'), 'ilinca', DESKTOP) && !R.alCeasului(loc, p, act(loc, 'mixt', 'mixt-b'), 'ana', DESKTOP));
  const x = (a) => R.undeRuleazaActivitatile(loc).find((y) => y.proces === 'mixt' && y.activitate === a);
  assert.strictEqual(R.undeRuleazaText(loc, x('mixt-a')), 'pe calculatorul lui ana, gazda agentului (cere citeste-erp)');
  assert.strictEqual(R.undeRuleazaText(loc, x('mixt-b')), 'pe calculatorul administratorului agenților, ilinca (cere WhatsApp personal)');
  assert.ok(!/De lămurit \(proces:mixt\)/.test(verifica(loc)));
});

test('`gazda: <om>` scris pe proces are același înțeles: doar ce cere calculator merge la el', () => {
  const { loc, personal, peCalculatorulLui } = atelier({ gazdaFinanciar: null });
  fs.writeFileSync(path.join(loc, 'operational/procese/oferte/proces.md'), proces('oferte', ['oferte'], 'tudor'));
  fs.writeFileSync(path.join(loc, 'operational/procese/erp/proces.md'), proces('erp', ['erp'], 'tudor'));
  // „oferte” nu cere calculator: a cloudului, nu a lui Tudor; „erp” cere: a lui Tudor
  assert.ok(refs(R.scadente(loc, { acum: ACUM, env: CLOUD })).includes('atelier-nord/oferte'));
  const tu = peCalculatorulLui('tudor', () => R.scadente(personal, { acum: ACUM, env: DESKTOP }));
  assert.deepStrictEqual(refs(tu).filter((y) => /\/(oferte|erp)$/.test(y)), ['atelier-nord/erp']);
  assert.strictEqual(motivul(R.scadente(loc, { acum: ACUM, env: CLOUD }), 'atelier-nord/erp'), 'așteaptă calculatorul lui tudor, gazda procesului: cere citeste-erp');
  const x = R.undeRuleazaActivitatile(loc).find((y) => y.proces === 'erp');
  assert.strictEqual(R.undeRuleazaText(loc, x), 'pe calculatorul lui tudor, gazda procesului (cere citeste-erp)');
});

test('`ceas.js cloud`: conectorii de cont ai agentului Anei intră în programare; „De spus omului” numește pașii de pe calculatorul ei', () => {
  const { loc } = atelier();
  const o = require('../ceas').pregatireCloud(loc);
  assert.ok(o.programare.conectori.some((c) => c.activitati.includes('zilnic/zilnic')), 'Gmail-ul agentului financiar intră în programarea din cloud');
  assert.ok(!o.programare.conectori.some((c) => c.activitati.includes('erp/erp')));
  assert.ok(o.deSpus.some((t) => /„erp”, „mixt-a” cer calculator și rulează pe calculatorul lui ana, gazda agentului, cât e pornit, cu conectorii lui ana; nu sunt ai acestei programări/.test(t)), o.deSpus.join('\n'));
  assert.ok(o.deSpus.some((t) => /afară de pașii agenților cu altă gazdă/.test(t)));
});

// ---------- `model.js verifica` ----------

test('verifica: gazda care nu e membru al organizației e greșeală; gazda în fișa unui rol din locul personal, la fel', () => {
  const { loc, personal } = atelier({ gazdaFinanciar: 'mihai' });
  assert.ok(M.verifica(loc).includes('roluri/financiar/fisa.md: gazda „mihai” nu e un om al organizației (membri.yaml)'), M.verifica(loc).join('\n'));
  fs.writeFileSync(path.join(loc, 'roluri/financiar/fisa.md'), fisa('financiar', 'ana', 'ana'));
  assert.ok(!M.verifica(loc).some((m) => /gazda/.test(m)));
  scrie(personal, { 'roluri/personal-asistent/fisa.md': fisa('personal-asistent', 'ilinca', 'ilinca') });
  assert.ok(M.verifica(personal).includes('roluri/personal-asistent/fisa.md: gazda: în locul personal gazda e omul locului; scoate rândul „gazda:”'), M.verifica(personal).join('\n'));
  // și nu se ia în seamă acolo
  assert.strictEqual(M.gazdaRolului(personal, 'personal-asistent'), null);
});

// ---------- Contractul și aplicația ----------

test('contractul: rolul are `gazda`, doar când e scrisă în fișă; pagina rolului spune „Ce cere calculator rulează la Ana Pop, gazda agentului.”', () => {
  const { loc } = atelier();
  const s = require('../nucleu/contract').instantaneu(loc);
  const rol = (id) => s.elemente.find((e) => e.cheie === `rol:${id}`);
  assert.strictEqual(rol('financiar').campuri.gazda, 'ana');
  assert.strictEqual(rol('vanzari').campuri.gazda, null);
  assert.deepStrictEqual(require('../contract/verifica').verificaElement(rol('financiar')), []);
  const L = require('../interfete/baza/pagina/logica');
  const idx = L.indexeaza(s);
  assert.strictEqual(L.gazdaRolului(idx, idx.element('rol:financiar')), 'Ce cere calculator rulează la Ana Pop, gazda agentului.');
  assert.strictEqual(L.gazdaRolului(idx, idx.element('rol:vanzari')), '');
});

// ---------- Compatibilitatea ----------

test('S186: o organizație fără niciun `gazda` de om se poartă exact ca înainte; locul personal, neschimbat', () => {
  const { loc, personal, peCalculatorulLui } = atelier({ gazdaFinanciar: null });
  for (const p of M.procese(loc)) {
    assert.strictEqual(R.omulProcesului(loc, p), 'ilinca', p.id);
    for (const id of p.activitati) assert.strictEqual(R.omulActivitatii(loc, p, act(loc, p.id, id)), 'ilinca', `${p.id}/${id}`);
  }
  assert.ok(R.undeRuleazaActivitatile(loc).every((x) => x.gazda === null));
  const tv = verifica(loc);
  assert.ok(!/gazda (agentului|procesului)|De lămurit \(proces:/.test(tv), tv);
  // în cloud: ce nu cere calculator rulează; ce cere, „așteaptă calculatorul: cere …”, fără nume, ca înainte
  const c = R.scadente(loc, { acum: ACUM, env: CLOUD });
  assert.deepStrictEqual(refs(c), ['atelier-nord/oferte', 'atelier-nord/zilnic']);
  assert.strictEqual(motivul(c, 'atelier-nord/erp'), 'așteaptă calculatorul: cere citeste-erp');
  // pe calculatorul Ilincăi, ce cere calculator; pe al Anei, nimic
  assert.deepStrictEqual(refs(R.scadente(personal, { acum: ACUM, env: DESKTOP })), ['atelier-nord/erp', 'atelier-nord/mixt']);
  assert.deepStrictEqual(refs(peCalculatorulLui('ana', () => R.scadente(personal, { acum: ACUM, env: DESKTOP }))), []);
  const s = require('../nucleu/contract').instantaneu(loc);
  assert.ok(s.elemente.filter((e) => e.tip === 'rol').every((e) => e.campuri.gazda === null));
  // locul personal: gazda e omul locului, ca înainte
  scrie(personal, {
    'roluri/personal-asistent/fisa.md': fisa('personal-asistent', 'ilinca'),
    'operational/procese/pagina/proces.md': proces('pagina', ['pagina']),
    'operational/procese/pagina/activitati/pagina.md': activitate('pagina', 'personal-asistent', ['citeste-erp']),
  });
  const pp = M.proces(personal, 'pagina');
  assert.strictEqual(R.omulActivitatii(personal, pp, act(personal, 'pagina', 'pagina')), R.omulProcesului(personal, pp));
  assert.deepStrictEqual(M.gazdaActivitatii(personal, act(personal, 'pagina', 'pagina')), { gazda: 'organizatie', din: 'organizatie' });
  const x = R.undeRuleazaActivitatile(personal).find((y) => y.proces === 'pagina');
  assert.deepStrictEqual([x.unde, x.gazda, x.gazdaDin], ['calculator', null, undefined]);
});
