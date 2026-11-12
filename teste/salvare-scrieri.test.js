'use strict';
// O scriere comite doar fișierele ei (pachetul 17): operațiile contractului, instalarea unei interfețe și contul de
// serviciu al unui conector. Incidentul din proba 14: prima operație din interfață a comis și lucrul nesalvat al
// altei sesiuni (în Zefir, un rând scos din `securitate/proces.md`), iar instalarea a intrat în commitul unei operații.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
Object.assign(process.env, { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com', FOUNDEROS_OM: 'liviu' });
const C = require('../nucleu/contract');
const S = require('../nucleu/sincronizare');
const I = require('../nucleu/interfete');
const P = require('../nucleu/pachete');

const git = (loc, ...a) => execFileSync('git', ['-C', loc, ...a], { encoding: 'utf8' }).trim();
function locCuGit() {
  const r = temp('fos-scrieri-');
  const loc = path.join(r, 'organizatii', 'nord');
  execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), path.join(r, 'personal'), '--nume', 'Liviu', '--fel', 'personal', '--om', 'liviu', '--nume-om', 'Liviu'], { stdio: 'pipe' });
  execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), loc, '--nume', 'Nord', '--fel', 'organizatie', '--om', 'liviu', '--nume-om', 'Liviu'], { stdio: 'pipe' });
  if (!fs.existsSync(path.join(loc, '.git'))) git(loc, 'init', '-q', '-b', 'main');
  git(loc, 'add', '-A');
  try { git(loc, 'commit', '-q', '-m', 'început'); } catch { /* deja comis */ }
  return loc;
}
const fisiereleCommitului = (loc) => git(loc, 'show', '--name-only', '--format=', 'HEAD').split('\n').filter(Boolean).sort();

test('o operație a contractului comite doar fișierele scrise de ea; lucrul nesalvat al altei sesiuni rămâne nesalvat', () => {
  const loc = locCuGit();
  fs.appendFileSync(path.join(loc, 'reguli.md'), '\nUn rând scris de altă sesiune, încă nesalvat.\n');
  fs.writeFileSync(path.join(loc, 'ciorna-altei-sesiuni.md'), 'nesalvat');
  const r = C.executa(loc, 'task.creeaza', { titlu: 'Sună furnizorul', responsabil: 'om:liviu' }, { de: 'om:liviu', client: 'interfata:baza' });
  assert.ok(!r.eroare, JSON.stringify(r.eroare));
  assert.deepStrictEqual(fisiereleCommitului(loc), [r.element.cale]);
  assert.match(git(loc, 'log', '-1', '--format=%s'), /^Interfața: task\.creeaza, om:liviu$/);
  const ramase = git(loc, 'status', '--porcelain');
  assert.match(ramase, /reguli\.md/);
  assert.match(ramase, /ciorna-altei-sesiuni\.md/);
  // un fișier deja nesalvat, schimbat de operație, intră (e scrierea ei)
  const t = r.element;
  const r2 = C.executa(loc, 'task.modifica', { id: t.id, versiune: t.versiune, titlu: 'Sună furnizorul de lemn' }, { de: 'om:liviu' });
  assert.ok(!r2.eroare);
  assert.deepStrictEqual(fisiereleCommitului(loc), [t.cale]);
});

test('salveazaCai: doar căile date; un loc fără Git sau nimic de comis întoarce false', () => {
  const loc = locCuGit();
  fs.writeFileSync(path.join(loc, 'a.md'), 'a');
  fs.writeFileSync(path.join(loc, 'b.md'), 'b');
  assert.strictEqual(S.salveazaCai(loc, 'doar a', ['a.md']), true);
  assert.deepStrictEqual(fisiereleCommitului(loc), ['a.md']);
  assert.strictEqual(S.salveazaCai(loc, 'a, din nou', ['a.md']), false);
  assert.strictEqual(S.salveazaCai(temp('fos-fara-git-'), 'x', ['a.md']), false);
  const inainte = S.nesalvate(loc);
  fs.writeFileSync(path.join(loc, 'b.md'), 'b2');
  fs.writeFileSync(path.join(loc, 'c.md'), 'c');
  assert.deepStrictEqual(S.scrisDe(inainte, S.nesalvate(loc)).sort(), ['b.md', 'c.md']);
});

test('instalarea și scoaterea unei interfețe comit doar interfata/ și loc.yaml', () => {
  const pachete = temp('fos-pachete-17-');
  fs.mkdirSync(path.join(pachete, 'reteta', 'schelet', 'interfata'), { recursive: true });
  fs.writeFileSync(path.join(pachete, 'loc.yaml'), 'id: pachete\nfel: organizatie\n');
  for (const [f, t] of Object.entries({ 'pachet.yaml': 'id: {{id}}\nfel: interfata\nversiune: 0.1.0\nnume: "T"\ndescriere: "T"\ncontract: "{{contract}}"\n', 'fisa.md': '# T\n', 'istoric.md': '# I\n\n## 0.1.0\n' })) fs.writeFileSync(path.join(pachete, 'reteta', 'schelet', 'interfata', f), t);
  git(pachete, 'init', '-q', '-b', 'main');
  const { dir } = P.nou(pachete, 'tabla', { fel: 'interfata' });
  git(pachete, 'add', '-A'); git(pachete, 'commit', '-q', '-m', 'tabla'); git(pachete, 'tag', '-a', 'tabla-0.1.0', '-m', 't');
  const loc = locCuGit();
  fs.appendFileSync(path.join(loc, 'reguli.md'), '\nnesalvat\n');
  I.instaleaza({ pachet: dir, loc });
  const f = fisiereleCommitului(loc);
  assert.ok(f.includes('loc.yaml') && f.includes('interfata/pagina/index.html') && f.every((x) => x === 'loc.yaml' || x.startsWith('interfata/')), f.join(', '));
  I.scoate(loc);
  assert.ok(fisiereleCommitului(loc).every((x) => x === 'loc.yaml' || x.startsWith('interfata/')));
  assert.match(git(loc, 'status', '--porcelain'), /reguli\.md/);
});

test('contul de serviciu al unui conector, declarat și retras, comite doar loc.yaml al organizației', () => {
  const Cn = require('../nucleu/conectori');
  const loc = locCuGit();
  fs.appendFileSync(path.join(loc, 'reguli.md'), '\nnesalvat\n');
  const retras = Cn.retrageContul(loc, 'nimic');
  assert.strictEqual(retras, false);
  fs.appendFileSync(path.join(loc, 'loc.yaml'), 'conturi_de_serviciu:\n  - { conector: casuta, la: liviu, din: 2026-11-12 }\n');
  git(loc, 'add', 'loc.yaml'); git(loc, 'commit', '-q', '-m', 'cont');
  assert.strictEqual(Cn.retrageContul(loc, 'casuta'), true);
  assert.deepStrictEqual(fisiereleCommitului(loc), ['loc.yaml']);
  assert.match(git(loc, 'status', '--porcelain'), /reguli\.md/);
});
