'use strict';
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const m = require('../nucleu/model');

const RADACINA = path.join(__dirname, '..');

function scrie(dir, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}

const locGol = () => {
  const loc = temp('founderos-model-');
  scrie(loc, {
    'loc.yaml': 'id: yobi\nnume: "Yobi"\nfel: organizatie\nadmin_agenti: liviu\n',
    'membri.yaml': 'membri:\n  - id: liviu\n    nume: Liviu\n  - id: madalina\n    nume: Mădălina\n  - id: luciana\n    nume: Luciana\n',
  });
  return loc;
};

const OFERTARE = `---
id: ofertare
titlu: "Ofertare"
macroproces: flux-de-valoare      # opțional
divizie:
stare: activ
rezultat: "oferta trimisă clientului"
declansator:
  fel: om
activitati: [calcul-pret, redactare, trimitere]
subprocese:
  - { id: negociere, dupa: trimitere, cand: "clientul cere alt preț", activitati: [recalculare] }
---
`;

// Exemplul de referință: Yobi, cu procesul „Ofertare” (trei feluri de lucru), verificarea lunară SSM, cu declanșator automat, și un proiect.
function yobi() {
  const loc = locGol();
  scrie(loc, {
    'roluri/vanzari/fisa.md': '---\nid: vanzari\ntitular: madalina\n---\n',
    'roluri/ssm/fisa.md': '---\nid: ssm\ntitular: luciana\n---\n',
    'roluri/contabil/fisa.md': '---\nid: contabil\nagent: false\n---\n',
    'operational/macroprocese/flux-de-valoare.md': '---\nid: flux-de-valoare\ntitlu: "Fluxul de Valoare"\ncod: MP01\n---\n\nCe aduce bani.\n',
    'operational/macroprocese/administrativ-legal.md': '---\nid: administrativ-legal\ntitlu: "Administrativ și Legal"\ncod: MP04\n---\n',
    'operational/macroprocese/oameni.md': '---\nid: oameni\ntitlu: "Oameni"\ncod: MP02\n---\n',
    'operational/procese/ofertare/proces.md': OFERTARE,
    'operational/procese/ofertare/activitati/calcul-pret.md': '---\nid: calcul-pret\ntitlu: "Calculul prețului"\nrol: vanzari\nintrare: "cererea clientului"\nrezultat: "prețul calculat"\ntermen_zile: 2\n---\n\n## Pași\n\n- Ia cererea: ce vrea clientul\n* Caută în lista de prețuri\n1. Calculează „la cheie”\n2) Scrie prețul\n   pe două rânduri\n\n## Procedura\n\nPe larg, cu **atenție**.\n\n### Detalii\n\nRămân în procedură.\n\n## Altceva\n\nNu e procedură.\n',
    'operational/procese/ofertare/activitati/redactare.md': '---\nid: redactare\ntitlu: "Redactarea ofertei"\nrol: vanzari\nfel_de_lucru: autonom\nunelte_permise: [citeste-drive, scrie-drive]\ncitește_din_afara: false\n---\n\n## Pașii\n\n1. Ia prețul din taskul precedent.\n2. Completează șablonul.\n',
    'operational/procese/ofertare/activitati/trimitere.md': '---\nid: trimitere\ntitlu: "Trimiterea ofertei"\nrol: vanzari\nfel_de_lucru: manual\n---\n\nFără pași: omul știe ce are de făcut.\n',
    'operational/procese/ofertare/activitati/recalculare.md': '---\nid: recalculare\ntitlu: "Recalcularea"\nrol: vanzari\n---\n',
    'operational/procese/verificare-ssm/proces.md': '---\nid: verificare-ssm\ntitlu: "Verificarea lunară SSM"\nmacroproces: administrativ-legal\ndeclansator:\n  fel: timp\n  cadenta: lunar\n  fereastra: zi-lucratoare\ngazda: organizatie\nactivitati: [verificare]\n---\n',
    'operational/procese/verificare-ssm/activitati/verificare.md': '---\nid: verificare\ntitlu: "Verificarea"\nrol: ssm\nfel_de_lucru: autonom\nunelte_permise: [citeste-drive]\n---\n\n## Pași\n\n- Citește tabelul\n',
    'crestere/strategii/digitalizare.md': '---\nid: digitalizare\ntitlu: "Digitalizare și automatizare"\n---\n\nMai puțină hârtie.\n',
    'crestere/proiecte/implementare-crm/proiect.md': '---\ntip: proiect\nid: implementare-crm\ntitlu: "Implementarea CRM"\nstrategie: digitalizare\nresponsabil: om:liviu\nstare: activ\ninceput: 2026-11-12\nconditii_finalizare: "CRM-ul e folosit două săptămâni la rând"\netape: [analiza, implementare]\ninchis_la: null\ndecizie: null\n---\n\n## Obiectiv\n\nUn singur loc pentru clienți.\n',
    'crestere/proiecte/implementare-crm/livrabile/lista-campuri.md': '---\ntip: livrabil\nid: lista-campuri\ntitlu: "Lista câmpurilor din CRM"\netapa: analiza\nresponsabil: om:madalina\ntermen: 2026-11-20\nstare: de_facut\ncriterii_acceptare: "aprobată de Liviu"\n---\n\n## Pași\n\n- Adună câmpurile\n- Trimite lista\n\nText liber, după pași.\n',
    'crestere/proiecte/implementare-crm/livrabile/import.md': '---\ntip: livrabil\nid: import\ntitlu: "Importul datelor"\netapa: implementare\nstare: acceptat\n---\n',
  });
  return loc;
}

test('organizație fără nimic definit: totul gol, fără erori', () => {
  const loc = locGol();
  for (const f of ['macroprocese', 'divizii', 'strategii', 'procese', 'proiecte']) assert.deepStrictEqual(m[f](loc), [], f);
  assert.deepStrictEqual(m.verifica(loc), []);
  assert.strictEqual(m.hartaOrganizatiei(loc), '');
  assert.strictEqual(m.titular(loc, 'vanzari'), null);
  assert.throws(() => m.proces(loc, 'ofertare'), (e) => e.cod === 'lipsa');
  assert.throws(() => m.activitati(loc, 'ofertare'), (e) => e.cod === 'lipsa');
  assert.throws(() => m.activitate(loc, 'ofertare', 'x'), (e) => e.cod === 'lipsa');
  assert.throws(() => m.proiect(loc, 'crm'), (e) => e.cod === 'lipsa');
  assert.throws(() => m.livrabile(loc, 'crm'), (e) => e.cod === 'lipsa');
  // nici un loc cu foldere goale, nici un loc fără loc.yaml nu fac erori
  fs.mkdirSync(path.join(loc, 'operational', 'procese'), { recursive: true });
  fs.mkdirSync(path.join(loc, 'crestere', 'proiecte'), { recursive: true });
  assert.deepStrictEqual(m.verifica(loc), []);
  const faraNimic = temp('founderos-model-');
  assert.deepStrictEqual(m.verifica(faraNimic), []);
  assert.strictEqual(m.hartaOrganizatiei(faraNimic), '');
});

test('exemplul de referință nu are probleme', () => {
  assert.deepStrictEqual(m.verifica(yobi()), []);
});

test('macroprocese, divizii, strategii: forma și ordinea', () => {
  const loc = yobi();
  scrie(loc, { 'divizii/retail.md': '---\nid: retail\ntitlu: "Retail"\nresponsabil: om:madalina\n---\n' });
  // în ordinea codului, nu a numelui de fișier
  assert.deepStrictEqual(m.macroprocese(loc).map((x) => x.id), ['flux-de-valoare', 'oameni', 'administrativ-legal']);
  assert.deepStrictEqual(m.macroprocese(loc)[0], { id: 'flux-de-valoare', titlu: 'Fluxul de Valoare', cod: 'MP01', responsabil: null, procese: null, scop: 'Ce aduce bani.', cale: 'operational/macroprocese/flux-de-valoare.md' });
  assert.deepStrictEqual(m.divizii(loc), [{ id: 'retail', titlu: 'Retail', responsabil: 'om:madalina', cale: 'divizii/retail.md' }]);
  // un fișier vechi, doar cu titlul și descrierea: elementele din metodologie lipsesc, starea e „activa”
  assert.deepStrictEqual(m.strategii(loc), [{
    id: 'digitalizare', titlu: 'Digitalizare și automatizare', responsabil: null, obiectiv: null, masura: null, tinta: null, orizont: null, revizuire: null,
    stare: 'activa', deCe: '', directia: '', descriere: 'Mai puțină hârtie.', versiune: 1, cale: 'crestere/strategii/digitalizare.md',
  }]);
});

test('strategia cu elementele din metodologia 1.3, §7: antetul, „De ce” și „Direcția” din corp; verificarea lor', () => {
  const loc = yobi();
  scrie(loc, { 'crestere/strategii/clienti.md': '---\nid: clienti\ntitlu: "Clienți care revin"\nobiectiv: "Comenzi repetate"\nmasura: "clienți cu a doua comandă"\ntinta: "40%"\norizont: 2027-06-30\nrevizuire: trimestrial\nstare: pauza\n---\n\nPe scurt.\n\n## De ce\nPresupunerea: clienții uită de noi.\n\n## Direcția\nScriem după fiecare livrare; nu facem reduceri.\n' });
  const s = m.strategii(loc).find((x) => x.id === 'clienti');
  assert.deepStrictEqual([s.obiectiv, s.masura, s.tinta, s.orizont, s.revizuire, s.stare], ['Comenzi repetate', 'clienți cu a doua comandă', '40%', '2027-06-30', 'trimestrial', 'pauza']);
  assert.deepStrictEqual([s.deCe, s.directia, s.descriere], ['Presupunerea: clienții uită de noi.', 'Scriem după fiecare livrare; nu facem reduceri.', 'Pe scurt.']);
  assert.deepStrictEqual(m.verifica(loc).filter((x) => x.includes('clienti')), []);
  scrie(loc, { 'crestere/strategii/clienti.md': '---\nid: clienti\ntitlu: "Clienți"\nrevizuire: saptamanal\nstare: gata\norizont: "iunie"\n---\n' });
  assert.deepStrictEqual(m.verifica(loc).filter((x) => x.includes('clienti')), [
    'crestere/strategii/clienti.md: stare „gata”: activa, pauza, incheiata',
    'crestere/strategii/clienti.md: revizuire „saptamanal”: lunar, trimestrial, semestrial, anual',
    'crestere/strategii/clienti.md: orizontul „iunie” nu e o dată (AAAA-LL-ZZ)',
  ]);
});

test('procese: forma din plan, cu declanșatorul, gazda și subprocesele', () => {
  const loc = yobi();
  assert.deepStrictEqual(m.procese(loc).map((p) => p.id), ['ofertare', 'verificare-ssm']);
  assert.deepStrictEqual(m.proces(loc, 'ofertare'), {
    id: 'ofertare', titlu: 'Ofertare', macroproces: 'flux-de-valoare', divizie: null, responsabil: null, stare: 'activ', rezultat: 'oferta trimisă clientului', model: null,
    sistemDeLucru: 'baza', adresaCazuri: null, grup: null, benzi: [],
    // data apariției (ceasul în cloud, §8a punctul 12): lipsă într-un proces scris înainte
    creatLa: null,
    declansator: { fel: 'om', cadenta: null, fereastra: null, ore: null, ziua: null, de_la: null, subiect_contine: null, verifica_la: null, casuta: null, doar_daca: null, motiv: null },
    declansatoare: [], chemate: [],
    gazda: null, activitati: ['calcul-pret', 'redactare', 'trimitere'],
    subprocese: [{ id: 'negociere', titlu: null, dupa: 'trimitere', cand: 'clientul cere alt preț', activitati: ['recalculare'], apoi: null, sfarsit: null, responsabil: null, rezultat: null, eticheta: null }],
    // diagrama (17 nov.): un proces scris înainte n-are cei din afară, sfârșiturile și fazele
    dinAfara: [], sfarsituri: [], faze: [],
    // partea a doua: nimic ghicit de agent
    nesigur: [],
    cale: 'operational/procese/ofertare/proces.md',
  });
  const ssm = m.proces(loc, 'verificare-ssm');
  assert.deepStrictEqual(ssm.declansator, { fel: 'timp', cadenta: 'lunar', fereastra: 'zi-lucratoare', ore: null, ziua: null, de_la: null, subiect_contine: null, verifica_la: null, casuta: null, doar_daca: null, motiv: null });
  assert.strictEqual(ssm.gazda, 'organizatie');
  // un proces scris cât se poate de scurt: totul are o valoare implicită; declanșatorul pe un rând se citește la fel
  scrie(loc, {
    'operational/procese/scurt/proces.md': '---\ntitlu: "Scurt"\n---\n',
    'operational/procese/pe-email/proces.md': '---\ndeclansator: { fel: email, de_la: "a@b.ro", subiect_contine: "Comandă: nouă", verifica_la: 4h, casuta: gazda }\nstare: proba\n---\n',
  });
  const scurt = m.proces(loc, 'scurt');
  assert.deepStrictEqual([scurt.id, scurt.stare, scurt.declansator.fel, scurt.gazda, scurt.activitati, scurt.subprocese, scurt.macroproces], ['scurt', 'activ', 'om', null, [], [], null]);
  const email = m.proces(loc, 'pe-email');
  assert.deepStrictEqual(email.declansator, { fel: 'email', cadenta: null, fereastra: null, ore: null, ziua: null, de_la: 'a@b.ro', subiect_contine: 'Comandă: nouă', verifica_la: '4h', casuta: 'gazda', doar_daca: null, motiv: null });
  assert.deepStrictEqual([email.titlu, email.stare, email.gazda], ['pe-email', 'proba', 'organizatie']);
  // un id cu altă formă nu ajunge cale pe disc
  assert.throws(() => m.proces(loc, '../ofertare'), (e) => e.cod === 'lipsa');
});

test('activități: ordinea din proces, felul de lucru, pașii și procedura', () => {
  const loc = yobi();
  const a = m.activitati(loc, 'ofertare');
  assert.deepStrictEqual(a.map((x) => [x.id, x.subproces, x.felDeLucru]), [
    ['calcul-pret', null, 'asistat'], ['redactare', null, 'autonom'], ['trimitere', null, 'manual'], ['recalculare', 'negociere', 'asistat'],
  ]);
  assert.deepStrictEqual(a[0], {
    id: 'calcul-pret', proces: 'ofertare', subproces: null, titlu: 'Calculul prețului', rol: 'vanzari', felDeLucru: 'asistat',
    intrare: 'cererea clientului', rezultat: 'prețul calculat',
    // metodologia 1.4, §3a: fără obiecte numite și fără criteriu de predare
    intrari: [], rezultate: [], criteriuPredare: null,
    unelte: [], dacaExistaRetras: [], canal: null, citesteDinAfara: false, surseWeb: [], termenZile: 2,
    pasi: ['Ia cererea: ce vrea clientul', 'Caută în lista de prețuri', 'Calculează „la cheie”', 'Scrie prețul pe două rânduri'],
    procedura: 'Pe larg, cu **atenție**.\n\n### Detalii\n\nRămân în procedură.', cale: 'operational/procese/ofertare/activitati/calcul-pret.md',
    // diagrama (17 nov.): fără „asteapta” și decizie; un „###” fără număr e partea întâi a procedurii
    asteapta: null, trimite: null, decizie: null, pasiProcedurii: [{ numar: 1, titlu: 'Detalii', text: 'Rămân în procedură.' }], nesigur: [],
    // memoria agenților (23 nov.): fără `prin:`, activitatea o face agentul cu unelte
    prin: null,
  });
  // „## Pașii”, numerotat, ca în v1
  assert.deepStrictEqual(a[1].pasi, ['Ia prețul din taskul precedent.', 'Completează șablonul.']);
  assert.deepStrictEqual(a[1].unelte, ['citeste-drive', 'scrie-drive']);
  // o activitate fără pași e permisă: lista e goală, procedura la fel
  assert.deepStrictEqual([a[2].pasi, a[2].procedura, a[2].termenZile], [[], '', null]);
  assert.deepStrictEqual(m.activitate(loc, 'ofertare', 'recalculare'), a[3]);
  assert.deepStrictEqual(m.activitati(loc, m.proces(loc, 'ofertare')), a);
  assert.throws(() => m.activitate(loc, 'ofertare', 'lipsa'), (e) => e.cod === 'lipsa');
});

test('pasi și sectiune: semnele de listă, căsuțele, secțiunea lipsă', () => {
  assert.deepStrictEqual(m.pasi('## Pași\n- [ ] Unu\n- [x] Doi\n  * Trei, indentat\n\nUn rând de text nu e pas.\n**Nici** ăsta.\n---\n10. Zece\n'), ['Unu', 'Doi', 'Trei, indentat', 'Zece']);
  assert.deepStrictEqual(m.pasi('Fără secțiune\n- nu e pas\n'), []);
  assert.deepStrictEqual(m.pasi('## Pași\n'), []);
  assert.deepStrictEqual(m.pasi('## Pași'), []);
  // „ș” scris cu sedilă sau descompus, ca în fișierele mai vechi
  assert.deepStrictEqual(m.pasi('## Paşi\n- a\n'), ['a']);
  assert.deepStrictEqual(m.pasi('## Pași\n- a\n'), ['a']);
  assert.deepStrictEqual(m.pasi('# Titlu\n\n## Pași\r\n\r\n- a\r\n- b\r\n\r\n## Procedura\r\n- nu\r\n'), ['a', 'b']);
  // desparte: pașii și restul textului, oriunde ar sta textul; doar prima secțiune de pași contează
  assert.deepStrictEqual(m.desparte('Înainte.\n\n## Pași\n\n- a\n\nDupă listă.\n- b\n\n## Note\n\n- nu e pas\n\n## Pași\n\n- nici ăsta'),
    { pasi: ['a', 'b'], rest: 'Înainte.\n\nDupă listă.\n\n## Note\n\n- nu e pas\n\n## Pași\n\n- nici ăsta' });
  assert.deepStrictEqual(m.desparte(''), { pasi: [], rest: '' });
  assert.deepStrictEqual(m.desparte(null), { pasi: [], rest: '' });
  // un pas lung se scurtează la 300 de caractere, ca în v1
  assert.strictEqual(m.pasi(`## Pași\n- ${'cuvânt '.repeat(60)}`)[0].length, 300);
  assert.strictEqual(m.sectiune('## Procedura\n\nText.\n\n# Alt titlu\nRest', 'Procedura'), 'Text.');
  assert.strictEqual(m.sectiune('## Obiectiv\nUnu\n## Pași\n- a', 'Obiectiv'), 'Unu');
  assert.strictEqual(m.sectiune('Nimic', 'Procedura'), '');
  assert.strictEqual(m.faraSectiune('Înainte\n\n## Pași\n\n- a\n- b\n\n## După\n\nText', 'Pa[sș]ii?'), 'Înainte\n\n## După\n\nText');
  assert.strictEqual(m.faraSectiune('## Pași\n- a', 'Pa[sș]ii?'), '');
});

test('varianta lăsată de sincronizare nu e un al doilea element; un fișier necitit nu oprește lista', () => {
  const loc = yobi();
  scrie(loc, {
    'operational/macroprocese/oameni.varianta-liviu-2026-11-10.md': '---\nid: oameni\n---\n',
    'operational/procese/ofertare/activitati/redactare.varianta-liviu-2026-11-10.md': '---\nid: redactare\n---\n',
    'crestere/proiecte/implementare-crm/livrabile/import.varianta-madalina-2026-11-10.md': '---\nid: import\n---\n',
    'crestere/strategii/stricata.md': '---\nid: stricata\netape: [a, b\n---\n',
    'operational/procese/stricat/proces.md': '---\nactivitati: [a\n---\n',
    'crestere/proiecte/implementare-crm/livrabile/stricat.md': '---\nun rând fără două puncte\n---\n',
  });
  assert.strictEqual(m.macroprocese(loc).length, 3);
  assert.strictEqual(m.activitati(loc, 'ofertare').length, 4);
  assert.deepStrictEqual(m.livrabile(loc, 'implementare-crm').map((l) => l.id), ['import', 'lista-campuri']);
  assert.deepStrictEqual(m.strategii(loc).map((s) => s.id), ['digitalizare']);
  assert.deepStrictEqual(m.procese(loc).map((p) => p.id), ['ofertare', 'verificare-ssm']);
  const probleme = m.verifica(loc);
  assert.strictEqual(probleme.length, 3);
  for (const cale of ['crestere/strategii/stricata.md', 'operational/procese/stricat/proces.md', 'crestere/proiecte/implementare-crm/livrabile/stricat.md']) {
    assert.ok(probleme.some((p) => p.startsWith(`${cale}: nu se poate citi (`)), cale);
  }
  assert.throws(() => m.proces(loc, 'stricat'), (e) => e.cod === 'validare' && /nu se poate citi/.test(e.message));
});

test('proces fără macroproces: e permis și stă la urmă, sub „Fără macroproces”', () => {
  const loc = yobi();
  scrie(loc, {
    'operational/procese/arhivare/proces.md': '---\nid: arhivare\ntitlu: "Arhivarea"\nactivitati: [strange]\n---\n',
    'operational/procese/arhivare/activitati/strange.md': '---\nid: strange\ntitlu: "Strângerea actelor"\n---\n',
  });
  assert.strictEqual(m.proces(loc, 'arhivare').macroproces, null);
  assert.deepStrictEqual(m.verifica(loc), []);
  const harta = m.hartaOrganizatiei(loc);
  assert.match(harta, /### Fără macroproces\n\n- \*\*Arhivarea\*\* \(`arhivare`\), pornit de om: Strângerea actelor \(fără rol, asistat\)\n/);
  assert.ok(harta.indexOf('### Fără macroproces') > harta.indexOf('### Administrativ și Legal'));
});

test('divizie adăugată mai târziu, doar prin antet: nicio cale nu se schimbă', () => {
  const loc = yobi();
  const inainte = m.proces(loc, 'ofertare');
  const activitatiInainte = m.activitati(loc, 'ofertare');
  scrie(loc, {
    'divizii/retail.md': '---\nid: retail\ntitlu: "Retail"\nresponsabil: om:madalina\n---\n',
    'operational/procese/ofertare/proces.md': OFERTARE.replace('divizie:\n', 'divizie: retail\n'),
    'crestere/proiecte/implementare-crm/proiect.md': fs.readFileSync(path.join(loc, 'crestere/proiecte/implementare-crm/proiect.md'), 'utf8').replace('strategie: digitalizare\n', 'strategie: digitalizare\ndivizie: retail\n'),
  });
  assert.deepStrictEqual(m.proces(loc, 'ofertare'), { ...inainte, divizie: 'retail' });
  assert.deepStrictEqual(m.activitati(loc, 'ofertare'), activitatiInainte);
  assert.strictEqual(m.proiect(loc, 'implementare-crm').divizie, 'retail');
  assert.deepStrictEqual(m.verifica(loc), []);
  assert.match(m.hartaOrganizatiei(loc), /\*\*Ofertare\*\* \(`ofertare`, divizia Retail\)/);
});

test('proiecte și livrabile: forma din plan', () => {
  const loc = yobi();
  assert.deepStrictEqual(m.proiecte(loc), [{
    id: 'implementare-crm', titlu: 'Implementarea CRM', strategie: 'digitalizare', divizie: null, responsabil: 'om:liviu', stare: 'activ',
    inceput: '2026-11-12', conditii: 'CRM-ul e folosit două săptămâni la rând', etape: ['analiza', 'implementare'], titluriEtape: {},
    inchisLa: null, decizie: null, obiectiv: 'Un singur loc pentru clienți.', versiune: 1, cale: 'crestere/proiecte/implementare-crm/proiect.md',
    // 1.17: un proiect de dinainte n-are nimic din lucrul pregătit
    termen: null, pregatit: null, revine: null, lasat: null, pornit: null, alegeri: [], din: null,
  }]);
  assert.deepStrictEqual(m.proiect(loc, 'implementare-crm'), m.proiecte(loc)[0]);
  const l = m.livrabile(loc, 'implementare-crm');
  assert.deepStrictEqual(l.map((x) => x.id), ['import', 'lista-campuri']);
  assert.deepStrictEqual(l[1], {
    id: 'lista-campuri', proiect: 'implementare-crm', titlu: 'Lista câmpurilor din CRM', etapa: 'analiza', responsabil: 'om:madalina',
    termen: '2026-11-20', stare: 'de_facut', criterii: 'aprobată de Liviu', pasi: ['Adună câmpurile', 'Trimite lista'],
    text: 'Text liber, după pași.', versiune: 1, cale: 'crestere/proiecte/implementare-crm/livrabile/lista-campuri.md',
  });
  assert.deepStrictEqual([l[0].pasi, l[0].text, l[0].responsabil, l[0].termen], [[], '', null, null]);
  assert.deepStrictEqual(m.livrabil(loc, 'implementare-crm', 'import'), l[0]);
  assert.throws(() => m.livrabil(loc, 'implementare-crm', 'lipsa'), (e) => e.cod === 'lipsa');
});

test('titular: omul din fișa rolului, sau null', () => {
  const loc = yobi();
  assert.strictEqual(m.titular(loc, 'vanzari'), 'madalina');
  assert.strictEqual(m.titular(loc, 'contabil'), null);
  assert.strictEqual(m.titular(loc, 'inexistent'), null);
  assert.strictEqual(m.titular(loc, null), null);
  assert.strictEqual(m.titular(loc, '../vanzari'), null);
});

// ---------- verifica: câte o regulă pe rând ----------

// Strică un singur lucru în exemplul de referință și întoarce problemele.
function stricat(fisiere, sterge = []) {
  const loc = yobi();
  for (const rel of sterge) fs.rmSync(path.join(loc, rel), { recursive: true, force: true });
  scrie(loc, fisiere);
  return m.verifica(loc);
}
const ACT = 'operational/procese/ofertare/activitati';
const PROCES = 'operational/procese/ofertare/proces.md';
const SSM = 'operational/procese/verificare-ssm/proces.md';
const ssm = (declansator, rest = 'gazda: organizatie\n') => `---\nid: verificare-ssm\ntitlu: "Verificarea lunară SSM"\ndeclansator:\n${declansator}${rest}activitati: [verificare]\n---\n`;

test('verifica: id-ul din antet e numele fișierului, iar numele are forma unui id', () => {
  assert.deepStrictEqual(stricat({ [`${ACT}/trimitere.md`]: '---\nid: expediere\nrol: vanzari\nfel_de_lucru: manual\n---\n' }),
    [`${ACT}/trimitere.md: id-ul din antet („expediere”) nu e numele fișierului („trimitere”)`]);
  assert.deepStrictEqual(stricat({ 'operational/macroprocese/Oameni Noi.md': '---\ntitlu: "Oameni"\n---\n' }),
    ['operational/macroprocese/Oameni Noi.md: numele fișierului („Oameni Noi”) nu e un id: litere mici, cifre și cratimă']);
  assert.deepStrictEqual(stricat({ 'crestere/strategii/digitalizare.md': '---\nid: digital\n---\n', 'divizii/retail.md': '---\nid: Retail\n---\n' }), [
    'divizii/retail.md: id-ul din antet („Retail”) nu e numele fișierului („retail”)',
    'crestere/strategii/digitalizare.md: id-ul din antet („digital”) nu e numele fișierului („digitalizare”)',
  ]);
  assert.deepStrictEqual(stricat({ 'operational/procese/Proces_Nou/proces.md': '---\nid: proces-nou\n---\n' }), [
    'operational/procese/Proces_Nou/proces.md: numele folderului („Proces_Nou”) nu e un id: litere mici, cifre și cratimă',
    'operational/procese/Proces_Nou/proces.md: id-ul din antet („proces-nou”) nu e numele folderului („Proces_Nou”)',
  ]);
  assert.deepStrictEqual(stricat({ 'crestere/proiecte/crm/proiect.md': '---\nid: alt-crm\nresponsabil: om:liviu\n---\n', 'crestere/proiecte/crm/livrabile/unu.md': '---\nid: doi\n---\n' }), [
    'crestere/proiecte/crm/proiect.md: id-ul din antet („alt-crm”) nu e numele folderului („crm”)',
    'crestere/proiecte/crm/livrabile/unu.md: id-ul din antet („doi”) nu e numele fișierului („unu”)',
  ]);
  // un id nescris în antet nu e o problemă: id-ul e numele fișierului
  assert.deepStrictEqual(stricat({ [`${ACT}/trimitere.md`]: '---\nrol: vanzari\nfel_de_lucru: manual\n---\n' }), []);
});

test('verifica: activitate numită fără fișier și fișier de activitate nenumit în proces', () => {
  assert.deepStrictEqual(stricat({}, [`${ACT}/redactare.md`]), [`${PROCES}: activitatea „redactare” nu are fișier în activitati/`]);
  assert.deepStrictEqual(stricat({}, [`${ACT}/recalculare.md`]), [`${PROCES}: activitatea „recalculare” nu are fișier în activitati/`]);
  assert.deepStrictEqual(stricat({ [`${ACT}/arhivare.md`]: '---\nid: arhivare\nrol: vanzari\n---\n' }),
    [`${ACT}/arhivare.md: activitatea nu e numită în proces.md (la activitati sau la un subproces)`]);
  // și activitatea nenumită se verifică, de pildă rolul ei
  assert.deepStrictEqual(stricat({ [`${ACT}/arhivare.md`]: '---\nrol: arhivar\n---\n' }), [
    `${ACT}/arhivare.md: activitatea nu e numită în proces.md (la activitati sau la un subproces)`,
    `${ACT}/arhivare.md: rolul „arhivar” nu are fișă în loc (roluri/arhivar/fisa.md)`,
  ]);
  assert.deepStrictEqual(stricat({ 'operational/procese/gol/standard.md': 'Doar standardul.\n' }), ['operational/procese/gol: lipsește proces.md']);
});

test('verifica: rol fără fișă, fel de lucru necunoscut, activitate autonomă fără rol sau fără asistent', () => {
  assert.deepStrictEqual(stricat({}, ['roluri/ssm']), ['operational/procese/verificare-ssm/activitati/verificare.md: rolul „ssm” nu are fișă în loc (roluri/ssm/fisa.md)']);
  assert.deepStrictEqual(stricat({ [`${ACT}/trimitere.md`]: '---\nrol: vanzari\nfel_de_lucru: semiautonom\n---\n' }),
    [`${ACT}/trimitere.md: fel_de_lucru „semiautonom”: manual, asistat, autonom`]);
  assert.deepStrictEqual(stricat({ [`${ACT}/redactare.md`]: '---\nfel_de_lucru: autonom\n---\n' }),
    [`${ACT}/redactare.md: o activitate autonomă are nevoie de un rol, al cărui asistent o face`]);
  assert.deepStrictEqual(stricat({ [`${ACT}/redactare.md`]: '---\nrol: contabil\nfel_de_lucru: autonom\n---\n' }),
    [`${ACT}/redactare.md: rolul „contabil” nu are asistent (agent: false), deci activitatea nu poate fi autonomă`]);
  // un rol fără agent poate avea activități manuale; o activitate manuală poate sta și fără rol
  assert.deepStrictEqual(stricat({ [`${ACT}/trimitere.md`]: '---\nrol: contabil\nfel_de_lucru: manual\n---\n', [`${ACT}/recalculare.md`]: '---\ntitlu: "Fără rol"\n---\n' }), []);
  // pachetul 22, §7: rolul fără agent n-are personaj și voce
  assert.deepStrictEqual(stricat({ 'roluri/contabil/fisa.md': '---\nid: contabil\nagent: false\npersonaj: "Quark"\nvoce: "iute"\nfunctie: "Contabilitate"\n---\n' }),
    ['roluri/contabil/fisa.md: rolul e fără asistent (agent: false), deci n-are personaj și voce; scoate rândurile „personaj:” și „voce:” și lasă „functie:”']);
});

test('verifica: trimiteri la un macroproces, o divizie sau o strategie care nu există', () => {
  assert.deepStrictEqual(stricat({ [PROCES]: OFERTARE.replace('flux-de-valoare', 'vanzari-mari').replace('divizie:\n', 'divizie: retail\n') }), [
    `${PROCES}: macroprocesul „vanzari-mari” nu există`,
    `${PROCES}: divizia „retail” nu există`,
  ]);
  const proiect = 'crestere/proiecte/implementare-crm/proiect.md';
  assert.deepStrictEqual(stricat({ [proiect]: '---\nid: implementare-crm\nstrategie: export\ndivizie: retail\nresponsabil: om:liviu\netape: [analiza, implementare]\n---\n' }), [
    `${proiect}: strategia „export” nu există`,
    `${proiect}: divizia „retail” nu există`,
  ]);
});

test('verifica: declanșator automat (prima activitate, cadența, fereastra, emailul, gazda)', () => {
  // pe timp, prima activitate poate fi a unui om (§19, 134); pe email, nu: agentul ei caută emailul
  assert.deepStrictEqual(stricat({ 'operational/procese/verificare-ssm/activitati/verificare.md': '---\nrol: ssm\n---\n' }), []);
  assert.deepStrictEqual(stricat({
    'operational/procese/verificare-ssm/activitati/verificare.md': '---\nrol: ssm\n---\n',
    [SSM]: ssm('  fel: email\n  de_la: "a@b.ro"\n  verifica_la: 4h\n'),
  }), [`${SSM}: la declanșatorul pe email, prima activitate („verificare”) trebuie să fie autonomă, nu „asistat”: asistentul ei caută emailul`]);
  assert.deepStrictEqual(stricat({ [SSM]: '---\ndeclansator:\n  fel: timp\n  cadenta: lunar\n  fereastra: noaptea\n---\n' }, ['operational/procese/verificare-ssm/activitati']),
    [`${SSM}: la declanșator automat e nevoie de o primă activitate`]);
  // rețeta 3: trimestrial, semestrial, anual și „niciodata” se citesc; `ziua` merge la toate cele pe luni
  for (const c of ['trimestrial', 'semestrial', 'anual', 'niciodata']) assert.deepStrictEqual(stricat({ [SSM]: ssm(`  fel: timp\n  cadenta: ${c}\n  fereastra: zi-lucratoare\n`) }), [], c);
  assert.deepStrictEqual(stricat({ [SSM]: ssm('  fel: timp\n  cadenta: anual\n  ziua: 15\n  fereastra: zi-lucratoare\n') }), []);
  assert.deepStrictEqual(stricat({ [SSM]: ssm('  fel: timp\n  cadenta: bianual\n  fereastra: zi-lucratoare\n') }),
    [`${SSM}: cadența „bianual” nu se citește (zilnic, saptamanal, lunar, trimestrial, semestrial, anual, la-N-zile, niciodata)`]);
  // `doar_daca`: o măsurătoare din registru, doar la timp
  assert.deepStrictEqual(stricat({ [SSM]: ssm('  fel: timp\n  cadenta: lunar\n  fereastra: zi-lucratoare\n  doar_daca: observatii-vechi:14\n') }), []);
  assert.deepStrictEqual(stricat({ [SSM]: ssm('  fel: timp\n  cadenta: lunar\n  fereastra: zi-lucratoare\n  doar_daca: ceva-nou\n') }),
    [`${SSM}: doar_daca „ceva-nou”: nu e o măsurătoare a programului (goluri-model, verificare-memorie, observatii-vechi, de-discutat)`]);
  assert.deepStrictEqual(stricat({ [SSM]: ssm('  fel: timp\n  cadenta: lunar\n  fereastra: zi-lucratoare\n  doar_daca: goluri-model:3\n') }),
    [`${SSM}: doar_daca „goluri-model:3”: măsurătoarea „goluri-model” nu primește un număr`]);
  assert.deepStrictEqual(stricat({ [SSM]: ssm('  fel: timp\n  cadenta: la-1-zile\n  fereastra: dimineata\n') }), [
    `${SSM}: cadența „la-1-zile” nu se citește (zilnic, saptamanal, lunar, trimestrial, semestrial, anual, la-N-zile, niciodata)`,
    `${SSM}: fereastra „dimineata”: zi-lucratoare, noaptea, oricand, sau un interval de ore (ore: 7-9)`,
  ]);
  assert.deepStrictEqual(stricat({ [SSM]: ssm('  fel: timp\n') }), [
    `${SSM}: cadența „” nu se citește (zilnic, saptamanal, lunar, trimestrial, semestrial, anual, la-N-zile, niciodata)`,
    `${SSM}: fereastra „”: zi-lucratoare, noaptea, oricand, sau un interval de ore (ore: 7-9)`,
  ]);
  for (const [cadenta, fereastra] of [['zilnic', 'noaptea'], ['saptamanal', 'oricand'], ['lunar', 'zi-lucratoare'], ['la-14-zile', 'oricand']]) {
    assert.deepStrictEqual(stricat({ [SSM]: ssm(`  fel: timp\n  cadenta: ${cadenta}\n  fereastra: ${fereastra}\n`) }), [], cadenta);
  }
  assert.deepStrictEqual(stricat({ [SSM]: ssm('  fel: email\n') }), [
    `${SSM}: lipsește de_la (adresa exactă a expeditorului)`,
    `${SSM}: verifica_la „”: de exemplu 4h sau 1d, cel puțin o oră`,
  ]);
  assert.deepStrictEqual(stricat({ [SSM]: ssm('  fel: email\n  de_la: "medic@exemplu.ro"\n  verifica_la: "30m"\n') }),
    [`${SSM}: verifica_la „30m”: de exemplu 4h sau 1d, cel puțin o oră`]);
  assert.deepStrictEqual(stricat({ [SSM]: ssm('  fel: email\n  de_la: "medic@exemplu.ro"\n  verifica_la: "4h"\n') }), []);
  assert.deepStrictEqual(stricat({ [SSM]: ssm('  fel: fax\n') }), [`${SSM}: declansator.fel „fax”: om, timp, email`]);
  // gazda: un om al locului; „organizatie” e administratorul agenților
  const lunar = '  fel: timp\n  cadenta: lunar\n  fereastra: zi-lucratoare\n';
  assert.deepStrictEqual(stricat({ [SSM]: ssm(lunar, 'gazda: luciana\n') }), []);
  assert.deepStrictEqual(stricat({ [SSM]: ssm(lunar, '') }), []);
  assert.deepStrictEqual(stricat({ [SSM]: ssm(lunar, 'gazda: george\n') }), [`${SSM}: gazda „george” nu e un om al locului (membri.yaml)`]);
  assert.deepStrictEqual(stricat({ 'loc.yaml': 'id: yobi\nfel: organizatie\n' }), [`${SSM}: nu se știe pe contul cui rulează (gazda, sau admin_agenti în loc.yaml)`]);
  assert.deepStrictEqual(stricat({ 'loc.yaml': 'id: yobi\nfel: organizatie\nadmin_agenti: george\n' }), [`${SSM}: gazda „george” nu e un om al locului (membri.yaml)`]);
  // un proces pornit de om nu are nevoie de nimic din toate acestea
  assert.deepStrictEqual(stricat({ 'loc.yaml': 'id: yobi\n' }, ['operational/procese/verificare-ssm']), []);
});

test('verifica: o activitate care citește din afară nu poate trimite în afară', () => {
  const activitate = (unelte, dinAfara = true) => `---\nrol: vanzari\nfel_de_lucru: autonom\nunelte_permise: [${unelte}]\nciteste_din_afara: ${dinAfara}\n---\n`;
  assert.deepStrictEqual(stricat({ [`${ACT}/redactare.md`]: activitate('citeste-email, trimite-email, scrie-drive, partajeaza') }),
    [`${ACT}/redactare.md: citește din afară, deci nu poate avea în unelte_permise acțiuni care trimit în afară (trimite-email, partajeaza)`]);
  assert.deepStrictEqual(stricat({ [`${ACT}/redactare.md`]: activitate('trimite-whatsapp') }),
    [`${ACT}/redactare.md: citește din afară, deci nu poate avea în unelte_permise acțiuni care trimit în afară (trimite-whatsapp)`]);
  assert.deepStrictEqual(stricat({ [`${ACT}/redactare.md`]: activitate('citeste-email, scrie-drive') }), []);
  assert.deepStrictEqual(stricat({ [`${ACT}/redactare.md`]: activitate('trimite-email, partajeaza', false) }), []);
});

test('verifica: subprocesul fără activități sau scris de două ori (citirea critică din 12 nov.)', () => {
  assert.deepStrictEqual(stricat({ [PROCES]: OFERTARE.replace('activitati: [recalculare]', 'activitati: []') }).filter((x) => /nu are activități/.test(x)), [`${PROCES}: subprocesul „negociere” nu are activități`]);
  const dublu = OFERTARE.replace(/(  - \{ id: negociere[^\n]*\n)/, '$1$1');
  assert.deepStrictEqual(stricat({ [PROCES]: dublu }), [`${PROCES}: subprocesul „negociere” e scris de mai multe ori`]);
});

test('verifica: subproces după o activitate care nu e principală; stări necunoscute', () => {
  assert.deepStrictEqual(stricat({ [PROCES]: OFERTARE.replace('dupa: trimitere', 'dupa: recalculare') }),
    [`${PROCES}: subprocesul „negociere”: „dupa: recalculare” nu e o activitate principală a procesului`]);
  assert.deepStrictEqual(stricat({ [PROCES]: OFERTARE.replace('id: negociere, dupa: trimitere', 'id: "Negociere 2", dupa: semnare') }), [
    `${PROCES}: subprocesul „Negociere 2” nu are un id: litere mici, cifre și cratimă`,
    `${PROCES}: subprocesul „Negociere 2”: „dupa: semnare” nu e o activitate principală a procesului`,
  ]);
  // fără „dupa”, subprocesul se poate cere după orice activitate
  assert.deepStrictEqual(stricat({ [PROCES]: OFERTARE.replace('dupa: trimitere, ', '') }), []);
  assert.deepStrictEqual(stricat({ [PROCES]: OFERTARE.replace('stare: activ', 'stare: activa') }), [`${PROCES}: stare „activa”: activ, pauza, proba`]);
});

test('verifica: livrabil cu etapă nenumită în proiect; stări necunoscute în Creștere', () => {
  const livr = 'crestere/proiecte/implementare-crm/livrabile/lista-campuri.md';
  assert.deepStrictEqual(stricat({ [livr]: '---\nid: lista-campuri\netapa: testare\n---\n' }),
    [`${livr}: etapa „testare” nu e numită în proiect (etape: analiza, implementare)`]);
  assert.deepStrictEqual(stricat({ [livr]: '---\nid: lista-campuri\nstare: gata\n---\n' }), [`${livr}: stare „gata”: de_facut, in_lucru, de_acceptat, acceptat, anulat, propus`]);
  // un proiect fără etape primește livrabile cu orice etapă
  assert.deepStrictEqual(stricat({ 'crestere/proiecte/mic/proiect.md': '---\nid: mic\nresponsabil: om:liviu\n---\n', 'crestere/proiecte/mic/livrabile/unu.md': '---\nid: unu\netapa: oricare\n---\n' }), []);
  assert.deepStrictEqual(stricat({ 'crestere/proiecte/mic/proiect.md': '---\nid: mic\nstare: terminat\n---\n' }), ['crestere/proiecte/mic/proiect.md: stare „terminat”: propus, activ, incheiat, oprit']);
  assert.deepStrictEqual(stricat({ 'crestere/proiecte/gol/standard.md': 'Doar standardul.\n' }), ['crestere/proiecte/gol: lipsește proiect.md']);
});

// ---------- Harta organizației ----------

test('harta organizației: macroprocesele, procesele active pe macroprocese, proiectele active pe strategii; nimic în probă, pe pauză sau propus (§7), fără căi de calculator', () => {
  const loc = yobi();
  scrie(loc, {
    'operational/procese/oprit/proces.md': '---\nid: oprit\ntitlu: "Pe pauză"\nstare: pauza\n---\n',
    'operational/procese/pe-email/proces.md': '---\nid: pe-email\ntitlu: "Comenzi pe email"\nmacroproces: flux-de-valoare\nstare: proba\ndeclansator:\n  fel: email\n  de_la: "comenzi@client.ro"\n  verifica_la: "4h"\nactivitati: [preluare, lipsa]\n---\n',
    'operational/procese/pe-email/activitati/preluare.md': '---\nid: preluare\ntitlu: "Preluarea comenzii"\nrol: vanzari\nfel_de_lucru: autonom\n---\n',
    'crestere/proiecte/site-nou/proiect.md': '---\nid: site-nou\ntitlu: "Site nou"\nresponsabil: rol:vanzari\nstare: propus\n---\n',
    'crestere/proiecte/vechi/proiect.md': '---\nid: vechi\ntitlu: "Proiect vechi"\nstrategie: digitalizare\nstare: incheiat\n---\n',
    'crestere/proiecte/implementare-crm/livrabile/instruire.md': '---\nid: instruire\nstare: in_lucru\n---\n',
  });
  assert.strictEqual(m.hartaOrganizatiei(loc), `# Harta organizației

Făcută din procese și proiecte la pornirea fiecărei sesiuni; nu se editează aici.

Macroprocesele organizației (3): Fluxul de Valoare, Oameni, Administrativ și Legal. Când omul întreabă ce e locul, le spui și pe ele.

## Sistemul Operațional

### Fluxul de Valoare

- **Ofertare** (\`ofertare\`), pornit de om: Calculul prețului (vanzari, asistat) → Redactarea ofertei (vanzari, autonom) → Trimiterea ofertei (vanzari, manual). Subproces \`negociere\` (clientul cere alt preț): Recalcularea (vanzari, asistat).

### Administrativ și Legal

- **Verificarea lunară SSM** (\`verificare-ssm\`), lunar, în zi lucrătoare: Verificarea (ssm, autonom)

## Sistemul de Creștere

### Digitalizare și automatizare

- **Implementarea CRM** (\`implementare-crm\`), activ, responsabil om:liviu, 2 livrabile deschise
`);
});

test('harta organizației: doar procese sau doar proiecte; locul personal; trimiteri la părinți care nu există', () => {
  const loc = locGol();
  scrie(loc, { 'operational/procese/unu/proces.md': '---\ntitlu: "Unu"\nmacroproces: necunoscut\n---\n' });
  assert.strictEqual(m.hartaOrganizatiei(loc), '# Harta organizației\n\nFăcută din procese și proiecte la pornirea fiecărei sesiuni; nu se editează aici.\n\n## Sistemul Operațional\n\n### necunoscut\n\n- **Unu** (`unu`), pornit de om: fără activități\n');
  const personal = locGol();
  scrie(personal, { 'loc.yaml': 'id: personal\nfel: personal\n', 'crestere/proiecte/casa/proiect.md': '---\ntitlu: "Casa"\nresponsabil: om:liviu\n---\n', 'crestere/proiecte/casa/livrabile/plan.md': '---\ntitlu: "Planul"\n---\n' });
  assert.strictEqual(m.hartaOrganizatiei(personal), '# Harta spațiului personal\n\nFăcută din procese și proiecte la pornirea fiecărei sesiuni; nu se editează aici.\n\n## Sistemul de Creștere\n\n### Fără strategie\n\n- **Casa** (`casa`), activ, responsabil om:liviu, un livrabil deschis\n');
  // doar procese pe pauză și proiecte închise: nimic de arătat
  const oprit = locGol();
  scrie(oprit, { 'operational/procese/unu/proces.md': '---\nstare: pauza\n---\n', 'crestere/proiecte/vechi/proiect.md': '---\nstare: oprit\n---\n' });
  assert.strictEqual(m.hartaOrganizatiei(oprit), '');
});

test('harta organizației: cel mult ~2.500 de caractere; ce nu încape se numără', () => {
  const loc = locGol();
  const fisiere = {};
  for (let i = 1; i <= 40; i++) {
    const id = `proces-${String(i).padStart(2, '0')}`;
    fisiere[`operational/procese/${id}/proces.md`] = `---\ntitlu: "Procesul numărul ${i}, cu un titlu destul de lung"\nactivitati: [prima, a-doua]\n---\n`;
    fisiere[`operational/procese/${id}/activitati/prima.md`] = '---\ntitlu: "Prima activitate a procesului"\nrol: vanzari\n---\n';
    fisiere[`operational/procese/${id}/activitati/a-doua.md`] = '---\ntitlu: "A doua activitate a procesului"\nrol: vanzari\nfel_de_lucru: manual\n---\n';
  }
  for (let i = 1; i <= 30; i++) fisiere[`crestere/proiecte/proiect-${String(i).padStart(2, '0')}/proiect.md`] = `---\ntitlu: "Proiectul numărul ${i}, cu un titlu destul de lung"\nresponsabil: om:liviu\n---\n`;
  scrie(loc, fisiere);
  const harta = m.hartaOrganizatiei(loc);
  assert.ok(harta.length <= 2500, `harta are ${harta.length} caractere`);
  assert.ok(harta.length > 2000, `harta are doar ${harta.length} caractere`);
  // ambele sisteme apar, fiecare cu restul numărat
  const [, operational, crestere] = harta.split(/^## /m);
  const procese = (operational.match(/^- \*\*/gm) || []).length;
  const proiecte = (crestere.match(/^- \*\*/gm) || []).length;
  assert.ok(procese >= 3 && proiecte >= 3, `${procese} procese, ${proiecte} proiecte`);
  assert.match(operational, new RegExp(`\\nȘi încă ${40 - procese} de procese\\.\\n`));
  assert.match(crestere, new RegExp(`\\nȘi încă ${30 - proiecte} de proiecte\\.\\n`));
  assert.match(operational, /^Sistemul Operațional\n\n### Fără macroproces\n\n- \*\*Procesul numărul 1,/);
});

test('declansatorText și cadenta: pe limba omului', () => {
  const d = (x) => m.declansatorText({ fel: 'om', ...x });
  assert.strictEqual(d({}), 'pornit de om');
  assert.strictEqual(d({ fel: 'timp', cadenta: 'zilnic', fereastra: 'noaptea' }), 'zilnic, noaptea');
  assert.strictEqual(d({ fel: 'timp', cadenta: 'saptamanal', fereastra: 'oricand' }), 'săptămânal, oricând');
  assert.strictEqual(d({ fel: 'timp', cadenta: 'la-14-zile', fereastra: 'zi-lucratoare' }), 'la 14 zile, în zi lucrătoare');
  assert.strictEqual(d({ fel: 'timp', cadenta: 'bianual' }), 'cadență necitită („bianual”)');
  // rețeta 3: frecvențele pe luni rare, „niciodata” (rutina oprită) și `doar_daca`
  assert.strictEqual(d({ fel: 'timp', cadenta: 'semestrial', ziua: '3', fereastra: 'zi-lucratoare' }), 'semestrial, pe 3, în zi lucrătoare');
  assert.strictEqual(d({ fel: 'timp', cadenta: 'niciodata', fereastra: 'noaptea' }), 'niciodată (nu rulează)');
  assert.strictEqual(d({ fel: 'timp', cadenta: 'niciodata', motiv: 'brutăria nu ține loturi' }), 'niciodată (nu rulează: brutăria nu ține loturi)');
  assert.strictEqual(d({ fel: 'timp', cadenta: 'saptamanal', fereastra: 'oricand', doar_daca: 'goluri-model' }), 'săptămânal, oricând, doar când modelul are goluri');
  assert.strictEqual(d({ fel: 'timp', cadenta: 'lunar', fereastra: 'oricand', doar_daca: 'observatii-vechi:14' }), 'lunar, oricând, doar când sunt observații deschise de peste 14 zile');
  assert.deepStrictEqual(['trimestrial', 'semestrial', 'anual'].map((x) => m.cadenta(x).luni), [3, 6, 12]);
  // pe pagină: „Ce face” spune la fel
  const A = require('../nucleu/agentul');
  assert.deepStrictEqual([A.cand({ fel: 'timp', cadenta: 'niciodata' }), A.cand({ fel: 'timp', cadenta: 'niciodata', motiv: 'fără angajați' }), A.cand({ fel: 'timp', cadenta: 'anual', ziua: '5' }), A.cadentaScurt({ fel: 'timp', cadenta: 'niciodata' })],
    ['nu rulează (frecvența „niciodată”)', 'nu rulează (frecvența „niciodată”): fără angajați', 'o dată pe an, pe 5', 'nu rulează']);
  assert.strictEqual(A.cand({ fel: 'timp', cadenta: 'saptamanal', doar_daca: 'verificare-memorie' }), 'o dată pe săptămână, doar când verificarea memoriei a găsit ceva');
  assert.strictEqual(d({ fel: 'email', de_la: 'a@b.ro' }), 'la email de la a@b.ro');
  assert.deepStrictEqual(m.cadenta('la-7-zile'), { tip: 'zile', n: 7 });
  assert.strictEqual(m.cadenta('la-1-zile'), null);
  assert.deepStrictEqual([m.minute('4h'), m.minute('1d'), m.minute('90m'), m.minute('30m'), m.minute('des')], [240, 1440, 90, null, null]);
});

// ---------- Comanda ----------

const comanda = (loc, ...args) => spawnSync(process.execPath, [path.join(RADACINA, 'model.js'), ...args, '--loc', loc], { encoding: 'utf8' });

test('comanda model.js: harta, verifica (cod 1 la probleme), procese și proiecte ca JSON', () => {
  const loc = yobi();
  const harta = comanda(loc, 'harta');
  assert.strictEqual(harta.status, 0);
  assert.strictEqual(harta.stdout, m.hartaOrganizatiei(loc));
  const bine = comanda(loc, 'verifica');
  // metodologia 1.4: organizația fără promisiune de valoare se spune „de lămurit”, fără să schimbe codul de ieșire
  const faraPromisiune = 'De lămurit (organizatie:yobi): Ce rezultat obține clientul de la „Yobi”? Organizația nu are încă promisiunea de valoare.\n';
  assert.deepStrictEqual([bine.status, bine.stdout], [0, `Nicio problemă.\n${faraPromisiune}`]);
  assert.deepStrictEqual(JSON.parse(comanda(loc, 'procese').stdout), m.procese(loc));
  assert.deepStrictEqual(JSON.parse(comanda(loc, 'proiecte').stdout), m.proiecte(loc));
  fs.rmSync(path.join(loc, 'roluri/ssm'), { recursive: true });
  const rau = comanda(loc, 'verifica');
  assert.deepStrictEqual([rau.status, rau.stdout], [1, `operational/procese/verificare-ssm/activitati/verificare.md: rolul „ssm” nu are fișă în loc (roluri/ssm/fisa.md)\n${faraPromisiune}`]);
  const ajutor = comanda(loc, 'ajutor');
  assert.strictEqual(ajutor.status, 0);
  assert.match(ajutor.stdout, /Modelul organizației founderOS/);
  assert.strictEqual(comanda(loc, 'altceva').status, 1);
  assert.strictEqual(comanda(locGol(), 'harta').stdout, 'Locul nu are încă procese sau proiecte.\n');
});

test('verifica: rândurile din antet sărite de parser apar cu fișierul și rândul (hotărârea din 12 nov.: parserul nu devine strict)', () => {
  const p = 'operational/procese/ofertare/proces.md';
  assert.deepStrictEqual(stricat({ [p]: OFERTARE.replace('titlu: "Ofertare"', 'titlu: "Ofertare" pentru clienți') }),
    [`${p}, rândul 3: după valoarea lui „titlu” a rămas „pentru clienți”, necitit („titlu: "Ofertare" pentru clienți”)`]);
  const rau = stricat({ [p]: OFERTARE.replace('stare: activ\n', 'stare: activ\n   rezultat: "deplasat"\n') });
  assert.ok(rau.some((x) => x.startsWith(`${p}, rândul `) && /rând sărit: indentarea/.test(x)), rau.join('\n'));
});

test('organizația de probă (`proba: true` în loc.yaml, pachetul 17): harta o spune sus, ca asistenții să nu mai întrebe', () => {
  const loc = yobi();
  assert.doesNotMatch(m.hartaOrganizatiei(loc), /Organizație de probă/);
  fs.appendFileSync(path.join(loc, 'loc.yaml'), '\nproba: true\n');
  const h = m.hartaOrganizatiei(loc);
  assert.match(h.split('\n## ')[0], /\*\*Organizație de probă\*\*: inventată, nu reală/);
  fs.writeFileSync(path.join(loc, 'loc.yaml'), fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8').replace('proba: true', 'proba: false'));
  assert.doesNotMatch(m.hartaOrganizatiei(loc), /Organizație de probă/);
});

// ---------- Diagrama procesului (docs/diagrama-procesului.md, punctele 4 și 5; 17 nov.) ----------

// „Contractare” pe scurt, în formatul nou: clientul ca decident, o fază, sfârșiturile (cel cu rezultat trimite la
// „Ofertare”), o decizie cu patru ieșiri, un subproces cu responsabil, procedura pe pași.
function contractare(loc) {
  scrie(loc, {
    'roluri/personalizari/fisa.md': '---\nid: personalizari\nagent: false\nfunctie: "Operator personalizări"\ntitular: luciana\n---\n',
    'operational/procese/contractare/proces.md': '---\nid: contractare\ntitlu: "Contractare"\nrezultat: "contractul semnat"\nactivitati: [d1, d2, cotatie, contract]\ndin_afara: [{ id: client, titlu: "Clientul" }]\nfaze:\n  - { id: descoperire, titlu: "Descoperire", activitati: [d1, d2] }\nsfarsituri:\n  - { id: semnat, titlu: "Contract semnat", fel: rezultat, proces: ofertare }\n  - { id: pierdut, titlu: "Client pierdut", fel: fara-rezultat }\nsubprocese:\n  - { id: special, titlu: "Dimensiune specială", eticheta: "dimensiune specială", responsabil: personalizari, rezultat: "cotația nouă", cand: "clientul cere altă dimensiune", activitati: [incadrare] }\n---\n',
    'operational/procese/contractare/activitati/d1.md': '---\nid: d1\ntitlu: "Înregistrarea"\nrol: vanzari\nfel_de_lucru: manual\n---\n',
    'operational/procese/contractare/activitati/d2.md': '---\nid: d2\ntitlu: "Clarificarea"\nrol: vanzari\nfel_de_lucru: manual\ndecizie:\n  intrebare: "Ni se potrivește?"\n  iesiri:\n    - { eticheta: "da", duce: mai-departe }\n    - { eticheta: "nu", duce: "sfarsit:pierdut" }\n---\n',
    'operational/procese/contractare/activitati/cotatie.md': '---\nid: cotatie\ntitlu: "Cotație"\nrol: vanzari\nfel_de_lucru: manual\nasteapta: client\ndecizie:\n  intrebare: "Ce răspunde clientul?"\n  ia: client\n  iesiri:\n    - { eticheta: "acceptă", duce: mai-departe }\n    - { eticheta: "dimensiune specială", duce: "subproces:special" }\n    - { eticheta: "nu acceptă", duce: "sfarsit:pierdut" }\n    - { eticheta: "altă ofertă", duce: "proces:ofertare" }\n---\n\n## Pași\n\n1. Alege modelul\n2. Calculează prețul\n\n## Procedura\n\nÎn cel mult o zi.\n\n### 1. Modelul\n\nDin portofoliu.\n\n### 2. Prețul\n\nPe trei cantități.\n',
    'operational/procese/contractare/activitati/contract.md': '---\nid: contract\ntitlu: "Contractul"\nrol: vanzari\nfel_de_lucru: manual\nasteapta: client\n---\n',
    'operational/procese/contractare/activitati/incadrare.md': '---\nid: incadrare\ntitlu: "Încadrarea"\nrol: personalizari\nfel_de_lucru: manual\n---\n',
  });
  return loc;
}

test('diagrama: formatul nou se citește (cei din afară, faze, sfârșituri, decizia, procedura pe pași) și trece verificarea', () => {
  const loc = contractare(yobi());
  const p = m.proces(loc, 'contractare');
  assert.deepStrictEqual(p.dinAfara, [{ id: 'client', titlu: 'Clientul' }]);
  assert.deepStrictEqual(p.faze, [{ id: 'descoperire', titlu: 'Descoperire', activitati: ['d1', 'd2'] }]);
  assert.deepStrictEqual(p.sfarsituri, [{ id: 'semnat', titlu: 'Contract semnat', fel: 'rezultat', proces: 'ofertare' }, { id: 'pierdut', titlu: 'Client pierdut', fel: 'fara-rezultat', proces: null }]);
  assert.deepStrictEqual(p.subprocese[0], { id: 'special', titlu: 'Dimensiune specială', dupa: null, cand: 'clientul cere altă dimensiune', activitati: ['incadrare'], apoi: null, sfarsit: null, responsabil: 'personalizari', rezultat: 'cotația nouă', eticheta: 'dimensiune specială' });
  const c = m.activitate(loc, 'contractare', 'cotatie');
  assert.strictEqual(c.asteapta, 'client');
  assert.deepStrictEqual(c.decizie.iesiri.map((e) => [e.eticheta, e.duce.fel, e.duce.id]), [['acceptă', 'mai-departe', null], ['dimensiune specială', 'subproces', 'special'], ['nu acceptă', 'sfarsit', 'pierdut'], ['altă ofertă', 'proces', 'ofertare']]);
  assert.deepStrictEqual([c.decizie.intrebare, c.decizie.ia], ['Ce răspunde clientul?', 'client']);
  assert.deepStrictEqual(c.pasiProcedurii, [{ numar: 1, titlu: 'Modelul', text: 'Din portofoliu.' }, { numar: 2, titlu: 'Prețul', text: 'Pe trei cantități.' }]);
  assert.deepStrictEqual(m.tintaIesirii(p, c.decizie.iesiri[1]).subproces.id, 'special');
  assert.deepStrictEqual(m.verifica(loc), []);
  // un proces scris înainte (Ofertare) rămâne valid
  assert.deepStrictEqual(m.proces(loc, 'ofertare').sfarsituri, []);
});

test('diagrama: verifica spune ce e greșit în adăugiri (ieșiri fără țintă, faze rupte, „asteapta” necunoscut, două sfârșituri cu rezultat)', () => {
  const loc = contractare(yobi());
  scrie(loc, {
    'operational/procese/contractare/proces.md': '---\nid: contractare\ntitlu: "Contractare"\nactivitati: [d1, d2, cotatie, contract]\ndin_afara: [{ id: client }, { id: client }]\nfaze:\n  - { id: f1, titlu: "Unu", activitati: [d1, cotatie] }\n  - { id: f2, titlu: "Doi", activitati: [incadrare] }\nsfarsituri:\n  - { id: a, fel: rezultat, proces: ofertare }\n  - { id: b, fel: rezultat, proces: nu-exista }\n  - { id: c, fel: ciudat }\nsubprocese:\n  - { id: special, dupa: d1, responsabil: nimeni, cand: "x", activitati: [incadrare] }\n---\n',
    'operational/procese/contractare/activitati/contract.md': '---\nid: contract\ntitlu: "Contractul"\nrol: vanzari\nasteapta: furnizor\ndecizie:\n  ia: altcineva\n  iesiri:\n    - { eticheta: "da", duce: mai-departe }\n    - { eticheta: "da", duce: "sfarsit:lipsa" }\n    - { eticheta: "x", duce: "proces:contractare" }\n    - { eticheta: "y", duce: "oriunde" }\n---\n',
  });
  const v = m.verifica(loc).filter((x) => x.includes('contractare')).join('\n');
  for (const re of [
    /cel din afară „client” e scris de mai multe ori/, /faza „f1”: activitățile ei sunt la rând/, /faza „f2”: „incadrare” nu e o activitate principală/,
    /sfârșitul „b”: procesul „nu-exista” nu există/, /sfârșitul „c”: fel „ciudat”/, /mai multe sfârșituri cu rezultat/,
    /responsabilul „nimeni” nu e un rol cu fișă/, /„asteapta: furnizor” nu e unul din cei din afară/, /decizia are nevoie de întrebare/,
    /decizia o ia „altcineva”/, /ieșirea „da” e scrisă de mai multe ori/, /duce la sfârșitul „lipsa”, care nu e în sfarsituri/,
    /duce la procesul „contractare”, care nu există \(e chiar acesta\)/, /„duce: oriunde” nu se citește/,
    /ieșirea „dimensiune specială” duce la subprocesul „special”, care are „dupa: d1”/,
  ]) assert.match(v, re);
});

test('diagrama: golurile, calculate din model: cele care opresc lucrul și cele „de lămurit”', () => {
  const loc = contractare(yobi());
  assert.deepStrictEqual(m.goluri(loc, m.proces(loc, 'contractare')), [], 'un proces complet nu are goluri');
  // ofertare, scris înainte: subprocesul fără responsabil e „de lămurit”, nu oprește
  assert.deepStrictEqual(m.goluri(loc, m.proces(loc, 'ofertare')).map((g) => [g.grav, g.element, g.parte]), [['lamurit', 'subproces:ofertare/negociere', 'rol']]);
  scrie(loc, {
    'operational/procese/contractare/activitati/d1.md': '---\nid: d1\ntitlu: "Înregistrarea"\nfel_de_lucru: manual\n---\n',
    'operational/procese/contractare/activitati/d2.md': '---\nid: d2\ntitlu: "Clarificarea"\nrol: vanzari\nfel_de_lucru: autonom\ndecizie:\n  intrebare: "Ni se potrivește?"\n  iesiri:\n    - { eticheta: "da", duce: mai-departe }\n---\n',
    'operational/procese/contractare/activitati/incadrare.md': '---\nid: incadrare\ntitlu: "Încadrarea"\nrol: logistica\nfel_de_lucru: manual\n---\n',
    'roluri/personalizari/fisa.md': '---\nid: personalizari\nagent: false\nfunctie: "Operator personalizări"\n---\n',
  });
  const G = m.goluri(loc, m.proces(loc, 'contractare'));
  assert.deepStrictEqual(G.map((g) => [g.grav, g.element, g.parte]), [
    ['opreste', 'activitate:contractare/d1', 'rol'],
    ['lamurit', 'activitate:contractare/d2', null],
    ['lamurit', 'activitate:contractare/d2', 'decizie'],
    ['opreste', 'rol:logistica', 'rol'],
    ['lamurit', 'rol:personalizari', 'rol'],
  ]);
  assert.deepStrictEqual(G.map((g) => g.intrebare), [
    'Cine face „Înregistrarea”?', 'Cu ce unelte lucrează asistentul la „Clarificarea”?', 'Ce se întâmplă dacă răspunsul la „Ni se potrivește?” nu e „da”?',
    'Rolul „logistica” nu are fișă. Cine e și ce face?', 'Cine e titularul rolului „Operator personalizări”?',
  ]);
  // într-un proces despre founderOS, activitatea fără rol e a administratorului agenților (§8): de lămurit, nu oprește
  scrie(loc, { 'operational/procese/contractare/proces.md': fs.readFileSync(path.join(loc, 'operational/procese/contractare/proces.md'), 'utf8').replace('titlu: "Contractare"', 'titlu: "Contractare"\ngrup: founderos') });
  assert.strictEqual(m.goluri(loc, m.proces(loc, 'contractare'))[0].grav, 'lamurit');
});

// §19, 163 (granița cu cei din afară, 30 dec.; metodologia 1.10): declanșatoarele, ce pleacă în afară, subprocesul care se
// încheie singur. Doar adăugiri: „Contractare” de mai sus, scris înainte, rămâne valid.
test('S285–S287: granița cu cei din afară: formatul se citește și trece verificarea; ce e scris greșit se spune; ce lipsește e „de lămurit”', () => {
  const loc = contractare(yobi());
  const rel = 'operational/procese/contractare/proces.md';
  const cu = (f) => scrie(loc, { [rel]: f(fs.readFileSync(path.join(loc, rel), 'utf8')) });
  cu((t) => t.replace('activitati: [d1, d2, cotatie, contract]\n', 'activitati: [d1, d2, cotatie, contract]\ndeclansatoare:\n  - { id: chestionar, titlu: "Chestionar completat", cine: client }\n  - { id: telefon, titlu: "Telefon la noi", cine: vanzari }\n').replace('activitati: [incadrare] }', 'activitati: [incadrare], apoi: "sfarsit:pierdut" }'));
  scrie(loc, {
    'operational/procese/contractare/activitati/d2.md': '---\nid: d2\ntitlu: "Clarificarea"\nrol: vanzari\nfel_de_lucru: manual\ntrimite: { cui: client, obiect: mostre }\ndecizie:\n  intrebare: "Ni se potrivește?"\n  iesiri:\n    - { eticheta: "da", duce: mai-departe }\n    - { eticheta: "nu", duce: "sfarsit:pierdut", trimite: { cui: client, ce: "Mesaj de refuz" } }\n---\n',
    'operational/obiecte/mostre.md': '---\nid: mostre\ntitlu: "Mostre"\n---\n',
  });
  const p = m.proces(loc, 'contractare');
  assert.deepStrictEqual(p.declansatoare, [{ id: 'chestionar', titlu: 'Chestionar completat', cine: 'client' }, { id: 'telefon', titlu: 'Telefon la noi', cine: 'vanzari' }]);
  assert.deepStrictEqual([p.subprocese[0].apoi, p.subprocese[0].sfarsit], [null, 'pierdut']);
  const a = m.activitate(loc, 'contractare', 'd2');
  assert.deepStrictEqual(a.trimite, { cui: 'client', ce: null, obiect: 'mostre', stare: null });
  assert.deepStrictEqual(m.iesiriFinale(a.decizie).map((e) => (e.gesturi || []).map((g) => m.ceTrimite(loc, g))), [[], ['Mesaj de refuz']]);
  assert.deepStrictEqual(m.verifica(loc), []);
  assert.deepStrictEqual(m.goluri(loc, p).filter((g) => /primește|pornește|întoarce/.test(g.intrebare)), []);
  // harta spune prin ce pornește
  assert.match(m.hartaOrganizatiei(loc), /pornit prin „Chestionar completat” sau „Telefon la noi”/);
  // greșit: cine și cui necunoscuți, trimis unui rol, un sfârșit care nu există
  cu((t) => t.replace('cine: vanzari', 'cine: nimeni').replace('apoi: "sfarsit:pierdut"', 'apoi: "sfarsit:lipsa"'));
  scrie(loc, {
    'operational/procese/contractare/activitati/d1.md': '---\nid: d1\ntitlu: "Înregistrarea"\nrol: vanzari\nfel_de_lucru: manual\ntrimite: { cui: personalizari, ce: "fișa" }\n---\n',
    'operational/procese/contractare/activitati/contract.md': '---\nid: contract\ntitlu: "Contractul"\nrol: vanzari\nfel_de_lucru: manual\ntrimite: "contractul"\n---\n',
  });
  const v = m.verifica(loc).join('\n');
  for (const re of [/declanșatorul „telefon”: „cine: nimeni” nu e unul din cei din afară/, /„trimite” la „personalizari”, care nu e unul din cei din afară.*între roluri se predă prin „rezultat”/, /„contract”: ce pleacă: „trimite” spune cui/, /„apoi: sfarsit:lipsa” duce la un sfârșit care nu e în sfarsituri/]) assert.match(v, re);
  // de lămurit: cine pornește, ce primește clientul, decizia de umplutură de la capătul unui subproces
  cu((t) => t.replace(', cine: nimeni', '').replace(', apoi: "sfarsit:lipsa"', ''));
  scrie(loc, {
    'operational/procese/contractare/activitati/d1.md': '---\nid: d1\ntitlu: "Înregistrarea"\nrol: vanzari\nfel_de_lucru: manual\ntrimite: { cui: client }\n---\n',
    'operational/procese/contractare/activitati/incadrare.md': '---\nid: incadrare\ntitlu: "Încadrarea"\nrol: personalizari\nfel_de_lucru: manual\ndecizie:\n  intrebare: "Gata?"\n  iesiri:\n    - { eticheta: "gata", duce: "sfarsit:pierdut" }\n---\n',
  });
  const g = m.goluri(loc, m.proces(loc, 'contractare'));
  const text = g.map((x) => x.intrebare).join('\n');
  for (const re of [/Cine pornește „Contractare” prin „Telefon la noi”\?/, /Ce primește „Clientul” de la „Înregistrarea”\?/, /„Gata\?” are o singură ieșire, spre „Client pierdut”\. Scoatem decizia/]) assert.match(text, re);
  assert.ok(g.every((x) => x.grav === 'lamurit'), 'nimic din ele nu oprește lucrul');
});

test('fișa rolului, ținută minte între citiri (36a): o schimbare a fișei se vede la citirea următoare; una ștearsă dispare', () => {
  const loc = locGol();
  scrie(loc, { 'roluri/vanzari/fisa.md': '---\nid: vanzari\ntitular: madalina\n---\n' });
  assert.deepStrictEqual(m.titulari(loc, 'vanzari'), ['madalina']);
  assert.deepStrictEqual(m.titulari(loc, 'vanzari'), ['madalina'], 'a doua citire, la fel');
  const f = path.join(loc, 'roluri/vanzari/fisa.md');
  fs.writeFileSync(f, '---\nid: vanzari\ntitular: [madalina, liviu]\n---\n');
  fs.utimesSync(f, new Date(), new Date(Date.now() + 5000));
  assert.deepStrictEqual(m.titulari(loc, 'vanzari'), ['madalina', 'liviu']);
  fs.rmSync(f);
  assert.deepStrictEqual(m.titulari(loc, 'vanzari'), []);
});
