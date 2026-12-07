'use strict';
// Zona de lucru (§13, tranșa A): aplicația sistemului de lucru de bază, un pachet de interfață cu
// `aplicatie: sistem-de-lucru`, care vine cu programul și se pornește doar unde e declarată, la /zona/ pe același
// server. Scrie doar pe task, caz și cu `observatie.adauga` (verificarea o cere). Și setarea primei pagini a
// aplicației founderOS, scrisă prin server în locul personal (S41 fără agent; setarea, §5).
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
Object.assign(process.env, { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com', FOUNDEROS_OM: 'liviu' });
process.env.FOUNDEROS_STARE = temp('fos-stare-zona-');
const S = require('../nucleu/server-interfata');
const I = require('../nucleu/interfete');
const P = require('../nucleu/pachete');
const { main } = require('../interfata');

const locNou = (cale, nume, fel) => execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), cale, '--nume', nume, '--fel', fel, '--om', 'liviu', '--nume-om', 'Liviu'], { stdio: 'pipe' });
function scrie(baza, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(baza, rel)), { recursive: true });
    fs.writeFileSync(path.join(baza, rel), text);
  }
}
// Brutăria de probă (S41): un proces scris, cu o activitate; locul personal al lui Liviu lângă ea.
function brutaria() {
  const r = temp('fos-zona-');
  const loc = path.join(r, 'organizatii', 'spic');
  locNou(path.join(r, 'personal'), 'Liviu', 'personal');
  locNou(loc, 'Brutăria Spic', 'organizatie');
  scrie(loc, {
    'operational/procese/comenzi/proces.md': '---\nid: comenzi\ntitlu: "Comenzi pentru evenimente"\nmacroproces: flux-de-valoare\ndeclansator:\n  fel: om\nactivitati: [preluare]\n---\n',
    'operational/procese/comenzi/activitati/preluare.md': '---\nid: preluare\ntitlu: "Preluarea comenzii"\nfel_de_lucru: manual\n---\n\n## Pași\n\n- Notează data\n',
  });
  execFileSync('git', ['-C', loc, 'add', '-A']);
  execFileSync('git', ['-C', loc, 'commit', '-qm', 'Procesul comenzilor']);
  return { radacina: r, loc };
}
async function pornit(t, loc) {
  const s = S.creeazaServer({ loc, port: 0 });
  const url = await s.porneste();
  t.after(() => s.opreste());
  const cheieDin = (html) => /<meta name="founderos-cheie" content="([a-f0-9]{64})">/.exec(html)[1];
  const cheie = cheieDin(await (await fetch(url)).text());
  const cere = async (cale, metoda = 'GET', corp) => {
    const r = await fetch(url.replace(/\/$/, '') + cale, { method: metoda, redirect: 'manual', headers: { 'x-cheie': cheie, 'Content-Type': 'application/json' }, body: corp === undefined ? undefined : JSON.stringify(corp) });
    const text = await r.text();
    let json = null;
    try { json = JSON.parse(text); } catch { json = null; }
    return { cod: r.status, json, text, antete: r.headers };
  };
  return { s, url, cheie, cheieDin, cere };
}

test('Zona de lucru vine cu programul, cu aplicatie: sistem-de-lucru, și trece verificarea', () => {
  const z = I.citeste(I.DIR_ZONA);
  assert.deepStrictEqual([z.id, z.aplicatie, z.contract, z.fel], ['zona-de-lucru', 'sistem-de-lucru', '1.18', 'interfata']);
  assert.strictEqual(I.citeste(I.DIR_BAZA).aplicatie, 'founderos');
  assert.deepStrictEqual(P.verifica(I.DIR_ZONA), []);
});

test('verifica: o Zonă de lucru care cheamă altceva decât task, caz și observatie.adauga e prinsă', () => {
  const dir = path.join(temp('fos-zona-pachet-'), 'zona-de-lucru');
  fs.cpSync(I.DIR_ZONA, dir, { recursive: true });
  scrie(dir, { 'pagina/altceva.js': "operatie('proiect.creeaza', {});\noperatie('observatie.inchide', {});\noperatie('task.creeaza', {});\noperatie('caz.deschide', {});\noperatie('observatie.adauga', {});\nconst x = 'nume.prenume';\n" });
  const pb = I.verifica(dir, { instalare: false });
  assert.deepStrictEqual(pb.filter((x) => x.startsWith('pagina/altceva.js')).sort(), [
    'pagina/altceva.js: cheamă „observatie.inchide”: o Zonă de lucru scrie doar pe task, caz și cu „observatie.adauga”',
    'pagina/altceva.js: cheamă „proiect.creeaza”: o Zonă de lucru scrie doar pe task, caz și cu „observatie.adauga”',
  ]);
  scrie(dir, { 'pachet.yaml': fs.readFileSync(path.join(dir, 'pachet.yaml'), 'utf8').replace('aplicatie: sistem-de-lucru', 'aplicatie: crm') });
  assert.ok(I.verifica(dir, { instalare: false }).some((x) => /`aplicatie` e „sistem-de-lucru”/.test(x)));
});

test('S41: instalată, Zona se declară în loc.yaml și se servește la /zona/, cu aceeași cheie; aplicația founderOS o arată la „despre”', async (t) => {
  const { loc } = brutaria();
  // fără declarație: nu e
  let f = await pornit(t, loc);
  assert.strictEqual((await f.cere('/zona/')).cod, 404);
  assert.strictEqual((await f.cere('/server/despre')).json.zona, null);
  await f.s.opreste();
  const iesire = [];
  const log = console.log;
  console.log = (x) => iesire.push(x);
  try { assert.strictEqual(await main(['instaleaza', 'zona-de-lucru', '--loc', loc]), 0); } finally { console.log = log; }
  // versiunea e cea din pachet.yaml al Zonei (1.1.0 din 17 nov.)
  const versiuneZona = /^versiune: (.+)$/m.exec(fs.readFileSync(path.join(__dirname, '..', 'interfete', 'zona-de-lucru', 'pachet.yaml'), 'utf8'))[1].trim();
  assert.ok(iesire.join('\n').includes(`Zona de lucru „Zona de lucru” ${versiuneZona} e declarată în loc.yaml. Se deschide pe același server, la /zona/`));
  assert.match(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8'), /^zona_de_lucru: zona-de-lucru\b/m);
  assert.ok(!fs.existsSync(path.join(loc, 'zona-de-lucru')), 'cea a programului nu se copiază în loc');
  assert.match(execFileSync('git', ['-C', loc, 'log', '-1', '--format=%s'], { encoding: 'utf8' }), /Zona de lucru, pornită/);
  f = await pornit(t, loc);
  const zona = await f.cere('/zona/');
  assert.strictEqual(zona.cod, 200);
  assert.match(zona.text, /<title>Zona de lucru<\/title>/);
  assert.strictEqual(f.cheieDin(zona.text), f.cheie, 'aceeași cheie, același om de la calculator');
  assert.strictEqual(zona.antete.get('content-security-policy'), S.POLITICA);
  assert.strictEqual((await f.cere('/zona')).cod, 302);
  assert.strictEqual((await f.cere('/zona/app.js')).cod, 200);
  // piesele comune ale suitei (35a) se servesc din pachetul Zonei, la fel ca din cel al aplicației founderOS
  for (const rel of ['comun.css', 'comun.js', 'diagrama.js', 'diagrama-vedere.js', 'fonturi/inter-latin.woff2']) {
    const [a, b] = [await f.cere(`/zona/${rel}`), await f.cere(`/${rel}`)];
    assert.deepStrictEqual([a.cod, b.cod, a.text === b.text], [200, 200, true], rel);
  }
  for (const rau of ['/zona/../loc.yaml', '/zona/%2e%2e/loc.yaml', '/zona/..%5cpachet.yaml', '/zona/pachet.yaml']) assert.strictEqual((await f.cere(rau)).cod, 404, rau);
  assert.deepStrictEqual((await f.cere('/server/despre')).json.zona, { id: 'zona-de-lucru', nume: 'Zona de lucru', versiune: versiuneZona, adresa: '/zona/' });
  // aplicația founderOS rămâne la /
  assert.match((await f.cere('/')).text, /<nav class="meniu" id="meniu"/);
  // un caz deschis din Zonă: operațiile sunt aceleași, ale contractului
  const caz = await f.cere('/contract/operatie/caz.deschide', 'POST', { proces: 'comenzi', titlu: 'Nunta Popescu' });
  assert.deepStrictEqual([caz.cod, caz.json.task.campuri.activitate, caz.json.task.responsabil], [200, 'preluare', 'om:liviu']);
  // scoasă, nu mai e
  console.log = () => {};
  try { await main(['scoate', '--zona', '--loc', loc]); } finally { console.log = log; }
  assert.doesNotMatch(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8'), /zona_de_lucru/);
});

test('prima pagină: POST /server/setari o scrie în personal\\setari.yaml; instantaneul o dă la om; o setare necunoscută se refuză', async (t) => {
  const { radacina, loc } = brutaria();
  const f = await pornit(t, loc);
  assert.strictEqual((await f.cere('/contract/instantaneu')).json.om.primaPagina, 'cerere');
  const r = await f.cere('/server/setari', 'POST', { prima_pagina: 'placi' });
  assert.deepStrictEqual([r.cod, r.json], [200, { prima_pagina: 'placi', vedere_proces: 'lista', canal_catre_om: 'primul', ateliere: 'ascunse', recitire: '2-minute', versiune_vazuta: 0, deschidere: 'claude' }]);
  assert.match(fs.readFileSync(path.join(radacina, 'personal', 'setari.yaml'), 'utf8'), /^prima_pagina: placi/m);
  assert.strictEqual((await f.cere('/contract/instantaneu')).json.om.primaPagina, 'placi');
  assert.deepStrictEqual([(await f.cere('/server/setari', 'POST', { prima_pagina: 'tabel' })).cod, (await f.cere('/server/setari', 'POST', { culoare: 'verde' })).json.eroare.camp], [400, 'culoare']);
  assert.strictEqual((await fetch(`${f.url}server/setari`, { method: 'POST', body: '{"prima_pagina":"cerere"}' })).status, 403, 'fără cheia paginii');
});

// Recitirea paginii (2 dec., hotărârea lui Liviu): ritmul ales de om în setări, implicit 2 minute, vine la pagină în
// `/server/despre`; verificarea instalării din instantaneu (zeci de procese git) se reface cel mult o dată la 5 minute,
// după o scriere din pagină și la butonul „Reîmprospătează”; „Activitatea mea” n-o mai face deloc.
test('recitirea paginii: setarea în personal\\setari.yaml, în /server/despre; verificarea instalării ținută minte', async (t) => {
  const { radacina, loc } = brutaria();
  const C = require('../nucleu/contract');
  const real = C.instalarea;
  let verificari = 0;
  C.instalarea = (...a) => { verificari++; return real(...a); };
  t.after(() => { C.instalarea = real; });
  const f = await pornit(t, loc);
  assert.strictEqual((await f.cere('/server/despre')).json.recitire, '2-minute', 'implicit, 2 minute');
  const r = await f.cere('/server/setari', 'POST', { recitire: '5-minute' });
  assert.deepStrictEqual([r.cod, r.json.recitire], [200, '5-minute']);
  assert.match(fs.readFileSync(path.join(radacina, 'personal', 'setari.yaml'), 'utf8'), /^recitire: 5-minute /m);
  assert.strictEqual((await f.cere('/server/despre')).json.recitire, '5-minute');
  const rau = await f.cere('/server/setari', 'POST', { recitire: '30-secunde' });
  assert.deepStrictEqual([rau.cod, rau.json.eroare.camp], [400, 'recitire']);
  // unde se deschide aplicația (7 dec.): lângă chat implicit; „browser” se ține minte; altceva, refuzat
  assert.strictEqual((await f.cere('/server/despre')).json.deschidere, 'claude', 'implicit, lângă chat');
  assert.deepStrictEqual((await f.cere('/server/setari', 'POST', { deschidere: 'browser' })).json.deschidere, 'browser');
  assert.match(fs.readFileSync(path.join(radacina, 'personal', 'setari.yaml'), 'utf8'), /^deschidere: browser /m);
  assert.strictEqual((await f.cere('/server/despre')).json.deschidere, 'browser');
  assert.deepStrictEqual((await f.cere('/server/setari', 'POST', { deschidere: 'chrome' })).json.eroare.camp, 'deschidere');

  // două instantanee la rând: o singură verificare, cu același rezultat
  const a = (await f.cere('/contract/instantaneu')).json;
  const b = (await f.cere('/contract/instantaneu')).json;
  assert.deepStrictEqual([verificari, b.instalare], [1, a.instalare]);
  // recitirea de la ceas n-o reface; butonul („tot=1”) da
  await f.cere('/server/sincronizare', 'POST');
  await f.cere('/contract/instantaneu');
  assert.strictEqual(verificari, 1);
  await f.cere('/server/sincronizare?tot=1', 'POST');
  await f.cere('/contract/instantaneu');
  assert.strictEqual(verificari, 2);
  // o scriere reușită din pagină o reface la instantaneul următor
  const caz = await f.cere('/contract/operatie/caz.deschide', 'POST', { proces: 'comenzi', titlu: 'Nunta Ionescu' });
  assert.strictEqual(caz.cod, 200);
  await f.cere('/contract/instantaneu');
  assert.strictEqual(verificari, 3);
  // „Activitatea mea” citește fiecare loc al omului fără verificarea instalării
  const act = await f.cere('/server/activitate');
  assert.deepStrictEqual([act.cod, verificari], [200, 3]);
});

// Aceeași suită (raportul 35a): piesele comune vin dintr-un singur loc (interfața de bază), iar Zona de lucru are o
// copie întocmai; stilul fiecărei aplicații nu rescrie nimic din cel comun, doar culoarea și piesele ei.
test('piesele comune ale suitei: Zona are copia întocmai; stil.css al fiecărei aplicații nu rescrie un selector din comun.css', () => {
  assert.deepStrictEqual(I.comuneDepartate(), [], 'node interfata.js comune aduce piesele în Zona de lucru');
  // o depărtare se vede: o copie schimbată, într-o Zonă de probă
  const dir = temp('fos-comune-');
  fs.cpSync(I.DIR_ZONA, dir, { recursive: true });
  fs.appendFileSync(path.join(dir, 'pagina', 'comun.js'), '\n// schimbat doar aici\n');
  fs.rmSync(path.join(dir, 'pagina', 'diagrama-vedere.js'));
  assert.deepStrictEqual(I.comuneDepartate(dir), ['pagina/comun.js', 'pagina/diagrama-vedere.js']);
  assert.deepStrictEqual(I.aduComunele(dir), ['pagina/comun.js', 'pagina/diagrama-vedere.js']);
  assert.deepStrictEqual(I.comuneDepartate(dir), []);
  // selectorii: niciunul din comun.css nu e scris din nou în stilul unei aplicații (în afară de culorile din :root,
  // de zi și, din contractul 1.10, de noapte: `:root[data-tema="noapte"]`, unde stătea `@media (prefers-color-scheme)`)
  const selectori = (f) => new Set(fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').match(/[^{}]+(?=\{)/g)
    .map((s) => s.trim()).filter((s) => s && !s.startsWith('@') && !/^(from|to|\d+%)$/.test(s)).flatMap((s) => s.split(',').map((x) => x.trim().replace(/\s+/g, ' '))));
  const comune = selectori(path.join(I.DIR_BAZA, 'pagina', 'comun.css'));
  for (const app of [I.DIR_BAZA, I.DIR_ZONA]) {
    const dubluri = [...selectori(path.join(app, 'pagina', 'stil.css'))].filter((s) => comune.has(s) && s !== ':root' && s !== ':root[data-tema="noapte"]');
    assert.deepStrictEqual(dubluri, [], `${path.basename(app)}/pagina/stil.css rescrie piese comune`);
  }
  // identitatea: Zona are culoarea ei (indigo), founderOS rămâne pe verdele din comun.css
  assert.match(fs.readFileSync(path.join(I.DIR_ZONA, 'pagina', 'stil.css'), 'utf8'), /--accent: #4338ca/);
  assert.doesNotMatch(fs.readFileSync(path.join(I.DIR_BAZA, 'pagina', 'stil.css'), 'utf8'), /--accent:/);
});
