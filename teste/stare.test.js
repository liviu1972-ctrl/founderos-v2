'use strict';
// Starea locului făcută de program (docs/memoria-organizatiei.md §10; pachetul P6): forma ei, marginea, firele
// discuțiilor (14 zile), fără taskuri făcute din fire, starea veche scrisă de mână păstrată, „ale tale” întâi și
// scenariul 8 din §14 (doi oameni în aceeași zi, nicio variantă a stării). Organizația Delta și oamenii ei sunt
// inventați.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const St = require('../nucleu/stare');
const T = require('../nucleu/taskuri');
const J = require('../nucleu/jurnal');
const { MARGINI } = require('../nucleu/trepte');
const { ziLocala } = require('../nucleu/structura');

const OAMENI = [['ilinca', 'Ilinca Marin', 'admin'], ['luciana', 'Luciana Pop', 'membru'], ['andreea', 'Andreea Ionescu', 'membru']];
const zi = (n) => ziLocala(new Date(Date.now() - n * 864e5));
const citeste = (d, rel) => { try { return fs.readFileSync(path.join(d, rel), 'utf8'); } catch { return null; } };

function delta(dir = temp('fos-stare-')) {
  const scrie = (rel, t) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), t); };
  scrie('loc.yaml', 'id: delta\nnume: Delta\nfel: organizatie\nadmin_agenti: ilinca\n');
  scrie('.gitattributes', '* text=auto eol=lf\n');
  scrie('membri.yaml', `membri:\n${OAMENI.map(([id, n, nivel]) => `  - id: ${id}\n    nume: ${n}\n    nivel: ${nivel}\n`).join('')}`);
  scrie('reguli.md', '# Regulile Deltei\n\n- Nicio ofertă fără prețul verificat.\n');
  scrie('roluri/vanzari/fisa.md', '---\nid: vanzari\npersonaj: "Nog"\nfunctie: "Vânzări"\ntitular: luciana\n---\n\n# Nog\n');
  scrie('operational/procese/ofertare/proces.md', '---\nid: ofertare\ntitlu: "Ofertare"\nstare: activ\nresponsabil: rol:vanzari\nactivitati: [calcul-pret]\n---\n');
  scrie('operational/procese/ofertare/activitati/calcul-pret.md', '---\nid: calcul-pret\ntitlu: "Calculul prețului"\nrol: vanzari\nfel_de_lucru: asistat\n---\n');
  fs.mkdirSync(path.join(dir, 'taskuri'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'jurnal-operational'), { recursive: true });
  return { d: dir, scrie };
}
const OM = (om) => ({ de: `om:${om}` });

test('forma stării: taskurile la cine, cazurile, observațiile (de discutat întâi), rularea căzută, ultimul somn, firele; nu se scrie de mână', () => {
  const { d, scrie } = delta();
  T.creeaza(d, { titlu: 'Oferta Lumina', responsabil: 'om:luciana', termen: zi(-3) }, OM('ilinca'));
  T.creeaza(d, { titlu: 'Factura Atlas', responsabil: 'rol:vanzari' }, OM('ilinca'));
  T.creeaza(d, { titlu: 'Inventarul', responsabil: 'om:andreea' }, OM('ilinca'));
  const inchis = T.creeaza(d, { titlu: 'Închis deja', responsabil: 'om:andreea' }, OM('ilinca'));
  T.incheie(d, inchis.id, { versiune: inchis.versiune, rezultat: 'reusita' }, OM('andreea'));
  scrie(`operational/cazuri/${zi(1).slice(0, 4)}/ofertare-${zi(1)}.md`, `---\ntip: caz\nid: ofertare-${zi(1)}\nproces: ofertare\ntitlu: "Oferta pentru Lumina"\nstare: deschis\ndeschis_de: om:luciana\ndeschis_la: ${zi(1)}T09:00:00Z\n---\n`);
  J.adauga(d, { text: 'Prețul vine târziu de la furnizor.', subiect: 'pretul tarziu' }, OM('andreea'));
  const o = J.adauga(d, { text: 'Două vorbe despre termenul de plată.', subiect: 'termenul de plata', despre: 'proces:ofertare', vorbe: [{ om: 'luciana', text: '30 de zile' }, { om: 'andreea', text: '15 zile' }], alegeri: ['rămâne ce a spus Luciana', 'rămâne ce a spus Andreea'] }, { de: 'sistem' });
  J.deDiscutat(d, o.id, OM('ilinca'));
  scrie(`memorie/rulari/${zi(0).slice(0, 7)}.md`, `# Rulările ceasului\n\n- ${new Date(Date.now() - 3600e3).toISOString()} · seara · esuata · conexiunea a căzut\n`);
  scrie(`memorie/somn/${zi(0)}.md`, `# Somnul din ${zi(0)}\n\n## organizatie · 01:10, lotul 1\n\n- **adaugă** \`n-ab12\` pe pagina „clienti”: Lumina plătește la 30 de zile.\n  - spus de om · discuția \`memorie/conversatii/x.md\` · vorbele: „30 de zile”\n- **de anunțat** \`om:andreea\`: vorba ta despre plată a rămas a Lucianei\n`);
  scrie(`memorie/sesiuni/${zi(2)}-oferta-lumina.md`, '# Oferta Lumina\n\nAm calculat prețul.\n\n**De unde se continuă:** aștept confirmarea furnizorului, apoi trimit oferta.\n');
  scrie(`memorie/sesiuni/${zi(1)}-inventar.md`, '# Inventar\n\n## De unde se continuă\n\n- numărăm raftul B\n- Ce a rămas: nimic\n\nUn paragraf după, care nu e fir.\n');
  scrie(`memorie/sesiuni/${zi(1)}-nimic.md`, '---\nconversatia: memorie/conversatii/y.md\nscrisa_de: somn\n---\n# Nimic\n\n- Ce s-a făcut: am vorbit.\n- Ce a rămas: nimic deschis.\n');
  const taskuriInainte = T.toate(d).length;

  const r = St.refa(d);
  assert.strictEqual(r.scrisa, true);
  const t = citeste(d, 'memorie/stare.md');
  assert.ok(t.length <= MARGINI.stare, `starea are ${t.length} caractere`);
  assert.match(t, /^# Starea locului „Delta”\n\nStarea o face programul, [^\n]*nu se scrie de mână\. Ale tale le spune pornirea sesiunii\.\n/);
  assert.match(t, /## Taskurile deschise: 3\n\n- Andreea Ionescu \(1\): „Inventarul”\n- Luciana Pop \(1\): „Oferta Lumina”, până pe \d{4}-\d{2}-\d{2}\n- Nog \(Vânzări\) \(1\): „Factura Atlas”\n/);
  assert.doesNotMatch(t, /Închis deja/);
  assert.match(t, /## Cazurile în lucru: 1\n\n- `ofertare`: „Oferta pentru Lumina”, din /);
  assert.match(t, /## Observațiile care așteaptă: 2, de discutat 1\n\n- de discutat: „termenul de plata” \(proces:ofertare\), la Luciana Pop, cu 2 alegeri\n- nouă: „pretul tarziu”, la Ilinca Marin\n/);
  assert.match(t, /## Rulările căzute\n\n- `seara` a căzut \(\d{4}-\d{2}-\d{2}\): conexiunea a căzut\n/);
  assert.match(t, new RegExp(`## Ultimul somn\\n\\n- ${zi(0)}: un lucru notat \\(\`consolidare\\.js invatat\`; le spui omului când le cere\\); de anunțat: Andreea Ionescu\\n`));
  assert.match(t, /## Firele deschise ale discuțiilor\n\n- „numărăm raftul B”, `memorie\/sesiuni\/[\d-]+-inventar\.md`\n- „aștept confirmarea furnizorului, apoi trimit oferta\.”, `memorie\/sesiuni\/[\d-]+-oferta-lumina\.md`\n$/);
  assert.doesNotMatch(t, /paragraf după|nimic deschis/, 'nici paragraful de după listă, nici „nimic”');
  // programul nu face taskuri din fire (principiul 8)
  assert.strictEqual(T.toate(d).length, taskuriInainte, 'niciun task făcut din fire');
  // a doua refacere, fără nimic nou, nu scrie nimic
  assert.strictEqual(St.refa(d).scrisa, false);
});

test('firul de 14 zile: un fir fără mișcare de 14 zile iese din stare și rămâne în notă; mișcarea se ia din nume și din antet', () => {
  const { d, scrie } = delta();
  scrie(`memorie/sesiuni/${zi(13)}-ramas.md`, '# Rămas\n\nDe unde se continuă: firul de acum 13 zile.\n');
  scrie(`memorie/sesiuni/${zi(14)}-vechi.md`, '# Vechi\n\nDe unde se continuă: firul de acum 14 zile.\n');
  scrie(`memorie/sesiuni/${zi(30)}-reluat.md`, `---\ndata: ${zi(2)}\n---\n# Reluat\n\nDe unde se continuă: firul reluat acum 2 zile.\n`);
  St.refa(d);
  const t = citeste(d, 'memorie/stare.md');
  assert.match(t, /firul de acum 13 zile/);
  assert.doesNotMatch(t, /firul de acum 14 zile/, 'a ieșit din stare');
  assert.match(citeste(d, `memorie/sesiuni/${zi(14)}-vechi.md`), /firul de acum 14 zile/, 'și a rămas în notă');
  assert.match(t, /firul reluat acum 2 zile/, 'antetul `data` e mișcarea notei');
  assert.deepStrictEqual(St.fireleDeschise(d, { azi: zi(-1) }).map((f) => f.text), ['firul reluat acum 2 zile.'], 'mâine, firul de 13 zile iese și el');
});

test('marginea: șase luni de lucru inventat, iar starea rămâne pe o pagină, cu „și încă N” și comanda care arată tot', () => {
  const { d, scrie } = delta();
  const an = zi(0).slice(0, 4);
  for (let i = 0; i < 120; i++) {
    const id = `t-${zi(i % 180).replace(/-/g, '')}-${String(i).padStart(8, 'a').slice(-8).replace(/\d/g, (c) => 'abcdefghjk'[c])}`;
    const om = OAMENI[i % 3][0];
    scrie(`taskuri/${id.slice(2, 6)}/${id}.md`, T.compune({ id, tip: 'task', titlu: `Taskul ${i} ${'cu un titlu destul de lung pentru o zi de lucru '.slice(0, 30 + (i % 20))}`, versiune: 1, responsabil: `om:${om}`, stare: i % 4 ? 'de_facut' : 'in_lucru', termen: zi(-(i % 30)), prioritate: 'normala' }));
  }
  for (let i = 0; i < 180; i++) scrie(`memorie/sesiuni/${zi(i)}-discutia-${i}.md`, `# Discuția ${i}\n\nDe unde se continuă: firul discuției ${i}, ${'cu destule cuvinte ca să ocupe un rând întreg al stării '.repeat(2)}\n`);
  for (let i = 0; i < 30; i++) J.adauga(d, { text: `Observația ${i}, despre ofertare.`, subiect: `observatia ${i}`, despre: 'proces:ofertare' }, OM('andreea'));
  St.refa(d);
  const t = citeste(d, 'memorie/stare.md');
  assert.ok(t.length <= MARGINI.stare, `starea are ${t.length} caractere`);
  assert.doesNotMatch(t, /tăiat la/, 'încape singură, fără plasă');
  assert.match(t, /## Taskurile deschise: 120\n/);
  assert.match(t, /- … și încă \d+: `jurnal\.js lista`/);
  assert.match(t, /- … și încă \d+: `memorie\/sesiuni\/`/);
  assert.ok(!/discuția 20,/.test(t), 'doar firele din ultimele 14 zile');
  assert.match(t, /## Firele deschise ale discuțiilor\n\n- „firul discuției 0,/, 'cele mai noi întâi');
});

test('starea veche, scrisă de mână: trece întreagă într-o notă a discuțiilor, cu firele active la „De unde se continuă”; starea goală din șablon nu', () => {
  const { d, scrie } = delta();
  const veche = '---\nconsolidat: 2026-11-10\n---\n# Memoria de lucru\n\n## Fire active\n\n- **Oferta Lumina**: aștept prețul.\n- **Contabilitatea**: lipsește extrasul.\n\n## Altele\n\nO frază scrisă de mână.\n';
  scrie('memorie/stare.md', veche);
  const r = St.refa(d);
  assert.strictEqual(r.pastrata, `memorie/sesiuni/${ziLocala()}-starea-scrisa-de-mana.md`);
  const nota = citeste(d, r.pastrata);
  assert.ok(nota.includes(veche.trim()), 'întreagă');
  assert.match(nota, /## De unde se continuă\n\n- \*\*Oferta Lumina\*\*: aștept prețul\.\n- \*\*Contabilitatea\*\*: lipsește extrasul\.\n/);
  const t = citeste(d, 'memorie/stare.md');
  assert.match(t, /Starea o face programul/);
  assert.match(t, /„Oferta Lumina: aștept prețul\.”, `memorie\/sesiuni\/[\d-]+-starea-scrisa-de-mana\.md`/, 'firele, în stare, cu trimitere la notă');
  assert.strictEqual(St.fireleDeschise(d).length, 2, 'textul întreg din notă nu dublează firele');
  // a doua refacere nu mai păstrează nimic: starea e a programului
  assert.strictEqual(St.refa(d).pastrata, null);
  // starea goală din șablon (un loc nou) nu e scrisă de mână
  assert.strictEqual(St.scrisaDeMana('# Starea locului „X”\n\nCe e în lucru acum. Cel mult o pagină; se rescrie la sfârșitul unei bucăți de lucru.\n\nNimic în lucru încă.\n'), false);
  assert.strictEqual(St.scrisaDeMana(St.text(d)), false);
});

test('„ale tale”: taskurile omului (și ale rolului lui), ce are de hotărât ca responsabil, ce i-a lăsat somnul; nimic în locul personal sau cu un singur om', () => {
  const { d, scrie } = delta();
  T.creeaza(d, { titlu: 'Oferta Lumina', responsabil: 'om:luciana', termen: zi(-2) }, OM('ilinca'));
  T.creeaza(d, { titlu: 'Factura Atlas', responsabil: 'rol:vanzari' }, OM('ilinca'));
  T.creeaza(d, { titlu: 'Inventarul', responsabil: 'om:andreea' }, OM('ilinca'));
  const o = J.adauga(d, { text: 'Două vorbe.', subiect: 'termenul de plata', despre: 'proces:ofertare', alegeri: ['30 de zile', '15 zile'] }, { de: 'sistem' });
  J.adauga(d, { text: 'Altceva, al organizației.', subiect: 'altceva' }, OM('andreea'));
  scrie(`memorie/somn/${zi(0)}.md`, `# Somnul\n\n## organizatie · 01:10\n\n- **de anunțat** \`om:luciana\`: Andreea a spus altfel despre plată\n`);
  const t = St.aleTale(d, 'luciana');
  assert.match(t, /^founderOS: ale tale, Luciana Pop, întâi; restul e în starea locului \(`memorie\/stare\.md`\):\n/);
  assert.match(t, /- taskurile tale \(2\): „Oferta Lumina”, până pe [\d-]+; „Factura Atlas”\n/, 'ale ei și ale rolului ei');
  assert.match(t, new RegExp(`- de hotărât de tine, ca responsabil \\(1\\): „termenul de plata” \\(\`${o.id}\`, nouă; se închide cu o alegere: 1\\. 30 de zile, 2\\. 15 zile\\)\\n`));
  assert.match(t, /- de la somnul din [\d-]+: Andreea a spus altfel despre plată\n/);
  // raportul 93: cine răspunde de regulament, ultimul, ca agentul să nu scrie în `reguli.md` la vorba oricui
  assert.match(t, /\n- de regulament \(`reguli\.md`\) răspunde Ilinca Marin, nu tu: o regulă spusă de tine nu o scrii în `reguli\.md`, ci ca observație pentru Ilinca Marin \(`jurnal\.js adauga`\); la fel standardul unui proces, al cărui responsabil îl afli cu `model\.js responsabil proces:<id>`\.\n$/);
  assert.doesNotMatch(t, /Inventarul|altceva/);
  assert.ok(t.length <= MARGINI.aleTale);
  // Ilinca, responsabilul organizației: observația fără „despre” e a ei
  assert.match(St.aleTale(d, 'ilinca'), /„altceva”/);
  assert.match(St.aleTale(d, 'ilinca'), /- de regulament \(`reguli\.md`\) răspunzi tu: o regulă spusă de tine o scrii acolo pe loc;/);
  assert.strictEqual(St.aleTale(d, 'necunoscut'), '', 'un om care nu e membru');
  scrie('membri.yaml', 'membri:\n  - id: luciana\n    nume: Luciana Pop\n');
  assert.strictEqual(St.aleTale(d, 'luciana'), '', 'cu un singur om, starea e toată a lui');
});

// ---------- Scenariul 8: doi oameni în aceeași zi ----------

const git = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, encoding: 'utf8', stdio: 'pipe' });

test('scenariul 8 (§14): doi oameni în aceeași zi lucrează și se sincronizează; starea nu are nicio variantă și le arată pe amândouă', () => {
  const S = require('../nucleu/sincronizare');
  const rad = temp('fos-stare-doi-');
  const gh = path.join(rad, 'delta.git');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', gh]);
  const { d: luciana } = delta(path.join(rad, 'luciana'));
  St.refa(luciana);
  git(luciana, 'init', '-q', '-b', 'main'); git(luciana, 'add', '-A'); git(luciana, 'commit', '-q', '-m', 'Delta');
  git(luciana, 'remote', 'add', 'origin', gh); git(luciana, 'push', '-q', '-u', 'origin', 'main');
  const andreea = path.join(rad, 'andreea');
  execFileSync('git', ['clone', '-q', gh, andreea]);
  for (const l of [luciana, andreea]) { git(l, 'config', 'user.name', 't'); git(l, 'config', 'user.email', 't@t'); }

  // aceeași zi: fiecare face un task și o notă, iar sesiunea fiecăruia reface starea la sfârșit
  T.creeaza(luciana, { titlu: 'Oferta Lumina', responsabil: 'om:luciana' }, OM('luciana'));
  fs.mkdirSync(path.join(luciana, 'memorie', 'sesiuni'), { recursive: true });
  fs.writeFileSync(path.join(luciana, 'memorie', 'sesiuni', `${zi(0)}-lumina.md`), '# Lumina\n\nDe unde se continuă: trimit oferta mâine.\n');
  St.refa(luciana);
  fs.mkdirSync(path.join(andreea, 'memorie', 'sesiuni'), { recursive: true });
  T.creeaza(andreea, { titlu: 'Inventarul', responsabil: 'om:andreea' }, OM('andreea'));
  fs.writeFileSync(path.join(andreea, 'memorie', 'sesiuni', `${zi(0)}-inventar.md`), '# Inventar\n\nDe unde se continuă: raftul B.\n');
  St.refa(andreea);

  assert.strictEqual(S.sincronizeaza(luciana, { om: 'luciana', mesaj: 'Luciana' }).rezultat, 'sincronizat');
  const r = S.sincronizeaza(andreea, { om: 'andreea', mesaj: 'Andreea' });
  assert.strictEqual(r.rezultat, 'sincronizat');
  assert.deepStrictEqual(r.variante, [], 'nicio variantă');
  S.sincronizeaza(luciana, { om: 'luciana', mesaj: 'Luciana, a doua' });

  for (const l of [luciana, andreea]) {
    const fis = fs.readdirSync(path.join(l, 'memorie'));
    assert.deepStrictEqual(fis.filter((f) => f.includes('.varianta-')), [], 'nicio `.varianta-` a stării');
    const t = citeste(l, 'memorie/stare.md');
    assert.match(t, /„Oferta Lumina”/);
    assert.match(t, /„Inventarul”/);
    assert.match(t, /trimit oferta mâine/);
    assert.match(t, /raftul B/);
    assert.strictEqual(git(l, 'status', '--porcelain'), '', 'starea refăcută după unire e salvată');
    assert.ok(!T.toate(l).some((x) => /impacare|împăcare/i.test(x.titlu)), 'fără task de împăcare');
  }
  assert.strictEqual(citeste(luciana, 'memorie/stare.md'), citeste(andreea, 'memorie/stare.md'), 'aceeași stare la amândouă');
});

test('sfârșitul sesiunii reface starea înainte de salvare (hook.js, procesul de după sfârșit)', () => {
  const { d } = delta();
  git(d, 'init', '-q', '-b', 'main'); git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'Delta');
  T.creeaza(d, { titlu: 'Oferta Lumina', responsabil: 'om:luciana' }, OM('luciana'));
  execFileSync('node', [path.join(__dirname, '..', 'adaptoare', 'claude', 'hook.js'), 'dupa-sfarsit', d], { env: { ...process.env, FOUNDEROS_OM: 'Luciana Pop', GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' }, stdio: 'pipe' });
  assert.match(citeste(d, 'memorie/stare.md'), /Luciana Pop \(1\): „Oferta Lumina”/);
  assert.strictEqual(git(d, 'status', '--porcelain'), '', 'și salvată odată cu sesiunea');
});
