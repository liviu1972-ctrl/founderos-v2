'use strict';
// Jurnalul Operațional (planul rescrierii, §3): observațiile din execuție, câte un fișier în
// `jurnal-operational/<an>/<AAAA-LL-ZZ>-<subiect>.md`. Aici scrie și agentul, când vede ceva de schimbat în model:
// el lucrează în execuție, iar procesele, activitățile și proiectele le schimbă oamenii (arhitectura, §4, regula 5).
// O observație trece prin stările: nouă, analizată, de discutat (pusă pentru sesiunea de Jurnal), închisă; la
// închidere se spune ce a ieșit din ea (o ajustare, un task, un proiect, o informație pentru strategie sau nimic).
// Actorul, erorile cu cod și scrierea sub blocare sunt cele de la taskuri.
//
// Memoria organizației (docs/memoria-organizatiei.md §4, §9): o observație poate fi despre un rol (`rol:<id>`) și poate
// purta două vorbe care se contrazic, cu oamenii lor (`vorbe`), alegeri simple (`alegeri`) și recomandarea agentului cu
// motivul ei (`recomandare`, `motiv`); se închide atunci într-un singur pas, cu alegerea făcută (`alegere`). O constatare
// nouă pe un subiect deja deschis se adaugă la observația deschisă (`adaugaLa`, `aduna`), nu face alta. Cine a scris-o
// (`de` și `adaugari`) află cum s-a închis din antet: `inchisa_de`, `inchisa_la`, `urmare`, `alegere`, `sesiune_jurnal`
// (numele vechi, `sedinta`, de dinainte de 1 dec., se citește mai departe și se rescrie cu cel nou la prima schimbare).
// Nimic de aici nu face taskuri.

const fs = require('fs');
const path = require('path');
const antet = require('./antet');
const { ID, ID_TASK, ID_CAZ, cale } = require('./structura');
const { subLacat } = require('./lacat');
const { slug } = require('./om');

const FELURI = ['problema', 'blocaj', 'neconformitate', 'oportunitate'];
const STARI = ['noua', 'analizata', 'de_discutat', 'inchisa'];
const STARI_DESCHISE = ['noua', 'analizata', 'de_discutat'];
const URMARI = ['ajustare', 'task', 'proiect', 'strategie', 'nimic'];
const ORDINE = ['tip', 'id', 'versiune', 'subiect', 'de', 'semnatura', 'despre', 'fel', 'stare', 'urmare', 'alegere', 'legatura', 'sesiune_jurnal', 'la',
  'vorbe', 'recomandare', 'motiv', 'alegeri', 'pregatire', 'adaugari', 'analizata_de', 'analizata_la', 'de_discutat_de', 'de_discutat_la', 'inchisa_de', 'inchisa_la'];
// Cele patru ieșiri ale unei observații în sesiunea de Jurnal (metodologia 1.4, §9), cu numele din aplicație, și urmarea
// cu care se închide observația la fiecare (contractul 1.20, pregătirea asistentului de sistem).
const IESIRI = ['lamurire', 'task', 'proiect', 'model'];
const URMARE_IESIRII = { lamurire: 'nimic', task: 'task', proiect: 'proiect', model: 'ajustare' };
const MAX_GASIT = 8;
const ACTOR = /^(om|rol|asistent):[a-z0-9][a-z0-9-]{0,63}$/;
const ID_OBSERVATIE = /^\d{4}-\d{2}-\d{2}-[a-z0-9][a-z0-9-]{0,63}$/;
// Despre ce e observația: se verifică forma, nu existența (procesul poate fi tocmai cel care lipsește).
// `founderos` (hotărârea lui Liviu, 30 nov.): observația e despre programul founderOS, nu despre ceva din loc; de ea
// se ocupă responsabilul organizației, ca la una fără `despre`, iar dezvoltarea o citește cu `despreFounderos`.
const FOUNDEROS = 'founderos';
const id = ID.source.slice(1, -1);
const DESPRE = new RegExp(`^(?:${FOUNDEROS}|(?:proces|macroproces|strategie|proiect|rol):${id}|(?:activitate|subproces|livrabil):${id}/${id}|caz:${ID_CAZ.source.slice(1, -1)})$`);
const MAX_ALEGERI = 6;
const MAX_RAND = 300;

const eroare = (cod, mesaj) => Object.assign(new Error(mesaj), { cod });
const moment = (d = new Date()) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
// Ziua din id e a calculatorului (ora locală): „observația de azi” e cea scrisă azi, pentru omul de aici.
const azi = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const gol = (v) => v === null || v === undefined || String(v).trim() === '';
const text = (v) => (gol(v) ? null : String(v).trim());
const eHarta = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const peRand = (v) => String(v).replace(/\s+/g, ' ').trim();

function actor(A = {}) {
  if (A.de !== 'sistem' && !ACTOR.test(String(A.de))) throw eroare('validare', `Cine scrie trebuie să fie „om:<id>”, „rol:<id>”, „asistent:<id>” sau „sistem”, nu „${A.de}”.`);
  return { de: A.de, semnatura: text(A.semnatura) };
}

// Observația o scrie oricine; o analizează și o închid oamenii (§7: „Oamenii o analizează și o închid”).
function unOm(A) {
  const a = actor(A);
  if (!/^om:/.test(a.de)) throw eroare('validare', `O observație o analizează și o închide un om („om:<id>”), nu „${a.de}”.`);
  return a;
}

const lacatul = (loc) => path.join(loc, '.git', 'founderos-jurnal.lock');
const exista = (loc, rel) => fs.existsSync(path.join(loc, rel));

// Vorbele care se contrazic: [{ om, text }], omul fără „om:”. Alegerile: texte scurte, pe un rând.
const vorbeDin = (v) => (Array.isArray(v) ? v : []).filter(eHarta).map((x) => ({ om: text(x.om), text: text(x.text) })).filter((x) => x.om && x.text);
const alegeriDin = (v) => (Array.isArray(v) ? v : []).map(text).filter(Boolean);
const adaugariDin = (v) => (Array.isArray(v) ? v : []).filter(eHarta).map((x) => ({ de: text(x.de), la: text(x.la) })).filter((x) => x.de);

function citeste(loc, rel) {
  const { date: d, corp } = antet.citeste(loc, rel);
  if (d.tip !== 'observatie') throw new Error(`${rel} nu e o observație`);
  return {
    id: path.basename(rel, '.md'), subiect: text(d.subiect), de: text(d.de), semnatura: text(d.semnatura), despre: text(d.despre), fel: text(d.fel) || 'problema', stare: text(d.stare) || 'noua',
    urmare: text(d.urmare), legatura: text(d.legatura), la: text(d.la), analizataDe: text(d.analizata_de), analizataLa: text(d.analizata_la),
    inchisaDe: text(d.inchisa_de), inchisaLa: text(d.inchisa_la), versiune: Number.isInteger(d.versiune) && d.versiune > 0 ? d.versiune : 1,
    // contractul 1.4: lămurirea scrisă la închidere stă în corp, sub „## Lămurirea”; textul observației e restul
    text: TITLU_LAMURIRE.test(corp) ? require('./model').faraSectiune(corp, 'Lămurirea') : corp,
    lamurire: TITLU_LAMURIRE.test(corp) ? require('./model').sectiune(corp, 'Lămurirea') || null : null, cale: rel,
    // memoria organizației (P1)
    deDiscutatDe: text(d.de_discutat_de), deDiscutatLa: text(d.de_discutat_la), sesiuneJurnal: text(d.sesiune_jurnal) || text(d.sedinta),
    vorbe: vorbeDin(d.vorbe), recomandare: text(d.recomandare), motiv: text(d.motiv), alegeri: alegeriDin(d.alegeri), alegere: text(d.alegere),
    adaugari: adaugariDin(d.adaugari), pregatire: pregatireDin(d.pregatire),
  };
}

// Pregătirea sesiunii de Jurnal (contractul 1.20; metodologia 1.4, §9, „pregătirea”, prima activitate a procesului
// periodic al sesiunii, a asistentului de sistem): ce a găsit agentul la observație, ce s-ar întâmpla la fiecare din cele patru
// ieșiri și ieșirea pe care o propune, cu motivul. Citită îngăduitor: ce nu se înțelege lipsește.
function pregatireDin(v) {
  if (!eHarta(v)) return null;
  const ce = eHarta(v.ce) ? Object.fromEntries(IESIRI.map((k) => [k, text(v.ce[k])]).filter(([, t]) => t)) : {};
  const t = eHarta(v.task) && text(v.task.titlu) ? { titlu: text(v.task.titlu), responsabil: ACTOR.test(String(v.task.responsabil)) ? String(v.task.responsabil) : null } : null;
  // 1.22: proiectul de la ieșirea „proiect”: titlul și strategia sub care ar sta (id-ul ei), dacă le-a spus agentul
  const p = eHarta(v.proiect) && (text(v.proiect.titlu) || ID.test(String(v.proiect.strategie)))
    ? { titlu: text(v.proiect.titlu), strategie: ID.test(String(v.proiect.strategie)) ? String(v.proiect.strategie) : null } : null;
  return {
    de: text(v.de), la: text(v.la), gasit: (Array.isArray(v.gasit) ? v.gasit : []).map(text).filter(Boolean).slice(0, MAX_GASIT), ce,
    propune: IESIRI.includes(text(v.propune)) ? text(v.propune) : null, motiv: text(v.motiv), task: t, proiect: p,
  };
}
const TITLU_LAMURIRE = /^##[ \t]+Lămurirea[ \t]*$/m;

// Observațiile locului, de la cea mai veche, și fișierele care nu se pot citi: se raportează, nu dispar în tăcere.
// Varianta lăsată de sincronizare (`<id>.varianta-<om>-<zi>.md`) nu e o a doua observație.
function cuErori(loc) {
  const observatii = [];
  const erori = [];
  const dir = path.join(loc, cale.jurnal());
  if (!fs.existsSync(dir)) return { observatii, erori };
  for (const an of fs.readdirSync(dir, { withFileTypes: true }).filter((x) => x.isDirectory() && /^\d{4}$/.test(x.name)).map((x) => x.name).sort()) {
    for (const f of fs.readdirSync(path.join(dir, an)).filter((x) => x.endsWith('.md') && !x.includes('.varianta-')).sort()) {
      const rel = `${cale.jurnal()}/${an}/${f}`;
      try { observatii.push(citeste(loc, rel)); } catch (e) { erori.push({ cale: rel, mesaj: e.message }); }
    }
  }
  return { observatii, erori };
}

// lista(loc) → toate; lista(loc, { stare: 'noua' }) sau { stare: ['noua', 'analizata'] } → doar cele în starea cerută.
function lista(loc, { stare } = {}) {
  const stari = stare == null ? null : [].concat(stare);
  if (stari) for (const s of stari) if (!STARI.includes(s)) throw eroare('validare', `Starea unei observații e una dintre: ${STARI.join(', ')}; nu „${s}”.`);
  return cuErori(loc).observatii.filter((o) => !stari || stari.includes(o.stare));
}

const ilizibile = (loc) => cuErori(loc).erori;

function gaseste(loc, idObs) {
  const rel = ID_OBSERVATIE.test(String(idObs)) ? cale.observatie(idObs) : null;
  if (!rel || !exista(loc, rel)) throw eroare('lipsa', `Nu există observația „${idObs}”.`);
  return citeste(loc, rel);
}

// Subiectul nespus se ia din primele cuvinte ale textului.
const subiectDin = (t) => t.split(/\s+/).slice(0, 5).join(' ');
const subiectul = (input, t) => slug(text(input.subiect) || subiectDin(t)).slice(0, 48).replace(/-+$/, '');

// Vorbele, alegerile și recomandarea din intrare, verificate: { vorbe?, alegeri?, recomandare?, motiv? }, doar ce s-a dat.
function deHotarat(input, inainte = {}) {
  const out = {};
  if (input.vorbe !== undefined) {
    if (!Array.isArray(input.vorbe) || input.vorbe.some((x) => !eHarta(x) || gol(x.om) || gol(x.text))) throw eroare('validare', '„vorbe” e o listă de { om, text }: ce a spus fiecare om.');
    out.vorbe = input.vorbe.map((x) => {
      const om = String(x.om).trim().replace(/^om:/, '');
      if (!ID.test(om)) throw eroare('validare', `În „vorbe”, „om” e id-ul unui om („luciana” sau „om:luciana”), nu „${x.om}”.`);
      return { om, text: peRand(x.text).slice(0, MAX_RAND) };
    });
  }
  if (input.alegeri !== undefined) {
    if (!Array.isArray(input.alegeri) || input.alegeri.some(gol)) throw eroare('validare', '„alegeri” e o listă de texte scurte, câte unul pe alegere.');
    out.alegeri = [...new Set(input.alegeri.map((x) => peRand(x).slice(0, MAX_RAND)))];
    if (out.alegeri.length < 2 || out.alegeri.length > MAX_ALEGERI) throw eroare('validare', `O observație are între 2 și ${MAX_ALEGERI} alegeri, nu ${out.alegeri.length}.`);
  }
  if (input.recomandare !== undefined) out.recomandare = gol(input.recomandare) ? undefined : peRand(input.recomandare).slice(0, MAX_RAND);
  if (input.motiv !== undefined) out.motiv = gol(input.motiv) ? undefined : peRand(input.motiv).slice(0, MAX_RAND);
  const alegeri = out.alegeri || inainte.alegeri || [];
  const rec = 'recomandare' in out ? out.recomandare : inainte.recomandare;
  if (rec && alegeri.length && !alegeri.includes(rec)) throw eroare('validare', `Recomandarea e una din alegeri (${alegeri.map((x) => `„${x}”`).join(', ')}), nu „${rec}”.`);
  if (out.motiv && !rec) throw eroare('validare', '„motiv” însoțește recomandarea: fără „recomandare”, nu are la ce se referi.');
  return out;
}

// input: { text, fel? (implicit problema), despre?, subiect?, vorbe?, alegeri?, recomandare?, motiv? }
// Id-ul: <AAAA-LL-ZZ>-<subiectul, fără diacritice>; al doilea cu același subiect în aceeași zi primește „-2”.
function adauga(loc, input = {}, A) {
  const a = actor(A);
  const t = text(input.text);
  if (!t) throw eroare('validare', 'Observația are nevoie de „text”: ce s-a văzut.');
  const fel = gol(input.fel) ? 'problema' : input.fel;
  if (!FELURI.includes(fel)) throw eroare('validare', `Felul observației e unul dintre: ${FELURI.join(', ')}; nu „${fel}”.`);
  const despre = text(input.despre);
  if (despre && !DESPRE.test(despre)) throw eroare('validare', `„despre” e „proces:<id>”, „activitate:<proces>/<id>”, „subproces:<proces>/<id>”, „macroproces:<id>”, „caz:<id>”, „strategie:<id>”, „proiect:<id>”, „livrabil:<proiect>/<id>”, „rol:<id>” sau „founderos”; nu „${despre}”.`);
  // `cheie` (somnul, raportul 93): subiectul după care se adună observațiile și din care se face id-ul, când titlul dat
  // la „subiect” e altul (întrebarea pe limba omului, la o contrazicere)
  const subiect = subiectul({ subiect: text(input.cheie) || input.subiect }, t);
  if (!subiect) throw eroare('validare', 'Din text nu iese un subiect pentru numele fișierului; dă-l la „subiect”.');
  const h = deHotarat(input);
  return subLacat(lacatul(loc), () => {
    const zi = azi();
    let idObs = `${zi}-${subiect}`;
    for (let n = 2; exista(loc, cale.observatie(idObs)); n++) idObs = `${zi}-${subiect}-${n}`;
    // subiectul dat se ține (raportul 30a): e titlul observației în aplicații; nedat, titlul e începutul textului.
    // 1.22 (proba 122): asistentul unui om semnează cu numele lui („Tudor”), ca pe calculatorul colegului, unde fișa
    // lui nu e, observația să nu poarte „Asistentul”
    const semnatura = /^asistent:/.test(a.de) ? a.semnatura || undefined : undefined;
    const d = { tip: 'observatie', id: idObs, versiune: 1, subiect: text(input.subiect) || undefined, de: a.de, semnatura, despre, fel, stare: 'noua', urmare: null, legatura: null, la: moment(), ...h };
    antet.scrie(loc, cale.observatie(idObs), d, t, { ordine: ORDINE });
    return gaseste(loc, idObs);
  });
}

// Schimbă antetul unei observații sub blocare; textul ei rămâne cum a fost scris, afară de `corpul`.
// Versiunea trimisă trebuie să fie cea de acum (§13); fără ea (din chat), nu se verifică.
function schimba(loc, idObs, aplica, versiune, corpul = (c) => c) {
  return subLacat(lacatul(loc), () => {
    const o = gaseste(loc, idObs);
    if (versiune !== undefined && versiune !== o.versiune) throw Object.assign(eroare('conflict', `Observația s-a schimbat între timp (versiunea ${o.versiune}, nu ${versiune}). Citește-o din nou.`), { cheie: `observatie:${o.id}`, camp: 'versiune' });
    const { date, corp } = antet.citeste(loc, o.cale);
    const d = aplica(o, { ...date });
    if (!d) return o;
    d.versiune = o.versiune + 1;
    antet.scrie(loc, o.cale, d, corpul(corp, o), { ordine: ORDINE });
    return gaseste(loc, idObs);
  });
}

// O observație nouă devine analizată: cineva a citit-o și a cântărit-o. Analizată deja (sau pusă de discutat), rămâne cum e.
function analizeaza(loc, idObs, A, versiune) {
  const a = unOm(A);
  return schimba(loc, idObs, (o, d) => {
    if (o.stare === 'inchisa') throw eroare('validare', `Observația „${o.id}” e închisă.`);
    if (o.stare !== 'noua') return null;
    return { ...d, stare: 'analizata', analizata_de: a.de, analizata_la: moment() };
  }, versiune);
}

// Responsabilul socotește că e nevoie de un proiect sau de schimbarea modelului: o pune de discutat, pentru următoarea
// sesiune de Jurnal (metodologia, §9). E o regulă a aplicațiilor și a sesiunii, nu o oprire aici: o închidere din
// chat nu se refuză (specificația, §7).
function deDiscutat(loc, idObs, A, versiune) {
  const a = unOm(A);
  return schimba(loc, idObs, (o, d) => {
    if (o.stare === 'inchisa') throw eroare('validare', `Observația „${o.id}” e închisă.`);
    if (o.stare === 'de_discutat') return null;
    return { ...d, stare: 'de_discutat', de_discutat_de: a.de, de_discutat_la: moment() };
  }, versiune);
}

// Alegerea dată la închidere: textul uneia din alegeri sau numărul ei (de la 1), ca omul s-o poată spune „cu un cuvânt”.
function alegereaDin(o, v) {
  const s = peRand(v);
  if (!o.alegeri.length) throw eroare('validare', `Observația „${o.id}” nu are alegeri; se închide cu „urmare”.`);
  const n = /^\d{1,2}$/.test(s) ? Number(s) : null;
  const gasita = n ? o.alegeri[n - 1] : o.alegeri.find((x) => x === s) || o.alegeri.find((x) => x.toLowerCase() === s.toLowerCase());
  if (!gasita) throw eroare('validare', `Alegerea e una din: ${o.alegeri.map((x, i) => `${i + 1}. „${x}”`).join(', ')}; nu „${s}”.`);
  return gasita;
}

// input: { urmare: ajustare | task | proiect | strategie | nimic, legatura?: id-ul taskului sau al proiectului născut din ea,
//          lamurire?: textul lămuririi (1.4: prima din cele patru ieșiri din aplicație, scrisă ca urmarea „nimic”, §7),
//          alegere?: una din alegerile observației (textul sau numărul ei); fără „urmare”, urmarea e „nimic”,
//          sesiune_jurnal?: id-ul sesiunii de Jurnal în care s-a hotărât (îl pune sesiunea de Jurnal) }
function inchide(loc, idObs, input = {}, A) {
  const a = unOm(A);
  const cuAlegere = !gol(input.alegere);
  if (!URMARI.includes(input.urmare) && !(cuAlegere && gol(input.urmare))) throw eroare('validare', `Închiderea cere „urmare”: ${URMARI.join(', ')}.`);
  const urmare = gol(input.urmare) ? 'nimic' : input.urmare;
  const lamurire = text(input.lamurire);
  const corpul = lamurire ? (c) => `${String(c || '').replace(/\s*$/, '')}\n\n## Lămurirea\n\n${lamurire}\n` : undefined;
  const legatura = text(input.legatura);
  if (legatura && !ID_TASK.test(legatura) && !ID.test(legatura)) throw eroare('validare', `„legatura” e id-ul unui task sau al unui proiect; nu „${legatura}”.`);
  if (legatura && urmare === 'task' && !ID_TASK.test(legatura)) throw eroare('validare', `La urmarea „task”, „legatura” e id-ul taskului (t-AAAALLZZ-xxxxxxxx); nu „${legatura}”.`);
  const sesiuneJurnal = text(input.sesiune_jurnal);
  return schimba(loc, idObs, (o, d) => {
    if (o.stare === 'inchisa') throw eroare('validare', `Observația „${o.id}” e deja închisă (urmare: ${o.urmare || 'nespusă'}).`);
    const alegere = cuAlegere ? alegereaDin(o, input.alegere) : undefined;
    // numele vechi al câmpului (`sedinta`) nu se mai scrie
    return { ...d, stare: 'inchisa', urmare, alegere, legatura, sesiune_jurnal: sesiuneJurnal || text(d.sesiune_jurnal) || text(d.sedinta) || undefined, sedinta: undefined, inchisa_de: a.de, inchisa_la: moment() };
  }, input.versiune, corpul);
}

// Pregătirea sesiunii de Jurnal la o observație deschisă (contractul 1.20): o scrie asistentul de sistem (sau oricine), o dată
// înainte de sesiune; una nouă o înlocuiește pe cea veche. Nu schimbă starea observației și nu hotărăște nimic: omul
// alege ieșirea în sesiunea de Jurnal. input: { gasit: [text], ce: { lamurire?, task?, proiect?, model? }, propune?,
// motiv?, task?: { titlu, responsabil? }, proiect?: { titlu?, strategie? } (1.22) }
function pregateste(loc, idObs, input = {}, A) {
  const a = actor(A);
  if (!eHarta(input)) throw eroare('validare', 'Pregătirea e un obiect: { gasit, ce, propune, motiv }.');
  const gasit = input.gasit === undefined ? [] : input.gasit;
  if (!Array.isArray(gasit) || gasit.some(gol)) throw eroare('validare', '„gasit” e o listă de texte: ce a găsit asistentul, câte unul pe rând.');
  if (gasit.length > MAX_GASIT) throw eroare('validare', `„gasit” are cel mult ${MAX_GASIT} rânduri.`);
  if (input.ce !== undefined && !eHarta(input.ce)) throw eroare('validare', `„ce” spune ce s-ar întâmpla la fiecare ieșire: { ${IESIRI.join(', ')} }.`);
  const ce = {};
  for (const [k, v] of Object.entries(input.ce || {})) {
    if (!IESIRI.includes(k)) throw eroare('validare', `Ieșirile sunt ${IESIRI.join(', ')}; nu „${k}”.`);
    if (!gol(v)) ce[k] = peRand(v).slice(0, MAX_RAND);
  }
  const propune = text(input.propune);
  if (propune && !IESIRI.includes(propune)) throw eroare('validare', `„propune” e una din ieșiri: ${IESIRI.join(', ')}; nu „${propune}”.`);
  const motiv = text(input.motiv);
  if (motiv && !propune) throw eroare('validare', '„motiv” însoțește ieșirea propusă: fără „propune”, nu are la ce se referi.');
  let task;
  if (input.task != null) {
    if (!eHarta(input.task) || gol(input.task.titlu)) throw eroare('validare', '„task” e { titlu, responsabil? }: taskul de la ieșirea „task”.');
    if (input.task.responsabil != null && !ACTOR.test(String(input.task.responsabil))) throw eroare('validare', `Responsabilul taskului e „om:<id>” sau „rol:<id>”, nu „${input.task.responsabil}”.`);
    task = { titlu: peRand(input.task.titlu).slice(0, 200), responsabil: input.task.responsabil || undefined };
  }
  // 1.22: proiectul de la ieșirea „proiect”, cu titlul și strategia sub care ar sta (una din model); fără ea, „deocamdată fără”
  let proiect;
  if (input.proiect != null) {
    if (!eHarta(input.proiect) || (gol(input.proiect.titlu) && gol(input.proiect.strategie))) throw eroare('validare', '„proiect” e { titlu?, strategie? }: proiectul de la ieșirea „proiect”.');
    const st = text(input.proiect.strategie);
    if (st && !require('./model').strategii(loc).some((s) => s.id === st)) throw eroare('validare', `Strategia „${st}” nu există; fără ea, proiectul rămâne „deocamdată fără” strategie.`);
    proiect = { titlu: gol(input.proiect.titlu) ? undefined : peRand(input.proiect.titlu).slice(0, 200), strategie: st || undefined };
  }
  return schimba(loc, idObs, (o, d) => {
    if (o.stare === 'inchisa') throw eroare('validare', `Observația „${o.id}” e închisă; pregătirea e pentru cele de discutat.`);
    return { ...d, pregatire: { de: a.de, la: moment(), gasit: gasit.map((x) => peRand(x).slice(0, MAX_RAND)), ce, propune: propune || undefined, motiv: motiv ? motiv.slice(0, MAX_RAND) : undefined, task, proiect } };
  }, input.versiune);
}

// Hotărârea luată într-o sesiune de Jurnal încă deschisă se poate lua înapoi („Mă răzgândesc”, contractul 1.20): o
// observație închisă în acea sesiune redevine de discutat, fără urmare, alegere, legătură și lămurire. Doar
// `sesiune-jurnal.js` o cheamă, cu sesiunea deschisă.
function redeschide(loc, idObs, idS, A) {
  const a = unOm(A);
  return schimba(loc, idObs, (o, d) => {
    if (o.stare !== 'inchisa' || o.sesiuneJurnal !== idS) throw eroare('validare', `Observația „${o.id}” nu e hotărâtă în sesiunea de Jurnal „${idS}”.`);
    return { ...d, stare: 'de_discutat', urmare: null, alegere: undefined, legatura: null, sesiune_jurnal: undefined, sedinta: undefined, inchisa_de: undefined, inchisa_la: undefined, de_discutat_de: a.de, de_discutat_la: moment() };
  }, undefined, (c) => (TITLU_LAMURIRE.test(c) ? `${require('./model').faraSectiune(c, 'Lămurirea').replace(/\s*$/, '')}\n` : c));
}

// O constatare nouă la o observație deschisă: textul se adaugă la sfârșitul ei, cu ziua și cine a spus-o; vorbele și
// alegerile noi se adaugă la cele de acum, fără dubluri; recomandarea nouă o înlocuiește pe cea veche. Aceeași
// constatare, venită a doua oară (somnul rulat de două ori, captarea repetată din v1), nu se mai adaugă.
// input: { text, vorbe?, alegeri?, recomandare?, motiv? }
function adaugaLa(loc, idObs, input = {}, A) {
  const a = actor(A);
  const t = text(input.text);
  if (!t) throw eroare('validare', 'Constatarea are nevoie de „text”: ce s-a văzut în plus.');
  return schimba(loc, idObs, (o, d) => {
    if (o.stare === 'inchisa') throw eroare('validare', `Observația „${o.id}” e închisă; o constatare nouă face o observație nouă.`);
    // alegerile: cele de acum, apoi cele noi (verificate împreună, ca listă întreagă)
    const alegeri = input.alegeri === undefined ? [...o.alegeri] : deHotarat({ alegeri: [...o.alegeri, ...(Array.isArray(input.alegeri) ? input.alegeri : [input.alegeri])] }).alegeri;
    const h = deHotarat({ vorbe: input.vorbe, recomandare: input.recomandare, motiv: input.motiv }, { alegeri, recomandare: o.recomandare });
    const vorbe = [...o.vorbe];
    for (const v of h.vorbe || []) if (!vorbe.some((x) => x.om === v.om && x.text === v.text)) vorbe.push(v);
    const nou = !o.text.includes(t);
    const schimbate = nou || vorbe.length !== o.vorbe.length || alegeri.length !== o.alegeri.length || ('recomandare' in h && h.recomandare !== (o.recomandare || undefined)) || ('motiv' in h && h.motiv !== (o.motiv || undefined));
    if (!schimbate) return null;
    const r = { ...d };
    if (vorbe.length) r.vorbe = vorbe;
    if (alegeri.length) r.alegeri = alegeri;
    if ('recomandare' in h) r.recomandare = h.recomandare;
    if ('motiv' in h) r.motiv = h.motiv;
    if (nou) r.adaugari = [...o.adaugari, { de: a.de, la: moment() }];
    return r;
  }, input.versiune, (c, o) => (o.text.includes(t) ? c : `${String(c || '').replace(/\s*$/, '')}\n\n**Adăugat la ${azi()}, de ${a.de}:** ${t}\n`));
}

// Subiectul unei observații, cum e în id (fără zi și fără sufixul „-2”).
const peSubiect = (o, s) => { const rest = o.id.slice(11); return rest === s || new RegExp(`^${s}-\\d+$`).test(rest); };

// Observația deschisă pe același subiect (și despre același element, când e spus), sau null.
function deschisaPe(loc, { subiect, cheie, text: t, despre } = {}) {
  const s = subiectul({ subiect: text(cheie) || subiect }, String(t || ''));
  if (!s) return null;
  const d = text(despre);
  return lista(loc, { stare: STARI_DESCHISE }).find((o) => peSubiect(o, s) && (o.despre || null) === d) || null;
}

// Observația închisă de curând (în ultimele `zile`) pe același subiect și despre același element, sau null: somnul nu
// scrie alta pe un subiect abia închis (raportul 93; memoria organizației §1, principiul 8).
function inchisaDeCurandPe(loc, { subiect, cheie, text: t, despre } = {}, { zile = 30, acum = new Date() } = {}) {
  const s = subiectul({ subiect: text(cheie) || subiect }, String(t || ''));
  if (!s) return null;
  const d = text(despre);
  const prag = acum.getTime() - zile * 864e5;
  return lista(loc, { stare: 'inchisa' }).filter((o) => peSubiect(o, s) && (o.despre || null) === d && o.inchisaLa && Date.parse(o.inchisaLa) >= prag)
    .sort((a, b) => String(a.inchisaLa).localeCompare(String(b.inchisaLa))).pop() || null;
}

// Pentru somn și pentru agenți: dacă subiectul e deja deschis, constatarea se adaugă acolo; altfel, observație nouă.
// Întoarce { observatie, adaugata }.
function aduna(loc, input = {}, A) {
  const o = deschisaPe(loc, input);
  if (!o) return { observatie: adauga(loc, input, A), adaugata: false };
  const { subiect, cheie, fel, despre, ...rest } = input;
  return { observatie: adaugaLa(loc, o.id, rest, A), adaugata: true };
}

// Cine a scris observația, ca să afle cum s-a închis: autorul ei și cei care au adăugat constatări, fiecare o dată.
const autori = (o) => [...new Set([o.de, ...o.adaugari.map((x) => x.de)].filter(Boolean))];

// Observațiile închise după un moment (pentru rândul de dimineață al autorilor): cine, când, cu ce ieșire.
const inchiseDupa = (loc, dupa) => lista(loc, { stare: 'inchisa' }).filter((o) => o.inchisaLa && (!dupa || o.inchisaLa > dupa));

// Cine se ocupă de observație și cine o vede (metodologia, §9), socotit din `despre`, fără să fie scris în ea.
const cine = (loc, o) => require('./responsabil').cine(loc, o.despre);

// Puntea spre dezvoltare (hotărârea lui Liviu, 30 nov.; §7): observațiile deschise cu `despre: founderos` din toate
// locurile unei instalări (`personal` și `organizatii\*`), pentru sesiunea de dezvoltare. Doar citire: nu scrie nimic
// în instalare. Un fișier care nu se poate citi se spune, cu locul lui, nu se sare în tăcere.
// Întoarce lista [{ loc, id, stare, la, de, fel, subiect, text }] sau, cu fișiere ilizibile, { observatii, ilizibile }.
function despreFounderos(instalare) {
  const { locurile } = require('./structura');
  const radacina = path.resolve(String(instalare || ''));
  if (!instalare || !fs.existsSync(radacina)) throw eroare('lipsa', `Nu găsesc instalarea „${instalare || ''}”: dă rădăcina ei, de exemplu --instalare C:\\founderos.`);
  const observatii = [];
  const ilizibileToate = [];
  for (const loc of locurile(path.join(radacina, 'personal'))) {
    const numele = path.basename(loc);
    const { observatii: toate, erori } = cuErori(loc);
    for (const o of toate) {
      if (o.despre !== FOUNDEROS || !STARI_DESCHISE.includes(o.stare)) continue;
      observatii.push({ loc: numele, id: o.id, stare: o.stare, la: o.la, de: o.de, fel: o.fel, subiect: o.subiect, text: o.text });
    }
    for (const e of erori) ilizibileToate.push({ loc: numele, ...e });
  }
  observatii.sort((a, b) => String(a.la).localeCompare(String(b.la)));
  return ilizibileToate.length ? { observatii, ilizibile: ilizibileToate } : observatii;
}

module.exports = {
  adauga, adaugaLa, aduna, deschisaPe, inchisaDeCurandPe, lista, analizeaza, deDiscutat, inchide, gaseste, ilizibile, autori, inchiseDupa, cine, despreFounderos,
  pregateste, redeschide, FELURI, STARI, STARI_DESCHISE, URMARI, ID_OBSERVATIE, DESPRE, FOUNDEROS, IESIRI, URMARE_IESIRII,
};
