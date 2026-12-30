'use strict';
// Contractul pentru interfețe (§13): instantaneul are forma din `contract/founderos.d.ts`, operațiile merg pe aceleași
// funcții din `nucleu/` ca sesiunea din chat, iar `contract/exemple.json` e ținut la zi. Din contractul v1 vine regula
// testului: exemplele se verifică față de tipuri; fără compilator, forma se ține ca date în `contract/verifica.js`, iar
// testul de mai jos spune că tabelele de acolo și tipurile din `.d.ts` numesc aceleași chei.
// Exemplele se refac din povestea de aici: FOUNDEROS_SCRIE_EXEMPLE=1 node --test teste/contract.test.js
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const c = require('../nucleu/contract');
const forma = require('../contract/verifica');
const model = require('../nucleu/model');
const taskuri = require('../nucleu/taskuri');
const jurnal = require('../nucleu/jurnal');
const cazuri = require('../nucleu/cazuri');

const RADACINA = path.join(__dirname, '..');
const DTS = fs.readFileSync(path.join(RADACINA, 'contract', 'founderos.d.ts'), 'utf8');
const EXEMPLE = path.join(RADACINA, 'contract', 'exemple.json');
const LIVIU = { de: 'om:liviu', client: 'test' };
const MADALINA = { de: 'om:madalina', client: 'test' };
const VANZARI = { de: 'rol:vanzari', client: 'test', sesiune: 'sesiune-1' };
const ZI = 86400000;
// 1.8: luna în curs, a costului agenților
const LUNA = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
const NICIUNUL = 't-20260101-aaaaaaaa';

// Din 1.1, proiectul, livrabilul și observația se schimbă cu versiunea citită (§13). Povestea și drumurile rele o pun
// pe cea de acum, ca fiecare să ajungă la ce verifică; conflictul de versiune are testul lui.
const CU_VERSIUNE = { 'proiect.modifica': 'proiect', 'livrabil.modifica': 'livrabil', 'observatie.analizeaza': 'observatie', 'observatie.inchide': 'observatie', 'observatie.alege': 'observatie', 'strategie.modifica': 'strategie', 'etapa.modifica': 'proiect' };
function cuVersiunea(loc, nume, intrare) {
  const tip = CU_VERSIUNE[nume];
  if (!tip || !intrare || intrare.versiune !== undefined) return intrare;
  // la etapă, versiunea e a proiectului ei
  const id = nume === 'etapa.modifica' ? String(intrare.id).split('/')[0] : intrare.id;
  const e = c.instantaneu(loc, { om: 'liviu', tot: true }).elemente.find((x) => x.cheie === `${tip}:${id}`);
  return { id: intrare.id, versiune: e ? e.versiune : 1, ...intrare };
}
const executa = (loc, nume, intrare, A) => c.executa(loc, nume, cuVersiunea(loc, nume, intrare), A);

function scrie(dir, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}

function locGol() {
  const loc = temp('founderos-contract-');
  scrie(loc, {
    'loc.yaml': 'id: yobi\nnume: "Yobi"\nfel: organizatie\nlimba: ro\nadmin_agenti: liviu\n',
    'membri.yaml': 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n  - id: madalina\n    nume: Mădălina\n    nivel: admin\n  - id: luciana\n    nume: Luciana\n    nivel: standard\n',
  });
  return loc;
}

// Exemplul de referință (§4): Yobi, cu procesul „Ofertare” (trei activități, în cele trei feluri de lucru, și un
// subproces), un proces fără macroproces, al unui rol fără agent, o divizie, o strategie și două roluri.
function yobi() {
  const loc = locGol();
  scrie(loc, {
    'divizii/retail.md': '---\nid: retail\ntitlu: "Retail"\nresponsabil: om:madalina\n---\n',
    'operational/macroprocese/flux-de-valoare.md': '---\nid: flux-de-valoare\ntitlu: "Fluxul de Valoare"\ncod: MP01\nprocese: [ofertare, livrare]\n---\n\nProcesele prin care organizația vinde și livrează.\n',
    'operational/macroprocese/financiar.md': '---\nid: financiar\ntitlu: "Financiar"\ncod: MP03\n---\n',
    'operational/procese/ofertare/proces.md': '---\nid: ofertare\ntitlu: "Ofertare"\nmacroproces: flux-de-valoare\ndivizie: retail\nstare: activ\nrezultat: "oferta trimisă clientului"\ndeclansator:\n  fel: om\nactivitati: [calcul-pret, redactare, trimitere]\nsubprocese:\n  - { id: negociere, dupa: trimitere, cand: "clientul cere alt preț", activitati: [recalculare] }\n---\n\nDe la cererea clientului la oferta trimisă.\n',
    'operational/procese/ofertare/activitati/calcul-pret.md': '---\nid: calcul-pret\ntitlu: "Calculul prețului"\nrol: vanzari\nintrare: "cererea clientului"\nrezultat: "prețul calculat"\ntermen_zile: 2\n---\n\n## Pași\n\n- Ia cererea clientului\n- Caută în lista de prețuri\n- Scrie prețul în task\n\n## Procedura\n\nPrețul se calculează „la cheie”, cu transport.\n',
    'operational/procese/ofertare/activitati/redactare.md': '---\nid: redactare\ntitlu: "Redactarea ofertei"\nrol: vanzari\nfel_de_lucru: autonom\nintrare: "prețul calculat"\nrezultat:\n  - { obiect: oferta, stare: ciorna }\n  - "în Drive"\ncriteriu_predare: "prețul verificat, PDF-ul în Drive"\nunelte_permise: [citeste-drive, scrie-drive]\nciteste_din_afara: false\n---\n\n## Pași\n\n- Ia prețul din taskul precedent\n- Completează șablonul de ofertă\n',
    'operational/procese/ofertare/activitati/trimitere.md': '---\nid: trimitere\ntitlu: "Trimiterea ofertei"\nrol: vanzari\nfel_de_lucru: manual\nintrare: { obiect: oferta, stare: ciorna }\nrezultat: { obiect: oferta, stare: trimisa }\n---\n',
    // 1.19 (metodologia 1.4, §3a): obiectele organizației; „lead” nu-l face încă nicio activitate (un gol „de lămurit”)
    'operational/obiecte/oferta.md': '---\nid: oferta\ntitlu: "Ofertă"\nalte_nume: [propunere, quote]\nstari:\n  - { id: ciorna, titlu: "ciornă", criteriu: "prețul e calculat, documentul nu e trimis" }\n  - { id: trimisa, titlu: "trimisă", criteriu: "a plecat la client, pe email" }\nunde: "Drive, dosarul Oferte"\nrepere: [cunoastere/politica-comerciala.md]\n---\n\nPrețul și condițiile propuse unui client pentru o cerere a lui.\n',
    'operational/obiecte/lead.md': '---\nid: lead\ntitlu: "Lead"\nalte_nume: [client potențial]\nstari:\n  - { id: necalificat, titlu: "necalificat" }\n  - { id: calificat, titlu: "calificat", criteriu: "are buget și termen" }\n---\n\nUn om sau o firmă care ar putea cumpăra.\n',
    // 1.19 (metodologia 1.4, §3): promisiunea de valoare
    'promisiune.md': '---\npromisiunea: "Hotelurile primesc lenjeria potrivită la timp, fără să se mai gândească la ea."\nresponsabil: om:liviu\nrevizuire: anual\nprofiluri:\n  - { cui: "hoteluri de 3–4 stele", nevoia: "lenjerie curată la fiecare schimb", produsul: "lenjerie la comandă", unicitatea: "livrare în 48 de ore", beneficiul: "nicio cameră neocupată din lipsă de lenjerie" }\n---\n\nScrisă la onboarding, cu asistentul de sistem.\n',
    'operational/procese/ofertare/activitati/recalculare.md': '---\nid: recalculare\ntitlu: "Recalcularea prețului"\nrol: vanzari\n---\n',
    'operational/procese/facturare/proces.md': '---\nid: facturare\ntitlu: "Facturare"\nrezultat: "factura emisă"\nactivitati: [emitere]\n---\n',
    // 1.4: încasările se lucrează în alt sistem de lucru, declarat în loc.yaml (treapta „știe unde”)
    'loc.yaml': 'id: yobi\nnume: "Yobi"\nfel: organizatie\nlimba: ro\nadmin_agenti: liviu\nsisteme_de_lucru:\n  minicrm: { nume: "MiniCRM", adresa: "https://r3.minicrm.example/" }\n',
    'operational/procese/incasari/proces.md': '---\nid: incasari\ntitlu: "Încasări"\nmacroproces: financiar\nrezultat: "banii în cont"\nsistem_de_lucru: minicrm\nadresa_cazuri: "https://r3.minicrm.example/pipeline/7"\nactivitati: []\n---\n',
    'operational/procese/facturare/activitati/emitere.md': '---\nid: emitere\ntitlu: "Emiterea facturii"\nrol: contabil\nfel_de_lucru: manual\n---\n',
    // 1.5: diagrama procesului: cei din afară, o fază, sfârșiturile (cel cu rezultat trimite la „Facturare”), o decizie
    // a clientului cu trei ieșiri, un subproces cu responsabil, procedura pe pași; 1.29: două declanșatoare și un gest
    // („refuză”: confirmarea anulării, către client)
    'operational/procese/livrare/proces.md': '---\nid: livrare\ntitlu: "Livrare"\nmacroproces: flux-de-valoare\nrezultat: "marfa la client"\nactivitati: [pregatire, predare]\ndeclansatoare:\n  - { id: comanda, titlu: "Comandă nouă", cine: client }\n  - { id: relivrare, titlu: "Cerere de relivrare", cine: vanzari }\ndin_afara: [{ id: client, titlu: "Clientul" }]\nfaze:\n  - { id: expediere, titlu: "Expediere", activitati: [pregatire, predare] }\nsfarsituri:\n  - { id: livrat, titlu: "Livrat", fel: rezultat, proces: facturare }\n  - { id: refuzat, titlu: "Refuzat la livrare", fel: fara-rezultat }\nsubprocese:\n  - { id: retur, titlu: "Retur", eticheta: "returnează", responsabil: vanzari, rezultat: "marfa înapoi în depozit", cand: "clientul returnează marfa", activitati: [primire-retur], apoi: pregatire }\n---\n',
    'operational/procese/livrare/activitati/pregatire.md': '---\nid: pregatire\ntitlu: "Pregătirea coletului"\nrol: vanzari\nfel_de_lucru: manual\n---\n\n## Pași\n\n1. Alege cutia\n2. Pune factura în colet\n\n## Procedura\n\nColetul pleacă în ziua comenzii.\n\n### 1. Cutia\n\nCea mai mică în care încape marfa.\n\n### 2. Factura\n\nTipărită, deasupra mărfii.\n',
    'operational/procese/livrare/activitati/predare.md': '---\nid: predare\ntitlu: "Predarea la client"\nrol: vanzari\nfel_de_lucru: manual\nasteapta: client\ndecizie:\n  intrebare: "Clientul primește marfa?"\n  ia: client\n  iesiri:\n    - { eticheta: "primește", duce: mai-departe }\n    - { eticheta: "returnează", duce: "subproces:retur" }\n    - { eticheta: "refuză", duce: "sfarsit:refuzat", trimite: { cui: client, ce: "Confirmarea anulării" } }\n---\n',
    'operational/procese/livrare/activitati/primire-retur.md': '---\nid: primire-retur\ntitlu: "Primirea returului"\nrol: vanzari\nfel_de_lucru: manual\n---\n',
    'crestere/strategii/digitalizare.md': '---\nid: digitalizare\ntitlu: "Digitalizare și automatizare"\n---\n\nMai puțină hârtie, mai puține drumuri.\n',
    'roluri/vanzari/fisa.md': '---\nid: vanzari\npersonaj: "Vera"\nvoce: "caldă, la obiect"\nfunctie: "Vânzări"\nse_ocupa_de: "ofertele, prețurile, relația cu clienții"\ntitular: madalina\nface_singur: [citeste, cauta, redacteaza-ciorne]\nintreaba_omul: [trimite-in-afara]\nnu_face: [semneaza-in-numele-organizatiei]\n---\n\n# Vânzări\n',
    'roluri/contabil/fisa.md': '---\nid: contabil\nagent: false\nfunctie: "Contabilitate"\nse_ocupa_de: "facturile și plățile"\ntitular: luciana\n---\n',
  });
  return loc;
}

const bine = (r, ce) => { assert.ok(r && !r.eroare, `${ce}: ${JSON.stringify(r && r.eroare)}`); return r; };

// Povestea: fiecare operație din listă, o dată, pe drumul bun. Din ea ies și exemplele din `contract/exemple.json`.
function poveste() {
  const loc = yobi();
  const operatii = {};
  const fa = (nume, intrare0, A = LIVIU) => {
    const intrare = cuVersiunea(loc, nume, intrare0);
    const raspuns = bine(executa(loc, nume, intrare, A), nume);
    if (!operatii[nume]) operatii[nume] = { intrare, raspuns };
    return raspuns;
  };
  // Sistemul Operațional: un caz în mers
  const caz = fa('caz.deschide', { proces: 'ofertare', titlu: 'Ofertă client X', context: 'Clientul X cere 200 de bucăți până la sfârșitul lunii.' }, MADALINA);
  const t1 = caz.task;
  fa('task.bifeaza', { id: t1.id, versiune: 1, pas: t1.campuri.pasi[0].id }, MADALINA);
  fa('task.pas', { id: t1.id, versiune: 2, text: 'Verifică discountul de volum' }, MADALINA);
  fa('task.comenteaza', { id: t1.id, text: 'Prețul de listă e cel din octombrie.', mentiuni: ['om:madalina'] });
  fa('task.contribuie', { id: t1.id, rezumat: 'Am calculat prețul pe trei variante de volum.', stare: 'gata' }, VANZARI);
  const incheiat = fa('task.incheie', { id: t1.id, versiune: 5, rezultat: 'reusita', explicatie: 'Preț: 1.200 lei pe bucată, cu 5% discount de volum.' }, MADALINA);
  // Sistemul de Creștere: un proiect cu etape și livrabile
  fa('proiect.creeaza', { titlu: 'Implementarea CRM', id: 'implementare-crm', responsabil: 'om:liviu', strategie: 'digitalizare', etape: ['analiza', 'implementare'], conditiiFinalizare: 'CRM-ul e folosit de vânzări două săptămâni la rând', obiectiv: 'Un singur loc pentru clienți și oferte.' });
  fa('livrabil.creeaza', { proiect: 'implementare-crm', titlu: 'Lista câmpurilor din CRM', id: 'lista-campuri', etapa: 'analiza', responsabil: 'om:madalina', termen: '2026-11-20', criteriiAcceptare: 'aprobată de Liviu', pasi: ['Adună câmpurile din ofertele vechi', 'Trimite lista la aprobat'] });
  fa('livrabil.creeaza', { proiect: 'implementare-crm', titlu: 'Importul datelor', id: 'import', etapa: 'implementare' });
  fa('livrabil.modifica', { id: 'implementare-crm/lista-campuri', stare: 'in_lucru' }, MADALINA);
  fa('proiect.modifica', { id: 'implementare-crm', conditiiFinalizare: 'CRM-ul e folosit de vânzări trei săptămâni la rând' });
  // 1.4: strategia și etapa, din aplicație
  fa('strategie.creeaza', { titlu: 'Clienți care revin', id: 'clienti-fideli', descriere: 'Comenzi repetate de la aceiași clienți.' });
  // 1.15: și elementele strategiei din metodologia 1.3, §7
  fa('strategie.modifica', { id: 'digitalizare', versiune: 1, descriere: 'Mai puțină hârtie, mai puține drumuri, totul în CRM.', responsabil: 'om:liviu',
    directia: 'Vânzările lucrează doar în CRM; nu mai ținem evidențe în tabele.', deCe: 'Ofertarea durează 12 ore pe săptămână, mai ales din copiat date.',
    obiectiv: 'Munca repetitivă a vânzărilor se face cu asistenții', masura: 'ore pe săptămână la ofertare', tinta: 'sub 5', orizont: '2027-06-30', revizuire: 'trimestrial', stare: 'activa' });
  fa('etapa.adauga', { proiect: 'implementare-crm', titlu: 'Instruirea echipei', id: 'instruire' });
  fa('etapa.modifica', { id: 'implementare-crm/analiza', titlu: 'Analiza nevoilor' });
  // 1.17: un proiect pregătit de agentul vânzărilor din ce i-a spus Mădălina în chat, propus, cu un livrabil și două
  // taskuri; Liviu mută termenul livrabilului și scoate un task (în instantaneu: părțile propuse și alegerile)
  const pregatit = require('../nucleu/proiecte').pregateste(loc, {
    titlu: 'Oferta pentru Hotelul Central', responsabil: 'om:madalina', strategie: 'clienti-fideli', termen: '2026-12-20', obiectiv: 'Hotelul primește oferta pentru 200 de lenjerii.',
    din: 'Am promis Hotelului Central oferta pentru lenjerii până pe 20 decembrie.',
    livrabile: [{ titlu: 'Devizul', id: 'devizul', termen: '2026-12-15', taskuri: [{ titlu: 'Cere prețurile de la furnizori' }, { titlu: 'Verifică stocul', responsabil: 'om:liviu' }] }],
  }, VANZARI);
  bine(c.executa(loc, 'propus.schimba', { cheie: 'proiect:oferta-pentru-hotelul-central', versiune: pregatit.proiect.versiune, schimbari: [{ parte: 'livrabil:oferta-pentru-hotelul-central/devizul', campuri: { termen: '2026-12-16' } }, { scoate: `task:${pregatit.taskuri[1].id}` }] }, LIVIU), 'proiectul pregătit, corectat');
  // Taskuri: unul într-un livrabil, unul fără părinte
  const inLivrabil = fa('task.creeaza', { titlu: 'Adună câmpurile din ofertele vechi', responsabil: 'om:madalina', proiect: 'implementare-crm', livrabil: 'lista-campuri', termen: '2026-11-18', pasi: ['Deschide ultimele zece oferte', 'Notează câmpurile folosite'] }).element;
  const liber = fa('task.creeaza', { titlu: 'Sună la bancă pentru cardul nou', responsabil: 'om:liviu', termen: '2026-11-14' }).element;
  fa('task.modifica', { id: liber.id, versiune: 1, prioritate: 'ridicata', stare: 'in_lucru' });
  // Jurnalul Operațional
  const obs = fa('observatie.adauga', { text: 'A treia ofertă întârziată: lipsește prețul din lista de prețuri.', fel: 'blocaj', despre: 'proces:ofertare', subiect: 'Preț lipsă' }, VANZARI).element;
  const obs2 = fa('observatie.adauga', { text: 'Șablonul de ofertă nu are câmp pentru TVA.', despre: 'activitate:ofertare/redactare' }).element;
  fa('observatie.analizeaza', { id: obs.id });
  fa('observatie.inchide', { id: obs.id, urmare: 'proiect', legatura: 'implementare-crm' });
  // 1.3: două rânduri lăsate de o unire între două calculatoare (pachetul 22); omul înlocuit îl vede pe primul
  const antet = require('../nucleu/antet');
  const { date: dObs, corp: cObs } = antet.citeste(loc, obs2.cale);
  const rand = (id, camp, valoare) => ({ id, la: '2026-11-12T10:00:00Z', camp, valoare, pentru: 'om:liviu', inlocuitDe: 'om:madalina', vazuta: null });
  antet.scrie(loc, obs2.cale, { ...dObs, inlocuiri: [rand('i0a1b2c3d', 'despre ce e', 'proces:ofertare'), rand('i0a1b2c3e', 'felul', 'blocaj')] }, cObs, { ordine: Object.keys(dObs) });
  fa('inlocuire.vazuta', { cheie: obs2.cheie, id: 'i0a1b2c3d' });
  // Încă două cazuri: unul anulat, unul închis de om înainte de capăt
  const cazY = fa('caz.deschide', { proces: 'ofertare', titlu: 'Ofertă client Y' }, MADALINA);
  fa('caz.anuleaza', { id: cazY.element.id, explicatie: 'Clientul a renunțat.' }, MADALINA);
  const cazZ = fa('caz.deschide', { proces: 'ofertare', titlu: 'Ofertă client Z' }, MADALINA);
  fa('caz.inchide', { id: cazZ.element.id, rezultat: 'Oferta s-a dat la telefon.' }, MADALINA);
  // 1.26: „Încasări” stă în MiniCRM; Mădălina lucrează două cazuri aici, „în afara MiniCRM”. Liviu răspunde de proces
  // (prin urcare, ca administrator al agenților): îl trece pe unul în MiniCRM; celălalt îl așteaptă în `vederi.inAfara`
  const afara1 = fa('caz.deschide', { proces: 'incasari', titlu: 'Încasarea de la Hotelul Central', inAfara: true }, MADALINA);
  fa('caz.deschide', { proces: 'incasari', titlu: 'Încasarea de la Pensiunea Sud', inAfara: true }, MADALINA);
  fa('caz.inAfara', { id: afara1.element.id, raspuns: 'trecut', adresa: 'https://r3.minicrm.example/pipeline/7/123' });
  // 1.11: operațiile pregătite, în locul personal al lui Liviu, cu un conector de probă instalat la el
  const op = personalCuOperatii();
  const o1 = OPR.pregateste(op.dir, 'Joi nu pot, vineri da.');
  const o2 = OPR.pregateste(op.dir, 'Mulțumesc pentru ofertă.');
  OPR.pregateste(op.dir, 'Revin mâine cu prețul.', { catre: 'Ion Rus' });
  const lista = caLiviu(() => c.instantaneu(op.personal, { om: 'liviu' }).operatiiPregatite);
  for (const [nume, intrare] of [['operatie.executa', { conector: 'proba-operatii', id: o1.id, amprenta: o1.amprenta }], ['operatie.anuleaza', { conector: 'proba-operatii', id: o2.id }]]) {
    operatii[nume] = { intrare, raspuns: bine(caLiviu(() => c.executa(op.personal, nume, intrare, LIVIU)), nume) };
  }
  // 1.13: memoria organizației, pe o rădăcină cu locul personal al lui Liviu și organizația Delta (id-ul ei e numele
  // folderului: în exemple nu ajunge nicio cale)
  const d = radacinaDelta();
  const oa = contrazicere(d.org, 'vorbe diferite despre termene');
  const ob = contrazicere(d.org, 'vorbe diferite despre oferte');
  const fa13 = (nume, intrare, unde) => { operatii[nume] = { intrare, raspuns: bine(caLiviu(() => c.executa(unde, nume, intrare, LIVIU)), nume) }; };
  fa13('observatie.alege', { id: oa.id, versiune: 1, alegere: '2' }, d.org);
  fa13('dimineata.raspunde', { cheie: `delta:contrazicere:${ob.id}`, alegere: 'amândouă, fiecare la cazul ei' }, d.org);
  const [n1, n2] = ['Editura Nord plătește la 45 de zile, nu la 30.', 'Brutăria Sud vrea facturile pe adresa din Pipera.'].map((text) => {
    const nota = note.cuNume({ data: '2026-11-23', sursa: 'discuția „Planul săptămânii”', provenienta: 'spus de om', text });
    TD.adauga(d.personal, { nota, organizatie: 'delta', aflat: AZI_LOCAL });
    return nota;
  });
  fa13('tinde.du', { nume: n1.nume }, d.personal);
  fa13('tinde.inchide', { nume: [n2.nume] }, d.personal);
  // 1.26 (punctul 7): Liviu mută un task din locul personal în Delta, ca task liber; acolo vine cu checklistul
  const deMutat = taskuri.creeaza(d.personal, { titlu: 'Trimite Lucianei lista de broșuri', responsabil: 'om:liviu', ziLucru: '2026-12-21', pasi: ['Adună comenzile'] }, LIVIU);
  fa13('task.muta', { id: deMutat.id, destinatie: { loc: 'delta' } }, d.personal);
  // 1.14: o propunere a procesului de seară, lăsată fără task („Am făcut deja”), în locul personal al lui Liviu
  const ps = personalCuSeara();
  fa13('propus.lasa', { cheie: ps.propuse()[0].creare, alegere: 'facut' }, ps.loc);
  // 1.16: a doua propunere, corectată pe loc, păstrată, apoi „Mă răzgândesc” (taskul neatins se șterge)
  const p2 = ps.propuse()[1].creare;
  fa13('propus.schimba', { cheie: p2, schimbari: [{ parte: 'propunere', campuri: { ziLucru: '2026-12-04', durataMin: 15 } }] }, ps.loc);
  fa13('propus.pastreaza', { cheie: p2 }, ps.loc);
  fa13('propus.razgandeste', { cheie: p2 }, ps.loc);
  // 1.20: sesiunea de Jurnal a Deltei: o observație de discutat, pregătită de asistentul de sistem; Liviu hotărăște ieșirea
  // propusă (o lămurire), apoi încheie sesiunea de Jurnal
  const deDiscutat = jurnal.adauga(d.org, { text: 'Broșurile urgente încurcă tura de noapte.', subiect: 'Broșurile urgente' }, { de: 'om:luciana' });
  // 1.21: pusă de discutat din aplicație
  fa13('observatie.deDiscutat', { id: deDiscutat.id, versiune: 1 }, d.org);
  jurnal.pregateste(d.org, deDiscutat.id, { gasit: ['A treia oară luna asta.'], ce: { lamurire: 'Urgentele intră doar până la 14:00.', task: 'Un task pentru Luciana: regula, în ofertă.' }, propune: 'lamurire', motiv: 'Regula există; nu se știa.' }, { de: 'rol:sistem-organizational' });
  bine(caLiviu(() => c.executa(d.org, 'propus.pastreaza', { cheie: `iesire:${deDiscutat.id}`, auFost: ['om:luciana'] }, LIVIU)), 'Hotărăște, în sesiunea de Jurnal');
  const sesiunea = require('../nucleu/sesiune-jurnal').deschisa(d.org);
  fa13('sesiuneJurnal.incheie', { id: sesiunea.id, note: 'Scurtă: o singură observație.' }, d.org);
  return { loc, operatii, caz: caz.element, t1, t2: incheiat.urmator, inLivrabil, liber, obs, obs2, cazY, cazZ, op, operatiiPregatite: lista, delta: d };
}

// 1.13: locul personal al lui Liviu și organizația Delta, de pe același calculator; Liviu e responsabilul ei.
const note = require('../nucleu/note');
const TD = require('../nucleu/tin-de');
const AZI_LOCAL = require('../nucleu/structura').ziLocala();
function radacinaDelta() {
  const r = temp('founderos-contract-delta-');
  const personal = path.join(r, 'personal');
  const org = path.join(r, 'organizatii', 'delta');
  scrie(personal, { 'loc.yaml': 'id: personal\nnume: "Liviu"\nfel: personal\nlimba: ro\n', 'membri.yaml': 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n' });
  scrie(org, {
    'loc.yaml': 'id: delta\nnume: "Delta"\nfel: organizatie\nlimba: ro\nadmin_agenti: liviu\n',
    'membri.yaml': 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n  - id: luciana\n    nume: Luciana Pop\n    nivel: standard\n  - id: andreea\n    nume: Andreea Stan\n    nivel: standard\n',
    'reguli.md': '# Regulamentul\n\n- Nicio comandă fără „bun de tipar”.\n',
  });
  fs.mkdirSync(path.join(org, 'jurnal-operational'), { recursive: true });
  return { r, personal, org };
}
// Două vorbe diferite, cum le scrie somnul (§4): vorbele, alegerile, recomandarea cu motivul.
function contrazicere(org, subiect) {
  return jurnal.adauga(org, {
    subiect, fel: 'problema', text: 'Luciana Pop și Andreea Stan au spus lucruri diferite. Rămân amândouă până alege responsabilul.',
    vorbe: [{ om: 'luciana', text: 'la broșuri le spunem 5 zile lucrătoare' }, { om: 'andreea', text: 'la broșuri promitem 7 zile' }],
    alegeri: ['rămâne ce a spus Luciana', 'rămâne ce a spus Andreea', 'amândouă, fiecare la cazul ei'], recomandare: 'rămâne ce a spus Andreea', motiv: 'legătoria scoate cel mult 1.200 de broșuri pe zi (n-abcd)',
  }, { de: 'sistem' });
}

// 1.14: locul personal al lui Liviu, cu procesul de seară al asistentului rulat o dată: două taskuri propuse.
function personalCuSeara() {
  const loc = temp('founderos-contract-seara-');
  scrie(loc, {
    'loc.yaml': 'id: personal\nnume: "Liviu"\nfel: personal\nlimba: ro\n', 'membri.yaml': 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n',
    'roluri/personal-asistent/fisa.md': '---\nid: personal-asistent\npersonaj: "Ada"\nfunctie: "Asistent personal"\ntitular: liviu\n---\n',
    'operational/procese/seara/proces.md': '---\nid: seara\ntitlu: "Seara"\nstare: activ\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  ore: 19-21\ngazda: liviu\nactivitati: [rezuma]\n---\n',
    'operational/procese/seara/activitati/rezuma.md': '---\nid: rezuma\ntitlu: "Rezumatul serii"\nrol: personal-asistent\nfel_de_lucru: autonom\nunelte_permise: [citeste-whatsapp]\nciteste_din_afara: true\n---\n',
  });
  const caz = bine(c.executa(loc, 'caz.deschide', { proces: 'seara', titlu: 'Seara' }, LIVIU), 'cazul serii');
  scrie(loc, { [`${caz.element.cale.replace(/\.md$/, '')}/seara.md`]: '## Grupurile\n\n- Blocul\n\n## Taskuri propuse\n\n- Plătește interfonul · Bloc · până duminică\n- Confirmă ședința\n' });
  bine(c.executa(loc, 'task.incheie', { id: caz.task.id, versiune: caz.task.versiune, rezultat: 'reusita', explicatie: '1 grup, 2 taskuri propuse' }, { de: 'rol:personal-asistent', client: 'test' }), 'rularea serii');
  return { loc, propuse: () => caLiviu(() => c.instantaneu(loc, { om: 'liviu' })).elemente.find((e) => e.cheie === 'proces:seara').campuri.ultimulRezultat.propuse };
}

// 1.11: un loc personal cu conectorul de probă instalat; omul de la calculator e Liviu.
const OPR = require('./operatii-proba');
function personalCuOperatii() {
  const personal = temp('founderos-contract-personal-');
  scrie(personal, { 'loc.yaml': 'id: personal\nnume: "Liviu"\nfel: personal\nlimba: ro\n', 'membri.yaml': 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n' });
  const dir = temp('founderos-contract-operatii-');
  OPR.instaleaza(personal, dir);
  return { personal, dir };
}
function caLiviu(fn) {
  const vechi = process.env.FOUNDEROS_OM;
  process.env.FOUNDEROS_OM = 'liviu';
  try { return fn(); } finally { if (vechi === undefined) delete process.env.FOUNDEROS_OM; else process.env.FOUNDEROS_OM = vechi; }
}

let povestea = null;
const P = () => (povestea = povestea || poveste());
const instantaneu = (loc, optiuni = {}) => c.instantaneu(loc, { om: 'liviu', ...optiuni });
const pe = (s) => new Map(s.elemente.map((e) => [e.cheie, e]));

// Erorile, câte una pe fiecare cod, pentru test și pentru exemple.
function erorile({ loc, liber }) {
  return {
    validare: executa(loc, 'task.creeaza', { responsabil: 'om:liviu' }, LIVIU),
    conflict: executa(loc, 'task.modifica', { id: liber.id, versiune: 1, termen: '2026-12-01' }, LIVIU),
    interzis: executa(loc, 'activitate.modifica', { id: 'ofertare/redactare', felDeLucru: 'manual' }, LIVIU),
    inexistent: executa(loc, 'task.comenteaza', { id: NICIUNUL, text: 'Există?' }, LIVIU),
    indisponibil: c.eroarea(loc, 'task.creeaza', new Error('Ocupat: .git/founderos-taskuri.lock')),
  };
}

// ---------- Tipurile din .d.ts și tabelele din verifica.js spun același lucru ----------

// Cheile unei interfețe din founderos.d.ts: { cheie: e obligatorie? }. Fiecare cheie stă pe rândul ei.
function interfata(nume) {
  const m = new RegExp(`^export interface ${nume}(?:<[^>]*>)?(?: extends [^{]+)? \\{\\n((?:  .*\\n|\\n)*)\\}`, 'm').exec(DTS);
  assert.ok(m, `founderos.d.ts nu are interfața ${nume}`);
  const chei = {};
  for (const l of m[1].split('\n')) {
    const x = /^  (?:'([^']+)'|(\w+))(\?)?:/.exec(l);
    if (x) chei[x[1] || x[2]] = !x[3];
  }
  return chei;
}
function uniune(nume) {
  const m = new RegExp(`^export type ${nume} = (.+);`, 'm').exec(DTS);
  assert.ok(m, `founderos.d.ts nu are tipul ${nume}`);
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
}
const Mare = (s) => s[0].toUpperCase() + s.slice(1);

test('tipurile din founderos.d.ts și forma din verifica.js numesc aceleași tipuri, chei și valori', () => {
  assert.deepStrictEqual(uniune('VersiuneContract'), [forma.VERSIUNE]);
  assert.strictEqual(c.VERSIUNE, '1.31');
  // 1.23: felurile nepotrivirilor fluxului, aceleași în tipuri, în verificare și în nucleu
  assert.deepStrictEqual(uniune('FelNepotrivireFlux'), forma.FELURI_NEPOTRIVIRE);
  assert.deepStrictEqual(forma.FELURI_NEPOTRIVIRE, require('../nucleu/flux').FELURI);
  // 1.16: gesturile pe lucrul pregătit, aceleași în tipuri, în verificare și în lista programului
  assert.deepStrictEqual(uniune('Gest'), forma.GESTURI);
  assert.deepStrictEqual(forma.GESTURI, require('../nucleu/pregatite').GESTURI);
  // 1.13: memoria organizației (la cerere) și rândurile de dimineață; felurile rândurilor sunt ale verificării
  assert.deepStrictEqual(Object.keys(interfata('MemorieOrganizatie')), Object.keys(forma.MEMORIE_ORGANIZATIE));
  assert.deepStrictEqual(Object.keys(interfata('Dimineata')), Object.keys(forma.DIMINEATA));
  assert.deepStrictEqual(uniune('CeOrganizatie'), forma.CE_ORGANIZATIE);
  assert.deepStrictEqual(uniune('FelRandDimineata'), forma.FELURI_RAND);
  assert.deepStrictEqual(forma.FELURI_RAND.slice(1, -2).sort(), [...require('../nucleu/verificare-memorie').FELURI].sort(), 'felurile constatărilor sunt ale verificării');
  // 1.12: memoria agentului, la rol (rezumatul) și la cerere (memoria întreagă, istoricul)
  assert.deepStrictEqual(Object.keys(interfata('MemorieAgent')), Object.keys(forma.MEMORIE));
  assert.deepStrictEqual(Object.keys(interfata('IstoricMemorieAgent')), Object.keys(forma.ISTORIC_MEMORIE));
  assert.deepStrictEqual(uniune('TreaptaMemorie'), forma.T_MEMORIE);
  assert.deepStrictEqual(forma.T_MEMORIE, require('../nucleu/trepte').ORDINE);
  assert.deepStrictEqual(uniune('ProvenientaNota'), forma.PROVENIENTE_NOTA);
  assert.deepStrictEqual(forma.PROVENIENTE_NOTA, Object.keys(require('../nucleu/note').PROVENIENTE));
  assert.deepStrictEqual(uniune('ParteMemorie'), forma.PARTI_MEMORIE);
  assert.deepStrictEqual(uniune('MiscareNota'), forma.MISCARI_NOTA);
  assert.deepStrictEqual(forma.MISCARI_NOTA, [...new Set(Object.values(require('../nucleu/memoria-agentului').VERB))]);
  // 1.11: operațiile pregătite
  assert.deepStrictEqual(Object.keys(interfata('OperatiePregatita')), Object.keys(forma.OPERATIE_PREGATITA));
  assert.deepStrictEqual(Object.keys(interfata('OperatieFacuta')), Object.keys(forma.OPERATIE_FACUTA));
  assert.deepStrictEqual(uniune('AplicatieOm'), forma.APLICATII_OM);
  assert.deepStrictEqual(uniune('TipElement'), forma.TIPURI);
  assert.deepStrictEqual(uniune('CodEroare'), forma.CODURI);
  assert.deepStrictEqual(Object.keys(interfata('ElementDe')), Object.keys(forma.COMUNE));
  assert.deepStrictEqual(Object.keys(forma.CAMPURI), forma.TIPURI, 'fiecare tip își are câmpurile');
  for (const tip of forma.TIPURI) {
    assert.deepStrictEqual(Object.keys(interfata(`Campuri${Mare(tip)}`)), Object.keys(forma.CAMPURI[tip]), `câmpurile tipului „${tip}”`);
    // elementul tipului: `export type Proces = ElementDe<'proces', StareProces, CampuriProces>;`
    const stare = forma.STARI[tip] ? `Stare${Mare(tip)}` : 'null';
    assert.ok(DTS.includes(`export type ${Mare(tip)} = ElementDe<'${tip}', ${stare}, Campuri${Mare(tip)}>;`), `elementul „${tip}”, cu starea ${stare}`);
    if (forma.STARI[tip]) assert.deepStrictEqual(uniune(stare), forma.STARI[tip], `stările tipului „${tip}”`);
    assert.match(DTS, new RegExp(`^export type Element = .*\\b${Mare(tip)}\\b`, 'm'), `„${tip}” e în uniunea Element`);
  }
  const PARTI = {
    sistem: 'SistemDeLucru', declansator: 'Declansator', mandat: 'Mandat', lista: 'ListaPasi', pas: 'Pas', comentariu: 'Comentariu', contributie: 'Contributie', eveniment: 'Eveniment', fisier: 'FisierCaz', inlocuire: 'Inlocuire',
    // 1.5: diagrama procesului
    dinAfara: 'DinAfara', sfarsit: 'Sfarsit', faza: 'Faza', gol: 'Gol', decizie: 'Decizie', iesire: 'Iesire', pasProcedura: 'PasProcedura',
    // 1.6: diagrama, partea a doua
    replica: 'Replica', eroareModel: 'EroareModel', continuare: 'Continuare',
    // 1.8: pagina agentului și Pagina omului (nivelul 1)
    caiet: 'Caiet', nota: 'NotaCaiet', cost: 'CostAgent', costParte: 'CostParte', pasOnboarding: 'PasOnboarding', rezultatAutomat: 'RezultatAutomat', propus: 'TaskPropus',
    // 1.26: destinația unui task propus sau mutat și unde a ajuns
    destinatie: 'Destinatie', cazNou: 'CazNouDestinatie', pastratIn: 'PastratIn', dorit: 'LocDorit', mutatIn: 'MutatIn',
    lasat: 'PropunereLasata',
    // 1.16: lucrul pregătit
    propus0: 'PropusInitial', amanat: 'Amanare', alegereGest: 'AlegereGest',
    // 1.17: proiectul pregătit
    pregatit: 'Pregatire',
    intalnire: 'Intalnire',
    // 1.12: memoria agentului
    memorieRezumat: 'MemorieRezumat', marginiMemorie: 'MarginiMemorie', despreRezumat: 'DespreRezumat', somnRezumat: 'SomnRezumat', noapteAdusa: 'NoapteAdusa',
    notaMemorie: 'NotaMemorie', deUndeNota: 'DeUndeNota', discutiaNota: 'DiscutiaNotei', pasDrum: 'PasDrum', notaVeche: 'NotaVeche', iesitaNota: 'IesitaNota',
    noapte: 'NoapteMemorie', miscareNoapte: 'MiscareNoapte', temaMemorie: 'TemaMemorie', despreMemorie: 'DespreMemorie', faraForma: 'PreferintaFaraForma', randOrganizatie: 'RandOrganizatie',
    carteMemorie: 'CarteMemorie', semnMemorie: 'SemnMemorie', nuNePriveste: 'NuNePriveste', istoricMemorie: 'IstoricMemorie',
    // 1.13: memoria organizației și rândurile de dimineață
    memorieOrganizatieRezumat: 'MemorieOrganizatieRezumat', regulamentRezumat: 'RegulamentRezumat', hotarariRezumat: 'HotarariRezumat', hotarareUltima: 'HotarareUltima',
    cunoastereRezumat: 'CunoastereRezumat', standardeRezumat: 'StandardeRezumat', somnOrganizatie: 'SomnOrganizatie', noapteOrganizatie: 'NoapteOrganizatie',
    notaOrganizatie: 'NotaOrganizatie', noapteMemorieOrg: 'NoapteMemorieOrganizatie', miscareOrganizatie: 'MiscareOrganizatie', regulament: 'Regulament', hotarare: 'Hotarare',
    paginaCunoastere: 'PaginaCunoastere', standard: 'StandardProces', vorba: 'Vorba', dimineataRezumat: 'DimineataRezumat', dimineataNumar: 'DimineataNumar',
    randDimineata: 'RandDimineata', grupDimineata: 'GrupDimineata', adunatDimineata: 'AdunatDimineata', tinDeLista: 'TinDeLista', tinDeOrganizatie: 'TinDeOrganizatie',
    tinDeLucru: 'TinDeLucru', raspunsDimineata: 'RaspunsDimineata', facutDimineata: 'FacutDimineata', alesTinDe: 'AlesTinDe',
    pasInstalare: 'PasInstalare',
    // 1.9: panoul de onboarding
    afirmatie: 'Afirmatie', pasMinim: 'PasMinim', minim: 'Minim', unealta: 'Unealta', citit: 'Citit', emailuriCitite: 'EmailuriCitite', anCitit: 'AnCitit', calendarCitit: 'CalendarCitit', costCitire: 'CostCitire', whatsappCitit: 'WhatsappCitit',
    cine: 'Cine', organizatieOm: 'OrganizatieOm', oameni: 'OameniProfil', categoriiOameni: 'CategoriiOameni', omProfil: 'OmProfil', timp: 'Timp', parteTimp: 'ParteTimp', promisiune: 'Promisiune', lucru: 'Lucru',
    voce: 'VoceProfil', masurat: 'Masurat', formaScrisa: 'FormaScrisa', expresie: 'Expresie', masuratCategorie: 'MasuratCategorie', voceCategorie: 'VoceCategorie', mostra: 'Mostra',
    whatsapp: 'WhatsappProfil', grupWhatsapp: 'GrupWhatsapp', conversatieWhatsapp: 'ConversatieWhatsapp', scoasaWhatsapp: 'ScoasaWhatsapp', prioritati: 'Prioritati', prioritateProfil: 'PrioritateProfil',
    test: 'TestVocii', textTest: 'TextTest', fundatie: 'Fundatie', castig: 'Castig', propunereCastig: 'PropunereCastig',
    // 1.19: obiectele organizației și promisiunea de valoare (metodologia 1.4)
    obiectInStare: 'ObiectInStare', stareObiect: 'StareObiect', folosireObiect: 'FolosireObiect', promisiuneValoare: 'PromisiuneDeValoare', profilClient: 'ProfilClient',
    // 1.20: pregătirea sesiunii de Jurnal și sesiunea, cu rândurile ei
    pregatire: 'PregatireSesiune', sesiuneJurnal: 'SesiuneJurnal', randSesiune: 'RandSesiune',
    // 1.21: modelul rulărilor fără om ale agentului
    modelRulare: 'ModelRulare',
    // 1.23: fluxul de valoare al unui macroproces
    fluxValoare: 'FluxDeValoare', predareFlux: 'PredareFlux', nepotrivireFlux: 'NepotrivireFlux',
    // 1.26: cazul fără activități și cel lucrat în afara sistemului
    inAfara: 'InAfara', sfarsitAles: 'SfarsitAles', cazuriProces: 'CazuriProces',
    // 1.29: granița cu cei din afară
    trimitere: 'Trimitere', pornire: 'Pornire',
    // 1.30: procesul chemat, cu întoarcere
    procesChemat: 'ProcesChemat', chemare: 'Chemare', hotarareChemare: 'HotarareChemare',
  };
  assert.deepStrictEqual(Object.keys(PARTI), Object.keys(forma.PARTI));
  for (const [parte, nume] of Object.entries(PARTI)) {
    const chei = interfata(nume);
    assert.deepStrictEqual(Object.keys(chei).filter((k) => chei[k]), Object.keys(forma.PARTI[parte]), `cheile obligatorii din ${nume}`);
  }
  assert.deepStrictEqual(uniune('FelDeLucru'), forma.FELURI_DE_LUCRU);
  assert.deepStrictEqual(uniune('FelDeclansator'), forma.DECLANSATOARE);
  assert.deepStrictEqual(uniune('Prioritate'), forma.PRIORITATI);
  assert.deepStrictEqual(uniune('FelObservatie'), forma.FELURI_OBSERVATIE);
  assert.deepStrictEqual(uniune('Urmare'), forma.URMARI);
  assert.deepStrictEqual(Object.keys(interfata('Vederi')), Object.keys(forma.VEDERI));
  assert.deepStrictEqual(Object.keys(interfata('Instantaneu')), ['contract', 'la', 'loc', 'om', 'elemente', 'actori', 'vederi', 'rulari', 'schimbari', 'instalare', 'operatiiPregatite', 'memorieOrganizatie', 'dimineata', 'erori']);
  // 1.8: nivelul locului și verificarea instalării
  assert.deepStrictEqual(Object.keys(interfata('NivelLoc')), Object.keys(forma.NIVEL));
  assert.deepStrictEqual(Object.keys(interfata('Instalare')), Object.keys(forma.INSTALARE));
  // 1.9: panoul de onboarding; stările afirmațiilor sunt cele din nucleu/profil.js
  assert.deepStrictEqual(Object.keys(interfata('Panou')), Object.keys(forma.PANOU));
  assert.deepStrictEqual(uniune('StareAfirmatie'), forma.STARI_AFIRMATIE);
  assert.deepStrictEqual(forma.STARI_AFIRMATIE, require('../nucleu/profil').STARI);
  assert.strictEqual(require('../nucleu/profil').CONTRACT, forma.VERSIUNE);
  // 1.10: afișarea; treptele din tipuri sunt cele din program (nucleu/afisare.js, singurul loc al valorilor)
  const AF = require('../nucleu/afisare');
  assert.deepStrictEqual(Object.keys(interfata('Afisare')), Object.keys(forma.AFISARE));
  assert.deepStrictEqual(Object.keys(interfata('AlegeriAfisare')), forma.ALEGERI_AFISARE);
  assert.deepStrictEqual(Object.keys(interfata('SchimbareAfisare')), forma.ALEGERI_AFISARE);
  assert.deepStrictEqual(Object.keys(AF.ALEGERI), forma.ALEGERI_AFISARE);
  assert.deepStrictEqual([uniune('TemaAfisare'), uniune('MarimeText'), uniune('RanduriAfisare')], [AF.ALEGERI.tema, AF.ALEGERI.marime, AF.ALEGERI.randuri]);
  // 1.4: schimbările modelului și prima pagină
  assert.deepStrictEqual(Object.keys(interfata('SchimbareModel')), Object.keys(forma.SCHIMBARE));
  // 1.6: propunerea și procesul la o dată; golul „nesigur”
  assert.deepStrictEqual(Object.keys(interfata('Propunere')), Object.keys(forma.PROPUNERE));
  assert.deepStrictEqual(Object.keys(interfata('ProcesLa')), Object.keys(forma.PROCES_LA));
  assert.deepStrictEqual(Object.keys(interfata('Propuneri')), ['contract', 'propuneri']);
  assert.deepStrictEqual(uniune('GravGol'), forma.PARTI.gol.grav);
  assert.deepStrictEqual(forma.PRIMA_PAGINA, require('../nucleu/setari').PRIMA_PAGINA);
  assert.deepStrictEqual(forma.GRUPURI, model.GRUPURI);
  // 1.2: rulările agenților
  assert.deepStrictEqual(Object.keys(interfata('Rulare')), Object.keys(forma.RULARE));
  assert.deepStrictEqual(uniune('RezultatRulare').sort(), [...forma.REZULTATE_RULARE].sort());
  assert.deepStrictEqual([...forma.REZULTATE_RULARE].sort(), [...require('../nucleu/ceas').REZULTATE].sort(), 'rezultatele rulărilor sunt ale ceasului');
  assert.deepStrictEqual(Object.keys(interfata('Raspuns')), ['element', 'atinse', 'sterse']);
  assert.deepStrictEqual(Object.keys(interfata('Actor')), ['ref', 'tip', 'id', 'nume', 'titlu', 'al']);

  // operațiile: aceeași listă, iar intrarea fiecăreia are aceleași câmpuri obligatorii și opționale
  assert.deepStrictEqual(Object.keys(interfata('Operatii')), Object.keys(forma.OPERATII));
  for (const [nume, op] of Object.entries(forma.OPERATII)) {
    const rand = new RegExp(`^  '${nume.replace('.', '\\.')}': \\{ intrare: (\\w+); raspuns: Raspuns<([\\w |]+)>(.*) \\};$`, 'm').exec(DTS);
    assert.ok(rand, `rândul operației „${nume}” din Operatii`);
    assert.strictEqual(rand[2], [].concat(op.tip).map(Mare).join(' | '), `${nume}: tipul elementului din răspuns`);
    for (const camp of Object.keys(op.inPlus || {})) assert.match(rand[3], new RegExp(`\\b${camp}:`), `${nume}: răspunsul are și „${camp}”`);
    if (!op.inPlus) assert.strictEqual(rand[3], '', `${nume}: răspunsul nu are nimic în plus`);
    const chei = interfata(rand[1]);
    assert.deepStrictEqual(Object.keys(chei).filter((k) => chei[k]).sort(), Object.keys(op.cere).sort(), `${nume}: câmpurile obligatorii (${rand[1]})`);
    assert.deepStrictEqual(Object.keys(chei).filter((k) => !chei[k]).sort(), Object.keys(op.poate).sort(), `${nume}: câmpurile opționale (${rand[1]})`);
  }
  assert.deepStrictEqual(c.operatii().map((o) => o.nume), Object.keys(forma.OPERATII));
  for (const o of c.operatii()) assert.ok(o.descriere.length > 10 && !o.descriere.includes('\n'), `${o.nume}: un rând de descriere`);
});

test('valorile închise din contract sunt cele din program; câmpurile taskului sunt contractul lui, întreg', () => {
  assert.deepStrictEqual(forma.STARI.proces, model.STARI_PROCES);
  assert.deepStrictEqual(forma.STARI.proiect, model.STARI_PROIECT);
  assert.deepStrictEqual(forma.STARI.livrabil, model.STARI_LIVRABIL);
  assert.deepStrictEqual(forma.STARI.observatie, jurnal.STARI);
  assert.deepStrictEqual(forma.STARI.caz, cazuri.STARI);
  assert.deepStrictEqual(forma.FELURI_DE_LUCRU, model.FELURI_DE_LUCRU);
  assert.deepStrictEqual(forma.DECLANSATOARE, model.DECLANSATOARE);
  assert.deepStrictEqual(forma.FELURI_OBSERVATIE, jurnal.FELURI);
  assert.deepStrictEqual(forma.URMARI, jurnal.URMARI);
  // taskul: toate cheile contractului lui, fără cele urcate în forma comună și fără amprentă, plus ce se calculează
  const comune = ['id', 'tip', 'titlu', 'stare', 'responsabil', 'versiune', 'amprenta'];
  // 1.26: `mutat_in` de pe disc e `mutatIn` în contract
  assert.deepStrictEqual(Object.keys(forma.CAMPURI.task).sort(), [...taskuri.CHEI.filter((k) => !comune.includes(k)).map((k) => (k === 'mutat_in' ? 'mutatIn' : k)), 'descriere', 'editataInAfara', 'felDeLucru', 'inlocuiri'].sort());
  // ce primește `task.modifica` e ce lasă programul schimbat: niciun câmp din listă nu e refuzat ca neschimbabil
  const loc = locGol();
  const T = taskuri.creeaza(loc, { titlu: 'De probă', responsabil: 'om:liviu' }, LIVIU);
  for (const camp of Object.keys(forma.OPERATII['task.modifica'].poate)) {
    try { taskuri.modifica(loc, T.id, { versiune: 1, [camp]: camp === 'descriere' ? '' : T[camp] }, LIVIU); } catch (e) { assert.doesNotMatch(e.message, /nu se schimbă așa/, camp); }
  }
  assert.throws(() => taskuri.modifica(loc, T.id, { versiune: 1, istoric: [] }, LIVIU), /nu se schimbă așa/);
});

// ---------- Instantaneul ----------

test('un loc gol dă un instantaneu valid, cu vederi goale', () => {
  const loc = locGol();
  const s = instantaneu(loc);
  assert.deepStrictEqual(forma.verificaInstantaneu(s), []);
  // 1.8: nivelul, socotit: o organizație goală e la 2; fără instalare (doar locul personal o are)
  assert.deepStrictEqual(s.loc, { id: 'yobi', nume: 'Yobi', fel: 'organizatie', limba: 'ro', repetitie: false, proba: false, nivel: { numar: 2, nume: 'Organizația' } });
  assert.strictEqual(s.instalare, null);
  assert.deepStrictEqual(s.om, { id: 'liviu', nume: 'Liviu', primaPagina: 'cerere', vedereProces: 'lista', agentPersonal: null, agentiPersonali: [], aplicatie: 'founderos' });
  assert.deepStrictEqual(s.elemente, [{ tip: 'organizatie', cheie: 'organizatie:yobi', id: 'yobi', titlu: 'Yobi', parinte: null, stare: null, responsabil: null, divizie: null, versiune: null, cale: null, campuri: {
    fel: 'organizatie', limba: 'ro',
    // 1.19: fără promisiune de valoare: un singur rând „de lămurit”, la organizație
    promisiune: null, goluri: [{ grav: 'lamurit', element: 'organizatie:yobi', parte: null, intrebare: 'Ce rezultat obține clientul de la „Yobi”? Organizația nu are încă promisiunea de valoare.' }],
  } }]);
  assert.deepStrictEqual(s.vederi, { operational: [], crestere: [], jurnal: [], roluri: [], taskurileMele: [], activitateaMea: [], inAfara: [] });
  assert.deepStrictEqual(s.erori, []);
  assert.deepStrictEqual(s.actori.map((a) => a.ref), ['om:liviu', 'om:madalina', 'om:luciana', 'asistent:liviu', 'asistent:madalina', 'asistent:luciana']);
  assert.match(s.la, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
  // nici măcar loc.yaml: tot un instantaneu valid, cu numele folderului
  const nimic = temp('founderos-contract-');
  const n = c.instantaneu(nimic, { om: 'ana' });
  assert.deepStrictEqual(forma.verificaInstantaneu(n), []);
  assert.deepStrictEqual([n.loc.id, n.loc.repetitie, n.om, n.elemente.length, n.actori], [path.basename(nimic), false, { id: 'ana', nume: 'ana', primaPagina: 'cerere', vedereProces: 'lista', agentPersonal: null, agentiPersonali: [], aplicatie: 'founderos' }, 1, []]);
  // spațiul personal și un loc de repetiție
  fs.writeFileSync(path.join(nimic, 'loc.yaml'), 'id: personal\nnume: "Liviu"\nfel: personal\nrepetitie: true\n');
  const p = c.instantaneu(nimic, { om: 'liviu' });
  assert.deepStrictEqual([p.loc, p.elemente[0].campuri.fel], [{ id: 'personal', nume: 'Liviu', fel: 'personal', limba: 'ro', repetitie: true, proba: false, nivel: { numar: 1, nume: 'Asistentul personal' } }, 'personal']);
});

test('1.7: `om.aplicatie` spune aplicația omului din membri.yaml: zona-de-lucru doar când rândul lui o scrie', () => {
  const loc = temp('founderos-contract-');
  fs.writeFileSync(path.join(loc, 'loc.yaml'), 'id: so\nnume: "SO"\nfel: organizatie\nlimba: ro\n');
  fs.writeFileSync(path.join(loc, 'membri.yaml'), 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n  - id: luciana\n    nume: Luciana\n    aplicatie: zona-de-lucru    # doar cazurile\n  - id: ana\n    nume: Ana\n    aplicatie: altceva\n');
  const al = (om) => c.instantaneu(loc, { om }).om.aplicatie;
  assert.deepStrictEqual(['liviu', 'luciana', 'ana', 'nimeni'].map(al), ['founderos', 'zona-de-lucru', 'founderos', 'founderos']);
  assert.deepStrictEqual(forma.verificaInstantaneu(c.instantaneu(loc, { om: 'luciana' })), []);
  const s = c.instantaneu(loc, { om: 'luciana' });
  assert.ok(forma.verificaInstantaneu({ ...s, om: { ...s.om, aplicatie: 'altceva' } }).some((x) => /om\.aplicatie/.test(x)), 'altă valoare nu e în contract');
});

test('un loc cu de toate: fiecare element are forma comună, părinții există sau sunt null, vederile trimit la chei existente', () => {
  const { loc, caz, t1, t2, inLivrabil, liber, obs, obs2, cazY, cazZ } = P();
  const s = instantaneu(loc);
  assert.deepStrictEqual(forma.verificaInstantaneu(s), []);
  assert.deepStrictEqual(s.erori, []);
  const E = pe(s);
  assert.strictEqual(E.size, s.elemente.length, 'cheile sunt unice');
  for (const e of s.elemente) {
    assert.deepStrictEqual(Object.keys(e), Object.keys(forma.COMUNE), e.cheie);
    assert.strictEqual(e.cheie, `${e.tip}:${e.id}`);
    assert.ok(e.parinte === null || E.has(e.parinte), `părintele lui ${e.cheie}`);
  }
  assert.deepStrictEqual([...new Set(s.elemente.map((e) => e.tip))].sort(), [...forma.TIPURI].sort(), 'povestea are toate tipurile');
  for (const [v, chei] of Object.entries(s.vederi)) for (const k of chei) assert.ok(E.has(k), `${v}: ${k}`);
  const parinte = (k) => E.get(k).parinte;

  // părinții: procesul are macroprocesul sau organizația; activitatea, subprocesul ei sau procesul; cazul, procesul
  assert.strictEqual(parinte('proces:ofertare'), 'macroproces:flux-de-valoare');
  assert.strictEqual(parinte('proces:facturare'), 'organizatie:yobi');
  assert.strictEqual(parinte('activitate:ofertare/redactare'), 'proces:ofertare');
  assert.strictEqual(parinte('subproces:ofertare/negociere'), 'proces:ofertare');
  assert.strictEqual(parinte('activitate:ofertare/recalculare'), 'subproces:ofertare/negociere');
  assert.strictEqual(parinte(caz.cheie), 'proces:ofertare');
  // proiectul are strategia; livrabilul, etapa lui; taskul, cazul sau livrabilul, ori nimic
  assert.strictEqual(parinte('proiect:implementare-crm'), 'strategie:digitalizare');
  assert.strictEqual(parinte('etapa:implementare-crm/analiza'), 'proiect:implementare-crm');
  assert.strictEqual(parinte('livrabil:implementare-crm/lista-campuri'), 'etapa:implementare-crm/analiza');
  assert.strictEqual(parinte(t1.cheie), caz.cheie);
  assert.strictEqual(parinte(inLivrabil.cheie), 'livrabil:implementare-crm/lista-campuri');
  assert.strictEqual(parinte(liber.cheie), null);
  assert.strictEqual(parinte(obs.cheie), null);
  for (const k of ['divizie:retail', 'macroproces:financiar', 'strategie:digitalizare', 'rol:vanzari', 'rol:contabil']) assert.strictEqual(parinte(k), 'organizatie:yobi', k);
  // ordinea de afișat a fraților: activitățile în ordinea procesului, subprocesul după activitatea lui `dupa`
  assert.deepStrictEqual(s.elemente.filter((e) => e.parinte === 'proces:ofertare' && e.tip !== 'caz').map((e) => e.id), ['ofertare/calcul-pret', 'ofertare/redactare', 'ofertare/trimitere', 'ofertare/negociere']);

  // divizia e câmp, nu părinte: a procesului, moștenită de activități, de caz și de taskurile lui
  for (const k of ['proces:ofertare', 'activitate:ofertare/redactare', 'subproces:ofertare/negociere', caz.cheie, t1.cheie]) assert.strictEqual(E.get(k).divizie, 'retail', k);
  for (const k of ['proces:facturare', 'proiect:implementare-crm', liber.cheie, 'divizie:retail']) assert.strictEqual(E.get(k).divizie, null, k);
  assert.strictEqual(E.get('divizie:retail').responsabil, 'om:madalina');

  // câmpurile pe tip
  // 1.23: fluxul, din ordinea scrisă (`procese:`); Financiar n-are listă, deci null
  assert.deepStrictEqual(E.get('macroproces:flux-de-valoare').campuri, { cod: 'MP01', scop: 'Procesele prin care organizația vinde și livrează.',
    // 2.43.1: Livrarea nu spune din ce pornește, deci pe săgeată e ce predă Ofertarea
    flux: { procese: ['proces:ofertare', 'proces:livrare'], deoparte: [], predari: [{ de: 'proces:ofertare', la: 'proces:livrare', obiect: { obiect: 'oferta', cheie: 'obiect:oferta', stare: 'trimisa', text: 'Ofertă (trimisă)' }, titlu: 'Ofertă' }], nepotriviri: [] } });
  assert.strictEqual(E.get('macroproces:financiar').campuri.flux, null);
  assert.deepStrictEqual(E.get('proces:ofertare'), {
    tip: 'proces', cheie: 'proces:ofertare', id: 'ofertare', titlu: 'Ofertare', parinte: 'macroproces:flux-de-valoare', stare: 'activ', responsabil: null, divizie: 'retail', versiune: null,
    cale: 'operational/procese/ofertare/proces.md',
    campuri: {
      rezultat: 'oferta trimisă clientului', declansator: { fel: 'om', text: 'pornit de om', cand: null, cadenta: null, fereastra: null, ore: null, ziua: null, deLa: null, subiectContine: null, verificaLa: null, casuta: null }, gazda: null,
      // 1.4: în baza, cu cazurile deschise (X; Y e anulat, Z închis)
      sistemDeLucru: { id: 'baza', nume: 'Zona de lucru', adresa: null }, grup: null, cazuriDeschise: 1,
      // 1.26: din toate cazurile: X deschis, Z închis (Y, anulat, nu se numără)
      cazuri: { deschise: 1, inchise: 1 },
      // 1.5: un proces scris înaintea diagramei: fără cei din afară, sfârșituri și faze; golul lui e „de lămurit”
      dinAfara: [], sfarsituri: [], faze: [],
      goluri: [{ grav: 'lamurit', element: 'subproces:ofertare/negociere', parte: 'rol', intrebare: 'Cine răspunde de subprocesul „clientul cere alt preț”?' }],
      // 1.27: ordinea benzilor, nescrisă încă (o scrie primul gest cu mouse-ul)
      declansatoare: [], proceseChemate: [], benzi: [],
      // 1.8: un proces pornit de om n-are rezultat automat și nici rulare următoare
      ultimulRezultat: null, urmatoareaRulare: null,
    },
  });
  assert.deepStrictEqual([E.get('proces:incasari').campuri.sistemDeLucru, E.get('proces:incasari').campuri.cazuriDeschise], [{ id: 'minicrm', nume: 'MiniCRM', adresa: 'https://r3.minicrm.example/pipeline/7' }, null]);
  assert.deepStrictEqual(E.get('subproces:ofertare/negociere').campuri, { cand: 'clientul cere alt preț', dupa: 'activitate:ofertare/trimitere', apoi: null, sfarsit: null, rezultat: null, eticheta: null });
  // 1.5: diagrama procesului, pe „Livrare”
  const L5 = E.get('proces:livrare').campuri;
  assert.deepStrictEqual([L5.dinAfara, L5.sfarsituri, L5.faze, L5.goluri], [
    [{ id: 'client', titlu: 'Clientul' }],
    [{ id: 'livrat', titlu: 'Livrat', fel: 'rezultat', proces: 'proces:facturare' }, { id: 'refuzat', titlu: 'Refuzat la livrare', fel: 'fara-rezultat', proces: null }],
    [{ id: 'expediere', titlu: 'Expediere', activitati: ['activitate:livrare/pregatire', 'activitate:livrare/predare'] }],
    [],
  ]);
  assert.deepStrictEqual(E.get('subproces:livrare/retur'), { ...E.get('subproces:livrare/retur'), responsabil: 'rol:vanzari', parinte: 'proces:livrare', campuri: { cand: 'clientul returnează marfa', dupa: null, apoi: 'activitate:livrare/pregatire', sfarsit: null, rezultat: 'marfa înapoi în depozit', eticheta: 'returnează' } });
  // subprocesul la care duce decizia stă după activitatea ei
  assert.deepStrictEqual(s.elemente.filter((e) => e.parinte === 'proces:livrare').map((e) => e.cheie), ['activitate:livrare/pregatire', 'activitate:livrare/predare', 'subproces:livrare/retur']);
  const predare = E.get('activitate:livrare/predare').campuri;
  assert.deepStrictEqual([predare.asteapta, predare.decizie], ['client', { intrebare: 'Clientul primește marfa?', ia: 'client', iaDinAfara: true, criteriu: null, iesiri: [
    { eticheta: 'primește', duce: 'mai-departe', subproces: null, sfarsit: null, proces: null, decizie: null, trimite: null, cheama: null },
    { eticheta: 'returnează', duce: 'subproces', subproces: 'subproces:livrare/retur', sfarsit: null, proces: null, decizie: null, trimite: null, cheama: null },
    { eticheta: 'refuză', duce: 'sfarsit', subproces: null, sfarsit: 'refuzat', proces: null, decizie: null, trimite: { cui: 'client', ce: 'Confirmarea anulării', obiect: null }, cheama: null },
  ] }]);
  assert.deepStrictEqual(E.get('activitate:livrare/pregatire').campuri.pasiProcedurii, [{ numar: 1, titlu: 'Cutia', text: 'Cea mai mică în care încape marfa.' }, { numar: 2, titlu: 'Factura', text: 'Tipărită, deasupra mărfii.' }]);
  assert.strictEqual(E.get('activitate:ofertare/redactare').campuri.decizie, null);
  const redactare = E.get('activitate:ofertare/redactare');
  assert.deepStrictEqual([redactare.titlu, redactare.responsabil, redactare.stare, redactare.cale], ['Redactarea ofertei', 'rol:vanzari', null, 'operational/procese/ofertare/activitati/redactare.md']);
  assert.deepStrictEqual(redactare.campuri, {
    rol: 'vanzari', felDeLucru: 'autonom', intrare: 'prețul calculat', rezultat: 'Ofertă (ciornă); în Drive', pasi: ['Ia prețul din taskul precedent', 'Completează șablonul de ofertă'], procedura: '', unelte: ['citeste-drive', 'scrie-drive'], citesteDinAfara: false, termenZile: null, asteapta: null, trimite: null, decizie: null, pasiProcedurii: [],
    // 1.19: obiectul predat, în starea lui, și criteriul de predare; textul rezultatului începe cu el
    intrari: [], rezultate: [{ obiect: 'oferta', cheie: 'obiect:oferta', stare: 'ciorna', text: 'Ofertă (ciornă)' }], criteriuPredare: 'prețul verificat, PDF-ul în Drive',
  });
  // 1.19 (metodologia 1.4, §3a): obiectele, la organizație, cu responsabilul socotit și activitățile care le fac și le primesc
  const oferta = E.get('obiect:oferta');
  assert.deepStrictEqual([oferta.parinte, oferta.titlu, oferta.cale, oferta.stare, oferta.versiune], ['organizatie:yobi', 'Ofertă', 'operational/obiecte/oferta.md', null, null]);
  // „Ofertare” n-are responsabil scris și nici macroprocesul lui: urcă la organizație (administratorul agenților)
  assert.strictEqual(oferta.responsabil, 'om:liviu');
  assert.deepStrictEqual(oferta.campuri, {
    alteNume: ['propunere', 'quote'], text: 'Prețul și condițiile propuse unui client pentru o cerere a lui.',
    stari: [{ id: 'ciorna', titlu: 'ciornă', criteriu: 'prețul e calculat, documentul nu e trimis' }, { id: 'trimisa', titlu: 'trimisă', criteriu: 'a plecat la client, pe email' }],
    unde: 'Drive, dosarul Oferte', repere: ['cunoastere/politica-comerciala.md'],
    fac: [{ activitate: 'activitate:ofertare/redactare', stare: 'ciorna' }, { activitate: 'activitate:ofertare/trimitere', stare: 'trimisa' }],
    primesc: [{ activitate: 'activitate:ofertare/trimitere', stare: 'ciorna' }],
  });
  // promisiunea de valoare și golurile organizației: „lead” nu-l face nicio activitate
  const Org = E.get('organizatie:yobi').campuri;
  assert.deepStrictEqual(Org.promisiune, {
    promisiunea: 'Hotelurile primesc lenjeria potrivită la timp, fără să se mai gândească la ea.', responsabil: 'om:liviu', revizuire: 'anual',
    profiluri: [{ cui: 'hoteluri de 3–4 stele', nevoia: 'lenjerie curată la fiecare schimb', produsul: 'lenjerie la comandă', unicitatea: 'livrare în 48 de ore', beneficiul: 'nicio cameră neocupată din lipsă de lenjerie' }],
    text: 'Scrisă la onboarding, cu asistentul de sistem.', cale: 'promisiune.md',
  });
  assert.deepStrictEqual(Org.goluri, [{ grav: 'lamurit', element: 'obiect:lead', parte: 'obiect', intrebare: 'Ce activitate face „Lead”? Nu e încă rezultatul niciunei activități.' }]);
  assert.deepStrictEqual(['calcul-pret', 'trimitere'].map((a) => E.get(`activitate:ofertare/${a}`).campuri.felDeLucru), ['asistat', 'manual']);
  assert.strictEqual(E.get('activitate:ofertare/calcul-pret').campuri.procedura, 'Prețul se calculează „la cheie”, cu transport.');

  const C = E.get(caz.cheie);
  assert.deepStrictEqual([C.titlu, C.stare, C.responsabil, C.versiune], ['Ofertă client X', 'deschis', null, null]);
  assert.deepStrictEqual({ ...C.campuri, deschisLa: null }, { proces: 'ofertare', declansator: 'om', deschisDe: 'om:madalina', deschisLa: null, pornitPrin: null, chemate: [], chematDin: null, inchisLa: null, rezultat: null, subprocese: [], taskuri: [t1.cheie, t2.cheie], context: 'Clientul X cere 200 de bucăți până la sfârșitul lunii.', fisiere: [], sfarsit: null, trimisIn: null, dinCaz: null, continuaIn: null, inAfara: null, sfarsitAles: null, faraStafeta: false });
  assert.deepStrictEqual([E.get(cazY.element.cheie).stare, E.get(cazZ.element.cheie).stare, E.get(cazZ.element.cheie).campuri.rezultat], ['anulat', 'inchis', 'Oferta s-a dat la telefon.']);

  const proiect = E.get('proiect:implementare-crm');
  assert.deepStrictEqual([proiect.stare, proiect.responsabil], ['activ', 'om:liviu']);
  assert.deepStrictEqual({ ...proiect.campuri, inceput: null }, { obiectiv: 'Un singur loc pentru clienți și oferte.', inceput: null, conditiiFinalizare: 'CRM-ul e folosit de vânzări trei săptămâni la rând', inchisLa: null, decizie: null, inlocuiri: [],
    // 1.17: un proiect făcut de om n-are nimic din lucrul pregătit
    termen: null, pregatit: null, din: null, revine: null, lasat: null, razgandire: false, alegeri: [] });
  // 1.17: proiectul pregătit al poveștii: propus, cu vorbele Mădălinei, livrabilul și taskurile propuse, un task scos
  const pp = E.get('proiect:oferta-pentru-hotelul-central');
  assert.deepStrictEqual([pp.stare, pp.campuri.termen, pp.campuri.pregatit.de, pp.campuri.pregatit.din, pp.campuri.din, pp.campuri.razgandire], ['propus', '2026-12-20', 'rol:vanzari', 'chat', 'Am promis Hotelului Central oferta pentru lenjerii până pe 20 decembrie.', false]);
  assert.deepStrictEqual(pp.campuri.alegeri.map((a) => [a.gest, a.de, a.text]).sort(), [['corecteaza', 'om:liviu', 'Corectat termenul: 15 dec. → 16 dec.'], ['scoate', 'om:liviu', 'Scos din propunere']]);
  assert.deepStrictEqual(E.get('livrabil:oferta-pentru-hotelul-central/devizul').stare, 'propus');
  assert.deepStrictEqual(s.elemente.filter((e) => e.tip === 'task' && e.campuri.proiect === 'oferta-pentru-hotelul-central').map((e) => e.stare).sort(), ['anulata', 'propus']);
  const livrabil = E.get('livrabil:implementare-crm/lista-campuri');
  assert.deepStrictEqual([livrabil.titlu, livrabil.stare, livrabil.responsabil, livrabil.cale], ['Lista câmpurilor din CRM', 'in_lucru', 'om:madalina', 'crestere/proiecte/implementare-crm/livrabile/lista-campuri.md']);
  assert.deepStrictEqual(livrabil.campuri, { termen: '2026-11-20', criteriiAcceptare: 'aprobată de Liviu', pasi: ['Adună câmpurile din ofertele vechi', 'Trimite lista la aprobat'], text: '', inlocuiri: [] });
  assert.strictEqual(E.get('livrabil:implementare-crm/import').responsabil, 'om:liviu', 'fără responsabil spus, e al responsabilului de proiect');
  assert.deepStrictEqual(E.get('etapa:implementare-crm/implementare'), { tip: 'etapa', cheie: 'etapa:implementare-crm/implementare', id: 'implementare-crm/implementare', titlu: 'implementare', parinte: 'proiect:implementare-crm', stare: null, responsabil: null, divizie: null, versiune: null, cale: null, campuri: {} });

  // taskul: contractul lui, întreg, cu legăturile și felul de lucru dedus din responsabil
  const T1 = E.get(t1.cheie);
  assert.deepStrictEqual([T1.titlu, T1.stare, T1.responsabil, T1.versiune, T1.cale], ['Calculul prețului: Ofertă client X', 'incheiata', 'om:madalina', 6, `taskuri/${t1.id.slice(2, 6)}/${t1.id}.md`]);
  assert.deepStrictEqual([T1.campuri.contract, T1.campuri.caz, T1.campuri.activitate, T1.campuri.proiect, T1.campuri.livrabil, T1.campuri.felDeLucru, T1.campuri.rezultat], ['task-v1', caz.id, 'calcul-pret', null, null, 'om', 'reusita']);
  assert.deepStrictEqual(T1.campuri.pasi.map((p) => [p.text, p.gata]), [['Ia cererea clientului', true], ['Caută în lista de prețuri', false], ['Scrie prețul în task', false], ['Verifică discountul de volum', false]]);
  assert.deepStrictEqual(T1.campuri.comentarii.map((k) => [k.de, k.text, k.mentiuni]), [['om:liviu', 'Prețul de listă e cel din octombrie.', ['om:madalina']]]);
  assert.deepStrictEqual(T1.campuri.contributii.map((k) => [k.actor, k.rezumat, k.stare]), [['rol:vanzari', 'Am calculat prețul pe trei variante de volum.', 'gata']]);
  assert.deepStrictEqual(T1.campuri.istoric.map((x) => x.tip), ['creare', 'pas', 'pas', 'comentariu', 'contributie', 'incheiere']);
  const T2 = E.get(t2.cheie);
  assert.deepStrictEqual([T2.titlu, T2.stare, T2.responsabil, T2.campuri.felDeLucru, T2.campuri.activitate], ['Redactarea ofertei: Ofertă client X', 'de_facut', 'rol:vanzari', 'autonom', 'redactare']);
  assert.match(T2.campuri.descriere, /Preț: 1\.200 lei pe bucată/, 'taskul următor primește rezultatul celui dinainte');
  assert.deepStrictEqual([E.get(inLivrabil.cheie).campuri.proiect, E.get(inLivrabil.cheie).campuri.livrabil, E.get(inLivrabil.cheie).campuri.caz], ['implementare-crm', 'lista-campuri', null]);
  assert.deepStrictEqual([E.get(liber.cheie).stare, E.get(liber.cheie).campuri.prioritate, E.get(liber.cheie).versiune], ['in_lucru', 'ridicata', 2]);

  // observația: felul, despre ce (cheia elementului), urmarea; titlul e subiectul dat (raportul 30a), altfel începutul textului
  const O = E.get(obs.cheie);
  assert.strictEqual(O.campuri.subiect, 'Preț lipsă');
  assert.strictEqual(E.get(obs2.cheie).campuri.subiect, null);
  assert.ok(!E.get(obs2.cheie).titlu.includes('-'), 'fără subiect, titlul e începutul textului, nu id-ul');
  assert.deepStrictEqual([O.titlu, O.stare, O.responsabil, O.cale], ['Preț lipsă', 'inchisa', null, `jurnal-operational/${obs.id.slice(0, 4)}/${obs.id}.md`]);
  assert.deepStrictEqual([O.campuri.de, O.campuri.despre, O.campuri.fel, O.campuri.urmare, O.campuri.legatura, O.campuri.analizataDe, O.campuri.inchisaDe], ['rol:vanzari', 'proces:ofertare', 'blocaj', 'proiect', 'implementare-crm', 'om:liviu', 'om:liviu']);
  assert.ok(E.has(O.campuri.despre) && E.has(E.get(obs2.cheie).campuri.despre), '„despre” e cheia unui element');
  assert.deepStrictEqual([E.get(obs2.cheie).stare, E.get(obs2.cheie).campuri.fel, E.get(obs2.cheie).campuri.urmare], ['noua', 'problema', null]);

  // rolurile: cu agent și fără
  assert.deepStrictEqual(E.get('rol:vanzari'), {
    tip: 'rol', cheie: 'rol:vanzari', id: 'vanzari', titlu: 'Vera', parinte: 'organizatie:yobi', stare: 'pornit', responsabil: 'om:madalina', divizie: null, versiune: null, cale: 'roluri/vanzari/fisa.md',
    campuri: {
      personaj: 'Vera', raspundeLa: [], gen: null, imagine: null, functie: 'Vânzări', seOcupaDe: 'ofertele, prețurile, relația cu clienții', titular: 'madalina', titulari: ['madalina'], pachet: null, areAgent: true, gazda: null, mandat: { faceSingur: ['citeste', 'cauta', 'redacteaza-ciorne'], intreabaOmul: ['trimite-in-afara'], nuFace: ['semneaza-in-numele-organizatiei'] }, text: '# Vânzări',
      // 1.21: fără `model:` în fișă și în loc.yaml, rulează singur pe „cel ieftin” al programului
      modelRulare: { model: 'sonnet', nume: 'Sonnet', din: 'program' },
      // 1.8: fișa nu cere unelte și nu are onboarding; caietul e gol; nicio rulare și nicio sesiune luna aceasta
      unelte: [], onboarding: null, onboardingPasi: null, caiet: { numar: null, note: [] }, cost: { luna: LUNA, total: null, faraCost: 0, rulari: { numar: 0, cost: null }, sesiuni: { numar: 0, cost: null } },
      // 1.12: memoria agentului, goală: treapta „medie”, cu marginile ei; fără Git, nicio copie de spus
      memorie: {
        treapta: 'medie', margini: { peDeRost: 20, teme: 12 }, peDeRost: 0, teme: 0, noteInTeme: 0, noteleZilei: 0, istoric: 0,
        despre: { fel: 'organizatie', peScurt: false, preferinte: 0, aflat: 0, randuri: 0 }, carti: 0, cartiVechi: 0, semne: 0, deReverificat: 0,
        somn: { ultima: null, noptiFara: null, ultimaNoapte: null }, copie: null,
      },
    },
  });
  const contabil = E.get('rol:contabil');
  assert.deepStrictEqual([contabil.titlu, contabil.stare, contabil.responsabil], ['Contabilitate', 'pornit', 'om:luciana']);
  assert.deepStrictEqual(contabil.campuri, {
    personaj: null, raspundeLa: [], gen: null, imagine: null, functie: 'Contabilitate', seOcupaDe: 'facturile și plățile', titular: 'luciana', titulari: ['luciana'], pachet: null, areAgent: false, gazda: null, mandat: { faceSingur: [], intreabaOmul: [], nuFace: [] }, text: '',
    // 1.21: fără agent, niciun model
    modelRulare: null,
    unelte: [], onboarding: null, onboardingPasi: null, caiet: { numar: null, note: [] }, cost: { luna: LUNA, total: null, faraCost: 0, rulari: { numar: 0, cost: null }, sesiuni: { numar: 0, cost: null } },
    // 1.12: un rol fără agent nu are memorie
    memorie: null,
  });

  // vederile: rădăcinile fiecăreia, în ordinea de afișat
  assert.deepStrictEqual(s.vederi.operational, ['macroproces:flux-de-valoare', 'macroproces:financiar', 'proces:facturare']);
  assert.deepStrictEqual(s.vederi.crestere, ['strategie:clienti-fideli', 'strategie:digitalizare']);
  assert.deepStrictEqual([...s.vederi.jurnal].sort(), [obs.cheie, obs2.cheie].sort());
  assert.deepStrictEqual(s.vederi.roluri, ['rol:contabil', 'rol:vanzari']);
  assert.deepStrictEqual(s.vederi.taskurileMele, [liber.cheie], 'taskurile deschise ale omului de la calculator');
  // taskurile altui om: întâi termenul cel mai apropiat; cel închis și cel al rolului nu intră
  const ale = (om) => instantaneu(loc, { om }).vederi.taskurileMele;
  assert.deepStrictEqual([...ale('madalina')].sort(), [inLivrabil.cheie, cazZ.task.cheie].sort(), 'fără taskul încheiat și fără cel al rolului');
  const termene = ale('madalina').map((k) => E.get(k).campuri.termen);
  assert.deepStrictEqual(termene, [...termene].sort());
  assert.deepStrictEqual(ale('luciana'), []);

  // actorii: oamenii locului, rolurile, asistenții; orice responsabil se găsește între ei
  const actori = new Map(s.actori.map((a) => [a.ref, a]));
  assert.deepStrictEqual(actori.get('om:madalina'), { ref: 'om:madalina', tip: 'om', id: 'madalina', nume: 'Mădălina', titlu: null, al: null });
  assert.deepStrictEqual(actori.get('rol:vanzari'), { ref: 'rol:vanzari', tip: 'rol', id: 'vanzari', nume: 'Vera', titlu: 'Vânzări', al: null });
  assert.deepStrictEqual(actori.get('asistent:liviu'), { ref: 'asistent:liviu', tip: 'asistent', id: 'liviu', nume: 'Asistentul personal · Liviu', titlu: 'Asistent personal', al: 'liviu' });
  for (const e of s.elemente) assert.ok(e.responsabil === null || actori.has(e.responsabil), `${e.cheie}: ${e.responsabil}`);
});

test('un arbore parțial e valid: trimiterile care nu duc nicăieri nu se inventează, iar ce nu se poate citi ajunge la erori', () => {
  const loc = yobi();
  scrie(loc, {
    // un proces cu macroproces și divizie care nu există și cu o activitate fără fișier
    'operational/procese/receptie/proces.md': '---\nid: receptie\ntitlu: "Recepție"\nmacroproces: logistica\ndivizie: depozit\nactivitati: [verificare, lipsa]\n---\n',
    'operational/procese/receptie/activitati/verificare.md': '---\nid: verificare\ntitlu: "Verificarea mărfii"\nrol: magazie\n---\n',
    // un proiect fără strategie și fără etape numite, cu un livrabil care își numește etapa
    'crestere/proiecte/depozit-nou/proiect.md': '---\ntip: proiect\nid: depozit-nou\ntitlu: "Depozit nou"\nresponsabil: om:ion\nstare: activ\n---\n',
    'crestere/proiecte/depozit-nou/livrabile/plan.md': '---\ntip: livrabil\nid: plan\ntitlu: "Planul"\netapa: proiectare\nstare: de_facut\n---\n',
    'taskuri/2026/t-20261111-stricat1.md': 'nu e un task\n',
    'jurnal-operational/2026/2026-11-01-stricata.md': '---\ntip: altceva\n---\n',
    'operational/cazuri/2026/ofertare-2026-11-01.md': '---\ntip: caz\nid: altul\n---\n',
  });
  // un task al unui caz și al unui proiect care nu mai există: legate cât au existat, apoi părinții șterși de mână
  require('./parinti')(loc);
  const orfan = taskuri.creeaza(loc, { titlu: 'Rămas fără caz', responsabil: 'om:liviu', caz: 'ofertare-20261112-ab12cd34', activitate: 'redactare' }, LIVIU);
  const faraProiect = taskuri.creeaza(loc, { titlu: 'Rămas fără proiect', responsabil: 'rol:magazie', proiect: 'implementare-crm', livrabil: 'configurare' }, LIVIU);
  for (const d of ['operational/procese/ofertare', 'operational/cazuri/2026/ofertare-20261112-ab12cd34.md', 'operational/cazuri/2026/raport-lunar-2026-12-01.md', 'operational/cazuri/2026/facturi-2026-12-01t09.md', 'crestere/proiecte/implementare-crm', 'crestere/proiecte/site-nou']) fs.rmSync(path.join(loc, d), { recursive: true, force: true });
  const s = instantaneu(loc);
  assert.deepStrictEqual(forma.verificaInstantaneu(s), []);
  const E = pe(s);
  assert.deepStrictEqual([E.get('proces:receptie').parinte, E.get('proces:receptie').divizie], ['organizatie:yobi', null]);
  assert.deepStrictEqual(s.elemente.filter((e) => e.parinte === 'proces:receptie').map((e) => e.cheie), ['activitate:receptie/verificare']);
  assert.deepStrictEqual([E.get('proiect:depozit-nou').parinte, E.get('livrabil:depozit-nou/plan').parinte, E.get('etapa:depozit-nou/proiectare').parinte], ['organizatie:yobi', 'etapa:depozit-nou/proiectare', 'proiect:depozit-nou']);
  assert.deepStrictEqual([E.get(`task:${orfan.id}`).parinte, E.get(`task:${orfan.id}`).campuri.caz, E.get(`task:${faraProiect.id}`).parinte], [null, 'ofertare-20261112-ab12cd34', null]);
  assert.ok(s.vederi.operational.includes('proces:receptie') && s.vederi.crestere.includes('proiect:depozit-nou'));
  // un responsabil care nu e om sau rol al locului rămâne de arătat
  const actori = new Map(s.actori.map((a) => [a.ref, a]));
  assert.deepStrictEqual(actori.get('om:ion'), { ref: 'om:ion', tip: 'om', id: 'ion', nume: 'ion', titlu: null, al: null });
  assert.ok(actori.has('rol:magazie'));
  // erorile: fișierele ilizibile și ce ar face programul să greșească, cu calea lor
  const erori = new Map(s.erori.map((x) => [x.cale, x.mesaj]));
  for (const cale of ['taskuri/2026/t-20261111-stricat1.md', 'jurnal-operational/2026/2026-11-01-stricata.md', 'operational/cazuri/2026/ofertare-2026-11-01.md']) assert.ok(erori.has(cale), `${cale} e la erori`);
  const mesaje = s.erori.map((x) => `${x.cale}: ${x.mesaj}`).join('\n');
  assert.match(mesaje, /receptie\/proces\.md: macroprocesul „logistica” nu există/);
  assert.match(mesaje, /receptie\/proces\.md: activitatea „lipsa” nu are fișier/);
  assert.match(mesaje, /receptie\/activitati\/verificare\.md: rolul „magazie” nu are fișă/);
  for (const x of s.erori) assert.deepStrictEqual(Object.keys(x), ['cale', 'mesaj']);
});

test('implicit intră ce e deschis și ce s-a închis în ultimele 30 de zile, cu părinții lor; --inchise și --tot schimbă asta', () => {
  const { loc, caz, t1, t2, obs, obs2, cazY, cazZ, liber } = P();
  const chei = (optiuni) => { const s = instantaneu(loc, optiuni); assert.deepStrictEqual(forma.verificaInstantaneu(s), []); return s; };
  const inchise = [t1.cheie, obs.cheie, cazY.element.cheie, cazY.task.cheie];
  // azi: tot ce s-a închis e proaspăt
  const azi = pe(chei());
  for (const k of [...inchise, cazZ.element.cheie, t2.cheie, liber.cheie]) assert.ok(azi.has(k), k);
  // peste 40 de zile: ce s-a închis a ieșit, ce e deschis a rămas
  const peste40 = new Date(Date.now() + 40 * ZI);
  const tarziu = chei({ acum: peste40 });
  const T = pe(tarziu);
  for (const k of inchise) assert.ok(!T.has(k), `${k} a ieșit`);
  for (const k of [caz.cheie, t2.cheie, liber.cheie, obs2.cheie, 'proiect:implementare-crm', 'proces:ofertare', 'rol:vanzari']) assert.ok(T.has(k), `${k} a rămas`);
  // un caz închis de mult rămâne cât are un task deschis: părintele unui element e mereu în instantaneu
  assert.ok(T.has(cazZ.element.cheie) && T.has(cazZ.task.cheie));
  assert.deepStrictEqual(T.get(caz.cheie).campuri.taskuri, [t2.cheie], 'cazul își arată doar taskurile din instantaneu');
  assert.ok(!tarziu.vederi.jurnal.includes(obs.cheie) && tarziu.vederi.jurnal.includes(obs2.cheie));
  // cu mai multe zile sau cu tot, se întorc
  for (const optiuni of [{ acum: peste40, inchise: 60 }, { acum: peste40, tot: true }]) {
    const s = pe(chei(optiuni));
    for (const k of inchise) assert.ok(s.has(k), `${k}, cu ${JSON.stringify(Object.keys(optiuni))}`);
  }
  const fara = pe(chei({ acum: new Date(Date.now() + 5000), inchise: 0 }));
  for (const k of inchise) assert.ok(!fara.has(k), `${k}, cu 0 zile`);
  assert.strictEqual(pe(chei({ tot: true })).size, azi.size);
  // un livrabil acceptat de mult iese și el; etapa lui rămâne
  const altul = poveste().loc;
  bine(executa(altul, 'livrabil.modifica', { id: 'implementare-crm/import', stare: 'acceptat' }, LIVIU), 'acceptarea');
  assert.ok(pe(instantaneu(altul)).has('livrabil:implementare-crm/import'));
  const dupa = pe(instantaneu(altul, { acum: peste40 }));
  assert.ok(!dupa.has('livrabil:implementare-crm/import') && dupa.has('etapa:implementare-crm/implementare') && dupa.has('livrabil:implementare-crm/lista-campuri'));
  // un task din coș (adus din v1) intră doar când se cere tot și nu e niciodată între „taskurile mele”
  const aruncat = taskuri.creeaza(altul, { titlu: 'Aruncat la coș', responsabil: 'om:liviu' }, LIVIU);
  const fisier = path.join(altul, aruncat.cale);
  fs.writeFileSync(fisier, fs.readFileSync(fisier, 'utf8').replace(/^cos: null$/m, 'cos: { la: "2026-11-01T10:00:00Z", de: "om:liviu" }'));
  assert.deepStrictEqual([pe(instantaneu(altul)).has(`task:${aruncat.id}`), pe(instantaneu(altul, { tot: true })).has(`task:${aruncat.id}`)], [false, true]);
  assert.ok(!instantaneu(altul, { tot: true }).vederi.taskurileMele.includes(`task:${aruncat.id}`));
  assert.deepStrictEqual(forma.verificaInstantaneu(instantaneu(altul, { tot: true })), []);
  assert.throws(() => instantaneu(loc, { inchise: -1 }), (e) => e.cod === 'validare');
});

// ---------- Operațiile ----------

test('fiecare operație din listă merge pe drumul bun și răspunde cu elementele atinse, în forma contractului', () => {
  const { loc, operatii, caz, t1, t2, inLivrabil, liber, obs, cazY, cazZ } = P();
  assert.deepStrictEqual(Object.keys(operatii).sort(), Object.keys(forma.OPERATII).sort(), 'povestea trece prin toate operațiile');
  for (const [nume, { intrare, raspuns }] of Object.entries(operatii)) {
    assert.strictEqual(forma.verificaIntrare(nume, intrare), null, nume);
    assert.deepStrictEqual(forma.verificaRaspuns(nume, raspuns), [], nume);
  }
  const r = (nume) => operatii[nume].raspuns;
  const atinse = (nume) => r(nume).atinse.map((e) => e.cheie);
  // 1.26: taskul mutat rămâne în locul personal, anulat, cu „Mutat în Delta.” și taskul nou de acolo
  const mutat = r('task.muta').element;
  assert.deepStrictEqual([mutat.stare, mutat.campuri.explicatie, mutat.campuri.mutatIn.loc], ['anulata', 'Mutat în Delta.', 'delta']);
  assert.match(mutat.campuri.mutatIn.task, /^t-\d{8}-[a-z0-9]{8}$/);

  // deschiderea cazului aduce și taskul primei activități, cu pașii ei drept checklist
  // 1.4: și procesul, al cărui număr de cazuri deschise crește
  assert.deepStrictEqual([r('caz.deschide').element.cheie, r('caz.deschide').task.cheie, atinse('caz.deschide'), r('caz.deschide').sterse], [caz.cheie, t1.cheie, ['proces:ofertare', t1.cheie], []]);
  assert.deepStrictEqual([t1.responsabil, t1.versiune, t1.campuri.felDeLucru, t1.campuri.pasi.length, t1.campuri.creataDe], ['om:madalina', 1, 'om', 3, 'om:madalina']);
  assert.deepStrictEqual(r('caz.deschide').element.campuri.taskuri, [t1.cheie]);
  // operațiile taskului întorc taskul la versiunea nouă
  assert.deepStrictEqual(['task.bifeaza', 'task.pas', 'task.comenteaza', 'task.contribuie', 'task.incheie'].map((n) => [r(n).element.cheie, r(n).element.versiune, atinse(n).length > 0]),
    [[t1.cheie, 2, false], [t1.cheie, 3, false], [t1.cheie, 4, false], [t1.cheie, 5, false], [t1.cheie, 6, true]]);
  assert.deepStrictEqual(r('task.bifeaza').element.campuri.pasi[0].bifatDe, 'om:madalina');
  assert.strictEqual(r('task.contribuie').element.campuri.contributii[0].executie.sesiune, 'sesiune-1');
  // încheierea taskului unui caz întoarce și taskul următor și dacă s-a închis cazul
  assert.deepStrictEqual([r('task.incheie').element.stare, r('task.incheie').urmator.cheie, r('task.incheie').cazInchis], ['incheiata', t2.cheie, false]);
  assert.deepStrictEqual(atinse('task.incheie'), [caz.cheie, t2.cheie], 'cazul (cu taskul nou în listă) și taskul următor');
  assert.deepStrictEqual(r('task.incheie').atinse[0].campuri.taskuri, [t1.cheie, t2.cheie]);
  // proiectul nou vine cu etapele lui; livrabilul, sub etapa lui
  assert.deepStrictEqual([r('proiect.creeaza').element.cheie, atinse('proiect.creeaza')], ['proiect:implementare-crm', ['etapa:implementare-crm/analiza', 'etapa:implementare-crm/implementare']]);
  assert.deepStrictEqual([r('livrabil.creeaza').element.cheie, r('livrabil.creeaza').element.parinte, r('livrabil.creeaza').element.stare, atinse('livrabil.creeaza')], ['livrabil:implementare-crm/lista-campuri', 'etapa:implementare-crm/analiza', 'de_facut', []]);
  assert.deepStrictEqual([r('livrabil.modifica').element.stare, r('proiect.modifica').element.campuri.conditiiFinalizare], ['in_lucru', 'CRM-ul e folosit de vânzări trei săptămâni la rând']);
  assert.deepStrictEqual([r('task.creeaza').element.cheie, r('task.creeaza').element.parinte, r('task.modifica').element.cheie, r('task.modifica').element.versiune], [inLivrabil.cheie, 'livrabil:implementare-crm/lista-campuri', liber.cheie, 2]);
  assert.deepStrictEqual(['observatie.adauga', 'observatie.analizeaza', 'observatie.inchide'].map((n) => [r(n).element.cheie, r(n).element.stare]), [[obs.cheie, 'noua'], [obs.cheie, 'analizata'], [obs.cheie, 'inchisa']]);
  // anularea unui caz își anulează și taskurile deschise; închiderea de către om le lasă
  assert.deepStrictEqual([r('caz.anuleaza').element.stare, r('caz.anuleaza').element.campuri.rezultat, r('caz.anuleaza').atinse.map((e) => [e.cheie, e.stare])], ['anulat', 'Clientul a renunțat.', [['proces:ofertare', 'activ'], [cazY.task.cheie, 'anulata']]]);
  assert.deepStrictEqual([r('caz.inchide').element.cheie, r('caz.inchide').element.stare, atinse('caz.inchide')], [cazZ.element.cheie, 'inchis', ['proces:ofertare']]);
  // 1.4: strategia și etapa
  assert.deepStrictEqual([r('strategie.creeaza').element.cheie, r('strategie.creeaza').element.versiune, r('strategie.creeaza').element.campuri.descriere], ['strategie:clienti-fideli', 1, 'Comenzi repetate de la aceiași clienți.']);
  assert.deepStrictEqual([r('strategie.modifica').element.versiune, r('strategie.modifica').element.campuri.descriere], [2, 'Mai puțină hârtie, mai puține drumuri, totul în CRM.']);
  // 1.15: elementele strategiei, pe element și în câmpuri; direcția și „De ce” stau în corp, ca secțiuni
  const st = r('strategie.modifica').element;
  assert.deepStrictEqual([st.stare, st.responsabil], ['activa', 'om:liviu']);
  assert.deepStrictEqual([st.campuri.directia, st.campuri.deCe, st.campuri.tinta, st.campuri.orizont, st.campuri.revizuire],
    ['Vânzările lucrează doar în CRM; nu mai ținem evidențe în tabele.', 'Ofertarea durează 12 ore pe săptămână, mai ales din copiat date.', 'sub 5', '2027-06-30', 'trimestrial']);
  assert.deepStrictEqual([r('strategie.creeaza').element.stare, r('strategie.creeaza').element.campuri.directia, r('strategie.creeaza').element.campuri.obiectiv], ['activa', '', null]);
  assert.deepStrictEqual([r('etapa.adauga').element.cheie, r('etapa.adauga').element.titlu, atinse('etapa.adauga')], ['etapa:implementare-crm/instruire', 'Instruirea echipei', ['proiect:implementare-crm']]);
  assert.deepStrictEqual([r('etapa.modifica').element.cheie, r('etapa.modifica').element.titlu, atinse('etapa.modifica')], ['etapa:implementare-crm/analiza', 'Analiza nevoilor', ['proiect:implementare-crm']]);
  // ce întoarce o operație e ce arată apoi instantaneul
  const E = pe(instantaneu(loc, { tot: true }));
  // (proiectul s-a schimbat după `proiect.modifica`, prin etapele lui: se vede la `etapa.*`)
  for (const n of ['caz.inchide', 'caz.anuleaza', 'observatie.inchide', 'task.modifica', 'livrabil.modifica', 'strategie.modifica', 'etapa.modifica']) assert.deepStrictEqual(r(n).element, E.get(r(n).element.cheie), n);
  assert.deepStrictEqual(r('etapa.modifica').atinse[0], E.get('proiect:implementare-crm'));
});

test('ștafeta până la capăt: ultimul task încheiat închide cazul; un subproces cerut intră în șir; o etapă scoasă apare la „sterse”', () => {
  const loc = yobi();
  const caz = bine(executa(loc, 'caz.deschide', { proces: 'facturare', titlu: 'Factura pe octombrie' }, LIVIU), 'deschiderea');
  // rolul fără agent: taskul e al titularului
  assert.deepStrictEqual([caz.task.responsabil, caz.task.campuri.felDeLucru], ['om:luciana', 'om']);
  const gata = bine(executa(loc, 'task.incheie', { id: caz.task.id, versiune: 1, rezultat: 'reusita', explicatie: 'Factura 112, trimisă.' }, { de: 'om:luciana' }), 'încheierea');
  assert.deepStrictEqual([gata.urmator, gata.cazInchis, gata.atinse.map((e) => [e.cheie, e.stare, e.campuri.rezultat])], [null, true, [['proces:facturare', 'activ', 'factura emisă'], [caz.element.cheie, 'inchis', 'Factura 112, trimisă.']]]);
  assert.deepStrictEqual(forma.verificaRaspuns('task.incheie', gata), []);
  // aceeași încheiere, reluată: același răspuns, nimic atins
  const reluata = bine(executa(loc, 'task.incheie', { id: caz.task.id, versiune: 2, rezultat: 'reusita', explicatie: 'Factura 112, trimisă.' }, { de: 'om:luciana' }), 'reluarea');
  assert.deepStrictEqual([reluata.element, reluata.urmator, reluata.cazInchis, reluata.atinse], [gata.element, null, true, []]);
  // o încheiere fără succes nu duce cazul mai departe
  const altul = bine(executa(loc, 'caz.deschide', { proces: 'ofertare', titlu: 'Ofertă client W' }, MADALINA), 'al doilea caz');
  const esuat = bine(executa(loc, 'task.incheie', { id: altul.task.id, versiune: 1, rezultat: 'nereusita', explicatie: 'Clientul nu a mai răspuns.' }, MADALINA), 'nereușita');
  assert.deepStrictEqual([esuat.element.stare, esuat.element.campuri.rezultat, esuat.urmator, esuat.cazInchis, esuat.atinse], ['incheiata', 'nereusita', null, false, []]);

  // subprocesul: îl cere cine închide taskul dinaintea lui
  const cu = bine(executa(loc, 'caz.deschide', { proces: 'ofertare', titlu: 'Ofertă client V' }, MADALINA), 'al treilea caz');
  let T = cu.task;
  for (const activitate of ['redactare', 'trimitere']) {
    T = bine(executa(loc, 'task.incheie', { id: T.id, versiune: T.versiune, rezultat: 'reusita', explicatie: 'Gata.' }, MADALINA), activitate).urmator;
    assert.strictEqual(T.campuri.activitate, activitate);
  }
  const cuSub = bine(executa(loc, 'task.incheie', { id: T.id, versiune: T.versiune, rezultat: 'reusita', explicatie: 'Trimisă; clientul cere alt preț.', subprocese: ['negociere'] }, MADALINA), 'trimiterea');
  assert.deepStrictEqual([cuSub.urmator.campuri.activitate, cuSub.cazInchis, cuSub.atinse[0].campuri.subprocese], ['recalculare', false, ['negociere']]);

  // etapele unui proiect: scoase din listă, dispar din instantaneu și apar la „sterse”
  bine(executa(loc, 'proiect.creeaza', { titlu: 'Site nou', responsabil: 'om:liviu', etape: ['schita', 'lansare'] }, LIVIU), 'proiectul');
  const fara = bine(executa(loc, 'proiect.modifica', { id: 'site-nou', etape: ['schita', 'continut'] }, LIVIU), 'etapele');
  assert.deepStrictEqual([fara.atinse.map((e) => e.cheie), fara.sterse], [['etapa:site-nou/continut'], ['etapa:site-nou/lansare']]);
  assert.deepStrictEqual(forma.verificaRaspuns('proiect.modifica', fara), []);
  // închiderea proiectului, cu decizia scrisă
  const inchis = bine(executa(loc, 'proiect.modifica', { id: 'site-nou', stare: 'oprit', decizie: 'Rămânem la site-ul vechi.' }, LIVIU), 'oprirea');
  assert.deepStrictEqual([inchis.element.stare, inchis.element.campuri.decizie, typeof inchis.element.campuri.inchisLa], ['oprit', 'Rămânem la site-ul vechi.', 'string']);
  assert.deepStrictEqual(forma.verificaInstantaneu(instantaneu(loc)), []);
});

test('1.29 (S285–S287): declanșatoarele și cel ales la deschidere, ce pleacă în afară, gestul amintit la „Gata”, subprocesul care se încheie la un sfârșit', () => {
  const loc = yobi();
  scrie(loc, {
    'operational/procese/mostre/proces.md': '---\nid: mostre\ntitlu: "Mostre"\nrezultat: "mostrele alese"\nactivitati: [alegere, trimitere]\ndin_afara: [{ id: client, titlu: "Clientul" }]\nsfarsituri:\n  - { id: alese, titlu: "Mostre alese", fel: rezultat }\n  - { id: fara, titlu: "Fără mostre", fel: fara-rezultat }\nsubprocese:\n  - { id: lipsa, titlu: "Nu avem", responsabil: vanzari, cand: "nu e în stoc", activitati: [anunt], apoi: "sfarsit:fara" }\n---\n',
    'operational/procese/mostre/activitati/alegere.md': '---\nid: alegere\ntitlu: "Alegerea"\nrol: vanzari\nfel_de_lucru: manual\ndecizie:\n  intrebare: "E în stoc?"\n  iesiri:\n    - { eticheta: "da", duce: mai-departe }\n    - { eticheta: "nu", duce: "subproces:lipsa" }\n---\n',
    'operational/procese/mostre/activitati/trimitere.md': '---\nid: trimitere\ntitlu: "Trimiterea"\nrol: vanzari\nfel_de_lucru: manual\ntrimite: { cui: client, obiect: oferta, stare: trimisa }\n---\n',
    'operational/procese/mostre/activitati/anunt.md': '---\nid: anunt\ntitlu: "Anunțul"\nrol: vanzari\nfel_de_lucru: manual\ntrimite: { cui: client, ce: "Când revin în stoc" }\n---\n',
  });
  const s = instantaneu(loc);
  assert.deepStrictEqual(forma.verificaInstantaneu(s), []);
  const E = (k) => s.elemente.find((e) => e.cheie === k).campuri;
  assert.deepStrictEqual(E('proces:livrare').declansatoare, [{ id: 'comanda', titlu: 'Comandă nouă', cine: 'client', dinAfara: true }, { id: 'relivrare', titlu: 'Cerere de relivrare', cine: 'vanzari', dinAfara: false }]);
  assert.deepStrictEqual(E('proces:ofertare').declansatoare, [], 'un proces scris înainte');
  assert.deepStrictEqual(E('activitate:livrare/predare').decizie.iesiri.map((e) => e.trimite), [null, null, { cui: 'client', ce: 'Confirmarea anulării', obiect: null }]);
  assert.deepStrictEqual(E('activitate:mostre/trimitere').trimite, { cui: 'client', ce: 'Ofertă (trimisă)', obiect: { obiect: 'oferta', cheie: 'obiect:oferta', stare: 'trimisa', text: 'Ofertă (trimisă)' } });
  assert.deepStrictEqual([E('subproces:mostre/lipsa').apoi, E('subproces:mostre/lipsa').sfarsit, E('subproces:livrare/retur').sfarsit], [null, 'fara', null]);
  // deschiderea, cu și fără alegere
  const cu = bine(executa(loc, 'caz.deschide', { proces: 'livrare', titlu: 'Livrare A', prin: 'comanda' }, MADALINA), 'cu alegere');
  assert.deepStrictEqual([cu.element.campuri.pornitPrin, cu.element.campuri.declansator, forma.verificaRaspuns('caz.deschide', cu)], ['comanda', 'om', []]);
  assert.strictEqual(bine(executa(loc, 'caz.deschide', { proces: 'livrare', titlu: 'Livrare B' }, MADALINA), 'fără alegere').element.campuri.pornitPrin, null);
  assert.strictEqual(executa(loc, 'caz.deschide', { proces: 'livrare', titlu: 'Livrare C', prin: 'altceva' }, MADALINA).eroare.cod, 'validare');
  // gestul, la „Gata”
  const predare = bine(executa(loc, 'task.incheie', { id: cu.task.id, versiune: 1, rezultat: 'reusita' }, MADALINA), 'pregătirea');
  assert.strictEqual(predare.deTrimis, null);
  const refuz = bine(executa(loc, 'task.incheie', { id: predare.urmator.id, versiune: 1, rezultat: 'reusita', iesire: 'refuză' }, MADALINA), 'refuzul');
  assert.deepStrictEqual([refuz.deTrimis, refuz.cazInchis, forma.verificaRaspuns('task.incheie', refuz)], ['De trimis către client: Confirmarea anulării', true, []]);
  // subprocesul care se încheie singur
  const m = bine(executa(loc, 'caz.deschide', { proces: 'mostre', titlu: 'Mostre X' }, MADALINA), 'mostre');
  const anunt = bine(executa(loc, 'task.incheie', { id: m.task.id, versiune: 1, rezultat: 'reusita', iesire: 'nu' }, MADALINA), 'nu e în stoc').urmator;
  const gata = bine(executa(loc, 'task.incheie', { id: anunt.id, versiune: 1, rezultat: 'reusita', explicatie: 'revin în martie' }, MADALINA), 'anunțul');
  const caz = gata.atinse.find((e) => e.tip === 'caz');
  assert.deepStrictEqual([gata.cazInchis, gata.urmator, caz.stare, caz.campuri.sfarsit, caz.campuri.rezultat], [true, null, 'inchis', 'fara', 'Fără mostre: revin în martie']);
  assert.deepStrictEqual(forma.verificaInstantaneu(instantaneu(loc)), []);
});

test('1.30 (S289–S292): procesul chemat în instantaneu, cazul care așteaptă, întoarcerea, hotărârea de după unul fără rezultat, alt sistem de lucru', () => {
  const loc = yobi();
  const contractare = (chemate) => `---\nid: contractare\ntitlu: "Contractare"\nrezultat: "contract semnat"\nactivitati: [oferta, urmarire]\ndin_afara: [{ id: client, titlu: "Clientul" }]\nprocese_chemate:\n${chemate}sfarsituri:\n  - { id: semnat, titlu: "Contract semnat", fel: rezultat }\n  - { id: pierdut, titlu: "Client pierdut", fel: fara-rezultat }\n---\n`;
  const act = (id, titlu, plus = '') => `---\nid: ${id}\ntitlu: "${titlu}"\nrol: vanzari\nfel_de_lucru: manual\n${plus}---\n`;
  scrie(loc, {
    'operational/procese/contractare/proces.md': contractare('  - { id: mostre, proces: livrare-mostre, dupa: oferta, trimite: { cui: client, ce: "Mostrele" } }\n  - { proces: incasari, dupa: urmarire, cand: "cere factură în avans", eticheta: "avans", apoi: "sfarsit:semnat" }\n'),
    'operational/procese/contractare/activitati/oferta.md': act('oferta', 'Oferta'),
    'operational/procese/contractare/activitati/urmarire.md': act('urmarire', 'Urmărirea'),
    'operational/procese/livrare-mostre/proces.md': '---\nid: livrare-mostre\ntitlu: "Livrarea mostrelor"\nresponsabil: om:madalina\nrezultat: "mostre livrate"\nactivitati: [pregatire]\n---\n',
    'operational/procese/livrare-mostre/activitati/pregatire.md': act('pregatire', 'Pregătirea'),
  });
  assert.deepStrictEqual(model.verifica(loc), []);
  const s = instantaneu(loc);
  assert.deepStrictEqual(forma.verificaInstantaneu(s), []);
  const p = s.elemente.find((e) => e.cheie === 'proces:contractare').campuri;
  assert.deepStrictEqual(p.proceseChemate, [
    { id: 'mostre', proces: 'proces:livrare-mostre', titlu: 'Livrarea mostrelor', responsabil: 'om:madalina', sistem: null, dupa: 'activitate:contractare/oferta', cand: null, eticheta: null, apoi: null, sfarsit: null, trimite: { cui: 'client', ce: 'Mostrele', obiect: null } },
    { id: 'incasari', proces: 'proces:incasari', titlu: 'Încasări', responsabil: null, sistem: { id: 'minicrm', nume: 'MiniCRM', adresa: 'https://r3.minicrm.example/pipeline/7' }, dupa: 'activitate:contractare/urmarire', cand: 'cere factură în avans', eticheta: 'avans', apoi: null, sfarsit: 'semnat', trimite: null },
  ]);
  assert.deepStrictEqual(s.elemente.find((e) => e.cheie === 'proces:ofertare').campuri.proceseChemate, [], 'un proces scris înainte');
  const inchide = (task, plus = {}) => bine(executa(loc, 'task.incheie', { id: task.id, versiune: 1, rezultat: 'reusita', ...plus }, MADALINA), task.titlu);
  const E = (k) => instantaneu(loc).elemente.find((e) => e.cheie === k);
  // cazul de aici așteaptă; cel de acolo spune cine l-a chemat
  const c = bine(executa(loc, 'caz.deschide', { proces: 'contractare', titlu: 'Hotel Lac' }, MADALINA), 'caz');
  const r = inchide(c.task, { explicatie: 'trimisă' });
  assert.deepStrictEqual([r.urmator, r.cazInchis, r.cazNou, r.chemat.campuri.proces, r.chemat.campuri.chematDin, forma.verificaRaspuns('task.incheie', r)], [null, false, null, 'livrare-mostre', c.element.id, []]);
  assert.deepStrictEqual(E(c.element.cheie).campuri.chemate, [{ id: 'mostre', proces: 'livrare-mostre', titlu: 'Livrarea mostrelor', caz: r.chemat.id, stare: 'asteapta', task: null, continua: null, hotarare: null }]);
  // închis de om înainte de capăt: hotărârea, cu ieșirile ei în contract
  bine(executa(loc, 'caz.inchide', { id: r.chemat.id, rezultat: 'nu mai avem' }, MADALINA), 'închiderea');
  const h0 = E(c.element.cheie).campuri.chemate[0];
  assert.deepStrictEqual([h0.stare, h0.hotarare], ['fara-rezultat', { intrebare: '„Livrarea mostrelor” s-a încheiat fără rezultat. Ce urmează?', iesiri: ['Mergem mai departe', 'Îl cerem din nou', 'Închidem: Client pierdut'] }]);
  const T = E(h0.task);
  assert.strictEqual(executa(loc, 'task.incheie', { id: T.id, versiune: 1, rezultat: 'reusita' }, MADALINA).eroare.camp, 'iesire');
  const mai = inchide(T, { iesire: 'Mergem mai departe' });
  assert.strictEqual(mai.urmator.campuri.activitate, 'urmarire');
  assert.strictEqual(E(c.element.cheie).campuri.chemate[0].hotarare, null);
  // chemat la cerere, în alt sistem de lucru: un task îl urmărește
  assert.strictEqual(executa(loc, 'task.incheie', { id: mai.urmator.id, versiune: 1, rezultat: 'reusita', cheama: 'mostre' }, MADALINA).eroare.camp, 'cheama');
  const u = inchide(mai.urmator, { cheama: 'incasari' });
  assert.deepStrictEqual([u.chemat, u.urmator.titlu, forma.verificaRaspuns('task.incheie', u)], [null, 'Așteptăm „Încasări”: Hotel Lac', []]);
  const x = E(c.element.cheie).campuri.chemate[1];
  assert.deepStrictEqual([x.stare, x.caz, x.task, x.continua.sistem], ['asteapta', null, u.urmator.cheie, 'MiniCRM']);
  assert.deepStrictEqual(forma.verificaInstantaneu(instantaneu(loc)), []);
  const gata = inchide(u.urmator, { explicatie: 'avans plătit' });
  assert.deepStrictEqual([gata.cazInchis, E(c.element.cheie).campuri.sfarsit, E(c.element.cheie).campuri.rezultat], [true, 'semnat', 'Contract semnat: avans plătit']);
  assert.deepStrictEqual(forma.verificaInstantaneu(instantaneu(loc)), []);
});

test('1.5: decizia la „Gata”: ieșirea aleasă duce la un sfârșit, la un subproces sau mai departe; sfârșitul cu rezultat trimite la alt proces', () => {
  const loc = yobi();
  const pana = (titlu) => {
    const c0 = bine(executa(loc, 'caz.deschide', { proces: 'livrare', titlu }, MADALINA), titlu);
    return bine(executa(loc, 'task.incheie', { id: c0.task.id, versiune: 1, rezultat: 'reusita', explicatie: 'Coletul e gata.' }, MADALINA), 'pregătirea').urmator;
  };
  // fără ieșire, la o activitate cu decizie: refuzul vine înainte, cu întrebarea și ieșirile; taskul rămâne deschis
  const T = pana('Livrare A');
  assert.strictEqual(T.campuri.activitate, 'predare');
  const fara = executa(loc, 'task.incheie', { id: T.id, versiune: 1, rezultat: 'reusita' }, MADALINA);
  assert.deepStrictEqual([fara.eroare.cod, fara.eroare.camp], ['validare', 'iesire']);
  assert.match(fara.eroare.mesaj, /Clientul primește marfa\? .*„primește”, „returnează”, „refuză”/);
  assert.strictEqual(instantaneu(loc).elemente.find((e) => e.cheie === T.cheie).stare, 'de_facut');
  assert.strictEqual(executa(loc, 'task.incheie', { id: T.id, versiune: 1, rezultat: 'reusita', iesire: 'poate' }, MADALINA).eroare.camp, 'iesire');
  // o ieșire la un task fără decizie e refuzată
  const fd = bine(executa(loc, 'caz.deschide', { proces: 'livrare', titlu: 'Livrare X' }, MADALINA), 'X');
  assert.strictEqual(executa(loc, 'task.incheie', { id: fd.task.id, versiune: 1, rezultat: 'reusita', iesire: 'primește' }, MADALINA).eroare.camp, 'iesire');

  // „refuză” → sfârșitul fără rezultat: cazul se închide cu el
  const refuz = bine(executa(loc, 'task.incheie', { id: T.id, versiune: 1, rezultat: 'reusita', iesire: 'refuză', explicatie: 'nu mai vrea marfa' }, MADALINA), 'refuzul');
  const cazA = refuz.atinse.find((e) => e.tip === 'caz');
  assert.deepStrictEqual([refuz.urmator, refuz.cazInchis, refuz.cazNou, cazA.stare, cazA.campuri.rezultat, cazA.campuri.sfarsit], [null, true, null, 'inchis', 'Refuzat la livrare: nu mai vrea marfa', 'refuzat']);
  assert.deepStrictEqual(forma.verificaRaspuns('task.incheie', refuz), []);

  // „returnează” → subprocesul, apoi înapoi la „pregatire” (apoi)
  const T2 = pana('Livrare B');
  const ret = bine(executa(loc, 'task.incheie', { id: T2.id, versiune: 1, rezultat: 'reusita', iesire: 'returnează' }, MADALINA), 'returul');
  assert.strictEqual(ret.urmator.campuri.activitate, 'primire-retur');
  const inapoi = bine(executa(loc, 'task.incheie', { id: ret.urmator.id, versiune: 1, rezultat: 'reusita' }, MADALINA), 'primirea returului');
  assert.strictEqual(inapoi.urmator.campuri.activitate, 'pregatire');

  // „primește” → mai departe; ultima activitate: sfârșitul cu rezultat, care trimite la „Facturare” (în baza)
  const T3 = pana('Livrare C');
  const ok = bine(executa(loc, 'task.incheie', { id: T3.id, versiune: 1, rezultat: 'reusita', iesire: 'primește', explicatie: 'Semnat de primire.' }, MADALINA), 'primirea');
  assert.deepStrictEqual([ok.cazInchis, ok.cazNou.campuri.proces, ok.cazNou.titlu, ok.cazNou.stare, ok.mesaj], [true, 'facturare', 'Livrare C', 'deschis', null]);
  const s = instantaneu(loc);
  const cazC = s.elemente.find((e) => e.tip === 'caz' && e.titlu === 'Livrare C' && e.campuri.proces === 'livrare');
  assert.deepStrictEqual([cazC.campuri.sfarsit, cazC.campuri.trimisIn, ok.cazNou.campuri.dinCaz], ['livrat', ok.cazNou.id, cazC.id]);
  assert.match(ok.cazNou.campuri.context, /Vine din cazul „Livrare C”/);
  // taskul primei activități din „Facturare” e al titularului ei
  assert.ok(s.elemente.some((e) => e.tip === 'task' && e.parinte === ok.cazNou.cheie && e.responsabil === 'om:luciana'));
  // reluată, închiderea găsește același caz, nu face altul
  const din = s.elemente.find((e) => e.cheie === ok.element.cheie);
  const reluat = bine(executa(loc, 'task.incheie', { id: din.id, versiune: din.versiune, rezultat: 'reusita', iesire: 'primește', explicatie: 'Semnat de primire.' }, MADALINA), 'reluarea');
  assert.strictEqual(reluat.cazNou.cheie, ok.cazNou.cheie);
  assert.strictEqual(instantaneu(loc).elemente.filter((e) => e.tip === 'caz' && e.campuri.proces === 'facturare').length, 1);
  assert.deepStrictEqual(forma.verificaInstantaneu(instantaneu(loc)), []);
});

test('1.5: trimiterea la un proces din alt sistem de lucru spune unde se lucrează', () => {
  const loc = yobi();
  scrie(loc, { 'operational/procese/livrare/activitati/predare.md': '---\nid: predare\ntitlu: "Predarea la client"\nrol: vanzari\nfel_de_lucru: manual\ndecizie:\n  intrebare: "Plătește la livrare?"\n  iesiri:\n    - { eticheta: "da", duce: mai-departe }\n    - { eticheta: "nu", duce: "proces:incasari" }\n---\n' });
  const c0 = bine(executa(loc, 'caz.deschide', { proces: 'livrare', titlu: 'Livrare D' }, MADALINA), 'D');
  const T = bine(executa(loc, 'task.incheie', { id: c0.task.id, versiune: 1, rezultat: 'reusita' }, MADALINA), 'pregătirea').urmator;
  const r = bine(executa(loc, 'task.incheie', { id: T.id, versiune: 1, rezultat: 'reusita', iesire: 'nu' }, MADALINA), 'trimiterea');
  assert.deepStrictEqual([r.cazInchis, r.cazNou, r.atinse.find((e) => e.tip === 'caz').campuri.rezultat], [true, null, 'Trimis în procesul „Încasări”']);
  assert.match(r.mesaj, /„Încasări”, care se lucrează în MiniCRM: https:\/\/r3\.minicrm\.example\/pipeline\/7/);
  // 1.6 (34a): cazul închis ține minte unde continuă, nu doar mesajul de la închidere
  const inchis = instantaneu(loc).elemente.find((e) => e.cheie === `caz:${c0.element.id}`);
  assert.deepStrictEqual(inchis.campuri.continuaIn, { proces: 'proces:incasari', titlu: 'Încasări', sistem: 'MiniCRM', adresa: 'https://r3.minicrm.example/pipeline/7' });
});

test('pe drumul rău, fiecare operație dă Eroare cu codul potrivit și nu schimbă nimic; la conflict vine starea de acum', () => {
  const { loc, liber, obs, obs2, caz, cazZ, t2 } = P();
  const acum = new Date();
  const inainte = JSON.stringify(instantaneu(loc, { tot: true, acum }));
  const V = 2; // versiunea de acum a taskului liber
  const RELE = [
    ['task.creeaza', {}, 'validare', 'titlu'],
    ['task.creeaza', { titlu: 'Ceva', responsabil: 'liviu' }, 'validare', 'responsabil'],
    ['task.creeaza', { titlu: 'Ceva', responsabil: 'om:liviu', activitate: 'redactare' }, 'validare', 'caz'],
    ['task.creeaza', { titlu: 'Ceva', responsabil: 'om:liviu', culoare: 'roșu' }, 'validare', 'culoare'],
    ['task.creeaza', { titlu: 'Ceva', responsabil: 'om:liviu', istoric: [] }, 'interzis', 'istoric'],
    ['task.creeaza', { titlu: 'Ceva', responsabil: 'om:liviu', pasi: 'unul' }, 'validare', 'pasi'],
    ['task.modifica', { id: liber.id, versiune: 1, termen: '2026-12-01' }, 'conflict', 'versiune'],
    ['task.modifica', { id: NICIUNUL, versiune: 1, termen: '2026-12-01' }, 'inexistent', 'id'],
    ['task.modifica', { id: liber.id, termen: '2026-12-01' }, 'validare', 'versiune'],
    ['task.modifica', { id: liber.id, versiune: V, termen: '2026-02-30' }, 'validare', 'termen'],
    ['task.modifica', { id: liber.id, versiune: V, stare: 'incheiata' }, 'validare', 'stare'],
    ['task.modifica', { id: liber.id, versiune: V, stare: 'asteapta' }, 'validare', 'motiv'],
    ['task.modifica', { id: liber.id, versiune: V, creataDe: 'om:madalina' }, 'interzis', 'creataDe'],
    ['task.pas', { id: liber.id, versiune: V }, 'validare', 'text'],
    ['task.pas', { id: liber.id, versiune: V, pas: 'pnuexista', text: 'Altfel' }, 'inexistent', 'pas'],
    ['task.bifeaza', { id: t2.id, versiune: 7, pas: t2.campuri.pasi[0].id }, 'conflict', 'versiune'],
    ['task.bifeaza', { id: liber.id, versiune: V }, 'validare', 'pas'],
    ['task.comenteaza', { id: liber.id, text: '   ' }, 'validare', 'text'],
    ['task.comenteaza', { id: NICIUNUL, text: 'Există?' }, 'inexistent', 'id'],
    ['task.contribuie', { id: liber.id }, 'validare', 'rezumat'],
    ['task.contribuie', { id: liber.id, rezumat: 'Ceva', stare: 'aproape' }, 'validare', 'stare'],
    ['task.incheie', { id: liber.id, versiune: V, rezultat: 'nereusita' }, 'validare', 'explicatie'],
    ['task.incheie', { id: liber.id, versiune: V, rezultat: 'poate' }, 'validare', 'rezultat'],
    ['task.incheie', { id: liber.id, versiune: 1, rezultat: 'reusita' }, 'conflict', 'versiune'],
    // subprocesele se verifică înainte de încheiere: un subproces greșit nu lasă taskul închis și cazul pe loc
    ['task.incheie', { id: t2.id, versiune: 1, rezultat: 'reusita', subprocese: ['negociere'] }, 'validare', 'subprocese'],
    ['task.incheie', { id: t2.id, versiune: 1, rezultat: 'reusita', subprocese: ['nu-exista'] }, 'validare', 'subprocese'],
    ['task.incheie', { id: liber.id, versiune: V, rezultat: 'reusita', subprocese: ['negociere'] }, 'validare', 'subprocese'],
    ['task.incheie', { id: t2.id, versiune: 1, rezultat: 'nereusita', explicatie: 'Nu a mers.', subprocese: ['negociere'] }, 'validare', 'subprocese'],
    ['caz.deschide', { proces: 'nu-exista', titlu: 'Ceva' }, 'inexistent', 'proces'],
    ['caz.deschide', { proces: 'ofertare' }, 'validare', 'titlu'],
    ['caz.inchide', { id: caz.id }, 'validare', 'rezultat'],
    ['caz.inchide', { id: 'ofertare-20260101-aaaaaaaa', rezultat: 'Gata.' }, 'inexistent', 'id'],
    ['caz.anuleaza', { id: cazZ.element.id, explicatie: 'Nu mai trebuie.' }, 'validare', null],
    ['caz.anuleaza', { id: caz.id }, 'validare', 'explicatie'],
    // 1.26: răspunsul la un caz lucrat în afara sistemului: doar la un astfel de caz, cu un răspuns din listă, de un om
    ['caz.inAfara', { id: caz.id, raspuns: 'trecut' }, 'validare', null],
    ['caz.inAfara', { id: caz.id, raspuns: 'poate' }, 'validare', 'raspuns'],
    ['proiect.creeaza', { titlu: 'Alt CRM', id: 'implementare-crm', responsabil: 'om:liviu' }, 'conflict', 'id'],
    ['proiect.creeaza', { titlu: 'Ceva', responsabil: 'om:liviu', inceput: '2026-02-30' }, 'validare', 'inceput'],
    ['proiect.creeaza', { titlu: 'Ceva', responsabil: 'om:liviu', conditii_finalizare: 'x' }, 'validare', 'conditii_finalizare'],
    ['proiect.modifica', { id: 'implementare-crm', stare: 'incheiat' }, 'validare', 'decizie'],
    ['proiect.modifica', { id: 'nu-exista', titlu: 'Ceva' }, 'inexistent', 'id'],
    ['proiect.modifica', { id: 'implementare-crm', inchisLa: '2026-11-11T10:00:00Z' }, 'interzis', 'inchisLa'],
    ['livrabil.creeaza', { proiect: 'nu-exista', titlu: 'Ceva' }, 'inexistent', 'proiect'],
    ['livrabil.creeaza', { proiect: 'implementare-crm', titlu: 'Ceva', etapa: 'lansare' }, 'validare', 'etapa'],
    ['livrabil.creeaza', { proiect: 'implementare-crm', titlu: 'Altă listă', id: 'lista-campuri' }, 'conflict', 'id'],
    ['livrabil.modifica', { id: 'lista-campuri', stare: 'in_lucru' }, 'validare', 'id'],
    ['livrabil.modifica', { id: 'implementare-crm/nu-exista', stare: 'in_lucru' }, 'inexistent', 'id'],
    ['livrabil.modifica', { id: 'implementare-crm/lista-campuri', stare: 'gata' }, 'validare', 'stare'],
    ['observatie.adauga', { text: 'Ceva', fel: 'laudă' }, 'validare', 'fel'],
    ['observatie.adauga', { text: 'Ceva', despre: 'altceva' }, 'validare', 'despre'],
    ['observatie.adauga', {}, 'validare', 'text'],
    ['observatie.analizeaza', { id: '2026-01-01-nu-e' }, 'inexistent', 'id'],
    ['observatie.analizeaza', { id: obs.id }, 'validare', undefined],
    ['observatie.inchide', { id: obs2.id }, 'validare', 'urmare'],
    ['observatie.inchide', { id: obs.id, urmare: 'nimic' }, 'validare', undefined],
    ['observatie.inchide', { id: obs2.id, urmare: 'task', legatura: 'implementare-crm' }, 'validare', 'legatura'],
    ['inlocuire.vazuta', { cheie: obs2.cheie, id: 'i99999999' }, 'inexistent', 'id'],
    ['inlocuire.vazuta', { cheie: 'proces:ofertare', id: 'i0a1b2c3e' }, 'validare', 'cheie'],
    ['inlocuire.vazuta', { cheie: obs2.cheie }, 'validare', 'id'],
    // 1.4
    ['strategie.creeaza', {}, 'validare', 'titlu'],
    ['strategie.creeaza', { titlu: 'Altă digitalizare', id: 'digitalizare' }, 'conflict', 'id'],
    ['strategie.modifica', { id: 'nu-exista', versiune: 1, titlu: 'Altceva' }, 'inexistent', 'id'],
    ['strategie.modifica', { id: 'digitalizare', versiune: 1, titlu: 'Altceva' }, 'conflict', 'versiune'],
    ['etapa.adauga', { proiect: 'implementare-crm', titlu: 'Analiza din nou', id: 'analiza' }, 'conflict', 'id'],
    ['etapa.adauga', { proiect: 'nu-exista', titlu: 'Ceva' }, 'inexistent', 'proiect'],
    ['etapa.modifica', { id: 'implementare-crm/nu-e', titlu: 'Ceva' }, 'inexistent', 'id'],
    ['etapa.modifica', { id: 'implementare-crm/analiza', versiune: 1, titlu: 'Ceva' }, 'conflict', 'versiune'],
    ['etapa.modifica', { id: 'implementare-crm/analiza', ordine: 9 }, 'validare', 'ordine'],
    ['caz.deschide', { proces: 'incasari', titlu: 'Încasarea facturii 112' }, 'validare', 'proces'],
    // 1.11: operațiile pregătite sunt ale omului, în locul lui personal
    ['operatie.executa', { conector: 'whatsapp', id: 'wa-aaaaaaaa', amprenta: '1234abcd' }, 'interzis', 'operatie'],
    ['operatie.anuleaza', { conector: 'whatsapp' }, 'validare', 'id'],
    // 1.13: o observație fără alegeri nu se închide cu o alegere; un rând de dimineață care nu e; „Țin de” e al locului personal
    ['observatie.alege', { id: obs2.id, alegere: '1' }, 'validare', undefined],
    ['observatie.alege', { id: obs2.id, versiune: V }, 'validare', 'alegere'],
    ['dimineata.raspunde', { cheie: 'yobi:contrazicere:nu-e', alegere: 'am văzut' }, 'inexistent', undefined],
    ['tinde.du', { nume: 'n-abcd' }, 'interzis', 'operatie'],
    ['tinde.inchide', {}, 'interzis', 'operatie'],
    // 1.14: o propunere care nu e în ultimul rezultat al unui proces; o alegere care nu e
    ['propus.lasa', { cheie: `propus:${NICIUNUL}/1`, alegere: 'facut' }, 'inexistent', 'cheie'],
    ['propus.lasa', { cheie: `propus:${NICIUNUL}/1`, alegere: 'poate' }, 'validare', 'alegere'],
    // 1.16: motivul și ziua doar unde gestul le are; o zi din trecut; o cheie care nu e a niciunui lucru pregătit
    ['propus.lasa', { cheie: `propus:${NICIUNUL}/1`, alegere: 'facut', motiv: 'așa' }, 'validare', 'motiv'],
    ['propus.lasa', { cheie: `propus:${NICIUNUL}/1`, alegere: 'nu-acum', pana: '2020-01-01' }, 'validare', 'pana'],
    ['propus.lasa', { cheie: 'altceva', alegere: 'facut' }, 'inexistent', 'cheie'],
    ['propus.pastreaza', { cheie: `propus:${NICIUNUL}/1` }, 'inexistent', 'cheie'],
    ['propus.pastreaza', {}, 'validare', 'cheie'],
    // 1.26: destinația doar la o propunere de task; mutarea doar din locul personal, cu destinație
    ['propus.pastreaza', { cheie: 'iesire:2026-01-01-nicio-observatie', destinatie: { loc: 'personal' } }, 'validare', 'destinatie'],
    ['task.muta', { id: liber.id, destinatie: { loc: 'delta' } }, 'validare', 'id'],
    ['task.muta', { id: liber.id }, 'validare', 'destinatie'],
    ['propus.schimba', { cheie: `propus:${NICIUNUL}/1`, schimbari: [{ parte: 'propunere', campuri: { titlu: 'Altceva' } }] }, 'inexistent', 'cheie'],
    ['propus.schimba', { cheie: `propus:${NICIUNUL}/1`, schimbari: [{ scoate: 'propunere' }] }, 'validare', 'schimbari'],
    ['propus.schimba', { cheie: `propus:${NICIUNUL}/1`, schimbari: [{ parte: 'propunere', campuri: { responsabil: 'om:liviu' } }] }, 'validare', 'schimbari'],
    ['propus.schimba', { cheie: `propus:${NICIUNUL}/1`, schimbari: [{ parte: 'propunere', campuri: { titlu: 'x' } }], rand: 'mai scurt' }, 'validare', 'rand'],
    ['propus.razgandeste', { cheie: `propus:${NICIUNUL}/1` }, 'inexistent', 'cheie'],
    // 1.20: ieșirea propusă la o observație care nu e; „iesire” doar la ea; o ieșire care nu e; o sesiune de Jurnal care nu e
    ['propus.pastreaza', { cheie: 'iesire:2026-01-01-nicio-observatie' }, 'inexistent', 'cheie'],
    ['propus.pastreaza', { cheie: `propus:${NICIUNUL}/1`, iesire: 'task' }, 'validare', 'iesire'],
    ['propus.pastreaza', { cheie: 'iesire:2026-01-01-nicio-observatie', iesire: 'poate' }, 'validare', 'iesire'],
    ['propus.lasa', { cheie: `propus:${NICIUNUL}/1`, alegere: 'facut', hotarare: 'așa' }, 'validare', 'hotarare'],
    ['sesiuneJurnal.incheie', { id: '2026-01-01-sesiune-jurnal-organizatie' }, 'inexistent', 'id'],
    ['sesiuneJurnal.incheie', {}, 'validare', 'id'],
    // 1.21: o observație care nu e; una închisă nu se mai pune de discutat
    ['observatie.deDiscutat', { id: '2026-01-01-nu-e' }, 'inexistent', 'id'],
    ['observatie.deDiscutat', { id: obs.id }, 'validare', undefined],
  ];
  assert.deepStrictEqual([...new Set(RELE.map((x) => x[0]))].sort(), Object.keys(forma.OPERATII).sort(), 'fiecare operație are un drum rău');
  for (const [nume, intrare, cod, camp] of RELE) {
    const r = executa(loc, nume, intrare, LIVIU);
    const ce = `${nume} ${JSON.stringify(intrare)} → ${JSON.stringify(r.eroare || r).slice(0, 300)}`;
    assert.ok(r.eroare, ce);
    assert.deepStrictEqual(forma.verificaEroare(r), [], ce);
    assert.strictEqual(r.eroare.cod, cod, ce);
    if (camp !== undefined) assert.strictEqual(r.eroare.camp, camp, ce);
    assert.ok(r.eroare.mesaj.length > 5, ce);
    if (cod !== 'conflict') assert.strictEqual(r.eroare.actual, null, ce);
  }
  // la conflict vine elementul așa cum e acum, ca interfața să-și păstreze ciorna și să arate diferența
  const E = pe(instantaneu(loc, { tot: true }));
  const vechi = executa(loc, 'task.modifica', { id: liber.id, versiune: 1, termen: '2026-12-01' }, LIVIU);
  assert.deepStrictEqual([vechi.eroare.cod, vechi.eroare.camp, vechi.eroare.actual.versiune], ['conflict', 'versiune', 2]);
  assert.deepStrictEqual(vechi.eroare.actual, E.get(liber.cheie));
  assert.match(vechi.eroare.mesaj, /versiunea 2, nu 1/);
  assert.deepStrictEqual(executa(loc, 'proiect.creeaza', { titlu: 'Alt CRM', id: 'implementare-crm', responsabil: 'om:liviu' }, LIVIU).eroare.actual, E.get('proiect:implementare-crm'));
  assert.deepStrictEqual(executa(loc, 'livrabil.creeaza', { proiect: 'implementare-crm', titlu: 'Import!' }, LIVIU).eroare.actual, E.get('livrabil:implementare-crm/import'), 'id-ul ieșit din titlu');

  // modelul organizației nu are operații de scriere; o operație necunoscută e altceva
  for (const nume of ['proces.modifica', 'activitate.creeaza', 'macroproces.creeaza', 'rol.modifica', 'divizie.creeaza']) {
    const r = executa(loc, nume, { id: 'ofertare' }, LIVIU);
    assert.deepStrictEqual([r.eroare.cod, r.eroare.camp], ['interzis', 'operatie'], nume);
    assert.match(r.eroare.mesaj, /îl schimbă oamenii, cu asistentul, din chat sau din aplicație/);
  }
  for (const nume of ['task.sterge', 'caz.redeschide', 'altceva', '']) assert.deepStrictEqual([executa(loc, nume, {}, LIVIU).eroare.cod, executa(loc, nume, {}, LIVIU).eroare.camp], ['validare', 'operatie'], nume);
  // cine scrie; intrarea
  for (const A of [{}, { de: 'liviu' }, { de: 'om:Liviu' }]) assert.deepStrictEqual([executa(loc, 'task.comenteaza', { id: liber.id, text: 'Ceva' }, A).eroare.cod, executa(loc, 'task.comenteaza', { id: liber.id, text: 'Ceva' }, A).eroare.camp], ['validare', 'de']);
  assert.strictEqual(executa(loc, 'task.comenteaza', ['x'], LIVIU).eroare.cod, 'validare');
  // o piedică a programului (blocarea ocupată) e „indisponibil”
  const ocupat = c.eroarea(loc, 'task.creeaza', new Error('Ocupat: .git/founderos-taskuri.lock'));
  assert.deepStrictEqual(ocupat, { eroare: { cod: 'indisponibil', mesaj: 'Ocupat: .git/founderos-taskuri.lock', camp: null, actual: null } });
  // câte o eroare pe fiecare cod, ca în exemple
  const pe_cod = erorile(P());
  for (const cod of forma.CODURI) assert.deepStrictEqual([forma.verificaEroare(pe_cod[cod]), pe_cod[cod].eroare.cod], [[], cod]);

  assert.strictEqual(JSON.stringify(instantaneu(loc, { tot: true, acum })), inainte, 'nicio eroare nu a schimbat locul');
});

// ---------- Verificatorul ----------

test('verificatorul prinde abaterile de la formă', () => {
  const s = instantaneu(P().loc);
  const stricat = (schimba) => { const x = JSON.parse(JSON.stringify(s)); schimba(x); return forma.verificaInstantaneu(x).join('\n'); };
  const primul = (x, tip) => x.elemente.find((e) => e.tip === tip);
  assert.match(stricat((x) => { x.contract = '0.9'; }), /contract/);
  assert.match(stricat((x) => { delete primul(x, 'proces').divizie; }), /lipsește „divizie”/);
  assert.match(stricat((x) => { primul(x, 'proces').culoare = 'roșu'; }), /„culoare” nu e în contract/);
  assert.match(stricat((x) => { primul(x, 'proces').tip = 'lucru'; }), /nu e una dintre/);
  assert.match(stricat((x) => { primul(x, 'caz').stare = 'activ'; }), /starea "activ" nu e a tipului „caz”/);
  assert.match(stricat((x) => { primul(x, 'activitate').stare = 'activ'; }), /nu e a tipului „activitate” \(null\)/);
  assert.match(stricat((x) => { primul(x, 'activitate').parinte = 'proces:nu-exista'; }), /părintele lui activitate:.* nu e în instantaneu/);
  assert.match(stricat((x) => { primul(x, 'activitate').cheie = 'activitate:alta'; }), /cheia „activitate:alta” nu e/);
  assert.match(stricat((x) => { delete primul(x, 'activitate').campuri.pasi; }), /campuri: lipsește „pasi”/);
  assert.match(stricat((x) => { primul(x, 'activitate').campuri.felDeLucru = 'chemat'; }), /felDeLucru: "chemat" nu e una dintre: manual, asistat, autonom/);
  assert.match(stricat((x) => { primul(x, 'task').campuri.pasi[0] = { text: 'fără id' }; }), /pasi\[0\]: lipsește „id”/);
  assert.match(stricat((x) => { primul(x, 'task').versiune = null; }), /taskul are nevoie de versiune/);
  assert.match(stricat((x) => { primul(x, 'rol').versiune = 3; }), /doar task, proiect, livrabil, observatie, strategie au versiune/);
  assert.match(stricat((x) => { primul(x, 'caz').campuri.taskuri.push('task:t-nu-e'); }), /trimite la „task:t-nu-e”/);
  assert.match(stricat((x) => { primul(x, 'proiect').responsabil = 'om:nimeni'; }), /nu e între actori/);
  assert.match(stricat((x) => { primul(x, 'proces').divizie = 'nord'; }), /divizia lui proces:.* nu e în instantaneu/);
  assert.match(stricat((x) => { x.vederi.operational.push('macroproces:nu-e'); }), /vederi\.operational: „macroproces:nu-e” nu e în instantaneu/);
  assert.match(stricat((x) => { x.vederi.roluri.push('proces:ofertare'); }), /vederi\.roluri: „proces:ofertare” nu e rol/);
  assert.match(stricat((x) => { delete x.vederi.taskurileMele; }), /vederi: lipsește „taskurileMele”/);
  assert.match(stricat((x) => { x.elemente.push(x.elemente[1]); }), /cheia apare de două ori/);
  assert.match(stricat((x) => { x.elemente.shift(); }), /exact un element „organizatie”/);
  assert.match(stricat((x) => { x.erori.push({ cale: 'x' }); }), /erori\[0\]: lipsește „mesaj”/);
  // răspunsuri și erori
  const raspuns = P().operatii['task.incheie'].raspuns;
  assert.match(forma.verificaRaspuns('task.incheie', { ...raspuns, cazInchis: undefined }).join('\n'), /cazInchis/);
  assert.match(forma.verificaRaspuns('caz.inchide', raspuns).join('\n'), /nu e în contract|e „task”, nu „caz”/);
  assert.match(forma.verificaRaspuns('task.sterge', raspuns).join('\n'), /nu e o operație a contractului/);
  assert.match(forma.verificaEroare({ eroare: { cod: 'altul', mesaj: 'x', camp: null, actual: null } }).join('\n'), /cod: "altul" nu e una dintre/);
  assert.match(forma.verificaEroare({ eroare: { cod: 'validare', mesaj: 'x', camp: null, actual: raspuns.element } }).join('\n'), /„actual” vine doar la conflict/);
});

// ---------- Exemplele ----------

// 1.6: o propunere a lui Liviu pe „Livrare” (o activitate nouă, cu un rol ghicit) și „Livrare” la o dată din trecut.
// Pe o copie a locului din poveste, cu Git și cu folderul propunerilor într-un loc temporar.
function exemple16() {
  const loc = yobi();
  process.env.FOUNDEROS_PROPUNERI = temp('founderos-contract-propuneri-');
  const g = (zi, ...a) => spawnSync('git', ['-C', loc, ...a], { env: { ...process.env, GIT_AUTHOR_NAME: 'Liviu', GIT_AUTHOR_EMAIL: 'l@x', GIT_COMMITTER_NAME: 'Liviu', GIT_COMMITTER_EMAIL: 'l@x', GIT_AUTHOR_DATE: `${zi}T10:00:00Z`, GIT_COMMITTER_DATE: `${zi}T10:00:00Z` } });
  g('2026-08-17', 'init', '-q', '-b', 'main');
  g('2026-08-17', 'add', '-A');
  g('2026-08-17', 'commit', '-q', '-m', 'Modelul din august');
  const Pr = require('../nucleu/propuneri');
  const m = Pr.creeaza(loc, { om: 'liviu', proces: 'livrare', din: 'observatie:2026-11-12-colete-deteriorate', acum: new Date('2026-11-17T09:00:00Z') });
  const d = path.join(m.dir, 'model', 'operational', 'procese', 'livrare');
  fs.writeFileSync(path.join(d, 'proces.md'), fs.readFileSync(path.join(d, 'proces.md'), 'utf8').replace('activitati: [pregatire, predare]', 'activitati: [pregatire, verificare, predare]'));
  fs.writeFileSync(path.join(d, 'activitati', 'verificare.md'), '---\nid: verificare\ntitlu: "Verificarea coletului"\nrol: vanzari\nfel_de_lucru: manual\nnesigur:\n  - { parte: rol, intrebare: "Verifică tot cine pregătește coletul?" }\n---\n');
  Pr.actualizeaza(m, { creata_la: '2026-11-17T09:00:00Z', rezumat: 'Înainte de predare, coletul se verifică.', conversatie: [
    { de: 'om', text: 'înainte de predare, cineva verifică coletul', la: '2026-11-17T09:00:00Z', loc: 'între „Pregătirea coletului” și „Predarea la client”' },
    { de: 'agent', text: 'Înainte de predare, coletul se verifică.\n\nO întrebare e pe diagramă: cine îl verifică.', la: '2026-11-17T09:01:30Z', cost: 0.31 }] });
  const propuneri = c.propunerile(loc, { om: 'liviu' });
  const procesLa = c.procesLa(loc, 'livrare', '2026-09-01');
  Pr.renunta(loc, { om: 'liviu', id: m.id });
  return { propuneri, procesLa };
}

// 1.9: panoul de onboarding al profilului complet din `profil-exemplu.js`
const panouExemplu = () => require('../nucleu/profil').panou(require('./profil-exemplu').complet());
// 1.10: afișarea, cu tema și mărimea alese de om și rândurile lăsate programului
function afisareExemplu() {
  const A = require('../nucleu/afisare');
  const dir = temp('founderos-contract-afisare-');
  A.scrie({ tema: 'noapte', marime: 'mare' }, dir);
  return A.stare(dir);
}

// 1.13: memoria Tipografiei Delta (inventată), făcută prin somn cu modelul fals, și dimineața lui Sergiu, cu două vorbe
// diferite de închis; fără căi: Delta stă în `organizatii/delta`.
async function exemple113() {
  const X = require('./memoria-organizatiei-exemplu');
  const r = X.radacina(temp('founderos-contract-mo-'));
  await X.memoria(r);
  return { memorieOrganizatie: c.memoriaOrganizatiei(r.org), dimineata: c.dimineataOmului(r.org, { om: 'sergiu' }) };
}

test('contract/exemple.json e ținut la zi: are forma din contract și acoperă toate tipurile, operațiile și codurile de eroare', async () => {
  if (process.env.FOUNDEROS_SCRIE_EXEMPLE) {
    const p = poveste();
    const vechi = JSON.parse(fs.readFileSync(EXEMPLE, 'utf8'));
    const exemple = { contract: c.VERSIUNE, instantaneu: instantaneu(p.loc), operatii: Object.fromEntries(Object.keys(forma.OPERATII).map((n) => [n, p.operatii[n]])), erori: erorile(p), ...exemple16(), panou: panouExemplu(), afisare: afisareExemplu(), operatiiPregatite: p.operatiiPregatite,
      // 1.12: memoria agentului, păstrată din exemplele de dinainte (făcută de memoria-exemplu.js), la versiunea de acum
      memorie: { ...vechi.memorie, contract: c.VERSIUNE }, istoricMemorie: { ...vechi.istoricMemorie, contract: c.VERSIUNE },
      // 1.16: memoria organizației și dimineața, păstrate și ele: rândurile dimineții depind de ziua refacerii (făcute în
      // altă zi, „pagina veche” și „nota de reverificat” trec la cele din zilele trecute), iar testele paginii le citesc
      ...(vechi.dimineata && vechi.memorieOrganizatie ? { memorieOrganizatie: { ...vechi.memorieOrganizatie, contract: c.VERSIUNE }, dimineata: { ...vechi.dimineata, contract: c.VERSIUNE } } : await exemple113()) };
    fs.writeFileSync(EXEMPLE, `${JSON.stringify(exemple, null, 2)}\n`);
  }
  const exemple = JSON.parse(fs.readFileSync(EXEMPLE, 'utf8'));
  assert.deepStrictEqual(forma.verificaExemple(exemple), []);
  assert.strictEqual(exemple.contract, c.VERSIUNE);
  assert.deepStrictEqual([...new Set(exemple.instantaneu.elemente.map((e) => e.tip))].sort(), [...forma.TIPURI].sort(), 'tipurile de element din exemple acoperă toate valorile lui `tip`');
  assert.deepStrictEqual(Object.keys(exemple.operatii), Object.keys(forma.OPERATII), 'fiecare operație are un exemplu');
  assert.deepStrictEqual(Object.keys(exemple.erori), forma.CODURI);
  for (const v of Object.keys(forma.VEDERI)) assert.ok(exemple.instantaneu.vederi[v].length > 0, `vederea „${v}” are ceva în exemple`);
  assert.ok(exemple.erori.conflict.eroare.actual && exemple.erori.conflict.eroare.actual.tip === 'task');
  // 1.9: panoul din exemple e cel pe care îl face programul acum, din profilul complet al Ilincăi (date inventate)
  assert.deepStrictEqual(exemple.panou, panouExemplu());
  // 1.10: afișarea din exemple e cea pe care o dă programul acum
  assert.deepStrictEqual(exemple.afisare, afisareExemplu());
  // exemplele au aceleași chei ca un instantaneu făcut acum de program, element cu element pe tip
  const viu = instantaneu(P().loc);
  const chei = (s) => Object.fromEntries(forma.TIPURI.map((t) => [t, Object.keys(s.elemente.find((e) => e.tip === t).campuri)]));
  assert.deepStrictEqual(chei(exemple.instantaneu), chei(viu));
  // nimic de pe calculatorul pe care s-au făcut: nicio cale absolută
  assert.doesNotMatch(fs.readFileSync(EXEMPLE, 'utf8'), /[A-Za-z]:\\\\|\/tmp\/|AppData|founderos-contract-/);
  // și verificarea de sine stătătoare, cum o rulează cine ține contractul
  const r = spawnSync(process.execPath, [path.join(RADACINA, 'contract', 'verifica.js')], { encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /Contractul și exemplele se potrivesc\./);
});

// ---------- Comanda ----------

test('comanda contract.js: instantaneu, operatii, operatie, versiune; JSON la ieșire', () => {
  const loc = yobi();
  const ruleaza = (...argumente) => {
    const r = spawnSync(process.execPath, [path.join(RADACINA, 'contract.js'), ...argumente, '--loc', loc], { encoding: 'utf8', env: { ...process.env, FOUNDEROS_OM: 'Liviu', CLAUDECODE: '' } });
    return { cod: r.status, text: r.stdout, json: (() => { try { return JSON.parse(r.stdout); } catch { return null; } })() };
  };
  assert.deepStrictEqual(ruleaza('versiune'), { cod: 0, text: '{\n  "contract": "1.31"\n}\n', json: { contract: '1.31' } });
  // 1.16: lista lucrului pregătit și tabelul din specificație
  assert.deepStrictEqual(ruleaza('gesturi').json, { contract: '1.31', feluri: require('../nucleu/pregatite').publica() });
  assert.deepStrictEqual([ruleaza('gesturi', '--tabel').cod, ruleaza('gesturi', '--tabel').text], [0, `${require('../nucleu/pregatite').tabel()}\n`]);
  const lista = ruleaza('operatii');
  assert.deepStrictEqual([lista.cod, lista.json.map((o) => o.nume)], [0, Object.keys(forma.OPERATII)]);
  assert.deepStrictEqual(lista.json.find((o) => o.nume === 'task.bifeaza'), { nume: 'task.bifeaza', descriere: forma.OPERATII['task.bifeaza'].descriere, cere: ['id', 'versiune', 'pas'], poate: ['gata'] });

  // o operație: „de” e implicit omul de la calculator
  const creat = ruleaza('operatie', 'task.creeaza', JSON.stringify({ titlu: 'Sună la bancă', responsabil: 'om:liviu' }));
  assert.strictEqual(creat.cod, 0, creat.text);
  assert.deepStrictEqual(forma.verificaRaspuns('task.creeaza', creat.json), []);
  assert.deepStrictEqual([creat.json.element.campuri.creataDe, creat.json.element.campuri.creataPrin.client], ['om:liviu', 'chat']);
  // cu „de” în JSON scrie altcineva; „client” spune prin ce a venit scrierea
  const comentat = ruleaza('operatie', 'task.comenteaza', JSON.stringify({ id: creat.json.element.id, text: 'Am sunat.', de: 'rol:vanzari', client: 'punte', sesiune: 's1' }));
  assert.strictEqual(comentat.cod, 0, comentat.text);
  assert.deepStrictEqual([comentat.json.element.campuri.comentarii[0].de, comentat.json.element.campuri.istoric.at(-1).client, comentat.json.element.campuri.istoric.at(-1).sesiune], ['rol:vanzari', 'punte', 's1']);
  // un rol personal scrie cu referința asistentului
  const asistent = ruleaza('operatie', 'task.comenteaza', JSON.stringify({ id: creat.json.element.id, text: 'Am notat în calendar.', de: 'rol:personal-asistent' }));
  assert.strictEqual(asistent.json.element.campuri.comentarii[1].de, 'asistent:liviu');

  // eroarea: aceeași formă, cod de ieșire 1
  const vechi = ruleaza('operatie', 'task.modifica', JSON.stringify({ id: creat.json.element.id, versiune: 1, termen: '2026-12-01' }));
  assert.deepStrictEqual([vechi.cod, vechi.json.eroare.cod, vechi.json.eroare.actual.versiune], [1, 'conflict', 3]);
  assert.deepStrictEqual(forma.verificaEroare(vechi.json), []);
  for (const argumente of [['operatie', 'task.creeaza', '{titlu'], ['operatie', 'task.creeaza', '[1]'], ['operatie'], ['operatie', 'proces.modifica', '{}'], ['instantaneu', '--inchise', 'multe']]) {
    const r = ruleaza(...argumente);
    assert.strictEqual(r.cod, 1, argumente.join(' '));
    assert.deepStrictEqual(forma.verificaEroare(r.json), [], argumente.join(' '));
  }

  // instantaneul: omul de la calculator, taskul lui, forma întreagă
  const s = ruleaza('instantaneu');
  assert.strictEqual(s.cod, 0);
  assert.deepStrictEqual(forma.verificaInstantaneu(s.json), []);
  assert.deepStrictEqual([s.json.contract, s.json.om, s.json.vederi.taskurileMele], ['1.31', { id: 'liviu', nume: 'Liviu', primaPagina: 'cerere', vedereProces: 'lista', agentPersonal: null, agentiPersonali: [], aplicatie: 'founderos' }, [creat.json.element.cheie]]);
  // --inchise și --tot
  const T = creat.json.element;
  assert.strictEqual(ruleaza('operatie', 'task.incheie', JSON.stringify({ id: T.id, versiune: 3, rezultat: 'reusita' })).cod, 0);
  const are = (...argumente) => ruleaza('instantaneu', ...argumente).json.elemente.some((e) => e.cheie === T.cheie);
  assert.deepStrictEqual([are(), are('--inchise', '0'), are('--inchise', '0', '--tot'), are('--tot')], [true, false, true, true]);

  // ajutorul, în română; o comandă necunoscută iese cu 1
  const ajutor = ruleaza('ajutor');
  assert.strictEqual(ajutor.cod, 0);
  assert.match(ajutor.text, /Contractul founderOS pentru interfețe \(versiunea 1\.31\)/);
  for (const cuvant of ['instantaneu', 'operatii', 'operatie <nume>', 'versiune', '--inchise <zile>', '--tot', 'gesturi [--tabel]']) assert.ok(ajutor.text.includes(cuvant), cuvant);
  assert.strictEqual(ruleaza('altceva').cod, 1);
});

test('cine scrie (citirea critică din 12 nov.): asistentul personal altui om nu semnează cu numele asistentului meu; „sistem” nu vine dintr-o interfață; rolul personal are nume', () => {
  const r = temp('founderos-contract-cine-');
  const yobi = path.join(r, 'organizatii', 'yobi');
  const scrie = (rel, text) => { fs.mkdirSync(path.dirname(path.join(r, rel)), { recursive: true }); fs.writeFileSync(path.join(r, rel), text); };
  scrie('personal/loc.yaml', 'id: personal\nfel: personal\n');
  scrie('personal/roluri/personal-asistent/fisa.md', '---\nid: personal-asistent\npersonaj: "Janice"\nsemneaza: "Janice (asistenta lui Liviu)"\n---\n');
  scrie('personal/roluri/personal-coach/fisa.md', '---\nid: personal-coach\npersonaj: "Deanna"\nsemneaza: "Deanna (coach-ul lui Liviu)"\n---\n');
  scrie('organizatii/yobi/loc.yaml', 'id: yobi\nfel: organizatie\n');
  scrie('organizatii/yobi/membri.yaml', 'membri:\n  - id: liviu\n    nume: Liviu\n  - id: madalina\n    nume: Mădălina\n');
  const vechi = process.env.FOUNDEROS_OM;
  process.env.FOUNDEROS_OM = 'liviu';
  try {
    assert.strictEqual(c.cine(yobi, { de: 'asistent:liviu' }).A.semnatura, 'Janice (asistenta lui Liviu)');
    assert.strictEqual(c.cine(yobi, { de: 'asistent:madalina' }).A.semnatura, null);
    const { A, intrare } = c.cine(yobi, { de: 'sistem', titlu: 'X', responsabil: 'om:liviu' });
    assert.strictEqual(executa(yobi, 'task.creeaza', intrare, A).eroare.cod, 'validare');
    taskuri.creeaza(yobi, { titlu: 'Pregătirea discuției', responsabil: 'rol:personal-coach' }, { de: 'om:liviu' });
    const s = c.instantaneu(yobi);
    assert.strictEqual(s.actori.find((x) => x.ref === 'rol:personal-coach').nume, 'Deanna (coach-ul lui Liviu)');
  } finally { if (vechi === undefined) delete process.env.FOUNDEROS_OM; else process.env.FOUNDEROS_OM = vechi; }
});

test('1.1: proiectul, livrabilul și observația se schimbă cu versiunea citită; altfel conflict, cu elementul de acum (hotărârea din 12 nov.)', () => {
  const loc = temp('founderos-contract-v-');
  fs.writeFileSync(path.join(loc, 'loc.yaml'), 'id: v\nfel: organizatie\n');
  fs.writeFileSync(path.join(loc, 'membri.yaml'), 'membri:\n  - id: liviu\n    nume: Liviu\n');
  const P = c.executa(loc, 'proiect.creeaza', { titlu: 'CRM', responsabil: 'om:liviu' }, LIVIU).element;
  assert.strictEqual(P.versiune, 1);
  const P2 = c.executa(loc, 'proiect.modifica', { id: 'crm', versiune: 1, obiectiv: 'Un loc pentru clienți.' }, LIVIU).element;
  assert.strictEqual(P2.versiune, 2);
  const vechi = c.executa(loc, 'proiect.modifica', { id: 'crm', versiune: 1, titlu: 'Alt titlu' }, LIVIU).eroare;
  assert.deepStrictEqual([vechi.cod, vechi.camp, vechi.actual.versiune], ['conflict', 'versiune', 2]);
  assert.strictEqual(c.executa(loc, 'proiect.modifica', { id: 'crm', titlu: 'X' }, LIVIU).eroare.camp, 'versiune', 'fără versiune, refuzat');
  c.executa(loc, 'livrabil.creeaza', { proiect: 'crm', titlu: 'Lista câmpurilor' }, LIVIU);
  assert.strictEqual(c.executa(loc, 'livrabil.modifica', { id: 'crm/lista-campurilor', versiune: 2, stare: 'in_lucru' }, LIVIU).eroare.cod, 'conflict');
  const O = c.executa(loc, 'observatie.adauga', { text: 'Prețul lipsește.' }, LIVIU).element;
  assert.strictEqual(c.executa(loc, 'observatie.analizeaza', { id: O.id, versiune: 1 }, LIVIU).element.versiune, 2);
  assert.strictEqual(c.executa(loc, 'observatie.inchide', { id: O.id, versiune: 1, urmare: 'nimic' }, LIVIU).eroare.cod, 'conflict');
  assert.deepStrictEqual(forma.verificaInstantaneu(c.instantaneu(loc, { om: 'liviu' })), []);
});

test('o scriere prin contract comite fișierele ei; interfața nu știe de Git (12 nov.; pachetul 17: doar ce a scris)', () => {
  const loc = temp('founderos-contract-git-');
  fs.writeFileSync(path.join(loc, 'loc.yaml'), 'id: g\nfel: organizatie\n');
  const git = (...a) => require('child_process').execFileSync('git', a, { cwd: loc }).toString();
  git('init', '-q');
  git('-c', 'user.name=T', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'început');
  assert.ok(!c.executa(loc, 'task.creeaza', { titlu: 'Sună clientul', responsabil: 'om:liviu' }, LIVIU).eroare);
  assert.strictEqual(git('status', '--porcelain'), '?? loc.yaml\n', 'rămâne nesalvat doar ce nu e al operației');
  assert.match(git('log', '-1', '--format=%s'), /^Interfața: task\.creeaza, om:liviu/);
});

test('1.2: rulările asistenților, fișierele cazului, textul fișei rolului, locul de probă; o interfață 1.1 merge pe 1.2', () => {
  const loc = yobi();
  fs.appendFileSync(path.join(loc, 'loc.yaml'), 'proba: true\n');
  const caz = bine(executa(loc, 'caz.deschide', { proces: 'ofertare', titlu: 'Clientul Y' }, MADALINA), 'caz').element;
  const dir = path.join(loc, caz.cale.replace(/\.md$/, ''));
  scrie(dir, { 'oferta.md': '# Oferta\n\n200 de bucăți, 9 lei.\n', 'anexe/schita.png': 'PNG', 'mare.txt': 'x'.repeat(70 * 1024) });
  const acum = new Date();
  const luna = acum.toISOString().slice(0, 7);
  scrie(loc, { [`memorie/rulari/${luna}.md`]: `# Rulările\n\n- ${new Date(acum - 3600000).toISOString()} · ofertare/redactare · reusita · [task](../../taskuri/2026/t-20261112-abcd2345.md) · 0.31 $ · Ciorna e în caz.\n- ${new Date(acum - 60 * 86400000).toISOString()} · ofertare · esuata · veche\n` });
  const s = instantaneu(loc);
  assert.deepStrictEqual(forma.verificaInstantaneu(s), []);
  assert.strictEqual(s.loc.proba, true);
  const C = s.elemente.find((e) => e.cheie === caz.cheie);
  assert.deepStrictEqual(C.campuri.fisiere.map((f) => [f.nume, f.marime, f.text === null]), [['schita.png', 3, true], ['mare.txt', 70 * 1024, true], ['oferta.md', Buffer.byteLength('# Oferta\n\n200 de bucăți, 9 lei.\n'), false]]);
  assert.match(C.campuri.fisiere.find((f) => f.nume === 'oferta.md').text, /9 lei/);
  assert.strictEqual(C.campuri.fisiere[0].cale, `${caz.cale.replace(/\.md$/, '')}/anexe/schita.png`);
  assert.deepStrictEqual(s.rulari, [{ la: s.rulari[0].la, proces: 'ofertare', activitate: 'redactare', rol: 'vanzari', rezultat: 'reusita', task: 'task:t-20261112-abcd2345', cost: 0.31, rezumat: 'Ciorna e în caz.' }]);
  assert.strictEqual(c.instantaneu(loc, { tot: true }).rulari.length, 2, 'cu --tot, și cele vechi');
  assert.match(s.elemente.find((e) => e.cheie === 'rol:vanzari').campuri.text, /^# Vânzări/);
  assert.strictEqual(forma.compatibil('1.1'), true);
  assert.strictEqual(forma.compatibil('1.2'), true);
  assert.strictEqual(forma.compatibil('1.3'), true, '1.3 (pachetul 22): o interfață 1.3 merge pe 1.4');
  assert.strictEqual(forma.compatibil('1.4'), true, '1.4 (tranșa A): o interfață 1.4 merge pe 1.5');
  assert.strictEqual(forma.compatibil('1.5'), true, '1.5 (diagrama procesului): o interfață 1.5 (Zona de lucru) merge pe 1.6');
  assert.strictEqual(forma.compatibil('1.6'), true, '1.6 (diagrama, partea a doua): o interfață 1.6 merge pe 1.7');
  assert.strictEqual(forma.compatibil('1.7'), true, '1.7 (`om.aplicatie`): Zona de lucru, pe 1.7, merge pe 1.8');
  assert.strictEqual(forma.compatibil('1.8'), true, '1.8 (nivelul 1): interfața de bază, pe 1.8, merge pe 1.9');
  assert.strictEqual(forma.compatibil('1.9'), true, '1.9 (panoul de onboarding): o interfață 1.9 merge pe 1.10');
  assert.strictEqual(forma.compatibil('1.10'), true, '1.10 (afișarea): o interfață 1.10 merge pe 1.11; 10 > 9, nu „1.1”');
  assert.strictEqual(forma.compatibil('1.11'), true, '1.11 (operațiile pregătite): o interfață 1.11 merge pe 1.12');
  assert.strictEqual(forma.compatibil('1.12'), true, '1.12 (memoria asistentului): o interfață 1.12 merge pe 1.13');
  assert.strictEqual(forma.compatibil('1.13'), true, '1.13 (memoria organizației): o interfață 1.13 merge pe 1.14');
  assert.strictEqual(forma.compatibil('1.14'), true, '1.14 (propunerile lăsate) e a programului');
  assert.strictEqual(forma.compatibil('1.15'), true, '1.15 (strategia cu elementele ei): o interfață 1.15 merge pe 1.16');
  assert.strictEqual(forma.compatibil('1.16'), true, '1.16 (lucrul pregătit): pagina 2.19.0 merge pe 1.17');
  assert.strictEqual(forma.compatibil('1.17'), true, '1.17 (proiectul pregătit): pagina 2.20.0 merge pe 1.18');
  assert.strictEqual(forma.compatibil('1.18'), true, '1.18 (numele din metodologia 1.4): interfețele de azi, pe 1.18, merg pe 1.19');
  assert.strictEqual(forma.compatibil('1.19'), true, '1.19 (obiectele organizației și promisiunea): Zona de lucru, pe 1.19, merge pe 1.20');
  assert.strictEqual(forma.compatibil('1.20'), true, '1.20 (paginile nivelului 2: sesiunea de Jurnal, ieșirea propusă): merge pe 1.21');
  assert.strictEqual(forma.compatibil('1.21'), true, '1.21 (restul nivelului 2: cine ține sesiunea de Jurnal, de discutat, responsabilii): merge pe 1.22');
  assert.strictEqual(forma.compatibil('1.22'), true, '1.22 (reparațiile după proba 122: ieșirile sesiunii de Jurnal, semnătura asistentului personal): merge pe 1.23');
  assert.strictEqual(forma.compatibil('1.23'), true, '1.23 (fluxul de valoare desenat la nivel de macroproces): merge pe 1.24');
  assert.strictEqual(forma.compatibil('1.24'), true, '1.24 (Miza și Misiunea în panou, toți asistenții omului la om): merge pe 1.25');
  assert.strictEqual(forma.compatibil('1.25'), true, '1.25 (locul propunerii de task): merge pe 1.26');
  assert.strictEqual(forma.compatibil('1.26'), true, '1.26 (cazul fără activități, lucrat în afara sistemului): merge pe 1.27');
  assert.strictEqual(forma.compatibil('1.27'), true, '1.27 (ordinea benzilor pe diagramă): merge pe 1.30');
  assert.strictEqual(forma.compatibil('1.28'), true, '1.28 (decizie după decizie): merge pe 1.30');
  assert.strictEqual(forma.compatibil('1.29'), true, '1.29 (granița cu cei din afară): merge pe 1.30');
  assert.strictEqual(forma.compatibil('1.30'), true, '1.30 (procesul chemat, cu întoarcere): merge pe 1.31');
  assert.strictEqual(forma.compatibil('1.31'), true, '1.31 (numele la care vine un asistent) e a programului');
  assert.strictEqual(forma.compatibil('1.32'), false, 'o interfață mai nouă decât programul se oprește');
  assert.strictEqual(forma.compatibil('2.0'), false);
});

// ---------- 1.11: operațiile pregătite (§10, §11; S72, S84) ----------

test('operațiile pregătite: lista în instantaneul locului personal; executarea o singură dată, cu amprenta văzută; anularea; doar omul de la calculator', () => {
  const { personal, dir } = personalCuOperatii();
  const a = OPR.pregateste(dir, 'Da, vin joi.');
  const b = OPR.pregateste(dir, 'Nu pot.');
  const s = caLiviu(() => c.instantaneu(personal, { om: 'liviu' }));
  assert.deepStrictEqual(forma.verificaInstantaneu(s), []);
  assert.deepStrictEqual(s.operatiiPregatite.map((x) => [x.conector, x.id, x.amprenta]), [['proba-operatii', a.id, a.amprenta], ['proba-operatii', b.id, b.amprenta]]);
  assert.strictEqual(s.operatiiPregatite[0].prezentare, a.prezentare, 'blocul întocmai');
  assert.strictEqual(c.instantaneu(P().loc, { om: 'liviu' }).operatiiPregatite, null, 'o organizație nu are operațiile omului');
  const ex = (nume, intrare, A = LIVIU) => caLiviu(() => c.executa(personal, nume, intrare, A));
  // altă amprentă (blocul s-a schimbat după ce a fost arătat): nimic trimis
  assert.strictEqual(ex('operatie.executa', { conector: 'proba-operatii', id: a.id, amprenta: b.amprenta }).eroare.cod, 'conflict');
  // un agent sau alt om nu aprobă; o organizație nu are operațiile omului
  assert.strictEqual(ex('operatie.executa', { conector: 'proba-operatii', id: a.id, amprenta: a.amprenta }, { de: 'asistent:liviu' }).eroare.cod, 'interzis');
  assert.strictEqual(ex('operatie.executa', { conector: 'proba-operatii', id: a.id, amprenta: a.amprenta }, MADALINA).eroare.cod, 'interzis');
  assert.strictEqual(caLiviu(() => c.executa(P().loc, 'operatie.executa', { conector: 'proba-operatii', id: a.id, amprenta: a.amprenta }, LIVIU)).eroare.cod, 'interzis');
  assert.deepStrictEqual(OPR.trimise(dir), []);
  const r = ex('operatie.executa', { conector: 'proba-operatii', id: a.id, amprenta: a.amprenta });
  assert.deepStrictEqual(forma.verificaRaspuns('operatie.executa', r), []);
  assert.deepStrictEqual(r.operatie, { conector: 'proba-operatii', id: a.id, stare: 'executata', deja: false });
  assert.deepStrictEqual(ex('operatie.executa', { conector: 'proba-operatii', id: a.id, amprenta: a.amprenta }).operatie.deja, true, 'a doua apăsare nu repetă');
  assert.deepStrictEqual(OPR.trimise(dir), [{ id: a.id, text: 'Da, vin joi.' }], 'a plecat o singură dată, exact textul pregătit');
  assert.strictEqual(ex('operatie.anuleaza', { conector: 'proba-operatii', id: b.id }).operatie.stare, 'anulata');
  assert.strictEqual(ex('operatie.executa', { conector: 'proba-operatii', id: b.id, amprenta: b.amprenta }).eroare.cod, 'conflict');
  assert.deepStrictEqual(caLiviu(() => c.instantaneu(personal, { om: 'liviu' })).operatiiPregatite, []);
  assert.strictEqual(ex('operatie.executa', { conector: 'altul', id: a.id, amprenta: a.amprenta }).eroare.cod, 'inexistent');
  assert.strictEqual(ex('operatie.executa', { conector: 'proba-operatii', id: a.id }).eroare.cod, 'validare');
  // fără conector cu operații (S84: pachetul scos), lista e goală, nu o eroare
  fs.rmSync(path.join(personal, 'conectori'), { recursive: true });
  assert.deepStrictEqual(caLiviu(() => c.instantaneu(personal, { om: 'liviu' })).operatiiPregatite, []);
});
