'use strict';
// Destinația unui task propus sau mutat (19 dec., arhitectura cazului fără activități, punctele 6 și 7), o singură formă
// peste tot: { loc: 'personal' | '<id organizație>', caz?, cazNou?: { proces, titlu, inAfara? }, proiect?, livrabil? }.
// Cel mult una din `caz`, `cazNou`, `proiect`; fără niciuna, într-o organizație, e task liber („fără caz și fără
// proiect”). Aici doar citiri și funcții pure: forma destinației, numele organizațiilor omului (de pe disc sau ținute
// minte în `setari.yaml`), ce e ales din oficiu și citirea pentru pagină (`GET /server/destinatii`). Scrierea într-o
// organizație e într-un singur loc: `nucleu/in-organizatie.js`.

const fs = require('fs');
const path = require('path');
const S = require('./structura');

const eroare = (cod, mesaj, camp = 'destinatie') => Object.assign(new Error(mesaj), { cod, camp });
const unRand = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const TITLU_MAX = 200;
const CHEI = ['loc', 'caz', 'cazNou', 'proiect', 'livrabil'];

// ---------- Forma ----------

// Destinația, verificată și adusă la forma întreagă (cheile lipsă sunt null; `cazNou.inAfara` e boolean). Doar forma:
// dacă organizația, cazul, procesul sau proiectul există se vede la scriere. Altfel `validare`.
function forma(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw eroare('validare', '„destinatie” e un obiect: { loc, caz?, cazNou?, proiect?, livrabil? }.');
  const straine = Object.keys(d).filter((k) => !CHEI.includes(k));
  if (straine.length) throw eroare('validare', `„destinatie” nu are ${straine.map((k) => `„${k}”`).join(', ')}: are loc, caz, cazNou, proiect, livrabil.`);
  const loc = typeof d.loc === 'string' ? d.loc : '';
  if (!S.ID.test(loc)) throw eroare('validare', '„destinatie.loc” e „personal” sau id-ul unei organizații.');
  const da = (k) => d[k] != null && d[k] !== '';
  if (loc === 'personal') {
    if (['caz', 'cazNou', 'proiect', 'livrabil'].some(da)) throw eroare('validare', 'În locul personal, taskul nu are caz sau proiect de organizație: destinația e doar { loc: "personal" }.');
    return { loc, caz: null, cazNou: null, proiect: null, livrabil: null };
  }
  if (['caz', 'cazNou', 'proiect'].filter(da).length > 1) throw eroare('validare', 'Destinația are cel mult una din „caz”, „cazNou”, „proiect”.');
  if (da('caz') && !S.ID_CAZ.test(String(d.caz))) throw eroare('validare', `„${d.caz}” nu e id-ul unui caz.`);
  if (da('proiect') && !S.ID.test(String(d.proiect))) throw eroare('validare', `„${d.proiect}” nu e id-ul unui proiect.`);
  if (da('livrabil') && (!da('proiect') || !S.ID.test(String(d.livrabil)))) throw eroare('validare', 'Un livrabil ține de un proiect: spune și „proiect”, cu id-ul livrabilului.');
  let cazNou = null;
  if (da('cazNou')) {
    const c = d.cazNou;
    if (!c || typeof c !== 'object' || Array.isArray(c)) throw eroare('validare', '„cazNou” e { proces, titlu, inAfara? }.');
    const alte = Object.keys(c).filter((k) => !['proces', 'titlu', 'inAfara'].includes(k));
    if (alte.length) throw eroare('validare', `„cazNou” nu are ${alte.map((k) => `„${k}”`).join(', ')}: are proces, titlu, inAfara.`);
    if (!S.ID.test(String(c.proces || ''))) throw eroare('validare', '„cazNou.proces” e id-ul unui proces al organizației.');
    const titlu = unRand(c.titlu);
    if (!titlu) throw eroare('validare', 'Cazul nou are nevoie de un titlu („cazNou.titlu”).');
    if (titlu.length > TITLU_MAX) throw eroare('validare', `Titlul cazului are cel mult ${TITLU_MAX} de caractere.`);
    if (c.inAfara != null && typeof c.inAfara !== 'boolean') throw eroare('validare', '„cazNou.inAfara” e true sau false.');
    cazNou = { proces: String(c.proces), titlu, inAfara: c.inAfara === true };
  }
  return { loc, caz: da('caz') ? String(d.caz) : null, cazNou, proiect: da('proiect') ? String(d.proiect) : null, livrabil: da('livrabil') ? String(d.livrabil) : null };
}

// ---------- Numele organizațiilor omului ----------

const fara = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const laFel = (a, b) => unRand(fara(a)) === unRand(fara(b));

// Organizațiile omului de pe acest calculator (clonele de sub rădăcină în care e membru): [{ id, nume, loc }].
function peCalculator(personal) {
  try { return require('./sursa-somnului').organizatiileOmului(personal).map((o) => ({ id: o.id, nume: o.nume, loc: o.loc })); } catch { return []; }
}
// Id-urile tuturor organizațiilor de sub rădăcina acestui calculator, ale omului sau nu.
function peDisc(personal) {
  try { return new Set(S.locurile(personal).filter((l) => S.felulLocului(l) === 'organizatie').map((l) => path.basename(l))); } catch { return new Set(); }
}

// Numele proceselor unei organizații de pe disc care primesc un caz pus de om (fără activități în founderOS, sau ținute
// în alt sistem de lucru); [] dacă nu se citește. Doar modelul, fără cazuri și taskuri.
function numeleProceselor(org) {
  try { return procesePrimesc(org).map((p) => p.titlu); } catch { return []; }
}

// Lista de ținut minte (la pornirea sesiunii, pe calculator): cele de pe disc ale omului, plus cele ținute minte de pe
// alte calculatoare (nu sunt pe acest disc deloc). O organizație de pe disc din care omul a ieșit cade. După proba pe
// viu (raportul 180, alegerea arhitectului 16.11): fiecare, cu numele proceselor ei care primesc cazuri.
function deTinutMinte(personal) {
  const aici = peCalculator(personal);
  const disc = peDisc(personal);
  const tinute = require('./setari').organizatiiTinute(personal).filter((x) => !disc.has(x.id) && !aici.some((o) => o.id === x.id));
  return [...aici.map(({ id, nume, loc }) => ({ id, nume, procese: numeleProceselor(loc) })), ...tinute];
}
// La pornirea sesiunii pe calculator: lista, scrisă în `setari.yaml` doar când s-a schimbat. → true dacă a scris.
function tineMinte(personal) {
  if (S.felulLocului(personal) !== 'personal') return false;
  return require('./setari').tineMinteOrganizatiile(personal, deTinutMinte(personal));
}

// Organizațiile știute ale omului: [{ id, nume, peCalculator }]. Pe calculator, lista vie (cu cele ținute minte de pe
// alte calculatoare, care nu sunt aici); în cloud (nicio organizație pe disc), cea ținută minte.
function stiute(personal) {
  const aici = peCalculator(personal);
  const disc = peDisc(personal);
  const tinute = require('./setari').organizatiiTinute(personal).filter((x) => !disc.has(x.id) && !aici.some((o) => o.id === x.id));
  return [...aici.map((o) => ({ id: o.id, nume: o.nume, peCalculator: true })), ...tinute.map((o) => ({ id: o.id, nume: o.nume, peCalculator: false }))];
}

// Organizațiile știute, cu numele proceselor care primesc cazuri (alegerea arhitectului 16.11, după proba pe viu):
// [{ id, nume, peCalculator, procese: [titlu] }]. Cele de pe calculator, citite de pe disc; celelalte, ținute minte.
// Pentru textul rulării: asistentul află numele, fără să citească organizația.
function cuProcese(personal) {
  const aici = new Map(peCalculator(personal).map((o) => [o.id, o.loc]));
  const tinute = new Map(require('./setari').organizatiiTinute(personal).map((o) => [o.id, o.procese || []]));
  return stiute(personal).map((o) => ({ ...o, procese: aici.has(o.id) ? numeleProceselor(aici.get(o.id)) : tinute.get(o.id) || [] }));
}

// Organizația numită de `unde` („Atelier Nord” sau id-ul ei), din lista dată; null pentru „Personal” sau un nume necunoscut.
function dupaNume(unde, orgs) {
  const u = unRand(unde);
  if (!u || laFel(u, 'personal')) return null;
  return (orgs || []).find((o) => laFel(o.nume, u) || o.id === u) || null;
}

// ---------- Ce e ales din oficiu (funcții pure) ----------

// Cuvintele unui text, fără diacritice și fără majuscule, de cel puțin 3 litere.
const cuvinte = (s) => fara(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
// Cât seamănă titlul unui caz cu „pentru ce”: partea din cuvintele titlului care se regăsesc în „pentru ce” (0–1).
// „Seamănă” de la 0,6 și cel puțin două cuvinte comune (unul, la un titlu dintr-un singur cuvânt).
function seamana(pentruCe, titlu) {
  const a = new Set(cuvinte(pentruCe));
  const b = [...new Set(cuvinte(titlu))];
  if (!a.size || !b.length) return 0;
  const comune = b.filter((w) => a.has(w)).length;
  if (comune < Math.min(2, b.length)) return 0;
  const r = comune / b.length;
  return r >= 0.6 ? r : 0;
}
// Rădăcina unui cuvânt (fără diacritice, cu litere mici), pentru formele obișnuite ale unui nume de proces (după proba pe
// viu, raportul 180): fără terminația articolului sau a pluralului („comenzii”, „livrarea”, „încasările”), cât rămân
// cel puțin 4 litere, apoi cu alternanțele care schimbă rădăcina în flexiune: „e” ca „a” (comandă, comenzi) și „z” ca
// „d” (comandă, comenzi).
const TERMINATII = ['urilor', 'urile', 'ilor', 'elor', 'ului', 'ile', 'ii', 'ul', 'ea', 'ei', 'a', 'e', 'i'];
function radacina(w) {
  let r = w;
  for (const t of TERMINATII) if (r.endsWith(t) && r.length - t.length >= 4) { r = r.slice(0, -t.length); break; }
  return r.replace(/e/g, 'a').replace(/z/g, 'd');
}
// Același cuvânt ca formă a unui nume de proces: rădăcinile au în comun cel puțin 4 litere de la început, din cea mai
// scurtă rămâne cel mult o literă, iar din cea mai lungă cel mult două („oferta” și „ofertare”); o bucată de cuvânt
// mai lung nu e același cuvânt („comandă” și „comandamentul”, „comun” și „comandă”).
function formaNumelui(a, b) {
  if (a === b) return true;
  const x = radacina(a);
  const y = radacina(b);
  let k = 0;
  while (k < x.length && k < y.length && x[k] === y[k]) k += 1;
  return k >= 4 && Math.min(x.length, y.length) - k <= 1 && Math.max(x.length, y.length) - k <= 2;
}
// Numele procesului se regăsește în „pentru ce”: fiecare cuvânt al lui are perechea lui acolo, în oricare din formele
// lui obișnuite (articulat, la plural, fără diacritice, fără majuscule).
function procesInText(pentruCe, titluProces) {
  const a = cuvinte(pentruCe);
  const b = cuvinte(titluProces);
  return b.length > 0 && b.every((w) => a.some((x) => formaNumelui(w, x)));
}
const primaMare = (s) => { const t = unRand(s); return t ? t.charAt(0).toLocaleUpperCase('ro') + t.slice(1) : t; };
const destinatie = (loc, rest = {}) => ({ loc, caz: null, cazNou: null, proiect: null, livrabil: null, ...rest });

// Destinația aleasă din oficiu pentru o propunere (alegerea arhitectului 16.9): în organizația numită de `unde`, un
// caz deschis fără ștafetă al cărui titlu seamănă cu „pentru ce”; altfel „caz nou” în procesul care poate primi unul
// și al cărui nume se regăsește în „pentru ce”, cu titlul din „pentru ce”; altfel task liber. Fără organizație
// recunoscută: personal. `orgs`: [{ id, nume, cazuri?: [{ id, titlu }], procese?: [{ id, titlu, inAfara }] }].
function dinOficiu({ unde = null, pentruCe = null } = {}, orgs = []) {
  const o = dupaNume(unde, orgs);
  if (!o) return destinatie('personal');
  const pc = unRand(pentruCe);
  if (!pc) return destinatie(o.id);
  const cazuri = (o.cazuri || []).map((c) => [c, seamana(pc, c.titlu)]).filter(([, s]) => s > 0)
    .sort((x, y) => y[1] - x[1] || cuvinte(y[0].titlu).length - cuvinte(x[0].titlu).length);
  if (cazuri.length) return destinatie(o.id, { caz: cazuri[0][0].id });
  const procese = (o.procese || []).filter((p) => procesInText(pc, p.titlu)).sort((x, y) => cuvinte(y.titlu).length - cuvinte(x.titlu).length);
  if (procese.length) return destinatie(o.id, { cazNou: { proces: procese[0].id, titlu: primaMare(pc).slice(0, TITLU_MAX), inAfara: !!procese[0].inAfara } });
  return destinatie(o.id);
}

// ---------- Citirea pentru pagină ----------

const MOTIV_EROARE = 'datele nu se pot citi acum';
const DESCHIS = ['de_facut', 'in_lucru', 'asteapta', 'de_verificat'];

// Ce poate primi o organizație de pe acest calculator: cazurile deschise fără ștafetă (cu câte taskuri deschise au),
// procesele care pot primi un caz nou fără ștafetă (fără activități în founderOS, sau ținute în alt sistem de lucru:
// atunci `inAfara` e numele sistemului) și proiectele active, cu livrabilele lor deschise.
// Procesele care pot primi un caz nou fără ștafetă: [{ id, titlu, inAfara }]. Doar modelul.
const proceseleOrganizatiei = (org) => require('./model').procese(org).filter((p) => p.grup !== 'founderos' && p.stare !== 'pauza');
function procesePrimesc(org, procese = proceseleOrganizatiei(org)) {
  const M = require('./model');
  return procese.filter((p) => p.sistemDeLucru !== M.BAZA || !p.activitati.length)
    .map((p) => ({ id: p.id, titlu: p.titlu, inAfara: p.sistemDeLucru !== M.BAZA ? M.sistemulProcesului(org, p).nume : null }));
}
function aleOrganizatiei(org) {
  const M = require('./model');
  const Cz = require('./cazuri');
  const toateTaskurile = require('./taskuri').toate(org);
  const procese = proceseleOrganizatiei(org);
  const titluri = new Map(procese.map((p) => [p.id, p.titlu]));
  const cazuri = Cz.toate(org).filter((c) => c.stare === 'deschis' && Cz.faraStafeta(org, c, toateTaskurile))
    .sort((a, b) => String(b.deschis_la).localeCompare(String(a.deschis_la)))
    .map((c) => ({ id: c.id, titlu: c.titlu, proces: c.proces, procesTitlu: titluri.get(c.proces) || c.proces, taskuri: toateTaskurile.filter((t) => t.caz === c.id && DESCHIS.includes(t.stare)).length }));
  const primesc = procesePrimesc(org, procese);
  const proiecte = M.proiecte(org).filter((p) => p.stare === 'activ').map((p) => {
    let livrabile = [];
    try { livrabile = M.livrabile(org, p.id).filter((l) => M.STARI_LIVRABIL_DESCHISE.includes(l.stare)).map((l) => ({ id: l.id, titlu: l.titlu })); } catch { livrabile = []; }
    return { id: p.id, titlu: p.titlu, livrabile };
  });
  return { cazuri, procese: primesc, proiecte };
}

// `GET /server/destinatii` (în locul personal, doar citire): fiecare organizație a omului de pe acest calculator, cu ce
// poate primi. O organizație care nu se citește vine cu `eroare` și listele goale.
function citeste(personal) {
  return {
    organizatii: peCalculator(personal).map((o) => {
      try { return { id: o.id, nume: o.nume, ...aleOrganizatiei(o.loc) }; } catch { return { id: o.id, nume: o.nume, cazuri: [], procese: [], proiecte: [], eroare: MOTIV_EROARE }; }
    }),
  };
}

// Organizațiile știute, cu ce poate primi fiecare de pe acest calculator, pentru alegerea din oficiu. Doar
// organizațiile numite în `nume` (cele de la propuneri) se citesc de pe disc.
function pentruOficiu(personal, nume = []) {
  const toate = stiute(personal);
  const cerute = new Set(nume.map((u) => (dupaNume(u, toate) || {}).id).filter(Boolean));
  const aici = new Map(peCalculator(personal).map((o) => [o.id, o.loc]));
  return toate.map((o) => {
    if (!cerute.has(o.id) || !aici.has(o.id)) return o;
    try { const x = aleOrganizatiei(aici.get(o.id)); return { ...o, cazuri: x.cazuri, procese: x.procese }; } catch { return o; }
  });
}

// Destinația, spusă pentru om (și pentru rularea următoare): „Personal”, „Atelier Nord”, „Atelier Nord, cazul „Comanda
// Brutăria Sud” (Comandă)”, „Atelier Nord, caz nou „…” în Comandă”, „Atelier Nord, proiectul „…””. Titlurile se citesc
// din organizație, dacă e pe acest calculator; altfel rămân id-urile.
function eticheta(personal, d) {
  if (!d || d.loc === 'personal') return 'Personal';
  const o = stiute(personal).find((x) => x.id === d.loc);
  const nume = o ? o.nume : d.loc;
  let ale = { cazuri: [], procese: [], proiecte: [] };
  const aici = peCalculator(personal).find((x) => x.id === d.loc);
  let proceseToate = [];
  if (aici) {
    try { ale = aleOrganizatiei(aici.loc); } catch { /* rămân id-urile */ }
    try { proceseToate = require('./model').procese(aici.loc); } catch { proceseToate = []; }
  }
  const titluProces = (id) => (proceseToate.find((p) => p.id === id) || {}).titlu || id;
  if (d.caz) {
    const c = ale.cazuri.find((x) => x.id === d.caz);
    return c ? `${nume}, cazul „${c.titlu}” (${c.procesTitlu})` : `${nume}, cazul ${d.caz}`;
  }
  if (d.cazNou) return `${nume}, caz nou „${d.cazNou.titlu}” în ${titluProces(d.cazNou.proces)}`;
  if (d.proiect) {
    const p = ale.proiecte.find((x) => x.id === d.proiect);
    return `${nume}, proiectul „${p ? p.titlu : d.proiect}”`;
  }
  return nume;
}

// Alegerea din oficiu pentru propunerile citite din locul personal: o funcție `(propunere) → destinație`, care citește
// organizațiile o singură dată (doar cea numită la fiecare propunere, de pe disc). Doar în locul personal; altfel null.
function oficiul(personal) {
  if (S.felulLocului(personal) !== 'personal') return null;
  const citite = new Map();
  return (p) => {
    if (!p || p.unde == null) return destinatie('personal');
    const cheie = unRand(fara(p.unde));
    if (!citite.has(cheie)) citite.set(cheie, pentruOficiu(personal, [p.unde]));
    return dinOficiu({ unde: p.unde, pentruCe: p.pentruCe }, citite.get(cheie));
  };
}

module.exports = { eticheta, oficiul, forma, stiute, cuProcese, dupaNume, tineMinte, deTinutMinte, peCalculator, cuvinte, seamana, procesInText, formaNumelui, dinOficiu, citeste, pentruOficiu, aleOrganizatiei, procesePrimesc, primaMare };
