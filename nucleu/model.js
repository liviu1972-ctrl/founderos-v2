'use strict';
// Modelul organizației, doar citire (planul rescrierii, §4): Sistemul Operațional (macroprocese, procese, activități)
// și Sistemul de Creștere (strategii, proiecte, livrabile), plus diviziile. Ierarhia e în antet, nu în foldere: un
// părinte poate lipsi oricând (proces fără macroproces, activitate fără pași, organizație fără nimic definit).
// Id-ul unui element e numele fișierului sau al folderului lui, fiindcă de acolo se compun căile; ce scrie antetul
// altfel apare la `verifica`. Un fișier care nu se poate citi nu oprește lista: apare tot la `verifica`.
// Din ceasul v1 vin cititul cadenței și al lui `verifica_la`, pașii de sub „## Pașii” și verificările registrului
// (rol fără fișă, gazdă care nu e om al locului), mutate pe proces și pe activitățile lui.

const fs = require('fs');
const path = require('path');
const { frontmatter } = require('./yaml');
const { ID, cale, dateLoc, membri, felulLocului } = require('./structura');

const FELURI_DE_LUCRU = ['manual', 'asistat', 'autonom'];
const STARI_PROCES = ['activ', 'pauza', 'proba'];
const DECLANSATOARE = ['om', 'timp', 'email'];
const AUTOMATE = ['timp', 'email'];
const FERESTRE = { 'zi-lucratoare': 'în zi lucrătoare', noaptea: 'noaptea', oricand: 'oricând' };
const STARI_PROIECT = ['propus', 'activ', 'incheiat', 'oprit'];
const STARI_PROIECT_DESCHISE = ['propus', 'activ'];
const STARI_LIVRABIL = ['de_facut', 'in_lucru', 'de_acceptat', 'acceptat', 'anulat'];
const STARI_LIVRABIL_DESCHISE = ['de_facut', 'in_lucru', 'de_acceptat'];
// Acțiunile care scot ceva din organizație: o activitate care citește din afară nu le poate avea (ce citește poate
// fi scris de oricine, iar agentul lucrează fără om de față).
// Acțiunile care trimit în afară, din orice pachet de conector: `trimite-…` și partajarea (§11).
const { trimiteInAfara: TRIMITE } = require('./conectori');
const LIMITA_HARTA = 2500;

const eroare = (cod, mesaj) => Object.assign(new Error(mesaj), { cod });
const eHarta = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const text = (v) => (v === null || v === undefined || eHarta(v) || Array.isArray(v) || String(v).trim() === '' ? null : String(v).trim());
const lista = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]).map(text).filter(Boolean);
const curat = (s, max = 600) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max);
const peRand = (s) => curat(s, 200);

// ---------- Cadența și verificarea emailului, ca în ceasul v1 ----------

function cadenta(v) {
  if (v === 'zilnic') return { tip: 'zilnic', n: 1 };
  if (v === 'saptamanal') return { tip: 'saptamanal', n: 7 };
  if (v === 'lunar') return { tip: 'lunar', n: 30 };
  const m = /^la-(\d{1,3})-zile$/.exec(String(v || ''));
  if (m && Number(m[1]) >= 2 && Number(m[1]) <= 365) return { tip: 'zile', n: Number(m[1]) };
  return null;
}

// Intervalul de ore al unui proces pe timp („7-9”: între 7 și 9; hotărârea arhitectului, 09) → { de, pana } sau null.
// Cel puțin o oră, în aceeași zi.
function ore(v) {
  const m = /^\s*(\d{1,2})\s*-\s*(\d{1,2})\s*$/.exec(String(v || ''));
  if (!m) return null;
  const de = Number(m[1]);
  const pana = Number(m[2]);
  return de >= 0 && pana <= 24 && pana > de ? { de, pana } : null;
}

// Ziua fixă a unui proces lunar („ziua: 1”; hotărârea arhitectului, 13) → 1–28 sau null.
function ziua(v) {
  const n = /^\s*\d{1,2}\s*$/.test(String(v == null ? '' : v)) ? Number(v) : NaN;
  return n >= 1 && n <= 28 ? n : null;
}

// „30m”, „4h”, „1d” → minute; cel puțin o oră, cât bate ceasul.
function minute(v) {
  const m = /^\s*(\d{1,4})\s*([mhd])\s*$/.exec(String(v || ''));
  if (!m) return null;
  const n = Number(m[1]) * { m: 1, h: 60, d: 1440 }[m[2]];
  return n >= 60 ? n : null;
}

// ---------- Corpul: secțiuni și pași ----------

// Textul de sub un titlu „## …”, până la următorul titlu de nivelul unu sau doi.
function sectiune(corp, tipar) {
  const m = new RegExp(`^##[ \\t]+(?:${tipar})[ \\t]*\\r?\\n([\\s\\S]*?)(?=^#{1,2}[ \\t]|$(?![\\s\\S]))`, 'm').exec(String(corp || '').normalize('NFC'));
  return m ? m[1].trim() : '';
}

const faraSectiune = (corp, tipar) => String(corp || '').normalize('NFC')
  .replace(new RegExp(`^##[ \\t]+(?:${tipar})[ \\t]*(?:\\r?\\n[\\s\\S]*?)?(?=^#{1,2}[ \\t]|$(?![\\s\\S]))`, 'm'), '').trim();

const TITLU_PASI = /^##[ \t]+Pa[sșş]ii?[ \t]*$/;
const PAS = /^\s*(?:[-*]|\d+[.)])\s+(?:\[[ xX]?\]\s+)?(.*\S)\s*$/;

// Desparte corpul în pașii de sub „## Pași” (sau „## Pașii”, cum le scria v1) și restul textului. Pași sunt rândurile
// secțiunii care încep cu „-”, „*” sau un număr; un rând indentat, imediat sub un pas, îl continuă. Orice alt rând,
// din secțiune sau din afara ei, e text. Fără secțiune, lista e goală: o activitate fără pași e permisă.
function desparte(corp) {
  const pasii = [];
  const rest = [];
  let gasita = false;
  let inSectiune = false;
  let inPas = false;
  for (const l of String(corp || '').normalize('NFC').split(/\r?\n/)) {
    if (/^#{1,2}[ \t]/.test(l)) {
      inSectiune = !gasita && TITLU_PASI.test(l);
      inPas = false;
      if (inSectiune) { gasita = true; continue; }
    }
    if (inSectiune) {
      const m = PAS.exec(l);
      if (m) { pasii.push(m[1]); inPas = true; continue; }
      if (inPas && /^\s+\S/.test(l)) { pasii[pasii.length - 1] += ` ${l.trim()}`; continue; }
      inPas = false;
    }
    rest.push(l);
  }
  return { pasi: pasii.map((x) => curat(x, 300)), rest: rest.join('\n').replace(/\n{3,}/g, '\n\n').trim() };
}

// Pașii unei activități sau ai unui livrabil: devin checklistul taskului.
const pasi = (corp) => desparte(corp).pasi;

// ---------- Cititul fișierelor ----------

// Elementele unui folder: fișierele `.md`. Varianta lăsată de sincronizare (`<id>.varianta-<om>-<zi>.md`) nu e un
// al doilea element.
function fisiere(loc, rel) {
  const dir = path.join(loc, rel);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((f) => f.isFile() && f.name.endsWith('.md') && !f.name.includes('.varianta-')).map((f) => f.name.slice(0, -3)).sort();
}

function foldere(loc, rel) {
  const dir = path.join(loc, rel);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).filter((f) => f.isDirectory()).map((f) => f.name).sort();
}

const exista = (loc, rel) => fs.existsSync(path.join(loc, rel));

// Antetul așa cum e scris, ținut lângă element pentru `verifica` (id-ul din antet, câmpurile necitite), fără să
// încarce forma pe care o văd ceilalți.
const BRUT = new WeakMap();

// Citește un element; `face` îi dă forma. Un fișier care nu se poate citi se adună la `erori` și lista merge mai departe.
function unul(loc, rel, face, erori) {
  try {
    const { date, corp } = frontmatter(fs.readFileSync(path.join(loc, rel), 'utf8'));
    const d = eHarta(date) ? date : {};
    const el = face(d, corp || '');
    BRUT.set(el, d);
    return el;
  } catch (e) {
    if (erori) erori.push(`${rel}: nu se poate citi (${e.message})`);
    return null;
  }
}

// ---------- Macroprocese, divizii, strategii ----------

const simple = (dir, caleDe, face) => (loc, erori) => fisiere(loc, dir)
  .map((id) => unul(loc, caleDe(id), (d, corp) => ({ id, titlu: text(d.titlu) || id, ...face(d, corp), cale: caleDe(id) }), erori)).filter(Boolean);

const citesteMacroprocese = simple(cale.macroprocese(), cale.macroproces, (d, corp) => ({ cod: text(d.cod), scop: corp.trim() }));
const citesteDivizii = simple('divizii', cale.divizie, (d) => ({ responsabil: text(d.responsabil) }));
const citesteStrategii = simple(cale.strategii(), cale.strategie, (d, corp) => ({ descriere: corp.trim() }));

// Macroprocesele, în ordinea codului lor (MP01…), apoi a id-ului.
const macroprocese = (loc) => citesteMacroprocese(loc).sort((a, b) => (a.cod || '~').localeCompare(b.cod || '~') || a.id.localeCompare(b.id));
const divizii = (loc) => citesteDivizii(loc);
const strategii = (loc) => citesteStrategii(loc);

// ---------- Procese și activități ----------

function declansator(v) {
  const d = eHarta(v) ? v : { fel: v };
  return {
    fel: text(d.fel) || 'om', cadenta: text(d.cadenta), fereastra: text(d.fereastra), ore: text(d.ore), ziua: text(d.ziua), de_la: text(d.de_la),
    subiect_contine: text(d.subiect_contine), verifica_la: text(d.verifica_la), casuta: text(d.casuta),
  };
}

function formaProces(id, d) {
  const dec = declansator(d.declansator);
  return {
    id, titlu: text(d.titlu) || id, macroproces: text(d.macroproces), divizie: text(d.divizie), stare: text(d.stare) || 'activ',
    rezultat: text(d.rezultat), declansator: dec,
    // modelul cu care ceasul rulează activitățile autonome ale procesului (13); fără el, cel din loc.yaml, apoi al contului
    model: text(d.model),
    // gazda are sens doar la declanșator automat; nespusă, e organizația (administratorul agenților)
    gazda: text(d.gazda) || (AUTOMATE.includes(dec.fel) ? 'organizatie' : null),
    activitati: [...new Set(lista(d.activitati))],
    subprocese: (Array.isArray(d.subprocese) ? d.subprocese : []).filter(eHarta)
      .map((s) => ({ id: text(s.id), dupa: text(s.dupa), cand: text(s.cand), activitati: [...new Set(lista(s.activitati))], apoi: text(s.apoi) })),
    cale: cale.proces(id),
  };
}

const citesteProcese = (loc, erori) => foldere(loc, cale.procese()).filter((id) => exista(loc, cale.proces(id)))
  .map((id) => unul(loc, cale.proces(id), (d) => formaProces(id, d), erori)).filter(Boolean);

const procese = (loc) => citesteProcese(loc);

function proces(loc, id) {
  const rel = ID.test(String(id)) ? cale.proces(id) : null;
  if (!rel || !exista(loc, rel)) throw eroare('lipsa', `Nu există procesul „${id}”.`);
  const erori = [];
  const p = unul(loc, rel, (d) => formaProces(id, d), erori);
  if (!p) throw eroare('validare', erori[0]);
  return p;
}

// Activitățile numite în proces, în ordine: principalele, apoi ale subproceselor. [{ id, subproces }]
function ordinea(p) {
  const vazute = new Set();
  const out = [];
  const pune = (id, subproces) => { if (!vazute.has(id)) { vazute.add(id); out.push({ id, subproces }); } };
  for (const a of p.activitati) pune(a, null);
  for (const s of p.subprocese) for (const a of s.activitati) pune(a, s.id);
  return out;
}

function formaActivitate(procesId, id, subproces, d, corp) {
  return {
    id, proces: procesId, subproces, titlu: text(d.titlu) || id, rol: text(d.rol),
    felDeLucru: text(d.fel_de_lucru) || 'asistat', intrare: text(d.intrare), rezultat: text(d.rezultat),
    unelte: lista(d.unelte_permise), citesteDinAfara: d.citeste_din_afara === true,
    termenZile: Number.isInteger(d.termen_zile) && d.termen_zile >= 0 ? d.termen_zile : null,
    pasi: pasi(corp), procedura: sectiune(corp, 'Procedura'), cale: cale.activitate(procesId, id),
  };
}

const citesteActivitate = (loc, procesId, id, subproces, erori) => unul(loc, cale.activitate(procesId, id), (d, corp) => formaActivitate(procesId, id, subproces, d, corp), erori);

// Activitățile unui proces, în ordinea din `proces.md`. Una numită acolo, dar fără fișier, lipsește din listă (și
// apare la `verifica`).
function activitatileProcesului(loc, p, erori) {
  return ordinea(p).filter((x) => ID.test(x.id) && exista(loc, cale.activitate(p.id, x.id)))
    .map((x) => citesteActivitate(loc, p.id, x.id, x.subproces, erori)).filter(Boolean);
}

// `procesul` e id-ul procesului (sau procesul deja citit).
const activitati = (loc, procesul) => activitatileProcesului(loc, eHarta(procesul) ? procesul : proces(loc, procesul));

function activitate(loc, procesId, id) {
  const rel = ID.test(String(procesId)) && ID.test(String(id)) ? cale.activitate(procesId, id) : null;
  if (!rel || !exista(loc, rel)) throw eroare('lipsa', `Nu există activitatea „${id}” în procesul „${procesId}”.`);
  let subproces = null;
  try { subproces = (ordinea(proces(loc, procesId)).find((x) => x.id === id) || {}).subproces || null; } catch { /* activitatea se citește și fără proces */ }
  const erori = [];
  const a = citesteActivitate(loc, procesId, id, subproces, erori);
  if (!a) throw eroare('validare', erori[0]);
  return a;
}

// ---------- Proiecte și livrabile ----------

// Versiunea unui fișier scris prin comenzi (proiect, livrabil, observație), verificată la scriere ca la task (§13).
// Un fișier de dinainte, fără ea, e la versiunea 1.
const versiunea = (d) => (Number.isInteger(d.versiune) && d.versiune > 0 ? d.versiune : 1);

function formaProiect(id, d, corp) {
  return {
    id, titlu: text(d.titlu) || id, strategie: text(d.strategie), divizie: text(d.divizie), responsabil: text(d.responsabil),
    stare: text(d.stare) || 'activ', inceput: text(d.inceput), conditii: text(d.conditii_finalizare), etape: [...new Set(lista(d.etape))],
    inchisLa: text(d.inchis_la), decizie: text(d.decizie), obiectiv: sectiune(corp, 'Obiectiv'), versiune: versiunea(d), cale: cale.proiect(id),
  };
}

const citesteProiecte = (loc, erori) => foldere(loc, cale.proiecte()).filter((id) => exista(loc, cale.proiect(id)))
  .map((id) => unul(loc, cale.proiect(id), (d, corp) => formaProiect(id, d, corp), erori)).filter(Boolean);

const proiecte = (loc) => citesteProiecte(loc);

function proiect(loc, id) {
  const rel = ID.test(String(id)) ? cale.proiect(id) : null;
  if (!rel || !exista(loc, rel)) throw eroare('lipsa', `Nu există proiectul „${id}”.`);
  const erori = [];
  const p = unul(loc, rel, (d, corp) => formaProiect(id, d, corp), erori);
  if (!p) throw eroare('validare', erori[0]);
  return p;
}

function formaLivrabil(proiectId, id, d, corp) {
  return {
    id, proiect: proiectId, titlu: text(d.titlu) || id, etapa: text(d.etapa), responsabil: text(d.responsabil), termen: text(d.termen),
    stare: text(d.stare) || 'de_facut', criterii: text(d.criterii_acceptare), ...(({ pasi: ps, rest }) => ({ pasi: ps, text: rest }))(desparte(corp)),
    versiune: versiunea(d), cale: cale.livrabil(proiectId, id),
  };
}

const citesteLivrabile = (loc, proiectId, erori) => fisiere(loc, cale.livrabile(proiectId))
  .map((id) => unul(loc, cale.livrabil(proiectId, id), (d, corp) => formaLivrabil(proiectId, id, d, corp), erori)).filter(Boolean);

function livrabile(loc, proiectId) {
  if (!ID.test(String(proiectId)) || !exista(loc, cale.proiect(proiectId))) throw eroare('lipsa', `Nu există proiectul „${proiectId}”.`);
  return citesteLivrabile(loc, proiectId);
}

function livrabil(loc, proiectId, id) {
  const l = ID.test(String(id)) ? livrabile(loc, proiectId).find((x) => x.id === id) : null;
  if (!l) throw eroare('lipsa', `Nu există livrabilul „${id}” în proiectul „${proiectId}”.`);
  return l;
}

// ---------- Rolurile ----------

function fisa(loc, rol) {
  try { return ID.test(String(rol)) ? frontmatter(fs.readFileSync(path.join(loc, cale.fisa(rol)), 'utf8')).date || {} : null; } catch { return null; }
}

// Titularul rolului: omul care ocupă rolul și primește excepțiile. `null` când rolul nu are fișă sau titular.
function titular(loc, rol) {
  const d = fisa(loc, rol);
  return d ? text(d.titular) : null;
}

// Un rol pregătit (`stare: pregatit` în fișă) e făcut, dar nepornit: nu primește treburi și nu are agent (§7).
const pregatit = (loc, rol) => { const d = fisa(loc, rol); return !!d && d.stare === 'pregatit'; };

// ---------- Verificarea ----------

// Ce ar face programul să greșească sau să ghicească. Mesajele: „<cale>: <ce e greșit>”.
function verifica(loc) {
  const probleme = [];
  const brut = (el) => BRUT.get(el) || {};
  // id-ul din antet, când e scris, e numele fișierului; iar numele are forma id-urilor
  const id = (el, nume) => {
    const scris = brut(el).id;
    if (!ID.test(el.id)) probleme.push(`${el.cale}: numele ${nume} („${el.id}”) nu e un id: litere mici, cifre și cratimă`);
    if (scris !== undefined && scris !== null && String(scris) !== el.id) probleme.push(`${el.cale}: id-ul din antet („${scris}”) nu e numele ${nume} („${el.id}”)`);
  };

  const mp = citesteMacroprocese(loc, probleme);
  const dv = citesteDivizii(loc, probleme);
  const st = citesteStrategii(loc, probleme);
  for (const x of [...mp, ...dv, ...st]) id(x, 'fișierului');
  const are = (lista_, x) => lista_.some((y) => y.id === x);
  const trimiteri = (el) => {
    if (el.macroproces && !are(mp, el.macroproces)) probleme.push(`${el.cale}: macroprocesul „${el.macroproces}” nu există`);
    if (el.strategie && !are(st, el.strategie)) probleme.push(`${el.cale}: strategia „${el.strategie}” nu există`);
    if (el.divizie && !are(dv, el.divizie)) probleme.push(`${el.cale}: divizia „${el.divizie}” nu există`);
  };

  // --- Sistemul Operațional ---
  for (const f of foldere(loc, cale.procese())) if (!exista(loc, cale.proces(f))) probleme.push(`${cale.dirProces(f)}: lipsește proces.md`);
  const dl = dateLoc(loc);
  for (const p of citesteProcese(loc, probleme)) {
    const pb = (m) => probleme.push(`${p.cale}: ${m}`);
    id(p, 'folderului');
    trimiteri(p);
    if (!STARI_PROCES.includes(p.stare)) pb(`stare „${p.stare}”: ${STARI_PROCES.join(', ')}`);
    if (!DECLANSATOARE.includes(p.declansator.fel)) pb(`declansator.fel „${p.declansator.fel}”: ${DECLANSATOARE.join(', ')}`);

    const numite = ordinea(p);
    const activ = new Map();
    for (const x of numite) {
      if (!ID.test(x.id) || !exista(loc, cale.activitate(p.id, x.id))) { pb(`activitatea „${x.id}” nu are fișier în activitati/`); continue; }
      const a = citesteActivitate(loc, p.id, x.id, x.subproces, probleme);
      if (a) activ.set(x.id, a);
    }
    for (const f of fisiere(loc, cale.activitati(p.id))) {
      if (numite.some((x) => x.id === f)) continue;
      probleme.push(`${cale.activitate(p.id, f)}: activitatea nu e numită în proces.md (la activitati sau la un subproces)`);
      const a = citesteActivitate(loc, p.id, f, null, probleme);
      if (a) activ.set(f, a);
    }

    for (const a of activ.values()) {
      const ab = (m) => probleme.push(`${a.cale}: ${m}`);
      id(a, 'fișierului');
      const f = a.rol ? fisa(loc, a.rol) : null;
      if (a.rol && !f) ab(`rolul „${a.rol}” nu are fișă în loc (${cale.fisa(a.rol)})`);
      if (!FELURI_DE_LUCRU.includes(a.felDeLucru)) ab(`fel_de_lucru „${a.felDeLucru}”: ${FELURI_DE_LUCRU.join(', ')}`);
      if (a.felDeLucru === 'autonom' && !a.rol) ab('o activitate autonomă are nevoie de un rol, al cărui agent o face');
      if (a.felDeLucru === 'autonom' && f && f.agent === false) ab(`rolul „${a.rol}” nu are agent (agent: false), deci activitatea nu poate fi autonomă`);
      const trimit = a.unelte.filter(TRIMITE);
      if (a.citesteDinAfara && trimit.length) ab(`citește din afară, deci nu poate avea în unelte_permise acțiuni care trimit în afară (${trimit.join(', ')})`);
    }

    for (const s of p.subprocese) {
      if (!s.id || !ID.test(s.id)) pb(`subprocesul „${s.id || ''}” nu are un id: litere mici, cifre și cratimă`);
      if (s.dupa && !p.activitati.includes(s.dupa)) pb(`subprocesul „${s.id || ''}”: „dupa: ${s.dupa}” nu e o activitate principală a procesului`);
      // pachetul 22: după ultima activitate a subprocesului, ștafeta continuă de la „apoi”, o activitate principală
      if (s.apoi && !p.activitati.includes(s.apoi)) pb(`subprocesul „${s.id || ''}”: „apoi: ${s.apoi}” nu e o activitate principală a procesului`);
      if (s.apoi && s.activitati.some((a) => p.activitati.includes(a))) pb(`subprocesul „${s.id || ''}” are „apoi”, deci activitățile lui sunt doar ale lui, nu și principale`);
      // fără activități, subprocesul n-ar face nimic
      if (!s.activitati.length) pb(`subprocesul „${s.id || ''}” nu are activități`);
      if (s.id && p.subprocese.filter((x) => x.id === s.id).length > 1 && p.subprocese.find((x) => x.id === s.id) === s) pb(`subprocesul „${s.id}” e scris de mai multe ori`);
    }

    if (AUTOMATE.includes(p.declansator.fel)) {
      const dec = p.declansator;
      const prima = p.activitati[0];
      if (!prima) pb('la declanșator automat e nevoie de o primă activitate, autonomă');
      else if (activ.has(prima) && activ.get(prima).felDeLucru !== 'autonom') pb(`la declanșator automat, prima activitate („${prima}”) trebuie să fie autonomă, nu „${activ.get(prima).felDeLucru}”`);
      if (dec.fel === 'timp' && !cadenta(dec.cadenta)) pb(`cadența „${dec.cadenta || ''}” nu se citește (zilnic, saptamanal, lunar, la-N-zile)`);
      if (dec.fel === 'timp' && !(dec.ore && !dec.fereastra) && !Object.hasOwn(FERESTRE, dec.fereastra || '')) pb(`fereastra „${dec.fereastra || ''}”: ${Object.keys(FERESTRE).join(', ')}, sau un interval de ore (ore: 7-9)`);
      if (dec.fel === 'timp' && dec.ore && !ore(dec.ore)) pb(`orele „${dec.ore}”: un interval în aceeași zi, de exemplu 7-9`);
      if (dec.fel === 'timp' && dec.ziua && (!ziua(dec.ziua) || (cadenta(dec.cadenta) || {}).tip !== 'lunar')) pb(`ziua „${dec.ziua}”: doar la cadența lunară, între 1 și 28`);
      if (dec.fel === 'email' && !dec.de_la) pb('lipsește de_la (adresa exactă a expeditorului)');
      if (dec.fel === 'email' && !minute(dec.verifica_la)) pb(`verifica_la „${dec.verifica_la || ''}”: de exemplu 4h sau 1d, cel puțin o oră`);
      // din v1: o gazdă care nu e om al locului nu rulează niciodată și nu apare nicăieri
      const om = p.gazda && p.gazda !== 'organizatie' ? p.gazda : text(dl.admin_agenti);
      // în spațiul personal, fără gazdă spusă, rulează omul locului (§8)
      if (!om && dl.fel === 'personal') { /* omul locului */ }
      else if (!om) pb('nu se știe pe contul cui rulează (gazda, sau admin_agenti în loc.yaml)');
      else if (exista(loc, 'membri.yaml') && !membri(loc).includes(om)) pb(`gazda „${om}” nu e un om al locului (membri.yaml)`);
    }
  }

  // --- Sistemul de Creștere ---
  for (const f of foldere(loc, cale.proiecte())) if (!exista(loc, cale.proiect(f))) probleme.push(`${cale.dirProiect(f)}: lipsește proiect.md`);
  for (const p of citesteProiecte(loc, probleme)) {
    id(p, 'folderului');
    trimiteri(p);
    if (!STARI_PROIECT.includes(p.stare)) probleme.push(`${p.cale}: stare „${p.stare}”: ${STARI_PROIECT.join(', ')}`);
    for (const l of citesteLivrabile(loc, p.id, probleme)) {
      id(l, 'fișierului');
      if (!STARI_LIVRABIL.includes(l.stare)) probleme.push(`${l.cale}: stare „${l.stare}”: ${STARI_LIVRABIL.join(', ')}`);
      if (l.etapa && p.etape.length && !p.etape.includes(l.etapa)) probleme.push(`${l.cale}: etapa „${l.etapa}” nu e numită în proiect (etape: ${p.etape.join(', ')})`);
    }
  }
  // §7: rolul fără agent e al omului; n-are personaj și voce (raportul 20: Orion i le dăduse)
  for (const r of foldere(loc, 'roluri')) {
    const f = fisa(loc, r);
    if (!f || f.agent !== false) continue;
    const cu = ['personaj', 'voce'].filter((k) => text(f[k]));
    if (cu.length) probleme.push(`${cale.fisa(r)}: rolul e fără agent (agent: false), deci n-are ${cu.join(' și ')}; scoate ${cu.length > 1 ? 'rândurile' : 'rândul'} ${cu.map((k) => `„${k}:”`).join(' și ')} și lasă „functie:”`);
  }
  probleme.push(...randuriNecitite(loc));
  return probleme;
}

// Rândurile din antetele modelului pe care parserul le-a sărit sau le-a citit doar în parte (un text după o valoare
// între ghilimele, o indentare greșită): parserul nu se oprește la ele, dar ce au spus n-a ajuns în model.
function randuriNecitite(loc) {
  const rel = [
    ...fisiere(loc, 'divizii').map((f) => cale.divizie(f)),
    ...fisiere(loc, cale.macroprocese()).map((f) => cale.macroproces(f)),
    ...fisiere(loc, cale.strategii()).map((f) => cale.strategie(f)),
    ...foldere(loc, cale.procese()).flatMap((p) => [cale.proces(p), ...fisiere(loc, cale.activitati(p)).map((a) => cale.activitate(p, a))]),
    ...foldere(loc, cale.proiecte()).flatMap((p) => [cale.proiect(p), ...fisiere(loc, cale.livrabile(p)).map((l) => cale.livrabil(p, l))]),
    ...foldere(loc, 'roluri').map((r) => cale.fisa(r)),
  ].filter((r) => exista(loc, r));
  const out = [];
  for (const r of rel) {
    const av = [];
    try { frontmatter(fs.readFileSync(path.join(loc, r), 'utf8'), { avertismente: av }); } catch { continue; } // ilizibilul îl spun citirile de mai sus
    for (const x of av) out.push(`${r}, rândul ${x.rand}: ${x.motiv} („${x.text}”)`);
  }
  return out;
}

// ---------- Harta organizației ----------

// „un proces”, „4 procese”, „20 de procese”
function cate(n, unu, multe) {
  if (n === 1) return unu;
  const z = n % 100;
  return `${n} ${z >= 1 && z <= 19 ? '' : 'de '}${multe}`;
}

// Declanșatorul, pe limba omului: „pornit de om”, „lunar, în zi lucrătoare”, „la email de la …”.
function declansatorText(dec) {
  if (dec.fel === 'timp') {
    const c = cadenta(dec.cadenta);
    const cand = !c ? `cadență necitită („${dec.cadenta || ''}”)` : c.tip === 'zile' ? `la ${c.n} zile` : { zilnic: 'zilnic', saptamanal: 'săptămânal', lunar: 'lunar' }[c.tip];
    const o = ore(dec.ore);
    const z = ziua(dec.ziua);
    return `${cand}${z ? `, pe ${z}` : ''}${Object.hasOwn(FERESTRE, dec.fereastra || '') ? `, ${FERESTRE[dec.fereastra]}` : ''}${o ? `, între ${o.de} și ${o.pana}` : ''}`;
  }
  if (dec.fel === 'email') return `la email de la ${dec.de_la || 'un expeditor nespus'}`;
  return 'pornit de om';
}

// O secțiune a hărții, în limita de caractere: ce nu încape se numără („Și încă 4 procese.”).
function sectiuneHarta(titlu, grupuri, buget, unu, multe) {
  const linii = [`## ${titlu}`];
  let lung = linii[0].length + 1;
  let ramase = 0;
  let puse = 0;
  for (const g of grupuri) {
    let cuTitlu = false;
    for (const r of g.randuri) {
      const cost = r.length + 1 + (cuTitlu ? 0 : g.titlu.length + 7);
      // 30 de caractere rămân pentru rândul care numără restul
      if (puse && (ramase || lung + cost > buget - 30)) { ramase++; continue; }
      if (!cuTitlu) { linii.push('', `### ${g.titlu}`, ''); cuTitlu = true; }
      linii.push(r);
      lung += cost;
      puse++;
    }
  }
  if (ramase) linii.push('', `Și încă ${cate(ramase, unu, multe)}.`);
  return linii.join('\n');
}

// Grupează elementele după un părinte opțional: grupurile cunoscute în ordinea lor, apoi cele la care se trimite
// fără să existe (cu id-ul drept titlu), iar la urmă cele fără părinte.
function grupeaza(elemente, camp, parinti, faraParinte, rand) {
  const grupuri = [];
  for (const p of parinti) grupuri.push({ id: p.id, titlu: peRand(p.titlu), randuri: [] });
  for (const id of [...new Set(elemente.map((e) => e[camp]).filter(Boolean))].sort()) if (!parinti.some((p) => p.id === id)) grupuri.push({ id, titlu: id, randuri: [] });
  grupuri.push({ id: null, titlu: faraParinte, randuri: [] });
  for (const e of elemente) grupuri.find((g) => g.id === (e[camp] || null)).randuri.push(rand(e));
  return grupuri.filter((g) => g.randuri.length);
}

// Textul Markdown al `harta.md`: procesele active pe macroprocese, cu declanșatorul, activitățile, rolurile și felul
// de lucru; proiectele active și propuse pe strategii. Scurt și fără căi de calculator, pentru orice model.
// `''` când locul nu are nimic de arătat.
function hartaOrganizatiei(loc) {
  const diviziile = divizii(loc);
  const divizia = (e) => {
    if (!e.divizie) return '';
    const d = diviziile.find((x) => x.id === e.divizie);
    return `, divizia ${peRand(d ? d.titlu : e.divizie)}`;
  };

  // §7: doar ce e activ; procesele în probă sau pe pauză și proiectele propuse nu intră
  const active = procese(loc).filter((p) => p.stare === 'activ');
  const randProces = (p) => {
    const act = new Map(activitatileProcesului(loc, p).map((a) => [a.id, a]));
    const una = (id) => {
      const a = act.get(id);
      return a ? `${peRand(a.titlu)} (${a.rol || 'fără rol'}, ${a.felDeLucru})` : `${id} (lipsește)`;
    };
    const principale = p.activitati.length ? p.activitati.map(una).join(' → ') : 'fără activități';
    const sub = p.subprocese.filter((s) => s.id).map((s) => ` Subproces \`${s.id}\`${s.cand ? ` (${peRand(s.cand)})` : ''}: ${s.activitati.map(una).join(' → ') || 'fără activități'}.`).join('');
    return `- **${peRand(p.titlu)}** (\`${p.id}\`${divizia(p)}), ${declansatorText(p.declansator)}: ${principale}${sub ? '.' : ''}${sub}`;
  };
  const operational = grupeaza(active, 'macroproces', macroprocese(loc), 'Fără macroproces', randProces);

  const deschise = proiecte(loc).filter((p) => p.stare === 'activ');
  const randProiect = (p) => {
    const n = citesteLivrabile(loc, p.id).filter((l) => STARI_LIVRABIL_DESCHISE.includes(l.stare)).length;
    const livr = n === 0 ? 'niciun livrabil deschis' : n === 1 ? 'un livrabil deschis' : `${cate(n, '', 'livrabile')} deschise`;
    return `- **${peRand(p.titlu)}** (\`${p.id}\`${divizia(p)}), ${p.stare}, responsabil ${p.responsabil || 'nespus'}, ${livr}`;
  };
  const crestere = grupeaza(deschise, 'strategie', strategii(loc), 'Fără strategie', randProiect);

  // Macroprocesele se văd mereu, și într-un loc fără procese, ca sesiunea să le spună la „ce e locul acesta” (12 nov.)
  const mp = macroprocese(loc);
  if (!operational.length && !crestere.length && !mp.length) return '';
  // O organizație de probă (`proba: true` în loc.yaml, pachetul 17) se spune sus, ca agenții să nu mai întrebe dacă e reală.
  const proba = dateLoc(loc).proba === true ? '\n\n**Organizație de probă**: inventată, nu reală (`proba: true` în loc.yaml). Instalările și probele se fac aici fără să mai întrebi dacă e o organizație reală.' : '';
  const antet = `# ${felulLocului(loc) === 'personal' ? 'Harta spațiului personal' : 'Harta organizației'}\n\nFăcută din procese și proiecte la pornirea fiecărei sesiuni; nu se editează aici.${proba}${mp.length ? `\n\nMacroprocesele organizației (${mp.length}): ${mp.map((m) => peRand(m.titlu)).join(', ')}. Când omul întreabă ce e locul, le spui și pe ele.` : ''}`;
  if (!operational.length && !crestere.length) return `${antet}\n\nNu are încă procese sau proiecte active.\n`;
  // Sistemul de Creștere își păstrează o parte din loc, oricât de multe ar fi procesele.
  const lungime = (grupuri) => grupuri.reduce((n, g) => n + g.titlu.length + 7 + g.randuri.reduce((m, r) => m + r.length + 1, 0), 30);
  const liber = LIMITA_HARTA - antet.length - 4;
  const parti = [antet];
  let folosit = 0;
  if (operational.length) {
    const s = sectiuneHarta('Sistemul Operațional', operational, liber - (crestere.length ? Math.min(lungime(crestere), Math.floor(liber / 3)) : 0), 'un proces', 'procese');
    parti.push(s);
    folosit = s.length + 2;
  }
  if (crestere.length) parti.push(sectiuneHarta('Sistemul de Creștere', crestere, liber - folosit, 'un proiect', 'proiecte'));
  return `${parti.join('\n\n')}\n`;
}

module.exports = {
  macroprocese, divizii, strategii, procese, proces, activitati, activitate, proiecte, proiect, livrabile, livrabil, titular, pregatit,
  verifica, hartaOrganizatiei, versiunea, pasi, desparte, sectiune, faraSectiune, cadenta, minute, ore, ziua, declansatorText,
  FELURI_DE_LUCRU, STARI_PROCES, DECLANSATOARE, FERESTRE, STARI_PROIECT, STARI_PROIECT_DESCHISE, STARI_LIVRABIL, STARI_LIVRABIL_DESCHISE, TRIMITE,
};
