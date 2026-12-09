'use strict';
// Ceasul în cloud, ce vede omul (arhitectura §8a punctul 14; §8, „Ceasul în cloud”): în Legături, locurile omului cu
// comutatorul lor, ultima bătaie din cloud (`memorie/ceas-cloud.md`), „a tăcut” după 26 de ore, „încă n-a bătut” fără
// fișier, ce așteaptă calculatorul (același calcul ca al ceasului din cloud) și oprirea din aplicație.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

process.env.FOUNDEROS_CLAUDE_HOME = temp('fos-cl-leg-claude-');
const L = require('../nucleu/starea-legaturilor');

const GIT = ['-c', 'user.name=Proba', '-c', 'user.email=proba@exemplu.test', '-c', 'commit.gpgsign=false'];
const git = (cwd, ...a) => execFileSync('git', [...GIT, ...a], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
function scrie(dir, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}
const activitate = (id, unelte) => `---\nid: ${id}\ntitlu: "${id}"\nrol: observator\nfel_de_lucru: autonom\nunelte_permise: [${unelte.join(', ')}]\n---\n\n## Procedura\n\nNimic în afară.\n`;
const proces = (id) => `---\nid: ${id}\ntitlu: "${id}"\nstare: activ\ncreat_la: ${new Date(2026, 10, 1).toISOString()}\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  fereastra: noaptea\ngazda: organizatie\nactivitati: [${id}]\n---\n`;

// Miercuri, 11 nov. 2026, 5:30, în fereastra „noaptea”
const ACUM = new Date(2026, 10, 11, 5, 30).getTime();
const ENV = { ...process.env, FOUNDEROS_CALCULATOR: 'desktop', FOUNDEROS_OM: 'ilinca' };
const ORA = 60 * 60 * 1000;

// Ilinca Marin: locul personal (calculatorul „desktop”, cu o bătaie a frânei acum 20 de minute) și organizația Delta, cu
// „observa” (Gmail-ul contului) și, la `whatsapp`, „grupuri” (WhatsApp, care cere calculator). Plus „Sigma”, fără Ilinca.
function radacina({ cloud = null, whatsapp = false, bataiCloud = null, ales = 'desktop' } = {}) {
  const r = temp('fos-cl-leg-');
  const personal = path.join(r, 'personal');
  scrie(personal, {
    'loc.yaml': `id: personal\nnume: "Ilinca Marin"\nfel: personal\nadmin_agenti: ilinca\n${ales ? `calculator_ceas: ${ales}\n` : ''}`,
    'membri.yaml': 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n',
  });
  git(personal, 'init', '-q', '-b', 'main');
  fs.appendFileSync(path.join(personal, '.git', 'founderos-batai.ndjson'), `${JSON.stringify({ ts: new Date(ACUM - 20 * 60000).toISOString(), comanda: 'scadente', origine: 'frana', mod: 'auto', rulari: 0 })}\n`);
  const delta = path.join(r, 'organizatii', 'delta');
  scrie(delta, {
    'loc.yaml': `id: delta\nnume: "Delta"\nfel: organizatie\nadmin_agenti: ilinca\n${cloud ? `ceas_in_cloud: ${cloud}\n` : ''}`,
    'membri.yaml': 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n',
    'roluri/observator/fisa.md': '---\nid: observator\ntitular: ilinca\n---\n',
    'operational/procese/observa/proces.md': proces('observa'),
    'operational/procese/observa/activitati/observa.md': activitate('observa', ['citire-fisiere', 'citeste-email']),
    ...(whatsapp ? {
      'operational/procese/grupuri/proces.md': proces('grupuri'),
      'operational/procese/grupuri/activitati/grupuri.md': activitate('grupuri', ['citeste-whatsapp']),
    } : {}),
    ...(bataiCloud ? { 'memorie/ceas-cloud.md': `# Bătăile ceasului din cloud\n\n${bataiCloud.map((t) => `- ${new Date(t).toISOString()}`).join('\n')}\n` } : {}),
  });
  git(delta, 'init', '-q', '-b', 'main');
  git(delta, 'add', '-A');
  git(delta, 'commit', '-q', '-m', 'Delta');
  scrie(path.join(r, 'organizatii', 'sigma'), { 'loc.yaml': 'id: sigma\nnume: "Sigma"\nfel: organizatie\n', 'membri.yaml': 'membri:\n  - id: matei\n    nume: Matei\n' });
  return { r, personal, delta };
}
const ceasul = (o, loc) => L.stare(loc || o.personal, { env: ENV, acum: ACUM, om: 'ilinca' }).programul.find((x) => x.fel === 'ceas');

test('doar pe calculator: locurile omului fără cloud, ca înainte; organizația altuia nu apare', () => {
  const o = radacina();
  const c = ceasul(o);
  assert.deepStrictEqual([c.bine, c.aici, c.calcCerut], [true, true, true]);
  assert.deepStrictEqual(c.locuri.map((l) => [l.id, l.nume, l.personal, l.cloud, l.aici]), [['personal', null, true, false, true], ['delta', 'Delta', false, false, false]]);
  // fără om, toate locurile de sub rădăcină
  assert.strictEqual(L.stare(o.personal, { env: ENV, acum: ACUM }).programul[0].locuri.length, 3);
});

test('în cloud: bătaia de azi, fără nimic de calculator; calculatorul nu mai contează pentru Delta', () => {
  const o = radacina({ cloud: 'da', bataiCloud: [ACUM - 30 * ORA, ACUM - 2 * ORA] });
  const c = ceasul(o, o.delta);
  const d = c.locuri.find((l) => l.id === 'delta');
  assert.deepStrictEqual([d.cloud, d.cere, d.ultimaCloud, d.tacut, d.aici, d.asteapta], [true, [], new Date(ACUM - 2 * ORA).toISOString(), false, true, []]);
  assert.strictEqual(c.bine, true);
});

test('în amândouă: ce cere WhatsApp așteaptă calculatorul, cu motivul ceasului din cloud, fără nimic scris', () => {
  const o = radacina({ cloud: 'da', whatsapp: true, bataiCloud: [ACUM - ORA] });
  const inainte = git(o.delta, 'status', '--porcelain');
  const d = ceasul(o).locuri.find((l) => l.id === 'delta');
  assert.strictEqual(d.cere.length, 1);
  assert.match(d.cere[0], /WhatsApp/);
  assert.deepStrictEqual(d.asteapta.map((a) => [a.proces, a.activitate, a.rol]), [['grupuri', 'grupuri', 'observator']]);
  assert.match(d.asteapta[0].motiv, /^așteaptă calculatorul: cere .*WhatsApp/);
  assert.strictEqual(git(o.delta, 'status', '--porcelain'), inainte, 'nicio rulare scrisă, niciun task');
  assert.ok(!fs.existsSync(path.join(o.delta, 'memorie', 'rulari')));
  // fără calculator ales, ce cere WhatsApp nu mai rulează nicăieri: rândul e rău
  const f = radacina({ cloud: 'da', whatsapp: true, bataiCloud: [ACUM - ORA], ales: null });
  assert.strictEqual(ceasul(f).bine, false);
});

test('în amândouă, ștafeta: taskul activității următoare care cere WhatsApp așteaptă și el calculatorul, cu cazul lui', () => {
  const o = radacina({ cloud: 'da', bataiCloud: [ACUM - ORA] });
  scrie(o.delta, {
    'operational/procese/oferta/proces.md': '---\nid: oferta\ntitlu: "Oferta"\nstare: activ\ndeclansator:\n  fel: om\nactivitati: [calcul, redactare, grupuri]\n---\n',
    'operational/procese/oferta/activitati/calcul.md': '---\nid: calcul\ntitlu: "calcul"\nrol: observator\nfel_de_lucru: manual\n---\n',
    'operational/procese/oferta/activitati/redactare.md': activitate('redactare', ['citeste-drive']),
    'operational/procese/oferta/activitati/grupuri.md': activitate('grupuri', ['citeste-whatsapp']),
  });
  const cazuri = require('../nucleu/cazuri');
  const taskuri = require('../nucleu/taskuri');
  const ILINCA = { de: 'om:ilinca' };
  const { task } = cazuri.deschide(o.delta, { proces: 'oferta', titlu: 'Oferta X' }, ILINCA);
  const { urmator } = cazuri.dupaInchidere(o.delta, taskuri.incheie(o.delta, task.id, { versiune: task.versiune, rezultat: 'reusita' }, ILINCA), {}, ILINCA);
  // „redactare” (Drive-ul contului) rulează în cloud: nu așteaptă nimic
  assert.deepStrictEqual(ceasul(o).locuri.find((l) => l.id === 'delta').asteapta, []);
  const { urmator: T3 } = cazuri.dupaInchidere(o.delta, taskuri.incheie(o.delta, urmator.id, { versiune: urmator.versiune, rezultat: 'reusita' }, ILINCA), {}, ILINCA);
  const inainte = git(o.delta, 'status', '--porcelain');
  // același loc, alt moment: rezultatul ținut 5 minute nu acoperă taskul nou
  const d = L.stare(o.personal, { env: ENV, acum: ACUM + 6 * 60000, om: 'ilinca' }).programul[0].locuri.find((l) => l.id === 'delta');
  assert.deepStrictEqual(d.asteapta.map((a) => [a.proces, a.activitate, a.rol, a.motiv, a.stafeta, a.task, a.cazTitlu]),
    [['oferta', 'grupuri', 'observator', 'așteaptă calculatorul: cere WhatsApp personal', true, T3.id, 'Oferta X']]);
  assert.strictEqual(git(o.delta, 'status', '--porcelain'), inainte, 'nimic scris');
});

test('a tăcut: ultimul rând din cloud e mai vechi de 26 de ore → rândul e rău; fără fișier, „încă n-a bătut”, nu „a tăcut”', () => {
  const o = radacina({ cloud: 'da', bataiCloud: [ACUM - 50 * ORA, ACUM - 27 * ORA] });
  const c = ceasul(o);
  const d = c.locuri.find((l) => l.id === 'delta');
  assert.deepStrictEqual([d.tacut, c.bine], [true, false]);
  assert.strictEqual(L.stare(o.personal, { env: ENV, acum: ACUM, om: 'ilinca' }).rele, 1, 'doar ceasul');
  const n = radacina({ cloud: 'da' });
  const dn = ceasul(n).locuri.find((l) => l.id === 'delta');
  assert.deepStrictEqual([dn.ultimaCloud, dn.tacut, ceasul(n).bine], [null, false, true]);
  // comutatorul pe „nu” nu mai spune nimic de cloud, chiar cu un fișier vechi
  const nu = radacina({ cloud: 'nu', bataiCloud: [ACUM - 50 * ORA] });
  assert.deepStrictEqual([ceasul(nu).locuri[1].cloud, ceasul(nu).locuri[1].tacut], [false, undefined]);
});

test('ultima bătaie din cloud: cel mai nou rând bun din `memorie/ceas-cloud.md`, peste rânduri stricate', () => {
  const r = temp('fos-cl-bat-');
  assert.strictEqual(L.ultimaBataieCloud(r), null);
  scrie(r, { 'memorie/ceas-cloud.md': '# Bătăile\n\n- 2026-11-09T03:07:00.000Z\n- nu e o dată\n- 2026-11-10T03:07:12+02:00\ntext\n' });
  assert.strictEqual(L.ultimaBataieCloud(r), '2026-11-10T01:07:12.000Z');
});

test('oprirea din aplicație: comutatorul pe „nu”, comis; un loc străin sau inexistent e refuzat', () => {
  const o = radacina({ cloud: 'da', bataiCloud: [ACUM - ORA] });
  const r = L.opresteCeasulDinCloud(o.personal, 'delta', { om: 'ilinca' });
  assert.deepStrictEqual([r.loc, r.ceas_in_cloud, r.era, r.salvat], ['delta', 'nu', 'da', true]);
  assert.match(fs.readFileSync(path.join(o.delta, 'loc.yaml'), 'utf8'), /^ceas_in_cloud: nu$/m);
  assert.strictEqual(git(o.delta, 'status', '--porcelain'), '');
  assert.match(git(o.delta, 'log', '-1', '--format=%s'), /Ceasul din cloud oprit/);
  assert.strictEqual(ceasul(o).locuri.find((l) => l.id === 'delta').cloud, false);
  assert.throws(() => L.opresteCeasulDinCloud(o.personal, 'sigma', { om: 'ilinca' }), (e) => e.cod === 'interzis');
  assert.throws(() => L.opresteCeasulDinCloud(o.personal, 'nu-exista', { om: 'ilinca' }), (e) => e.cod === 'inexistent');
});

test('oprirea, prin server: `POST /server/legaturi/ceas-cloud` doar oprește; pornirea rămâne a agentului, în chat', async () => {
  const o = radacina({ cloud: 'da', bataiCloud: [ACUM - ORA] });
  const S = require('../nucleu/server-interfata');
  const s = S.creeazaServer({ loc: o.personal, port: 0, om: 'ilinca' });
  const url = await s.porneste();
  try {
    const cheie = /<meta name="founderos-cheie" content="([a-f0-9]{64})">/.exec(await (await fetch(url)).text())[1];
    const post = (corp) => fetch(`${url.replace(/\/$/, '')}/server/legaturi/ceas-cloud`, { method: 'POST', headers: { 'x-cheie': cheie, 'Content-Type': 'application/json' }, body: JSON.stringify(corp) });
    const porneste = await post({ loc: 'delta', cloud: true });
    assert.strictEqual(porneste.status, 400);
    assert.match((await porneste.json()).eroare.mesaj, /îl pornește agentul tău, în chat/);
    assert.strictEqual((await post({ loc: 'sigma', cloud: false })).status, 403);
    assert.strictEqual((await post({ loc: '../x', cloud: false })).status, 400);
    const r = await post({ loc: 'delta', cloud: false });
    assert.strictEqual(r.status, 200);
    assert.deepStrictEqual(await r.json(), { loc: 'delta', ceas_in_cloud: 'nu', era: 'da', salvat: true });
    assert.match(fs.readFileSync(path.join(o.delta, 'loc.yaml'), 'utf8'), /^ceas_in_cloud: nu$/m);
    const leg = await (await fetch(`${url.replace(/\/$/, '')}/server/legaturi`, { headers: { 'x-cheie': cheie } })).json();
    assert.deepStrictEqual(leg.programul[0].locuri.map((l) => [l.id, l.cloud]), [['personal', false], ['delta', false]]);
  } finally { await s.opreste(); }
});
