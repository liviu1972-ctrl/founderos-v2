'use strict';
// Aplicația lângă chat (7 dec., hotărârea lui Liviu; §13, §19, 100; `nucleu/deschidere.js`): setarea `deschidere`, implicit
// `claude`; hook-ul de pornire pune cererea pe sesiune și nu mai deschide browserul calculatorului; frâna de la intrare
// dă rândul o singură dată, la primul mesaj al omului din acea sesiune. Testul din v1 pentru „Deschide Puntea în chatul
// nou” (`tests/punte-context.test.js`), adaptat: oprită, nimic; pornită, un singur rând, la primul mesaj, cu adresa;
// compactarea nu-l repetă; un chat nou îl primește din nou; o execuție fără om nu-l primește.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync, execFileSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
const P = require('../nucleu/deschidere');
const setari = require('../nucleu/setari');
const frana = require('../adaptoare/claude/frana');
const { interfataLaPornire } = require('../adaptoare/claude/hook');

const URL = 'http://127.0.0.1:3240/';
function loc({ git = true } = {}) {
  const l = temp('fos-panou-');
  fs.writeFileSync(path.join(l, 'loc.yaml'), 'id: personal\nnume: "Ilinca Marin"\nfel: personal\nlimba: ro\n');
  if (git) execFileSync('git', ['init', '-q'], { cwd: l });
  return l;
}
const fisier = (l) => path.join(l, '.git', 'founderos-deschidere.json');
const areRandul = (s) => typeof s === 'string' && s.includes(`cu url ${URL}`) && s.includes('mcp__Claude_Browser__navigate') && s.includes('mcp__ccd_view__show_pane');

test('setarea „deschidere”: implicit lângă chat; „browser” se scrie în setari.yaml; altă valoare e refuzată', () => {
  const l = path.join(temp('fos-panou-radacina-'), 'personal');
  fs.mkdirSync(l);
  fs.writeFileSync(path.join(l, 'loc.yaml'), 'id: personal\nnume: "Ilinca Marin"\nfel: personal\nlimba: ro\n');
  assert.strictEqual(setari.citeste(l).deschidere, 'claude');
  assert.strictEqual(setari.scrie(l, { deschidere: 'browser' }).deschidere, 'browser');
  assert.match(fs.readFileSync(path.join(l, 'setari.yaml'), 'utf8'), /^deschidere: browser +# unde se deschide aplicația/m);
  assert.throws(() => setari.scrie(l, { deschidere: 'chrome' }), /„deschidere” e una dintre: claude, browser/);
  assert.strictEqual(setari.scrie(l, { deschidere: 'claude' }).deschidere, 'claude');
});

test('cererea pe sesiune: un singur rând, la primul mesaj; compactarea nu o repetă; un chat nou o primește; nimic fără Git, sesiune sau adresă bună', () => {
  const l = loc();
  assert.strictEqual(P.ia(l, { sesiune: 'a' }), '', 'fără cerere, nimic');
  assert.strictEqual(P.cere(l, { sesiune: 'a', url: URL }), true);
  const primul = P.ia(l, { sesiune: 'a' });
  assert.ok(areRandul(primul), primul);
  assert.match(primul, /Nu folosești `preview_start`/);
  assert.match(primul, /nu o pomenești/);
  assert.strictEqual(P.ia(l, { sesiune: 'a' }), '', 'o singură dată pe chat');
  // după compactare, hook-ul de pornire rulează din nou cu aceeași sesiune: cererea nu se repune
  assert.strictEqual(P.cere(l, { sesiune: 'a', url: URL }), false);
  assert.strictEqual(P.ia(l, { sesiune: 'a' }), '');
  // un chat nou (alt id) o primește; două chaturi deodată nu-și iau una alteia rândul
  P.cere(l, { sesiune: 'b', url: URL });
  P.cere(l, { sesiune: 'c', url: URL });
  assert.ok(areRandul(P.ia(l, { sesiune: 'c' })));
  assert.ok(areRandul(P.ia(l, { sesiune: 'b' })));
  // sesiunile mai vechi de o zi se uită
  const ieri = Date.now() - 25 * 3600 * 1000;
  P.cere(l, { sesiune: 'veche', url: URL, acum: ieri });
  P.cere(l, { sesiune: 'd', url: URL });
  assert.ok(!Object.hasOwn(JSON.parse(fs.readFileSync(fisier(l), 'utf8')).sesiuni, 'veche'));
  assert.deepStrictEqual(fs.readdirSync(path.join(l, '.git')).filter((f) => f.startsWith('founderos-deschidere')), ['founderos-deschidere.json'], 'niciun fișier temporar rămas');
  // fără Git, fără sesiune, cu o adresă care nu e a unui server local: nimic
  assert.strictEqual(P.cere(loc({ git: false }), { sesiune: 'a', url: URL }), false);
  assert.strictEqual(P.cere(l, { sesiune: '', url: URL }), false);
  assert.strictEqual(P.cere(l, { sesiune: 'x', url: 'https://altundeva.ro/' }), false);
  assert.strictEqual(P.cere(l, { sesiune: '../x', url: URL }), false);
  // un fișier stricat: nimic, fără eroare
  fs.writeFileSync(fisier(l), '{ stricat');
  assert.strictEqual(P.ia(l, { sesiune: 'd' }), '');
});

test('hook-ul de pornire: la „claude” pune cererea și nu deschide browserul; la „browser” deschide browserul și nu pune cererea', async () => {
  const deschise = [];
  const cereri = [];
  const unelte = { deschide: async (u) => { deschise.push(u); }, deschisa: async () => false, cerePanou: (l, c) => { cereri.push([l, c]); } };
  const pornita = async () => ({ stare: 'pornita', port: 3240, url: URL });
  const rand = await interfataLaPornire('L', { session_id: 's1' }, { env: {}, asigura: pornita, deschidere: 'claude', ...unelte });
  assert.match(rand, /merge la http:\/\/127\.0\.0\.1:3240\/ \(pornită acum\)/);
  assert.deepStrictEqual([deschise, cereri], [[], [['L', { sesiune: 's1', url: URL }]]]);
  await interfataLaPornire('L', { session_id: 's2' }, { env: {}, asigura: pornita, deschidere: 'browser', ...unelte });
  assert.deepStrictEqual([deschise, cereri.length], [[URL], 1]);
  // implicit (fără alegere, sau setările nu se citesc): lângă chat
  await interfataLaPornire(loc(), { session_id: 's3' }, { env: {}, asigura: pornita, ...unelte });
  assert.deepStrictEqual([deschise.length, cereri.length], [1, 2]);
  // o sesiune din pagină și o execuție fără om nu au panou: nicio cerere; nici când aplicația n-a pornit
  await interfataLaPornire('L', { session_id: 's4' }, { env: { FOUNDEROS_SURSA: 'pagina' }, asigura: pornita, deschidere: 'claude', ...unelte });
  await interfataLaPornire('L', { session_id: 's5' }, { env: { CLAUDE_CODE_SESSION_ATTENDED: '0' }, asigura: pornita, deschidere: 'claude', ...unelte });
  await interfataLaPornire('L', { session_id: 's6' }, { env: {}, asigura: async () => ({ stare: 'fara-port', motiv: 'ocupate' }), deschidere: 'claude', ...unelte });
  assert.deepStrictEqual([deschise.length, cereri.length], [1, 2]);
  // o cerere care cade nu strică rândul
  assert.match(await interfataLaPornire('L', { session_id: 's7' }, { env: {}, asigura: pornita, deschidere: 'claude', ...unelte, cerePanou: () => { throw new Error('x'); } }), /pornită acum/);
});

test('frâna de la intrare, ca proces: rândul vine o dată, la primul mesaj al omului; nu pentru pagină, ceas sau o execuție fără om', () => {
  const l = loc();
  const sub = path.join(l, 'cunoastere');
  fs.mkdirSync(sub);
  const mediu = (extra = {}) => { const e = { ...process.env, CLAUDE_PROJECT_DIR: '', ...extra }; for (const k of ['FOUNDEROS_SURSA', 'FOUNDEROS_CEAS', 'CLAUDE_CODE_SESSION_ATTENDED']) if (!(k in extra)) delete e[k]; return e; };
  const mesaj = (sesiune, extra, cwd = l) => {
    const r = spawnSync(process.execPath, [path.join(PROGRAM, 'adaptoare', 'claude', 'frana.js')], { encoding: 'utf8', input: JSON.stringify({ prompt: 'Bună', cwd, session_id: sesiune }), env: mediu(extra) });
    assert.strictEqual(r.status, 0, r.stderr);
    return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.additionalContext : '';
  };
  P.cere(l, { sesiune: 'unu', url: URL });
  // dintr-un subfolder al locului, ca hook-ul de pornire: se urcă până la loc.yaml
  assert.ok(areRandul(mesaj('unu', {}, sub)));
  assert.strictEqual(mesaj('unu'), '', 'al doilea mesaj, nimic');
  P.cere(l, { sesiune: 'doi', url: URL });
  assert.strictEqual(mesaj('doi', { FOUNDEROS_SURSA: 'pagina' }), '');
  assert.strictEqual(mesaj('doi', { CLAUDE_CODE_SESSION_ATTENDED: '0' }), '');
  assert.strictEqual(frana.panouDinMesaj(l, { session_id: 'doi' }, { FOUNDEROS_CEAS: '1' }), '');
  assert.strictEqual(frana.panouDinMesaj(l, { session_id: 'doi', permission_mode: 'dontAsk' }, {}), '');
  assert.ok(areRandul(mesaj('doi')), 'cererea a rămas pentru primul mesaj al omului');
  // în afara unui loc, nimic
  assert.strictEqual(frana.panouDinMesaj(temp('fos-panou-afara-'), { session_id: 'doi' }, {}), '');
});
