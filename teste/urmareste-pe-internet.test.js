'use strict';
// Internetul în procesele recurente (27 nov., hotărârea lui Liviu; §8, §11): acțiunea `citeste-web` (căutarea și
// paginile doar de pe site-urile numite), paza ei (fără conectori alături) și procesul „Urmărește pe internet”, pus de
// asistent din chat cu `instaleaza.js urmareste`.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
const PROFIL = temp('fos-urmareste-profil-');
Object.assign(process.env, {
  GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com',
  GIT_CONFIG_GLOBAL: path.join(PROFIL, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1', FOUNDEROS_CLAUDE_HOME: path.join(PROFIL, 'claude'),
  FOUNDEROS_CALCULATOR: 'calculatorul-ilincai', FOUNDEROS_CLAUDE_CONFIG: path.join(PROFIL, 'claude.json'),
});
delete process.env.FOUNDEROS_OM;
const C = require('../nucleu/conectori');
const I = require('../nucleu/instalare');
const ceas = require('../nucleu/ceas');
const model = require('../nucleu/model');
const { pentruRulare, ALE_PROGRAMULUI } = require('../adaptoare/claude/actiuni');

function locPersonal() {
  const radacina = temp('fos-urmareste-');
  const r = spawnSync(process.execPath, [path.join(PROGRAM, 'instaleaza.js'), '--nume', 'Ilinca Marin', '--email', 'ilinca@exemplu.test', '--asistent', 'Ada', '--radacina', radacina], { encoding: 'utf8', env: process.env });
  assert.strictEqual(r.status, 0, r.stderr);
  return { radacina, personal: path.join(radacina, 'personal') };
}

test('paza internetului: doar cu citeste_din_afara, fără conectori alături, cu site-uri scrise ca nume', () => {
  assert.deepStrictEqual(C.problemeWeb(['citeste-email'], {}), [], 'fără internet: nimic de spus');
  assert.deepStrictEqual(C.problemeWeb(['citeste-web', 'scriere-fisiere'], { citesteDinAfara: true, surse: ['registry.npmjs.org'] }), []);
  assert.match(C.problemeWeb(['citeste-web'], {}).join(), /citeste_din_afara: true/);
  const cuEmail = C.problemeWeb(['citeste-web', 'citeste-email', 'citeste-whatsapp'], { citesteDinAfara: true });
  assert.match(cuEmail.join(), /acțiuni ale conectorilor \(citeste-email, citeste-whatsapp\)/);
  assert.match(C.problemeWeb(['citeste-web'], { citesteDinAfara: true, surse: ['https://x.ro/cale', 'bun.ro'] }).join(), /https:\/\/x\.ro\/cale nu e un site/);
  assert.match(C.problemeWeb(['citeste-email'], { surse: ['x.ro'] }).join(), /surse_web fără citeste-web/);
  // aceeași listă de acțiuni ale programului în paza din nucleu și în harta rulărilor
  for (const x of ALE_PROGRAMULUI) assert.ok(C.ACTIUNI_PROGRAM.includes(x), `${x} lipsește din ACTIUNI_PROGRAM`);
});

test('rularea cu internet: căutarea mereu, paginile doar de pe site-urile numite; fără citeste-web, nimic', () => {
  const u = pentruRulare(['citeste-web'], '/p', { surseWeb: ['registry.npmjs.org', 'github.com'] });
  assert.ok(u.includes('WebSearch'));
  assert.ok(u.includes('WebFetch(domain:registry.npmjs.org)') && u.includes('WebFetch(domain:github.com)'));
  assert.ok(!u.includes('WebFetch'), 'niciodată WebFetch fără domeniu');
  assert.deepStrictEqual(pentruRulare(['citeste-web'], '/p').filter((x) => x.startsWith('Web')), ['WebSearch']);
  assert.ok(!pentruRulare(['citire-fisiere'], '/p', { surseWeb: ['x.ro'] }).some((x) => x.startsWith('Web')));
});

test('„Urmărește pe internet”: pus din chat, trece verificarea, ceasul îl vede și îi dă site-urile; dubluri și site-uri greșite oprite', () => {
  const { radacina, personal } = locPersonal();
  const r = spawnSync(process.execPath, [path.join(PROGRAM, 'instaleaza.js'), 'urmareste', '--id', 'biblioteca-x', '--titlu', 'A apărut biblioteca X?',
    '--ce', 'o versiune nouă a bibliotecii X, după 1.2.3', '--cadenta', 'la-2-zile', '--ore', '10-12', '--surse', 'https://registry.npmjs.org/x,github.com', '--radacina', radacina], { encoding: 'utf8', env: process.env });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /doar de pe registry\.npmjs\.org, github\.com/);
  assert.deepStrictEqual(model.verifica(personal), []);
  const a = fs.readFileSync(path.join(personal, 'operational/procese/biblioteca-x/activitati/urmareste.md'), 'utf8');
  assert.match(a, /^rol: personal-asistent$/m);
  assert.match(a, /^surse_web: \[registry\.npmjs\.org, github\.com\]$/m);
  assert.match(a, /\*\*Ce urmărești:\*\* o versiune nouă a bibliotecii X, după 1\.2\.3/);
  assert.ok(!/\{\{/.test(a + fs.readFileSync(path.join(personal, 'operational/procese/biblioteca-x/proces.md'), 'utf8')), 'nicio variabilă rămasă');
  const p = ceas.citesteProcese(personal).find((x) => x.id === 'biblioteca-x');
  assert.strictEqual(p.cadenta.n, 2);
  const l = ceas.incepe(personal, 'biblioteca-x', { acum: new Date(2027, 0, 12, 10, 30), program: PROGRAM, oricum: true });
  assert.deepStrictEqual(l.unelte, ['citeste-web']);
  assert.deepStrictEqual(l.surseWeb, ['registry.npmjs.org', 'github.com']);
  assert.throws(() => I.urmareste(personal, { id: 'biblioteca-x', titlu: 'T', ce: 'c' }), /există deja/);
  assert.throws(() => I.urmareste(personal, { id: 'alt', titlu: 'T', ce: 'c', surse: ['nu e site'] }), /nu e un site/);
  assert.throws(() => I.urmareste(personal, { id: 'alt', titlu: 'T', ce: 'c', cadenta: 'des' }), /Cadența/);
  // fără site-uri: doar căutarea
  I.urmareste(personal, { id: 'pret-x', titlu: 'Prețul lui X', ce: 'prețul lui X scade sub 100 de lei', cadenta: 'saptamanal' });
  assert.deepStrictEqual(model.verifica(personal), []);
});

test('ceasul nu rulează o activitate cu internet și email la un loc', () => {
  const { personal } = locPersonal();
  I.urmareste(personal, { id: 'amestec', titlu: 'Amestec', ce: 'ceva' });
  const f = path.join(personal, 'operational/procese/amestec/activitati/urmareste.md');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('unelte_permise: [citeste-web]', 'unelte_permise: [citeste-web, citeste-email]'));
  assert.match(model.verifica(personal).join('\n'), /acțiuni ale conectorilor \(citeste-email\)/);
  assert.throws(() => ceas.incepe(personal, 'amestec', { acum: new Date(2027, 0, 12, 10, 30), program: PROGRAM, oricum: true }), /nu rulează până nu se îndreaptă/);
});
