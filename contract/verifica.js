'use strict';
// Forma contractului founderOS pentru interfețe, ca date, și verificarea ei. `founderos.d.ts` e sursa de adevăr; aici
// e aceeași formă într-un fel pe care programul îl rulează fără compilator: tipurile de element, cheile fiecărui tip,
// valorile închise și intrările operațiilor. De aici citesc `nucleu/contract.js` (ce primește o operație) și testul
// (exemplele și instantaneul adevărat au forma din contract; tipurile și tabelele de aici spun același lucru).
// În v1 verificarea se făcea cu compilatorul TypeScript al interfeței; v2 nu are dependențe, deci lista se ține aici.
// Fișierul nu cere nimic din program: folderul `contract/` se poate lua întreg într-o interfață.
// Rulare: node contract/verifica.js   (verifică exemple.json)

const VERSIUNE = '1.3';
// O interfață făcută pentru 1.x merge pe orice 1.y cu y ≥ x: o zecimală e o adăugire (README, „Schimbarea
// contractului”). Altă cifră mare, sau o zecimală mai mare decât a programului, o oprește.
function compatibil(cerut, dat = VERSIUNE) {
  const a = /^(\d+)\.(\d+)$/.exec(String(cerut || ''));
  const b = /^(\d+)\.(\d+)$/.exec(String(dat || ''));
  return !!(a && b && a[1] === b[1] && Number(a[2]) <= Number(b[2]));
}
const TIPURI = ['organizatie', 'divizie', 'macroproces', 'proces', 'subproces', 'activitate', 'caz', 'strategie', 'proiect', 'etapa', 'livrabil', 'task', 'observatie', 'rol'];
const CODURI = ['validare', 'conflict', 'interzis', 'inexistent', 'indisponibil'];
// Vederile și tipurile care pot fi rădăcini în fiecare.
const VEDERI = { operational: ['macroproces', 'proces', 'caz'], crestere: ['strategie', 'proiect'], jurnal: ['observatie'], roluri: ['rol'], taskurileMele: ['task'] };

const FELURI_DE_LUCRU = ['manual', 'asistat', 'autonom'];
const DECLANSATOARE = ['om', 'timp', 'email'];
const STARI_TASK_DESCHISE = ['de_facut', 'in_lucru', 'asteapta', 'de_verificat'];
const PRIORITATI = ['normala', 'ridicata', 'urgenta'];
const FELURI_OBSERVATIE = ['problema', 'blocaj', 'neconformitate', 'oportunitate'];
const URMARI = ['ajustare', 'task', 'proiect', 'strategie', 'nimic'];
// Stările, pe tip. Tipurile care lipsesc de aici nu au stare: la ele `stare` e null.
const STARI = {
  proces: ['activ', 'pauza', 'proba'],
  caz: ['deschis', 'inchis', 'anulat'],
  proiect: ['propus', 'activ', 'incheiat', 'oprit'],
  livrabil: ['de_facut', 'in_lucru', 'de_acceptat', 'acceptat', 'anulat'],
  task: [...STARI_TASK_DESCHISE, 'incheiata', 'anulata'],
  observatie: ['noua', 'analizata', 'inchisa'],
  rol: ['pornit', 'pregatit'],
};

// Notația valorilor: 's' text, 'n' număr, 'b' adevărat sau fals, 'o' obiect, 'k' cheia unui element, 'a' actor,
// '[s]' listă de texte, '[k]' listă de chei, '[o]' listă de obiecte, '[*]' listă, '*' orice; cu „?” la sfârșit poate
// fi și null. O listă de valori e o mulțime închisă. { o: 'parte' } e un obiect cu forma din PARTI, iar
// { l: 'parte' } o listă de asemenea obiecte.
const COMUNE = { tip: TIPURI, cheie: 'k', id: 's', titlu: 's', parinte: 'k?', stare: 's?', responsabil: 'a?', divizie: 's?', versiune: 'n?', cale: 's?', campuri: 'o' };

// Bucățile din interiorul câmpurilor. La ele se verifică doar cheile de aici; un task adus din v1 poate avea și altele.
const PARTI = {
  declansator: { fel: DECLANSATOARE, text: 's', cadenta: 's?', fereastra: 's?', ore: 's?', ziua: 'n?', deLa: 's?', subiectContine: 's?', verificaLa: 's?', casuta: 's?' },
  mandat: { faceSingur: '[s]', intreabaOmul: '[s]', nuFace: '[s]' },
  lista: { id: 's', titlu: 's' },
  pas: { id: 's', lista: 's', text: 's', executant: 's?', gata: 'b', bifatDe: 's?', bifatLa: 's?', zi: 's?', promovat: 's?' },
  comentariu: { id: 's', la: 's', de: 's', text: 's', mentiuni: '[s]' },
  contributie: { id: 's', la: 's', actor: 's', executie: 'o', dovada: 's', rezumat: 's', stare: ['gata', 'partiala', 'blocata'], pas: 's?', materiale: '[*]', amprentaCerere: 's' },
  eveniment: { la: 's', de: 's', tip: 's', ce: 's', client: 's?' },
  // 1.2: un fișier din folderul cazului; `text` doar la fișierele text mici, altfel null
  fisier: { cale: 's', nume: 's', marime: 'n', text: 's?' },
  // 1.3: schimbarea unui om înlocuită la unirea a două calculatoare (pachetul 22); `text` e gata scris pentru el
  inlocuire: { id: 's', la: 's', camp: 's', valoare: 's', pentru: 'a?', inlocuitDe: 'a?', vazuta: 's?', text: 's' },
};

// 1.2: o rulare autonomă a unui agent, din `memorie/rulari/` (cele mai noi întâi)
const REZULTATE_RULARE = ['reusita', 'esuata', 'sarita', 'blocata', 'asteapta', 'recuperata'];
const RULARE = { la: 's', proces: 's', activitate: 's?', rol: 's?', rezultat: REZULTATE_RULARE, task: 'k?', cost: 'n?', rezumat: 's?' };

// Câmpurile proprii fiecărui tip: exact acestea, nici mai multe, nici mai puține.
const CAMPURI = {
  organizatie: { fel: ['personal', 'organizatie'], limba: 's' },
  divizie: {},
  macroproces: { cod: 's?', scop: 's' },
  proces: { rezultat: 's?', declansator: { o: 'declansator' }, gazda: 's?' },
  subproces: { cand: 's?', dupa: 'k?', apoi: 'k?' },
  activitate: { rol: 's?', felDeLucru: FELURI_DE_LUCRU, intrare: 's?', rezultat: 's?', pasi: '[s]', procedura: 's', unelte: '[s]', citesteDinAfara: 'b', termenZile: 'n?' },
  caz: { proces: 's', declansator: DECLANSATOARE, deschisDe: 's', deschisLa: 's', inchisLa: 's?', rezultat: 's?', subprocese: '[s]', taskuri: '[k]', context: 's', fisiere: { l: 'fisier' } },
  strategie: { descriere: 's' },
  proiect: { obiectiv: 's', inceput: 's?', conditiiFinalizare: 's?', inchisLa: 's?', decizie: 's?', inlocuiri: { l: 'inlocuire' } },
  etapa: {},
  livrabil: { termen: 's?', criteriiAcceptare: 's?', pasi: '[s]', text: 's', inlocuiri: { l: 'inlocuire' } },
  task: {
    contract: ['task-v1'], caz: 's?', activitate: 's?', proiect: 's?', livrabil: 's?', felDeLucru: ['autonom', 'om'],
    participanti: '[s]', solicitant: 's?', continua: 's?', continuaMotiv: 's?', inceput: 's?', ziLucru: 's?', termen: 's?', durataMin: 'n?',
    prioritate: PRIORITATI, fel: 's?', motiv: 's?', verificator: 's?', rezultat: ['reusita', 'nereusita', null], explicatie: 's?', criteriu: 's?',
    cerinte: '[s]', cerere: '*', blocataDe: 's?', ordine: 'n?', recurenta: '*',
    liste: { l: 'lista' }, pasi: { l: 'pas' }, legaturi: '[o]', contributii: { l: 'contributie' }, verificari: '[o]', predare: '*', actiuni: '[o]',
    comentarii: { l: 'comentariu' }, cos: 'o?', creataDe: 's', creataLa: 's', creataPrin: 'o?', creare: 's?', actualizata: 's', modificataDe: 's',
    istoric: { l: 'eveniment' }, descriere: 's', editataInAfara: 'b', inlocuiri: { l: 'inlocuire' },
  },
  observatie: { de: 's?', despre: 's?', fel: FELURI_OBSERVATIE, urmare: [...URMARI, null], legatura: 's?', la: 's?', analizataDe: 's?', analizataLa: 's?', inchisaDe: 's?', inchisaLa: 's?', text: 's', inlocuiri: { l: 'inlocuire' } },
  rol: { personaj: 's?', functie: 's?', seOcupaDe: 's?', titular: 's?', areAgent: 'b', mandat: { o: 'mandat' }, text: 's' },
};

// ---------- Operațiile ----------

// Lista e fixă. `tip` e tipul elementului din răspuns; `cere` sunt câmpurile obligatorii ale intrării, `poate` cele
// opționale (la ele, null înseamnă „nimic”); `inPlus` e ce mai are răspunsul pe lângă `element`, `atinse` și `sterse`
// ('e' = un element sau null, 'b' = adevărat sau fals).
const TASK_NOU = {
  caz: 's', activitate: 's', proiect: 's', livrabil: 's', descriere: 's', pasi: '[*]', termen: 's', ziLucru: 's', solicitant: 's', continua: 's',
  verificator: 's', participanti: '[s]', prioritate: PRIORITATI, fel: 's', criteriu: 's', creare: 's',
};
const TASK_SCHIMBAT = {
  titlu: 's', descriere: 's', caz: 's', activitate: 's', proiect: 's', livrabil: 's', responsabil: 's', participanti: '[s]', solicitant: 's', continua: 's',
  inceput: 's', ziLucru: 's', termen: 's', durataMin: 'n', prioritate: PRIORITATI, fel: 's', stare: STARI_TASK_DESCHISE, motiv: 's', verificator: 's',
  criteriu: 's', cerinte: '[s]', cerere: 'o', blocataDe: 's', ordine: 'n', recurenta: 'o',
};
const PROIECT_SCRIS = { strategie: 's', divizie: 's', stare: STARI.proiect, inceput: 's', conditiiFinalizare: 's', etape: '[s]', obiectiv: 's', decizie: 's' };
const LIVRABIL_SCRIS = { etapa: 's', responsabil: 's', termen: 's', stare: STARI.livrabil, criteriiAcceptare: 's', pasi: '[s]', text: 's' };

const OPERATII = {
  'task.creeaza': { descriere: 'Creează un task: liber, într-un caz (cu „activitate”) sau într-un proiect (cu „livrabil”).', tip: 'task', cere: { titlu: 's', responsabil: 's' }, poate: TASK_NOU },
  'task.modifica': { descriere: 'Schimbă câmpurile unui task: starea, termenul, responsabilul, legăturile. Un task închis se redeschide cu o stare deschisă.', tip: 'task', cere: { id: 's', versiune: 'n' }, poate: TASK_SCHIMBAT },
  'task.pas': { descriere: 'Adaugă un pas în checklist (text, executant); cu „pas”, îl corectează sau, cu „sterge”, îl scoate.', tip: 'task', cere: { id: 's', versiune: 'n' }, poate: { text: 's', executant: 's', zi: 's', lista: 's', pas: 's', sterge: 'b' } },
  'task.bifeaza': { descriere: 'Bifează un pas din checklist sau, cu „gata”: false, îl debifează.', tip: 'task', cere: { id: 's', versiune: 'n', pas: 's' }, poate: { gata: 'b' } },
  'task.comenteaza': { descriere: 'Adaugă un comentariu la task.', tip: 'task', cere: { id: 's', text: 's' }, poate: { mentiuni: '[s]' } },
  'task.contribuie': { descriere: 'Scrie o contribuție în task: ce a adus cineva (un rezultat, o ciornă, o verificare).', tip: 'task', cere: { id: 's', rezumat: 's' }, poate: { stare: ['gata', 'partiala', 'blocata'], pas: 's', materiale: '[o]', agent: 's' } },
  'task.incheie': { descriere: 'Încheie taskul cu un rezultat; la taskul unui caz, încheiat cu reușită, apare taskul activității următoare sau se închide cazul.', tip: 'task', cere: { id: 's', versiune: 'n', rezultat: ['reusita', 'nereusita', 'anulata'] }, poate: { explicatie: 's', subprocese: '[s]' }, inPlus: { urmator: 'e', cazInchis: 'b' } },
  'caz.deschide': { descriere: 'Deschide un caz al unui proces și creează taskul primei activități.', tip: 'caz', cere: { proces: 's', titlu: 's' }, poate: { context: 's' }, inPlus: { task: 'e' } },
  'caz.inchide': { descriere: 'Închide un caz înainte de capăt, cu rezultatul lui.', tip: 'caz', cere: { id: 's', rezultat: 's' }, poate: {} },
  'caz.anuleaza': { descriere: 'Anulează un caz; taskurile lui deschise se anulează cu aceeași explicație.', tip: 'caz', cere: { id: 's', explicatie: 's' }, poate: {} },
  'proiect.creeaza': { descriere: 'Creează un proiect în Sistemul de Creștere.', tip: 'proiect', cere: { titlu: 's', responsabil: 's' }, poate: { id: 's', ...PROIECT_SCRIS } },
  'proiect.modifica': { descriere: 'Schimbă un proiect; închiderea (incheiat sau oprit) cere „decizie”.', tip: 'proiect', cere: { id: 's', versiune: 'n' }, poate: { titlu: 's', responsabil: 's', ...PROIECT_SCRIS } },
  'livrabil.creeaza': { descriere: 'Creează un livrabil într-un proiect.', tip: 'livrabil', cere: { proiect: 's', titlu: 's' }, poate: { id: 's', ...LIVRABIL_SCRIS } },
  'livrabil.modifica': { descriere: 'Schimbă un livrabil: starea, termenul, responsabilul, etapa, pașii.', tip: 'livrabil', cere: { id: 's', versiune: 'n' }, poate: { titlu: 's', ...LIVRABIL_SCRIS } },
  'observatie.adauga': { descriere: 'Scrie o observație în Jurnalul Operațional.', tip: 'observatie', cere: { text: 's' }, poate: { fel: FELURI_OBSERVATIE, despre: 's', subiect: 's' } },
  'observatie.analizeaza': { descriere: 'Trece o observație nouă la „analizata”: cineva a citit-o și a cântărit-o.', tip: 'observatie', cere: { id: 's', versiune: 'n' }, poate: {} },
  'observatie.inchide': { descriere: 'Închide o observație cu ce a ieșit din ea.', tip: 'observatie', cere: { id: 's', versiune: 'n', urmare: URMARI }, poate: { legatura: 's' } },
  // 1.3
  'inlocuire.vazuta': { descriere: 'Omul înlocuit la o unire a văzut rândul: nu mai apare la „Te așteaptă” și la pornirea sesiunii lui.', tip: ['task', 'proiect', 'livrabil', 'observatie'], cere: { cheie: 'k', id: 's' }, poate: {} },
};

// ---------- Verificarea ----------

const ACTOR = /^(om|rol|asistent):[a-z0-9][a-z0-9-]{0,63}$/;
const CHEIE = new RegExp(`^(${TIPURI.join('|')}):.+$`);
const eHarta = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const NUME = { s: 'un text', n: 'un număr', b: 'adevărat sau fals', o: 'un obiect', k: 'cheia unui element', a: 'un actor (om:<id>, rol:<id>, asistent:<id>)', '[s]': 'o listă de texte', '[k]': 'o listă de chei', '[o]': 'o listă de obiecte', '[*]': 'o listă', '*': 'orice' };
const cumE = (spec) => (Array.isArray(spec) ? `una dintre: ${spec.filter((x) => x !== null).join(', ')}` : NUME[String(spec).replace(/\?$/, '')]);

function potrivit(v, spec) {
  if (Array.isArray(spec)) return spec.includes(v);
  const s = spec.replace(/\?$/, '');
  if (v === null) return s !== spec || s === '*';
  switch (s) {
    case 's': return typeof v === 'string';
    case 'n': return typeof v === 'number' && Number.isFinite(v);
    case 'b': return typeof v === 'boolean';
    case 'o': return eHarta(v);
    case 'k': return typeof v === 'string' && CHEIE.test(v);
    case 'a': return typeof v === 'string' && ACTOR.test(v);
    case '[s]': return Array.isArray(v) && v.every((x) => typeof x === 'string');
    case '[k]': return Array.isArray(v) && v.every((x) => typeof x === 'string' && CHEIE.test(x));
    case '[o]': return Array.isArray(v) && v.every(eHarta);
    case '[*]': return Array.isArray(v);
    default: return s === '*';
  }
}

function oValoare(v, spec, unde, P) {
  if (eHarta(spec) && spec.o) return unObiect(v, PARTI[spec.o], unde, false, P);
  if (eHarta(spec)) {
    if (!Array.isArray(v)) return P.push(`${unde}: nu e o listă`);
    return v.forEach((x, i) => unObiect(x, PARTI[spec.l], `${unde}[${i}]`, false, P));
  }
  if (!potrivit(v, spec)) P.push(`${unde}: ${JSON.stringify(v)} nu e ${cumE(spec)}`);
  return null;
}

// Un obiect cu cheile din `campuri`; cu `exact`, fără altele.
function unObiect(v, campuri, unde, exact, P) {
  if (!eHarta(v)) { P.push(`${unde}: nu e un obiect`); return; }
  for (const [c, spec] of Object.entries(campuri)) {
    if (c in v) oValoare(v[c], spec, `${unde}.${c}`, P);
    else P.push(`${unde}: lipsește „${c}”`);
  }
  if (exact) for (const c of Object.keys(v)) if (!(c in campuri)) P.push(`${unde}: „${c}” nu e în contract`);
}

// Problemele unui element, ca texte; listă goală când are forma din contract.
function verificaElement(e, unde = 'element') {
  const P = [];
  unObiect(e, COMUNE, unde, true, P);
  if (!eHarta(e) || !TIPURI.includes(e.tip)) return P;
  if (e.cheie !== `${e.tip}:${e.id}`) P.push(`${unde}: cheia „${e.cheie}” nu e „${e.tip}:${e.id}”`);
  if (!(STARI[e.tip] || [null]).includes(e.stare)) P.push(`${unde}: starea ${JSON.stringify(e.stare)} nu e a tipului „${e.tip}”${STARI[e.tip] ? ` (${STARI[e.tip].join(', ')})` : ' (null)'}`);
  // 1.1: versiunea se verifică la scriere la task, proiect, livrabil și observație; restul nu se scrie prin contract
  const CU_VERSIUNE = ['task', 'proiect', 'livrabil', 'observatie'];
  if (!CU_VERSIUNE.includes(e.tip) && e.versiune !== null) P.push(`${unde}: doar ${CU_VERSIUNE.join(', ')} au versiune`);
  if (CU_VERSIUNE.includes(e.tip) && !Number.isInteger(e.versiune)) P.push(`${unde}: ${{ task: 'taskul', proiect: 'proiectul', livrabil: 'livrabilul', observatie: 'observația' }[e.tip]} are nevoie de versiune`);
  unObiect(e.campuri, CAMPURI[e.tip], `${unde}.campuri`, true, P);
  return P;
}

// Cheile de element din câmpurile proprii ale unui element (cele cu notația 'k' sau '[k]').
function trimiteri(e) {
  return Object.entries(CAMPURI[e.tip] || {}).flatMap(([c, spec]) => (spec === 'k?' || spec === 'k' ? [e.campuri[c]] : spec === '[k]' ? e.campuri[c] : [])).filter((x) => typeof x === 'string');
}

function verificaInstantaneu(s, unde = 'instantaneu') {
  const P = [];
  unObiect(s, { contract: [VERSIUNE], la: 's', loc: 'o', om: 'o', elemente: '[o]', actori: '[o]', vederi: 'o', rulari: '[o]', erori: '[o]' }, unde, true, P);
  if (P.length) return P;
  unObiect(s.loc, { id: 's', nume: 's', fel: ['personal', 'organizatie'], limba: 's', repetitie: 'b', proba: 'b' }, `${unde}.loc`, true, P);
  unObiect(s.om, { id: 's', nume: 's' }, `${unde}.om`, true, P);
  const chei = new Map();
  s.elemente.forEach((e, i) => {
    const aici = `${unde}.elemente[${i}]${e.cheie ? ` (${e.cheie})` : ''}`;
    P.push(...verificaElement(e, aici));
    if (chei.has(e.cheie)) P.push(`${aici}: cheia apare de două ori`);
    chei.set(e.cheie, e);
  });
  const refs = new Set();
  s.actori.forEach((a, i) => {
    unObiect(a, { ref: 'a', tip: ['om', 'rol', 'asistent'], id: 's', nume: 's', titlu: 's?', al: 's?' }, `${unde}.actori[${i}]`, true, P);
    if (refs.has(a.ref)) P.push(`${unde}.actori[${i}]: „${a.ref}” apare de două ori`);
    refs.add(a.ref);
  });
  if (s.elemente.filter((e) => e.tip === 'organizatie').length !== 1) P.push(`${unde}: are nevoie de exact un element „organizatie”`);
  for (const e of s.elemente) {
    if (!TIPURI.includes(e.tip)) continue;
    if (e.parinte !== null && !chei.has(e.parinte)) P.push(`${unde}: părintele lui ${e.cheie} („${e.parinte}”) nu e în instantaneu`);
    if (e.divizie !== null && !chei.has(`divizie:${e.divizie}`)) P.push(`${unde}: divizia lui ${e.cheie} („${e.divizie}”) nu e în instantaneu`);
    if (e.responsabil !== null && !refs.has(e.responsabil)) P.push(`${unde}: responsabilul lui ${e.cheie} („${e.responsabil}”) nu e între actori`);
    if (eHarta(e.campuri)) for (const c of trimiteri(e)) if (!chei.has(c)) P.push(`${unde}: ${e.cheie} trimite la „${c}”, care nu e în instantaneu`);
  }
  unObiect(s.vederi, Object.fromEntries(Object.keys(VEDERI).map((v) => [v, '[k]'])), `${unde}.vederi`, true, P);
  for (const [v, tipuri] of Object.entries(VEDERI)) {
    for (const c of Array.isArray(s.vederi[v]) ? s.vederi[v] : []) {
      if (!chei.has(c)) P.push(`${unde}.vederi.${v}: „${c}” nu e în instantaneu`);
      else if (!tipuri.includes(chei.get(c).tip)) P.push(`${unde}.vederi.${v}: „${c}” nu e ${tipuri.join(' sau ')}`);
    }
  }
  s.rulari.forEach((x, i) => {
    unObiect(x, RULARE, `${unde}.rulari[${i}]`, true, P);
    if (typeof x.task === 'string' && !chei.has(x.task) && !x.task.startsWith('task:')) P.push(`${unde}.rulari[${i}]: „${x.task}” nu e cheia unui task`);
  });
  s.erori.forEach((x, i) => unObiect(x, { cale: 's', mesaj: 's' }, `${unde}.erori[${i}]`, true, P));
  return P;
}

function verificaEroare(r, unde = 'eroare') {
  const P = [];
  unObiect(r, { eroare: 'o' }, unde, true, P);
  if (P.length) return P;
  unObiect(r.eroare, { cod: CODURI, mesaj: 's', camp: 's?', actual: 'o?' }, `${unde}.eroare`, true, P);
  if (eHarta(r.eroare.actual)) P.push(...verificaElement(r.eroare.actual, `${unde}.eroare.actual`));
  if (r.eroare.actual && r.eroare.cod !== 'conflict') P.push(`${unde}.eroare: „actual” vine doar la conflict`);
  return P;
}

// Răspunsul unei operații reușite: elementul cerut, celelalte elemente schimbate și cheile celor dispărute.
function verificaRaspuns(nume, r, unde = `raspuns ${nume}`) {
  const op = OPERATII[nume];
  if (!op) return [`${unde}: „${nume}” nu e o operație a contractului`];
  const P = [];
  const inPlus = op.inPlus || {};
  unObiect(r, { element: 'o', atinse: '[o]', sterse: '[k]', ...Object.fromEntries(Object.entries(inPlus).map(([c, t]) => [c, t === 'e' ? 'o?' : t])) }, unde, true, P);
  if (P.length) return P;
  P.push(...verificaElement(r.element, `${unde}.element`));
  if (![].concat(op.tip).includes(r.element.tip)) P.push(`${unde}.element: e „${r.element.tip}”, nu „${[].concat(op.tip).join('” sau „')}”`);
  r.atinse.forEach((e, i) => P.push(...verificaElement(e, `${unde}.atinse[${i}]`)));
  for (const [c, t] of Object.entries(inPlus)) if (t === 'e' && r[c] !== null) P.push(...verificaElement(r[c], `${unde}.${c}`));
  return P;
}

// Ce e greșit în intrarea unei operații: { cod, mesaj, camp } sau null. Un câmp necunoscut ori protejat e refuzat, nu
// ignorat cu un succes aparent: `interzis` când e un câmp al elementului pe care operația nu-l scrie, altfel `validare`.
function verificaIntrare(nume, intrare) {
  const op = OPERATII[nume];
  if (!op) return { cod: 'validare', mesaj: `„${nume}” nu e o operație a contractului.`, camp: 'operatie' };
  if (!eHarta(intrare)) return { cod: 'validare', mesaj: 'Intrarea unei operații e un obiect JSON.', camp: null };
  for (const [c, spec] of Object.entries(op.cere)) {
    const v = intrare[c];
    if (v === undefined || v === null || (typeof v === 'string' && !v.trim())) return { cod: 'validare', mesaj: `Lipsește „${c}”.`, camp: c };
    if (!potrivit(v, spec)) return { cod: 'validare', mesaj: `„${c}” e ${cumE(spec)}.`, camp: c };
  }
  for (const [c, v] of Object.entries(intrare)) {
    if (c in op.cere) continue;
    if (!(c in op.poate)) {
      const alElementului = c in COMUNE || [].concat(op.tip).some((t) => c in CAMPURI[t]);
      return alElementului
        ? { cod: 'interzis', mesaj: `Câmpul „${c}” nu se scrie prin „${nume}”.`, camp: c }
        : { cod: 'validare', mesaj: `Câmp necunoscut: „${c}”.`, camp: c };
    }
    if (v !== null && !potrivit(v, op.poate[c])) return { cod: 'validare', mesaj: `„${c}” e ${cumE(op.poate[c])}.`, camp: c };
  }
  return null;
}

// Fișierul de exemple: un instantaneu complet, fiecare operație cu intrarea și răspunsul ei, câte o eroare pe cod.
function verificaExemple(ex) {
  const P = [];
  unObiect(ex, { contract: [VERSIUNE], instantaneu: 'o', operatii: 'o', erori: 'o' }, 'exemple', true, P);
  if (P.length) return P;
  P.push(...verificaInstantaneu(ex.instantaneu, 'exemple.instantaneu'));
  const tipuri = new Set((ex.instantaneu.elemente || []).map((e) => e.tip));
  for (const t of TIPURI) if (!tipuri.has(t)) P.push(`exemple.instantaneu: niciun element de tipul „${t}”`);
  for (const nume of Object.keys(OPERATII)) {
    const o = ex.operatii[nume];
    if (!eHarta(o)) { P.push(`exemple.operatii: lipsește „${nume}”`); continue; }
    unObiect(o, { intrare: 'o', raspuns: 'o' }, `exemple.operatii.${nume}`, true, P);
    const gresit = verificaIntrare(nume, o.intrare);
    if (gresit) P.push(`exemple.operatii.${nume}.intrare: ${gresit.mesaj}`);
    if (eHarta(o.raspuns)) P.push(...verificaRaspuns(nume, o.raspuns, `exemple.operatii.${nume}.raspuns`));
  }
  for (const nume of Object.keys(ex.operatii)) if (!OPERATII[nume]) P.push(`exemple.operatii: „${nume}” nu e o operație a contractului`);
  for (const cod of CODURI) {
    if (!eHarta(ex.erori[cod])) { P.push(`exemple.erori: lipsește „${cod}”`); continue; }
    P.push(...verificaEroare(ex.erori[cod], `exemple.erori.${cod}`));
    if (ex.erori[cod].eroare && ex.erori[cod].eroare.cod !== cod) P.push(`exemple.erori.${cod}: codul e „${ex.erori[cod].eroare.cod}”`);
  }
  if (ex.erori.conflict && ex.erori.conflict.eroare && !ex.erori.conflict.eroare.actual) P.push('exemple.erori.conflict: lipsește „actual”, starea de acum a elementului');
  return P;
}

module.exports = {
  VERSIUNE, compatibil, RULARE, REZULTATE_RULARE, TIPURI, CODURI, VEDERI, STARI, COMUNE, CAMPURI, PARTI, OPERATII, FELURI_DE_LUCRU, DECLANSATOARE, STARI_TASK_DESCHISE, PRIORITATI, FELURI_OBSERVATIE, URMARI,
  verificaElement, verificaInstantaneu, verificaRaspuns, verificaEroare, verificaIntrare, verificaExemple,
};

if (require.main === module) {
  const probleme = verificaExemple(JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'exemple.json'), 'utf8')));
  if (probleme.length) { console.error(`${probleme.join('\n')}\nExemplele nu respectă contractul.`); process.exit(1); }
  console.log('Contractul și exemplele se potrivesc.');
}
