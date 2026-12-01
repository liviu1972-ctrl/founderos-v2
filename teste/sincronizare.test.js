'use strict';
// Sincronizarea (§9) și, pe scurt, S23: doi oameni schimbă aceeași notă; după sincronizare
// există ambele variante și nimic nu s-a pierdut.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const ENV = { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com' };
Object.assign(process.env, ENV);
const { sincronizeaza } = require('../nucleu/sincronizare');
const g = (cwd, ...a) => execFileSync('git', a, { cwd, stdio: 'pipe' }).toString();

function doiColegi() {
  const dir = temp('founderos-sync-');
  const remote = path.join(dir, 'github.git');
  g(dir, 'init', '-q', '--bare', '-b', 'main', remote);
  const a = path.join(dir, 'liviu');
  fs.mkdirSync(a);
  g(a, 'init', '-q', '-b', 'main');
  fs.mkdirSync(path.join(a, 'caiet'));
  fs.writeFileSync(path.join(a, 'caiet', 'nota.md'), 'Fișele expiră după un an.\n');
  g(a, 'add', '-A'); g(a, 'commit', '-q', '-m', 'început');
  g(a, 'remote', 'add', 'origin', remote); g(a, 'push', '-q', '-u', 'origin', 'main');
  const b = path.join(dir, 'madalina');
  g(dir, 'clone', '-q', remote, b);
  return { remote, a, b };
}

test('fără remote, salvarea rămâne locală', () => {
  const loc = temp('founderos-sync-');
  g(loc, 'init', '-q', '-b', 'main');
  fs.writeFileSync(path.join(loc, 'x.md'), 'x');
  assert.strictEqual(sincronizeaza(loc, { om: 'liviu' }).rezultat, 'local');
  assert.match(g(loc, 'log', '--oneline'), /Salvare founderOS/);
});

test('modificări în fișiere diferite se unesc fără variante', () => {
  const { a, b } = doiColegi();
  fs.writeFileSync(path.join(a, 'unu.md'), 'de la Liviu');
  assert.strictEqual(sincronizeaza(a, { om: 'liviu' }).rezultat, 'sincronizat');
  fs.writeFileSync(path.join(b, 'doi.md'), 'de la Mădălina');
  assert.deepStrictEqual(sincronizeaza(b, { om: 'madalina' }), { rezultat: 'sincronizat', variante: [], adus: 1 });
  assert.ok(fs.existsSync(path.join(b, 'unu.md')));
  assert.strictEqual(sincronizeaza(a, { om: 'liviu' }).rezultat, 'sincronizat');
  assert.ok(fs.existsSync(path.join(a, 'doi.md')));
});

test('S23: aceeași notă schimbată de doi oameni, ambele variante păstrate', () => {
  const { a, b } = doiColegi();
  fs.writeFileSync(path.join(a, 'caiet', 'nota.md'), 'Fișele expiră după un an. (Liviu: doi ani la birou.)\n');
  fs.writeFileSync(path.join(b, 'caiet', 'nota.md'), 'Fișele expiră după un an. (Mădălina: 6 luni la noapte.)\n');
  sincronizeaza(a, { om: 'liviu' });
  const r = sincronizeaza(b, { om: 'madalina' });
  assert.strictEqual(r.rezultat, 'sincronizat');
  const zi = require('../nucleu/structura').ziLocala();
  assert.deepStrictEqual(r.variante, [{ cale: 'caiet/nota.md', varianta: `caiet/nota.varianta-madalina-${zi}.md` }]);
  const nota = fs.readFileSync(path.join(b, 'caiet', 'nota.md'), 'utf8');
  assert.match(nota, /Liviu/);
  assert.doesNotMatch(nota, /<<<<<<<|>>>>>>>/);
  assert.match(fs.readFileSync(path.join(b, r.variante[0].varianta), 'utf8'), /Mădălina/);
  // și la Liviu ajung ambele, după sincronizarea lui
  sincronizeaza(a, { om: 'liviu' });
  assert.ok(fs.existsSync(path.join(a, r.variante[0].varianta)));
});

test('un fișier generat (CLAUDE.md, harta organizației) schimbat în ambele părți rămâne cel de aici, fără variantă', () => {
  const { a, b } = doiColegi();
  fs.writeFileSync(path.join(a, 'CLAUDE.md'), '@AGENTS.md\n\nversiunea de pe laptop\n');
  fs.writeFileSync(path.join(b, 'CLAUDE.md'), '@AGENTS.md\n\n@reguli.md\n');
  fs.writeFileSync(path.join(a, 'harta.md'), '# Harta organizației\n\n- Ofertare (de pe laptop)\n');
  fs.writeFileSync(path.join(b, 'harta.md'), '# Harta organizației\n\n- Ofertare\n- Facturare\n');
  sincronizeaza(a, { om: 'liviu' });
  const r = sincronizeaza(b, { om: 'liviu' });
  assert.deepStrictEqual(r, { rezultat: 'sincronizat', variante: [], adus: 1 });
  assert.strictEqual(fs.readFileSync(path.join(b, 'CLAUDE.md'), 'utf8'), '@AGENTS.md\n\n@reguli.md\n');
  assert.strictEqual(fs.readFileSync(path.join(b, 'harta.md'), 'utf8'), '# Harta organizației\n\n- Ofertare\n- Facturare\n');
  assert.deepStrictEqual(fs.readdirSync(b).filter((f) => f.includes('varianta')), []);
});

test('o hartă scrisă de om în alt folder nu e fișier generat: la conflict rămân ambele variante', () => {
  const { a, b } = doiColegi();
  fs.writeFileSync(path.join(a, 'caiet', 'harta.md'), 'de la Liviu\n');
  fs.writeFileSync(path.join(b, 'caiet', 'harta.md'), 'de la Mădălina\n');
  sincronizeaza(a, { om: 'liviu' });
  const r = sincronizeaza(b, { om: 'madalina' });
  assert.deepStrictEqual(r.variante.map((v) => v.cale), ['caiet/harta.md']);
});

test('fără internet, commitul se face și se trimite la prima ocazie', () => {
  const { remote, a } = doiColegi();
  const mutat = `${remote}-plecat`;
  fs.renameSync(remote, mutat);
  fs.writeFileSync(path.join(a, 'offline.md'), 'scris fără internet');
  assert.strictEqual(sincronizeaza(a, { om: 'liviu' }).rezultat, 'offline');
  fs.renameSync(mutat, remote);
  assert.strictEqual(sincronizeaza(a, { om: 'liviu' }).rezultat, 'sincronizat');
  assert.match(g(remote, 'log', '--oneline', 'main'), /Salvare founderOS/);
});

// Cazurile de mai jos vin din v1 (`hooks/lib/git.js`, `tests/sincronizare-unire.test.js`, `tests/hooks-salvare.test.js`).
test('un fișier mare schimbat de doi oameni păstrează ambele variante', () => {
  const { a, b } = doiColegi();
  const mare = (cine) => `${cine}\n${'rând de umplutură pentru un fișier mare\n'.repeat(40000)}`; // peste 1 MB
  fs.writeFileSync(path.join(a, 'caiet', 'nota.md'), mare('Liviu'));
  fs.writeFileSync(path.join(b, 'caiet', 'nota.md'), mare('Mădălina'));
  sincronizeaza(a, { om: 'liviu' });
  const r = sincronizeaza(b, { om: 'madalina' });
  assert.strictEqual(r.variante.length, 1);
  assert.match(fs.readFileSync(path.join(b, 'caiet', 'nota.md'), 'utf8'), /^Liviu\n/);
  assert.match(fs.readFileSync(path.join(b, r.variante[0].varianta), 'utf8'), /^Mădălina\n/);
  assert.ok(fs.statSync(path.join(b, r.variante[0].varianta)).size > 1024 * 1024);
});

test('un fișier cu diacritice în nume, în conflict: ambele variante, fără marcaje de conflict comise', () => {
  const { a, b } = doiColegi();
  fs.writeFileSync(path.join(a, 'caiet', 'fișă.md'), 'de la Liviu\n');
  fs.writeFileSync(path.join(b, 'caiet', 'fișă.md'), 'de la Mădălina\n');
  sincronizeaza(a, { om: 'liviu' });
  const r = sincronizeaza(b, { om: 'madalina' });
  assert.deepStrictEqual(r.variante.map((v) => v.cale), ['caiet/fișă.md']);
  assert.strictEqual(fs.readFileSync(path.join(b, 'caiet', 'fișă.md'), 'utf8'), 'de la Liviu\n');
  assert.strictEqual(fs.readFileSync(path.join(b, r.variante[0].varianta), 'utf8'), 'de la Mădălina\n');
  assert.doesNotMatch(g(b, 'show', 'HEAD', '--', 'caiet'), /^\+<<<<<<<|^\+>>>>>>>/m);
});

test('al doilea conflict din aceeași zi nu suprascrie varianta încă neîmpăcată', () => {
  const { a, b } = doiColegi();
  const runda = (n) => {
    fs.writeFileSync(path.join(a, 'caiet', 'nota.md'), `Liviu, runda ${n}\n`);
    fs.writeFileSync(path.join(b, 'caiet', 'nota.md'), `Mădălina, runda ${n}\n`);
    sincronizeaza(a, { om: 'liviu' });
    return sincronizeaza(b, { om: 'madalina' }).variante[0].varianta;
  };
  const v1 = runda(1);
  const v2 = runda(2);
  assert.notStrictEqual(v1, v2);
  assert.match(v2, /\.varianta-madalina-\d{4}-\d{2}-\d{2}-2\.md$/);
  assert.strictEqual(fs.readFileSync(path.join(b, v1), 'utf8'), 'Mădălina, runda 1\n');
  assert.strictEqual(fs.readFileSync(path.join(b, v2), 'utf8'), 'Mădălina, runda 2\n');
});

test('un merge rămas pe jumătate, HEAD detașat sau un loc fără repo propriu opresc salvarea, cu motivul', () => {
  const { a, b } = doiColegi();
  // un merge rămas pe jumătate: marcajele de conflict nu se comit și nu se trimit
  fs.writeFileSync(path.join(a, 'caiet', 'nota.md'), 'Liviu\n');
  sincronizeaza(a, { om: 'liviu' });
  fs.writeFileSync(path.join(b, 'caiet', 'nota.md'), 'Mădălina\n');
  g(b, 'add', '-A'); g(b, 'commit', '-q', '-m', 'local'); g(b, 'fetch', '-q');
  try { g(b, 'merge', '-q', '@{u}'); } catch { /* conflict, lăsat pe jumătate */ }
  const inainte = g(b, 'rev-parse', 'HEAD');
  const r = sincronizeaza(b, { om: 'madalina' });
  assert.deepStrictEqual([r.rezultat, /un merge în curs/.test(r.motiv)], ['oprit', true]);
  assert.strictEqual(g(b, 'rev-parse', 'HEAD'), inainte, 'nimic comis');
  // HEAD detașat
  g(a, 'checkout', '-q', '--detach');
  fs.writeFileSync(path.join(a, 'x.md'), 'x');
  assert.match(sincronizeaza(a, { om: 'liviu' }).motiv, /HEAD detașat/);
  // un folder fără repo propriu, într-un repo părinte: nu se comite în părinte și nu se face un `.git` gol
  g(a, 'switch', '-q', 'main');
  const sub = path.join(a, 'organizatii', 'noua');
  fs.mkdirSync(sub, { recursive: true });
  fs.writeFileSync(path.join(sub, 'y.md'), 'y');
  const cap = g(a, 'rev-parse', 'HEAD');
  assert.strictEqual(sincronizeaza(sub, { om: 'liviu' }).rezultat, 'oprit');
  assert.ok(!fs.existsSync(path.join(sub, '.git')));
  assert.strictEqual(g(a, 'rev-parse', 'HEAD'), cap);
});

test('tagurile versiunilor publicate pleacă la sincronizare: cu commitul lor și pe un commit deja trimis (09)', () => {
  const { remote, a } = doiColegi();
  fs.writeFileSync(path.join(a, 'pachet.md'), 'v1');
  g(a, 'add', '-A'); g(a, 'commit', '-q', '-m', 'pachetul 0.1.0');
  g(a, 'tag', '-a', 'p-0.1.0', '-m', 'p 0.1.0');
  assert.doesNotMatch(g(remote, 'tag', '-l'), /p-0\.1\.0/, 'publicarea nu trimite nimic');
  assert.strictEqual(sincronizeaza(a, { om: 'liviu' }).rezultat, 'sincronizat');
  assert.match(g(remote, 'tag', '-l'), /p-0\.1\.0/);
  // un tag nou pe un commit deja trimis, fără nimic altceva de trimis
  g(a, 'tag', '-a', 'p-0.1.1', '-m', 'p 0.1.1');
  assert.strictEqual(sincronizeaza(a, { om: 'liviu' }).rezultat, 'la-zi');
  assert.match(g(remote, 'tag', '-l'), /p-0\.1\.1/);
});

test('doi oameni salvează în același minut: trimiterea refuzată se reia după o nouă unire, fără „offline” (proba 11)', () => {
  const { remote, a, b } = doiColegi();
  // Între aducerea și trimiterea lui Liviu, Mădălina trimite (hook-ul pre-push al lui Liviu o face, o singură dată).
  fs.writeFileSync(path.join(b, 'doi.md'), 'de la Mădălina');
  g(b, 'add', '-A'); g(b, 'commit', '-q', '-m', 'Mădălina');
  const semn = path.join(a, '.git', 'o-data');
  const u = (p) => p.split(path.sep).join('/');
  fs.writeFileSync(path.join(a, '.git', 'hooks', 'pre-push'), `#!/bin/sh\nif [ ! -f "${u(semn)}" ]; then touch "${u(semn)}"; git -C "${u(b)}" push -q origin main; fi\nexit 0\n`);
  fs.chmodSync(path.join(a, '.git', 'hooks', 'pre-push'), 0o755);
  fs.writeFileSync(path.join(a, 'unu.md'), 'de la Liviu');
  const r = sincronizeaza(a, { om: 'liviu' });
  assert.strictEqual(r.rezultat, 'sincronizat');
  assert.ok(fs.existsSync(semn), 'cursa a avut loc');
  assert.ok(fs.existsSync(path.join(a, 'doi.md')));
  assert.strictEqual(g(remote, 'rev-parse', 'main').trim(), g(a, 'rev-parse', 'HEAD').trim());
});
