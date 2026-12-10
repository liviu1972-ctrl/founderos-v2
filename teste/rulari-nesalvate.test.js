'use strict';
// Rândurile rulărilor scrise de program (raportul 141, 10 dec.): somnul „sărit” scria rândul în
// `memorie/rulari/<lună>.md` fără să-l salveze. După ce locul trece pe ceasul din cloud, bătaia din cloud comite
// același fișier și îl trimite; pe calculatorul omului, fișierul nesalvat oprea aducerea depozitului. Repararea: rândul
// sărit se salvează pe loc (`nucleu/ceas.js`, testul din `ceas.test.js`), iar comutatorul salvează și `memorie/rulari/`
// (`ceas-in-cloud-hookuri.test.js`). Testele de aici țin mecanismul Git sub care stă repararea.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ENV = { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com' };
Object.assign(process.env, ENV);
const { sincronizeaza } = require('../nucleu/sincronizare');
const g = (cwd, ...a) => execFileSync('git', a, { cwd, stdio: 'pipe' }).toString();

const LUNA = 'memorie/rulari/2026-12.md';
const ANTET = '# Rulările ceasului, 2026-12\n\n';

// Locul omului și clona cloudului, legate de același depozit; `.gitattributes` unește lista rulărilor pe rânduri.
function locSiCloud() {
  const dir = temp('founderos-rulari-');
  const remote = path.join(dir, 'github.git');
  g(dir, 'init', '-q', '--bare', '-b', 'main', remote);
  const om = path.join(dir, 'om');
  fs.mkdirSync(om);
  g(om, 'init', '-q', '-b', 'main');
  fs.writeFileSync(path.join(om, '.gitattributes'), 'memorie/rulari/*.md merge=union\n');
  fs.writeFileSync(path.join(om, 'loc.yaml'), 'nume: Proba\n');
  g(om, 'add', '-A'); g(om, 'commit', '-q', '-m', 'început');
  g(om, 'remote', 'add', 'origin', remote); g(om, 'push', '-q', '-u', 'origin', 'main');
  const cloud = path.join(dir, 'cloud');
  g(dir, 'clone', '-q', remote, cloud);
  return { om, cloud };
}

// Bătaia din cloud: scrie rândul ei în aceeași listă a lunii, comite și trimite.
function bataiaDinCloud(cloud) {
  fs.mkdirSync(path.join(cloud, 'memorie', 'rulari'), { recursive: true });
  fs.writeFileSync(path.join(cloud, LUNA), `${ANTET}- 2026-12-10T03:07:00.000Z · somnul-locului · sarita · nimic nou\n`);
  g(cloud, 'add', '-A'); g(cloud, 'commit', '-q', '-m', 'Bătaia din cloud'); g(cloud, 'push', '-q');
}

function randNesalvat(om) {
  fs.mkdirSync(path.join(om, 'memorie', 'rulari'), { recursive: true });
  fs.writeFileSync(path.join(om, LUNA), `${ANTET}- 2026-12-06T02:00:00.000Z · somnul-locului · sarita · nimic nou\n`);
}

test('rândul nesalvat al lunii, iar cloudul trimite același fișier: aducerea fără salvare cade', () => {
  const { om, cloud } = locSiCloud();
  randNesalvat(om);
  bataiaDinCloud(cloud);
  // aducerea fără salvare (serverul aplicației, aducerea dinaintea somnului): Git refuză unirea, fișierul neurmărit ar
  // fi suprascris; locul rămâne în urmă cât timp rândul stă nesalvat
  assert.throws(() => sincronizeaza(om, { om: 'liviu', cuSalvare: false }), /Unirea n-a mers/);
  assert.match(g(om, 'status', '--porcelain'), /\?\? memorie\//);
});

test('rândul salvat înainte: lista lunii se unește pe rânduri, cu ambele rulări', () => {
  const { om, cloud } = locSiCloud();
  randNesalvat(om);
  g(om, 'add', '-A'); g(om, 'commit', '-q', '-m', 'Rândul rulării');
  bataiaDinCloud(cloud);
  assert.strictEqual(sincronizeaza(om, { om: 'liviu', cuSalvare: false }).rezultat, 'sincronizat');
  const t = fs.readFileSync(path.join(om, LUNA), 'utf8');
  assert.match(t, /2026-12-06T02:00/);
  assert.match(t, /2026-12-10T03:07/);
  assert.strictEqual(g(om, 'status', '--porcelain'), '');
});
