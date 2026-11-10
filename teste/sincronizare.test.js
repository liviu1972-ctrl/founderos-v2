'use strict';
// Sincronizarea (§9) și, pe scurt, S23: doi oameni schimbă aceeași notă; după sincronizare
// există ambele variante și nimic nu s-a pierdut.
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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-sync-'));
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
  const loc = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-sync-'));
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
  assert.deepStrictEqual(sincronizeaza(b, { om: 'madalina' }), { rezultat: 'sincronizat', variante: [] });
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
  const zi = new Date().toISOString().slice(0, 10);
  assert.deepStrictEqual(r.variante, [{ cale: 'caiet/nota.md', varianta: `caiet/nota.varianta-madalina-${zi}.md` }]);
  const nota = fs.readFileSync(path.join(b, 'caiet', 'nota.md'), 'utf8');
  assert.match(nota, /Liviu/);
  assert.doesNotMatch(nota, /<<<<<<<|>>>>>>>/);
  assert.match(fs.readFileSync(path.join(b, r.variante[0].varianta), 'utf8'), /Mădălina/);
  // și la Liviu ajung ambele, după sincronizarea lui
  sincronizeaza(a, { om: 'liviu' });
  assert.ok(fs.existsSync(path.join(a, r.variante[0].varianta)));
});

test('un fișier generat (CLAUDE.md) schimbat în ambele părți rămâne cel de aici, fără variantă', () => {
  const { a, b } = doiColegi();
  fs.writeFileSync(path.join(a, 'CLAUDE.md'), '@AGENTS.md\n\nversiunea de pe laptop\n');
  fs.writeFileSync(path.join(b, 'CLAUDE.md'), '@AGENTS.md\n\n@reguli.md\n');
  sincronizeaza(a, { om: 'liviu' });
  const r = sincronizeaza(b, { om: 'liviu' });
  assert.deepStrictEqual(r, { rezultat: 'sincronizat', variante: [] });
  assert.strictEqual(fs.readFileSync(path.join(b, 'CLAUDE.md'), 'utf8'), '@AGENTS.md\n\n@reguli.md\n');
  assert.deepStrictEqual(fs.readdirSync(b).filter((f) => f.includes('varianta')), []);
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
