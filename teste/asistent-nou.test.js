'use strict';
// S282 (§7, „Asistentul nou, făcut în loc”; §19, 161): pagina programului `cunoastere/asistent-nou.md` ajunge în orice
// loc, regulile trimit la ea, iar un rol făcut după pașii ei e citit de program cum spune pagina: pregătit, apoi pornit
// cu onboardingul de făcut, apoi gata de lucru.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { aduceMetodologia, aduceReguli, citesteRoluri, textHarta } = require('../nucleu/harta');
const { verifica } = require('../nucleu/model');

const PROGRAM = path.join(__dirname, '..');
const PAGINA = 'cunoastere/asistent-nou.md';
const sablon = fs.readFileSync(path.join(PROGRAM, 'sabloane', 'loc', PAGINA), 'utf8');

process.env.FOUNDEROS_CLAUDE_HOME = temp('fos-acasa-');
function locPersonal() {
  const personal = path.join(temp('fos-asistent-nou-'), 'personal');
  require('../loc-nou').locNou({ cale: personal, nume: 'Ilinca Marin', fel: 'personal', om: 'ilinca', numeOm: 'Ilinca Marin', asistent: 'Ada' });
  return personal;
}

test('S282: un loc mai vechi primește pagina la pornirea sesiunii, iar regulile lui trimit la ea', () => {
  const loc = locPersonal();
  fs.rmSync(path.join(loc, PAGINA), { force: true });
  const agents = path.join(loc, 'AGENTS.md');
  fs.writeFileSync(agents, fs.readFileSync(agents, 'utf8').split('asistent-nou.md').join('altceva.md'));
  aduceMetodologia(loc);
  aduceReguli(loc);
  assert.strictEqual(fs.readFileSync(path.join(loc, PAGINA), 'utf8'), sablon);
  assert.ok(fs.readFileSync(agents, 'utf8').includes("`asistent-nou.md`"));
  assert.ok(fs.readFileSync(path.join(PROGRAM, 'sabloane', 'loc', 'AGENTS.md'), 'utf8').includes("`asistent-nou.md`"), 'și într-o organizație');
});

test('S282: cei opt pași, în ordine, fiecare cu „Gata când”; fișa vine după nevoie, mandat și surse, iar lucrul singur după probă', () => {
  const pasi = [...sablon.matchAll(/^## (\d)\. (.+)$/gm)].map((m) => [Number(m[1]), m[2]]);
  assert.deepStrictEqual(pasi, [[1, 'Nevoia'], [2, 'E nevoie de un asistent nou?'], [3, 'Mandatul'], [4, 'Sursele'], [5, 'Fișa'], [6, 'Onboardingul'], [7, 'Proba'], [8, 'Ce face singur']]);
  for (const bucata of sablon.split(/^## (?=\d\. )/m).slice(1)) assert.match(bucata, /\*\*Gata când:\*\*/, bucata.slice(0, 40));
  assert.ok(sablon.length <= 5700, `cel mult două pagini scurte: ${sablon.length} caractere`);
});

test('S282: rolul făcut după pagină e pregătit, apoi pornit cu onboardingul de făcut, apoi gata; modelul nu are nimic de spus', () => {
  const loc = locPersonal();
  const dir = path.join(loc, 'roluri', 'finante');
  const fisa = (randuri) => `---\nid: finante\n${randuri}personaj: "Tudor"\nvoce: "calm, pe cifre"\nfunctie: "Finanțele personale"\nse_ocupa_de: "banii omului și ai familiei: ce intră, ce iese, ce urmează de plătit"\nunelte: [email, fisiere]\nface_singur: [citeste, cauta, redacteaza-ciorne]\nintreaba_omul: [trimite-in-afara, sterge]\nnu_face: [plateste, semneaza-in-numele-omului]\n---\n\n# Finanțele personale\n\n## Mandatul\n\nȚin socoteala.\n\n## Responsabilități\n\n- Cheltuielile lunii.\n\n## Cum lucrez\n\n- Întâi citesc [situatia.md](situatia.md).\n`;
  fs.mkdirSync(path.join(dir, 'indrumari'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'caiet.md'), '# Caietul: Finanțele personale\n');
  fs.writeFileSync(path.join(dir, 'situatia.md'), '# Situația\n\n## Conturile\n\nde aflat\n');
  fs.writeFileSync(path.join(dir, 'indrumari', 'onboarding.md'), '# Onboardingul\n');
  const scrie = (r) => { fs.writeFileSync(path.join(dir, 'fisa.md'), fisa(r)); return textHarta(citesteRoluri(loc), { nume: 'Ilinca Marin', fel: 'personal' }); };
  const harta = scrie;

  const pregatit = harta('stare: pregatit\nonboarding: de-facut\n');
  assert.match(pregatit, /Pregătite, nepornite[^\n]*\*\*Tudor\*\*/);
  assert.deepStrictEqual(verifica(loc).filter((x) => /finante/.test(x)), []);

  const pornit = harta('onboarding: de-facut\n');
  assert.match(pornit, /\*\*Tudor\*\*[^\n]*Onboardingul nu e făcut: întâi `roluri\/finante\/indrumari\/onboarding\.md`/);
  // fără prefixul `personal-`, lucrează doar aici: harta îl desparte de rolurile care merg cu omul în organizații
  assert.ok(pornit.indexOf('lucrează doar în locul personal') > 0 && pornit.indexOf('lucrează doar în locul personal') < pornit.indexOf('**Tudor**'));

  assert.doesNotMatch(harta('onboarding: incheiat\n'), /\*\*Tudor\*\*[^\n]*Onboardingul nu e făcut/);
});
