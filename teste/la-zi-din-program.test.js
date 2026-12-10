'use strict';
// Ce aduce programul singur, după un `git pull` (raportul 147b): îndrumările asistentului la pornirea sesiunii din locul
// personal (11) și pagina dimineții rulată în cloud, care nu spune nimic despre organizațiile pe care nu le vede (146c).
// Omul inventat: Ilinca Marin, cu asistenta Ada.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync, execFileSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
const PROFIL = temp('fos-la-zi-profil-');
Object.assign(process.env, {
  GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com',
  GIT_CONFIG_GLOBAL: path.join(PROFIL, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1', FOUNDEROS_CLAUDE_HOME: path.join(PROFIL, 'claude'),
  FOUNDEROS_CALCULATOR: 'calculatorul-ilincai', FOUNDEROS_CLAUDE_CONFIG: path.join(PROFIL, 'claude.json'),
});
delete process.env.FOUNDEROS_OM;

function locPersonal() {
  const radacina = temp('fos-la-zi-');
  const r = spawnSync(process.execPath, [path.join(PROGRAM, 'instaleaza.js'), '--nume', 'Ilinca Marin', '--email', 'ilinca@exemplu.test', '--asistent', 'Ada', '--radacina', radacina], { encoding: 'utf8', env: process.env });
  assert.strictEqual(r.status, 0, r.stderr);
  return path.join(radacina, 'personal');
}

test('147b, 11: îndrumările asistentului se aduc din program la pornirea sesiunii în locul personal, cu commitul lor', () => {
  const personal = locPersonal();
  const f = path.join(personal, 'roluri', 'personal-asistent', 'indrumari', 'ceasul-in-cloud.md');
  const bun = fs.readFileSync(f, 'utf8');
  fs.writeFileSync(f, 'Îndrumarea de la instalare, veche.\n');
  execFileSync('git', ['commit', '-qam', 'forma veche'], { cwd: personal });
  const { indrumarileLaZi } = require('../adaptoare/claude/hook');
  assert.match(indrumarileLaZi(personal), /Îndrumările asistentului, aduse la zi din program: ceasul-in-cloud\.md\./);
  assert.strictEqual(fs.readFileSync(f, 'utf8'), bun);
  assert.strictEqual(execFileSync('git', ['status', '--porcelain'], { cwd: personal, encoding: 'utf8' }).trim(), '', 'salvate în Git');
  assert.strictEqual(indrumarileLaZi(personal), '', 'a doua oară, nimic');
  // într-o organizație nu face nimic
  const org = temp('fos-la-zi-org-');
  fs.writeFileSync(path.join(org, 'loc.yaml'), 'id: delta\nfel: organizatie\n');
  assert.strictEqual(indrumarileLaZi(org), '');
});

test('146c: `consolidare.js dimineata` rulată în cloud nu spune „nimic din organizațiile tale”: spune că nu se văd de acolo', () => {
  const personal = locPersonal();
  const rul = (env) => spawnSync(process.execPath, [path.join(PROGRAM, 'consolidare.js'), 'dimineata', '--loc', personal], { encoding: 'utf8', env: { ...process.env, ...env } });
  assert.match(rul({}).stdout, /Nimic de închis și nimic de aflat din organizațiile tale\./);
  const c = rul({ FOUNDEROS_CALCULATOR: 'cloud' });
  assert.strictEqual(c.status, 0, c.stderr);
  assert.doesNotMatch(c.stdout, /Nimic de închis și nimic de aflat/);
  assert.match(c.stdout, /Organizațiile tale nu se văd din cloud: partea lor lipsește din pagina de azi și nu e o eroare\./);
});
