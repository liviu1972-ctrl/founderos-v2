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
function subsolul(program) {
  const subsol = new El('div');
  const nimic = () => {};
  const ctx = vm.createContext({ setInterval: () => 0, setTimeout: () => 0, clearTimeout: nimic, addEventListener: nimic, location: { hash: '' }, window: { addEventListener: nimic, scrollY: 0, scrollTo: nimic },
    document: { body: new El('body'), querySelector: () => null, getElementById: (id) => (id === 'subsol' ? subsol : null), addEventListener: nimic, createElement: (t) => new El(t), createTextNode: (s) => ({ nodeType: 3, textContent: String(s) }) } });
  for (const f of ['logica.js', 'comun.js']) vm.runInContext(fs.readFileSync(path.join(PROGRAM, 'interfete', 'baza', 'pagina', f), 'utf8'), ctx);
  const P = ctx.Pagina({ deseneaza: nimic });
  P.stare.inst = { om: { id: 'ilinca', nume: 'Ilinca Marin', agentPersonal: null }, loc: { nume: 'Ilinca' } };
  P.stare.despre = { comandaChat: 'claude', contract: '1.14', interfata: { id: 'baza', nume: 'founderOS', versiune: '2.16.0' }, program };
  P.omulJos([]);
  return subsol;
}

test('jos în meniu: „founderOS 2.0.276”, mic, cu detaliul la un clic; la telefon, la capătul panoului; un server vechi, nimic', () => {
  const s = subsolul({ versiune: '2.0.276', baza: '2.0', numar: 276, commit: '8851b65', data: '2026-11-26' });
  const [jos] = s.toate('versiune-program');
  const [inPanou] = s.toate('versiune-in-panou');
  for (const x of [jos, inPanou]) {
    assert.strictEqual(x.tag, 'details');
    assert.strictEqual(x.copii[0].textContent, 'founderOS 2.0.276');
    assert.match(x.copii[1].textContent, /^din 26 nov\.( 2026)? · founderOS 2\.16\.0 · contractul 1\.14 · 8851b65$/);
  }
  assert.strictEqual(s.copii[1], jos, 'sub om, nu în panou');
  assert.deepStrictEqual(subsolul(undefined).toate('versiune-program'), [], 'fără versiune, rândul lipsește');
});

test('pagina are stilul: rândul de jos se ascunde la telefon, cel din panou apare', () => {
  const css = fs.readFileSync(path.join(PROGRAM, 'interfete', 'baza', 'pagina', 'comun.css'), 'utf8');
  assert.match(css, /data-ingust~="900"\]\) \.eu \.versiune-program \{ display: none; \}/);
  assert.match(css, /data-ingust~="900"\]\) \.panou-eu \.versiune-in-panou \{ display: block; \}/);
  // Zona de lucru are aceleași piese comune
  assert.deepStrictEqual(require('../nucleu/interfete').comuneDepartate(), []);
});
