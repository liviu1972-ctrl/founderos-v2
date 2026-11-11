'use strict';
// Unirea a două variante ale aceleiași sarcini (§9). Testele sunt cele din v1 (`tests/unire-sarcini.test.js`),
// adaptate la operațiile v2: sarcinile le scrie biblioteca reală, în două „locuri” pornite din aceeași stare,
// iar rezultatul unirii e recitit tot cu biblioteca. La sfârșit, unirea prin sincronizarea reală, cu doi colegi.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const ENV = { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com' };
Object.assign(process.env, ENV);
const s = require('../nucleu/sarcini');
const unire = require('../nucleu/unire-sarcini');
const { sincronizeaza } = require('../nucleu/sincronizare');
const { raportUnite } = require('../adaptoare/claude/hook');

const AICI = { de: 'om:ana', client: 'claude', sesiune: 'sesiune-aici' };
const GITHUB = { de: 'om:radu', client: 'claude', sesiune: 'sesiune-github' };

// O sarcină creată la 08:00, apoi schimbată în două locuri pornite din aceeași stare.
function scena(t, { aici, github }) {
  const loc = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-unire-'));
  fs.mkdirSync(path.join(loc, '.git'));
  t.after(() => fs.rmSync(loc, { recursive: true, force: true }));
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-10-30T08:00:00Z') });
  const la = (ora) => t.mock.timers.setTime(new Date(`2026-10-30T${ora}:00Z`).getTime());
  const S = s.creeaza(loc, { titlu: 'Comandă de hârtie', responsabil: 'rol:knowledge', solicitant: 'om:owner', pasi: ['Cere ofertele', 'Compară'] }, AICI);
  const v = () => s.gaseste(loc, S.id).versiune;
  const unelte = { loc, id: S.id, la, v, pasi: S.pasi };
  const abs = path.join(loc, S.cale);
  const baza = fs.readFileSync(abs, 'utf8');
  aici(unelte);
  const a = fs.readFileSync(abs, 'utf8');
  fs.writeFileSync(abs, baza);
  github(unelte);
  const g = fs.readFileSync(abs, 'utf8');
  const uneste = (extra = {}) => unire.uneste({ baza, a, g, cale: S.cale, cine: { a: 'Ana', g: 'Radu' }, ...extra });
  const citit = (text) => { fs.writeFileSync(abs, text); return s.citeste(loc, S.cale); };
  return { loc, id: S.id, cale: S.cale, baza, a, g, uneste, citit };
}

test('unire sarcini: forma de scriere e cea a bibliotecii', (t) => {
  const loc = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-unire-'));
  fs.mkdirSync(path.join(loc, '.git'));
  t.after(() => fs.rmSync(loc, { recursive: true, force: true }));
  const S = s.creeaza(loc, { titlu: 'Titlu cu „ghilimele”, două puncte: și # diez', responsabil: 'om:ana', descriere: 'Pe\nmai multe rânduri: da.\n\n- listă' }, AICI);
  const text = fs.readFileSync(path.join(loc, S.cale), 'utf8');
  const c = unire.citeste(text);
  assert.ok(c, 'forma bibliotecii e recunoscută');
  assert.strictEqual(unire.compune(c.data, c.descriere), text);
  // și o sarcină de rutină, cu rândurile ei
  const R = s.creeaza(loc, { titlu: 'Rutina', responsabil: 'rol:ssm', rutina: 'ssm-lunar', rulare: 'ssm-lunar@2026-12-01' }, { de: 'rol:ssm' });
  const textR = fs.readFileSync(path.join(loc, R.cale), 'utf8');
  assert.strictEqual(unire.compune(unire.citeste(textR).data, ''), textR);
});

test('unire sarcini: o bifă aici, un comentariu și termenul pe GitHub rămân toate; contribuțiile din ambele locuri se adună', (t) => {
  const x = scena(t, {
    aici: ({ loc, id, la, v, pasi }) => {
      la('09:00'); s.bifeaza(loc, id, { versiune: v(), pas: pasi[0].id }, AICI);
      la('09:05'); s.contribuie(loc, id, { rezumat: 'Am adunat ofertele.' }, { ...AICI, de: 'rol:knowledge' });
    },
    github: ({ loc, id, la, v }) => {
      la('09:10'); s.modifica(loc, id, { versiune: v(), termen: '2026-11-05' }, GITHUB);
      la('09:15'); s.comenteaza(loc, id, { text: 'Sun mâine furnizorul.' }, GITHUB);
      la('09:20'); s.contribuie(loc, id, { rezumat: 'Am verificat prețurile.' }, { ...GITHUB, de: 'rol:knowledge' });
    },
  });
  const r = x.uneste();
  assert.ok(r, 'sarcina se unește');
  assert.deepStrictEqual(r.suprapuneri, []);
  const S = x.citit(r.text);
  assert.strictEqual(S.editataInAfara, false);
  assert.strictEqual(S.pasi[0].gata, true);
  assert.strictEqual(S.termen, '2026-11-05');
  assert.strictEqual(S.comentarii.length, 1);
  assert.deepStrictEqual(S.contributii.map((c) => c.rezumat).sort(), ['Am adunat ofertele.', 'Am verificat prețurile.']);
  assert.ok(S.istoric.some((e) => e.tip === 'pas') && S.istoric.some((e) => e.tip === 'campuri'));
  assert.deepStrictEqual(S.istoric.map((e) => e.la), [...S.istoric.map((e) => e.la)].sort(), 'istoricul, în ordinea timpului');
  assert.strictEqual(S.versiune, Math.max(unire.citeste(x.a).data.versiune, unire.citeste(x.g).data.versiune) + 1, 'peste amândouă versiunile');
});

test('unire sarcini: aceeași cheie schimbată în ambele locuri: rămâne varianta mai nouă, cealaltă intră în istoric', (t) => {
  const x = scena(t, {
    aici: ({ loc, id, la, v }) => { la('09:00'); s.modifica(loc, id, { versiune: v(), titlu: 'Comandă de hârtie, urgent' }, AICI); },
    github: ({ loc, id, la, v }) => { la('09:30'); s.modifica(loc, id, { versiune: v(), titlu: 'Comandă de hârtie A4' }, GITHUB); },
  });
  const r = x.uneste();
  assert.ok(r);
  assert.deepStrictEqual(r.suprapuneri, [{ unde: 'titlul', pierde: 'aici' }]);
  const S = x.citit(r.text);
  assert.strictEqual(S.titlu, 'Comandă de hârtie A4');
  const e = S.istoric[S.istoric.length - 1];
  assert.strictEqual(e.tip, 'suprapunere');
  assert.strictEqual(e.de, 'sistem');
  assert.match(e.ce, /Comandă de hârtie, urgent/);
  assert.match(raportUnite([{ cale: x.cale, titlu: S.titlu, suprapuneri: r.suprapuneri }]), /titlul/);
  assert.strictEqual(raportUnite([{ cale: x.cale, titlu: S.titlu, suprapuneri: [] }]), '', 'o unire fără suprapuneri nu se anunță');
});

test('unire sarcini: starea se unește întreagă; responsabilul cu continuarea lui, la fel', (t) => {
  const x = scena(t, {
    aici: ({ loc, id, la, v }) => { la('09:00'); s.incheie(loc, id, { versiune: v(), rezultat: 'nereusita', explicatie: 'Furnizorul s-a retras.' }, AICI); },
    github: ({ loc, id, la, v }) => { la('09:20'); s.modifica(loc, id, { versiune: v(), stare: 'asteapta', motiv: 'Oferta B.', responsabil: 'om:owner' }, GITHUB); },
  });
  const r = x.uneste();
  assert.ok(r);
  const S = x.citit(r.text);
  // Starea de pe GitHub (mai nouă) rămâne întreagă: fără rezultatul încheierii de aici.
  assert.deepStrictEqual([S.stare, S.motiv, S.rezultat, S.explicatie], ['asteapta', 'Oferta B.', null, null]);
  assert.deepStrictEqual([S.responsabil, S.continua], ['om:owner', null]);
  assert.ok(r.suprapuneri.some((y) => y.unde === 'starea'));
});

test('unire sarcini: un strămoș sarcina-v1 se citește; o variantă editată în afară, cu alt ID sau cu o cheie necunoscută nu se unește singură', (t) => {
  const x = scena(t, {
    aici: ({ loc, id, la, v }) => { la('09:00'); s.modifica(loc, id, { versiune: v(), prioritate: 'ridicata' }, AICI); },
    github: ({ loc, id, la, v }) => { la('09:10'); s.modifica(loc, id, { versiune: v(), ziLucru: '2026-11-02' }, GITHUB); },
  });
  const baza = x.baza.replace('contract: sarcina-v2', 'contract: sarcina-v1')
    .replace(/^(solicitant|continua|continuaMotiv|cerinte|legaturi|contributii|verificari|predare|actiuni|comentarii|cos|creataPrin):.*\n/gm, '');
  assert.ok(unire.citeste(baza, { canonic: false }), 'strămoșul v1 se citește');
  const r = x.uneste({ baza });
  assert.ok(r);
  const S = x.citit(r.text);
  assert.deepStrictEqual([S.prioritate, S.ziLucru], ['ridicata', '2026-11-02']);
  assert.strictEqual(x.uneste({ a: x.a.replace('prioritate: ridicata', 'prioritate: urgenta') }), null, 'editată în afară');
  assert.strictEqual(x.uneste({ g: x.g.replace(/^id: .*$/m, 'id: s-20261030-zzzzzzzz') }), null, 'alt ID');
  assert.strictEqual(x.uneste({ g: x.g.replace(/^titlu:/m, 'culoare: rosie\ntitlu:') }), null, 'cheie necunoscută');
  assert.strictEqual(x.uneste({ cale: 'proiecte/altul/sarcini/x.md' }), null, 'altă cale');
  assert.strictEqual(unire.citeste('---\ncontract: lucrare-v1\ntip: lucrare\n---\n'), null, 'alt fel de fișier');
});

// ---------- Prin sincronizarea reală ----------

const g = (cwd, ...a) => execFileSync('git', a, { cwd, stdio: 'pipe' }).toString();

function doiColegi() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-unire-sync-'));
  const remote = path.join(dir, 'github.git');
  g(dir, 'init', '-q', '--bare', '-b', 'main', remote);
  const a = path.join(dir, 'liviu');
  fs.mkdirSync(a);
  g(a, 'init', '-q', '-b', 'main');
  const S = s.creeaza(a, { titlu: 'Comandă de hârtie', responsabil: 'om:liviu', pasi: ['Cere ofertele'] }, { de: 'om:liviu' });
  g(a, 'add', '-A'); g(a, 'commit', '-q', '-m', 'început');
  g(a, 'remote', 'add', 'origin', remote); g(a, 'push', '-q', '-u', 'origin', 'main');
  const b = path.join(dir, 'madalina');
  g(dir, 'clone', '-q', remote, b);
  return { a, b, S };
}

test('sincronizare: aceeași sarcină schimbată de doi oameni se unește singură, fără variantă și fără sarcină de împăcare', () => {
  const { a, b, S } = doiColegi();
  s.bifeaza(a, S.id, { versiune: 1, pas: S.pasi[0].id }, { de: 'om:liviu' });
  s.modifica(b, S.id, { versiune: 1, termen: '2026-12-01' }, { de: 'om:madalina' });
  s.comenteaza(b, S.id, { text: 'Am sunat furnizorul.' }, { de: 'om:madalina' });
  sincronizeaza(a, { om: 'liviu' });
  const r = sincronizeaza(b, { om: 'madalina' });
  assert.strictEqual(r.rezultat, 'sincronizat');
  assert.deepStrictEqual(r.variante, []);
  assert.deepStrictEqual(r.unite.map((u) => [u.cale, u.suprapuneri]), [[S.cale, []]]);
  assert.deepStrictEqual(fs.readdirSync(path.join(b, 'proiecte', 'general', 'sarcini')), [`${S.id}.md`], 'nicio variantă alături');
  const U = s.gaseste(b, S.id);
  assert.deepStrictEqual([U.pasi[0].gata, U.termen, U.comentarii.length, U.editataInAfara], [true, '2026-12-01', 1, false]);
  // la Liviu ajunge aceeași sarcină unită
  assert.strictEqual(sincronizeaza(a, { om: 'liviu' }).rezultat, 'sincronizat');
  assert.strictEqual(s.gaseste(a, S.id).versiune, U.versiune);
});

test('sincronizare: o sarcină editată de mână într-o parte nu se unește singură; rămân ambele variante', () => {
  const { a, b, S } = doiColegi();
  s.modifica(a, S.id, { versiune: 1, termen: '2026-12-01' }, { de: 'om:liviu' });
  const abs = path.join(b, S.cale);
  fs.writeFileSync(abs, fs.readFileSync(abs, 'utf8').replace('termen: null', 'termen: "2026-12-15"'));
  sincronizeaza(a, { om: 'liviu' });
  const r = sincronizeaza(b, { om: 'madalina' });
  assert.strictEqual(r.variante.length, 1);
  assert.strictEqual(r.unite, undefined);
  assert.match(fs.readFileSync(path.join(b, r.variante[0].varianta), 'utf8'), /2026-12-15/);
});
