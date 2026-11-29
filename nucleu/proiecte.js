'use strict';
// Proiectele și livrabilele Sistemului de Creștere, la scriere (planul rescrierii, §3 și §4):
// `crestere/proiecte/<id>/proiect.md` și `crestere/proiecte/<proiect>/livrabile/<id>.md`. Cititul e în `model.js`.
// De la taskuri (contractul v1) vin: actorul, erorile cu cod (`validare`, `conflict`, `lipsa`), scrierea sub blocare,
// prin fișier temporar, și regula că o schimbare fără nimic nou nu rescrie fișierul. Un proiect e temporar: se
// închide (`incheiat` sau `oprit`) doar cu decizia scrisă, iar închis nu mai primește livrabile noi.
// Ce scrie un om de mână în antet sau în corp, pe lângă câmpurile de aici, se păstrează la fiecare schimbare.

const fs = require('fs');
const path = require('path');
const antet = require('./antet');
const model = require('./model');
const { ID, cale } = require('./structura');
const { subLacat } = require('./lacat');
const { slug } = require('./om');

const ACTOR = /^(om|rol|asistent):[a-z0-9][a-z0-9-]{0,63}$/;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const INCHISE = ['incheiat', 'oprit'];
const ORDINE_PROIECT = ['tip', 'id', 'versiune', 'titlu', 'strategie', 'divizie', 'responsabil', 'stare', 'inceput', 'conditii_finalizare', 'etape',
  'inchis_la', 'decizie', 'inchis_de', 'creat_de', 'creat_la', 'modificat_de', 'modificat_la'];
const ORDINE_LIVRABIL = ['tip', 'id', 'versiune', 'titlu', 'etapa', 'responsabil', 'termen', 'stare', 'criterii_acceptare',
  'creat_de', 'creat_la', 'modificat_de', 'modificat_la'];
const CAMPURI_PROIECT = ['titlu', 'strategie', 'divizie', 'responsabil', 'stare', 'inceput', 'conditii_finalizare', 'etape', 'decizie', 'obiectiv'];
const CAMPURI_LIVRABIL = ['titlu', 'etapa', 'responsabil', 'termen', 'stare', 'criterii_acceptare', 'pasi', 'text'];
const FORMA_ACTOR = '„om:<id>”, „rol:<id>” sau „asistent:<id>”';

const eroare = (cod, mesaj) => Object.assign(new Error(mesaj), { cod });
const moment = (d = new Date()) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
// Ziua de azi, a calculatorului (ora locală), ca zilele ceasului.
const azi = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const gol = (v) => v === null || v === undefined || String(v).trim() === '';
const textSau = (v) => (gol(v) ? null : String(v).trim());

// Din contractul v1 al taskurilor: o dată e reală, nu doar de forma AAAA-LL-ZZ (30 februarie se refuză).
function esteData(v) {
  if (typeof v !== 'string' || !DATA.test(v)) return false;
  const d = new Date(`${v}T12:00:00Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

// A = { de: 'om:liviu' | 'rol:ssm' | 'asistent:liviu' | 'sistem' }, ca la taskuri.
function actor(A = {}) {
  if (A.de !== 'sistem' && !ACTOR.test(String(A.de))) throw eroare('validare', `Cine scrie trebuie să fie ${FORMA_ACTOR} sau „sistem”, nu „${A.de}”.`);
  return { de: A.de };
}

const lacatul = (loc) => path.join(loc, '.git', 'founderos-proiecte.lock');

// ---------- Validările câmpurilor ----------

function cereTitlu(v, ce) {
  if (gol(v)) throw eroare('validare', `${ce} are nevoie de un titlu.`);
  return String(v).trim();
}

// Id-ul: cel dat, altfel slugul titlului, fără diacritice („Implementarea CRM” → `implementarea-crm`).
function cereId(dat, titlu) {
  const id = gol(dat) ? slug(titlu).slice(0, 64).replace(/-+$/, '') : String(dat);
  if (!ID.test(id)) throw eroare('validare', gol(dat) ? `Din titlul „${titlu}” nu iese un id; dă-l la „id”: litere mici, cifre și cratimă.` : `Id invalid: „${id}” (litere mici, cifre și cratimă).`);
  return id;
}

function cereActor(v, camp) {
  if (!ACTOR.test(String(v))) throw eroare('validare', `„${camp}” e ${FORMA_ACTOR}.`);
  return String(v);
}

function cereData(v, camp) {
  if (!esteData(v)) throw eroare('validare', `„${camp}” e o dată de forma AAAA-LL-ZZ.`);
  return v;
}

function cereStare(v, stari) {
  if (!stari.includes(v)) throw eroare('validare', `Starea e una dintre: ${stari.join(', ')}; nu „${v}”.`);
  return v;
}

// O trimitere la alt element (strategie, divizie, etapă): se verifică forma, nu existența; ce nu există apare la
// `model.verifica`.
function trimitere(v, camp) {
  if (gol(v)) return null;
  if (!ID.test(String(v))) throw eroare('validare', `„${camp}” e un id: litere mici, cifre și cratimă; nu „${v}”.`);
  return String(v);
}

function cereEtape(v) {
  if (v === null || v === undefined) return [];
  if (!Array.isArray(v)) throw eroare('validare', '„etape” e o listă de id-uri, în ordine.');
  const etape = v.map((e) => trimitere(e, 'etape')).filter(Boolean);
  if (new Set(etape).size !== etape.length) throw eroare('validare', 'O etapă apare de două ori în „etape”.');
  return etape;
}

function etapaLivrabilului(v, p) {
  const etapa = trimitere(v, 'etapa');
  if (etapa && p.etape.length && !p.etape.includes(etapa)) throw eroare('validare', `Etapa „${etapa}” nu e în etapele proiectului (${p.etape.join(', ')}).`);
  return etapa;
}

function cerePasi(v) {
  if (v === null || v === undefined) return [];
  if (!Array.isArray(v) || v.some((p) => typeof p !== 'string' || !p.trim())) throw eroare('validare', '„pasi” e o listă de texte.');
  return v.map((p) => p.replace(/\s+/g, ' ').trim());
}

// Versiunea trimisă trebuie să fie cea de acum (§13); fără ea (din chat), nu se verifică.
function cereVersiunea(input, date, cheie) {
  const acum = model.versiunea(date);
  if (input.versiune !== undefined && input.versiune !== acum) throw Object.assign(eroare('conflict', `S-a schimbat între timp (versiunea ${acum}, nu ${input.versiune}). Citește din nou.`), { cheie, camp: 'versiune' });
  return acum;
}

function faraStraine(input, campuri, laCreare) {
  const permise = laCreare ? ['id', ...campuri] : campuri;
  for (const k of Object.keys(input)) if (!permise.includes(k)) throw eroare('validare', laCreare ? `Câmp necunoscut: „${k}”.` : `Câmpul „${k}” nu se schimbă așa.`);
}

// ---------- Corpul ----------

// Corpul cu secțiunea „## <titlu>” pusă la început (sau scoasă, când textul e gol); restul rămâne cum era.
function cuSectiune(corp, titlu, tipar, text) {
  const t = String(text == null ? '' : text).trim();
  return [t ? `## ${titlu}\n\n${t}` : '', model.faraSectiune(corp, tipar)].filter(Boolean).join('\n\n');
}

const cuObiectiv = (corp, text) => cuSectiune(corp, 'Obiectiv', 'Obiectiv', text);

// Corpul unui livrabil: textul liber, apoi „## Pași”. Pașii stau la urmă ca un rând de listă din text să nu fie
// citit ca pas; la citire, ordinea nu contează.
const corpLivrabil = (text, pasi) => [String(text == null ? '' : text).trim(), pasi.length ? `## Pași\n\n${pasi.map((p) => `- ${p}`).join('\n')}` : ''].filter(Boolean).join('\n\n');

// ---------- Proiectul ----------

// Închiderea (stare `incheiat` sau `oprit`) cere decizia scrisă și pune `inchis_la`; redeschiderea le șterge.
function aplicaStarea(d, vecheStare, input, a) {
  const inchide = INCHISE.includes(d.stare) && d.stare !== vecheStare;
  if (inchide) {
    if (gol(input.decizie)) throw eroare('validare', `Închiderea proiectului („${d.stare}”) cere „decizie”: textul hotărârii de finalizare sau de oprire.`);
    // §7: „doar cu o decizie scrisă, a unui om”
    if (!/^om:/.test(String(a.de))) throw eroare('validare', `Un proiect îl închide un om („om:<id>”), cu decizia lui; nu „${a.de}”.`);
    d.decizie = String(input.decizie).trim();
    d.inchis_la = moment();
    d.inchis_de = a.de;
  } else if (INCHISE.includes(d.stare)) {
    if ('decizie' in input) {
      if (gol(input.decizie)) throw eroare('validare', 'Un proiect închis își păstrează decizia; textul ei nu poate fi gol.');
      d.decizie = String(input.decizie).trim();
    }
  } else {
    if (!gol(input.decizie)) throw eroare('validare', '„decizie” se scrie doar la închidere (stare: incheiat sau oprit).');
    // doar ce era scris se șterge: un proiect deschis, scris de mână fără aceste chei, rămâne neatins
    if (d.decizie != null) d.decizie = null;
    if (d.inchis_la != null) d.inchis_la = null;
    delete d.inchis_de;
  }
}

// input: { titlu, responsabil, id?, strategie?, divizie?, stare? (implicit activ), inceput? (implicit azi),
//          conditii_finalizare?, etape?: [id], obiectiv?, decizie? (doar cu o stare închisă) }
function creeazaProiect(loc, input = {}, A) {
  const a = actor(A);
  faraStraine(input, CAMPURI_PROIECT, true);
  const titlu = cereTitlu(input.titlu, 'Proiectul');
  const id = cereId(input.id, titlu);
  if (gol(input.responsabil)) throw eroare('validare', `Proiectul are nevoie de un responsabil: ${FORMA_ACTOR}.`);
  const d = {
    tip: 'proiect', id, versiune: 1, titlu, strategie: trimitere(input.strategie, 'strategie'), divizie: trimitere(input.divizie, 'divizie'),
    responsabil: cereActor(input.responsabil, 'responsabil'), stare: cereStare(gol(input.stare) ? 'activ' : input.stare, model.STARI_PROIECT),
    inceput: gol(input.inceput) ? azi() : cereData(input.inceput, 'inceput'), conditii_finalizare: textSau(input.conditii_finalizare),
    etape: cereEtape(input.etape), inchis_la: null, decizie: null, creat_de: a.de, creat_la: moment(),
  };
  aplicaStarea(d, null, input, a);
  return subLacat(lacatul(loc), () => {
    if (fs.existsSync(path.join(loc, cale.proiect(id)))) throw eroare('conflict', `Există deja proiectul „${id}”.`);
    antet.scrie(loc, cale.proiect(id), d, cuObiectiv('', input.obiectiv), { ordine: ORDINE_PROIECT });
    return model.proiect(loc, id);
  });
}

// input: orice dintre titlu, strategie, divizie, responsabil, stare, inceput, conditii_finalizare, etape, obiectiv, decizie.
// `null` scoate o trimitere (strategie, divizie). Fără nimic schimbat, fișierul nu se rescrie.
function schimbaProiect(loc, id, input = {}, A) {
  const a = actor(A);
  const { versiune, ...rest } = input;
  input = rest;
  faraStraine(input, CAMPURI_PROIECT, false);
  return subLacat(lacatul(loc), () => {
    const vechi = model.proiect(loc, id);
    const { date, corp } = antet.citeste(loc, cale.proiect(id));
    const v = cereVersiunea({ versiune }, date, `proiect:${id}`);
    const d = { ...date, tip: 'proiect', id };
    if ('titlu' in input) d.titlu = cereTitlu(input.titlu, 'Proiectul');
    if ('strategie' in input) d.strategie = trimitere(input.strategie, 'strategie');
    if ('divizie' in input) d.divizie = trimitere(input.divizie, 'divizie');
    if ('responsabil' in input) d.responsabil = cereActor(input.responsabil, 'responsabil');
    if ('inceput' in input) d.inceput = cereData(input.inceput, 'inceput');
    if ('conditii_finalizare' in input) d.conditii_finalizare = textSau(input.conditii_finalizare);
    // etapele date ca id-uri își păstrează titlul scris (contractul 1.4)
    if ('etape' in input) d.etape = cereEtape(input.etape).map((e) => etapaScrisa({ id: e, titlu: (vechi.titluriEtape || {})[e] || e }));
    if ('stare' in input) d.stare = cereStare(input.stare, model.STARI_PROIECT);
    if ('stare' in input || 'decizie' in input) {
      d.stare = d.stare || vechi.stare;
      aplicaStarea(d, vechi.stare, input, a);
    }
    const corpNou = 'obiectiv' in input ? cuObiectiv(corp, input.obiectiv) : corp;
    const scris = (x, c) => antet.compune(x, c, { ordine: ORDINE_PROIECT });
    if (scris(d, corpNou) === scris({ ...date, tip: 'proiect', id }, corp)) return vechi;
    d.versiune = v + 1;
    d.modificat_de = a.de;
    d.modificat_la = moment();
    antet.scrie(loc, cale.proiect(id), d, corpNou, { ordine: ORDINE_PROIECT });
    return model.proiect(loc, id);
  });
}

// ---------- Livrabilul ----------

// input: { titlu, id?, etapa?, responsabil? (implicit, al proiectului), termen?, stare? (implicit de_facut),
//          criterii_acceptare?, pasi?: [text], text? }
function creeazaLivrabil(loc, proiectId, input = {}, A) {
  const a = actor(A);
  faraStraine(input, CAMPURI_LIVRABIL, true);
  const titlu = cereTitlu(input.titlu, 'Livrabilul');
  const id = cereId(input.id, titlu);
  return subLacat(lacatul(loc), () => {
    const p = model.proiect(loc, proiectId);
    if (INCHISE.includes(p.stare)) throw eroare('validare', `Proiectul „${p.id}” e închis (${p.stare}); nu primește livrabile noi.`);
    if (fs.existsSync(path.join(loc, cale.livrabil(p.id, id)))) throw eroare('conflict', `Există deja livrabilul „${id}” în proiectul „${p.id}”.`);
    const d = {
      tip: 'livrabil', id, versiune: 1, titlu, etapa: etapaLivrabilului(input.etapa, p),
      // fără responsabil spus, livrabilul e al responsabilului de proiect
      responsabil: gol(input.responsabil) ? (ACTOR.test(String(p.responsabil)) ? p.responsabil : null) : cereActor(input.responsabil, 'responsabil'),
      termen: gol(input.termen) ? null : cereData(input.termen, 'termen'),
      stare: cereStare(gol(input.stare) ? 'de_facut' : input.stare, model.STARI_LIVRABIL),
      criterii_acceptare: textSau(input.criterii_acceptare), creat_de: a.de, creat_la: moment(),
    };
    antet.scrie(loc, cale.livrabil(p.id, id), d, corpLivrabil(input.text, cerePasi(input.pasi)), { ordine: ORDINE_LIVRABIL });
    return model.livrabil(loc, p.id, id);
  });
}

// input: orice dintre titlu, etapa, responsabil, termen, stare, criterii_acceptare, pasi, text. `null` scoate etapa,
// responsabilul sau termenul. Un livrabil se poate schimba și într-un proiect închis (de pildă, se anulează).
function schimbaLivrabil(loc, proiectId, id, input = {}, A) {
  const a = actor(A);
  const { versiune, ...rest } = input;
  input = rest;
  faraStraine(input, CAMPURI_LIVRABIL, false);
  return subLacat(lacatul(loc), () => {
    const p = model.proiect(loc, proiectId);
    const vechi = model.livrabil(loc, p.id, id);
    const { date, corp } = antet.citeste(loc, cale.livrabil(p.id, id));
    const v = cereVersiunea({ versiune }, date, `livrabil:${p.id}/${id}`);
    const d = { ...date, tip: 'livrabil', id };
    if ('titlu' in input) d.titlu = cereTitlu(input.titlu, 'Livrabilul');
    if ('etapa' in input) d.etapa = etapaLivrabilului(input.etapa, p);
    if ('responsabil' in input) d.responsabil = gol(input.responsabil) ? null : cereActor(input.responsabil, 'responsabil');
    if ('termen' in input) d.termen = gol(input.termen) ? null : cereData(input.termen, 'termen');
    if ('stare' in input) d.stare = cereStare(input.stare, model.STARI_LIVRABIL);
    if ('criterii_acceptare' in input) d.criterii_acceptare = textSau(input.criterii_acceptare);
    // corpul se rescrie doar când se schimbă pașii sau textul; altfel rămâne cum l-a scris omul
    const acum = model.desparte(corp);
    const corpNou = 'pasi' in input || 'text' in input ? corpLivrabil('text' in input ? input.text : acum.rest, 'pasi' in input ? cerePasi(input.pasi) : acum.pasi) : corp;
    const scris = (x, c) => antet.compune(x, c, { ordine: ORDINE_LIVRABIL });
    if (scris(d, corpNou) === scris({ ...date, tip: 'livrabil', id }, corp)) return vechi;
    d.versiune = v + 1;
    d.modificat_de = a.de;
    d.modificat_la = moment();
    antet.scrie(loc, cale.livrabil(p.id, id), d, corpNou, { ordine: ORDINE_LIVRABIL });
    return model.livrabil(loc, p.id, id);
  });
}

// ---------- Strategia (contractul 1.4) ----------
// `crestere/strategii/<id>.md`: `id`, `titlu`, `versiune`; corpul e descrierea (§7). Până la 1.4 o scria omul de mână;
// un fișier fără versiune e la versiunea 1 și o primește la prima schimbare.

const ORDINE_STRATEGIE = ['id', 'versiune', 'titlu', 'responsabil', 'obiectiv', 'masura', 'tinta', 'orizont', 'revizuire', 'stare',
  'creat_de', 'creat_la', 'modificat_de', 'modificat_la'];
// Elementele strategiei din metodologia 1.3, §7 (29 nov.): în antet, obiectivul cu măsura, ținta și orizontul, revizuirea
// și starea; în corp, descrierea liberă, „## Direcția” și „## De ce”. Toate opționale, în afară de titlu.
const CAMPURI_STRATEGIE = ['titlu', 'descriere', 'responsabil', 'obiectiv', 'masura', 'tinta', 'orizont', 'revizuire', 'stare', 'directia', 'de_ce'];

const corpStrategie = ({ descriere, directia, deCe }) => [String(descriere || '').trim(), directia ? `## Direcția\n\n${directia}` : '', deCe ? `## De ce\n\n${deCe}` : '']
  .filter(Boolean).join('\n\n');

// Câmpurile de antet date (gol = scos), validate; `d` e antetul de completat.
function campuriStrategie(d, input) {
  if ('responsabil' in input) d.responsabil = gol(input.responsabil) ? null : cereActor(input.responsabil, 'responsabil');
  for (const k of ['obiectiv', 'masura', 'tinta']) if (k in input) d[k] = textSau(input[k]);
  if ('orizont' in input) d.orizont = gol(input.orizont) ? null : cereData(input.orizont, 'orizont');
  if ('revizuire' in input) {
    if (!gol(input.revizuire) && !model.REVIZUIRI.includes(input.revizuire)) throw eroare('validare', `„revizuire” e una dintre: ${model.REVIZUIRI.join(', ')}; nu „${input.revizuire}”.`);
    d.revizuire = textSau(input.revizuire);
  }
  if ('stare' in input) d.stare = gol(input.stare) ? null : cereStare(input.stare, model.STARI_STRATEGIE);
  for (const k of Object.keys(d)) if (d[k] === null && ['responsabil', 'obiectiv', 'masura', 'tinta', 'orizont', 'revizuire', 'stare'].includes(k)) delete d[k];
  return d;
}

function creeazaStrategie(loc, input = {}, A) {
  const a = actor(A);
  faraStraine(input, CAMPURI_STRATEGIE, true);
  const titlu = cereTitlu(input.titlu, 'Strategia');
  const id = cereId(input.id, titlu);
  const d = campuriStrategie({ id, versiune: 1, titlu }, input);
  Object.assign(d, { creat_de: a.de, creat_la: moment() });
  const corp = corpStrategie({ descriere: input.descriere, directia: textSau(input.directia), deCe: textSau(input.de_ce) });
  return subLacat(lacatul(loc), () => {
    if (fs.existsSync(path.join(loc, cale.strategie(id)))) throw eroare('conflict', `Există deja strategia „${id}”.`);
    antet.scrie(loc, cale.strategie(id), d, corp, { ordine: ORDINE_STRATEGIE });
    return strategia(loc, id);
  });
}

function schimbaStrategie(loc, id, input = {}, A) {
  const a = actor(A);
  const { versiune, ...rest } = input;
  input = rest;
  faraStraine(input, CAMPURI_STRATEGIE, false);
  return subLacat(lacatul(loc), () => {
    const vechi = strategia(loc, id);
    const { date, corp } = antet.citeste(loc, cale.strategie(vechi.id));
    const v = cereVersiunea({ versiune }, date, `strategie:${vechi.id}`);
    const d = campuriStrategie({ ...date, id: vechi.id }, input);
    if ('titlu' in input) d.titlu = cereTitlu(input.titlu, 'Strategia');
    // corpul se recompune doar când se schimbă una din părțile lui; altfel rămâne cum l-a scris omul
    const parti = ['descriere', 'directia', 'de_ce'].some((k) => k in input);
    const corpNou = parti ? corpStrategie({
      descriere: 'descriere' in input ? input.descriere : vechi.descriere,
      directia: 'directia' in input ? textSau(input.directia) : vechi.directia,
      deCe: 'de_ce' in input ? textSau(input.de_ce) : vechi.deCe,
    }) : corp;
    const scris = (x, c) => antet.compune(x, c, { ordine: ORDINE_STRATEGIE });
    if (scris(d, corpNou) === scris({ ...date, id: vechi.id }, corp)) return vechi;
    Object.assign(d, { versiune: v + 1, modificat_de: a.de, modificat_la: moment() });
    antet.scrie(loc, cale.strategie(vechi.id), d, corpNou, { ordine: ORDINE_STRATEGIE });
    return strategia(loc, vechi.id);
  });
}

function strategia(loc, id) {
  const s = ID.test(String(id)) ? model.strategii(loc).find((x) => x.id === id) : null;
  if (!s) throw eroare('lipsa', `Nu există strategia „${id}”.`);
  return s;
}

// ---------- Etapa (contractul 1.4) ----------
// Etapele stau în `etape:` al proiectului, în ordine (§7). O etapă cu titlu se scrie `{ id, titlu }`; una scrisă doar
// cu id-ul (de mână, înainte de 1.4) rămâne așa până i se schimbă titlul. Schimbarea unei etape e o schimbare a
// proiectului: crește versiunea lui.

const etapaScrisa = (e) => (e.titlu && e.titlu !== e.id ? { id: e.id, titlu: e.titlu } : e.id);

function scrieEtapele(loc, proiectId, versiune, A, schimba) {
  const a = actor(A);
  return subLacat(lacatul(loc), () => {
    const p = model.proiect(loc, proiectId);
    const { date, corp } = antet.citeste(loc, cale.proiect(p.id));
    const v = cereVersiunea({ versiune }, date, `proiect:${p.id}`);
    const etape = p.etape.map((id) => ({ id, titlu: (p.titluriEtape || {})[id] || id }));
    const ales = schimba(etape, p);
    const d = { ...date, tip: 'proiect', id: p.id, etape: etape.map(etapaScrisa), versiune: v + 1, modificat_de: a.de, modificat_la: moment() };
    antet.scrie(loc, cale.proiect(p.id), d, corp, { ordine: ORDINE_PROIECT });
    return { proiect: p.id, etapa: ales };
  });
}

// input: { titlu, id? }; la sfârșitul etapelor. Un proiect închis nu primește etape noi.
function adaugaEtapa(loc, proiectId, input = {}, A) {
  const { versiune, ...rest } = input;
  faraStraine(rest, ['titlu'], true);
  const titlu = cereTitlu(rest.titlu, 'Etapa');
  const id = cereId(rest.id, titlu);
  return scrieEtapele(loc, proiectId, versiune, A, (etape, p) => {
    if (INCHISE.includes(p.stare)) throw eroare('validare', `Proiectul „${p.id}” e închis (${p.stare}); nu primește etape noi.`);
    if (etape.some((e) => e.id === id)) throw Object.assign(eroare('conflict', `Proiectul „${p.id}” are deja etapa „${id}”.`), { cheie: `etapa:${p.id}/${id}`, camp: 'id' });
    etape.push({ id, titlu });
    return id;
  });
}

// input: { titlu?, ordine? (1 = prima) }. Id-ul etapei rămâne: livrabilele trimit la el.
function schimbaEtapa(loc, proiectId, etapaId, input = {}, A) {
  const { versiune, ...rest } = input;
  faraStraine(rest, ['titlu', 'ordine'], false);
  return scrieEtapele(loc, proiectId, versiune, A, (etape, p) => {
    const i = etape.findIndex((e) => e.id === etapaId);
    if (i < 0) throw Object.assign(eroare('lipsa', `Proiectul „${p.id}” nu are etapa „${etapaId}”.`), { camp: 'id' });
    if ('titlu' in rest) etape[i].titlu = cereTitlu(rest.titlu, 'Etapa');
    if ('ordine' in rest) {
      if (!Number.isInteger(rest.ordine) || rest.ordine < 1 || rest.ordine > etape.length) throw Object.assign(eroare('validare', `„ordine” e locul etapei, de la 1 la ${etape.length}.`), { camp: 'ordine' });
      const [e] = etape.splice(i, 1);
      etape.splice(rest.ordine - 1, 0, e);
    }
    return etapaId;
  });
}

module.exports = { creeazaProiect, schimbaProiect, creeazaLivrabil, schimbaLivrabil, creeazaStrategie, schimbaStrategie, adaugaEtapa, schimbaEtapa, esteData, actor, cereId, azi, ACTOR, INCHISE };
