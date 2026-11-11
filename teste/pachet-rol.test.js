'use strict';
// Rolul prefabricat (§7): instalarea dintr-un pachet și aducerea la zi, fără să se atingă ce e al locului.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { instaleazaRol } = require('../nucleu/pachet-rol');

const PROGRAM = path.join(__dirname, '..');

function scrie(baza, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(baza, rel)), { recursive: true });
    fs.writeFileSync(path.join(baza, rel), text);
  }
}

const fisa = (corp) => `---\nid: ssm-su\npersonaj: "SSM și SU"\nvoce: "precis"\nfunctie: "Securitatea muncii și situații de urgență"\nse_ocupa_de: "instruirile și stingătoarele"\n---\n\n# SSM și SU\n\n${corp}\n`;

function pregateste() {
  const radacina = fs.mkdtempSync(path.join(os.tmpdir(), 'fos-pachet-'));
  const pachet = path.join(radacina, 'pachet');
  const loc = path.join(radacina, 'firma');
  scrie(pachet, {
    'pachet.yaml': 'id: ssm-su\nversiune: 1.0.0\nnume: "SSM și SU"\n',
    'rol/fisa.md': fisa('Mandatul, versiunea 1.'),
    'rol/proceduri/verificare-lunara.md': '# Verificarea lunară\n\nPașii, versiunea 1.\n',
    'rol/proceduri/onboarding.md': '# Onboarding\n\nÎntrebările.\n',
    'rol/cunoastere/ssm.md': '# SSM\n\nLegea, versiunea 1.\n',
    'rol/cunoastere/vechi.md': '# De scos\n',
    'rutine/ssm-su-verificare-lunara.md': '---\nid: ssm-su-verificare-lunara\nrol: ssm-su\nstare: proba\n---\n\nVerificarea lunară.\n',
  });
  scrie(loc, { 'loc.yaml': 'id: firma\nnume: "Firma"\nfel: firma\nadmin_agenti: ana\n' });
  return { radacina, pachet, loc };
}

test('instalarea: fișa cu titularul și versiunea, procedurile, cunoașterea și rutina ajung în loc', () => {
  const { pachet, loc } = pregateste();
  // rolul vine pregătit, nepornit, cu onboardingul de făcut (§7)
  const r = instaleazaRol({ pachet, loc, personaj: 'Tuvok' });
  assert.deepStrictEqual([r.id, r.versiune, r.dinVersiunea, r.noi.length], ['ssm-su', '1.0.0', null, 6]);
  const f = fs.readFileSync(path.join(loc, 'roluri/ssm-su/fisa.md'), 'utf8');
  assert.match(f, /^---\nid: ssm-su\ntitular: ana\nonboarding: de-facut\nstare: pregatit\npachet: "ssm-su@1\.0\.0"\npersonaj: "Tuvok"\nvoce: "precis"\n/);
  assert.ok(fs.existsSync(path.join(loc, 'roluri/ssm-su/proceduri/verificare-lunara.md')));
  assert.ok(fs.existsSync(path.join(loc, 'rutine/ssm-su-verificare-lunara.md')));
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(loc, 'roluri/ssm-su/pachet.json'), 'utf8')).versiune, '1.0.0');
  // a doua rulare cu același pachet nu schimbă nimic
  const r2 = instaleazaRol({ pachet, loc });
  assert.deepStrictEqual([r2.noi, r2.aduseLaZi, r2.pastrate, r2.scoase], [[], [], [], []]);
});

test('aducerea la zi: partea pachetului se înlocuiește, ce e al locului rămâne', () => {
  const { pachet, loc } = pregateste();
  instaleazaRol({ pachet, loc });
  // locul: pornește rolul, încheie onboardingul, îi schimbă personajul, scrie în caiet și își schimbă o procedură
  const caleFisa = path.join(loc, 'roluri/ssm-su/fisa.md');
  fs.writeFileSync(caleFisa, fs.readFileSync(caleFisa, 'utf8').replace('stare: pregatit\n', '').replace('onboarding: de-facut', 'onboarding: incheiat').replace('personaj: "SSM și SU"', 'personaj: "Tuvok"'));
  scrie(loc, { 'roluri/ssm-su/caiet.md': 'Ce am aflat la firmă.\n', 'roluri/ssm-su/proceduri/verificare-lunara.md': '# Verificarea lunară\n\nPașii noștri.\n' });
  // pachetul: versiune nouă, cu fișa și cunoașterea schimbate și un fișier scos
  scrie(pachet, { 'pachet.yaml': 'id: ssm-su\nversiune: 1.1.0\n', 'rol/fisa.md': fisa('Mandatul, versiunea 2.'), 'rol/cunoastere/ssm.md': '# SSM\n\nLegea, versiunea 2.\n', 'rol/proceduri/verificare-lunara.md': '# Verificarea lunară\n\nPașii, versiunea 2.\n' });
  fs.rmSync(path.join(pachet, 'rol/cunoastere/vechi.md'));

  const r = instaleazaRol({ pachet, loc });
  assert.deepStrictEqual([r.dinVersiunea, r.versiune], ['1.0.0', '1.1.0']);
  assert.deepStrictEqual(r.aduseLaZi, ['roluri/ssm-su/cunoastere/ssm.md', 'roluri/ssm-su/fisa.md']);
  assert.deepStrictEqual(r.pastrate, ['roluri/ssm-su/proceduri/verificare-lunara.md']);
  assert.deepStrictEqual(r.scoase, ['roluri/ssm-su/cunoastere/vechi.md']);
  const f = fs.readFileSync(caleFisa, 'utf8');
  assert.match(f, /personaj: "Tuvok"/);
  assert.match(f, /pachet: "ssm-su@1\.1\.0"/);
  assert.match(f, /Mandatul, versiunea 2\./);
  assert.doesNotMatch(f, /stare:/, 'rolul pornit de loc rămâne pornit');
  assert.match(f, /onboarding: incheiat/, 'onboardingul încheiat nu se reia');
  assert.match(fs.readFileSync(path.join(loc, 'roluri/ssm-su/proceduri/verificare-lunara.md'), 'utf8'), /Pașii noștri/);
  assert.strictEqual(fs.readFileSync(path.join(loc, 'roluri/ssm-su/caiet.md'), 'utf8'), 'Ce am aflat la firmă.\n');

  // o fișă cu corpul rescris de loc rămâne a lui; doar versiunea se notează
  fs.writeFileSync(caleFisa, f.replace('Mandatul, versiunea 2.', 'Mandatul nostru.'));
  scrie(pachet, { 'pachet.yaml': 'id: ssm-su\nversiune: 1.2.0\n', 'rol/fisa.md': fisa('Mandatul, versiunea 3.') });
  const r3 = instaleazaRol({ pachet, loc });
  assert.ok(r3.pastrate.includes('roluri/ssm-su/fisa.md'));
  assert.match(fs.readFileSync(caleFisa, 'utf8'), /pachet: "ssm-su@1\.2\.0"[\s\S]*Mandatul nostru\./);
});

test('pachetul nu se pune peste un rol făcut în loc; comanda face agentul și harta', () => {
  const { radacina, pachet, loc } = pregateste();
  scrie(loc, { 'roluri/ssm-su/fisa.md': '---\nid: ssm-su\n---\nFăcut aici.\n' });
  assert.throws(() => instaleazaRol({ pachet, loc }), /făcut aici, nu din pachet/);
  fs.rmSync(path.join(loc, 'roluri'), { recursive: true });
  // un pachet fără onboarding nu e un rol prefabricat
  fs.renameSync(path.join(pachet, 'rol/proceduri/onboarding.md'), path.join(pachet, 'o.md'));
  assert.throws(() => instaleazaRol({ pachet, loc }), /vine cu onboardingul lui/);
  fs.renameSync(path.join(pachet, 'o.md'), path.join(pachet, 'rol/proceduri/onboarding.md'));
  const comanda = (...x) => execFileSync('node', [path.join(PROGRAM, 'rol-din-pachet.js'), pachet, loc, '--personaj', 'Tuvok', ...x],
    { encoding: 'utf8', stdio: 'pipe', env: { ...process.env, FOUNDEROS_CLAUDE_HOME: path.join(radacina, 'profil') } });
  // instalat, rolul e pregătit: fără agent, pe rândul celor nepornite
  comanda();
  assert.match(fs.readFileSync(path.join(loc, 'roluri/harta.md'), 'utf8'), /Pregătite, nepornite[^\n]*\*\*Tuvok\*\*/);
  assert.ok(!fs.existsSync(path.join(loc, '.claude/agents/ssm-su.md')));
  // pornit de om (rândul `stare` scos din fișă): harta spune că prima lui treabă e onboardingul
  const caleFisa = path.join(loc, 'roluri/ssm-su/fisa.md');
  fs.writeFileSync(caleFisa, fs.readFileSync(caleFisa, 'utf8').replace('stare: pregatit\n', ''));
  comanda();
  assert.match(fs.readFileSync(path.join(loc, 'roluri/harta.md'), 'utf8'), /- \*\*Tuvok\*\*, Securitatea muncii și situații de urgență[^\n]*Onboardingul nu e făcut: la prima treabă începe cu `roluri\/ssm-su\/proceduri\/onboarding\.md`\.\n/);
  assert.ok(fs.existsSync(path.join(loc, '.claude/agents/ssm-su.md')));
  // onboardingul încheiat: rândul dispare din hartă
  fs.writeFileSync(caleFisa, fs.readFileSync(caleFisa, 'utf8').replace('onboarding: de-facut', 'onboarding: incheiat'));
  comanda();
  assert.doesNotMatch(fs.readFileSync(path.join(loc, 'roluri/harta.md'), 'utf8'), /Onboardingul nu e făcut/);
});
