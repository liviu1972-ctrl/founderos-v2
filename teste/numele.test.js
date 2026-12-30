'use strict';
// Numele la care vine un asistent (§7, „Numele rolurilor”; §19, 167; S294–S296). Regula numelui la două roluri și
// compararea fără diacritice vin din `tests/identitate.test.js` al v1.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const N = require('../nucleu/numele');
const D = require('../nucleu/asistentul-de-sistem');
const { citesteRoluri, scrieHarta } = require('../nucleu/harta');
const { sertare, cauta } = require('../nucleu/memorie');
const { roluriChemabile, cineVorbeste } = require('../nucleu/conversatii');
const { instaleazaRol } = require('../nucleu/pachet-rol');

function scrie(baza, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(baza, rel)), { recursive: true });
    fs.writeFileSync(path.join(baza, rel), text);
  }
  return baza;
}

const fisaDeSistem = (randuri) => `---\nid: sistem-organizational\n${randuri}voce: "limpede"\nfunctie: "Asistentul de sistem"\nse_ocupa_de: "modelul organizației"\ntitular: ilinca\n---\n\n# Asistentul de sistem\n`;
const cuHolmes = 'personaj: "Sherlock Holmes"\nraspunde_la: [Sherlock, "domnul Holmes"]\n';
const organizatie = (randuri = cuHolmes, altele = {}) => scrie(temp('fos-numele-'), {
  'loc.yaml': 'id: atelier-nord\nnume: "Atelier Nord"\nfel: organizatie\nlimba: ro\n',
  'membri.yaml': 'membri:\n  - id: ilinca\n    nume: "Ilinca Marin"\n    nivel: admin\n',
  'roluri/sistem-organizational/fisa.md': fisaDeSistem(randuri),
  'roluri/calitate/fisa.md': '---\nid: calitate\npersonaj: "Miles O\'Brien"\nfunctie: "Managementul calității"\n---\n',
  'roluri/vanzari/fisa.md': '---\nid: vanzari\npersonaj: "Vera"\nfunctie: "Vânzări"\n---\n',
  'roluri/tipar/fisa.md': '---\nid: tipar\nagent: false\nfunctie: "Tipar"\n---\n',
  ...altele,
});
const idul = (loc, cine) => { const { rol } = N.rolulDupaNume(citesteRoluri(loc), cine); return rol && rol.id; };

test('S294: asistentul vine la personaj, la celelalte nume, la numele canonic și la cele vechi', () => {
  const loc = organizatie();
  for (const cine of ['Sherlock Holmes', 'sherlock', 'Holmes', 'domnul Holmes', 'asistentul de sistem', 'Asistent de sistem', 'asistent sistem', 'asistentului de sistem', 'sistem-organizational', 'asistentul Yobi', 'asistentul sistemului organizațional']) {
    assert.strictEqual(idul(loc, cine), 'sistem-organizational', cine);
  }
  for (const [cine, id] of [["O'Brien", 'calitate'], ['obrien', null], ['asistentul de calitate', 'calitate'], ['managementul calitatii', 'calitate'], ['VERA', 'vanzari'], ['asistentul de vânzări', 'vanzari'], ['vanzari', 'vanzari']]) {
    assert.strictEqual(idul(loc, cine), id, cine);
  }
  for (const cine of ['Yobi', 'asistentul', 'asistent', 'de', '', 'Watson', 'asistentul de marketing']) assert.strictEqual(idul(loc, cine), null, cine);
});

test('S295: un nume la două roluri nu duce la niciunul; verificarea modelului și `rol.js` le spun pe amândouă', () => {
  const loc = organizatie(cuHolmes, { 'roluri/vanzari/fisa.md': '---\nid: vanzari\npersonaj: "Vera"\nraspunde_la: [Șerlock, Sherlock]\nfunctie: "Vânzări"\n---\n' });
  assert.strictEqual(idul(loc, 'Sherlock'), null);
  assert.strictEqual(idul(loc, 'Vera'), 'vanzari');
  assert.throws(() => sertare(loc, 'Sherlock'), /„Sherlock” poate fi .*\(sistem-organizational\) sau .*\(vanzari\): spune-l pe id\./);
  const pb = N.probleme(citesteRoluri(loc), (id) => `roluri/${id}/fisa.md`);
  assert.deepStrictEqual(pb, ['roluri/vanzari/fisa.md: „sherlock” e și numele rolului „sistem-organizational”: cine îl cheamă nu ajunge la niciunul; schimbă unul']);
  assert.deepStrictEqual(N.probleme(citesteRoluri(organizatie()), (id) => id), []);
});

test('raspunde_la: fără dubluri, cel mult 8, la un singur nume și fără listă', () => {
  assert.deepStrictEqual(N.raspundeLa({ raspunde_la: ['Obi', ' obi ', 'Obi-Wan', 'Obi Wan', ''] }), ['Obi', 'Obi-Wan']);
  assert.deepStrictEqual([N.raspundeLa({ raspunde_la: 'Obi' }), N.raspundeLa({}), N.raspundeLa(null)], [['Obi'], [], []]);
  assert.strictEqual(N.raspundeLa({ raspunde_la: [...'abcdefghij'] }).length, 8);
  const loc = organizatie(`personaj: "Obi"\nraspunde_la: [${[...'abcdefghij'].join(', ')}]\n`);
  assert.match(N.probleme(citesteRoluri(loc), (id) => id)[0], /raspunde_la are 10 nume; cel mult 8/);
});

test('S294: harta, sertarele și căutarea spun personajul și celelalte nume; fără personaj, doar numele canonic', () => {
  const loc = organizatie(cuHolmes, { 'memorie/decizii/dec-2026-12-01-lista.md': 'Asistentul Yobi ține lista proceselor.\n' });
  scrieHarta(loc, citesteRoluri(loc), { nume: 'Atelier Nord' });
  const harta = (l) => fs.readFileSync(path.join(l, 'roluri/harta.md'), 'utf8');
  assert.match(harta(loc), /- \*\*Sherlock Holmes\*\*, Asistentul de sistem \(`roluri\/sistem-organizational\/`\): modelul organizației\. Vine și la: Sherlock, domnul Holmes\./);
  const t = sertare(loc, 'asistent sistem').text;
  assert.match(t, /Te cheamă Sherlock Holmes; numele canonic: Asistentul de sistem\. Vii și la: Sherlock, domnul Holmes\. Vocea se simte puțin/);
  assert.deepStrictEqual(cauta(loc, 'ce ține Sherlock Holmes?').rezultate.map((r) => r.fisier).filter((f) => /decizii/.test(f)), ['memorie/decizii/dec-2026-12-01-lista.md']);
  const fara = organizatie('');
  scrieHarta(fara, citesteRoluri(fara), { nume: 'Atelier Nord' });
  assert.match(harta(fara), /- \*\*asistentul de sistem\*\* \(`roluri\/sistem-organizational\/`\): modelul organizației\n/);
  assert.doesNotMatch(sertare(fara, 'asistentul de sistem').text, /Te cheamă/);
});

test('S294: în conversații, asistentul chemat pe oricare nume e responsabilul discuției', () => {
  const roluri = roluriChemabile(organizatie()).filter((r) => !r.personal);
  const raspunde = (om, model = 'Bine.') => { const { responsabil } = cineVorbeste([{ rol: 'om', text: om }, { rol: 'model', text: model }], roluri); return responsabil && responsabil.id; };
  for (const t of ['Sherlock, ce avem azi?', 'Sherlock Holmes, ce avem azi?', 'domnul Holmes, ce avem?', 'asistent sistem, ce avem?', 'Asistentul de sistem, ce avem?']) assert.strictEqual(raspunde(t), 'sistem-organizational', t);
  assert.strictEqual(raspunde('Ce avem azi?', 'De asta se ocupă Sherlock Holmes, asistentul de sistem.\n\nTrei.'), 'sistem-organizational');
  assert.strictEqual(raspunde('Bună ziua, ce avem azi?'), null);
  const fara = roluriChemabile(organizatie('')).filter((r) => !r.personal);
  assert.strictEqual(cineVorbeste([{ rol: 'om', text: 'Ce avem?' }, { rol: 'model', text: 'De asta se ocupă asistentul de sistem.' }], fara).responsabil.id, 'sistem-organizational');
});

test('S296: la aducerea la zi, „Yobi” venit din pachet iese; personajul ales, numele lui și vocea rămân', () => {
  const pachet = (versiune, personaj) => scrie(temp('fos-numele-pachet-'), {
    'pachet.yaml': `id: sistem-organizational\nversiune: ${versiune}\nnume: "Asistentul de sistem"\n`,
    'rol/fisa.md': fisaDeSistem(personaj).replace('titular: ilinca\n', '').replace('# Asistentul', `# ${versiune}: asistentul`),
    'rol/indrumari/onboarding.md': '# Onboarding\n',
  });
  const vechi = pachet('0.1.20', 'personaj: "Yobi"\n');
  const nou = pachet('0.2.0', '');
  const locNou = () => scrie(temp('fos-numele-loc-'), { 'loc.yaml': 'id: atelier-nord\nnume: "Atelier Nord"\nfel: organizatie\n' });
  const fisa = (loc) => fs.readFileSync(path.join(loc, 'roluri/sistem-organizational/fisa.md'), 'utf8');

  const loc = locNou();
  instaleazaRol({ pachet: vechi, loc, titular: 'ilinca' });
  assert.match(fisa(loc), /^personaj: "Yobi"$/m);
  assert.strictEqual(citesteRoluri(loc)[0].nume, D.NUME, 'și înainte de aducerea la zi se citește cu numele nou');
  instaleazaRol({ pachet: nou, loc });
  assert.doesNotMatch(fisa(loc), /^personaj:/m);
  assert.match(fisa(loc), /# 0\.2\.0/);

  // ales de organizație: rămâne, cu tot cu celelalte nume; și „Yobi”, dacă l-a ales cineva după 0.2.0
  const ales = locNou();
  instaleazaRol({ pachet: vechi, titular: 'ilinca', loc: ales, personaj: 'Obi', raspundeLa: ['Kenobi', 'Ben'], voce: 'calm' });
  instaleazaRol({ pachet: nou, loc: ales });
  assert.match(fisa(ales), /^personaj: "Obi"$/m);
  assert.match(fisa(ales), /^raspunde_la: \["Kenobi", "Ben"\]$/m);
  assert.match(fisa(ales), /^voce: "calm"$/m);
  instaleazaRol({ pachet: nou, loc, personaj: 'Yobi' });
  instaleazaRol({ pachet: pachet('0.2.1', ''), loc });
  assert.strictEqual(citesteRoluri(loc)[0].nume, 'Yobi');

  // fișa rescrisă de organizație rămâne a ei, dar fără personajul venit din pachet
  const scrisa = locNou();
  instaleazaRol({ pachet: vechi, titular: 'ilinca', loc: scrisa });
  fs.appendFileSync(path.join(scrisa, 'roluri/sistem-organizational/fisa.md'), '\nRândul organizației.\n');
  instaleazaRol({ pachet: nou, loc: scrisa });
  assert.match(fisa(scrisa), /Rândul organizației\./);
  assert.doesNotMatch(fisa(scrisa), /^personaj:/m);
});
