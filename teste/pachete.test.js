'use strict';
// Pachetele la sursa lor (§7): scheletul din rețeta locului pachetelor, verificarea pe piese și pe convenții,
// publicarea cu tag, formularele organizației și aducerea la zi doar din versiuni publicate.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const P = require('../nucleu/pachete');
const { instaleazaRol, aduceLaZiRolurile } = require('../nucleu/pachet-rol');
const { pentruRulare } = require('../adaptoare/claude/actiuni');

const PROGRAM = path.join(__dirname, '..');
const GIT = ['-c', 'user.name=Test', '-c', 'user.email=test@example.com'];

function scrie(baza, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(baza, rel)), { recursive: true });
    fs.writeFileSync(path.join(baza, rel), text);
  }
}

// Un loc al pachetelor cu o rețetă mică: baza (ce e la toate) și câte o parte pentru biblioteca și calendar.
function locPachete() {
  const loc = temp('fos-pachete-');
  scrie(loc, {
    'loc.yaml': 'id: pachete\nnume: "Pachetele"\nfel: organizatie\nadmin_agenti: liviu\n',
    'reteta/conventii.yaml': 'reteta: 2\nmarcaj_neverificat: "[de verificat]"\nloc_gol: "[de completat"\nmarcaje_retrase: ["[SURSĂ]", "NEVERIFICAT"]\nformulare: [organizatia.md, biblioteca/semne.md, evidente/evidenta.md]\nschelet:\n  texte-oficiale: [biblioteca]\n  carti-de-referinta: [biblioteca]\nsectiuni:\n  rol/fisa.md: [Mandatul, Cum lucrez]\n',
    'reteta/schelet/baza/pachet.yaml': 'id: {{id}}\nversiune: 0.1.0\nnume: "{{nume}}"\ndescriere: "[de completat: ce face rolul, într-o frază]"\nreteta: {{reteta}}\npiese: {{piese}}\nformulare: []\n',
    'reteta/schelet/baza/istoric.md': '# Istoricul pachetului\n\n## 0.1.0, prima formă\n\nFăcut din schelet.\n',
    'reteta/schelet/baza/rol/fisa.md': '---\nid: {{id}}\npersonaj: "[de completat: personajul, un nume cu care e chemat]"\nvoce: "[de completat: cum vorbește]"\nfunctie: "x"\nse_ocupa_de: "x"\nface_singur: [citeste]\nintreaba_omul: [trimite-in-afara]\nnu_face: [semneaza]\n---\n\n# {{nume}}\n\n## Mandatul\n\n[de completat: ce ține rolul la zi?]\n\n## Cum lucrez\n\nÎntâi [onboardingul](indrumari/onboarding.md).\n<!-- doar: texte-oficiale, carti-de-referinta -->\n- Cărțile mele: [biblioteca](indrumari/biblioteca.md).\n<!-- /doar -->\n- Gata.\n',
    'reteta/schelet/baza/rol/organizatia.md': '# Ce știu despre organizație\n',
    'reteta/schelet/baza/rol/schimbari.md': '# Ce s-a schimbat\n',
    'reteta/schelet/baza/rol/cunoastere/meserie.md': '# Meseria\n',
    'reteta/schelet/baza/rol/indrumari/onboarding.md': '# Onboardingul\n',
    'reteta/schelet/baza/rol/indrumari/schimbari.md': '# Când pachetul aduce schimbări\n',
    'reteta/schelet/baza/procese/{{id}}-lucru/proces.md': '---\nid: {{id}}-lucru\ntitlu: "Lucrul"\nmacroproces: flux-de-valoare\nstare: activ\nrezultat: "x"\ndeclansator: { fel: om }\nactivitati: [lucru]\n---\n',
    'reteta/schelet/baza/procese/{{id}}-lucru/activitati/lucru.md': '---\nid: lucru\ntitlu: "Lucrul"\nrol: {{id}}\nfel_de_lucru: asistat\n---\n\n## Pași\n\n1. Citește [ce știi despre organizație](../../../../roluri/{{id}}/organizatia.md)\n',
    'reteta/schelet/biblioteca/rol/indrumari/biblioteca.md': '# Biblioteca\n\nÎncep de la [cuprins](../biblioteca/cuprins.md).\n',
    'reteta/schelet/biblioteca/rol/biblioteca/semne.md': '# Semnele locului\n',
    'reteta/schelet/calendar/rol/cunoastere/calendar.md': '# Calendarul\n',
    'reteta/schelet/evidente/rol/evidente/evidenta.md': '# Evidența\n',
  });
  execFileSync('git', [...GIT, '-C', loc, 'init', '-q', '-b', 'main']);
  return loc;
}

// Locurile goale ale scheletului, completate: ce face omul cu agentul, activitate cu activitate.
const completeaza = (dir) => {
  for (const rel of ['pachet.yaml', 'rol/fisa.md']) fs.writeFileSync(path.join(dir, rel), fs.readFileSync(path.join(dir, rel), 'utf8').replace(/\[de completat:[^\]]*\]/g, 'completat'));
};
const carte = '---\ntitlu: "Metoda"\nfel: metoda\nputere: sfatuieste\npentru: "cum se face"\nse_verifica: niciodata\n---\n\n# Metoda\n\n## Capitolul 1\n\nText.\n';

test('nou: scheletul aduce ce e la toate și doar piesele spuse „da”; locurile goale rămân cu întrebarea lor', () => {
  const loc = locPachete();
  const r = P.nou(loc, 'kaizen', { piese: ['carti-de-referinta', 'calendar'], nume: 'Kaizen' });
  const dir = path.join(loc, 'pachete/kaizen');
  assert.deepStrictEqual(r.formulare, ['organizatia.md', 'biblioteca/semne.md']);
  assert.match(fs.readFileSync(path.join(dir, 'pachet.yaml'), 'utf8'), /^reteta: 2\npiese: \[carti-de-referinta, calendar\]\nformulare: \[organizatia\.md, biblioteca\/semne\.md\]$/m);
  for (const rel of ['rol/indrumari/biblioteca.md', 'rol/cunoastere/calendar.md', 'procese/kaizen-lucru/activitati/lucru.md']) assert.ok(fs.existsSync(path.join(dir, rel)), rel);
  assert.ok(!fs.existsSync(path.join(dir, 'rol/evidente')), 'fără evidențe: piesa n-a fost cerută');
  assert.match(fs.readFileSync(path.join(dir, 'rol/fisa.md'), 'utf8'), /\(indrumari\/onboarding\.md\)\.\n- Cărțile mele: \[biblioteca\]\(indrumari\/biblioteca\.md\)\.\n- Gata\.\n$/);
  assert.match(fs.readFileSync(path.join(dir, 'procese/kaizen-lucru/activitati/lucru.md'), 'utf8'), /rol: kaizen\n[\s\S]*roluri\/kaizen\/organizatia\.md/);
  // verificarea spune locurile goale și piesa fără cărți
  const pr = P.verifica(dir);
  assert.ok(pr.includes('pachet.yaml: [de completat: ce face rolul, într-o frază]') && pr.includes('rol/fisa.md: [de completat: cum vorbește]'), pr.join('\n'));
  assert.ok(pr.includes('rol/biblioteca/: nu are nicio carte, deși pachetul are bibliotecă'));
  assert.throws(() => P.nou(loc, 'kaizen'), /există deja/);
  assert.throws(() => P.nou(loc, 'altul', { piese: ['bucatarie'] }), /Piese necunoscute: bucatarie/);
});

test('verifica: un pachet completat trece, instalat cu tot cu procese și legături; ce iese din structură se spune', () => {
  const loc = locPachete();
  P.nou(loc, 'kaizen', { piese: ['carti-de-referinta'], nume: 'Kaizen' });
  const dir = path.join(loc, 'pachete/kaizen');
  completeaza(dir);
  scrie(dir, { 'rol/biblioteca/metoda.md': carte });
  assert.deepStrictEqual(P.verifica(dir), []);
  // ce iese din structură: o carte urmărită la sursă fără piesa ei, calendar nedeclarat, marcaj retras,
  // activitate a altui rol, pași nenumerotați, secțiune cerută de convenții, o legătură ruptă, cuprinsul în pachet
  scrie(dir, {
    'rol/biblioteca/legea.md': '---\ntitlu: "Legea"\nfel: lege\nputere: obliga\npentru: "x"\nsursa: https://exemplu.ro\nverificat_la: 2026-11-12\nse_verifica: lunar\namprenta: abc\n---\n\n# Legea\n',
    'rol/biblioteca/fara-putere.md': '---\ntitlu: "Fără putere"\nfel: metoda\npentru: "x"\nse_verifica: niciodata\n---\n\n# Fără putere\n',
    'rol/biblioteca/putere-straina.md': '---\ntitlu: "Putere străină"\nfel: metoda\nputere: porunceste\npentru: "x"\nse_verifica: niciodata\n---\n\n# Putere străină\n',
    'rol/biblioteca/cuprins.md': '# Cuprins\n',
    'rol/cunoastere/calendar.md': '# Calendarul\n',
    'rol/cunoastere/meserie.md': '# Meseria\n\nRegula X [SURSĂ].\n',
    'procese/kaizen-lucru/activitati/alta.md': '---\nid: alta\nrol: altcineva\nfel_de_lucru: asistat\n---\n\n## Pași\n\n- Fără număr\n\nVezi [harta](../../../../roluri/kaizen/lipsa.md).\n',
  });
  fs.writeFileSync(path.join(dir, 'rol/fisa.md'), fs.readFileSync(path.join(dir, 'rol/fisa.md'), 'utf8').replace('## Cum lucrez', '## Altfel'));
  const pr = P.verifica(dir);
  for (const asteptat of [
    /^rol\/biblioteca\/: cărți urmărite la sursă fără piesa texte-oficiale: legea\.md$/,
    /^rol\/biblioteca\/cuprins\.md: îl face locul/,
    // puterea cărții (memoria agenților, §7): lipsă sau necunoscută
    /^rol\/biblioteca\/fara-putere\.md: antetul cărții nu are `putere` \(obliga, sfatuieste, descrie\)$/,
    /^rol\/biblioteca\/putere-straina\.md: putere „porunceste”: obliga, sfatuieste, descrie$/,
    /^rol\/cunoastere\/calendar\.md: pachetul are calendar, dar nu declară piesa$/,
    /^rol\/cunoastere\/meserie\.md: marcajul „\[SURSĂ\]”: se scrie „\[de verificat\]”$/,
    /^procese\/kaizen-lucru\/activitati\/alta\.md: rol: „altcineva”, nu „kaizen”$/,
    /^procese\/kaizen-lucru\/activitati\/alta\.md: `## Pași` au rânduri nenumerotate$/,
    /^rol\/fisa\.md: nu are secțiunea „## Cum lucrez”$/,
    /^instalat: .*activitatea nu e numită în proces\.md/,
    /^procese\/kaizen-lucru\/activitati\/alta\.md: legătura „\.\.\/\.\.\/\.\.\/\.\.\/roluri\/kaizen\/lipsa\.md” nu duce nicăieri/,
  ]) assert.ok(pr.some((x) => asteptat.test(x)), `${asteptat}\n${pr.join('\n')}`);
  assert.ok(!pr.some((x) => /legea\.md: .*putere/.test(x)), 'o putere cunoscută trece');
});

test('verifica: rețeta crescută face pachetele vechi „de adus la zi”; un pachet fără loc al pachetelor are doar invarianții', () => {
  const loc = locPachete();
  P.nou(loc, 'kaizen', { nume: 'Kaizen' });
  const dir = path.join(loc, 'pachete/kaizen');
  completeaza(dir);
  assert.match(fs.readFileSync(path.join(dir, 'rol/fisa.md'), 'utf8'), /\(indrumari\/onboarding\.md\)\.\n- Gata\.\n$/, 'fără bibliotecă, rândul ei pleacă');
  assert.deepStrictEqual(P.verifica(dir), []);
  // o idee valabilă pentru toate: rețeta trece la 3 și cere o secțiune nouă în fișă
  const c = path.join(loc, 'reteta/conventii.yaml');
  fs.writeFileSync(c, fs.readFileSync(c, 'utf8').replace('reteta: 2', 'reteta: 3').replace('[Mandatul, Cum lucrez]', '[Mandatul, Cum lucrez, Cum mă măsor]'));
  assert.deepStrictEqual(P.verifica(dir), [
    'pachet.yaml: făcut după rețeta 2; rețeta e acum la 3: de adus la zi (vezi reteta/istoric.md)',
    'rol/fisa.md: nu are secțiunea „## Cum mă măsor”',
  ]);
  // singur, în afara locului pachetelor: doar ce cere programul
  const singur = path.join(temp('fos-singur-'), 'kaizen');
  fs.cpSync(dir, singur, { recursive: true });
  assert.deepStrictEqual(P.verifica(singur), []);
  fs.rmSync(path.join(singur, 'rol/indrumari/schimbari.md'));
  fs.writeFileSync(path.join(singur, 'pachet.yaml'), fs.readFileSync(path.join(singur, 'pachet.yaml'), 'utf8').replace('formulare: [organizatia.md]', 'formulare: []'));
  assert.deepStrictEqual(P.verifica(singur, { instalare: false }), ['rol/indrumari/schimbari.md: lipsește', 'pachet.yaml: `formulare` nu are `organizatia.md`: ce află rolul despre organizație']);
});

test('publica: verificarea trebuie să treacă, versiunea primește tagul o singură dată; organizația ia doar ce e publicat', () => {
  const loc = locPachete();
  P.nou(loc, 'kaizen', { nume: 'Kaizen' });
  const dir = path.join(loc, 'pachete/kaizen');
  assert.throws(() => P.publica(dir), /nu trece verificarea; nu se publică[\s\S]*\[de completat: cum vorbește\]/);
  completeaza(dir);
  const env = { ...process.env, GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 't@example.com' };
  const cmd = (...a) => execFileSync('node', [path.join(PROGRAM, 'pachet.js'), ...a, '--loc', loc], { encoding: 'utf8', stdio: 'pipe', env });
  // cu un depozit la distanță, publicarea nu trimite nimic: tagul pleacă la sincronizarea locului (09)
  const remote = temp('fos-remote-');
  execFileSync('git', ['init', '-q', '--bare', remote]);
  execFileSync('git', ['-C', loc, 'remote', 'add', 'origin', remote]);
  assert.match(cmd('publica', 'kaizen'), /Publicat: kaizen-0\.1\.0; folderul pachetului comis; tagul pleacă la depozitul de la distanță la sincronizarea locului\./);
  assert.strictEqual(execFileSync('git', ['-C', remote, 'tag', '-l'], { encoding: 'utf8' }).trim(), '', 'niciun tag trimis');
  assert.deepStrictEqual(P.versiuni(dir, 'kaizen'), ['0.1.0']);
  assert.throws(() => cmd('publica', 'kaizen'), /e deja publicată/);
  assert.match(cmd('lista'), /kaizen: în lucru 0\.1\.0, publicată 0\.1\.0; rețeta 2;/);
  // organizația: instalarea din versiunea publicată; lucrul de după publicare nu ajunge la ea
  const org = temp('fos-org-');
  scrie(org, { 'loc.yaml': 'id: org\nnume: "Org"\nfel: organizatie\nadmin_agenti: ana\n', 'membri.yaml': 'membri:\n  - id: ana\n    nume: Ana\n    nivel: admin\n' });
  execFileSync('node', [path.join(PROGRAM, 'rol-din-pachet.js'), dir, org], { stdio: 'pipe', env: { ...env, FOUNDEROS_CLAUDE_HOME: path.join(org, '..', 'profil') } });
  const m = JSON.parse(fs.readFileSync(path.join(org, 'roluri/kaizen/pachet.json'), 'utf8'));
  assert.deepStrictEqual([m.versiune, m.sursa, m.formulare], ['0.1.0', path.relative(org, dir).split(path.sep).join('/'), ['organizatia.md']]);
  assert.ok(!fs.existsSync(path.join(org, 'roluri/kaizen/istoric.md')), 'istoricul pachetului nu ajunge în organizație');
  scrie(dir, { 'pachet.yaml': fs.readFileSync(path.join(dir, 'pachet.yaml'), 'utf8').replace('0.1.0', '0.2.0'), 'rol/cunoastere/meserie.md': '# Meseria, în lucru\n' });
  assert.deepStrictEqual(aduceLaZiRolurile(org, { retea: false }), []);
  fs.appendFileSync(path.join(dir, 'istoric.md'), '\n## 0.2.0, meseria\n\nMai mult.\n');
  P.publica(dir);
  const [r] = aduceLaZiRolurile(org, { retea: false });
  assert.deepStrictEqual([r.dinVersiunea, r.versiune], ['0.1.0', '0.2.0']);
  assert.match(fs.readFileSync(path.join(org, 'roluri/kaizen/cunoastere/meserie.md'), 'utf8'), /în lucru/);
});

test('formularele: vin o dată și rămân ale organizației; o schimbare de formă ajunge prin lista schimbărilor', () => {
  const radacina = temp('fos-formular-');
  const pachet = path.join(radacina, 'p');
  const loc = path.join(radacina, 'org');
  scrie(pachet, {
    'pachet.yaml': 'id: rol-x\nversiune: 1.0.0\nformulare: [organizatia.md, evidente/evidenta.md]\n',
    'rol/fisa.md': '---\nid: rol-x\npersonaj: "X"\n---\n\n# X\n',
    'rol/indrumari/onboarding.md': '# Onboarding\n',
    'rol/organizatia.md': '# Organizația\n\n- Numele:\n',
    'rol/evidente/evidenta.md': '| Ce | Când |\n',
    'rol/schimbari.md': '# Schimbări\n',
  });
  scrie(loc, { 'loc.yaml': 'id: org\nnume: "Org"\nfel: organizatie\nadmin_agenti: ana\n' });
  instaleazaRol({ pachet, loc, pornit: true });
  const rol = path.join(loc, 'roluri/rol-x');
  fs.writeFileSync(path.join(rol, 'fisa.md'), fs.readFileSync(path.join(rol, 'fisa.md'), 'utf8').replace('onboarding: de-facut', 'onboarding: incheiat'));
  // forma se schimbă la sursă: un rând nou în formular, nescris de organizație; un formular scos din pachet
  scrie(pachet, { 'pachet.yaml': 'id: rol-x\nversiune: 1.1.0\nformulare: [organizatia.md]\n', 'rol/organizatia.md': '# Organizația\n\n- Numele:\n- Adresa:\n',
    'rol/schimbari.md': '# Schimbări\n\n## 1.1.0\n\nÎn organizatia.md se adaugă rândul „Adresa”.\n' });
  fs.rmSync(path.join(pachet, 'rol/evidente'), { recursive: true });
  const r = instaleazaRol({ pachet, loc });
  assert.strictEqual(fs.readFileSync(path.join(rol, 'organizatia.md'), 'utf8'), '# Organizația\n\n- Numele:\n', 'formularul nu se înlocuiește');
  assert.ok(fs.existsSync(path.join(rol, 'evidente/evidenta.md')), 'nici nu se scoate');
  assert.deepStrictEqual([r.aduseLaZi, r.scoase], [['roluri/rol-x/schimbari.md'], []]);
  assert.match(fs.readFileSync(path.join(rol, 'fisa.md'), 'utf8'), /^schimbari: de-citit$/m);
});

test('rularea autonomă: doar activitatea cu `verifica-carti` poate verifica și publica pachetele', () => {
  const cu = pentruRulare(['citire-fisiere', 'verifica-carti'], '/p');
  assert.ok(cu.includes('Bash(node "/p/carti.js" verifica:*)') && cu.includes('PowerShell(node "/p/pachet.js" publica:*)'));
  assert.ok(!pentruRulare(['citire-fisiere', 'scriere-fisiere'], '/p').some((x) => /carti\.js|pachet\.js/.test(x)));
});

test('lista schimbărilor în timpul onboardingului: „de-citit” doar dacă organizația a scris deja într-un formular (§7, 04c)', () => {
  const radacina = temp('fos-onb-');
  const pachet = path.join(radacina, 'p');
  const fisa = '---\nid: rol-y\npersonaj: "Y"\n---\n\n# Y\n';
  scrie(pachet, {
    'pachet.yaml': 'id: rol-y\nversiune: 1.0.0\nformulare: [organizatia.md]\n',
    'rol/fisa.md': fisa,
    'rol/indrumari/onboarding.md': '# Onboarding\n',
    'rol/organizatia.md': '# Organizația\n\n- Numele:\n',
    'rol/schimbari.md': '# Schimbări\n',
  });
  const versiuneNoua = () => scrie(pachet, { 'pachet.yaml': 'id: rol-y\nversiune: 1.1.0\nformulare: [organizatia.md]\n', 'rol/schimbari.md': '# Schimbări\n\n## 1.1.0\n\nÎn organizatia.md se adaugă „Adresa”.\n' });
  const loc = (nume) => { const l = path.join(radacina, nume); scrie(l, { 'loc.yaml': `id: ${nume}\nnume: "O"\nfel: organizatie\nadmin_agenti: ana\n` }); return l; };
  const deCitit = (l) => /^schimbari: de-citit$/m.test(fs.readFileSync(path.join(l, 'roluri/rol-y/fisa.md'), 'utf8'));
  // un rol pornit care n-a început onboardingul: citește totul de la început, fără rând
  const neinceput = loc('neinceput');
  instaleazaRol({ pachet, loc: neinceput, pornit: true });
  // un rol care a început onboardingul: a scris deja în organizatia.md
  const inceput = loc('inceput');
  instaleazaRol({ pachet, loc: inceput, pornit: true });
  fs.writeFileSync(path.join(inceput, 'roluri/rol-y/organizatia.md'), '# Organizația\n\n- Numele: Atelierul (12 nov., spus de om)\n');
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(inceput, 'roluri/rol-y/pachet.json'), 'utf8')).formulare_puse['roluri/rol-y/organizatia.md'].length, 16);
  versiuneNoua();
  instaleazaRol({ pachet, loc: neinceput });
  instaleazaRol({ pachet, loc: inceput });
  assert.deepStrictEqual([deCitit(neinceput), deCitit(inceput)], [false, true]);
  // harta le spune pe amândouă: onboardingul de terminat și schimbările de citit
  const { citesteRoluri, textHarta } = require('../nucleu/harta');
  const harta = textHarta(citesteRoluri(inceput), { nume: 'O', fel: 'organizatie' });
  assert.match(harta, /Onboardingul nu e făcut[^\n]*Pachetul lui a adus schimbări: la prima treabă începe cu `roluri\/rol-y\/schimbari\.md`/);
  assert.match(require('../nucleu/memorie').sertare(inceput, 'rol-y').text, /onboardingul nu e făcut[\s\S]*pachetul tău a adus schimbări/);
});

test('personajul: verifica refuză numele pachetului sau al funcției; instalarea îl schimbă cu --personaj, fără editarea fișei (09)', () => {
  const loc = locPachete();
  P.nou(loc, 'kaizen', { nume: 'Kaizen (probă)' });
  const dir = path.join(loc, 'pachete/kaizen');
  completeaza(dir);
  const fisa = path.join(dir, 'rol/fisa.md');
  fs.writeFileSync(fisa, fs.readFileSync(fisa, 'utf8').replace('personaj: "completat"', 'personaj: "Kaizen"'));
  assert.ok(P.verifica(dir).some((x) => /personajul \(„Kaizen”\) e numele pachetului/.test(x)), 'numele pachetului, fără „(probă)”');
  fs.writeFileSync(fisa, fs.readFileSync(fisa, 'utf8').replace('personaj: "Kaizen"', 'personaj: "Mira"'));
  assert.deepStrictEqual(P.verifica(dir), []);
  P.publica(dir);
  const org = temp('fos-org-');
  scrie(org, { 'loc.yaml': 'id: org\nnume: "Org"\nfel: organizatie\nadmin_agenti: ana\n', 'membri.yaml': 'membri:\n  - id: ana\n    nume: Ana\n    nivel: admin\n' });
  const instaleaza = (...a) => execFileSync('node', [path.join(PROGRAM, 'rol-din-pachet.js'), dir, org, ...a], { stdio: 'pipe', env: { ...process.env, FOUNDEROS_CLAUDE_HOME: path.join(org, '..', 'profil') } });
  instaleaza();
  const f = path.join(org, 'roluri/kaizen/fisa.md');
  assert.match(fs.readFileSync(f, 'utf8'), /^personaj: "Mira"$/m);
  // un rol instalat, cu fișa schimbată de loc (onboardingul a scris în ea), primește personajul nou din instalare
  fs.appendFileSync(f, '\nO notă a locului.\n');
  instaleaza('--personaj', 'Tess');
  const t = fs.readFileSync(f, 'utf8');
  assert.match(t, /^personaj: "Tess"$/m);
  assert.match(t, /O notă a locului\./, 'corpul locului rămâne');
});

test('rețeta 3: piesa `verificari`, golurile spuse cinstit („[de aflat: …]”) care se publică, avertismentele care nu opresc', () => {
  const loc = locPachete();
  P.nou(loc, 'kaizen', { piese: ['carti-de-referinta'], nume: 'Kaizen' });
  const dir = path.join(loc, 'pachete/kaizen');
  completeaza(dir);
  scrie(dir, { 'rol/biblioteca/metoda.md': carte });
  assert.deepStrictEqual(P.verifica(dir), []);
  assert.deepStrictEqual(P.semnale(dir), { avertismente: [], deAflat: [] });
  // piesa `verificari`: formularul „ce verific aici și când”, al organizației
  const yaml = path.join(dir, 'pachet.yaml');
  fs.writeFileSync(yaml, fs.readFileSync(yaml, 'utf8').replace('piese: [carti-de-referinta]', 'piese: [carti-de-referinta, verificari]'));
  assert.deepStrictEqual(P.verifica(dir), ['rol/verificari.md: lipsește (pachetul are verificări): ce verifică rolul aici și când']);
  scrie(dir, { 'rol/verificari.md': '# Ce verific aici și când\n' });
  assert.deepStrictEqual(P.verifica(dir), ['pachet.yaml: `formulare` nu are `verificari.md`: ce verifică rolul e al organizației, umplut la onboarding']);
  fs.writeFileSync(yaml, fs.readFileSync(yaml, 'utf8').replace(/^formulare: \[(.*)\]$/m, 'formulare: [$1, verificari.md]'));
  assert.deepStrictEqual(P.verifica(dir), []);
  assert.deepStrictEqual(P.semnale(dir).avertismente, ['procese/: piesa verificari, dar niciun proces pe timp: formularul „ce verific aici și când” îl citește procesul periodic al rolului']);
  // procesul periodic care citește formularul: pe timp, cu o frecvență obișnuită; pornește doar când are ce arăta
  scrie(dir, {
    'procese/kaizen-verificare/proces.md': '---\nid: kaizen-verificare\ntitlu: "Verificarea"\nmacroproces: flux-de-valoare\nrezultat: "ce e de făcut"\ndeclansator:\n  fel: timp\n  cadenta: lunar\n  fereastra: zi-lucratoare\n  doar_daca: observatii-vechi:14\nactivitati: [verificare]\n---\n',
    'procese/kaizen-verificare/activitati/verificare.md': '---\nid: verificare\ntitlu: "Verificarea"\nrol: kaizen\nfel_de_lucru: autonom\nunelte_permise: [citire-fisiere]\n---\n\n## Pași\n\n1. Citește [ce verific](../../../../roluri/kaizen/verificari.md)\n',
  });
  assert.deepStrictEqual([P.verifica(dir), P.semnale(dir).avertismente], [[], []]);
  // golul spus cinstit: informație, nu problemă
  scrie(dir, { 'rol/cunoastere/meserie.md': '# Meseria\n\nPragul de la care se cere comitetul: [de aflat: pragul exact, la ITM].\n' });
  assert.deepStrictEqual(P.verifica(dir), []);
  assert.deepStrictEqual(P.semnale(dir).deAflat, ['rol/cunoastere/meserie.md: [de aflat: pragul exact, la ITM]']);
  // avertismentele: `memorie:` în fișă, semnele în altă formă, un proces de somn
  const fisa = path.join(dir, 'rol/fisa.md');
  fs.writeFileSync(fisa, fs.readFileSync(fisa, 'utf8').replace('functie: "x"', 'functie: "x"\nmemorie: mare'));
  scrie(dir, {
    'rol/biblioteca/semne.md': '# Semnele locului\n\n## Semnele\n\n- metoda#Capitolul 1 · cum lucrăm\n- Capitolul 1 din metodă: îl folosim des\n- legea#Articolul 1 · instruirea\n\n```\n- exemplu fără formă, în cod\n```\n',
    'procese/kaizen-somn/proces.md': '---\nid: kaizen-somn\ntitlu: "Somnul"\nmacroproces: flux-de-valoare\nrezultat: "x"\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  fereastra: noaptea\nactivitati: [somn]\n---\n',
    'procese/kaizen-somn/activitati/somn.md': '---\nid: somn\ntitlu: "Somnul"\nrol: kaizen\nfel_de_lucru: autonom\nprin: somn\n---\n',
  });
  assert.deepStrictEqual(P.verifica(dir), [], 'avertismentele nu sunt probleme');
  assert.deepStrictEqual(P.semnale(dir).avertismente, [
    'rol/fisa.md: `memorie:` e alegerea locului (treapta de memorie a asistentului, „medie” fără rând): pachetul n-o pune, altfel o impune la prima instalare',
    'rol/biblioteca/semne.md: rândul 6 nu are forma semnelor („- <carte>#<titlu> · <la ce>” sau „- nu ne privește: <carte>[#<titlu>] · <de ce>”): programul nu-l citește',
    'rol/biblioteca/semne.md: rândul 7 trimite la cartea „legea”, care nu e în bibliotecă',
    'procese/kaizen-somn/activitati/somn.md: activitate `prin: somn`: somnul e al locului (îl pune programul în fiecare organizație), nu vine dintr-un pachet',
  ]);
  // publicarea trece, cu golurile spuse; comanda le arată
  const env = { ...process.env, GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 't@example.com' };
  const cmd = (...a) => execFileSync('node', [path.join(PROGRAM, 'pachet.js'), ...a, '--loc', loc], { encoding: 'utf8', stdio: 'pipe', env });
  const v = cmd('verifica', 'kaizen');
  assert.match(v, /^kaizen: trece\n {2}4 avertismente \(nu opresc publicarea\):\n[\s\S]* {2}un gol spus \(„\[de aflat: …\]”, se publică așa\):\n {4}rol\/cunoastere\/meserie\.md: \[de aflat: pragul exact, la ITM\]\n$/);
  assert.match(cmd('publica', 'kaizen'), /^Publicat: kaizen-0\.1\.0/);
  // `[de completat` rămâne problemă
  scrie(dir, { 'rol/cunoastere/meserie.md': '# Meseria\n\n[de completat: pragul]\n' });
  assert.deepStrictEqual(P.verifica(dir), ['rol/cunoastere/meserie.md: [de completat: pragul]']);
  assert.ok(P.PIESE.includes('verificari'));
});

// 14 dec. (arhitectura coach-ului, punctul 11): un pachet personal se verifică într-un loc personal de probă, unde merg
// regulile locului personal (`prin: scrie-omului`); un pachet de organizație cu aceeași activitate e oprit.
test('verifica: un pachet `personal-…` se instalează de probă într-un loc personal; unul de organizație, într-o organizație', () => {
  const loc = locPachete();
  const scrieOmului = (id) => ({
    [`procese/${id}-lucru/proces.md`]: `---\nid: ${id}-lucru\ntitlu: "Lucrul"\nstare: activ\nrezultat: "x"\ndeclansator: { fel: om }\nactivitati: [lucru, spune]\n---\n`,
    [`procese/${id}-lucru/activitati/spune.md`]: `---\nid: spune\ntitlu: "Spune-mi"\nrol: ${id}\nfel_de_lucru: autonom\nprin: scrie-omului\ncanal: slack\n---\n\n## Pași\n\n1. Îi scrie omului rezultatul.\n`,
  });
  for (const id of ['personal-coach', 'kaizen']) {
    P.nou(loc, id, { piese: [], nume: id === 'kaizen' ? 'Kaizen' : 'Coach personal' });
    const dir = path.join(loc, 'pachete', id);
    completeaza(dir);
    scrie(dir, scrieOmului(id));
  }
  const coach = P.verifica(path.join(loc, 'pachete', 'personal-coach'));
  assert.ok(!coach.some((x) => /scrie-omului/.test(x)), coach.join('\n'));
  assert.ok(!coach.some((x) => /^instalat: pachetul nu se instalează/.test(x)), coach.join('\n'));
  const org = P.verifica(path.join(loc, 'pachete', 'kaizen'));
  assert.ok(org.some((x) => /^instalat: .*prin scrie-omului: merge doar în locul personal/.test(x)), org.join('\n'));
});
