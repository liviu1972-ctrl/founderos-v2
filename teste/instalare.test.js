'use strict';
// Instalarea nivelului 1 (§22) și verificarea lui (`nucleu/instalare.js`): comanda `instaleaza.js` într-o rădăcină
// temporară, a doua rulare neschimbătoare, notele asistentului, procesele gata făcute ale asistentului (dimineața,
// seara; §8) și nivelul complet fără WhatsApp. Scenariul S69 (§17). Identitatea Git globală e una de probă
// (GIT_CONFIG_GLOBAL), profilul Claude la fel (FOUNDEROS_CLAUDE_HOME): nimic din calculatorul omului nu se atinge.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync, spawnSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
const PROFIL = temp('fos-instalare-profil-');
fs.writeFileSync(path.join(PROFIL, 'gitconfig'), '');
delete process.env.FOUNDEROS_OM;
for (const k of ['GIT_AUTHOR_NAME', 'GIT_AUTHOR_EMAIL', 'GIT_COMMITTER_NAME', 'GIT_COMMITTER_EMAIL']) delete process.env[k];
Object.assign(process.env, {
  GIT_CONFIG_GLOBAL: path.join(PROFIL, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1', FOUNDEROS_CLAUDE_HOME: path.join(PROFIL, 'claude'),
  FOUNDEROS_CALCULATOR: 'calculatorul-ilincai', FOUNDEROS_CLAUDE_CONFIG: path.join(PROFIL, 'claude.json'),
});
const I = require('../nucleu/instalare');
const ceas = require('../nucleu/ceas');
const model = require('../nucleu/model');
const T = require('../nucleu/taskuri');
const { idDinNume } = require('../instaleaza');

const instaleaza = (radacina, ...args) => spawnSync(process.execPath, [path.join(PROGRAM, 'instaleaza.js'), '--radacina', radacina, ...args], { encoding: 'utf8', env: process.env });
const DATE = ['--nume', 'Ilinca Marin', '--email', 'ilinca@exemplu.test', '--asistent', 'Ada'];
const stare = (radacina) => JSON.parse(instaleaza(radacina, 'stare', '--json').stdout);
const pas = (v, id) => v.pasi.find((p) => p.id === id);
// Un depozit local ca adresă `file://` (în locul unui depozit de pe GitHub).
const adresa = (dir) => `file:///${dir.replace(/\\/g, '/').replace(/^\/+/, '')}`;

// Instantaneul fișierelor unui folder (fără .git), ca să se vadă că a doua rulare nu schimbă nimic.
function instantaneu(dir) {
  const r = {};
  const mergi = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name === '.git') continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) mergi(p);
      else r[path.relative(dir, p)] = crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex');
    }
  };
  mergi(dir);
  return r;
}

test('id-ul omului din prenume și data scurtă a urmei', () => {
  assert.strictEqual(idDinNume('Ilinca Marin'), 'ilinca');
  assert.strictEqual(idDinNume('  Ștefan-Ion Pop'), 'stefan-ion');
  assert.strictEqual(idDinNume(''), '');
  assert.strictEqual(I.dataScurta('2026-11-19'), '19 nov.');
  assert.strictEqual(I.dataScurta('2027-05-03'), '3 mai');
  assert.strictEqual(I.dataScurta('2027-09-01T10:00:00Z'), '1 sept.');
});

test('programul: Node, Git și identitatea Git globală, citite cu mediul dat', () => {
  const gol = path.join(temp('fos-instalare-git-'), 'gitconfig');
  fs.writeFileSync(gol, '');
  const env = { ...process.env, GIT_CONFIG_GLOBAL: gol };
  const s = I.programul({ env, versiuneNode: '20.11.0' });
  assert.strictEqual(s.nodeBun, false);
  assert.ok(s.git);
  assert.strictEqual(s.nume, null);
  fs.writeFileSync(gol, '[user]\n\tname = Ilinca Marin\n\temail = ilinca@exemplu.test\n');
  assert.deepStrictEqual(I.programul({ env, versiuneNode: '22.3.0' }).nume, 'Ilinca Marin');
  assert.strictEqual(I.programul({ env, versiuneNode: '22.3.0' }).nodeBun, true);
});

test('S69: instalarea nivelului 1, a doua rulare neschimbătoare, verificarea înainte și după notele asistentului personal, nivelul complet fără WhatsApp', () => {
  const radacina = temp('fos-instalare-');
  const personal = path.join(radacina, 'personal');

  // fără date, pe un calculator fără loc personal: spune ce lipsește, fără să facă nimic
  const fara = instaleaza(radacina);
  assert.strictEqual(fara.status, 1);
  assert.match(fara.stderr, /Lipsesc datele omului/);
  assert.ok(!fs.existsSync(personal));

  const r = instaleaza(radacina, ...DATE);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /Identitatea Git \(user\.name\): pusă, „Ilinca Marin”/);
  assert.match(r.stdout, /Locul personal e făcut, .* cu Ada; omul are id-ul „ilinca”/);
  assert.match(r.stdout, /Ceasul e pus pe acest calculator \(„calculatorul-ilincai”\)/);
  assert.match(r.stdout, /Instalarea, nivelul 1: 3 din 11 pași\./);
  // primul pas rămas, scris întreg: folderul, modul și ce se scrie
  assert.match(r.stdout, /Ce faci acum: Locul personal deschis în aplicația Claude\.\nDeschizi aplicația Claude, fila Code, și faci un „environment” nou cu folderul .*personal \(chiar el, nu folderul de deasupra\), în modul „Auto”\. Acolo scrii: „Ada, hai să facem onboardingul”\./);
  assert.match(fs.readFileSync(path.join(PROFIL, 'gitconfig'), 'utf8'), /name = Ilinca Marin/);
  assert.match(fs.readFileSync(path.join(personal, 'loc.yaml'), 'utf8'), /^calculator_ceas: calculatorul-ilincai/m);
  assert.strictEqual(execFileSync('git', ['status', '--porcelain'], { cwd: personal, encoding: 'utf8' }).trim(), '', 'totul e comis');

  // a doua rulare: nicio eroare, nimic schimbat
  const inainte = instantaneu(personal);
  const cap = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: personal, encoding: 'utf8' });
  const r2 = instaleaza(radacina, ...DATE);
  assert.strictEqual(r2.status, 0, r2.stderr);
  assert.match(r2.stdout, /Locul personal era deja/);
  assert.match(r2.stdout, /Identitatea Git \(user\.name\): era deja/);
  assert.deepStrictEqual(instantaneu(personal), inainte);
  assert.strictEqual(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: personal, encoding: 'utf8' }), cap);

  // îndrumările asistentului rămase de la o versiune veche a programului: o rulare din nou le aduce la zi, doar pe ele
  const ind = path.join(personal, 'roluri', 'personal-asistent', 'indrumari', 'onboarding.md');
  const deAcum = fs.readFileSync(ind, 'utf8');
  fs.writeFileSync(ind, '# Onboardingul, varianta veche\n');
  const fisa = path.join(personal, 'roluri', 'personal-asistent', 'fisa.md');
  fs.appendFileSync(fisa, '\nO notă a omului în fișă.\n');
  execFileSync('git', ['commit', '-qam', 'versiunea veche'], { cwd: personal });
  const r3 = instaleaza(radacina, ...DATE);
  assert.strictEqual(r3.status, 0, r3.stderr);
  assert.match(r3.stdout, /Îndrumările asistentului personal, aduse la zi din program: onboarding\.md\./);
  assert.strictEqual(fs.readFileSync(ind, 'utf8'), deAcum, 'cu numele Adei și al Ilincăi puse ca la instalare');
  assert.match(fs.readFileSync(ind, 'utf8'), /Ilinca Marin/);
  assert.match(fs.readFileSync(fisa, 'utf8'), /O notă a omului în fișă\./, 'fișa nu se atinge');
  assert.strictEqual(execFileSync('git', ['status', '--porcelain'], { cwd: personal, encoding: 'utf8' }).trim(), '', 'salvat în Git');
  assert.match(execFileSync('git', ['log', '-1', '--format=%s'], { cwd: personal, encoding: 'utf8' }), /^Îndrumările asistentului personal, aduse la zi din program \(onboarding\.md\)/);
  assert.doesNotMatch(instaleaza(radacina, ...DATE).stdout, /Îndrumările asistentului/, 'la zi: nu spune nimic');

  // verificarea, în forma contractului
  let v = stare(radacina);
  // `organizatii`: nivelul 2, câte o verificare pe organizație de pe calculator (aici, niciuna)
  assert.deepStrictEqual(Object.keys(v), ['nivel', 'complet', 'pasi', 'organizatii']);
  assert.deepStrictEqual(v.organizatii, []);
  assert.deepStrictEqual(v.pasi.map((p) => p.id), ['program', 'loc-personal', 'ceas-pus', 'loc-deschis', 'email', 'calendar', 'drive', 'whatsapp', 'gmail-secundar', 'ceas-programat', 'onboarding', 'procese', 'copie', 'primul-rezultat']);
  for (const p of v.pasi) assert.deepStrictEqual(Object.keys(p), ['id', 'titlu', 'stare', 'cum', 'optional', 'urma']);
  assert.deepStrictEqual(v.pasi.filter((p) => p.optional).map((p) => p.id), ['drive', 'whatsapp', 'gmail-secundar']);
  assert.deepStrictEqual(v.pasi.filter((p) => p.stare === 'facut').map((p) => p.id), ['program', 'loc-personal', 'ceas-pus']);
  assert.strictEqual(v.complet, false);
  assert.strictEqual(pas(v, 'procese').titlu, 'Alege prima rutină: cel puțin o rutină în locul personal, dintr-un exemplu sau făcută cu Ada');
  assert.match(pas(v, 'procese').cum, /Îți arată câteva exemple .*: alegi unul, îl schimbi sau îi spui ce vrei, iar Ada face rutina de la zero\./);
  assert.match(pas(v, 'email').cum, /„Ada, hai să legăm emailul”/);

  // notele asistentului: emailul merge, calendarul nu încă
  assert.match(instaleaza(radacina, 'noteaza', 'email', '--merge').stdout, /^Notat: email, merge, \d+ \S+/);
  assert.match(instaleaza(radacina, 'noteaza', 'calendar', '--nu-merge', 'Calendarul nu apare la conectori').stdout, /nu merge \(Calendarul nu apare la conectori\)/);
  const gresit = instaleaza(radacina, 'noteaza', 'ceas-pus', '--merge');
  assert.strictEqual(gresit.status, 1);
  assert.match(gresit.stderr, /nu e un pas pe care îl notează asistentul/);
  assert.strictEqual(instaleaza(radacina, 'noteaza', 'drive', '--nu-merge').status, 1, 'la --nu-merge se spune ce s-a văzut');
  v = stare(radacina);
  assert.strictEqual(pas(v, 'email').stare, 'facut');
  assert.match(pas(v, 'email').urma, /^verificat de Ada, \d+ \S+/);
  assert.strictEqual(pas(v, 'calendar').stare, 'de_facut');
  assert.match(pas(v, 'calendar').cum, /Ultima încercare, .*: Calendarul nu apare la conectori\./);
  assert.match(fs.readFileSync(path.join(personal, 'memorie', 'instalare.yaml'), 'utf8'), /^email: \{ merge: true, la: "\d{4}-\d\d-\d\d", de: "Ada" \}$/m);
  instaleaza(radacina, 'noteaza', 'calendar', '--merge');

  // urmele de pe disc: o sesiune pornită în loc, o bătaie a ceasului programat, onboardingul început
  const proiect = path.join(PROFIL, 'claude', 'projects', ceas.codProiect(personal));
  fs.mkdirSync(proiect, { recursive: true });
  fs.writeFileSync(path.join(proiect, 'sesiune.jsonl'), '{}\n');
  // o rulare de mână a `ceas.js scadente` nu e programarea: doar bătaia trecută prin frână
  ceas.scadente(personal);
  assert.strictEqual(pas(I.verificare(personal), 'ceas-programat').stare, 'de_facut');
  fs.appendFileSync(path.join(personal, '.git', 'founderos-batai.ndjson'), `${JSON.stringify({ ts: new Date().toISOString(), comanda: 'scadente', origine: 'frana', rulari: 0 })}\n`);
  const surse = path.join(personal, 'cunoastere', 'profil', 'surse.md');
  assert.strictEqual(pas(I.verificare(personal), 'onboarding').stare, 'de_facut', 'formularele goale nu sunt un onboarding început');
  fs.appendFileSync(surse, '\n- Emailul: conectorul Gmail, doar citire (spus de om, 2026-11-19)\n');

  // 26 nov.: amândouă se pot alege și fără WhatsApp; dimineața, o singură dată. 10 dec. (§19, 123, 124): lista e de
  // exemple, iar rezumatul grupurilor cere WhatsApp
  const lista = instaleaza(radacina, 'alege').stdout;
  assert.match(lista, /^Exemple de rutine gata făcute\. Omul alege una, o schimbă după ce vrea sau spune ce vrea, iar asistentul personal face rutina de la zero; nimic nu se pune fără el, în afară de întreținere\.$/m);
  assert.match(lista, /^- dimineata: Dimineața, tot ce a venit .*în weekend, doar ce nu poate aștepta$/m);
  assert.match(lista, /^- seara: Seara, rezumatul zilei .*în zilele lucrătoare/m);
  assert.doesNotMatch(lista, /^- (dimineata|seara):.*nu se poate alege/m);
  assert.match(lista, /^- grupuri-whatsapp: Rezumatul WhatsApp-ului, .*nu se poate alege acum: cere WhatsApp legat/m);
  // „rutina”, cu titlul ei (raportul 151c, 10)
  assert.match(instaleaza(radacina, 'alege', 'dimineata').stdout, /Rutina „[^”]+” e pusă în locul personal \(2 fișiere\)\. O rulează ceasul, la ora ei\./);
  assert.match(instaleaza(radacina, 'alege', 'dimineata').stdout, /e pusă deja/);
  assert.deepStrictEqual(model.verifica(personal), []);

  v = I.verificare(personal);
  assert.deepStrictEqual(v.pasi.filter((p) => p.stare === 'de_facut').map((p) => p.id), ['drive', 'whatsapp', 'gmail-secundar', 'copie', 'primul-rezultat']);
  assert.strictEqual(v.complet, false);
  assert.match(I.text(v), /Instalarea, nivelul 1: 9 din 11 pași\.[\s\S]*Ce faci acum: Copia memoriei, în afara calculatorului\.\nPe github\.com faci un depozit nou, privat și gol \(fără README\)/);
  // copia memoriei, într-un depozit gol de probă
  const depozit = path.join(temp('fos-instalare-depozit-'), 'founderos-personal.git');
  execFileSync('git', ['init', '-q', '--bare', depozit]);
  assert.match(instaleaza(radacina, 'copie', adresa(depozit)).stdout, /e legat de .* și memoria a ajuns acolo/);
  v = I.verificare(personal);
  assert.deepStrictEqual(v.pasi.filter((p) => p.stare === 'de_facut').map((p) => p.id), ['drive', 'whatsapp', 'gmail-secundar', 'primul-rezultat']);
  assert.match(I.text(v), /Instalarea, nivelul 1: 10 din 11 pași\.[\s\S]*Ce faci acum: Primul rezultat a ajuns pe placa asistentului personal\.\nNu e nimic de făcut/);

  // prima rulare a procesului de dimineață: rezultatul ei e al taskului cazului, pe placa asistentului
  const acum = new Date();
  const l = ceas.incepe(personal, 'dimineata', { acum, program: PROGRAM, oricum: true });
  assert.strictEqual(l.rol, 'personal-asistent');
  assert.deepStrictEqual(l.unelte, ['citeste-email', 'citeste-calendar'], 'fără „dacă există” (10 dec.)');
  assert.match(l.text, new RegExp(` Azi e (luni|marți|miercuri|joi|vineri|sâmbătă|duminică), ${ceas.cheieZi(acum)}\\.`), 'ziua, în textul rulării');
  ceas.incheie(personal, 'dimineata', { rezultat: 'reusita', rezumat: '12 emailuri, 3 așteaptă răspuns; 2 întâlniri azi, prima la 10:00.', acum });
  const task = T.toate(personal).find((x) => x.caz === l.caz);
  assert.strictEqual(task.rezultat, 'reusita');

  v = stare(radacina);
  assert.strictEqual(v.complet, true, 'complet fără Drive și fără WhatsApp');
  assert.match(instaleaza(radacina, 'stare').stdout, /^founderOS 2\.\d+\.\d+\nNivelul 1, complet\./, 'versiunea programului, pe primul rând');
  assert.strictEqual(pas(v, 'whatsapp').stare, 'de_facut');
  // proba 122, pasul 12: complet, un pas „dacă vrei” rămas e o alegere, nu „Ce faci acum”
  let t = instaleaza(radacina, 'stare').stdout;
  assert.doesNotMatch(t, /Ce faci acum/);
  assert.match(t, /\n\nDacă vrei: Drive-ul legat\.\nÎn aplicația Claude, în locul personal .*„Ada, hai să legăm Drive-ul”/);
  assert.doesNotMatch(t, /Dacă vrei: Drive-ul legat\.\nDacă vrei/, 'fără „Dacă vrei” de două ori');
  // omul nu vrea Drive-ul: nu i se mai spune; urma îl arată; WhatsApp vine la rând
  assert.match(instaleaza(radacina, 'noteaza', 'drive', '--nu-vreau').stdout, /^Notat: drive, nu-l vrea; nu i se mai amintește/);
  assert.match(instaleaza(radacina, 'noteaza', 'email', '--nu-vreau').stderr, /„email” nu e un pas „dacă vrei”/);
  t = instaleaza(radacina, 'stare').stdout;
  assert.match(t, /\[ \] Drive-ul legat \(dacă vrei\) · nu-l vrei \(spus lui Ada, /);
  assert.match(t, /\n\nDacă vrei: WhatsApp legat\.\nFără el, grupurile de WhatsApp nu intră în pagina dimineții\./);
  assert.strictEqual(stare(radacina).complet, true);
});

// WhatsApp fără nicio comandă (7 dec., hotărârea lui Liviu): pasul trimite la programul de instalare, pornit din nou, cu
// „d” la WhatsApp; instalat, dar neasociat, la „Asociază” din Legături; asociat, la verificarea cu asistentul.
test('S148: pasul „WhatsApp legat”: programul de instalare, apoi „Asociază”, apoi verificarea; nicio comandă de scris', () => {
  const radacina = temp('fos-instalare-whatsapp-');
  const personal = path.join(radacina, 'personal');
  const dirWa = path.join(radacina, 'profil-whatsapp');
  const vechi = process.env.FOUNDEROS_WHATSAPP_DIR;
  process.env.FOUNDEROS_WHATSAPP_DIR = dirWa;
  try {
    assert.strictEqual(instaleaza(radacina, ...DATE).status, 0);
    let cum = pas(stare(radacina), 'whatsapp').cum;
    // calea e scrisă pentru Windows (programul de instalare e un .cmd), oriunde ar rula testul (Linux-ul din cloud, 9 dec.)
    assert.ok(cum.includes(`dublu clic pe ${path.join(PROGRAM, 'instalare', 'instaleaza-founderos.cmd').replace(/\//g, '\\')}`), cum);
    assert.match(cum, /răspunde „d” la întrebarea despre WhatsApp/);
    assert.doesNotMatch(cum, /PowerShell|conector\.js|whatsapp\.js/, 'nicio comandă');
    const wa = path.join(personal, 'conectori', 'whatsapp');
    fs.mkdirSync(wa, { recursive: true });
    fs.writeFileSync(path.join(wa, 'pachet.yaml'), 'id: whatsapp\nfel: conector\nversiune: 0.1.1\nnume: "WhatsApp"\nforma: propriu\nserver: whatsapp\ncapacitati: [mesagerie]\nal: om\n');
    fs.writeFileSync(path.join(wa, 'actiuni.yaml'), 'citeste-whatsapp: [list_chats, read_messages]\n');
    cum = pas(stare(radacina), 'whatsapp').cum;
    assert.match(cum, /Apeși „Asociază” la WhatsApp, în Legăturile aplicației founderOS/);
    assert.doesNotMatch(cum, /PowerShell|conector\.js|whatsapp\.js|instaleaza-founderos/);
    // S284: conectorul venit prin Git pe al doilea calculator, fără biblioteca lui: tot la programul de instalare
    const yaml = fs.readFileSync(path.join(wa, 'pachet.yaml'), 'utf8');
    const vechiDep = process.env.FOUNDEROS_DEPENDENTE_DIR;
    process.env.FOUNDEROS_DEPENDENTE_DIR = path.join(radacina, 'dependente');
    try {
      fs.writeFileSync(path.join(wa, 'pachet.yaml'), `${yaml}dependente_la_om: lock\n`);
      fs.writeFileSync(path.join(wa, 'package.json'), JSON.stringify({ dependencies: { 'lib-x': '1.0.0' } }));
      assert.match(pas(stare(radacina), 'whatsapp').cum, /instaleaza-founderos\.cmd/);
    } finally {
      if (vechiDep === undefined) delete process.env.FOUNDEROS_DEPENDENTE_DIR; else process.env.FOUNDEROS_DEPENDENTE_DIR = vechiDep;
      fs.writeFileSync(path.join(wa, 'pachet.yaml'), yaml);
      fs.rmSync(path.join(wa, 'package.json'));
    }
    fs.mkdirSync(path.join(dirWa, 'cont'), { recursive: true });
    fs.writeFileSync(path.join(dirWa, 'cont', 'stare.json'), JSON.stringify({ asociat: true, asociat_la: '2026-12-07T20:00:00.000Z' }));
    cum = pas(stare(radacina), 'whatsapp').cum;
    assert.match(cum, /„Ada, hai să verificăm WhatsApp-ul”.*Ada încearcă să citească un grup\./);
    assert.doesNotMatch(cum, /Asociază|instaleaza-founderos/);
  } finally {
    if (vechi === undefined) delete process.env.FOUNDEROS_WHATSAPP_DIR; else process.env.FOUNDEROS_WHATSAPP_DIR = vechi;
  }
});

test('procesele asistentului personal: șabloanele citesc din afară fără unelte de trimitere; WhatsApp, în rutina lui', () => {
  const radacina = temp('fos-instalare-procese-');
  const personal = path.join(radacina, 'personal');
  assert.strictEqual(instaleaza(radacina, ...DATE).status, 0);
  for (const [id, unelte] of [['dimineata', ['citeste-email', 'citeste-calendar']], ['seara', ['citeste-email', 'citeste-calendar']]]) {
    const dir = path.join(PROGRAM, 'sabloane', 'procese', id, 'activitati');
    const t = fs.readFileSync(path.join(dir, fs.readdirSync(dir)[0]), 'utf8');
    assert.match(t, /^citeste_din_afara: true$/m, id);
    assert.match(t, /^fel_de_lucru: autonom$/m, id);
    assert.ok(t.includes(`unelte_permise: [${unelte.join(', ')}]`), id);
  }
  // WhatsApp, instalat la om (un pachet propriu cu acțiunile din §10)
  const wa = path.join(personal, 'conectori', 'whatsapp');
  fs.mkdirSync(wa, { recursive: true });
  fs.writeFileSync(path.join(wa, 'pachet.yaml'), 'id: whatsapp\nfel: conector\nversiune: 0.1.1\nnume: "WhatsApp"\nforma: propriu\nserver: whatsapp\ncapacitati: [mesagerie]\nal: om\n');
  fs.writeFileSync(path.join(wa, 'actiuni.yaml'), 'citeste-whatsapp: [list_chats, read_messages]\npregateste-whatsapp: [prepare_operation]\ntrimite-whatsapp: [execute_operation]\n');
  // fără Gmail-ul secundar instalat, doar „Emailul secundar” nu se poate alege (10 dec., §19, 135)
  assert.deepStrictEqual(I.proceseDeAles(personal).filter((p) => !p.sePoate).map((p) => [p.id, p.motiv]), [['email-secundar', 'cere Gmail-ul secundar legat pe acest calculator (instalare\\instaleaza-gmail-secundar.cmd)']]);
  assert.deepStrictEqual(I.alegeProces(personal, 'seara').fisiere, ['operational/procese/seara/proces.md', 'operational/procese/seara/activitati/rezuma-seara.md']);
  assert.throws(() => I.alegeProces(personal, 'pranzul'), /nu e în listă/);
  const p = model.proces(personal, 'seara');
  assert.strictEqual(p.gazda, 'ilinca', 'gazda e omul locului (§8)');
  assert.strictEqual(p.macroproces || null, null);
  assert.deepStrictEqual(model.verifica(personal), []);
  assert.deepStrictEqual(I.proceseleAsistentului(personal).map((x) => x.id), ['seara']);

  // `model.js verifica` pe calculatorul gazdei: uneltele lipsă se văd după ce e conectat. Cu WhatsApp instalat, cu
  // dimineața vine și rezumatul grupurilor (10 dec., §19, 123)
  assert.deepStrictEqual(I.alegeProces(personal, 'dimineata').cu, ['grupuri-whatsapp']);
  const verifica = () => spawnSync(process.execPath, [path.join(PROGRAM, 'model.js'), 'verifica'], { cwd: personal, encoding: 'utf8', env: process.env });
  fs.writeFileSync(process.env.FOUNDEROS_CLAUDE_CONFIG, JSON.stringify({ claudeAiMcpEverConnected: ['claude.ai Gmail', 'claude.ai Google Calendar'], mcpServers: { whatsapp: {} } }));
  assert.match(verifica().stdout, /Nicio problemă/);
  // fără WhatsApp conectat, dimineața nu e o problemă (nu-l cere); rezumatul grupurilor, care îl cere, da
  fs.writeFileSync(process.env.FOUNDEROS_CLAUDE_CONFIG, JSON.stringify({ claudeAiMcpEverConnected: ['claude.ai Gmail', 'claude.ai Google Calendar'] }));
  assert.match(verifica().stdout, /rezuma-grupuri\.md: gazda „ilinca” \(acest calculator\) nu are „citeste-whatsapp”/);
  assert.doesNotMatch(verifica().stdout, /pregateste-dimineata/);
  // fără nicio sursă, conectorii din cont sunt „nu știu”: nu se spun lipsă (8 dec.)
  fs.writeFileSync(process.env.FOUNDEROS_CLAUDE_CONFIG, '{}');
  assert.doesNotMatch(verifica().stdout, /pregateste-dimineata/);
  // Claude Code a spus că în cont nu e niciun conector: lipsesc
  const cont = path.join(path.dirname(process.env.FOUNDEROS_CLAUDE_CONFIG), 'conectori-cont.json');
  fs.writeFileSync(cont, JSON.stringify({ la: new Date().toISOString(), sursa: 'claude mcp list', conectori: {} }));
  try {
    assert.match(verifica().stdout, /pregateste-dimineata\.md: gazda „ilinca” \(acest calculator\) nu are „citeste-email”/);
    assert.doesNotMatch(verifica().stdout, /pregateste-dimineata\.md: [^\n]*citeste-whatsapp/);
  } finally { fs.rmSync(cont, { force: true }); }
});

test('pasul rutinelor (10 dec., §19, 124): îl face și o rutină făcută de om cu asistentul personal; întreținerea și un proces fără declanșator, nu', () => {
  const radacina = temp('fos-instalare-rutina-proprie-');
  const personal = path.join(radacina, 'personal');
  assert.strictEqual(instaleaza(radacina, ...DATE).status, 0);
  const pas = (id) => I.verificare(personal).pasi.find((p) => p.id === id);
  const scrieProces = (id, cap) => {
    const dir = path.join(personal, 'operational', 'procese', id);
    fs.mkdirSync(path.join(dir, 'activitati'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'proces.md'), `---\nid: ${id}\ntitlu: "${id}"\nstare: activ\n${cap}gazda: ilinca\nactivitati: [${id}]\n---\n`);
    fs.writeFileSync(path.join(dir, 'activitati', `${id}.md`), `---\nid: ${id}\ntitlu: "${id}"\nrol: personal-asistent\nfel_de_lucru: autonom\nunelte_permise: [citeste-calendar]\n---\n\n## Procedura\n\nCitește agenda.\n`);
  };
  // un proces pornit de om nu e rutină; întreținerea (grupul programului) nu se numără
  scrieProces('facturi', 'declansator:\n  fel: om\n');
  scrieProces('curatenie', 'grup: founderos\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  ore: 3-4\n');
  assert.strictEqual(pas('procese').stare, 'de_facut');
  // o rutină făcută de la zero cu asistentul, după forma din `cunoastere/formate.md`
  scrieProces('agenda-vinerea', 'declansator:\n  fel: timp\n  cadenta: saptamanal\n  ore: 16-17\n');
  assert.deepStrictEqual(model.verifica(personal), []);
  assert.strictEqual(pas('procese').stare, 'facut');
  assert.match(pas('procese').urma, /„agenda-vinerea”/);
});

test('notele asistentului personal: rescrise în ordinea pașilor, cu ultima încercare a fiecărui pas', () => {
  const radacina = temp('fos-instalare-note-');
  const personal = path.join(radacina, 'personal');
  assert.strictEqual(instaleaza(radacina, ...DATE).status, 0);
  I.noteaza(personal, 'drive', { merge: false, text: 'Drive-ul nu e legat', acum: new Date(2026, 10, 19) });
  I.noteaza(personal, 'email', { merge: true, acum: new Date(2026, 10, 20) });
  I.noteaza(personal, 'drive', { merge: true, acum: new Date(2026, 10, 21) });
  assert.strictEqual(fs.readFileSync(path.join(personal, 'memorie', 'instalare.yaml'), 'utf8').split('\n').filter((x) => !x.startsWith('#')).join('\n'),
    'email: { merge: true, la: "2026-11-20", de: "Ada" }\ndrive: { merge: true, la: "2026-11-21", de: "Ada" }\n');
  assert.deepStrictEqual(I.note(personal).email, { merge: true, la: '2026-11-20', de: 'Ada' });
  assert.throws(() => I.noteaza(personal, 'email', { merge: 'da' }), /--merge sau --nu-merge/);
  assert.throws(() => I.verificare(personal, { nivel: 3 }), /Nivelul 3 nu are încă verificare/);
});

test('copia memoriei (24 nov.): nefăcută fără depozit și cu commituri neurcate, făcută după legare; legarea a doua oară, alt depozit, depozit negol, adresă greșită', () => {
  const radacina = temp('fos-instalare-copie-');
  const personal = path.join(radacina, 'personal');
  assert.strictEqual(instaleaza(radacina, ...DATE).status, 0);
  const git = (...a) => execFileSync('git', a, { cwd: personal, encoding: 'utf8' }).trim();

  // fără depozit la distanță: de făcut, cu ce face omul pe github.com și ce îi spune asistentului
  let p = pas(I.verificare(personal), 'copie');
  assert.strictEqual(p.stare, 'de_facut');
  assert.strictEqual(p.optional, false);
  assert.match(p.cum, /^Pe github\.com faci un depozit nou, privat și gol \(fără README\), de pildă „founderos-personal”/);
  assert.match(p.cum, /scrii: „Ada, hai să facem copia memoriei”\. Ada leagă locul de depozit \(instaleaza\.js copie <adresa>\), urcă memoria și îți spune când a ajuns\./);
  assert.match(p.cum, /conversațiile tale cu Ada, de aceea e privat; secretele \(fișierele \.env\) nu pleacă\./);
  assert.deepStrictEqual(I.copiaMemoriei(personal), { copie: false, neurcate: null, adresa: null });

  // adresa greșită și lipsă: oprire, nimic legat
  const gresita = instaleaza(radacina, 'copie', '--help');
  assert.strictEqual(gresita.status, 1);
  assert.match(instaleaza(radacina, 'copie', 'github.com/ilinca/x').stderr, /nu arată a adresă de depozit/);
  assert.match(instaleaza(radacina, 'copie').stderr, /Spune adresa depozitului/);
  assert.strictEqual(git('remote'), '');

  // un depozit care nu e gol (un README făcut la creare): oprire, fără să lege sau să urce ceva
  const strain = path.join(temp('fos-instalare-strain-'), 'cu-readme.git');
  execFileSync('git', ['init', '-q', '--bare', strain]);
  const lucru = temp('fos-instalare-readme-');
  execFileSync('git', ['clone', '-q', strain, lucru], { stdio: 'ignore' });
  fs.writeFileSync(path.join(lucru, 'README.md'), '# founderos-personal\n');
  execFileSync('git', ['-C', lucru, 'add', '-A']);
  execFileSync('git', ['-C', lucru, '-c', 'user.name=GitHub', '-c', 'user.email=gh@exemplu.test', 'commit', '-qm', 'Initial commit']);
  execFileSync('git', ['-C', lucru, 'push', '-q', 'origin', 'HEAD:main']);
  const negol = instaleaza(radacina, 'copie', adresa(strain));
  assert.strictEqual(negol.status, 1);
  assert.match(negol.stderr, /nu e gol: are commituri care nu sunt ale acestui loc \(de pildă un README făcut la creare\)\. Nu urc peste ele\./);
  assert.strictEqual(git('remote'), '', 'nelegat');
  assert.strictEqual(execFileSync('git', ['-C', strain, 'rev-list', '--count', 'main'], { encoding: 'utf8' }).trim(), '1', 'depozitul neatins');

  // depozitul gol: legat, urcat, cu urmărirea ramurii
  const depozit = path.join(temp('fos-instalare-depozit-'), 'founderos-personal.git');
  execFileSync('git', ['init', '-q', '--bare', depozit]);
  const cap = git('rev-parse', 'HEAD');
  const r = instaleaza(radacina, 'copie', adresa(depozit));
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /^Locul personal e legat de file:\/\/\/.*founderos-personal\.git \(ramura main\) și memoria a ajuns acolo \(\d+ commituri\)\./);
  assert.match(r.stdout, /secretele \(fișierele \.env\) nu pleacă/);
  assert.strictEqual(execFileSync('git', ['-C', depozit, 'rev-parse', 'main'], { encoding: 'utf8' }).trim(), cap);
  assert.strictEqual(git('rev-parse', '--abbrev-ref', '@{u}'), 'origin/main');
  p = pas(I.verificare(personal), 'copie');
  assert.strictEqual(p.stare, 'facut');
  assert.match(p.urma, /^pe disc: legat de file:\/\/\/.*founderos-personal\.git, ultimul commit e acolo$/);

  // a doua rulare: nimic schimbat
  const r2 = instaleaza(radacina, 'copie', adresa(depozit));
  assert.strictEqual(r2.status, 0, r2.stderr);
  assert.match(r2.stdout, /era deja legat de .*, iar ultimul commit e acolo\. N-am schimbat nimic\./);

  // un commit neurcat: de făcut; comanda îl urcă
  fs.writeFileSync(path.join(personal, 'nota.md'), 'o notă\n');
  git('add', 'nota.md');
  git('commit', '-qm', 'o notă');
  p = pas(I.verificare(personal), 'copie');
  assert.strictEqual(p.stare, 'de_facut');
  assert.match(p.cum, /^Locul e legat de file:\/\/\/.*, dar un commit n-a ajuns acolo\. Pleacă singure la sfârșitul sesiunii; dacă rămân, în aplicația Claude/);
  assert.match(instaleaza(radacina, 'copie', adresa(depozit)).stdout, /era deja legat .*; am urcat ce rămăsese \(un commit\)\./);
  assert.strictEqual(pas(I.verificare(personal), 'copie').stare, 'facut');

  // alt depozit, cu locul deja legat: oprire, legătura rămâne
  const altul = path.join(temp('fos-instalare-altul-'), 'altul.git');
  execFileSync('git', ['init', '-q', '--bare', altul]);
  const dublu = instaleaza(radacina, 'copie', adresa(altul));
  assert.strictEqual(dublu.status, 1);
  assert.match(dublu.stderr, /e legat deja de alt depozit/);
  assert.strictEqual(git('remote', 'get-url', 'origin'), adresa(depozit));
});

test('fără comanda Claude Code, primul pas rămâne de făcut; onboardingul început, notat de asistent (45a)', () => {
  const radacina = temp('fos-instalare-claude-');
  assert.strictEqual(instaleaza(radacina, ...DATE).status, 0);
  const personal = path.join(radacina, 'personal');
  const bun = { node: '22.3.0', nodeBun: true, git: '2.50.0', nume: 'Ilinca Marin', email: 'ilinca@exemplu.test' };
  const fara = pas(I.verificare(personal, { sistem: { ...bun, claude: null } }), 'program');
  assert.strictEqual(fara.stare, 'de_facut');
  assert.match(fara.cum, /Claude Code/);
  assert.strictEqual(pas(I.verificare(personal, { sistem: { ...bun, claude: 'C:/x/claude.exe' } }), 'program').stare, 'facut');
  // prima repriză doar pune întrebări: asistentul notează începutul, iar pasul se bifează
  assert.strictEqual(pas(I.verificare(personal, { sistem: bun }), 'onboarding').stare, 'de_facut');
  I.noteaza(personal, 'onboarding', { merge: true, acum: new Date('2026-11-20T09:00:00') });
  assert.strictEqual(pas(I.verificare(personal, { sistem: bun }), 'onboarding').stare, 'facut');
  assert.throws(() => I.noteaza(personal, 'procese', { merge: true }), /nu e un pas pe care îl notează asistentul/);
});
