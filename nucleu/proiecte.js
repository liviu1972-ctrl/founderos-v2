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
// 1.17 (lucrul pregătit, raportul 105, §4.2): `termen` (termenul promis), `pregatit` (cine l-a pregătit și din ce),
// `revine` („Nu acum”), `lasat` („Nu e cazul”), `pornit` (versiunile părților la pornire) și `alegeri` (istoricul
// gesturilor). Toate opționale; un program mai vechi le păstrează, fiindcă antetul ține ce nu cunoaște.
const ORDINE_PROIECT = ['tip', 'id', 'versiune', 'titlu', 'strategie', 'divizie', 'responsabil', 'stare', 'inceput', 'termen', 'conditii_finalizare', 'etape',
  'inchis_la', 'decizie', 'inchis_de', 'pregatit', 'revine', 'lasat', 'pornit', 'creat_de', 'creat_la', 'modificat_de', 'modificat_la', 'alegeri'];
const ORDINE_LIVRABIL = ['tip', 'id', 'versiune', 'titlu', 'etapa', 'responsabil', 'termen', 'stare', 'criterii_acceptare',
  'creat_de', 'creat_la', 'modificat_de', 'modificat_la'];
const CAMPURI_PROIECT = ['titlu', 'strategie', 'divizie', 'responsabil', 'stare', 'inceput', 'termen', 'conditii_finalizare', 'etape', 'decizie', 'obiectiv'];
const CAMPURI_LIVRABIL = ['titlu', 'etapa', 'responsabil', 'termen', 'stare', 'criterii_acceptare', 'pasi', 'text'];
const FORMA_ACTOR = '„om:<id>”, „rol:<id>” sau „asistent:<id>”';
// Numele paginii proiectelor, în vorbele locului (2.39.0): în locul personal, „Proiectele mele”; altfel, „Sistemul de
// Creștere”. Pentru răspunsul unui proiect pregătit („îl vezi în aplicație, la …”).
function paginaProiectelor(loc) {
  try { return require('./structura').felulLocului(loc) === 'personal' ? 'Proiectele mele' : 'Sistemul de Creștere'; } catch { return 'Sistemul de Creștere'; }
}
const spunePregatit = (loc, titlu) => `L-am pregătit, propus: îl vezi în aplicație, la ${paginaProiectelor(loc)} → „${titlu}”; acolo îl pornești, îl schimbi sau îl lași.`;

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

// 1.17: vorbele omului din care a pornit proiectul pregătit, sub „## Din ce”, ca citat (`model.js` le citește fără semn).
const DIN_MAX = 1500;
const cuDinCe = (corp, text) => cuSectiune(corp, 'Din ce', 'Din ce', textSau(text) ? String(text).trim().split(/\r?\n/).map((l) => `> ${l}`.trimEnd()).join('\n') : '');
function cereDin(v) {
  const t = textSau(v);
  if (t && t.length > DIN_MAX) throw Object.assign(eroare('validare', `„din” (vorbele omului) are cel mult ${DIN_MAX} de caractere.`), { camp: 'din' });
  return t;
}
// Corpul unui proiect: obiectivul, apoi vorbele din care a pornit (la unul pregătit), apoi ce era scris.
const corpProiect = (corp, obiectiv, din) => cuObiectiv(din === undefined ? corp : cuDinCe(corp, din), obiectiv);

// input: { titlu, responsabil, id?, strategie?, divizie?, stare? (implicit activ), inceput? (implicit azi), termen?,
//          conditii_finalizare?, etape?: [id], obiectiv?, decizie? (doar cu o stare închisă) }
// 1.17: cu `pregatit` ({ de, sesiune }, din `proiect.js` sau `pregateste`), proiectul e pregătit de un agent: starea
// implicită e `propus`, iar livrabilele și taskurile lui se nasc propuse; `din` sunt vorbele omului.
function creeazaProiect(loc, input = {}, A, { pregatit = null, din = null } = {}) {
  const a = actor(A);
  faraStraine(input, CAMPURI_PROIECT, true);
  const titlu = cereTitlu(input.titlu, 'Proiectul');
  const id = cereId(input.id, titlu);
  if (gol(input.responsabil)) throw eroare('validare', `Proiectul are nevoie de un responsabil: ${FORMA_ACTOR}.`);
  const d = {
    tip: 'proiect', id, versiune: 1, titlu, strategie: trimitere(input.strategie, 'strategie'), divizie: trimitere(input.divizie, 'divizie'),
    responsabil: cereActor(input.responsabil, 'responsabil'), stare: cereStare(gol(input.stare) ? (pregatit ? 'propus' : 'activ') : input.stare, model.STARI_PROIECT),
    inceput: gol(input.inceput) ? azi() : cereData(input.inceput, 'inceput'), termen: gol(input.termen) ? undefined : cereData(input.termen, 'termen'), conditii_finalizare: textSau(input.conditii_finalizare),
    etape: cereEtape(input.etape), inchis_la: null, decizie: null,
    // 1.22: din sesiunea de Jurnal (`din: sesiune-jurnal`), pregătit de cine a pregătit observația (asistentul de sistem)
    pregatit: pregatit ? { de: textSau(pregatit.de) || a.de, la: moment(), din: textSau(pregatit.din) || 'chat', sesiune: textSau(pregatit.sesiune) } : undefined,
    creat_de: a.de, creat_la: moment(),
  };
  const vorbe = cereDin(din);
  aplicaStarea(d, null, input, a);
  return subLacat(lacatul(loc), () => {
    if (fs.existsSync(path.join(loc, cale.proiect(id)))) throw eroare('conflict', `Există deja proiectul „${id}”.`);
    antet.scrie(loc, cale.proiect(id), d, corpProiect('', input.obiectiv, vorbe), { ordine: ORDINE_PROIECT });
    return model.proiect(loc, id);
  });
}

// input: orice dintre titlu, strategie, divizie, responsabil, stare, inceput, termen, conditii_finalizare, etape,
// obiectiv, decizie. `null` scoate o trimitere (strategie, divizie) sau termenul. Fără nimic schimbat, fișierul nu se
// rescrie. 1.17: la un proiect pregătit, încă propus, `stare: activ` e „Pornește proiectul” (`porneste`), cu
// părțile lui; altă stare deschisă nu se pune de mână.
function schimbaProiect(loc, id, input = {}, A) {
  const a = actor(A);
  const { versiune, ...rest } = input;
  input = rest;
  faraStraine(input, CAMPURI_PROIECT, false);
  if ('stare' in input && !INCHISE.includes(input.stare)) {
    let p0 = null;
    try { p0 = model.proiect(loc, id); } catch { p0 = null; }
    if (p0 && p0.pregatit && p0.stare === 'propus' && input.stare !== 'propus') {
      if (input.stare !== 'activ' || Object.keys(input).length > 1) throw eroare('validare', `Proiectul „${p0.titlu}” e pregătit de un asistent: pornește singur, cu „Pornește proiectul” (stare: activ, fără alte câmpuri), cu livrabilele și taskurile lui.`);
      return porneste(loc, id, { versiune }, A);
    }
  }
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
    if ('termen' in input) { if (gol(input.termen)) delete d.termen; else d.termen = cereData(input.termen, 'termen'); }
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
  return subLacat(lacatul(loc), () => livrabilNou(loc, model.proiect(loc, proiectId), id, titlu, input, a));
}

// 1.17: starea cu care se naște un livrabil: `propus` într-un proiect propus pregătit de un agent (și doar acolo), altfel
// cea dată sau `de_facut`, ca azi. Starea părților unui proiect pregătit o schimbă doar gesturile.
const PROPUS_PORNESTE = 'Un livrabil propus pornește odată cu proiectul („Pornește proiectul”); până atunci i se schimbă doar titlul, omul, termenul și celelalte câmpuri.';
const ePregatitPropus = (p) => !!(p && p.pregatit && p.stare === 'propus');
function stareaLaNastere(p, stare) {
  if (ePregatitPropus(p)) {
    if (!gol(stare) && stare !== 'propus') throw eroare('validare', PROPUS_PORNESTE);
    return 'propus';
  }
  if (stare === 'propus') throw eroare('validare', 'Starea „propus” o are un livrabil doar într-un proiect propus pregătit de un asistent.');
  return cereStare(gol(stare) ? 'de_facut' : stare, model.STARI_LIVRABIL);
}

// Livrabilul nou, scris în proiectul `p`; sub blocarea proiectelor, ținută de cine cheamă.
function livrabilNou(loc, p, id, titlu, input, a) {
  if (INCHISE.includes(p.stare)) throw eroare('validare', `Proiectul „${p.id}” e închis (${p.stare}); nu primește livrabile noi.`);
  if (fs.existsSync(path.join(loc, cale.livrabil(p.id, id)))) throw eroare('conflict', `Există deja livrabilul „${id}” în proiectul „${p.id}”.`);
  const d = {
    tip: 'livrabil', id, versiune: 1, titlu, etapa: etapaLivrabilului(input.etapa, p),
    // fără responsabil spus, livrabilul e al responsabilului de proiect
    responsabil: gol(input.responsabil) ? (ACTOR.test(String(p.responsabil)) ? p.responsabil : null) : cereActor(input.responsabil, 'responsabil'),
    termen: gol(input.termen) ? null : cereData(input.termen, 'termen'),
    stare: stareaLaNastere(p, input.stare),
    criterii_acceptare: textSau(input.criterii_acceptare), creat_de: a.de, creat_la: moment(),
  };
  antet.scrie(loc, cale.livrabil(p.id, id), d, corpLivrabil(input.text, cerePasi(input.pasi)), { ordine: ORDINE_LIVRABIL });
  return model.livrabil(loc, p.id, id);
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
    // 1.17: starea „propus” o pun și o scot doar gesturile pe proiectul pregătit
    if ('stare' in input && input.stare !== vechi.stare && (vechi.stare === 'propus' || input.stare === 'propus')) throw eroare('validare', vechi.stare === 'propus' ? PROPUS_PORNESTE : 'Starea „propus” o pun doar gesturile pe proiectul pregătit.');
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

// ---------- Proiectul pregătit (1.17; lucrul pregătit, raportul 105, §4.2) ----------
// Agentul pregătește un proiect întreg (livrabile, taskuri), propus; omul îl pornește, îl corectează, scoate părți, îl
// amână („Nu acum”), îl lasă („Nu e cazul”) sau se răzgândește. Gesturile trec prin lista din `nucleu/pregatite.js`;
// aici sunt scrierile, sub blocarea proiectelor (și, pentru taskuri, a taskurilor, luată după ea). Istoricul gesturilor
// stă în antetul proiectului (`alegeri`, cel mult 100).

const taskuri = require('./taskuri');
const ALEGERI_MAX = 100;
const TITLU_PREGATIT_MAX = 200;
const LIVRABILE_MAX = 12;
const TASKURI_MAX = 40;
const cheieProiect = (id) => `proiect:${id}`;
const cheieLivrabil = (p, l) => `livrabil:${p}/${l}`;
const cheieTask = (id) => `task:${id}`;
const cuCamp = (e, camp) => Object.assign(e, { camp });

// Pornirea, lăsarea și răzgândirea le face doar omul (sau asistentul lui, la vorba lui); un agent al unui rol propune.
function omulGestului(A) {
  const m = /^(?:om|asistent):([a-z0-9][a-z0-9-]{0,63})$/.exec(String((A && A.de) || ''));
  if (!m) throw cuCamp(eroare('interzis', 'La lucrul pregătit hotărăște omul (sau asistentul lui, la vorba lui), nu un asistent al unui rol: asistentul propune, omul hotărăște.'), 'de');
  return m[1];
}
function titluPregatit(v, ce) {
  const t = cereTitlu(v, ce).replace(/\s+/g, ' ');
  if (t.length > TITLU_PREGATIT_MAX) throw eroare('validare', `Titlul are cel mult ${TITLU_PREGATIT_MAX} de caractere: „${t.slice(0, 40)}…”.`);
  return t;
}
function cheiPermise(o, permise, ce) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw eroare('validare', `${ce} e un obiect.`);
  for (const k of Object.keys(o)) if (!permise.includes(k)) throw eroare('validare', `${ce}: câmp necunoscut „${k}” (${permise.join(', ')}).`);
}
const adaugaAlegeri = (d, a, intrari) => {
  if (!intrari.length) return;
  const la = moment();
  d.alegeri = [...(Array.isArray(d.alegeri) ? d.alegeri : []), ...intrari.map((x) => ({ la, de: a.de, ...x }))].slice(-ALEGERI_MAX);
};

// Proiectul, recitit sub blocare, cu antetul lui; unul care nu e pregătit de un agent nu primește gesturi.
function pregatitul(loc, id) {
  const p = model.proiect(loc, id);
  if (!p.pregatit) throw cuCamp(eroare('validare', `Proiectul „${p.titlu}” nu e pregătit de un asistent: se schimbă ca orice proiect (proiect.modifica).`), 'cheie');
  return { p, ...antet.citeste(loc, cale.proiect(p.id)) };
}
const taskurileProiectului = (loc, id) => taskuri.toate(loc).filter((t) => t.proiect === id);
function scrieProiectul(loc, id, d, corp, a, v) {
  Object.assign(d, { tip: 'proiect', id, versiune: v + 1, modificat_de: a.de, modificat_la: moment() });
  antet.scrie(loc, cale.proiect(id), d, corp, { ordine: ORDINE_PROIECT });
  return model.proiect(loc, id);
}
// Un livrabil, schimbat direct (sub blocarea proiectelor): `fa(d)` schimbă antetul și spune dacă s-a schimbat ceva.
// → versiunea de după
function scrieLivrabilul(loc, pid, lid, a, fa) {
  const { date, corp } = antet.citeste(loc, cale.livrabil(pid, lid));
  const d = { ...date, tip: 'livrabil', id: lid };
  if (!fa(d)) return model.versiunea(date);
  Object.assign(d, { versiune: model.versiunea(date) + 1, modificat_de: a.de, modificat_la: moment() });
  antet.scrie(loc, cale.livrabil(pid, lid), d, corp, { ordine: ORDINE_LIVRABIL });
  return d.versiune;
}

// „Mă răzgândesc” după „Pornește proiectul” merge cât fiecare parte pornită are versiunea de la pornire și nu s-a născut
// nimic nou în proiect de atunci (raportul 105, §11, 4); după „Nu acum” și „Nu e cazul”, mereu. Funcție pe date.
function poateRazgandi(p, livrabile, taskuriP) {
  if (!p || !p.pregatit) return false;
  if (p.lasat || (p.stare === 'propus' && p.revine)) return true;
  if (p.stare !== 'activ' || !p.pornit) return false;
  const { livrabile: vl, taskuri: vt } = p.pornit;
  if (Object.entries(vl).some(([id, v]) => { const l = livrabile.find((x) => x.id === id); return !l || l.versiune !== v; })) return false;
  if (Object.entries(vt).some(([id, v]) => { const t = taskuriP.find((x) => x.id === id); return !t || t.versiune !== v; })) return false;
  // o parte care n-a pornit atunci e una scoasă din propunere sau una născută după pornire
  if (livrabile.some((l) => !(l.id in vl) && l.stare !== 'anulat')) return false;
  return !taskuriP.some((t) => !(t.id in vt) && !(t.stare === 'anulata' && t.explicatie === taskuri.SCOS_DIN_PROPUNERE));
}

const CHEI_PREGATESTE = ['titlu', 'responsabil', 'id', 'strategie', 'divizie', 'inceput', 'termen', 'obiectiv', 'conditii_finalizare', 'din', 'livrabile', 'taskuri', 'sesiune'];
const CHEI_LIVRABIL_PREGATIT = ['titlu', 'id', 'responsabil', 'termen', 'criterii_acceptare', 'pasi', 'text', 'taskuri'];
const CHEI_TASK_PREGATIT = ['titlu', 'responsabil', 'termen', 'ziLucru', 'durataMin', 'descriere', 'pasi'];

// Un task al propunerii, verificat înainte de orice scriere; `implicit`: responsabilul livrabilului sau al proiectului.
function taskPregatit(t, implicit, ce) {
  cheiPermise(t, CHEI_TASK_PREGATIT, ce);
  const x = { titlu: titluPregatit(t.titlu, 'Taskul'), responsabil: gol(t.responsabil) ? implicit : cereActor(t.responsabil, 'responsabil') };
  if (!gol(t.termen)) x.termen = cereData(t.termen, 'termen');
  if (!gol(t.ziLucru)) x.ziLucru = cereData(t.ziLucru, 'ziLucru');
  if (t.durataMin != null) {
    if (!(Number.isInteger(t.durataMin) && t.durataMin >= 5 && t.durataMin <= 480)) throw eroare('validare', '„durataMin” e un număr întreg de minute, între 5 și 480.');
    x.durataMin = t.durataMin;
  }
  if (!gol(t.descriere)) x.descriere = String(t.descriere).trim();
  if (t.pasi != null) x.pasi = cerePasi(t.pasi);
  return x;
}

// `proiect.js pregateste` (raportul 105, §6): proiectul întreg, cu livrabilele și taskurile lor, toate propuse, cu
// `pregatit` (cine, când, din ce sesiune) și vorbele omului sub „## Din ce”. Totul se verifică înainte de prima scriere.
// input: { titlu, responsabil, id?, strategie?, divizie?, inceput?, termen?, obiectiv?, conditii_finalizare?, din?,
//          livrabile?: [{ titlu, id?, responsabil?, termen?, criterii_acceptare?, pasi?, text?, taskuri?: [Task] }],
//          taskuri?: [Task], sesiune? }   Task: { titlu, responsabil?, termen?, ziLucru?, durataMin?, descriere?, pasi? }
// 1.22: `cum` ({ din, de }), doar din program: proiectul făcut din ieșirea „Un proiect” a sesiunii de Jurnal
// (`din: sesiune-jurnal`, `de`: cine a pregătit observația).
function pregateste(loc, input = {}, A, cum = {}) {
  const a = actor(A);
  cheiPermise(input, CHEI_PREGATESTE, 'Proiectul pregătit');
  const titlu = titluPregatit(input.titlu, 'Proiectul');
  const id = cereId(input.id, titlu);
  if (gol(input.responsabil)) throw eroare('validare', `Proiectul are nevoie de un responsabil: ${FORMA_ACTOR}.`);
  const responsabil = cereActor(input.responsabil, 'responsabil');
  const vorbe = cereDin(input.din);
  const listaLiv = input.livrabile == null ? [] : input.livrabile;
  const listaTask = input.taskuri == null ? [] : input.taskuri;
  if (!Array.isArray(listaLiv) || !Array.isArray(listaTask)) throw eroare('validare', '„livrabile” și „taskuri” sunt liste.');
  if (listaLiv.length > LIVRABILE_MAX) throw eroare('validare', `Un proiect pregătit are cel mult ${LIVRABILE_MAX} livrabile.`);
  const ids = new Set();
  const livrabile = listaLiv.map((l, i) => {
    cheiPermise(l, CHEI_LIVRABIL_PREGATIT, `Livrabilul ${i + 1}`);
    const t = titluPregatit(l.titlu, 'Livrabilul');
    const lid = cereId(l.id, t);
    if (ids.has(lid)) throw eroare('validare', `Două livrabile au același id, „${lid}”; dă-le „id” diferite.`);
    ids.add(lid);
    const resp = gol(l.responsabil) ? responsabil : cereActor(l.responsabil, 'responsabil');
    if (l.taskuri != null && !Array.isArray(l.taskuri)) throw eroare('validare', '„taskuri” e o listă.');
    cerePasi(l.pasi);
    return {
      id: lid, intrare: { titlu: t, id: lid, responsabil: resp, termen: gol(l.termen) ? null : cereData(l.termen, 'termen'), criterii_acceptare: l.criterii_acceptare, pasi: l.pasi, text: l.text },
      taskuri: (l.taskuri || []).map((x, j) => taskPregatit(x, resp, `Taskul ${j + 1} al livrabilului „${t}”`)),
    };
  });
  const libere = listaTask.map((x, j) => taskPregatit(x, responsabil, `Taskul ${j + 1}`));
  const nTask = libere.length + livrabile.reduce((s, l) => s + l.taskuri.length, 0);
  if (nTask > TASKURI_MAX) throw eroare('validare', `Un proiect pregătit are cel mult ${TASKURI_MAX} de taskuri.`);
  const intrare = { titlu, id, responsabil, strategie: input.strategie, divizie: input.divizie, inceput: input.inceput, termen: input.termen, obiectiv: input.obiectiv, conditii_finalizare: input.conditii_finalizare };
  for (const k of Object.keys(intrare)) if (intrare[k] === undefined) delete intrare[k];
  const sesiune = textSau(input.sesiune) || textSau(A && A.sesiune);
  const p = creeazaProiect(loc, intrare, A, { pregatit: { sesiune, din: cum.din, de: cum.de }, din: vorbe });
  const scrise = subLacat(lacatul(loc), () => livrabile.map((l) => livrabilNou(loc, p, l.id, l.intrare.titlu, l.intrare, a)));
  const create = [];
  for (const l of livrabile) for (const t of l.taskuri) create.push(taskuri.creeaza(loc, { ...t, proiect: id, livrabil: l.id }, A));
  for (const t of libere) create.push(taskuri.creeaza(loc, { ...t, proiect: id }, A));
  return {
    proiect: model.proiect(loc, id), livrabile: scrise,
    taskuri: create.map((t) => ({ id: t.id, titlu: t.titlu, responsabil: t.responsabil, livrabil: t.livrabil, termen: t.termen, stare: t.stare })),
    pagina: `#/proiect/${id}`,
    spune: spunePregatit(loc, titlu),
  };
}

// „Pornește proiectul” (`propus.pastreaza`): proiectul activ (început azi, dacă era în viitor), fiecare parte propusă
// pornită (`de_facut`); cele scoase rămân anulate. `pornit` ține versiunile de după, pentru „Mă răzgândesc”.
function porneste(loc, id, { versiune } = {}, A) {
  omulGestului(A);
  const a = actor(A);
  return subLacat(lacatul(loc), () => {
    const { p, date, corp } = pregatitul(loc, id);
    if (p.lasat) throw cuCamp(eroare('validare', `Proiectul „${p.titlu}” e lăsat („Nu e cazul”); „Mă răzgândesc” îl readuce.`), 'cheie');
    if (p.stare !== 'propus') throw cuCamp(eroare('validare', `Proiectul „${p.titlu}” nu mai e propus (e ${p.stare}).`), 'cheie');
    const v = cereVersiunea({ versiune }, date, cheieProiect(p.id));
    const vl = {};
    for (const l of model.livrabile(loc, p.id).filter((x) => x.stare === 'propus')) vl[l.id] = scrieLivrabilul(loc, p.id, l.id, a, (d) => { d.stare = 'de_facut'; return true; });
    const vt = {};
    for (const t of taskurileProiectului(loc, p.id).filter((x) => x.stare === 'propus')) vt[t.id] = taskuri.stareaPropusa(loc, t.id, 'de_facut', A).versiune;
    const d = { ...date, stare: 'activ' };
    const inceput = d.inceput || null;
    if (!inceput || String(inceput) > azi()) d.inceput = azi();
    delete d.revine;
    d.pornit = { la: moment(), de: a.de, inceput, livrabile: vl, taskuri: vt };
    adaugaAlegeri(d, a, [{ gest: 'pastreaza', tinta: cheieProiect(p.id), titlu: p.titlu }]);
    return scrieProiectul(loc, p.id, d, corp, a, v);
  });
}

// „Nu acum” (`revine`: proiectul rămâne propus, cu tot ce s-a schimbat, și nu e în „Activitatea mea” până atunci) și
// „Nu e cazul” (oprit, cu decizia „Nu e cazul[: motiv].”; închiderea o semnează omul). Aceeași alegere, cu același
// motiv sau aceeași zi, nu scrie nimic; „Nu e cazul” cu alt motiv scrie motivul nou (motivul vine după gest).
function lasaProiectul(loc, id, { alegere, motiv = null, pana = null, versiune } = {}, A) {
  if (alegere == null) return razgandeste(loc, id, { versiune }, A);
  const om = omulGestului(A);
  const a = actor(A);
  if (!['nu-acum', 'nu-e-cazul'].includes(alegere)) throw cuCamp(eroare('validare', `La proiectul pregătit, „${alegere}” nu e o alegere (nu-acum, nu-e-cazul).`), 'alegere');
  return subLacat(lacatul(loc), () => {
    const { p, date, corp } = pregatitul(loc, id);
    const v = cereVersiunea({ versiune }, date, cheieProiect(p.id));
    const d = { ...date };
    const m = textSau(motiv);
    if (alegere === 'nu-acum') {
      if (p.stare !== 'propus' || p.lasat) throw cuCamp(eroare('validare', `Proiectul „${p.titlu}” nu mai e propus (e ${p.lasat ? 'lăsat' : p.stare}).`), 'cheie');
      if (!esteData(pana)) throw cuCamp(eroare('validare', '„pana” e o dată de forma AAAA-LL-ZZ.'), 'pana');
      if (p.revine === pana) return p;
      d.revine = pana;
      adaugaAlegeri(d, a, [{ gest: 'nu-acum', tinta: cheieProiect(p.id), titlu: p.titlu, pana }]);
      return scrieProiectul(loc, p.id, d, corp, a, v);
    }
    if (p.lasat ? p.lasat.alegere !== 'nu-e-cazul' : p.stare !== 'propus') throw cuCamp(eroare('validare', `Proiectul „${p.titlu}” nu mai e propus (e ${p.stare}).`), 'cheie');
    if (p.lasat && (p.lasat.motiv || null) === m) return p;
    Object.assign(d, { stare: 'oprit', decizie: `Nu e cazul${m ? `: ${m.replace(/[.\s]+$/, '')}` : ''}.`, inchis_la: d.inchis_la && p.lasat ? d.inchis_la : moment(), inchis_de: `om:${om}`,
      lasat: { alegere: 'nu-e-cazul', motiv: m, la: moment(), de: a.de } });
    delete d.revine;
    adaugaAlegeri(d, a, [{ gest: 'nu-e-cazul', tinta: cheieProiect(p.id), titlu: p.titlu, ...(m ? { motiv: m } : {}) }]);
    return scrieProiectul(loc, p.id, d, corp, a, v);
  });
}

// „Mă răzgândesc”: după „Nu e cazul”, iar propus; după „Nu acum”, fără zi; după „Pornește proiectul”, totul iar propus,
// doar cât nimic n-a fost lucrat (`poateRazgandi`), altfel `validare` cu mesajul pentru om. Fără nimic de întors, nu
// scrie nimic.
function razgandeste(loc, id, { versiune } = {}, A) {
  omulGestului(A);
  const a = actor(A);
  return subLacat(lacatul(loc), () => {
    const { p, date, corp } = pregatitul(loc, id);
    const v = cereVersiunea({ versiune }, date, cheieProiect(p.id));
    const d = { ...date };
    const alegere = { gest: 'razgandire', tinta: cheieProiect(p.id), titlu: p.titlu };
    if (p.lasat) {
      Object.assign(d, { stare: 'propus', decizie: null, inchis_la: null });
      delete d.lasat;
      delete d.inchis_de;
      adaugaAlegeri(d, a, [{ ...alegere, din: 'nu-e-cazul' }]);
      return scrieProiectul(loc, p.id, d, corp, a, v);
    }
    if (p.stare === 'propus' && p.revine) {
      delete d.revine;
      adaugaAlegeri(d, a, [{ ...alegere, din: 'nu-acum' }]);
      return scrieProiectul(loc, p.id, d, corp, a, v);
    }
    if (p.stare !== 'activ' || !p.pornit) return p;
    const livrabile = model.livrabile(loc, p.id);
    if (!poateRazgandi(p, livrabile, taskurileProiectului(loc, p.id))) throw cuCamp(eroare('validare', `S-a lucrat deja la „${p.titlu}”; rămâne cum e.`), 'cheie');
    // taskurile întâi, fiecare cu versiunea de la pornire: dacă cineva l-a atins chiar acum, se oprește aici (conflict)
    for (const [tid, tv] of Object.entries(p.pornit.taskuri)) taskuri.stareaPropusa(loc, tid, 'propus', A, null, tv);
    for (const lid of Object.keys(p.pornit.livrabile)) scrieLivrabilul(loc, p.id, lid, a, (x) => { x.stare = 'propus'; return true; });
    d.stare = 'propus';
    if (p.pornit.inceput) d.inceput = p.pornit.inceput;
    delete d.pornit;
    adaugaAlegeri(d, a, [{ ...alegere, din: 'pornire' }]);
    return scrieProiectul(loc, p.id, d, corp, a, v);
  });
}

// Câmpurile care se corectează pe loc, pe parte, cum se scriu pe disc (lista lor e a gesturilor, `nucleu/pregatite.js`).
const PE_DISC_PREGATIT = { titlu: 'titlu', obiectiv: 'obiectiv', conditiiFinalizare: 'conditii_finalizare', responsabil: 'responsabil', termen: 'termen' };
// O valoare corectată, verificată după câmp: titlul (1–200), omul (un actor), termenul (o dată sau nimic), textele.
function valoareCorectata(camp, v, ce) {
  if (camp === 'titlu') return titluPregatit(v, ce);
  if (camp === 'responsabil') return cereActor(v, 'responsabil');
  if (camp === 'termen') return gol(v) ? null : cereData(v, 'termen');
  return textSau(v);
}
const scurt = (v) => (v == null ? null : String(v).length > 120 ? `${String(v).slice(0, 119)}…` : String(v));

// `propus.schimba` pe proiectul pregătit: `schimbari` (Schimbare[], verificate de `pregatite.js` pe listă) pe proiect,
// pe livrabile și pe taskuri: corectarea câmpurilor, scoaterea și punerea la loc (un livrabil cu taskurile lui), iar din
// baghetă și părțile noi. Proiectul rămâne propus. Cu `prin: bagheta`, un singur rând în `alegeri`, cu rândul omului.
function schimbaPropunerea(loc, id, schimbari, { prin = 'om', rand = null, versiune } = {}, A) {
  const a = actor(A);
  return subLacat(lacatul(loc), () => {
    const { p, date, corp } = pregatitul(loc, id);
    if (p.lasat || p.stare !== 'propus') throw cuCamp(eroare('validare', `Proiectul „${p.titlu}” nu mai e propus (e ${p.lasat ? 'lăsat' : p.stare}); se schimbă ca orice proiect.`), 'cheie');
    const v = cereVersiunea({ versiune }, date, cheieProiect(p.id));
    const d = { ...date };
    let corpNou = corp;
    const intrari = [];
    let n = 0;
    const livrabilul = (k) => {
      const m = /^livrabil:([^/]+)\/([^/]+)$/.exec(String(k));
      const l = m && m[1] === p.id ? model.livrabile(loc, p.id).find((x) => x.id === m[2]) : null;
      if (!l) throw cuCamp(eroare('validare', `„${k}” nu e un livrabil al proiectului „${p.titlu}”.`), 'schimbari');
      return l;
    };
    const taskul = (k) => {
      const m = /^task:(.+)$/.exec(String(k));
      const t = m ? taskurileProiectului(loc, p.id).find((x) => x.id === m[1]) : null;
      if (!t) throw cuCamp(eroare('validare', `„${k}” nu e un task al proiectului „${p.titlu}”.`), 'schimbari');
      return t;
    };
    const propusa = (x, k) => { if (x.stare !== 'propus') throw cuCamp(eroare('validare', `„${x.titlu}” e scos din propunere; „Pune la loc” îl readuce.`), 'schimbari'); return x; };
    const corectat = (tinta, titlu, camp, vechi, nou) => { n += 1; intrari.push({ gest: 'corecteaza', tinta, titlu, camp, vechi: scurt(vechi), nou: scurt(nou) }); };
    for (const s of schimbari) {
      if ('parte' in s) {
        const campuri = Object.entries(s.campuri || {});
        if (s.parte === cheieProiect(p.id)) {
          for (const [c, val] of campuri) {
            const nou = valoareCorectata(c, val, 'Proiectul');
            const vechi = c === 'obiectiv' ? model.sectiune(corpNou, 'Obiectiv') || null : c === 'conditiiFinalizare' ? textSau(d.conditii_finalizare) : textSau(d[PE_DISC_PREGATIT[c]]);
            if ((vechi || null) === (nou || null)) continue;
            if (c === 'obiectiv') corpNou = cuObiectiv(corpNou, nou);
            else if (nou == null) delete d[PE_DISC_PREGATIT[c]];
            else d[PE_DISC_PREGATIT[c]] = nou;
            corectat(cheieProiect(p.id), p.titlu, c, vechi, nou);
          }
        } else if (/^livrabil:/.test(s.parte)) {
          const l = propusa(livrabilul(s.parte));
          scrieLivrabilul(loc, p.id, l.id, a, (x) => {
            let schimbat = false;
            for (const [c, val] of campuri) {
              const nou = valoareCorectata(c, val, 'Livrabilul');
              const vechi = textSau(x[c]);
              if ((vechi || null) === (nou || null)) continue;
              x[c] = nou;
              schimbat = true;
              corectat(s.parte, l.titlu, c, vechi, nou);
            }
            return schimbat;
          });
        } else {
          const t = propusa(taskul(s.parte));
          const noi = {};
          for (const [c, val] of campuri) {
            const nou = valoareCorectata(c, val, 'Taskul');
            if ((t[c] == null ? null : String(t[c])) === (nou == null ? null : String(nou))) continue;
            noi[c] = nou;
            corectat(s.parte, t.titlu, c, t[c], nou);
          }
          if (Object.keys(noi).length) taskuri.modifica(loc, t.id, { versiune: taskuri.gaseste(loc, t.id).versiune, ...noi }, A);
        }
      } else if ('scoate' in s || 'punelaloc' in s) {
        const inapoi = 'punelaloc' in s;
        const k = inapoi ? s.punelaloc : s.scoate;
        if (/^livrabil:/.test(String(k))) {
          const l = livrabilul(k);
          if (l.stare !== (inapoi ? 'anulat' : 'propus')) continue;
          scrieLivrabilul(loc, p.id, l.id, a, (x) => { x.stare = inapoi ? 'propus' : 'anulat'; return true; });
          for (const t of taskurileProiectului(loc, p.id).filter((x) => x.livrabil === l.id && x.stare === (inapoi ? 'anulata' : 'propus') && (!inapoi || x.explicatie === taskuri.SCOS_DIN_PROPUNERE))) {
            taskuri.stareaPropusa(loc, t.id, inapoi ? 'propus' : 'anulata', A);
          }
          n += 1;
          intrari.push({ gest: 'scoate', tinta: k, titlu: l.titlu, ...(inapoi ? { inapoi: true } : {}) });
        } else {
          const t = taskul(k);
          if (inapoi && t.livrabil && model.livrabile(loc, p.id).some((x) => x.id === t.livrabil && x.stare === 'anulat')) throw cuCamp(eroare('validare', `Taskul „${t.titlu}” e într-un livrabil scos: pune întâi livrabilul la loc.`), 'schimbari');
          if (t.stare !== (inapoi ? 'anulata' : 'propus')) continue;
          taskuri.stareaPropusa(loc, t.id, inapoi ? 'propus' : 'anulata', A);
          n += 1;
          intrari.push({ gest: 'scoate', tinta: k, titlu: t.titlu, ...(inapoi ? { inapoi: true } : {}) });
        }
      } else if ('adauga' in s) {
        const x = s.adauga || {};
        cheiPermise(x, ['tip', 'titlu', 'responsabil', 'termen', 'livrabil', 'taskuri'], 'O parte nouă');
        if (x.tip === 'livrabil') {
          const t = titluPregatit(x.titlu, 'Livrabilul');
          const resp = gol(x.responsabil) ? p.responsabil : cereActor(x.responsabil, 'responsabil');
          const l = livrabilNou(loc, p, cereId(null, t), t, { responsabil: resp, termen: x.termen }, a);
          for (const y of x.taskuri || []) taskuri.creeaza(loc, { ...taskPregatit(y, resp, 'Taskul nou'), proiect: p.id, livrabil: l.id }, A);
          n += 1;
        } else if (x.tip === 'task') {
          const l = x.livrabil ? propusa(livrabilul(x.livrabil)) : null;
          taskuri.creeaza(loc, { ...taskPregatit({ titlu: x.titlu, responsabil: x.responsabil, termen: x.termen }, l ? l.responsabil : p.responsabil, 'Taskul nou'), proiect: p.id, ...(l ? { livrabil: l.id } : {}) }, A);
          n += 1;
        } else throw cuCamp(eroare('validare', 'O parte nouă e „livrabil” sau „task”.'), 'schimbari');
      }
    }
    if (!n) return p;
    if (prin === 'bagheta') adaugaAlegeri(d, a, [{ gest: 'bagheta', tinta: cheieProiect(p.id), titlu: p.titlu, ...(rand ? { rand: String(rand).slice(0, 300) } : {}), schimbari: n }]);
    else adaugaAlegeri(d, a, intrari);
    return scrieProiectul(loc, p.id, d, corpNou, a, v);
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

module.exports = {
  creeazaProiect, schimbaProiect, creeazaLivrabil, schimbaLivrabil, creeazaStrategie, schimbaStrategie, adaugaEtapa, schimbaEtapa, esteData, actor, cereId, azi, ACTOR, INCHISE,
  // 1.17: proiectul pregătit
  pregateste, porneste, lasaProiectul, razgandeste, schimbaPropunerea, poateRazgandi, ALEGERI_MAX, DIN_MAX, LIVRABILE_MAX, TASKURI_MAX,
  paginaProiectelor, spunePregatit,
};
