'use strict';
// Instalarea nivelului 2, organizația (docs/niveluri/nivelul-2-plan.md §2 și §3): comenzile `instaleaza.js organizatie`,
// `organizatie copie` și `intra`, și verificarea nivelului 2 pe fiecare organizație de pe calculator. Doi oameni
// inventați, pe două „calculatoare” (două rădăcini, fiecare cu identitatea Git globală, profilul Claude și numele
// calculatorului ei), cu un depozit `file://` între ele în locul GitHub-ului (ca proba 11 din 12 nov.): Ilinca Marin,
// fondatoarea „Atelier Nord”, cu asistenta Ada, și Sorin Pop, colegul, cu asistentul Max.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync, spawnSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
delete process.env.FOUNDEROS_OM;
for (const k of ['GIT_AUTHOR_NAME', 'GIT_AUTHOR_EMAIL', 'GIT_COMMITTER_NAME', 'GIT_COMMITTER_EMAIL']) delete process.env[k];
const publica = require('./publica');
const I = require('../nucleu/instalare');
const ceas = require('../nucleu/ceas');
const { idOrganizatie } = require('../instaleaza');

// Un calculator: profilul (identitatea Git globală, profilul Claude) și rădăcina founderOS.
function calculator(nume) {
  const profil = temp(`fos-n2-${nume}-profil-`);
  fs.writeFileSync(path.join(profil, 'gitconfig'), '');
  const env = {
    ...process.env, GIT_CONFIG_GLOBAL: path.join(profil, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1', FOUNDEROS_CLAUDE_HOME: path.join(profil, 'claude'),
    FOUNDEROS_CALCULATOR: `calculatorul-${nume}`, FOUNDEROS_CLAUDE_CONFIG: path.join(profil, 'claude.json'), FOUNDEROS_STARE: path.join(profil, 'stare'),
  };
  const radacina = temp(`fos-n2-${nume}-`);
  const instaleaza = (...args) => spawnSync(process.execPath, [path.join(PROGRAM, 'instaleaza.js'), '--radacina', radacina, ...args], { encoding: 'utf8', env });
  const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', env, stdio: 'pipe' }).trim();
  const stare = () => JSON.parse(instaleaza('stare', '--json').stdout);
  return { radacina, env, instaleaza, git, stare, org: (id) => path.join(radacina, 'organizatii', id) };
}
const ILINCA = ['--nume', 'Ilinca Marin', '--email', 'ilinca@exemplu.test', '--asistent', 'Ada'];
const SORIN = ['--nume', 'Sorin Pop', '--email', 'sorin@exemplu.test', '--asistent', 'Max'];
const pas = (v, id) => v.pasi.find((p) => p.id === id);
const adresa = (dir) => `file:///${dir.replace(/\\/g, '/').replace(/^\/+/, '')}`;
const depozitGol = (nume) => { const d = path.join(temp('fos-n2-depozit-'), `${nume}.git`); execFileSync('git', ['init', '-q', '--bare', '-b', 'main', d]); return d; };
const scrie = (baza, fisiere) => { for (const [rel, text] of Object.entries(fisiere)) { fs.mkdirSync(path.dirname(path.join(baza, rel)), { recursive: true }); fs.writeFileSync(path.join(baza, rel), text); } };

// Instantaneul fișierelor unui folder (fără .git), ca să se vadă că a doua rulare nu schimbă nimic.
function instantaneu(dir) {
  const r = {};
  const mergi = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name === '.git') continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) mergi(p); else r[path.relative(dir, p)] = crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex');
    }
  };
  mergi(dir);
  return r;
}

test('id-ul organizației, din tot numele', () => {
  assert.strictEqual(idOrganizatie('Atelier Nord'), 'atelier-nord');
  assert.strictEqual(idOrganizatie('  Cartobello Shăp & Co.'), 'cartobello-shap-co');
  assert.strictEqual(idOrganizatie(''), '');
});

test('scenariul A: fondatoarea face organizația de două ori, cu asistentul de sistem din program; verificarea, cu toți pașii ei', () => {
  const A = calculator('ilinca');
  // fără nivelul 1: oprire, cu ce face întâi
  const fara = A.instaleaza('organizatie', '--nume', 'Atelier Nord');
  assert.strictEqual(fara.status, 1);
  assert.match(fara.stderr, /^Întâi nivelul 1: locul personal nu e pe acest calculator/);
  assert.strictEqual(A.instaleaza(...ILINCA).status, 0);
  assert.match(A.instaleaza('organizatie').stderr, /Spune numele organizației/);
  assert.match(A.instaleaza('organizatie', '--nume', 'X', '--id', 'Nu Merge').stderr, /Id-ul organizației e din litere mici/);

  const r = A.instaleaza('organizatie', '--nume', 'Atelier Nord');
  assert.strictEqual(r.status, 0, r.stderr);
  const org = A.org('atelier-nord');
  assert.match(r.stdout, /^- Organizația „Atelier Nord” e făcută, în .*atelier-nord\. Tu \(Ilinca Marin\) ești responsabilul ei, admin și administratorul agenților/);
  assert.match(r.stdout, /- Asistentul de sistem e pus, pornit, cu tine titular și onboardingul de făcut\./);
  assert.match(r.stdout, /\n\nOrganizația „Atelier Nord”, instalarea, nivelul 2: \d+ din \d+ pași\.\n/);
  assert.match(r.stdout, /Ce faci acum: /);
  const loc = fs.readFileSync(path.join(org, 'loc.yaml'), 'utf8');
  assert.match(loc, /^admin_agenti: ilinca/m);
  assert.match(loc, /^responsabil: om:ilinca/m);
  assert.match(fs.readFileSync(path.join(org, 'membri.yaml'), 'utf8'), /- id: ilinca\n {4}nume: Ilinca Marin\n {4}nivel: admin/);
  assert.ok(fs.existsSync(path.join(org, 'operational/procese/consolidare/proces.md')), 'somnul locului');
  assert.strictEqual(A.git(org, 'status', '--porcelain'), '', 'totul e în Git');

  // a doua rulare: nimic schimbat
  const inainte = instantaneu(org);
  const commituri = A.git(org, 'rev-list', '--count', 'HEAD');
  const r2 = A.instaleaza('organizatie', '--nume', 'Atelier Nord');
  assert.strictEqual(r2.status, 0, r2.stderr);
  assert.match(r2.stdout, /^- Organizația „Atelier Nord” era deja, în .*: o las cum e\./);
  assert.deepStrictEqual(instantaneu(org), inainte);
  assert.strictEqual(A.git(org, 'rev-list', '--count', 'HEAD'), commituri);
  assert.match(A.instaleaza('organizatie', '--id', 'atelier-nord').stdout, /era deja/);
  assert.match(A.instaleaza('organizatie', '--id', 'alta').stderr, /Organizația „alta” nu e pe acest calculator: o faci cu --nume/);

  // verificarea: fondatoarea vede toți pașii, în ordinea planului
  const s = A.stare();
  assert.strictEqual(s.nivel, 1, 'întâi nivelul 1, ca înainte');
  assert.strictEqual(s.organizatii.length, 1);
  const v = s.organizatii[0];
  assert.deepStrictEqual([v.nivel, v.rol, v.organizatie.id, v.organizatie.nume], [2, 'fondator', 'atelier-nord', 'Atelier Nord']);
  assert.deepStrictEqual(v.pasi.map((p) => p.id), ['nivel-1', 'loc-organizatie', 'organizatie-deschisa', 'git-nume', 'asistentul-de-sistem', 'strategie', 'copie-organizatie', 'colegii', 'primul-proces', 'somn-organizatie']);
  assert.strictEqual(pas(v, 'nivel-1').stare, 'de_facut');
  assert.match(pas(v, 'nivel-1').cum, /^Întâi termini nivelul 1, în locul personal\. Pasul rămas: /);
  assert.strictEqual(pas(v, 'loc-organizatie').stare, 'facut');
  assert.strictEqual(pas(v, 'git-nume').stare, 'facut');
  assert.strictEqual(pas(v, 'git-nume').urma, 'pe disc: „Ilinca Marin”');
  assert.strictEqual(pas(v, 'organizatie-deschisa').stare, 'de_facut');
  assert.match(pas(v, 'organizatie-deschisa').cum, /folderul .*atelier-nord .*Acolo scrii: „asistentul de sistem, hai să facem onboardingul”\.$/);
  assert.strictEqual(pas(v, 'asistentul-de-sistem').stare, 'de_facut');
  assert.match(pas(v, 'asistentul-de-sistem').cum, /scrii: „asistentul de sistem, hai să facem onboardingul”\.$/);
  // un singur membru: copia și colegii sunt „dacă vrei”
  assert.deepStrictEqual([pas(v, 'copie-organizatie').optional, pas(v, 'colegii').optional], [true, true]);
  assert.match(pas(v, 'copie-organizatie').cum, /organizatie copie <adresa> --loc atelier-nord/);
  assert.match(pas(v, 'somn-organizatie').cum, /^Nu e nimic de făcut: ceasul acestui calculator rulează somnul organizației/);

  // textul: întâi nivelul 1, apoi organizația
  const t = A.instaleaza('stare').stdout;
  assert.ok(t.indexOf('Instalarea, nivelul 1') < t.indexOf('Organizația „Atelier Nord”, instalarea, nivelul 2'), t);

  // pașii se bifează din urmele lor
  fs.writeFileSync(path.join(org, '.git', 'founderos-captate.json'), '{}');
  scrie(org, {
    'crestere/strategii/crestere.md': '---\ntitlu: "Creșterea atelierului"\n---\n',
    'crestere/proiecte/implementare/proiect.md': '---\ntitlu: "Implementarea founderOS"\nstrategie: crestere\n---\n',
    'operational/procese/oferte/proces.md': '---\nid: oferte\ntitlu: "Ofertarea"\nstare: activ\ndeclansator:\n  fel: om\nactivitati: [creare-oferta]\n---\n',
    'operational/procese/oferte/activitati/creare-oferta.md': '---\nid: creare-oferta\ntitlu: "Creare ofertă"\nrol: sistem-organizational\nfel_de_lucru: manual\n---\n',
    // o cutie a hărții, fără activități (onboardingul asistentului de sistem): nu e încă „primul proces”
    'operational/procese/livrare/proces.md': '---\nid: livrare\ntitlu: "Livrarea"\nstare: proba\ndeclansator:\n  fel: om\nactivitati: []\n---\n',
  });
  ceas.scrieRand(org, { inceput: '2026-12-02T01:00:00Z', id: 'consolidare', rezultat: 'sarita', rezumat: 'nimic nou' });
  let w = A.stare().organizatii[0];
  assert.strictEqual(pas(w, 'organizatie-deschisa').stare, 'facut');
  assert.deepStrictEqual([pas(w, 'strategie').stare, pas(w, 'strategie').urma], ['facut', 'pe disc: „Creșterea atelierului”, cu proiectul „Implementarea founderOS”']);
  assert.strictEqual(pas(w, 'primul-proces').stare, 'de_facut', 'un proces nepăstrat în Git nu se numără');
  assert.deepStrictEqual([pas(w, 'somn-organizatie').stare, pas(w, 'somn-organizatie').urma], ['facut', 'pe disc: prima rulare, 2 dec.']);
  A.git(org, 'add', '-A');
  A.git(org, 'commit', '-qm', 'Ofertarea');
  w = A.stare().organizatii[0];
  assert.deepStrictEqual([pas(w, 'primul-proces').stare, pas(w, 'primul-proces').urma], ['facut', 'pe disc: „Ofertarea”']);

  // un atelier (locul pachetelor) nu e organizație de verificat
  scrie(A.org('pachete'), { 'loc.yaml': 'id: pachete\nnume: "Pachetele"\nfel: organizatie\natelier: true\n' });
  assert.deepStrictEqual(A.stare().organizatii.map((x) => x.organizatie.id), ['atelier-nord']);
});

test('copia organizației: legată de un depozit gol, a doua oară neschimbată; depozitul negol și altul: oprire', () => {
  const A = calculator('ilinca');
  assert.strictEqual(A.instaleaza(...ILINCA).status, 0);
  assert.strictEqual(A.instaleaza('organizatie', '--nume', 'Atelier Nord').status, 0);
  const org = A.org('atelier-nord');
  assert.match(A.instaleaza('organizatie', 'copie').stderr, /Spune adresa depozitului: node instaleaza\.js organizatie copie <adresa>/);
  assert.match(A.instaleaza('organizatie', 'copie', 'github.com/ilinca/x').stderr, /nu arată a adresă de depozit/);
  assert.match(A.instaleaza('organizatie', 'copie', 'file:///c:/x.git', '--loc', 'nu-e').stderr, /Nu găsesc organizația „nu-e”/);

  // un depozit cu un README: oprire, nimic legat
  const strain = depozitGol('cu-readme');
  const lucru = temp('fos-n2-readme-');
  execFileSync('git', ['clone', '-q', strain, lucru], { stdio: 'ignore' });
  fs.writeFileSync(path.join(lucru, 'README.md'), '# atelier-nord\n');
  execFileSync('git', ['-C', lucru, 'add', '-A']);
  execFileSync('git', ['-C', lucru, '-c', 'user.name=GitHub', '-c', 'user.email=gh@exemplu.test', 'commit', '-qm', 'Initial commit']);
  execFileSync('git', ['-C', lucru, 'push', '-q', 'origin', 'HEAD:main']);
  const negol = A.instaleaza('organizatie', 'copie', adresa(strain));
  assert.strictEqual(negol.status, 1);
  assert.match(negol.stderr, /nu e gol: are commituri care nu sunt ale acestui loc/);
  assert.strictEqual(A.git(org, 'remote'), '');

  // depozitul gol: legat, urcat; fără --loc, singura organizație
  const d = depozitGol('atelier-nord');
  const r = A.instaleaza('organizatie', 'copie', adresa(d));
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /^Organizația „Atelier Nord” e legată de file:\/\/\/.*atelier-nord\.git \(ramura main\) și a ajuns acolo \(\d+ commituri\)\./);
  assert.match(r.stdout, /Un coleg intră, .* rulând pe calculatorul lui: node ".*instaleaza\.js" intra file:\/\/\/.*atelier-nord\.git\n$/);
  assert.strictEqual(A.git(org, 'rev-parse', '--abbrev-ref', '@{u}'), 'origin/main');
  const p = pas(A.stare().organizatii[0], 'copie-organizatie');
  assert.strictEqual(p.stare, 'facut');
  assert.match(p.urma, /^pe disc: legată de file:\/\/\/.*atelier-nord\.git, ultimul commit e acolo$/);
  assert.match(A.instaleaza('organizatie', 'copie', adresa(d), '--loc', 'atelier-nord').stdout, /era deja legată de .*, iar ultimul commit e acolo\. N-am schimbat nimic\./);

  // alt depozit: oprire, legătura rămâne
  const dublu = A.instaleaza('organizatie', 'copie', adresa(depozitGol('altul')));
  assert.strictEqual(dublu.status, 1);
  assert.match(dublu.stderr, /^Locul organizației „Atelier Nord” e legat deja de alt depozit/);
  assert.strictEqual(A.git(org, 'remote', 'get-url', 'origin'), adresa(d));
  // locul personal nu se leagă pe aici
  assert.match(A.instaleaza('organizatie', 'copie', adresa(d), '--loc', path.join(A.radacina, 'personal')).stderr, /Locul personal se leagă cu instaleaza\.js copie <adresa>/);
});

test('scenariul B: colegul intră (nemembru, apoi membru; numele din Git nepotrivit, apoi potrivit); „a lucrat aici”, din autorii commiturilor', () => {
  const A = calculator('ilinca');
  const B = calculator('sorin');
  assert.strictEqual(A.instaleaza(...ILINCA).status, 0);
  assert.strictEqual(A.instaleaza('organizatie', '--nume', 'Atelier Nord').status, 0);
  const orgA = A.org('atelier-nord');
  const d = depozitGol('atelier-nord');
  assert.strictEqual(A.instaleaza('organizatie', 'copie', adresa(d)).status, 0);

  // colegul fără nivelul 1: oprire
  assert.match(B.instaleaza('intra', adresa(d)).stderr, /^Întâi nivelul 1/);
  // numele lui din Git, altul decât în membri (de pe vremea altei instalări)
  B.git(B.radacina, 'config', '--global', 'user.name', 'S. Pop');
  assert.strictEqual(B.instaleaza(...SORIN).status, 0);
  assert.match(B.instaleaza('intra').stderr, /Spune adresa depozitului organizației/);
  assert.match(B.instaleaza('intra', 'github.com/x').stderr, /nu arată a adresă de depozit/);
  // un depozit care nu e o organizație: oprire, nimic pus pe calculator
  const strain = depozitGol('altceva');
  const lucru = temp('fos-n2-altceva-');
  execFileSync('git', ['clone', '-q', strain, lucru], { stdio: 'ignore' });
  fs.writeFileSync(path.join(lucru, 'x.md'), 'x\n');
  execFileSync('git', ['-C', lucru, 'add', '-A']);
  execFileSync('git', ['-C', lucru, '-c', 'user.name=X', '-c', 'user.email=x@exemplu.test', 'commit', '-qm', 'x']);
  execFileSync('git', ['-C', lucru, 'push', '-q', 'origin', 'HEAD:main']);
  assert.match(B.instaleaza('intra', adresa(strain)).stderr, /nu e o organizație founderOS/);
  assert.deepStrictEqual(fs.readdirSync(B.radacina).filter((f) => f.startsWith('.intra-')), [], 'clona de probă e ștearsă');

  // nemembru: organizația vine, iar verificarea spune ce face
  let r = B.instaleaza('intra', adresa(d));
  assert.strictEqual(r.status, 0, r.stderr);
  const orgB = B.org('atelier-nord');
  assert.ok(fs.existsSync(path.join(orgB, 'loc.yaml')));
  assert.match(r.stdout, /^- Organizația „Atelier Nord” e adusă pe calculator, în .*atelier-nord\./);
  assert.match(r.stdout, /- Nu ești în membrii organizației: Sorin Pop \(„sorin”\) lipsește din membri\.yaml\. Ce faci acum: îi spui lui Ilinca Marin să te adauge, cu id-ul „sorin”, apoi rulezi din nou aceeași comandă\./);
  assert.match(r.stdout, /- Numele tău din Git \(„S\. Pop”\) nu e al tău nici în locul personal: .* git config --global user\.name "Sorin Pop"\./);
  // raportul 151c, 1: rutinele pe ceasul organizației; la coleg, doar ce cere calculator la agenții la care e gazda
  assert.match(r.stdout, /- Rutinele organizației rulează pe ceasul ei \(în cloud, dacă îl are acolo, altfel pe calculatorul lui Ilinca Marin, administratorul agenților\)\. Pe calculatorul tău rulează doar ce cere calculator la asistenții la care ești gazda\./);
  assert.match(r.stdout, /Organizația „Atelier Nord” \(pașii tăi, de coleg\), instalarea, nivelul 2/);
  // numele din Git al locului personal, cât colegul nu e încă în membri: se spune că se potrivește după adăugare
  assert.match(require('../instaleaza').verificariColeg(B.org('atelier-nord'), { id: 'sorin', nume: 'S. Pop' }, { env: B.env })[1], /^Numele tău din Git \(„S\. Pop”\) e cel din locul tău personal; cu membri\.yaml se potrivește după ce ești adăugat\(ă\) acolo/);
  let v = B.stare().organizatii[0];
  assert.strictEqual(v.rol, 'coleg');
  assert.deepStrictEqual(v.pasi.map((p) => p.id), ['nivel-1', 'loc-organizatie', 'organizatie-deschisa', 'git-nume'], 'colegul vede doar pașii lui');
  assert.strictEqual(pas(v, 'loc-organizatie').stare, 'de_facut');
  assert.match(pas(v, 'loc-organizatie').cum, /Îi spui lui Ilinca Marin să te adauge, cu id-ul „sorin”/);

  // fondatoarea îl adaugă și trimite
  fs.appendFileSync(path.join(orgA, 'membri.yaml'), '  - id: sorin\n    nume: Sorin Pop\n    nivel: standard\n');
  A.git(orgA, 'commit', '-qam', 'Sorin, în membri');
  A.git(orgA, 'push', '-q');
  // la fondatoare: doi membri, deci copia nu mai e „dacă vrei”, iar Sorin n-a lucrat încă aici
  let f = A.stare().organizatii[0];
  assert.deepStrictEqual([pas(f, 'copie-organizatie').optional, pas(f, 'colegii').optional, pas(f, 'colegii').stare], [false, false, 'de_facut']);
  assert.match(pas(f, 'colegii').cum, /^Sorin Pop n-a lucrat încă aici\. Fiecare rulează pe calculatorul lui: node ".*instaleaza\.js" intra file:\/\/\/.*atelier-nord\.git, apoi deschide organizația/);

  // a doua intrare: aduce ce e nou; membru, dar numele din Git nu se potrivește
  r = B.instaleaza('intra', adresa(d));
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /^- Organizația „Atelier Nord” era deja pe calculator, în .*: am adus ce era nou\./);
  assert.match(r.stdout, /- Ești în membrii organizației, ca „Sorin Pop”\./);
  assert.match(r.stdout, /- Numele tău din Git \(„S\. Pop”\) nu e al tău în membri\.yaml: commiturile și taskurile tale ar purta alt nume\. Ce faci acum: rulezi în PowerShell git config --global user\.name "Sorin Pop"\./);
  v = B.stare().organizatii[0];
  assert.deepStrictEqual([pas(v, 'loc-organizatie').stare, pas(v, 'git-nume').stare], ['facut', 'de_facut']);
  B.git(B.radacina, 'config', '--global', 'user.name', 'Sorin Pop');
  assert.match(B.instaleaza('intra', adresa(d)).stdout, /- Numele tău din Git \(„Sorin Pop”\) se potrivește cu cel din membri\./);
  assert.strictEqual(pas(B.stare().organizatii[0], 'git-nume').stare, 'facut');

  // o organizație cu același id, legată de alt depozit: neatinsă
  const altul = depozitGol('alt-atelier');
  execFileSync('git', ['-C', orgA, 'push', '-q', adresa(altul), 'main']);
  assert.match(B.instaleaza('intra', adresa(altul)).stderr, /Pe calculator e deja organizația „atelier-nord”, în .*, legată de alt depozit/);

  // colegul lucrează: commitul lui ajunge la fondatoare, care îl vede după ce aduce depozitul
  fs.writeFileSync(path.join(orgB, 'nota-sorin.md'), 'Prima notă.\n');
  B.git(orgB, 'add', '-A');
  B.git(orgB, 'commit', '-qm', 'Prima notă a lui Sorin');
  B.git(orgB, 'push', '-q');
  A.git(orgA, 'fetch', '-q');
  f = A.stare().organizatii[0];
  assert.strictEqual(pas(f, 'colegii').stare, 'facut');
  assert.match(pas(f, 'colegii').urma, /^din Git: Sorin Pop, ultimul commit pe \d{1,2} [a-z]+\.?$/);
  // ultimul commit al fiecărui membru, pe id
  assert.deepStrictEqual(Object.keys(I.ultimeleCommituri(orgA, A.env)).sort(), ['ilinca', 'sorin']);
});

// Membrul simplu, fără loc personal (Liviu, 22 dec.; propunerea din 24 nov., punctul 2): un cont al unui departament
// intră în organizație doar cu numele din Git, fără nivelul 1 și fără asistent personal.
test('membrul simplu: intră fără loc personal, doar cu --fara-loc-personal, recunoscut după numele din Git', () => {
  const A = calculator('ilinca');
  const B = calculator('tehnologii');
  assert.strictEqual(A.instaleaza(...ILINCA).status, 0);
  assert.strictEqual(A.instaleaza('organizatie', '--nume', 'Atelier Nord').status, 0);
  assert.strictEqual(A.instaleaza('organizatie', 'membru', '--nume', 'Tehnologii Atelier', '--nivel', 'standard').status, 0);
  const d = depozitGol('atelier-nord');
  assert.strictEqual(A.instaleaza('organizatie', 'copie', adresa(d)).status, 0);

  // fără loc personal și fără alegere: oprire, cu amândouă drumurile
  let r = B.instaleaza('intra', adresa(d));
  assert.match(r.stderr, /^Întâi nivelul 1: .* Sau intri fără loc personal, ca membru simplu, fără asistent personal: node instaleaza\.js intra <adresa> --fara-loc-personal\./);
  // fără nume în Git: oprire înainte de a aduce ceva
  r = B.instaleaza('intra', adresa(d), '--fara-loc-personal');
  assert.match(r.stderr, /^Fără loc personal, te recunosc după numele tău din Git, pe care Git nu-l are\. Rulezi în PowerShell git config --global user\.name/);
  assert.ok(!fs.existsSync(B.org('atelier-nord')));

  // numele din Git, al membrului: intră, fără să se facă loc personal
  B.git(B.radacina, 'config', '--global', 'user.name', 'Tehnologii Atelier');
  r = B.instaleaza('intra', adresa(d), '--fara-loc-personal');
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(fs.existsSync(path.join(B.org('atelier-nord'), 'loc.yaml')));
  assert.ok(!fs.existsSync(path.join(B.radacina, 'personal')), 'nu se face loc personal');
  assert.match(r.stdout, /- Intri fără loc personal, ca membru simplu: asistentul personal nu te însoțește/);
  assert.match(r.stdout, /- Ești în membrii organizației, ca „Tehnologii Atelier”\./);
  assert.match(r.stdout, /- Numele tău din Git \(„Tehnologii Atelier”\) se potrivește cu cel din membri\./);
  assert.match(r.stdout, /Organizația „Atelier Nord” \(pașii tăi, de coleg\), instalarea, nivelul 2/);

  // verificarea: nivelul 1 „dacă vrei”, ceilalți pași ai colegului ca de obicei; deschiderea, fără numele asistentului
  const s = B.stare();
  assert.strictEqual(s.faraLocPersonal, true);
  const v = s.organizatii[0];
  assert.strictEqual(v.rol, 'coleg');
  assert.deepStrictEqual(v.pasi.map((p) => [p.id, p.stare, p.optional]), [['nivel-1', 'de_facut', true], ['loc-organizatie', 'facut', false], ['organizatie-deschisa', 'de_facut', false], ['git-nume', 'facut', false]]);
  assert.strictEqual(v.complet, false);
  assert.match(pas(v, 'organizatie-deschisa').cum, /Acolo scrii: „Ce e organizația aceasta\?”\.$/);
  const text = B.instaleaza('stare').stdout;
  assert.match(text, /\nFără loc personal: lucrezi ca membru simplu, fără asistent personal\. Nivelul 1 îl faci doar dacă vrei\.\n/);
  assert.doesNotMatch(text, /Nivelul 1, Asistentul/);

  // un nume din Git care nu e în membri: organizația vine, iar verificarea spune ce face
  const C = calculator('altcineva');
  C.git(C.radacina, 'config', '--global', 'user.name', 'Laborator Atelier');
  r = C.instaleaza('intra', adresa(d), '--fara-loc-personal');
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /- Nu ești în membrii organizației: Laborator Atelier \(„laborator-atelier”\) lipsește din membri\.yaml\./);
  assert.match(r.stdout, /- Numele tău din Git \(„Laborator Atelier”\) se potrivește cu membri\.yaml după ce ești adăugat\(ă\) acolo exact cu acest nume\./);

  // cu loc personal, alegerea nu schimbă nimic: omul e cel din locul personal
  assert.strictEqual(B.instaleaza('--nume', 'Tehnologii Atelier', '--email', 'tehnologii@exemplu.test', '--asistent', 'Max').status, 0);
  r = B.instaleaza('intra', adresa(d), '--fara-loc-personal');
  assert.strictEqual(r.status, 0, r.stderr);
  assert.doesNotMatch(r.stdout, /Intri fără loc personal/);
});

// Colegii de la început (cerut de Liviu, 5 dec.): fondatoarea îi pune în membri la instalare, înainte de copie, deci
// colegul intră din prima, fără să aștepte asistentul de sistem.
test('colegii de la început: puși în membri înainte de copie, colegul e membru din prima; id-ul din prenume, cu diacritice', () => {
  const A = calculator('ilinca');
  const B = calculator('sorin');
  assert.strictEqual(A.instaleaza(...ILINCA).status, 0);
  assert.strictEqual(A.instaleaza('organizatie', '--nume', 'Atelier Nord').status, 0);
  const orgA = A.org('atelier-nord');
  let r = A.instaleaza('organizatie', 'membru', '--nume', 'Sorin Pop', '--loc', 'atelier-nord');
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(r.stdout, 'Sorin Pop e în membrii organizației „Atelier Nord”, cu id-ul „sorin” și nivelul standard. Id-ul trebuie să fie cel din founderOS-ul lui; dacă nu e, comanda „intra” de pe calculatorul lui îi spune id-ul bun.\n');
  r = A.instaleaza('organizatie', 'membru', '--nume', 'Mădălina Ștefan', '--nivel', 'Admin');
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /cu id-ul „madalina” și nivelul admin/);
  assert.match(A.instaleaza('organizatie', 'membru', '--nume', 'Sorin Popescu').stdout, /e deja cineva cu id-ul „sorin”: îl las cum e/);
  assert.match(A.instaleaza('organizatie', 'membru', '--nume', 'Sorin Popescu', '--om', 'sorin-p', '--nivel', 'citire').stdout, /id-ul „sorin-p” și nivelul citire/);
  assert.match(A.instaleaza('organizatie', 'membru', '--nume', 'Ana', '--nivel', 'sef').stderr, /Nivelul e admin, standard sau citire, nu „sef”/);
  assert.match(A.instaleaza('organizatie', 'membru').stderr, /Spune numele întreg al colegului/);
  assert.deepStrictEqual(I.membriiOrganizatiei(orgA).map((m) => [m.id, m.nume, m.nivel]), [
    ['ilinca', 'Ilinca Marin', 'admin'], ['sorin', 'Sorin Pop', 'standard'], ['madalina', 'Mădălina Ștefan', 'admin'], ['sorin-p', 'Sorin Popescu', 'citire'],
  ]);
  assert.strictEqual(A.git(orgA, 'status', '--porcelain'), '', 'fiecare adăugare e salvată în Git');
  assert.match(A.git(orgA, 'log', '-1', '--format=%s'), /^Membru nou: Sorin Popescu \(citire\)$/);

  // copia urcă și membrii; colegul e membru din prima
  const d = depozitGol('atelier-nord');
  assert.strictEqual(A.instaleaza('organizatie', 'copie', adresa(d), '--loc', 'atelier-nord').status, 0);
  assert.strictEqual(B.instaleaza(...SORIN).status, 0);
  B.git(B.radacina, 'config', '--global', 'user.name', 'Sorin Pop');
  r = B.instaleaza('intra', adresa(d));
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /- Ești în membrii organizației, ca „Sorin Pop”\./);
  assert.strictEqual(pas(B.stare().organizatii[0], 'loc-organizatie').stare, 'facut');
});

test('pornirea colegului după munca fondatoarei: hărțile se refac după aducere, iar sesiunea află că cele citite sunt de dinainte (proba 122)', () => {
  const A = calculator('ilinca');
  const B = calculator('sorin');
  assert.strictEqual(A.instaleaza(...ILINCA).status, 0);
  assert.strictEqual(A.instaleaza('organizatie', '--nume', 'Atelier Nord').status, 0);
  const orgA = A.org('atelier-nord');
  const d = depozitGol('atelier-nord');
  assert.strictEqual(A.instaleaza('organizatie', 'copie', adresa(d)).status, 0);
  fs.appendFileSync(path.join(orgA, 'membri.yaml'), '  - id: sorin\n    nume: Sorin Pop\n    nivel: standard\n');
  A.git(orgA, 'commit', '-qam', 'Sorin, în membri');
  A.git(orgA, 'push', '-q');
  assert.strictEqual(B.instaleaza(...SORIN).status, 0);
  assert.strictEqual(B.instaleaza('intra', adresa(d)).status, 0);
  const orgB = B.org('atelier-nord');
  const porneste = (C, loc) => execFileSync(process.execPath, [path.join(PROGRAM, 'adaptoare', 'claude', 'hook.js'), 'start'],
    { input: '{}', env: { ...C.env, CLAUDE_PROJECT_DIR: loc, FOUNDEROS_FARA_INTERFATA: '1' }, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
  // fără nimic nou din depozit: niciun rând
  assert.doesNotMatch(porneste(B, orgB), /din depozit \(munca colegilor\)/);

  // fondatoarea scrie un rol fără agent, cu Sorin titular, și trimite
  A.git(orgA, 'pull', '-q', '--no-rebase');
  scrie(orgA, { 'roluri/vanzari/fisa.md': '---\nid: vanzari\nagent: false\nfunctie: "Vânzări"\nse_ocupa_de: "cererile firmelor"\ntitular: sorin\n---\n\n# Vânzări\n' });
  A.git(orgA, 'add', '-A');
  A.git(orgA, 'commit', '-qm', 'Rolul Vânzări');
  A.git(orgA, 'push', '-q');
  assert.doesNotMatch(fs.readFileSync(path.join(orgB, 'roluri', 'harta.md'), 'utf8'), /Vânzări/);
  const ctx = porneste(B, orgB);
  assert.match(ctx, /founderOS: la pornire (a venit un commit|au venit \d+ commituri) din depozit \(munca colegilor\), după ce ai citit hărțile din instrucțiuni/);
  assert.match(fs.readFileSync(path.join(orgB, 'roluri', 'harta.md'), 'utf8'), /\*\*Vânzări\*\*/, 'harta rolurilor e refăcută după aducere');
});

test('administratorul agenților: colegul care ar fi și el administrator află că ceasul lui ar rula organizația', () => {
  const B = calculator('sorin');
  assert.strictEqual(B.instaleaza(...SORIN).status, 0);
  const org = B.org('atelier-nord');
  scrie(org, {
    'loc.yaml': 'id: atelier-nord\nnume: "Atelier Nord"\nfel: organizatie\nadmin_agenti: sorin\n',
    'membri.yaml': 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n  - id: sorin\n    nume: Sorin Pop\n    nivel: admin\n',
  });
  B.git(org, 'init', '-q', '-b', 'main');
  const { verificariColeg } = require('../instaleaza');
  const r = verificariColeg(org, { id: 'sorin', nume: 'Sorin Pop' }, { env: B.env });
  assert.match(r[2], /^Administratorul agenților organizației ești tu: lucrul ei autonom .* pornește de pe ceasul tău\./);
  fs.writeFileSync(path.join(org, 'loc.yaml'), 'id: atelier-nord\nnume: "Atelier Nord"\nfel: organizatie\n');
  assert.match(verificariColeg(org, { id: 'sorin', nume: 'Sorin Pop' }, { env: B.env })[2], /n-are administrator al agenților/);
  // fără admin_agenti, omul de la calculator vede toți pașii (e socotit fondator)
  assert.strictEqual(B.stare().organizatii[0].rol, 'fondator');
});

test('asistentul de sistem vine cu programul: pus în organizația nouă și într-una de dinainte, pornit, cu fondatoarea titulară; procesele lui nu sunt „primul proces”; locul pachetelor bate copia doar cu o versiune mai nouă', () => {
  const A = calculator('ilinca');
  assert.strictEqual(A.instaleaza(...ILINCA).status, 0);
  // fără locul pachetelor pe calculator: pachetul din program (raportul 119)
  const dinProgram = I.pachetulDeSistem(A.radacina);
  assert.deepStrictEqual([dinProgram.deLa, path.relative(PROGRAM, dinProgram.dir).split(path.sep).join('/')], ['program', `sabloane/pachete/${I.PACHET_SISTEM}`]);
  const r = A.instaleaza('organizatie', '--nume', 'Atelier Nord');
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /- Asistentul de sistem e pus, pornit, cu tine titular și onboardingul de făcut\./);
  const org = A.org('atelier-nord');
  const caleFisa = path.join(org, 'roluri', I.PACHET_SISTEM, 'fisa.md');
  const fisa = fs.readFileSync(caleFisa, 'utf8');
  assert.match(fisa, /^titular: ilinca$/m);
  assert.match(fisa, /^onboarding: de-facut$/m);
  assert.doesNotMatch(fisa, /^personaj:/m, 'personajul îl alege organizația');
  assert.doesNotMatch(fisa, /^stare: pregatit$/m);
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(org, 'roluri', I.PACHET_SISTEM, 'pachet.json'), 'utf8')).versiune, dinProgram.versiune);
  // procesele lui periodice, despre founderOS, vin în probă
  const M = require('../nucleu/model');
  for (const id of ['sistem-organizational-verificare-periodica', 'sistem-organizational-sesiune-jurnal']) {
    const p = M.proces(org, id);
    assert.deepStrictEqual([p.grup, p.macroproces || null, p.stare], ['founderos', null, 'proba'], id);
  }
  assert.strictEqual(M.proces(org, 'sistem-organizational-verificare-periodica').declansator.doar_daca, 'goluri-model, verificare-memorie, observatii-vechi');
  assert.strictEqual(A.git(org, 'status', '--porcelain'), '', 'rolul e în Git');
  let v = A.stare().organizatii[0];
  assert.strictEqual(pas(v, 'asistentul-de-sistem').stare, 'de_facut');
  assert.match(pas(v, 'asistentul-de-sistem').cum, /scrii: „asistentul de sistem, hai să facem onboardingul”\.$/);
  assert.match(pas(v, 'organizatie-deschisa').cum, /Acolo scrii: „asistentul de sistem, hai să facem onboardingul”\.$/);
  assert.match(pas(v, 'strategie').cum, /„asistentul de sistem, hai să facem strategia/);
  assert.strictEqual(pas(v, 'primul-proces').stare, 'de_facut', 'procesele venite cu pachetul nu sunt ale organizației');
  // a doua rulare: nimic nou
  const inainte = instantaneu(org);
  assert.match(A.instaleaza('organizatie', '--id', 'atelier-nord').stdout, /- Asistentul de sistem e pus în organizație: îl las cum e\./);
  assert.deepStrictEqual(instantaneu(org), inainte);

  // onboardingul început: pasul se bifează
  fs.writeFileSync(caleFisa, fisa.replace('onboarding: de-facut', 'onboarding: in-curs'));
  assert.deepStrictEqual([pas(A.stare().organizatii[0], 'asistentul-de-sistem').stare, pas(A.stare().organizatii[0], 'asistentul-de-sistem').urma], ['facut', 'pe disc: onboardingul în curs']);

  // o organizație făcută înaintea asistentului de sistem: verificarea spune cum îl pune, iar comanda îl pune
  const veche = A.org('casa-veche');
  require('../loc-nou').locNou({ cale: veche, nume: 'Casa Veche', fel: 'organizatie', om: 'ilinca', numeOm: 'Ilinca Marin', faraAsistentulDeSistem: true });
  assert.ok(!fs.existsSync(path.join(veche, 'roluri', I.PACHET_SISTEM)));
  v = A.stare().organizatii.find((x) => x.organizatie.id === 'casa-veche');
  assert.match(pas(v, 'asistentul-de-sistem').cum, /^Pachetul asistentului de sistem e pe calculator, dar nu e pus în organizație\. Rulezi în PowerShell: node ".*instaleaza\.js" organizatie --id casa-veche\./);
  const r2 = A.instaleaza('organizatie', '--id', 'casa-veche');
  assert.strictEqual(r2.status, 0, r2.stderr);
  assert.match(r2.stdout, /- Asistentul de sistem e pus, pornit, cu tine titular și onboardingul de făcut\./);
  assert.match(fs.readFileSync(path.join(veche, 'roluri', I.PACHET_SISTEM, 'fisa.md'), 'utf8'), /^titular: ilinca$/m);
  assert.strictEqual(A.git(veche, 'status', '--porcelain'), '', 'rolul e în Git');
  assert.match(A.git(veche, 'log', '-1', '--format=%s'), /^Asistentul de sistem \(sistem-organizational \d+\.\d+\.\d+\), pornit, cu titularul ilinca$/);

  // locul pachetelor cu o versiune publicată mai nouă: de acolo (dezvoltarea pachetului); cu una mai veche, din program
  const pachet = path.join(A.radacina, 'organizatii', 'pachete', 'pachete', I.PACHET_SISTEM);
  const scriePachet = (versiune) => scrie(pachet, {
    'pachet.yaml': `id: ${I.PACHET_SISTEM}\nversiune: ${versiune}\nnume: "Asistentul de sistem"\n`,
    'rol/fisa.md': `---\nid: ${I.PACHET_SISTEM}\nvoce: "limpede"\nfunctie: "Asistentul de sistem"\nse_ocupa_de: "modelul organizației"\n---\n\n# Asistentul de sistem\n`,
    'rol/indrumari/onboarding.md': '# Onboardingul organizației\n',
    'procese/sistem-organizational-x/proces.md': '---\nid: sistem-organizational-x\ntitlu: "X"\ngrup: founderos\nstare: activ\ndeclansator:\n  fel: om\nactivitati: [verifica]\n---\n',
    'procese/sistem-organizational-x/activitati/verifica.md': `---\nid: verifica\ntitlu: "Verifică"\nrol: ${I.PACHET_SISTEM}\nfel_de_lucru: asistat\n---\n`,
  });
  scriePachet('0.0.1');
  publica(pachet);
  assert.strictEqual(I.pachetulDeSistem(A.radacina).deLa, 'program');
  scriePachet('9.0.0');
  publica(pachet);
  assert.deepStrictEqual([I.pachetulDeSistem(A.radacina).deLa, I.pachetulDeSistem(A.radacina).versiune], ['atelier', '9.0.0']);
  const r3 = A.instaleaza('organizatie', '--nume', 'Casa Verde');
  assert.strictEqual(r3.status, 0, r3.stderr);
  assert.match(r3.stdout, /- Asistentul de sistem e pus, pornit/);
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(A.org('casa-verde'), 'roluri', I.PACHET_SISTEM, 'pachet.json'), 'utf8')).versiune, '9.0.0');
  assert.deepStrictEqual(A.stare().organizatii.map((x) => x.organizatie.id), ['atelier-nord', 'casa-veche', 'casa-verde']);
  assert.match(A.instaleaza('organizatie', 'copie', 'file:///c:/x.git').stderr, /Spune organizația, cu --loc <id> \(sunt: atelier-nord, casa-veche, casa-verde\)\./);
});

test('aducerea la zi a asistentului de sistem vine cu programul: copia din program, mai nouă decât rolul, îl aduce la zi și pe un calculator fără locul pachetelor (raportul 119)', () => {
  const PR = require('../nucleu/pachet-rol');
  const P = require('../nucleu/pachete');
  const r = temp('fos-n2-yobi-zi-');
  const org = path.join(r, 'organizatii', 'org');
  require('../loc-nou').locNou({ cale: org, nume: 'Org', fel: 'organizatie', om: 'ana', numeOm: 'Ana', faraAsistentulDeSistem: true });
  // rolul instalat dintr-o versiune mai veche, cu sursa într-un loc al pachetelor care nu e pe acest calculator
  const veche = path.join(temp('fos-n2-yobi-vechi-'), I.PACHET_SISTEM);
  fs.cpSync(P.inclus(I.PACHET_SISTEM), veche, { recursive: true });
  fs.writeFileSync(path.join(veche, 'pachet.yaml'), fs.readFileSync(path.join(veche, 'pachet.yaml'), 'utf8').replace(/^versiune: .*$/m, 'versiune: 0.0.1'));
  PR.instaleazaRol({ pachet: veche, sursa: veche, loc: org, titular: 'ana', pornit: true });
  fs.rmSync(veche, { recursive: true, force: true });
  const rap = PR.aduceLaZiRolurile(org, { retea: false });
  assert.deepStrictEqual(rap.map((x) => [x.id, x.dinVersiunea, x.versiune]), [[I.PACHET_SISTEM, '0.0.1', I.pachetulDeSistem(null).versiune]]);
  const m = JSON.parse(fs.readFileSync(path.join(org, 'roluri', I.PACHET_SISTEM, 'pachet.json'), 'utf8'));
  assert.ok(P.eInclus(path.resolve(org, m.sursa)), 'sursa ține minte copia programului');
  // a doua oară: nimic
  assert.deepStrictEqual(PR.aduceLaZiRolurile(org, { retea: false }), []);
});

test('pachetul asistentului de sistem din program trece verificarea pachetelor (rețeta din program, fără locul pachetelor)', () => {
  const P = require('../nucleu/pachete');
  const dir = P.inclus(I.PACHET_SISTEM);
  assert.ok(dir, 'sabloane/pachete/sistem-organizational');
  // cu instalarea într-o organizație de probă: procesele și legăturile, cum le vede o organizație
  assert.deepStrictEqual(P.verifica(dir), []);
  assert.deepStrictEqual(P.semnale(dir).avertismente, []);
});
