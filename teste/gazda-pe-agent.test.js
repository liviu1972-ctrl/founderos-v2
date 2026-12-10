'use strict';
// Gazda pe agent (hotărârea lui Liviu, 10 dec.; §3, §7, §8 „Gazda și conturile”, §19 133; §17 S184–S186): fișa unui rol
// al organizației poate avea `gazda: <id om>`, omul pe al cărui calculator, cu ale cărui conturi și conectori, rulează
// rutinele agentului. Gazda unui proces: omul scris pe el, altfel gazda rolurilor activităților lui autonome (când e
// aceeași), altfel organizația. Organizația inventată „Atelierul Nord”: Ilinca Marin e administratorul agenților, Ana
// Pop e la financiar (gazda agentului financiar), Tudor Pavel la vânzări.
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

const CLOUD = { FOUNDEROS_CALCULATOR: 'cloud' };
const DESKTOP = { FOUNDEROS_CALCULATOR: 'desktop' };
const GIT = ['-c', 'user.name=Proba', '-c', 'user.email=proba@exemplu.test', '-c', 'commit.gpgsign=false'];
const git = (cwd, ...a) => execFileSync('git', [...GIT, ...a], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
// Miercuri, 11 nov. 2026, 5:30, în fereastra „noaptea”
const ACUM = new Date(2026, 10, 11, 5, 30);
const IERI = new Date(2026, 10, 1).toISOString();

function scrie(dir, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}
const activitate = (id, rol, unelte = ['citeste-email']) => `---\nid: ${id}\ntitlu: "${id}"\nrol: ${rol}\nfel_de_lucru: autonom\nunelte_permise: [${unelte.join(', ')}]\n---\n\n## Procedura\n\nNimic în afară.\n`;
const proces = (id, activitati, gazda = 'organizatie') => `---\nid: ${id}\ntitlu: "${id}"\nstare: activ\ncreat_la: ${IERI}\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  fereastra: noaptea\ngazda: ${gazda}\nactivitati: [${activitati.join(', ')}]\n---\n`;
const fisa = (id, titular, gazda = null) => `---\nid: ${id}\nfunctie: "${id}"\ntitular: ${titular}\n${gazda ? `gazda: ${gazda}\n` : ''}---\n`;
const MEMBRI = 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n  - id: ana\n    nume: Ana Pop\n    nivel: standard\n  - id: tudor\n    nume: Tudor Pavel\n    nivel: standard\n';

// Atelierul Nord: „situatia” (agentul financiar), „oferte” (agentul de vânzări) și „mixt” (amândoi). `gazdaFinanciar`:
// rândul din fișa financiarului; `cloud`: comutatorul. Locul personal al omului de la acest calculator, alături.
function atelier({ gazdaFinanciar = 'ana', cloud = 'da' } = {}) {
  const r = temp('fos-gazda-');
  const loc = path.join(r, 'organizatii', 'atelier-nord');
  scrie(loc, {
    'loc.yaml': `id: atelier-nord\nnume: "Atelierul Nord"\nfel: organizatie\nadmin_agenti: ilinca\n${cloud ? `ceas_in_cloud: ${cloud}\n` : ''}`,
    'membri.yaml': MEMBRI,
    'roluri/financiar/fisa.md': fisa('financiar', 'ana', gazdaFinanciar),
    'roluri/vanzari/fisa.md': fisa('vanzari', 'tudor'),
    'operational/procese/situatia/proces.md': proces('situatia', ['situatia']),
    'operational/procese/situatia/activitati/situatia.md': activitate('situatia', 'financiar'),
    'operational/procese/oferte/proces.md': proces('oferte', ['oferte']),
    'operational/procese/oferte/activitati/oferte.md': activitate('oferte', 'vanzari'),
    'operational/procese/mixt/proces.md': proces('mixt', ['mixt-a', 'mixt-b']),
    'operational/procese/mixt/activitati/mixt-a.md': activitate('mixt-a', 'financiar'),
    'operational/procese/mixt/activitati/mixt-b.md': activitate('mixt-b', 'vanzari'),
  });
  git(loc, 'init', '-q', '-b', 'main');
  const personal = path.join(r, 'personal');
  scrie(personal, { 'loc.yaml': 'id: personal\nfel: personal\ncalculator_ceas: desktop\n', 'membri.yaml': 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n' });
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
const verifica = (loc) => { try { return execFileSync(process.execPath, [path.join(PROGRAM, 'model.js'), 'verifica', '--loc', loc], { encoding: 'utf8' }); } catch (e) { return String(e.stdout); } };

// ---------- Rezolvarea gazdei (funcție care transformă date) ----------

test('gazda procesului: omul scris pe proces, altfel gazda agentului, altfel organizația; gazde diferite → organizația, „de lămurit”', () => {
  const { loc } = atelier();
  const g = (id) => M.gazdaProcesului(loc, M.proces(loc, id));
  assert.strictEqual(M.gazdaRolului(loc, 'financiar'), 'ana');
  assert.strictEqual(M.gazdaRolului(loc, 'vanzari'), null);
  assert.deepStrictEqual(g('situatia'), { gazda: 'ana', din: 'rol', diferite: null });
  assert.deepStrictEqual(g('oferte'), { gazda: 'organizatie', din: 'organizatie', diferite: null });
  assert.deepStrictEqual(g('mixt'), { gazda: 'organizatie', din: 'organizatie', diferite: [{ rol: 'financiar', gazda: 'ana' }, { rol: 'vanzari', gazda: 'organizatie' }] });
  // un om scris pe proces are întâietate (și rezolvă „de lămurit”)
  fs.writeFileSync(path.join(loc, 'operational/procese/mixt/proces.md'), proces('mixt', ['mixt-a', 'mixt-b'], 'tudor'));
  assert.deepStrictEqual(g('mixt'), { gazda: 'tudor', din: 'proces', diferite: null });
  assert.deepStrictEqual(M.gazdeDeLamurit(loc), []);
  // gazda egală cu administratorul agenților înseamnă organizația
  fs.writeFileSync(path.join(loc, 'roluri/financiar/fisa.md'), fisa('financiar', 'ana', 'ilinca'));
  assert.deepStrictEqual(g('situatia'), { gazda: 'organizatie', din: 'organizatie', diferite: null });
  // nu se ia din titular: titularul financiarului e Ana, dar fără rândul `gazda` agentul rulează la organizație
  fs.writeFileSync(path.join(loc, 'roluri/financiar/fisa.md'), fisa('financiar', 'ana'));
  assert.deepStrictEqual(g('situatia'), { gazda: 'organizatie', din: 'organizatie', diferite: null });
  assert.strictEqual(R.omulProcesului(loc, M.proces(loc, 'situatia')), 'ilinca');
});

test('gazde diferite: `model.js verifica` o spune la „De lămurit”, cu ce e de făcut; procesul rulează la organizație', () => {
  const { loc } = atelier();
  const d = M.gazdeDeLamurit(loc);
  assert.deepStrictEqual(d.map((x) => x.element), ['proces:mixt']);
  assert.match(d[0].intrebare, /rolul „financiar”, la ana; rolul „vanzari”, la organizație/);
  assert.match(d[0].intrebare, /Scrie gazda pe proces \(gazda: <id om>/);
  assert.match(verifica(loc), /De lămurit \(proces:mixt\): Activitățile autonome ale procesului țin de roluri cu gazde diferite/);
  assert.strictEqual(R.omulProcesului(loc, M.proces(loc, 'mixt')), 'ilinca');
});

// ---------- Ceasul: cine ia procesul ----------

test('S184: rutina agentului cu gazda Ana nu e a cloudului organizației, nici a calculatorului Ilincăi; o ia calculatorul Anei', () => {
  const { loc, personal, peCalculatorulLui } = atelier();
  // în cloud (ceasul organizației, în contul Ilincăi): „oferte” și „mixt” da, „situatia” nu
  assert.deepStrictEqual(refs(R.scadente(loc, { acum: ACUM, env: CLOUD })).filter((x) => x.endsWith('/situatia')), []);
  assert.ok(refs(R.scadente(loc, { acum: ACUM, env: CLOUD })).includes('atelier-nord/oferte'));
  // pe calculatorul Ilincăi (ceasul în cloud pornit): nimic din „situatia”, nici amânat ca „rulează în cloud”
  const il = R.scadente(personal, { acum: ACUM, env: DESKTOP });
  assert.ok(!refs(il).includes('atelier-nord/situatia'));
  assert.ok(!il.amanate.some((x) => x.ref === 'atelier-nord/situatia'));
  // pe calculatorul Anei: o rulează, întreagă
  const an = peCalculatorulLui('ana', () => R.scadente(personal, { acum: ACUM, env: DESKTOP }));
  assert.deepStrictEqual(refs(an), ['atelier-nord/situatia']);
  // fără ceasul în cloud, la fel: calculatorul Ilincăi nu o ia, al Anei da
  fs.writeFileSync(path.join(loc, 'loc.yaml'), 'id: atelier-nord\nnume: "Atelierul Nord"\nfel: organizatie\nadmin_agenti: ilinca\n');
  assert.ok(!refs(R.scadente(personal, { acum: ACUM, env: DESKTOP })).includes('atelier-nord/situatia'));
  assert.ok(refs(peCalculatorulLui('ana', () => R.scadente(personal, { acum: ACUM, env: DESKTOP }))).includes('atelier-nord/situatia'));
  // pornită de mână de altcineva decât gazda: refuzată, cu gazda ei
  assert.throws(() => R.incepe(loc, 'situatia', { acum: ACUM, program: PROGRAM, env: DESKTOP }), /are gazda „ana”: îl rulează ceasul ei/);
});

test('S185: „Unde rulează”, `ceas.js cloud` și Legăturile spun la fel: pe calculatorul Anei, gazda agentului; conectorii ei nu se cer în cloud', () => {
  const { loc } = atelier();
  const x = R.undeRuleazaActivitatile(loc).find((y) => y.proces === 'situatia');
  assert.deepStrictEqual([x.unde, x.gazda, x.gazdaDin, x.cere], ['calculator', 'ana', 'rol', []]);
  assert.strictEqual(R.undeRuleazaText(loc, x), 'pe calculatorul lui ana, gazda agentului (cloudul organizației nu-l ia)');
  assert.match(verifica(loc), /situatia\.md: pe calculatorul lui ana, gazda agentului/);
  const o = require('../ceas').pregatireCloud(loc);
  assert.ok(!o.programare.conectori.some((c) => c.activitati.includes('situatia/situatia')), 'Gmail-ul agentului financiar nu intră în programarea din cloud');
  assert.ok(o.programare.conectori.some((c) => c.activitati.includes('oferte/oferte')));
  assert.ok(o.deSpus.some((t) => /„situatia” rulează pe calculatorul lui ana, gazda lui, cu contul și conectorii lui ana/.test(t)), o.deSpus.join('\n'));
  // Legăturile: ce cere calculator, din aceeași funcție (rutina Anei nu cere un conector de calculator)
  assert.deepStrictEqual(require('../nucleu/starea-legaturilor').asteaptaCalculatorul(loc, { acum: ACUM.getTime() }).filter((y) => y.proces === 'situatia'), []);
  // fără ceasul în cloud, rândul gazdei tot se spune (rulează pe alt calculator decât al administratorului)
  fs.writeFileSync(path.join(loc, 'loc.yaml'), 'id: atelier-nord\nnume: "Atelierul Nord"\nfel: organizatie\nadmin_agenti: ilinca\n');
  const t = verifica(loc);
  assert.match(t, /Unde rulează: .*situatia\.md: pe calculatorul lui ana, gazda agentului/);
  assert.ok(!/Unde rulează: .*oferte\.md/.test(t), 'restul, ca înainte: fără rânduri');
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

test('contractul: rolul are `gazda`, doar când e scrisă în fișă; pagina rolului spune „Rulează la Ana Pop, gazda agentului.”', () => {
  const { loc } = atelier();
  const s = require('../nucleu/contract').instantaneu(loc);
  const rol = (id) => s.elemente.find((e) => e.cheie === `rol:${id}`);
  assert.strictEqual(rol('financiar').campuri.gazda, 'ana');
  assert.strictEqual(rol('vanzari').campuri.gazda, null);
  assert.deepStrictEqual(require('../contract/verifica').verificaElement(rol('financiar')), []);
  const L = require('../interfete/baza/pagina/logica');
  const idx = L.indexeaza(s);
  assert.strictEqual(L.gazdaRolului(idx, idx.element('rol:financiar')), 'Rulează la Ana Pop, gazda agentului.');
  assert.strictEqual(L.gazdaRolului(idx, idx.element('rol:vanzari')), '');
});

// ---------- Compatibilitatea ----------

test('S186: o organizație fără niciun `gazda` în fișe se poartă exact ca înainte', () => {
  const { loc, personal, peCalculatorulLui } = atelier({ gazdaFinanciar: null });
  for (const p of M.procese(loc)) {
    assert.deepStrictEqual(M.gazdaProcesului(loc, p), { gazda: 'organizatie', din: 'organizatie', diferite: null }, p.id);
    assert.strictEqual(R.omulProcesului(loc, p), 'ilinca', p.id);
  }
  assert.deepStrictEqual(M.gazdeDeLamurit(loc), []);
  assert.ok(R.undeRuleazaActivitatile(loc).every((x) => x.gazda === null && x.unde === 'cloud'));
  assert.deepStrictEqual(refs(R.scadente(loc, { acum: ACUM, env: CLOUD })).length, 2, 'plafonul pe bătaie: două din trei, ca înainte');
  // pe calculatorul Ilincăi, cu cloudul pornit, totul e al cloudului; pe al Anei, nimic
  assert.deepStrictEqual(refs(R.scadente(personal, { acum: ACUM, env: DESKTOP })), []);
  assert.deepStrictEqual(refs(peCalculatorulLui('ana', () => R.scadente(personal, { acum: ACUM, env: DESKTOP }))), []);
  const s = require('../nucleu/contract').instantaneu(loc);
  assert.ok(s.elemente.filter((e) => e.tip === 'rol').every((e) => e.campuri.gazda === null));
});
