'use strict';
// Versiunea programului (hotărârea lui Liviu, 26 nov.): „2.0.276”, cu primele două cifre din `package.json` și ultima
// numărată de Git; afișată discret jos în meniu, cu detaliul la un clic, și pe primul rând al lui `instaleaza.js stare`.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');
const V = require('../nucleu/versiune');

const PROGRAM = path.resolve(__dirname, '..');
const git = (dir, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: dir, stdio: 'pipe' });

test('versiunea: major și minor din package.json, ultima cifră e numărul de commituri; fără Git, doar „2.1”', () => {
  const dir = temp('fos-versiune-');
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ version: '2.1.0-dev' }));
  assert.deepStrictEqual(V.versiune(dir), { versiune: '2.1', baza: '2.1', numar: null, commit: null, data: null }, 'fără Git');
  git(dir, 'init', '-q');
  for (const n of [1, 2, 3]) { fs.writeFileSync(path.join(dir, 'f.txt'), String(n)); git(dir, 'add', '-A'); git(dir, 'commit', '-qm', `c${n}`); }
  const v = V.versiune(dir);
  assert.strictEqual(v.versiune, '2.1.3');
  assert.strictEqual(v.numar, 3);
  assert.match(v.commit, /^[0-9a-f]{7,}$/);
  assert.match(v.data, /^\d{4}-\d{2}-\d{2}$/);
  assert.strictEqual(V.text(dir), 'founderOS 2.1.3');
  // programul însuși: „2.0.<n>”
  assert.match(V.versiune().versiune, /^2\.0\.\d+$/);
});

// Pagina, cu un DOM fals: rândul de sub om și cel din capătul panoului, cu detaliul.
class El {
  constructor(tag) { Object.assign(this, { tag, atribute: {}, copii: [], className: '' }); }
  setAttribute(k, v) { this.atribute[k] = String(v); }
  getAttribute(k) { return k in this.atribute ? this.atribute[k] : null; }
  appendChild(c) { this.copii.push(c); return c; }
  removeChild(c) { this.copii = this.copii.filter((x) => x !== c); return c; }
  get firstChild() { return this.copii[0] || null; }
  addEventListener() {}
  querySelector() { return null; }
  get textContent() { return this.copii.map((c) => c.textContent).join(''); }
  set textContent(t) { this.copii = [{ nodeType: 3, textContent: String(t) }]; }
  toate(clasa) { return [...(this.className.split(' ').includes(clasa) ? [this] : []), ...this.copii.filter((c) => c instanceof El).flatMap((c) => c.toate(clasa))]; }
}
function subsolul(program, versiuni) {
  const subsol = new El('div');
  const nimic = () => {};
  const ctx = vm.createContext({ setInterval: () => 0, setTimeout: () => 0, clearTimeout: nimic, addEventListener: nimic, location: { hash: '' }, window: { addEventListener: nimic, scrollY: 0, scrollTo: nimic },
    document: { body: new El('body'), querySelector: () => null, getElementById: (id) => (id === 'subsol' ? subsol : null), addEventListener: nimic, createElement: (t) => new El(t), createTextNode: (s) => ({ nodeType: 3, textContent: String(s) }) } });
  for (const f of ['logica.js', 'comun.js']) vm.runInContext(fs.readFileSync(path.join(PROGRAM, 'interfete', 'baza', 'pagina', f), 'utf8'), ctx);
  const P = ctx.Pagina({ deseneaza: nimic });
  P.stare.inst = { om: { id: 'ilinca', nume: 'Ilinca Marin', agentPersonal: null }, loc: { nume: 'Ilinca' } };
  P.stare.despre = { comandaChat: 'claude', contract: '1.14', interfata: { id: 'baza', nume: 'founderOS', versiune: '2.16.0' }, program, versiuni };
  P.omulJos([]);
  return subsol;
}

// 7 dec. (§22, macheta p): la clic pe „founderOS 2.0.354”, Liviu vedea „founderOS 2.25.0”, versiunea aplicației, citită
// ca a doua versiune a programului. Acum fiecare număr are numele lui.
test('jos în meniu: „founderOS 2.0.276”; un clic: Programul, Contractul și Ecranul, cu numele lor, și ultimele schimbări; punctul noutăților necitite; la telefon, la capătul panoului; un server vechi, nimic', () => {
  const ultimele = [{ fel: 'nou', text: 'Ceva nou.', versiune: '2.0.276' }, { fel: 'scos', text: 'Ceva scos.', versiune: '2.0.275' }];
  const s = subsolul({ versiune: '2.0.276', baza: '2.0', numar: 276, commit: '8851b65', data: '2026-11-26', noutati: 3, ultimele }, { contractZi: '2026-12-01', ecranZi: { aplicatie: '2026-12-02', zona: null } });
  const [jos] = s.toate('versiune-program');
  const [inPanou] = s.toate('versiune-in-panou');
  for (const x of [jos, inPanou]) {
    assert.strictEqual(x.tag, 'details');
    const rand = x.copii[0];
    assert.strictEqual(rand.copii[0].textContent, 'founderOS 2.0.276');
    assert.strictEqual(rand.toate('nou-punct').length, 1, 'trei schimbări necitite: punctul verde');
    const numere = x.toate('trei-numere')[0].copii.map((li) => [li.copii[0].textContent, li.copii[1].textContent]);
    assert.deepStrictEqual(numere, [['Programul', '2.0.276'], ['Contractul', '1.14'], ['Ecranul', '2.16.0']]);
    assert.doesNotMatch(x.textContent, /founderOS 2\.16\.0/, 'aplicația nu se mai citește ca a doua versiune a programului');
    assert.match(x.textContent, /Din 1 dec\./);
    assert.match(x.textContent, /Ce s-a schimbat \(3 noi\)/);
    assert.deepStrictEqual(x.toate('spre').map((a) => a.atribute.href), ['#/versiuni', '#/contract']);
    assert.deepStrictEqual(x.toate('ultimele')[0].copii.map((li) => li.textContent), ['NouCeva nou.', 'ScosCeva scos.']);
    assert.strictEqual(x.toate('text-scos').length, 1, 'ce s-a scos e tăiat');
  }
  assert.strictEqual(s.copii[1], jos, 'sub om, nu în panou');
  assert.deepStrictEqual(subsolul({ versiune: '2.0.276', numar: 276, noutati: 0, ultimele: [] }).toate('nou-punct'), [], 'citite toate: fără punct');
  assert.deepStrictEqual(subsolul(undefined).toate('versiune-program'), [], 'fără versiune, rândul lipsește');
});

// ---------- Jurnalul versiunilor și contractul pe scurt (7 dec., §22) ----------

test('jurnalul: rândurile „Nou/Schimbat/Scos” din commit, cu versiunea lui; cele de dinainte din docs/versiuni-inainte.md; restul, intern; noutățile după versiunea citită', () => {
  const dir = temp('fos-jurnal-');
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ version: '2.0.0-dev' }));
  git(dir, 'init', '-q');
  const commit = (mesaj) => { fs.writeFileSync(path.join(dir, 'f.txt'), mesaj); git(dir, 'add', '-A'); git(dir, 'commit', '-qm', mesaj); return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: dir, encoding: 'utf8' }).trim(); };
  const vechi = commit('Ceva vechi, de dinainte de regulă');
  commit('Testele, mai repede');
  fs.mkdirSync(path.join(dir, 'docs'));
  fs.writeFileSync(path.join(dir, 'docs', 'versiuni-inainte.md'), `# Dinainte\n\n## ${vechi.slice(0, 7)}\n- Nou: Pagina veche.\n`);
  commit('Recitirea la ritmul ales\n\nCorpul tehnic al commitului, cu Nou: în mijlocul rândului.\n\nNou: Alegi în setări cât de des se recitește pagina.\nSchimbat: Pagina se recitește pe loc când revii.\nScos: Recitirea fixă, la 30 de secunde.\n\nCo-Authored-By: Cineva <c@c>');
  const j = V.jurnal(dir);
  assert.deepStrictEqual(j.map((x) => [x.versiune, x.schimbari.map((s) => s.fel)]), [['2.0.3', ['nou', 'schimbat', 'scos']], ['2.0.2', []], ['2.0.1', ['nou']]]);
  assert.strictEqual(j[0].schimbari[0].text, 'Alegi în setări cât de des se recitește pagina.');
  assert.strictEqual(j[1].subiect, 'Testele, mai repede');
  assert.match(j[0].data, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(j[0].commit, /^[0-9a-f]{7}$/);
  assert.deepStrictEqual(V.noutati(dir, 0).noutati, 4);
  assert.deepStrictEqual(V.noutati(dir, 2).noutati, 3, 'citită 2.0.2: doar cele trei din 2.0.3');
  assert.deepStrictEqual(V.noutati(dir, 3).noutati, 0);
  assert.deepStrictEqual(V.noutati(dir, 3).ultimele.map((s) => [s.fel, s.versiune]), [['nou', '2.0.3'], ['schimbat', '2.0.3']]);
  assert.strictEqual(V.ziua(dir, 'f.txt'), j[0].data);
  assert.strictEqual(V.ziua(dir, 'nu-exista.txt'), null);
  // fără Git: jurnal gol
  assert.deepStrictEqual(V.jurnal(temp('fos-jurnal-gol-')), []);
});

test('contractul pe scurt: grupele, fiecare rând cu versiunea lui și felul; are cel puțin un rând al versiunii de acum a contractului', () => {
  const c = V.contractPeScurt();
  assert.match(c.intro, /^Contractul e regula dintre program și ecran\./);
  assert.deepStrictEqual(c.grupe.map((g) => g.titlu), ['Ce vede aplicația', 'Ce poate face aplicația', 'Ce nu poate face aplicația']);
  const toate = c.grupe.flatMap((g) => g.randuri);
  assert.ok(toate.every((r) => /^\d+\.\d+$/.test(r.din) && [null, 'nou', 'schimbat', 'scos'].includes(r.fel)));
  assert.deepStrictEqual(toate.find((r) => r.fel === 'schimbat'), { text: 'Diagrama se numește „diagramă” peste tot.', din: '1.18', fel: 'schimbat', inainte: '„schema procesului”' });
  assert.ok(toate.find((r) => r.text.includes('(„Tudor”)')), 'parantezele din text rămân în text');
  // o versiune nouă a contractului cere și rândul ei pentru om (contract/pe-scurt.md)
  const VERSIUNE = require('../nucleu/contract').VERSIUNE;
  assert.ok(toate.some((r) => r.din === VERSIUNE), `contract/pe-scurt.md nu are niciun rând „(${VERSIUNE}, …)”: scrie ce s-a schimbat pentru om`);
});

test('logica versiunilor: ziua lungă, jurnalul pe zile, culorile contractului și alegerile lor', () => {
  const L = require('../interfete/baza/pagina/logica');
  assert.match(L.ziLunga('2026-12-07'), /^Luni, 7 decembrie( 2026)?$/);
  assert.strictEqual(L.ziLunga('nu'), '');
  const j = [{ numar: 4, data: '2026-12-07', schimbari: [{ fel: 'nou' }] }, { numar: 3, data: '2026-12-07', schimbari: [] }, { numar: 2, data: '2026-12-05', schimbari: [{ fel: 'scos' }] }];
  assert.deepStrictEqual(L.jurnalPeZile(j).map((z) => [z.zi, z.toate.length, z.pentruOm.map((x) => x.numar), z.interne.map((x) => x.numar)]), [['2026-12-07', 2, [4], [3]], ['2026-12-05', 1, [2], []]]);
  assert.ok(L.comparaVersiuni('1.22', '1.9') > 0, 'nu ca text');
  assert.strictEqual(L.culoareaInContract({ din: '1.22', fel: 'nou' }, '1.22'), 'nou');
  assert.strictEqual(L.culoareaInContract({ din: '1.21', fel: 'schimbat' }, '1.22'), null);
  assert.strictEqual(L.culoareaInContract({ din: '1.21', fel: 'schimbat' }, '1.18'), 'schimbat');
  assert.strictEqual(L.culoareaInContract({ din: '1.0', fel: null }, '1.0'), null, 'ce a fost de la început nu se colorează');
  assert.strictEqual(L.culoareaInContract({ din: '1.22', fel: 'nou' }, ''), null, 'fără culori');
  assert.deepStrictEqual(L.alegerileContractului('1.22').map((x) => x[0]), ['1.22', '1.21', '1.18', '']);
  assert.deepStrictEqual(L.alegerileContractului('2.0').map((x) => x[0]), ['2.0', '']);
});

test('pagina are stilul: rândul de jos se ascunde la telefon, cel din panou apare', () => {
  const css = fs.readFileSync(path.join(PROGRAM, 'interfete', 'baza', 'pagina', 'comun.css'), 'utf8');
  assert.match(css, /data-ingust~="900"\]\) \.eu \.versiune-program \{ display: none; \}/);
  assert.match(css, /data-ingust~="900"\]\) \.panou-eu \.versiune-in-panou \{ display: block; \}/);
  // 7 dec.: felurile schimbărilor au culorile lor (verde, albastru, roșu tăiat)
  for (const f of ['nou', 'schimbat', 'scos']) assert.match(css, new RegExp(`\\.fel-schimbare\\.${f} \\{`));
  // Zona de lucru are aceleași piese comune
  assert.deepStrictEqual(require('../nucleu/interfete').comuneDepartate(), []);
});
