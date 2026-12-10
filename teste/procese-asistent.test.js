'use strict';
// Procesele asistentului, după hotărârea lui Liviu din 26 nov. (§8; S53a, S53b, S53c): dimineața adună tot și propune
// taskurile, cu varianta de weekend și lunea mai bogată; seara, doar în zilele lucrătoare, rezumă ziua; procesele puse
// înainte se aduc la forma nouă cât procedura lor n-a schimbat-o omul, cu orele omului.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync, execFileSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
const PROFIL = temp('fos-procese-asistent-profil-');
Object.assign(process.env, {
  GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com',
  GIT_CONFIG_GLOBAL: path.join(PROFIL, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1', FOUNDEROS_CLAUDE_HOME: path.join(PROFIL, 'claude'),
  FOUNDEROS_CALCULATOR: 'calculatorul-ilincai', FOUNDEROS_CLAUDE_CONFIG: path.join(PROFIL, 'claude.json'),
  // asocierea WhatsApp a probei, nu a calculatorului (146b, 3: semnul „are WhatsApp” e pachetul și asocierea)
  FOUNDEROS_WHATSAPP_DIR: path.join(PROFIL, 'whatsapp'),
  // legătura Gmail-ului secundar a probei (10 dec., §19, 135), nu a calculatorului
  FOUNDEROS_GMAIL_SECUNDAR_DIR: path.join(PROFIL, 'gmail-secundar'),
});
const asociaza = (da) => {
  const f = path.join(PROFIL, 'whatsapp', 'cont', 'stare.json');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify({ asociat: da, asociat_la: da ? '2026-12-01T08:00:00Z' : null }));
};
delete process.env.FOUNDEROS_OM;
const I = require('../nucleu/instalare');
const ceas = require('../nucleu/ceas');
const model = require('../nucleu/model');
const agentul = require('../nucleu/agentul');
const catreOm = require('../nucleu/catre-om');
const raport = require('../nucleu/raport');

const DATE = ['--nume', 'Ilinca Marin', '--email', 'ilinca@exemplu.test', '--asistent', 'Ada'];
const VECHI = path.join(__dirname, 'date', 'procese-vechi');

function locPersonal() {
  const radacina = temp('fos-procese-asistent-');
  const r = spawnSync(process.execPath, [path.join(PROGRAM, 'instaleaza.js'), ...DATE, '--radacina', radacina], { encoding: 'utf8', env: process.env });
  assert.strictEqual(r.status, 0, r.stderr);
  return path.join(radacina, 'personal');
}
const citeste = (loc, rel) => fs.readFileSync(path.join(loc, rel), 'utf8').replace(/\r/g, '');
const git = (loc, ...a) => execFileSync('git', a, { cwd: loc, encoding: 'utf8' });

test('S53a, S53b: dimineața rulează în fiecare zi, seara doar în zilele lucrătoare; ziua e în textul rulării', () => {
  const personal = locPersonal();
  I.alegeProces(personal, 'dimineata');
  I.alegeProces(personal, 'seara');
  assert.deepStrictEqual(model.verifica(personal), []);
  const proc = Object.fromEntries(ceas.citesteProcese(personal).map((r) => [r.id, r]));
  assert.deepStrictEqual(ceas.fereastraLui(proc.dimineata).zile, [0, 1, 2, 3, 4, 5, 6], 'dimineața, și în weekend');
  assert.deepStrictEqual(ceas.fereastraLui(proc.seara).zile, [1, 2, 3, 4, 5], 'seara, doar luni–vineri');
  assert.deepStrictEqual(ceas.fereastraLui(proc.seara).permis, [19, 21]);
  // sâmbătă dimineață: varianta de weekend se alege după ziua din textul rulării
  const sambata = new Date(2027, 0, 9, 7, 30);
  const l = ceas.incepe(personal, 'dimineata', { acum: sambata, program: PROGRAM, oricum: true });
  assert.match(l.text, / Azi e sâmbătă, 2027-01-09\./);
  assert.deepStrictEqual(l.unelte, ['citeste-email', 'citeste-calendar'], 'fără WhatsApp: îl citește rezumatul grupurilor (10 dec.)');
  ceas.incheie(personal, 'dimineata', { rezultat: 'sarita', rezumat: 'Nimic care să nu poată aștepta până luni.', acum: new Date(2027, 0, 9, 7, 40) });
  // „sarita” nu ajunge la om
  assert.strictEqual(catreOm.dupaRulare(personal, { id: 'dimineata', rezultat: 'sarita', inceput: sambata.toISOString() }, { titlu: 'Dimineața' }), null);
  assert.ok(catreOm.dupaRulare(personal, { id: 'dimineata', rezultat: 'reusita', inceput: sambata.toISOString() }, { titlu: 'Dimineața' }));
});

test('S53, S53a: pagina dimineții are taskurile propuse; agenda e doar a zilei, nu și săptămâna de luni', () => {
  const pagina = [
    '## Te așteaptă', '', '- Ana, contabila · email · cere extrasul până azi', '',
    '## Taskuri propuse', '', '- Trimite extrasul Anei · email de la Ana · îl cere azi', '- Confirmă ședința de bloc · grupul Blocul · ai promis ieri', '',
    '## Agenda zilei', '', '- 10:00–11:00 · Apel cu contabila · cu Ana', '',
    '## Săptămâna', '', '- marți · 09:00 Atelier', '- joi · 14:00 Furnizorul', '',
    '## Ți-am spus în weekend', '', '- ți-am spus sâmbătă: clientul cu comanda blocată', '',
  ].join('\n');
  assert.deepStrictEqual(agentul.propuse(null, pagina).map((x) => [x.titlu, x.nota]), [
    ['Trimite extrasul Anei', 'email de la Ana · îl cere azi'],
    ['Confirmă ședința de bloc', 'grupul Blocul · ai promis ieri'],
  ]);
  assert.deepStrictEqual(agentul.agenda(pagina), [{ ora: '10:00–11:00', titlu: 'Apel cu contabila · cu Ana' }]);
  // seara nu propune nimic: pagina ei n-are „Taskuri propuse”
  const seara = '## Ce ai închis\n\n- Plătește interfonul\n\n## A rămas deschis\n\n- Extrasul pentru Ana · email de la Ana\n';
  assert.deepStrictEqual(agentul.propuse(null, seara), []);
});

test('șabloanele: dimineața cere doar emailul și calendarul și ia grupurile din rezumatul lor; seara nu propune taskuri și nu cere WhatsApp (10 dec., §19, 123)', () => {
  const sablon = (id, f) => fs.readFileSync(path.join(PROGRAM, 'sabloane', 'procese', id, f), 'utf8').replace(/\r/g, '');
  const dim = sablon('dimineata', 'activitati/pregateste-dimineata.md');
  assert.match(dim, /^unelte_permise: \[citeste-email, citeste-calendar\]$/m);
  assert.doesNotMatch(dim, /unelte_daca_exista|citeste-whatsapp/);
  assert.match(dim, /grupuri-whatsapp-<data>\/grupuri\.md/);
  assert.match(dim, /rezumatul lor n-a rulat de la pagina de dinainte/);
  // rezumatul grupurilor: cere WhatsApp, deci rulează pe calculator, seara (10 dec.: la 6:25 calculatorul e de obicei închis)
  const gr = sablon('grupuri-whatsapp', 'activitati/rezuma-grupuri.md');
  assert.match(gr, /^unelte_permise: \[citeste-whatsapp\]$/m);
  assert.match(gr, /^citeste_din_afara: true$/m);
  assert.match(sablon('grupuri-whatsapp', 'proces.md'), /^ {2}ore: 18-19$/m);
  assert.doesNotMatch(gr, /ora 6\b/);
  assert.match(gr, /\*\*La ora ta\*\* \(nu e recuperare\), închei cu „sarita”/);
  assert.match(gr, /\*\*Ca recuperare\*\* .* închei cu „reusita”/);
  assert.match(dim, /^## Varianta de weekend$/m);
  assert.match(dim, /rezultatul e „sarita”/);
  assert.match(dim, /`## Taskuri propuse`/);
  const sea = sablon('seara', 'activitati/rezuma-seara.md');
  assert.doesNotMatch(sea, /citeste-whatsapp/);
  assert.doesNotMatch(sea, /`## Taskuri propuse`/);
  assert.match(sea, /`## A rămas deschis`/);
  // pagina serii ia și rezumatul grupurilor de azi (10 dec.)
  assert.match(sea, /grupuri-whatsapp-<azi>\/grupuri\.md/);
  assert.match(sea, /`## Grupurile`/);
  assert.match(sablon('seara', 'proces.md'), /^ {2}fereastra: zi-lucratoare$/m);
  assert.deepStrictEqual(I.PROCESE_ASISTENT.filter((p) => p.cereWhatsapp).map((p) => p.id), ['grupuri-whatsapp']);
});

// 10 dec. (§19, 123): fără „dacă există”; rezumatul grupurilor e o rutină a lui, pe calculator, înaintea paginii dimineții
const cuWhatsapp = (personal) => {
  const wa = path.join(personal, 'conectori', 'whatsapp');
  fs.mkdirSync(wa, { recursive: true });
  for (const f of ['pachet.yaml', 'actiuni.yaml']) fs.copyFileSync(path.join(PROGRAM, 'sabloane', 'conectori', 'whatsapp', f), path.join(wa, f));
  asociaza(true);
};

test('rezumatul grupurilor: vine cu dimineața doar la cine are WhatsApp; la ora lui nu se spune, ca recuperare se spune', () => {
  const fara = locPersonal();
  assert.strictEqual(I.alegeProces(fara, 'dimineata').cu, undefined, 'fără WhatsApp, doar dimineața');
  assert.ok(!fs.existsSync(path.join(fara, 'operational', 'procese', 'grupuri-whatsapp')));
  assert.strictEqual(I.proceseDeAles(fara).find((p) => p.id === 'grupuri-whatsapp').sePoate, false);

  // pachetul fără asociere: dimineața vine singură (146b, 3)
  const neasociat = locPersonal();
  cuWhatsapp(neasociat);
  asociaza(false);
  assert.strictEqual(I.alegeProces(neasociat, 'dimineata').cu, undefined, 'WhatsApp neasociat: fără rezumatul grupurilor');

  const personal = locPersonal();
  cuWhatsapp(personal);
  assert.deepStrictEqual(I.alegeProces(personal, 'dimineata').cu, ['grupuri-whatsapp']);
  assert.deepStrictEqual(model.verifica(personal), []);
  const p = model.proces(personal, 'grupuri-whatsapp');
  assert.deepStrictEqual([p.declansator.fel, p.declansator.ore, p.gazda], ['timp', '18-19', 'ilinca']);
  // ora rezumatului ratată (calculatorul închis între 18 și 19): rulează o dată, târziu, ca recuperare, și se spune
  const tarziu = new Date(2027, 0, 11, 21, 0);
  const l = ceas.incepe(personal, 'grupuri-whatsapp', { acum: tarziu, program: PROGRAM });
  assert.deepStrictEqual([l.recuperare, l.unelte], [true, ['citeste-whatsapp']]);
  assert.match(l.text, /Este o recuperare/);
  const r = ceas.incheie(personal, 'grupuri-whatsapp', { rezultat: 'reusita', rezumat: '2 grupuri; 1 lucru te așteaptă', acum: new Date(2027, 0, 11, 21, 5) });
  assert.strictEqual(r.rezultat, 'recuperata');
  assert.match(catreOm.dupaRulare(personal, { id: 'grupuri-whatsapp', rezultat: r.rezultat, inceput: tarziu.toISOString() }, { titlu: 'Rezumatul grupurilor' }).text, /Rezumatul grupurilor/);
  // a doua zi, la ora lui: se încheie „sarita”, iar omul nu primește nimic separat (pagina dimineții îl duce)
  const laOra = new Date(2027, 0, 12, 18, 30);
  const l2 = ceas.incepe(personal, 'grupuri-whatsapp', { acum: laOra, program: PROGRAM });
  assert.strictEqual(l2.recuperare, false);
  const r2 = ceas.incheie(personal, 'grupuri-whatsapp', { rezultat: 'sarita', rezumat: '3 grupuri', acum: new Date(2027, 0, 12, 18, 35) });
  assert.strictEqual(r2.rezultat, 'sarita');
  assert.strictEqual(catreOm.dupaRulare(personal, { id: 'grupuri-whatsapp', rezultat: r2.rezultat, inceput: laOra.toISOString() }, { titlu: 'Rezumatul grupurilor' }), null);
});

test('locurile de dinainte: dimineața neatinsă din 8 dec. se aduce la zi și primește rezumatul grupurilor; una schimbată de om rămâne, iar `verifica` spune câmpul retras', () => {
  const personal = locPersonal();
  cuWhatsapp(personal);
  const rel = 'operational/procese/dimineata/activitati/pregateste-dimineata.md';
  const veche = fs.readFileSync(path.join(VECHI, 'pregateste-dimineata-10-dec.md'), 'utf8').replace('{{rol}}', 'personal-asistent');
  const pune = (loc, text) => {
    raport.instaleazaProcesul(loc, 'dimineata');
    fs.writeFileSync(path.join(loc, rel), text);
    git(loc, 'add', '-A');
    git(loc, 'commit', '-qm', 'dimineața de dinainte');
  };
  pune(personal, veche);
  assert.match(model.verifica(personal).join('\n'), /unelte_daca_exista: câmp retras din 10 dec\.: unealta e cerută \(unelte_permise\) sau nu e; pentru amândouă, două activități sau două rutine/);
  // la rulare, câmpul retras nu dă nicio unealtă și nu oprește nimic
  assert.deepStrictEqual(ceas.incepe(personal, 'dimineata', { acum: new Date(2027, 0, 11, 8, 30), program: PROGRAM, oricum: true }).unelte, ['citeste-email', 'citeste-calendar']);
  ceas.incheie(personal, 'dimineata', { rezultat: 'reusita', rezumat: 'gata', acum: new Date(2027, 0, 11, 8, 40) });
  git(personal, 'add', '-A');
  git(personal, 'commit', '-qm', 'rularea');
  const t = I.aduProceseleLaZi(personal);
  assert.match(t, /^„Dimineața” e adusă la forma nouă/);
  assert.match(t, /Grupurile de WhatsApp au acum rutina lor, „Rezumatul grupurilor”/);
  assert.doesNotMatch(citeste(personal, rel), /unelte_daca_exista/);
  assert.ok(fs.existsSync(path.join(personal, 'operational', 'procese', 'grupuri-whatsapp', 'proces.md')));
  assert.deepStrictEqual(model.verifica(personal), []);
  assert.strictEqual(git(personal, 'status', '--porcelain', '--', 'operational/procese'), '', 'totul e în commit');
  assert.strictEqual(I.aduProceseleLaZi(personal), null, 'a doua oară, nimic');

  // „Spune-mi pe Slack” pusă de om după pagină (§19, 125) rămâne la aducerea la zi
  const cuSlack = locPersonal();
  pune(cuSlack, veche);
  const dirD = path.join(cuSlack, 'operational', 'procese', 'dimineata');
  fs.writeFileSync(path.join(dirD, 'proces.md'), fs.readFileSync(path.join(dirD, 'proces.md'), 'utf8').replace(/^activitati: \[pregateste-dimineata\]$/m, 'activitati: [pregateste-dimineata, spune-pe-slack]'));
  fs.writeFileSync(path.join(dirD, 'activitati', 'spune-pe-slack.md'), '---\nid: spune-pe-slack\ntitlu: "Spune-mi pe Slack"\nrol: personal-asistent\nfel_de_lucru: autonom\nprin: scrie-omului\ncanal: slack\n---\n');
  git(cuSlack, 'add', '-A');
  git(cuSlack, 'commit', '-qm', 'pe Slack');
  assert.match(I.aduProceseleLaZi(cuSlack), /^„Dimineața” e adusă la forma nouă/);
  assert.deepStrictEqual(model.proces(cuSlack, 'dimineata').activitati, ['pregateste-dimineata', 'spune-pe-slack']);

  // schimbată de om: nu se rescrie; `verifica` o spune, iar asistentul îi propune omului schimbarea
  const alt = locPersonal();
  pune(alt, `${veche}\nGrupul familiei nu intră.\n`);
  const spus = I.aduProceseleLaZi(alt);
  assert.match(spus, /„Dimineața” are procedura schimbată de om/);
  assert.match(spus, /mai are `unelte_daca_exista`, retras pe 10 dec\..*fă-i omului o propunere de schimbare \(`jurnal\.js adauga` cu `despre: activitate:dimineata\/pregateste-dimineata`\)/);
  assert.match(citeste(alt, rel), /unelte_daca_exista/);
  assert.match(model.verifica(alt).join('\n'), /câmp retras din 10 dec\./);
});

test('146b, 3: rezumatul grupurilor, șters de om, nu revine; o dimineață de după despărțire se aduce la zi fără el', () => {
  const personal = locPersonal();
  cuWhatsapp(personal);
  I.alegeProces(personal, 'dimineata');
  const dirG = path.join(personal, 'operational', 'procese', 'grupuri-whatsapp');
  assert.ok(fs.existsSync(dirG));
  fs.rmSync(dirG, { recursive: true });
  git(personal, 'add', '-A');
  git(personal, 'commit', '-qm', 'omul a scos rezumatul grupurilor');
  assert.strictEqual(I.aduProceseleLaZi(personal), null, 'pornirea obișnuită nu-l pune înapoi');
  assert.ok(!fs.existsSync(dirG));
  // dimineața din 10 dec., cu grupurile deja despărțite (și proces.md de atunci): se aduce la forma nouă, fără grupuri
  const rel = 'operational/procese/dimineata/activitati/pregateste-dimineata.md';
  fs.writeFileSync(path.join(personal, rel), fs.readFileSync(path.join(VECHI, 'pregateste-dimineata-10-dec-grupuri.md'), 'utf8').replace('{{rol}}', 'personal-asistent'));
  fs.writeFileSync(path.join(personal, 'operational/procese/dimineata/proces.md'), fs.readFileSync(path.join(VECHI, 'proces-dimineata-10-dec.md'), 'utf8').replace('{{gazda}}', 'ilinca'));
  git(personal, 'add', '-A');
  git(personal, 'commit', '-qm', 'dimineața din 10 dec.');
  const t = I.aduProceseleLaZi(personal);
  assert.match(t, /^„Dimineața” e adusă la forma nouă/);
  assert.doesNotMatch(t, /Grupurile de WhatsApp au acum rutina lor/);
  assert.ok(!fs.existsSync(dirG));
  assert.match(citeste(personal, rel), /din cloud|În cloud/);
  assert.match(citeste(personal, 'operational/procese/dimineata/proces.md'), /când pagina se face în cloud, pleacă pe email/);
});

test('128: dimineața și seara de la audit (cu excepția cloudului), neatinse, se aduc la pagina care citește doar locul personal; și cu „Spune-mi pe Slack” pusă de om', () => {
  const personal = locPersonal();
  cuWhatsapp(personal);
  I.alegeProces(personal, 'dimineata');
  I.alegeProces(personal, 'seara');
  const relD = 'operational/procese/dimineata/activitati/pregateste-dimineata.md';
  const relS = 'operational/procese/seara/activitati/rezuma-seara.md';
  fs.writeFileSync(path.join(personal, relD), fs.readFileSync(path.join(VECHI, 'pregateste-dimineata-10-dec-cloud.md'), 'utf8').replace('{{rol}}', 'personal-asistent'));
  fs.writeFileSync(path.join(personal, relS), fs.readFileSync(path.join(VECHI, 'rezuma-seara-10-dec-cloud.md'), 'utf8').replace('{{rol}}', 'personal-asistent'));
  // „Spune-mi pe Slack”, pusă de om la dimineață (§19, 125)
  const dirD = path.join(personal, 'operational', 'procese', 'dimineata');
  fs.writeFileSync(path.join(dirD, 'proces.md'), fs.readFileSync(path.join(dirD, 'proces.md'), 'utf8').replace(/^activitati: \[pregateste-dimineata\]$/m, 'activitati: [pregateste-dimineata, spune-pe-slack]'));
  fs.writeFileSync(path.join(dirD, 'activitati', 'spune-pe-slack.md'), '---\nid: spune-pe-slack\ntitlu: "Spune-mi pe Slack"\nrol: personal-asistent\nfel_de_lucru: autonom\nprin: scrie-omului\ncanal: slack\n---\n');
  git(personal, 'add', '-A');
  git(personal, 'commit', '-qm', 'formele de la audit');
  assert.match(citeste(personal, relD), /consolidare\.js" dimineata/);
  const t = I.aduProceseleLaZi(personal);
  assert.match(t, /^„Dimineața” și „Seara” sunt aduse la forma nouă/);
  assert.doesNotMatch(t, /schimbată de om|Grupurile de WhatsApp au acum rutina lor/);
  assert.strictEqual(citeste(personal, relD), fs.readFileSync(path.join(PROGRAM, 'sabloane', 'procese', 'dimineata', 'activitati', 'pregateste-dimineata.md'), 'utf8').replace(/\r/g, '').replace('{{rol}}', 'personal-asistent'));
  assert.doesNotMatch(citeste(personal, relD), /consolidare\.js" dimineata|Țin de <organizație>/);
  assert.doesNotMatch(citeste(personal, relS), /\.\.\/organizatii/);
  assert.deepStrictEqual(model.proces(personal, 'dimineata').activitati, ['pregateste-dimineata', 'spune-pe-slack']);
  assert.strictEqual(I.aduProceseleLaZi(personal), null, 'a doua oară, nimic');
});

test('146b, 5: un proces.md schimbat de om (cadența, titlul, textul) nu se rescrie; ce păstrează programul nu-l face „al omului”', () => {
  const personal = locPersonal();
  I.alegeProces(personal, 'seara');
  const rel = 'operational/procese/seara/activitati/rezuma-seara.md';
  const relP = 'operational/procese/seara/proces.md';
  const pune = (proces) => {
    fs.writeFileSync(path.join(personal, rel), fs.readFileSync(path.join(VECHI, 'rezuma-seara-10-dec.md'), 'utf8').replace('{{rol}}', 'personal-asistent'));
    fs.writeFileSync(path.join(personal, relP), proces);
    git(personal, 'add', '-A');
    git(personal, 'commit', '-qm', 'seara');
  };
  const sablon = fs.readFileSync(path.join(VECHI, 'proces-seara-26-nov.md'), 'utf8').replace('{{gazda}}', 'ilinca');
  // omul a schimbat fereastra și textul: rămâne, cu procedura veche cu tot
  const alOmului = sablon.replace('fereastra: zi-lucratoare', 'fereastra: oricand').replace('Vinerea rezumă săptămâna.', 'Vinerea nu rezumă săptămâna.');
  pune(alOmului);
  assert.match(I.aduProceseleLaZi(personal), /^„Seara” are rutina \(cadența, fereastra, modelul, titlul sau descrierea\) schimbată de om, deci n-a fost adusă la forma nouă/);
  assert.strictEqual(citeste(personal, relP), alOmului.replace(/\r/g, ''));
  // doar orele, starea și data apariției schimbate: se aduce la zi, cu ele păstrate
  pune(sablon.replace(/^ {2}ore: .*$/m, '  ore: 18-20').replace('stare: activ', 'stare: pauza').replace(/^gazda: .*$/m, 'gazda: ilinca\ncreat_la: 2026-11-26T08:00:00.000Z'));
  assert.match(I.aduProceseleLaZi(personal), /^„Seara” e adusă la forma nouă/);
  const p = model.proces(personal, 'seara');
  assert.deepStrictEqual([p.declansator.ore, p.stare], ['18-20', 'pauza']);
  assert.match(citeste(personal, relP), /^creat_la: 2026-11-26T08:00:00\.000Z$/m);
});

test('146b, 16: fiecare rutină a asistentului are intrarea ei în amprentele formelor vechi', () => {
  const src = fs.readFileSync(path.join(PROGRAM, 'nucleu', 'instalare.js'), 'utf8');
  for (const { id } of I.PROCESE_ASISTENT) {
    const k = /-/.test(id) ? `'${id}':` : `${id}:`;
    assert.ok(src.split('const PROCEDURI_VECHI')[1].split('};')[0].includes(k), `PROCEDURI_VECHI: ${id}`);
    assert.ok(src.split('const PROCESE_VECHI')[1].split('};')[0].includes(k), `PROCESE_VECHI: ${id}`);
  }
});

test('S53c: procesele puse înainte se aduc la forma nouă, cu orele omului; o procedură schimbată de om rămâne', () => {
  const personal = locPersonal();
  // forma de dinainte de 26 nov., cu orele schimbate de asistent (ca la Liviu: 8–9 și 18–20)
  // `proces.md`, în forma lui din 26 nov. (raportul 146b, 5: o formă a omului n-ar mai fi rescrisă)
  const vechi = (id, act, ore) => {
    const dir = path.join(personal, 'operational', 'procese', id);
    fs.mkdirSync(path.join(dir, 'activitati'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'proces.md'), fs.readFileSync(path.join(VECHI, `proces-${id}-26-nov.md`), 'utf8').replace('{{gazda}}', 'ilinca').replace(/^ {2}ore: .*$/m, `  ore: ${ore}`));
    fs.writeFileSync(path.join(dir, 'activitati', `${act}.md`), fs.readFileSync(path.join(VECHI, `${act}.md`), 'utf8').replace('{{rol}}', 'personal-asistent'));
  };
  vechi('dimineata', 'pregateste-dimineata', '8-9');
  vechi('seara', 'rezuma-seara', '18-20');
  git(personal, 'add', '-A');
  git(personal, 'commit', '-qm', 'procesele de dinainte');

  const t = I.aduProceseleLaZi(personal);
  assert.match(t, /^„Dimineața” și „Seara” sunt aduse la forma nouă: .*orele și starea au rămas cum le-a lăsat omul\.$/);
  const nou = (id, f) => fs.readFileSync(path.join(PROGRAM, 'sabloane', 'procese', id, f), 'utf8').replace(/\r/g, '').replace('{{rol}}', 'personal-asistent');
  assert.strictEqual(citeste(personal, 'operational/procese/dimineata/activitati/pregateste-dimineata.md'), nou('dimineata', 'activitati/pregateste-dimineata.md'));
  assert.strictEqual(citeste(personal, 'operational/procese/seara/activitati/rezuma-seara.md'), nou('seara', 'activitati/rezuma-seara.md'));
  const pd = model.proces(personal, 'dimineata');
  const ps = model.proces(personal, 'seara');
  assert.deepStrictEqual([pd.stare, pd.gazda, pd.declansator.ore], ['activ', 'ilinca', '8-9'], 'orele omului rămân');
  assert.deepStrictEqual([ps.declansator.ore, ps.declansator.fereastra], ['18-20', 'zi-lucratoare']);
  assert.match(pd.rezultat, /cu taskurile propuse/);
  assert.deepStrictEqual(model.verifica(personal), []);
  assert.match(git(personal, 'log', '-1', '--format=%s'), /^Procesele asistentului, aduse la zi din program \(dimineata, seara\)/);
  assert.strictEqual(git(personal, 'status', '--porcelain', '--', 'operational/procese'), '', 'totul e în commit');
  assert.strictEqual(I.aduProceseleLaZi(personal), null, 'a doua oară, nimic');

  // o procedură schimbată de asistent rămâne a omului
  const alt = locPersonal();
  const dir = path.join(alt, 'operational', 'procese', 'seara');
  fs.mkdirSync(path.join(dir, 'activitati'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'proces.md'), '---\nid: seara\ntitlu: "Seara"\nstare: activ\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  ore: 19-21\ngazda: ilinca\nactivitati: [rezuma-seara]\n---\n');
  const schimbata = `${fs.readFileSync(path.join(VECHI, 'rezuma-seara.md'), 'utf8').replace('{{rol}}', 'personal-asistent')}\nGrupul familiei nu intră.\n`;
  fs.writeFileSync(path.join(dir, 'activitati', 'rezuma-seara.md'), schimbata);
  assert.match(I.aduProceseleLaZi(alt), /^„Seara” are procedura schimbată de om, deci n-a fost adusă la forma nouă/);
  assert.strictEqual(fs.readFileSync(path.join(dir, 'activitati', 'rezuma-seara.md'), 'utf8'), schimbata);
});

test('pozele din grupuri (Liviu, 26 nov.; propunerea din 22 nov.): rezumatul grupurilor le deschide cu get_attachment (din 10 dec.), iar dimineața de ieri se aduce la zi', () => {
  const gr = fs.readFileSync(path.join(PROGRAM, 'sabloane', 'procese', 'grupuri-whatsapp', 'activitati', 'rezuma-grupuri.md'), 'utf8');
  assert.match(gr, /\*\*Pozele și documentele:\*\* un mesaj cu atașament .* îl deschizi cu `get_attachment`/);
  assert.match(gr, /Cel mult 10 atașamente/);
  // unealta e în citirea WhatsApp, deci rularea o are
  const wa = fs.readFileSync(path.join(PROGRAM, 'sabloane', 'conectori', 'whatsapp', 'actiuni.yaml'), 'utf8');
  assert.match(wa, /^citeste-whatsapp: \[[^\]]*\bget_attachment\b/m);
  // un loc cu dimineața de ieri (fără poze) o primește pe cea nouă
  const personal = locPersonal();
  I.alegeProces(personal, 'dimineata');
  const rel = 'operational/procese/dimineata/activitati/pregateste-dimineata.md';
  fs.writeFileSync(path.join(personal, rel), fs.readFileSync(path.join(VECHI, 'pregateste-dimineata-26-nov.md'), 'utf8').replace('{{rol}}', 'personal-asistent'));
  git(personal, 'add', '-A');
  git(personal, 'commit', '-qm', 'dimineața de ieri');
  assert.match(I.aduProceseleLaZi(personal), /^„Dimineața” e adusă la forma nouă/);
  assert.match(citeste(personal, rel), /grupuri-whatsapp-<data>/);
  assert.doesNotMatch(citeste(personal, rel), /unelte_daca_exista/);
});

test('lucrul pregătit (raportul 105, §6): pasul 6 nu mai caută alegerile cu Grep, le are în textul rulării; forma din 1 dec. se aduce la zi', () => {
  const dim = fs.readFileSync(path.join(PROGRAM, 'sabloane', 'procese', 'dimineata', 'activitati', 'pregateste-dimineata.md'), 'utf8');
  const pas6 = /^6\. \*\*Taskurile propuse\.\*\*.*$/m.exec(dim)[0];
  assert.doesNotMatch(pas6, /Grep|caută în `taskuri\/`/);
  assert.match(pas6, /Alegerile omului la propunerile tale de data trecută le ai în textul rulării\./);
  assert.match(pas6, /„Nu e cazul” îți arată ce fel de lucruri nu merită un task/, 'restul pasului rămâne');
  const personal = locPersonal();
  I.alegeProces(personal, 'dimineata');
  const rel = 'operational/procese/dimineata/activitati/pregateste-dimineata.md';
  fs.writeFileSync(path.join(personal, rel), fs.readFileSync(path.join(VECHI, 'pregateste-dimineata-1-dec.md'), 'utf8').replace('{{rol}}', 'personal-asistent'));
  git(personal, 'add', '-A');
  git(personal, 'commit', '-qm', 'dimineața din 1 dec.');
  assert.match(I.aduProceseleLaZi(personal), /^„Dimineața” e adusă la forma nouă/);
  assert.doesNotMatch(citeste(personal, rel), /Grep, `propunerea/);
});

// S143 (7 dec.; §19, 99), revizuit pe 10 dec. (§19, 135): dimineața ia Gmail-ul secundar din rutina lui, marcat
// „Gmail secundar”; o lipsă a lui nu blochează
test('S143: dimineața ia Gmail-ul secundar din rezumatul rutinei lui, marcat „Gmail secundar”; dimineața din 7 dec. e adusă la zi', () => {
  const dim = fs.readFileSync(path.join(PROGRAM, 'sabloane', 'procese', 'dimineata', 'activitati', 'pregateste-dimineata.md'), 'utf8');
  assert.doesNotMatch(dim, /Dacă ai și uneltele/);
  assert.match(dim, /rutina „Emailul secundar”/);
  assert.match(dim, /email-secundar-<data>\/email-secundar\.md/);
  assert.match(dim, /marcate „Gmail secundar”/);
  assert.match(dim, /rezumatul grupurilor sau al Gmail-ului secundar lipsă nu blochează\./);
  const sea = fs.readFileSync(path.join(PROGRAM, 'sabloane', 'procese', 'seara', 'activitati', 'rezuma-seara.md'), 'utf8');
  assert.doesNotMatch(sea, /Dacă ai și uneltele/);
  assert.match(sea, /email-secundar-<azi>\/email-secundar\.md/);
  const es = fs.readFileSync(path.join(PROGRAM, 'sabloane', 'procese', 'email-secundar', 'activitati', 'rezuma-email-secundar.md'), 'utf8');
  assert.match(es, /^unelte_permise: \[citeste-email-secundar\]$/m);
  assert.match(es, /^citeste_din_afara: true$/m);
  assert.match(fs.readFileSync(path.join(PROGRAM, 'sabloane', 'procese', 'email-secundar', 'proces.md'), 'utf8'), /^ {2}ore: 18-19$/m);
  const personal = locPersonal();
  I.alegeProces(personal, 'dimineata');
  const rel = 'operational/procese/dimineata/activitati/pregateste-dimineata.md';
  fs.writeFileSync(path.join(personal, rel), fs.readFileSync(path.join(VECHI, 'pregateste-dimineata-7-dec.md'), 'utf8').replace('{{rol}}', 'personal-asistent'));
  git(personal, 'add', '-A');
  git(personal, 'commit', '-qm', 'dimineața din 7 dec.');
  assert.match(I.aduProceseleLaZi(personal), /^„Dimineața” e adusă la forma nouă/);
  assert.match(citeste(personal, rel), /rutina „Emailul secundar”/);
  assert.ok(!fs.existsSync(path.join(personal, 'operational', 'procese', 'email-secundar')), 'fără Gmail-ul secundar legat, rutina nu vine');
});

// Redenumirea din 7 dec. („Gmail secundar”): dimineața și seara puse cu numele de dinainte se aduc la zi singure
test('dimineața și seara cu numele de dinainte al celui de-al doilea cont Gmail sunt aduse la „Gmail secundar”', () => {
  const personal = locPersonal();
  I.alegeProces(personal, 'dimineata');
  I.alegeProces(personal, 'seara');
  const dim = 'operational/procese/dimineata/activitati/pregateste-dimineata.md';
  const sea = 'operational/procese/seara/activitati/rezuma-seara.md';
  fs.writeFileSync(path.join(personal, dim), fs.readFileSync(path.join(VECHI, 'pregateste-dimineata-7-dec-gmail.md'), 'utf8').replace('{{rol}}', 'personal-asistent'));
  fs.writeFileSync(path.join(personal, sea), fs.readFileSync(path.join(VECHI, 'rezuma-seara-7-dec-gmail.md'), 'utf8').replace('{{rol}}', 'personal-asistent'));
  git(personal, 'add', '-A');
  git(personal, 'commit', '-qm', 'dimineața și seara cu numele de dinainte');
  assert.match(I.aduProceseleLaZi(personal), /^„Dimineața” și „Seara” sunt aduse la forma nouă/);
  for (const rel of [dim, sea]) {
    assert.match(citeste(personal, rel), /Gmail-ului secundar/, rel);
    assert.doesNotMatch(citeste(personal, rel), /marca\w* „personal”|Dacă ai și uneltele/, rel);
  }
});

// ---------- 10 dec. (§19, 135): rutina „Emailul secundar” ----------

// Gmail-ul secundar instalat la Ilinca (fișierele pachetului, fără `claude mcp add`) și legat (sau nu) în folderul probei.
const cuSecundar = (personal, { legat = true } = {}) => {
  const d = path.join(personal, 'conectori', 'gmail-secundar');
  fs.cpSync(path.join(PROGRAM, 'sabloane', 'conectori', 'gmail-secundar'), d, { recursive: true, filter: (f) => !f.includes(`${path.sep}teste`) });
  const dir = process.env.FOUNDEROS_GMAIL_SECUNDAR_DIR;
  fs.rmSync(dir, { recursive: true, force: true });
  if (!legat) return;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'token.json'), JSON.stringify({ refresh_token: 'canar-proba', cont: 'ilinca.personal@gmail.test', legat_la: '2026-12-07T08:00:00.000Z' }));
  fs.writeFileSync(path.join(dir, 'stare.json'), JSON.stringify({ cont: 'ilinca.personal@gmail.test', legat_la: '2026-12-07T08:00:00.000Z' }));
};

test('S189: „Emailul secundar” vine cu dimineața doar la cine are Gmail-ul secundar legat; ștearsă de om, nu revine', () => {
  const fara = locPersonal();
  assert.strictEqual(I.alegeProces(fara, 'dimineata').cu, undefined, 'fără Gmail-ul secundar, doar dimineața');
  assert.match(I.proceseDeAles(fara).find((p) => p.id === 'email-secundar').motiv, /cere Gmail-ul secundar legat/);

  const nelegat = locPersonal();
  cuSecundar(nelegat, { legat: false });
  assert.strictEqual(I.alegeProces(nelegat, 'dimineata').cu, undefined, 'instalat, dar nelegat: fără rutină');

  const personal = locPersonal();
  cuSecundar(personal);
  assert.deepStrictEqual(I.alegeProces(personal, 'dimineata').cu, ['email-secundar']);
  assert.deepStrictEqual(model.verifica(personal), []);
  const p = model.proces(personal, 'email-secundar');
  assert.deepStrictEqual([p.declansator.ore, p.gazda, p.activitati], ['18-19', 'ilinca', ['rezuma-email-secundar']]);
  const l = ceas.incepe(personal, 'email-secundar', { acum: new Date(2027, 0, 11, 18, 30), program: PROGRAM });
  assert.deepStrictEqual([l.recuperare, l.unelte], [false, ['citeste-email-secundar']]);
  ceas.incheie(personal, 'email-secundar', { rezultat: 'sarita', rezumat: '3 emailuri', acum: new Date(2027, 0, 11, 18, 35) });
  // ștearsă de om: nici pornirea, nici o aducere la zi nu o pun înapoi
  fs.rmSync(path.join(personal, 'operational', 'procese', 'email-secundar'), { recursive: true });
  git(personal, 'add', '-A');
  git(personal, 'commit', '-qm', 'omul a scos emailul secundar');
  assert.strictEqual(I.aduProceseleLaZi(personal), null);
  assert.ok(!fs.existsSync(path.join(personal, 'operational', 'procese', 'email-secundar')));
});

test('S189, punctul 5: o pagină de ieri, neatinsă, se aduce la zi și primește o dată „Emailul secundar”; una schimbată de om rămâne, cu propunerea rutinei', () => {
  const personal = locPersonal();
  cuSecundar(personal);
  I.alegeProces(personal, 'seara');
  raport.instaleazaProcesul(personal, 'dimineata');
  const relD = 'operational/procese/dimineata/activitati/pregateste-dimineata.md';
  const relS = 'operational/procese/seara/activitati/rezuma-seara.md';
  fs.writeFileSync(path.join(personal, relD), fs.readFileSync(path.join(VECHI, 'pregateste-dimineata-10-dec-personal.md'), 'utf8').replace('{{rol}}', 'personal-asistent'));
  fs.writeFileSync(path.join(personal, relS), fs.readFileSync(path.join(VECHI, 'rezuma-seara-10-dec-personal.md'), 'utf8').replace('{{rol}}', 'personal-asistent'));
  git(personal, 'add', '-A');
  git(personal, 'commit', '-qm', 'paginile de ieri');
  const t = I.aduProceseleLaZi(personal);
  assert.match(t, /^„Dimineața” și „Seara” sunt aduse la forma nouă/);
  assert.match(t, /Gmail-ul secundar are acum rutina lui, „Emailul secundar”: rulează pe acest calculator seara, între 18 și 19/);
  const sablon = (f) => fs.readFileSync(path.join(PROGRAM, 'sabloane', 'procese', f), 'utf8').replace(/\r/g, '').replace('{{rol}}', 'personal-asistent');
  assert.strictEqual(citeste(personal, relD), sablon('dimineata/activitati/pregateste-dimineata.md'));
  assert.strictEqual(citeste(personal, relS), sablon('seara/activitati/rezuma-seara.md'));
  assert.ok(fs.existsSync(path.join(personal, 'operational', 'procese', 'email-secundar', 'proces.md')));
  assert.deepStrictEqual(model.verifica(personal), []);
  assert.strictEqual(git(personal, 'status', '--porcelain', '--', 'operational/procese'), '', 'totul e în commit');
  assert.strictEqual(I.aduProceseleLaZi(personal), null, 'a doua oară, nimic');

  // fără Gmail-ul secundar legat, pagina se aduce la zi fără rutină
  const fara = locPersonal();
  raport.instaleazaProcesul(fara, 'dimineata');
  fs.writeFileSync(path.join(fara, relD), fs.readFileSync(path.join(VECHI, 'pregateste-dimineata-10-dec-personal.md'), 'utf8').replace('{{rol}}', 'personal-asistent'));
  git(fara, 'add', '-A');
  git(fara, 'commit', '-qm', 'pagina de ieri');
  assert.doesNotMatch(I.aduProceseleLaZi(fara), /Emailul secundar/);
  assert.ok(!fs.existsSync(path.join(fara, 'operational', 'procese', 'email-secundar')));

  // schimbată de om: nu se rescrie; asistentul îi propune rutina
  const alt = locPersonal();
  cuSecundar(alt);
  raport.instaleazaProcesul(alt, 'dimineata');
  const aOmului = `${fs.readFileSync(path.join(VECHI, 'pregateste-dimineata-10-dec-personal.md'), 'utf8').replace('{{rol}}', 'personal-asistent')}\nGrupul familiei nu intră.\n`;
  fs.writeFileSync(path.join(alt, relD), aOmului);
  git(alt, 'add', '-A');
  git(alt, 'commit', '-qm', 'pagina omului');
  const s = I.aduProceseleLaZi(alt);
  assert.match(s, /„Dimineața” are procedura schimbată de om/);
  assert.match(s, /pomenește Gmail-ul secundar, dar `citeste-email` e din 10 dec\. doar Gmail-ul de lucru.*propune-i rutina „Emailul secundar” \(`instaleaza\.js alege email-secundar`\)/);
  assert.strictEqual(fs.readFileSync(path.join(alt, relD), 'utf8'), aOmului);
  assert.ok(!fs.existsSync(path.join(alt, 'operational', 'procese', 'email-secundar')));
});

// ---------- 10 dec. (hotărârea lui Liviu): rutinele mici de pe calculator, seara ----------

test('rezumatul grupurilor, mutat seara: pagina dimineții ia cel mai nou rezumat de la pagina de dinainte, cea a serii pe cel de azi', () => {
  const sablon = (f) => fs.readFileSync(path.join(PROGRAM, 'sabloane', 'procese', f), 'utf8');
  const dim = sablon('dimineata/activitati/pregateste-dimineata.md');
  // găsește rezumatul de ieri seară, nu doar pe cel „de azi”; unul mai vechi decât pagina de dinainte nu-l ia
  assert.match(dim, /cel mai nou rezumat al ei făcut de la pagina dimineții de dinainte încoace \(de ieri seară sau de azi\), `operational\/cazuri\/\*\/grupuri-whatsapp-<data>\/grupuri\.md`; unul mai vechi decât pagina de dinainte nu-l iei/);
  assert.match(dim, /„Grupurile, până ieri la 18:25”/);
  assert.match(dim, /^intrare: ".*de ieri seară sau de azi/m);
  assert.doesNotMatch(dim, /grupuri-whatsapp-<azi>/);
  const sea = sablon('seara/activitati/rezuma-seara.md');
  assert.match(sea, /`operational\/cazuri\/\*\/grupuri-whatsapp-<azi>\/grupuri\.md`/);
  const gr = sablon('grupuri-whatsapp/activitati/rezuma-grupuri.md');
  assert.match(gr, /citești de la ora la care s-a făcut acela/);
  assert.match(gr, /Fără niciunul, citești ultimele 24 de ore/);
  assert.match(gr, /după pagina serii din aceeași zi/);
});

test('rezumatul grupurilor, mutat seara: aducerea la zi mută ora la rutina neatinsă și n-o mută la cea cu ora schimbată de om', () => {
  const pune = (ore) => {
    const personal = locPersonal();
    cuWhatsapp(personal);
    const dir = path.join(personal, 'operational', 'procese', 'grupuri-whatsapp');
    fs.mkdirSync(path.join(dir, 'activitati'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'proces.md'), fs.readFileSync(path.join(VECHI, 'proces-grupuri-whatsapp-10-dec.md'), 'utf8').replace('{{gazda}}', 'ilinca').replace(/^ {2}ore: .*$/m, `  ore: ${ore}`));
    fs.writeFileSync(path.join(dir, 'activitati', 'rezuma-grupuri.md'), fs.readFileSync(path.join(VECHI, 'rezuma-grupuri-10-dec.md'), 'utf8').replace('{{rol}}', 'personal-asistent'));
    git(personal, 'add', '-A');
    git(personal, 'commit', '-qm', 'rezumatul de dimineață');
    return personal;
  };
  const neatins = pune('6-7');
  assert.match(I.aduProceseleLaZi(neatins), /^„Rezumatul grupurilor” e adusă la forma nouă: rulează seara, între 18 și 19/);
  assert.strictEqual(model.proces(neatins, 'grupuri-whatsapp').declansator.ore, '18-19');
  assert.match(citeste(neatins, 'operational/procese/grupuri-whatsapp/activitati/rezuma-grupuri.md'), /citești de la ora la care s-a făcut acela/);
  assert.deepStrictEqual(model.verifica(neatins), []);
  assert.strictEqual(I.aduProceseleLaZi(neatins), null, 'a doua oară, nimic');
  // ora schimbată de om (7–8): forma vine, ora rămâne a lui
  const schimbat = pune('7-8');
  assert.match(I.aduProceseleLaZi(schimbat), /^„Rezumatul grupurilor” e adusă la forma nouă/);
  assert.strictEqual(model.proces(schimbat, 'grupuri-whatsapp').declansator.ore, '7-8');
});
