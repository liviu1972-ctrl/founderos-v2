'use strict';
// Ce aduce programul singur, după un `git pull` (raportul 147b): îndrumările asistentului la pornirea sesiunii din locul
// personal (11) și paginile dimineții și a serii, care citesc doar locul personal, oriunde ar rula (§19, 128).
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

test('147b, 11: îndrumările asistentului personal se aduc din program la pornirea sesiunii în locul personal, cu commitul lor', () => {
  const personal = locPersonal();
  const f = path.join(personal, 'roluri', 'personal-asistent', 'indrumari', 'ceasul-in-cloud.md');
  const bun = fs.readFileSync(f, 'utf8');
  fs.writeFileSync(f, 'Îndrumarea de la instalare, veche.\n');
  execFileSync('git', ['commit', '-qam', 'forma veche'], { cwd: personal });
  const { indrumarileLaZi } = require('../adaptoare/claude/hook');
  assert.match(indrumarileLaZi(personal), /Îndrumările asistentului personal, aduse la zi din program: ceasul-in-cloud\.md\./);
  assert.strictEqual(fs.readFileSync(f, 'utf8'), bun);
  assert.strictEqual(execFileSync('git', ['status', '--porcelain'], { cwd: personal, encoding: 'utf8' }).trim(), '', 'salvate în Git');
  assert.strictEqual(indrumarileLaZi(personal), '', 'a doua oară, nimic');
  // într-o organizație nu face nimic
  const org = temp('fos-la-zi-org-');
  fs.writeFileSync(path.join(org, 'loc.yaml'), 'id: delta\nfel: organizatie\n');
  assert.strictEqual(indrumarileLaZi(org), '');
});

// §19, 128 (hotărârea lui Liviu, 10 dec.): paginile dimineții și a serii citesc doar locul personal, oriunde ar rula.
// Ce citește pagina din program sunt comenzile numite în procedură; fiecare dă același lucru pe calculator, cu
// organizația alături, și în cloud, unde clona locului personal e singură.
test('128: pagina dimineții și a serii, aceeași pe calculator și în cloud când omul are și o organizație', () => {
  const personal = locPersonal();
  const radacina = path.dirname(personal);
  // organizația Delta, alături, cu Ilinca și un task al ei încheiat azi, și „Țin de Delta” nehotărât în locul personal
  const om = require('../nucleu/structura').membri(personal)[0];
  require('../loc-nou').locNou({ cale: path.join(radacina, 'organizatii', 'delta'), nume: 'Delta', fel: 'organizatie', om, numeOm: 'Ilinca Marin', faraAsistentulDeSistem: true });
  const org = path.join(radacina, 'organizatii', 'delta');
  const azi = require('../nucleu/structura').ziLocala();
  const t = spawnSync(process.execPath, [path.join(PROGRAM, 'task.js'), 'creeaza', JSON.stringify({ titlu: 'Oferta pentru Lumina', responsabil: `om:${om}` }), '--loc', org], { encoding: 'utf8', env: { ...process.env, FOUNDEROS_OM: om } });
  assert.strictEqual(t.status, 0, t.stderr);
  fs.mkdirSync(path.join(personal, 'memorie'), { recursive: true });
  fs.writeFileSync(path.join(personal, 'memorie', 'tin-de.md'), `# Țin de organizațiile tale\n\n- ${azi} · discuția „Planul” · spus de om: Delta plătește la 45 de zile. \`n-ab12 ×1 ${azi} · ține de delta · nehotărât · aflat ${azi}\`\n`);
  const deRulat = [];
  for (const id of ['dimineata', 'seara']) {
    const sablon = fs.readFileSync(path.join(PROGRAM, 'sabloane', 'procese', id, 'activitati', id === 'dimineata' ? 'pregateste-dimineata.md' : 'rezuma-seara.md'), 'utf8');
    // procedura nu trimite la organizații: nici comanda rândurilor din ele, nici folderele lor
    assert.doesNotMatch(sablon, /consolidare\.js" dimineata|\.\.\/organizatii|--loc <calea|Țin de <organizație>|Se închid cu un cuvânt|<organizația, dacă/, id);
    assert.match(sablon, /Organizațiile omului nu le citești/, id);
    for (const m of sablon.matchAll(/`node "<program>\/([a-z-]+\.js)" ([^`]*)`/g)) deRulat.push([m[1], ...m[2].replace(/<data paginii de dinainte>/, azi).split(/\s+/).filter(Boolean)]);
  }
  assert.ok(deRulat.length >= 3, JSON.stringify(deRulat));
  const rul = (c, env) => spawnSync(process.execPath, [path.join(PROGRAM, c[0]), ...c.slice(1), '--loc', personal], { encoding: 'utf8', env: { ...process.env, ...env } });
  for (const c of deRulat) {
    const calc = rul(c, {});
    assert.strictEqual(calc.status, 0, `${c.join(' ')}: ${calc.stderr}`);
    // în cloud, clona locului personal e singură: organizațiile de alături nu sunt
    const cloud = path.join(temp('fos-la-zi-cloud-'), 'personal');
    fs.cpSync(personal, cloud, { recursive: true });
    const nor = spawnSync(process.execPath, [path.join(PROGRAM, c[0]), ...c.slice(1), '--loc', cloud], { encoding: 'utf8', env: { ...process.env, FOUNDEROS_CALCULATOR: 'cloud', FOUNDEROS_OM: om } });
    assert.strictEqual(nor.status, 0, `${c.join(' ')}, în cloud: ${nor.stderr}`);
    assert.strictEqual(nor.stdout.split(cloud).join('<loc>'), calc.stdout.split(personal).join('<loc>'), c.join(' '));
    assert.doesNotMatch(calc.stdout, /Delta|Lumina/, c.join(' '));
  }
});
