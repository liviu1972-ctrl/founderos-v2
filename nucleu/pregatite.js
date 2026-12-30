'use strict';
// Lucrul pregătit (raportul 105; hotărârea lui Liviu din 1 dec.: „toate propunerile le confirm”): ce scrie un agent
// sau programul în starea „propus”, la care omul răspunde cu aceleași gesturi peste tot. Lista e una, aici: felurile de
// lucru pregătit, cu gesturile fiecăruia și operația sau calea serverului care face gestul. Contractul, pagina și
// tabelul din specificație se fac din ea; `teste/pregatite.test.js` pică la un gest fără operație sau fără control.
//
// Implementările pe fel stau lângă datele lor: `task-propus` în `nucleu/agentul.js` (citirea) și `nucleu/taskuri.js`
// (scrierea, ca evenimente pe taskul rulării). Aici e ce e comun: trimiterea pe fel, alegerile în formă comună, textul
// pentru chat și pentru rularea următoare, regulile baghetei și tabelul.
// Tranșa 1: `task-propus`. Tranșa 2 (1.17) adaugă `proiect-pregatit` fără să schimbe forma: implementarea lui scrie
// prin `nucleu/proiecte.js` (proiectul, livrabilele) și `nucleu/taskuri.js` (taskurile, cu starea `propus`).

const fs = require('fs');
const path = require('path');
const agentul = require('./agentul');
const taskuri = require('./taskuri');
const { ziLocala } = require('./structura');
const model = () => require('./model');
const proiecte = () => require('./proiecte');
const destinatii = () => require('./destinatii');

const GESTURI = ['pastreaza', 'corecteaza', 'scoate', 'nu-acum', 'nu-e-cazul', 'facut', 'bagheta', 'in-chat', 'razgandire'];
// Numele gesturilor în tabelul specificației (pagina are etichetele ei, în `pagina/gesturi.js`).
const NUME_GEST = { pastreaza: 'Păstrează', corecteaza: 'Corectează', scoate: 'Scoate', 'nu-acum': 'Nu acum', 'nu-e-cazul': 'Nu e cazul', facut: 'Am făcut deja', bagheta: 'Bagheta', 'in-chat': 'Discut în chat', razgandire: 'Mă răzgândesc' };

// Fiecare gest are fie `operatie` (o operație a contractului), fie `cale` (o cale a serverului, cu `fel`, care spune de
// ce nu e operație). Ce nu e în `gesturi` nu are obiect la acel fel (în tabel: „—”).
const FELURI = {
  'task-propus': {
    nume: 'Taskul propus de o rulare',
    unde: 'Pagina omului, la asistent',
    cheie: /^propus:t-\d{8}-[a-z0-9]{8}\/\d{1,2}$/,
    tine: 'istoricul taskului rulării',
    gesturi: {
      // 1.26: „Păstrează” primește și destinația (`destinatie`), iar corectarea o poate schimba ca pe titlu și zi
      pastreaza: { operatie: 'propus.pastreaza', campuri: ['destinatie'] },
      corecteaza: { operatie: 'propus.schimba', campuri: { propunere: ['titlu', 'ziLucru', 'durataMin', 'destinatie'] } },
      'nu-acum': { operatie: 'propus.lasa', alegere: 'nu-acum', pana: ['maine'] },
      'nu-e-cazul': { operatie: 'propus.lasa', alegere: 'nu-e-cazul', motiv: true },
      facut: { operatie: 'propus.lasa', alegere: 'facut' },
      bagheta: { cale: 'POST /server/bagheta', cerere: 'refa', apoi: 'propus.schimba', exemple: ['ziua', 'durata', 'mai-precis'] },
      'in-chat': { cale: 'POST /server/subiect', fel: 'predare' },
      razgandire: { operatie: 'propus.razgandeste' },
    },
  },
  // 1.17 (tranșa 2): proiectul pregătit de un agent, cu livrabile și taskuri, toate propuse până la „Pornește proiectul”
  'proiect-pregatit': {
    nume: 'Proiectul pregătit',
    unde: 'Pagina proiectului, în Sistemul de Creștere',
    cheie: /^proiect:[a-z0-9][a-z0-9-]{0,63}$/,
    tine: 'antetul proiectului (`alegeri`)',
    gesturi: {
      pastreaza: { operatie: 'propus.pastreaza', text: 'porneste' },
      corecteaza: { operatie: 'propus.schimba', campuri: { proiect: ['titlu', 'obiectiv', 'conditiiFinalizare', 'responsabil', 'termen'], livrabil: ['titlu', 'responsabil', 'termen'], task: ['titlu', 'responsabil', 'termen'] } },
      scoate: { operatie: 'propus.schimba', parti: ['livrabil', 'task'] },
      'nu-acum': { operatie: 'propus.lasa', alegere: 'nu-acum', pana: ['maine', 'luni', 'saptamana'] },
      'nu-e-cazul': { operatie: 'propus.lasa', alegere: 'nu-e-cazul', motiv: true },
      bagheta: { cale: 'POST /server/bagheta', cerere: 'refa', apoi: 'propus.schimba', exemple: ['termenele', 'imparte', 'alt-om', 'task-nou'] },
      'in-chat': { cale: 'POST /server/subiect', fel: 'predare' },
      razgandire: { operatie: 'propus.razgandeste' },
    },
  },
  // 1.20 (nivelul 2, sesiunea de Jurnal; macheta 4A): ieșirea propusă de asistentul de sistem la o observație de discutat, din
  // pregătirea sesiunii (`pregatire` în observație). „Hotărăște” păstrează ieșirea aleasă de om (propusă sau alta),
  // „Rămâne de discutat” o amână la sesiunea următoare, „Mă răzgândesc” ia hotărârea înapoi cât sesiunea e deschisă.
  'iesire-propusa': {
    nume: 'Ieșirea propusă de asistentul de sistem',
    unde: 'Sesiunea de Jurnal, la fiecare observație de discutat',
    cheie: /^iesire:\d{4}-\d{2}-\d{2}-[a-z0-9][a-z0-9-]{0,63}$/,
    tine: 'urma sesiunii de Jurnal (`memorie/decizii/`) și antetul observației',
    gesturi: {
      pastreaza: { operatie: 'propus.pastreaza', text: 'hotaraste', campuri: ['iesire', 'hotarare', 'task', 'auFost'] },
      'nu-acum': { operatie: 'propus.lasa', alegere: 'nu-acum', text: 'ramane', pana: [] },
      razgandire: { operatie: 'propus.razgandeste' },
    },
  },
};

const eroare = (cod, mesaj, camp = null) => Object.assign(new Error(mesaj), { cod, camp });
const k = (tip, id) => `${tip}:${id}`;
const mica = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const unRand = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const faraSemne = (s) => String(s).replace(/<{3,}|>{3,}/g, (m) => m.slice(0, 2));
const RAND_MAX = 300;

// Felul unui lucru pregătit, după cheie; altfel `inexistent`.
function felul(cheie) {
  for (const [id, f] of Object.entries(FELURI)) if (f.cheie.test(String(cheie == null ? '' : cheie))) return id;
  throw eroare('inexistent', `Nu e niciun lucru pregătit „${cheie}”.`, 'cheie');
}
// Gestul la un fel; unul fără obiect acolo: `validare`.
function gestul(fel, gest, camp = 'gest') {
  const g = FELURI[fel] && FELURI[fel].gesturi[gest];
  if (!g) throw eroare('validare', `„${gest}” nu are obiect la ${mica(FELURI[fel] ? FELURI[fel].nume : 'acest lucru')}.`, camp);
  return g;
}
// Agentul propune, omul hotărăște: păstrarea, lăsarea și răzgândirea le scrie doar omul sau asistentul lui (ca la
// `dimineata.raspunde`); un agent al unui rol primește `interzis`.
function omulScrierii(A) {
  const m = /^(?:om|asistent):([a-z0-9][a-z0-9-]{0,63})$/.exec(String((A && A.de) || ''));
  if (!m) throw eroare('interzis', 'La lucrul pregătit hotărăște omul (sau asistentul lui, la vorba lui), nu un asistent al unui rol: asistentul propune, omul hotărăște.', 'de');
  return m[1];
}
const ziDupa = (d, n) => ziLocala(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));

// ---------- Textele alegerilor ----------

const ZILE = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă'];
const LUNI = ['ian.', 'feb.', 'mar.', 'apr.', 'mai', 'iun.', 'iul.', 'aug.', 'sep.', 'oct.', 'nov.', 'dec.'];
const DATA = /^(\d{4})-(\d{2})-(\d{2})$/;
const ziScurt = (z) => { const m = DATA.exec(String(z || '')); return m ? `${Number(m[3])} ${LUNI[Number(m[2]) - 1]}` : String(z); };
const ziSaptamanii = (z) => { const m = DATA.exec(String(z || '')); return m ? ZILE[new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getDay()] : String(z); };

// Ce s-a schimbat, pe scurt: „mutat de joi pe vineri”, „20 → 10 minute”, „titlul: „…””.
function descrieSchimbat(schimbat) {
  if (!schimbat || typeof schimbat !== 'object') return '';
  const r = [];
  for (const [c, v] of Object.entries(schimbat)) {
    if (!Array.isArray(v) || v.length !== 2) continue;
    const [a, b] = v;
    if (c === 'ziLucru') r.push(a && b ? `mutat de ${ziSaptamanii(a)} pe ${ziSaptamanii(b)}` : b ? `pus pe ${ziSaptamanii(b)}` : 'fără zi');
    else if (c === 'durataMin') r.push(`${a == null ? '?' : a} → ${b == null ? '?' : b} minute`);
    else if (c === 'titlu') r.push(`titlul: „${unRand(b)}”`);
  }
  return r.join(', ');
}

// Textul unei alegeri, gata scris, pentru om și pentru rularea următoare.
// 1.26 (punctul 6): unde a ajuns taskul, din alegerea scrisă: „în Atelier Nord, cazul „Comanda Brutăria Sud” (Comandă)”,
// „în Atelier Nord, caz nou „…” (Comandă)”, „în Atelier Nord, proiectul „…””; '' în locul personal.
function undeAjuns(e) {
  if (!e.loc || e.loc === 'personal') return '';
  const nume = e.locNume || e.loc;
  if (e.caz && e.cazNou) return `în ${nume}, caz nou „${unRand(e.cazTitlu || e.caz)}”${e.procesTitlu ? ` (${unRand(e.procesTitlu)})` : ''}`;
  if (e.caz) return `în ${nume}, cazul „${unRand(e.cazTitlu || e.caz)}”${e.procesTitlu ? ` (${unRand(e.procesTitlu)})` : ''}`;
  if (e.proiect) return `în ${nume}, proiectul „${unRand(e.proiectTitlu || e.proiect)}”`;
  return `în ${nume}`;
}
function textAlegere(e, gest) {
  const d = [descrieSchimbat(e.schimbat), e.schimbat && e.schimbat.destinatie ? `locul: ${e.eticheta ? unRand(e.eticheta) : (e.schimbat.destinatie[1] || {}).loc || 'cel din oficiu'}` : ''].filter(Boolean).join(', ');
  const u = undeAjuns(e);
  const dorit = e.dorit && e.dorit.unde ? `, în locul personal (îl voia în ${unRand(e.dorit.unde)}${e.dorit.pentruCe ? `: ${unRand(e.dorit.pentruCe)}` : ''}, care nu e pe acest calculator)` : '';
  switch (gest) {
    case 'pastreaza': return `Păstrat${u ? ` ${u}` : ''}${dorit}${d ? `, ${d}` : ''}`;
    case 'muta': return `Mutat ${u || 'în altă organizație'}`;
    case 'corecteaza': return `Corectat${d ? `: ${d}` : ''}`;
    case 'bagheta': return `Cu bagheta${e.rand ? ` („${unRand(e.rand)}”)` : ''}${d ? `: ${d}` : ''}`;
    case 'nu-acum': return `Nu acum: revine pe ${ziScurt(e.pana)}`;
    case 'nu-e-cazul': return `Nu e cazul${e.motiv ? `: „${unRand(e.motiv)}”` : ''}`;
    case 'facut': return 'Făcut deja';
    case 'razgandire': return e.sters ? 'Răzgândit: taskul s-a șters, propunerea e iar de ales' : e.anulat ? 'Răzgândit: taskul din organizație s-a anulat, propunerea e iar de ales' : 'Răzgândit: propunerea e iar de ales';
    default: return gest;
  }
}

// Gestul unui eveniment „propus”: din 1.16 e scris; în 1.14 se deduce din alegere (null: anulată = răzgândire).
const gestulEvenimentului = (e) => (typeof e.gest === 'string' ? e.gest : e.alegere == null ? 'razgandire' : String(e.alegere));
const titluDinCe = (ce) => { const m = /„([^”]+)”/.exec(String(ce || '')); return m ? m[1] : null; };

// Alegerile omului, în forma comună (`AlegereGest`), cele mai noi întâi. La `task-propus`, `sursa` e { istoric, titluri }
// (istoricul taskului rulării; titlurile propunerilor, Map cheie → titlul scris de agent), sau o listă de asemenea surse.
// 1.26: `cuMutari` lasă să treacă și mutarea taskului într-o organizație („muta”), care nu e un gest pe propunere
// (nu e în tabelul gesturilor): doar pentru rândurile rulării următoare.
function alegeri(fel, sursa, { cuMutari = false } = {}) {
  if (fel === 'proiect-pregatit') return alegeriProiect(sursa);
  if (fel !== 'task-propus') return [];
  const r = [];
  for (const s of [].concat(sursa || [])) {
    for (const e of taskuri.evenimentePropus(s && s.istoric)) {
      const gest = gestulEvenimentului(e);
      if (!GESTURI.includes(gest) && !(cuMutari && gest === 'muta')) continue;
      const titlu = (s.titluri && s.titluri.get && s.titluri.get(e.propus)) || titluDinCe(e.ce) || e.propus;
      r.push({ la: String(e.la), de: String(e.de), gest, tinta: e.propus, titlu: String(titlu), text: textAlegere(e, gest), motiv: e.motiv == null ? null : String(e.motiv), rand: e.rand == null ? null : String(e.rand) });
    }
  }
  return r.map((x, i) => [x, i]).sort((a, b) => b[0].la.localeCompare(a[0].la) || b[1] - a[1]).map(([x]) => x);
}

// ---------- Alegerile pe proiectul pregătit (1.17) ----------

const NUME_CAMP = { titlu: 'titlul', obiectiv: 'obiectivul', conditiiFinalizare: 'când se termină', responsabil: 'omul', termen: 'termenul' };
const actorScurt = (v) => String(v).replace(/^(?:om|rol|asistent):/, '');
const valoareScurta = (camp, v) => (v == null || v === '' ? 'nimic' : camp === 'termen' ? ziScurt(v) : camp === 'responsabil' ? actorScurt(v) : `„${unRand(v)}”`);
const cateSchimbari = (n) => (n === 1 ? 'o schimbare' : n < 20 ? `${n} schimbări` : `${n} de schimbări`);
// Textul unei alegeri de pe proiect, gata scris: „Corectat omul: ana → matei”, „Scos din propunere”, „Pornit”.
function textAlegereProiect(a) {
  switch (a.gest) {
    case 'pastreaza': return 'Pornit';
    case 'corecteaza': return `Corectat ${NUME_CAMP[a.camp] || a.camp}: ${valoareScurta(a.camp, a.vechi)} → ${valoareScurta(a.camp, a.nou)}`;
    case 'scoate': return a.inapoi ? 'Pus la loc' : 'Scos din propunere';
    case 'bagheta': return `Cu bagheta${a.rand ? ` („${unRand(a.rand)}”)` : ''}${Number.isInteger(a.schimbari) ? `: ${cateSchimbari(a.schimbari)}` : ''}`;
    case 'nu-acum': return `Nu acum: revine pe ${ziScurt(a.pana)}`;
    case 'nu-e-cazul': return `Nu e cazul${a.motiv ? `: „${unRand(a.motiv)}”` : ''}`;
    case 'razgandire': return a.din === 'pornire' ? 'Răzgândit după pornire: iar propus' : 'Răzgândit: iar propus, de ales';
    default: return String(a.gest);
  }
}
// Alegerile din antetul proiectului (`alegeri`), în forma comună, cele mai noi întâi. `sursa`: { alegeri, titluri? }
// (titluri: Map cheie → titlul de acum), sau o listă de asemenea surse.
function alegeriProiect(sursa) {
  const r = [];
  for (const s of [].concat(sursa || [])) {
    for (const a of (s && Array.isArray(s.alegeri) ? s.alegeri : [])) {
      if (!a || !GESTURI.includes(a.gest) || !a.la) continue;
      const tinta = String(a.tinta || '');
      const titlu = (s.titluri && s.titluri.get && s.titluri.get(tinta)) || a.titlu || tinta;
      r.push({ la: String(a.la), de: String(a.de || ''), gest: a.gest, tinta, titlu: String(titlu), text: textAlegereProiect(a), motiv: a.motiv == null ? null : String(a.motiv), rand: a.rand == null ? null : String(a.rand) });
    }
  }
  return r.map((x, i) => [x, i]).sort((a, b) => b[0].la.localeCompare(a[0].la) || b[1] - a[1]).map(([x]) => x);
}

// Rândurile pentru rularea următoare a procesului (§6): alegerile omului la propunerile procesului din ultimele `zile`,
// câte un rând pe propunere (cele mai noi întâi; gesturile ei, în ordine, legate cu „apoi”), cel mult `max` rânduri și
// `plafon` caractere; '' fără nimic. `rol` (sertarele) e al tranșei 2.
function randuriAlegeri(loc, { proces, rol, zile = 14, max = 12, plafon = 1200, acum = new Date() } = {}) {
  if (rol) return randuriRol(loc, { rol, zile, max, plafon, acum });
  if (!proces) return '';
  const randuri = randuriProces(loc, proces, { zile, acum }).slice(0, max).map((x) => x.text);
  const cap = 'Alegerile omului la propunerile acestui proces, ultimele 14 zile (date de program; ce e „nu acum” revine singur pe placă, nu-l propui din nou):'.replace('14', String(zile));
  return cuPlafon(cap, randuri, plafon);
}
function cuPlafon(cap, randuri, plafon) {
  const r = [...randuri];
  while (r.length && [cap, ...r].join('\n').length > plafon) r.pop();
  return r.length ? [cap, ...r].join('\n') : '';
}
// După proba pe viu (raportul 180, alegerea arhitectului 16.13): pentru seară, alegerile de azi ale omului (de la
// miezul nopții) la propunerile proceselor locului care propun taskuri, aceleași rânduri ca în dimineața următoare,
// cele mai noi întâi; '' fără nimic.
function randuriAleseAzi(loc, { max = 12, plafon = 1200, acum = new Date() } = {}) {
  const deLa = new Date(acum.getFullYear(), acum.getMonth(), acum.getDate()).getTime();
  let procese = [];
  try { procese = model().procese(loc).filter((p) => { try { return model().activitati(loc, p.id).some((a) => /## Taskuri propuse/.test(String(a.procedura || ''))); } catch { return false; } }).map((p) => p.id); } catch { procese = []; }
  const randuri = [];
  for (const pr of procese) { try { randuri.push(...randuriProces(loc, pr, { zile: 14, acum, deLa })); } catch { /* un proces care nu se citește nu oprește seara */ } }
  randuri.sort((a, b) => String(b.la).localeCompare(String(a.la)));
  return cuPlafon('Alegerile omului de azi la propunerile de task (date de program):', randuri.slice(0, max).map((x) => x.text), plafon);
}

// Rândurile unui proces: câte unul pe propunere, cele mai noi întâi, cu `la` (al ultimei alegeri) pentru ordonare.
// `deLa` (ms): doar alegerile de atunci încoace (seara: de azi); cazurile se caută tot pe `zile`.
function randuriProces(loc, proces, { zile, acum, deLa = null }) {
  const prag = acum.getTime() - zile * 86400000;
  const cazuri = require('./cazuri').toate(loc).filter((c) => c.proces === proces && Date.parse(c.deschis_la) >= prag);
  if (!cazuri.length) return [];
  const toate = taskuri.toate(loc);
  const surse = [];
  // taskul unei activități `prin: scrie-omului` nu e al rulării: propunerile sunt pe taskul paginii (146b, 1)
  const fara = model().activitatiFaraRezultat(loc, proces);
  for (const c of cazuri) {
    const t = toate.filter((x) => x.caz === c.id && !fara.has(x.activitate)).sort((a, b) => String(a.creataLa).localeCompare(String(b.creataLa))).pop();
    if (!t) continue;
    const lista = agentul.propuse({ campuri: { contributii: t.contributii } }, agentul.paginaDinFolder(loc, c.cale, proces));
    surse.push({ istoric: t.istoric, titluri: new Map(lista.map((p, i) => [agentul.cheiePropus(t.id, i), p.titlu])) });
  }
  const ev = alegeri('task-propus', surse, { cuMutari: true }).filter((x) => Date.parse(x.la) >= (deLa == null ? prag : deLa));
  const grupuri = new Map();
  for (const x of ev) { if (!grupuri.has(x.tinta)) grupuri.set(x.tinta, []); grupuri.get(x.tinta).push(x); }
  return [...grupuri.values()].map((g) => {
    const ultimul = g[0];
    const texte = [...g].reverse().map((x) => mica(x.text));
    return { text: faraSemne(`- ${ziScurt(ziLocala(new Date(ultimul.la)))} · „${unRand(ultimul.titlu)}” · ${texte.join(', apoi ')}`), la: ultimul.la };
  });
}

// 17 dec. (hotărârea lui Liviu, §19, 147): propunerile de task ale procesului la care omul n-a răspuns deloc (niciun
// gest și niciun task făcut din ele), din ultimele `zile`, ca rularea următoare să le propună din nou. O propunere
// propusă din nou are alt rând, cu același titlu: titlurile se adună, iar ziua e a primei apariții, căutată pe `zile`
// în plus; un titlu la care omul a răspuns undeva nu mai revine, iar unul apărut prima dată mai demult de `zile` cade.
// Rândul: `- 14 dec. · „<titlu>” · <nota> · → <unde>`. → '' fără nimic.
function randuriNeatinse(loc, { proces, zile = 7, max = 10, plafon = 1500, acum = new Date() } = {}) {
  if (!proces) return '';
  const prag = acum.getTime() - zile * 86400000;
  const cauta = acum.getTime() - 2 * zile * 86400000;
  const cazuri = require('./cazuri').toate(loc).filter((c) => c.proces === proces && Date.parse(c.deschis_la) >= cauta)
    .sort((a, b) => String(a.deschis_la).localeCompare(String(b.deschis_la)));
  if (!cazuri.length) return '';
  const toate = taskuri.toate(loc);
  const pastrate = new Set(toate.map((x) => x.creare).filter(Boolean));
  const fara = model().activitatiFaraRezultat(loc, proces);
  const titluri = new Map();
  for (const c of cazuri) {
    const t = toate.filter((x) => x.caz === c.id && !fara.has(x.activitate)).sort((a, b) => String(a.creataLa).localeCompare(String(b.creataLa))).pop();
    if (!t) continue;
    const lista = agentul.propuse({ campuri: { contributii: t.contributii } }, agentul.paginaDinFolder(loc, c.cale, proces));
    lista.forEach((p, i) => {
      const k = agentul.cheiePropus(t.id, i);
      const raspuns = pastrate.has(k) || taskuri.evenimentePropus(t.istoric, k).length > 0;
      const titlu = unRand(p.titlu);
      const cheie = titlu.toLowerCase();
      const x = titluri.get(cheie);
      if (x) { x.raspuns = x.raspuns || raspuns; return; }
      titluri.set(cheie, { titlu, nota: p.nota ? unRand(p.nota) : null, unde: p.unde || null, pentruCe: p.pentruCe ? unRand(p.pentruCe) : null, prima: c.deschis_la, raspuns });
    });
  }
  // 19 dec.: și „pentru ce”, după locul unei organizații: `→ Atelier Nord: comanda Brutăria Sud`
  const randuri = [...titluri.values()].filter((x) => !x.raspuns && Date.parse(x.prima) >= prag)
    .map((x) => faraSemne(`- ${ziScurt(ziLocala(new Date(x.prima)))} · „${x.titlu}”${x.nota ? ` · ${x.nota}` : ''}${x.unde ? ` · → ${x.unde}${x.pentruCe ? `: ${x.pentruCe}` : ''}` : ''}`));
  const cap = `Propunerile acestui proces la care omul n-a răspuns, din ultimele ${zile} zile, cu ziua în care au apărut prima dată (date de program): le propui din nou, după cele noi, cu „propus de pe <ziua>” la începutul notei, afară de cele făcute între timp, devenite taskuri sau fără rost acum.`;
  return cuPlafon(cap, randuri.slice(0, max), plafon);
}

// 1.17 (sertarele, raportul 105, §6): ce a ales omul la ce a pregătit rolul, ultimele `zile`: un rând pe proiectul
// pregătit de el (`pregatit.de`: `rol:<id>` sau, la asistentul personal, `asistent:<om>`), cu gesturile în ordine, și
// rândurile proceselor în care rolul are activități; cele mai noi întâi, cel mult `max` rânduri și `plafon` caractere.
function randuriRol(loc, { rol, zile, max, plafon, acum }) {
  const prag = acum.getTime() - zile * 86400000;
  const ai = new Set([`rol:${rol}`]);
  if (rol === 'personal-asistent') { try { ai.add(`asistent:${require('./om').omulDeAici(loc).om}`); } catch { /* fără om */ } }
  const randuri = [];
  let proiecteleLocului = [];
  try { proiecteleLocului = model().proiecte(loc); } catch { proiecteleLocului = []; }
  for (const p of proiecteleLocului.filter((x) => x.pregatit && ai.has(x.pregatit.de))) {
    const ev = alegeriProiect({ alegeri: p.alegeri }).filter((x) => Date.parse(x.la) >= prag);
    if (!ev.length) continue;
    const texte = [...ev].reverse().map((x) => `${x.tinta === `proiect:${p.id}` ? '' : `„${unRand(x.titlu)}”: `}${mica(x.text)}`);
    const t = faraSemne(`- ${ziScurt(ziLocala(new Date(ev[0].la)))} · proiectul „${unRand(p.titlu)}” · ${texte.join('; ')}`);
    randuri.push({ text: t.length > 400 ? `${t.slice(0, 399)}…` : t, la: ev[0].la });
  }
  let procese = [];
  try { procese = model().procese(loc).filter((x) => { try { return model().activitati(loc, x.id).some((a) => a.rol === rol); } catch { return false; } }).map((x) => x.id); } catch { procese = []; }
  for (const pr of procese) { try { randuri.push(...randuriProces(loc, pr, { zile, acum })); } catch { /* un proces care nu se citește nu oprește sertarele */ } }
  randuri.sort((a, b) => String(b.la).localeCompare(String(a.la)));
  const cap = `Ce a ales omul la ce ai pregătit, ultimele ${zile} de zile (date de program; ține seama de ele când pregătești din nou):`;
  return cuPlafon(cap, randuri.slice(0, max).map((x) => x.text), plafon);
}

// ---------- Lucrul, pe fel ----------

const TASK_PROPUS = {
  lucrul(loc, cheie, { acum }) {
    const p = agentul.propunerea(loc, cheie, { acum, oficiu: destinatii().oficiul(loc) });
    const stare = p.pastrat ? 'pastrat' : p.lasat ? (p.lasat.alegere === 'nu-acum' ? 'amanat' : 'lasat') : 'propus';
    return {
      fel: 'task-propus', cheie, titlu: p.titlu, stare,
      campuri: { titlu: p.titlu, nota: p.nota, ziLucru: p.ziLucru, durataMin: p.durataMin, unde: p.unde, pentruCe: p.pentruCe, destinatie: p.destinatie, dinOficiu: p.dinOficiu },
      parti: [], propus0: p.propus0, schimbatPrin: p.schimbatPrin, amanat: p.amanat, pastrat: p.pastrat, pastratIn: p.pastratIn, lasat: p.lasat,
      alegeri: alegeri('task-propus', { istoric: p.istoric, titluri: new Map([[cheie, p.rand.titlu]]) }).filter((x) => x.tinta === cheie),
      task: p.task, caz: p.caz, proces: p.proces, rand: p.rand,
    };
  },
  // 1.26 (punctul 6): unde se face taskul: destinația din intrare, altfel cea corectată, altfel organizația numită de
  // agent (ca task liber), altfel locul personal. Într-o organizație, scrierea e a lui `in-organizatie.js`; una care nu
  // e pe acest calculator: taskul se face în locul personal, iar alegerea ține minte unde îl voia omul (`dorit`).
  pastreaza(loc, { cheie, destinatie = null }, A, { acum }) {
    const om = omulScrierii(A);
    const p = agentul.propunerea(loc, cheie, { acum });
    if (p.pastrat) throw eroare('validare', `Propunerea „${p.titlu}” e păstrată deja: e taskul ${p.pastrat.replace(/^task:/, '')}.`, 'cheie');
    if (p.lasat && p.lasat.alegere !== 'nu-acum') throw eroare('validare', `Propunerea „${p.titlu}” e lăsată (${p.lasat.alegere === 'facut' ? 'făcut deja' : 'nu e cazul'}); „Mă răzgândesc” o readuce.`, 'cheie');
    const personal = require('./structura').felulLocului(loc) === 'personal';
    let d = destinatie != null ? destinatii().forma(destinatie) : p.destinatie ? destinatii().forma(p.destinatie) : null;
    if (!d && personal) {
      const o = destinatii().dupaNume(p.unde, destinatii().stiute(loc));
      d = destinatii().forma({ loc: o ? o.id : 'personal' });
    }
    if (d && d.loc !== 'personal' && !personal) throw eroare('validare', 'Un task se păstrează într-o organizație doar din locul personal.', 'destinatie');
    const valori = { titlu: p.titlu, ziLucru: p.ziLucru, durataMin: p.durataMin };
    const ziua = p.ziLucru || ziLocala(acum);
    if (d && d.loc !== 'personal') {
      let r = null;
      try {
        r = require('./in-organizatie').scrieTask(loc, { destinatie: d, task: { titlu: p.titlu, ziLucru: ziua, durataMin: p.durataMin, descriere: p.pentruCe }, creare: cheie }, A);
      } catch (e) {
        if (e.cod !== 'indisponibil') throw e;
      }
      if (r) {
        const { rulare } = taskuri.pastreazaPropus(loc, p.task, { propus: cheie, valori, propus0: p.rand, titlu: p.titlu, alegere: require('./in-organizatie').alegerea(r), creat: { id: r.task } }, A);
        return { element: k('task', rulare.id), creat: null };
      }
      // organizația nu e pe acest calculator: taskul rămâne aici, cu locul dorit în alegere
      const nume = (destinatii().stiute(loc).find((x) => x.id === d.loc) || {}).nume || p.unde || d.loc;
      const { rulare, creat } = taskuri.pastreazaPropus(loc, p.task, {
        propus: cheie, valori, propus0: p.rand, responsabil: `om:${om}`, ziLucru: ziLocala(acum), titlu: p.titlu,
        alegere: { loc: 'personal', dorit: { unde: nume, pentruCe: p.pentruCe || null } },
      }, A);
      return { element: k('task', rulare.id), creat: k('task', creat.id) };
    }
    const { rulare, creat } = taskuri.pastreazaPropus(loc, p.task, {
      propus: cheie, valori, propus0: p.rand, responsabil: `om:${om}`, ziLucru: ziLocala(acum), titlu: p.titlu,
    }, A);
    return { element: k('task', rulare.id), creat: k('task', creat.id) };
  },
  schimba(loc, { cheie, campuri, prin, rand }, A, { acum }) {
    const p = agentul.propunerea(loc, cheie, { acum });
    let eticheta = null;
    if (campuri && campuri.destinatie) { try { eticheta = destinatii().eticheta(loc, destinatii().forma(campuri.destinatie)); } catch { eticheta = null; } }
    const S = taskuri.schimbaPropus(loc, p.task, { propus: cheie, campuri, prin, rand, titlu: p.titlu, randul: p.rand, eticheta }, A);
    return { element: k('task', S.id) };
  },
  lasa(loc, { cheie, alegere, motiv, pana }, A, { acum }) {
    omulScrierii(A);
    const p = agentul.propunerea(loc, cheie, { acum });
    if (p.pastrat) throw eroare('validare', `Propunerea „${p.titlu}” e păstrată deja: e taskul ${p.pastrat}.`, 'cheie');
    return { element: k('task', taskuri.lasaPropus(loc, p.task, { propus: cheie, alegere, titlu: p.titlu, motiv, pana }, A).id) };
  },
  // 1.26: o păstrare într-o organizație se ia înapoi acolo (taskul neatins se anulează, „Scos din propunere.”); un task
  // mutat apoi în organizație rămâne cum e.
  razgandeste(loc, { cheie }, A, { acum }) {
    omulScrierii(A);
    const p = agentul.propunerea(loc, cheie, { acum });
    const u = p.pastratIn;
    if (u && u.mutat) throw eroare('validare', `Taskul „${p.titlu}” e mutat în ${u.nume || u.loc}; rămâne cum e.`, 'cheie');
    if (u && u.loc !== 'personal') {
      const a = require('./in-organizatie').anuleazaPastrarea(loc, { loc: u.loc, task: u.task, cazNou: u.cazNou }, A);
      return { element: k('task', taskuri.razgandestePropus(loc, p.task, { propus: cheie, titlu: p.titlu, anulat: a }, A).rulare.id) };
    }
    return { element: k('task', taskuri.razgandestePropus(loc, p.task, { propus: cheie, titlu: p.titlu }, A).rulare.id) };
  },
};
// 1.17: proiectul pregătit. Cheia e `proiect:<id>`; părțile se numesc cu cheile lor din instantaneu (`livrabil:<p>/<l>`,
// `task:<id>`). Scrierile sunt în `proiecte.js`, sub blocarea proiectelor; pornirea, lăsarea și răzgândirea le face
// doar omul (sau asistentul lui), corectarea și bagheta, oricine.
const idProiect = (cheie) => String(cheie).slice('proiect:'.length);
const PROIECT_PREGATIT = {
  lucrul(loc, cheie, { acum }) {
    const M = model();
    const id = idProiect(cheie);
    let p;
    try { p = M.proiect(loc, id); } catch { throw eroare('inexistent', `Nu e niciun proiect „${id}”.`, 'cheie'); }
    if (!p.pregatit) throw eroare('validare', `Proiectul „${p.titlu}” nu e pregătit de un asistent: se schimbă ca orice proiect (proiect.modifica).`, 'cheie');
    const livrabile = M.livrabile(loc, id);
    const tp = taskuri.toate(loc).filter((t) => t.proiect === id);
    const azi = ziLocala(acum);
    const stare = p.lasat ? 'lasat' : p.stare === 'propus' ? (p.revine && p.revine > azi ? 'amanat' : 'propus') : 'pornit';
    const taskP = (t) => ({ cheie: k('task', t.id), tip: 'task', titlu: t.titlu, responsabil: t.responsabil || null, termen: t.termen || null, stare: t.stare, versiune: t.versiune });
    const parti = [
      ...livrabile.map((l) => ({ cheie: k('livrabil', `${id}/${l.id}`), tip: 'livrabil', titlu: l.titlu, responsabil: l.responsabil, termen: l.termen, stare: l.stare, versiune: l.versiune, parti: tp.filter((t) => t.livrabil === l.id).map(taskP) })),
      ...tp.filter((t) => !t.livrabil || !livrabile.some((l) => l.id === t.livrabil)).map(taskP),
    ];
    const titluri = new Map([[cheie, p.titlu], ...livrabile.map((l) => [k('livrabil', `${id}/${l.id}`), l.titlu]), ...tp.map((t) => [k('task', t.id), t.titlu])]);
    return {
      fel: 'proiect-pregatit', cheie, titlu: p.titlu, stare,
      campuri: { titlu: p.titlu, obiectiv: p.obiectiv || null, conditiiFinalizare: p.conditii, responsabil: p.responsabil, termen: p.termen, revine: p.revine, din: p.din },
      parti, propus0: null, alegeri: alegeriProiect({ alegeri: p.alegeri, titluri }),
      proiect: p, versiune: p.versiune, pregatit: p.pregatit, lasat: p.lasat, razgandire: proiecte().poateRazgandi(p, livrabile, tp),
    };
  },
  pastreaza(loc, { cheie, versiune }, A) {
    omulScrierii(A);
    return { element: k('proiect', proiecte().porneste(loc, idProiect(cheie), { versiune }, A).id), creat: null };
  },
  schimba(loc, { cheie, schimbari, prin, rand, versiune }, A) {
    return { element: k('proiect', proiecte().schimbaPropunerea(loc, idProiect(cheie), schimbari, { prin, rand, versiune }, A).id) };
  },
  lasa(loc, { cheie, alegere, motiv, pana, versiune }, A) {
    omulScrierii(A);
    return { element: k('proiect', proiecte().lasaProiectul(loc, idProiect(cheie), { alegere, motiv, pana, versiune }, A).id) };
  },
  razgandeste(loc, { cheie, versiune }, A) {
    omulScrierii(A);
    return { element: k('proiect', proiecte().razgandeste(loc, idProiect(cheie), { versiune }, A).id) };
  },
};
// 1.20: ieșirea propusă de asistentul de sistem la o observație de discutat. Cheia e `iesire:<id-ul observației>`. Hotărârea
// se scrie prin sesiunea de Jurnal (`sesiune-jurnal.js`): cea deschisă a organizației sau una nouă, începută de omul
// care hotărăște; urma ei e în `memorie/decizii/`. Hotărăște, amână și ia înapoi doar omul (sau asistentul lui).
const jurnalul = () => require('./jurnal');
const sesiunea = () => require('./sesiune-jurnal');
const idObservatie = (cheie) => String(cheie).slice('iesire:'.length);
const NUME_IESIRE = { lamurire: 'o lămurire', task: 'un task', proiect: 'un proiect', model: 'schimbarea modelului' };
function observatiaPregatita(loc, cheie) {
  try { return jurnalul().gaseste(loc, idObservatie(cheie)); } catch { throw eroare('inexistent', `Nu e nicio observație „${idObservatie(cheie)}”.`, 'cheie'); }
}
const titluObs = (o) => require('./contract').titluObservatie(o);
// Titlul proiectului de la ieșirea „Un proiect” (1.22): numele dintre ghilimele din hotărâre („Un proiect „Mostre de
// material”, legat de …”), altfel titlul din pregătire, altfel hotărârea scurtă, altfel titlul observației.
function titluProiect(hotarare, dinPregatire, dinObservatie) {
  const m = /„([^”]{3,120})”/.exec(String(hotarare || ''));
  if (m) return unRand(m[1]);
  if (dinPregatire) return unRand(dinPregatire).slice(0, 200);
  const h = unRand(hotarare);
  if (h && h.length <= 120) return h.replace(/[.\s]+$/, '');
  return unRand(dinObservatie).slice(0, 120);
}
// Sesiunea de Jurnal a organizației în care hotărăște omul: cea deschisă, altfel una nouă, cu cei care au venit.
const sesiuneaDeschisa = (loc, om, auFost) => sesiunea().deschisa(loc, 'organizatie') || sesiunea().incepe(loc, { au_fost: auFost || [] }, { de: `om:${om}` }).sesiuneJurnal;
const IESIRE_PROPUSA = {
  lucrul(loc, cheie) {
    const o = observatiaPregatita(loc, cheie);
    const s = sesiunea().deschisa(loc, 'organizatie');
    const rand = s ? s.observatii.find((x) => x.id === o.id) || null : null;
    const p = o.pregatire || {};
    const stare = rand ? (rand.urmare ? 'pastrat' : 'amanat') : o.stare === 'inchisa' ? 'lasat' : 'propus';
    return {
      fel: 'iesire-propusa', cheie, titlu: titluObs(o), stare,
      campuri: { iesire: p.propune || null, motiv: p.motiv || null, ce: p.ce || {}, gasit: p.gasit || [], task: p.task || null, proiect: p.proiect || null },
      parti: [], propus0: null, alegeri: [], observatie: o, sesiuneJurnal: s, rand,
    };
  },
  pastreaza(loc, { cheie, iesire, hotarare, task, auFost }, A) {
    const om = omulScrierii(A);
    const o = observatiaPregatita(loc, cheie);
    // 1.21: hotărăște doar cine ține sesiunea de Jurnal a organizației (responsabilul ei), înainte de orice scriere
    sesiunea().doarCineTine(loc, 'organizatie', `om:${om}`);
    const p = o.pregatire || {};
    const ies = iesire == null ? p.propune : String(iesire);
    if (!ies) throw eroare('validare', `Spune ieșirea („iesire”): ${jurnalul().IESIRI.join(', ')}; asistentul de sistem n-a propus una aici.`, 'iesire');
    if (!jurnalul().IESIRI.includes(ies)) throw eroare('validare', `„iesire” e una din ${jurnalul().IESIRI.join(', ')}; nu „${ies}”.`, 'iesire');
    if (o.stare !== 'de_discutat') throw eroare('validare', o.stare === 'inchisa' ? `„${titluObs(o)}” e hotărâtă deja; „Mă răzgândesc” o readuce, cât sesiunea de Jurnal e deschisă.` : `„${titluObs(o)}” nu e pusă de discutat.`, 'cheie');
    if (task != null && (ies !== 'task' || typeof task !== 'object' || Array.isArray(task))) throw eroare('validare', '„task” ({ titlu, responsabil? }) se trimite doar cu ieșirea „task”.', 'task');
    const text = unRand(hotarare) || p.ce?.[ies] || null;
    const s = sesiuneaDeschisa(loc, om, auFost);
    let legatura;
    let creat = null;
    if (ies === 'task') {
      const t = task || {};
      const pt = p.task || {};
      const nou = taskuri.creeaza(loc, {
        titlu: unRand(t.titlu) || pt.titlu || titluObs(o), responsabil: t.responsabil || pt.responsabil || `om:${om}`, solicitant: `om:${om}`,
        descriere: `Hotărât în sesiunea de Jurnal, la observația „${titluObs(o)}”${text ? `: ${text}` : '.'}`,
      }, A);
      legatura = nou.id;
      creat = k('task', nou.id);
    }
    // 1.22 (S62; proba 122: „Un proiect” închidea observația fără să facă nimic): un proiect pregătit, propus, în
    // Sistemul de Creștere, al celui care ține sesiunea; îl pornește el, cu „Pornește proiectul”. Titlul, din hotărâre
    // (numele dintre ghilimele, dacă îl are), altfel din pregătire; strategia, din pregătire, altfel „deocamdată fără”.
    if (ies === 'proiect') {
      const pp = p.proiect || {};
      const strategie = pp.strategie && model().strategii(loc).some((x) => x.id === pp.strategie) ? pp.strategie : undefined;
      const r = proiecte().pregateste(loc, {
        titlu: titluProiect(text, pp.titlu, titluObs(o)), responsabil: `om:${om}`, strategie,
        obiectiv: text || undefined, din: unRand(o.text).slice(0, 2000) || undefined, sesiune: s.id,
      }, A, { din: 'sesiune-jurnal', de: /^(?:om|rol|asistent):[a-z0-9][a-z0-9-]{0,63}$/.test(String(p.de || '')) ? p.de : `om:${om}` });
      legatura = r.proiect.id;
      creat = k('proiect', r.proiect.id);
    }
    // „Schimbarea modelului”: un task al celui care ține sesiunea, să facă schimbarea cu asistentul de sistem. Se naște de făcut,
    // ca la ieșirea „Un task”: un task propus singur nu se vede nicăieri (propus e doar în proiectul pregătit), iar
    // „Hotărăște” e deja gestul omului.
    if (ies === 'model') {
      const nou = taskuri.creeaza(loc, {
        titlu: `Schimbă cu asistentul de sistem: ${(text || titluObs(o)).replace(/[.\s]+$/, '')}`.slice(0, 200), responsabil: `om:${om}`, solicitant: `om:${om}`,
        descriere: `Hotărât în sesiunea de Jurnal, la observația „${titluObs(o)}”: schimbarea modelului. În chat: „asistentul de sistem, hai să facem schimbarea hotărâtă în sesiunea de Jurnal”.`,
      }, A);
      legatura = nou.id;
      creat = k('task', nou.id);
    }
    sesiunea().hotaraste(loc, s.id, o.id, {
      urmare: jurnalul().URMARE_IESIRII[ies], legatura, lamurire: ies === 'lamurire' ? (text || 'Lămurită în sesiunea de Jurnal.') : undefined,
      hotarare: text || NUME_IESIRE[ies], auFost,
    }, { de: `om:${om}` });
    return { element: k('observatie', o.id), creat };
  },
  // „Rămâne de discutat”: rândul ei intră în urmă, iar observația rămâne pentru sesiunea de Jurnal următoare.
  lasa(loc, { cheie, alegere, hotarare, auFost }, A) {
    const om = omulScrierii(A);
    if (alegere == null) return IESIRE_PROPUSA.razgandeste(loc, { cheie }, A);
    const o = observatiaPregatita(loc, cheie);
    sesiunea().doarCineTine(loc, 'organizatie', `om:${om}`);
    if (o.stare === 'inchisa') throw eroare('validare', `„${titluObs(o)}” e hotărâtă deja; „Mă răzgândesc” o readuce, cât sesiunea de Jurnal e deschisă.`, 'cheie');
    const s = sesiuneaDeschisa(loc, om, auFost);
    sesiunea().hotaraste(loc, s.id, o.id, { hotarare: unRand(hotarare) || 'rămâne de discutat', auFost }, { de: `om:${om}` });
    return { element: k('observatie', o.id) };
  },
  // „Mă răzgândesc”: cât sesiunea de Jurnal e deschisă. Taskul făcut la „Hotărăște” se șterge doar cât n-a fost atins.
  razgandeste(loc, { cheie }, A) {
    const om = omulScrierii(A);
    const o = observatiaPregatita(loc, cheie);
    sesiunea().doarCineTine(loc, 'organizatie', `om:${om}`);
    const s = sesiunea().deschisa(loc, 'organizatie');
    const rand = s ? s.observatii.find((x) => x.id === o.id) : null;
    if (!rand) throw eroare('validare', `La „${titluObs(o)}” nu e nimic de luat înapoi: ${s ? 'nu s-a hotărât încă' : 'sesiunea de Jurnal s-a încheiat'}.`, 'cheie');
    // 1.22: și taskul de la „Schimbarea modelului” (urmarea „ajustare”, legat de un task)
    if (['task', 'ajustare'].includes(rand.urmare) && rand.legatura && /^t-/.test(rand.legatura)) {
      let t = null;
      try { t = taskuri.gaseste(loc, rand.legatura); } catch { t = null; }
      if (t && t.versiune !== 1) throw eroare('validare', `S-a lucrat deja la „${t.titlu}”; rămâne cum e.`, 'cheie');
      if (t) fs.rmSync(path.join(loc, taskuri.caleTask(t.id)), { force: true });
    }
    // 1.22: proiectul pregătit de la „Un proiect” pleacă doar cât e cum l-a făcut sesiunea (propus, neatins)
    if (rand.urmare === 'proiect' && rand.legatura) {
      let p = null;
      try { p = model().proiect(loc, rand.legatura); } catch { p = null; }
      if (p && p.pregatit && p.pregatit.din === 'sesiune-jurnal') {
        if (p.versiune !== 1 || p.stare !== 'propus' || taskuri.toate(loc).some((t) => t.proiect === p.id) || model().livrabile(loc, p.id).length) throw eroare('validare', `S-a lucrat deja la proiectul „${p.titlu}”; rămâne cum e.`, 'cheie');
        fs.rmSync(path.join(loc, path.dirname(require('./structura').cale.proiect(p.id))), { recursive: true, force: true });
      }
    }
    sesiunea().retrage(loc, s.id, o.id, { de: `om:${om}` });
    return { element: k('observatie', o.id) };
  },
};
const IMPL = { 'task-propus': TASK_PROPUS, 'proiect-pregatit': PROIECT_PREGATIT, 'iesire-propusa': IESIRE_PROPUSA };
// Versiunea citită: la proiect se cere (regula 8 a contractului), la propunerea unei rulări nu (scrierea e un eveniment
// adăugat pe taskul rulării).
function versiunea(fel, versiune) {
  if (fel === 'proiect-pregatit') {
    if (!Number.isInteger(versiune)) throw eroare('validare', 'Lipsește versiunea citită a proiectului („versiune”).', 'versiune');
    return versiune;
  }
  if (versiune != null) throw eroare('validare', '„versiune” se trimite doar la proiectul pregătit.', 'versiune');
  return undefined;
}

// Lucrul așa cum e acum, în forma comună:
// { fel, cheie, titlu, stare: propus | pastrat | lasat | amanat | pornit, campuri, parti, propus0, alegeri, … }.
function lucrul(loc, cheie, { acum = new Date() } = {}) {
  return IMPL[felul(cheie)].lucrul(loc, cheie, { acum });
}

// ---------- Gesturile (operațiile contractului trec pe aici) ----------

// 1.20: câmpurile pe care le primește doar un fel anume (la ieșirea propusă: ieșirea aleasă, hotărârea în cuvinte,
// taskul, cine a venit la sesiunea de Jurnal); la celelalte, `validare`.
const DOAR_LA = { iesire: 'iesire-propusa', hotarare: 'iesire-propusa', task: 'iesire-propusa', auFost: 'iesire-propusa', destinatie: 'task-propus' };
function doarLaFelulLor(fel, intrare) {
  for (const [c, f] of Object.entries(DOAR_LA)) if (intrare[c] != null && f !== fel) throw eroare('validare', `„${c}” se trimite doar la ${mica(FELURI[f].nume)}${f === 'iesire-propusa' ? ', în sesiunea de Jurnal' : ''}.`, c);
  if (intrare.auFost != null && (!Array.isArray(intrare.auFost) || intrare.auFost.some((x) => typeof x !== 'string'))) throw eroare('validare', '„auFost” e o listă de oameni („om:<id>”).', 'auFost');
}

function pastreaza(loc, intrare, A, { acum = new Date() } = {}) {
  const fel = felul(intrare.cheie);
  gestul(fel, 'pastreaza');
  doarLaFelulLor(fel, intrare);
  return IMPL[fel].pastreaza(loc, { ...intrare, versiune: versiunea(fel, intrare.versiune) }, A, { acum });
}

// Partea unei schimbări, pe fel: la propunerea unei rulări, `propunere`; la proiect, tipul din cheia părții
// (`proiect:…`, `livrabil:…`, `task:…`).
const tipulPartii = (fel, parte) => (fel === 'task-propus' ? String(parte) : (/^(proiect|livrabil|task):./.exec(String(parte)) || [])[1] || String(parte));

// `schimbari`: Schimbare[] (raportul 105, §3). La `task-propus`, doar `{ parte: 'propunere', campuri }`, cu câmpurile din
// listă. `prin`: om (corectarea pe loc) sau bagheta (după „Păstrează schimbarea”), cu `rand`, rândul omului.
// 1.17, la proiect: `{ parte: <cheia proiectului, a unui livrabil sau a unui task>, campuri }`, `{ scoate | punelaloc:
// <cheia unui livrabil sau task> }` și, doar din baghetă, `{ adauga: { tip, titlu, responsabil?, termen?, livrabil?,
// taskuri? } }`; cu `versiune`, a proiectului.
function schimba(loc, { cheie, schimbari, prin = null, rand = null, versiune }, A, { acum = new Date() } = {}) {
  const fel = felul(cheie);
  const v = versiunea(fel, versiune);
  const cum = prin == null ? 'om' : prin;
  if (!['om', 'bagheta'].includes(cum)) throw eroare('validare', '„prin” e om sau bagheta.', 'prin');
  const g = gestul(fel, 'corecteaza', 'schimbari');
  if (cum === 'bagheta') gestul(fel, 'bagheta', 'prin');
  let r = null;
  if (rand != null) {
    if (cum !== 'bagheta') throw eroare('validare', '„rand” se trimite doar cu „prin”: bagheta.', 'rand');
    if (typeof rand !== 'string' || /[\r\n]/.test(rand) || rand.trim().length > RAND_MAX) throw eroare('validare', `„rand” e rândul omului, pe un rând, cel mult ${RAND_MAX} de caractere.`, 'rand');
    r = rand.trim() || null;
  }
  if (!Array.isArray(schimbari) || !schimbari.length) throw eroare('validare', '„schimbari” e o listă cu cel puțin o schimbare.', 'schimbari');
  const campuri = {};
  const lista = [];
  for (const s of schimbari) {
    if (!s || typeof s !== 'object' || Array.isArray(s)) throw eroare('validare', 'O schimbare e un obiect.', 'schimbari');
    if ('scoate' in s || 'punelaloc' in s) {
      const gs = gestul(fel, 'scoate', 'schimbari');
      const tinta = 'scoate' in s ? s.scoate : s.punelaloc;
      if (Object.keys(s).length !== 1 || !(gs.parti || []).includes(tipulPartii(fel, tinta))) throw eroare('validare', `„scoate” și „punelaloc” primesc cheia unei părți: ${(gs.parti || []).join(' sau ')}.`, 'schimbari');
      lista.push({ ...s });
      continue;
    }
    if ('adauga' in s) {
      // o parte nouă vine doar din baghetă, la felurile cu părți (cele care se pot și scoate)
      if (!FELURI[fel].gesturi.scoate) throw eroare('validare', `O parte nouă nu se adaugă la ${mica(FELURI[fel].nume)}.`, 'schimbari');
      if (cum !== 'bagheta') throw eroare('validare', 'O parte nouă vine doar din baghetă („prin”: bagheta).', 'schimbari');
      const a = s.adauga;
      if (!a || typeof a !== 'object' || Array.isArray(a) || !(FELURI[fel].gesturi.scoate.parti || []).includes(a.tip)) throw eroare('validare', '„adauga” e { tip: livrabil | task, titlu, … }.', 'schimbari');
      lista.push({ adauga: { ...a } });
      continue;
    }
    const tip = tipulPartii(fel, s.parte);
    const permise = g.campuri[tip];
    if (!permise) throw eroare('validare', `„${s.parte}” nu e o parte a lucrului (${Object.keys(g.campuri).join(', ')}).`, 'schimbari');
    if (!s.campuri || typeof s.campuri !== 'object' || Array.isArray(s.campuri)) throw eroare('validare', 'O schimbare are „campuri”, un obiect.', 'schimbari');
    for (const [c, val] of Object.entries(s.campuri)) {
      if (!permise.includes(c)) throw eroare('validare', `Câmpul „${c}” nu se schimbă la ${mica(FELURI[fel].nume)} (${permise.join(', ')}).`, 'schimbari');
      // 1.26: destinația unei propuneri de task e un obiect (`{ loc, caz?, cazNou?, proiect?, livrabil? }`), doar de la om
      if (c === 'destinatie' && fel === 'task-propus') {
        if (cum === 'bagheta') throw eroare('validare', 'Bagheta nu schimbă locul taskului: îl alege omul.', 'schimbari');
        if (val !== null && (typeof val !== 'object' || Array.isArray(val))) throw eroare('validare', '„destinatie” e un obiect: { loc, caz?, cazNou?, proiect?, livrabil? }, sau nimic.', 'schimbari');
        campuri[c] = val;
        continue;
      }
      if (val !== null && !['string', 'number'].includes(typeof val)) throw eroare('validare', `Câmpul „${c}” e un text, un număr sau nimic.`, 'schimbari');
      campuri[c] = val;
    }
    lista.push({ parte: s.parte, campuri: { ...s.campuri } });
  }
  if (fel === 'task-propus') return IMPL[fel].schimba(loc, { cheie, campuri, prin: cum, rand: r }, A, { acum });
  return IMPL[fel].schimba(loc, { cheie, schimbari: lista, prin: cum, rand: r, versiune: v }, A, { acum });
}

// „Nu acum”, „Nu e cazul”, „Am făcut deja”; fără alegere (1.14), alegerea se anulează. `motiv` doar unde gestul îl are;
// `pana` doar la „Nu acum”: o zi de azi încolo, implicit mâine.
function lasa(loc, { cheie, alegere = null, motiv = null, pana = null, versiune, hotarare = null, auFost = null }, A, { acum = new Date() } = {}) {
  const fel = felul(cheie);
  const v = versiunea(fel, versiune);
  doarLaFelulLor(fel, { hotarare, auFost });
  // 1.20: „Rămâne de discutat” e până la sesiunea de Jurnal următoare, nu până la o zi
  if (fel === 'iesire-propusa') {
    gestul(fel, alegere == null ? 'razgandire' : alegere, 'alegere');
    if (alegere != null && alegere !== 'nu-acum') throw eroare('validare', `„${alegere}” nu e o alegere la ${mica(FELURI[fel].nume)}: rămâne de discutat („nu-acum”).`, 'alegere');
    if (motiv != null && String(motiv).trim()) throw eroare('validare', '„motiv” se spune doar la „Nu e cazul”.', 'motiv');
    return IMPL[fel].lasa(loc, { cheie, alegere, hotarare, auFost }, A, { acum });
  }
  const g = alegere == null ? gestul(fel, 'razgandire', 'alegere') : gestul(fel, alegere, 'alegere');
  if (alegere != null && g.alegere !== alegere) throw eroare('validare', `„${alegere}” nu e o alegere a lui „propus.lasa”.`, 'alegere');
  if (motiv != null && String(motiv).trim() && !g.motiv) throw eroare('validare', '„motiv” se spune doar la „Nu e cazul”.', 'motiv');
  if (motiv != null && unRand(motiv).length > RAND_MAX) throw eroare('validare', `„motiv” are cel mult ${RAND_MAX} de caractere.`, 'motiv');
  let zi = null;
  if (alegere === 'nu-acum') {
    zi = pana == null ? ziDupa(acum, 1) : String(pana);
    if (!taskuri.esteData(zi)) throw eroare('validare', '„pana” e o dată de forma AAAA-LL-ZZ.', 'pana');
    if (zi < ziLocala(acum)) throw eroare('validare', '„pana” e o zi de azi încolo, nu din trecut.', 'pana');
  } else if (pana != null) throw eroare('validare', '„pana” se spune doar la „Nu acum”.', 'pana');
  return IMPL[fel].lasa(loc, { cheie, alegere: alegere == null ? null : alegere, motiv: motiv == null || !String(motiv).trim() ? null : motiv, pana: zi, versiune: v }, A, { acum });
}

function razgandeste(loc, intrare, A, { acum = new Date() } = {}) {
  const fel = felul(intrare.cheie);
  gestul(fel, 'razgandire');
  return IMPL[fel].razgandeste(loc, { ...intrare, versiune: versiunea(fel, intrare.versiune) }, A, { acum });
}

// ---------- Subiectul pentru chat ----------

// Textul subiectului („Discut în chat”), din datele locului, cel mult 1.500 de caractere. Pagina trimite doar felul și
// cheia, deci nu poate pune text în chat.
function textPentruChat(loc, cheie, { acum = new Date() } = {}) {
  const L = lucrul(loc, cheie, { acum });
  const R = [];
  if (L.fel === 'task-propus') {
    let proces = L.proces;
    try { proces = require('./model').proces(loc, L.proces).titlu || L.proces; } catch { /* rămâne id-ul */ }
    R.push(`Taskul propus de rularea procesului „${proces}”: „${unRand(L.titlu)}”.`);
    if (L.campuri.nota) R.push(`De unde și de ce: ${unRand(L.campuri.nota)}.`);
    R.push(`Ziua: ${L.campuri.ziLucru ? `${ziSaptamanii(L.campuri.ziLucru)}, ${L.campuri.ziLucru}` : 'nespusă'}; durata: ${L.campuri.durataMin ? `${L.campuri.durataMin} de minute` : 'nespusă'}.`);
    if (L.propus0) R.push(`Ce scrisese asistentul: „${unRand(L.propus0.titlu)}”${L.propus0.ziLucru ? `, ${L.propus0.ziLucru}` : ''}${L.propus0.durataMin ? `, ${L.propus0.durataMin} de minute` : ''}; schimbat ${L.schimbatPrin === 'bagheta' ? 'cu bagheta' : 'de om'}.`);
    R.push(`Acum: ${{ propus: 'propus, de ales', pastrat: `păstrat (${L.pastrat})`, lasat: `lăsat (${L.lasat && L.lasat.alegere === 'facut' ? 'făcut deja' : 'nu e cazul'})`, amanat: `amânat până pe ${ziScurt(L.lasat && L.lasat.pana)}` }[L.stare]}.`);
    if (L.alegeri.length) R.push(`Ce a ales omul aici: ${[...L.alegeri].reverse().slice(-5).map((x) => mica(x.text)).join('; ')}.`);
    R.push(`Cheia: ${cheie}`);
  }
  // 1.17: proiectul pregătit: cine l-a pregătit, vorbele omului, câmpurile, părțile (cele scoase, la urmă), ce a ales
  // omul. Totul e text al locului (scris de agent și de om): stă în blocul de date al subiectului (`subiect.bloc`).
  if (L.fel === 'proiect-pregatit') {
    const om = (v) => (v ? actorScurt(v) : 'nespus');
    const zi = (v) => (v ? `${ziSaptamanii(v)}, ${v}` : 'nespus');
    // cine l-a pregătit, cu felul actorului (asistentul omului, nu omul)
    R.push(`Proiectul pregătit de ${String(L.pregatit.de).replace(/^asistent:/, 'asistentul lui ').replace(/^rol:/, 'rolul ').replace(/^om:/, '')} (${L.pregatit.din === 'chat' ? 'din ce a spus omul în chat' : L.pregatit.din === 'sesiune-jurnal' ? 'hotărât în sesiunea de Jurnal' : L.pregatit.din}): „${unRand(L.titlu)}”.`);
    if (L.campuri.din) R.push(`Vorbele omului: „${unRand(L.campuri.din).slice(0, 400)}”.`);
    if (L.campuri.obiectiv) R.push(`Obiectivul: ${unRand(L.campuri.obiectiv).slice(0, 300)}`);
    if (L.campuri.conditiiFinalizare) R.push(`Se termină când: ${unRand(L.campuri.conditiiFinalizare).slice(0, 200)}`);
    R.push(`Răspunde: ${om(L.campuri.responsabil)}; termenul promis: ${zi(L.campuri.termen)}.`);
    const rand = (x, ind) => `${ind}- ${x.tip === 'livrabil' ? 'livrabilul' : 'taskul'} „${unRand(x.titlu)}” · ${om(x.responsabil)} · ${x.termen ? ziScurt(x.termen) : 'fără termen'}${['anulat', 'anulata'].includes(x.stare) ? ' · scos din propunere' : ''} (${x.cheie})`;
    const parti = [];
    for (const x of L.parti) { parti.push(rand(x, '')); for (const t of x.parti || []) parti.push(rand(t, '  ')); }
    if (parti.length) R.push(`Părțile:\n${parti.slice(0, 30).join('\n')}${parti.length > 30 ? `\n… încă ${parti.length - 30}` : ''}`);
    R.push(`Acum: ${{ propus: 'propus, de ales', amanat: `amânat până pe ${ziScurt(L.campuri.revine)}`, lasat: `lăsat (nu e cazul${L.lasat && L.lasat.motiv ? `: „${unRand(L.lasat.motiv)}”` : ''})`, pornit: `pornit (${L.proiect.stare})` }[L.stare]}; versiunea ${L.versiune}.`);
    if (L.alegeri.length) R.push(`Ce a ales omul aici: ${[...L.alegeri].reverse().slice(-5).map((x) => mica(x.text)).join('; ')}.`);
    R.push(`Cheia: ${cheie}`);
  }
  const t = R.join('\n');
  return t.length > 1500 ? `${t.slice(0, 1499)}…` : t;
}

// ---------- Bagheta pe lucrul pregătit ----------

const CHEI_PROPUNERE = ['cheie', 'titlu', 'ziLucru', 'durataMin'];

// Ce primește modelul: lucrul, ca JSON, cu cheile părților. 1.17, la proiect: câmpurile lui și părțile încă propuse
// (cele scoase nu), livrabilele cu taskurile lor în `parti`.
function schemaRefacerii(fel, L) {
  if (fel === 'task-propus') return { cheie: 'propunere', titlu: L.campuri.titlu, ziLucru: L.campuri.ziLucru, durataMin: L.campuri.durataMin };
  if (fel === 'proiect-pregatit') {
    const parte = (x) => ({ cheie: x.cheie, tip: x.tip, titlu: x.titlu, responsabil: x.responsabil || null, termen: x.termen || null, ...(x.tip === 'livrabil' ? { parti: (x.parti || []).filter((t) => t.stare === 'propus').map(parte) } : {}) });
    return {
      cheie: L.cheie, titlu: L.campuri.titlu, obiectiv: L.campuri.obiectiv || null, conditiiFinalizare: L.campuri.conditiiFinalizare || null, responsabil: L.campuri.responsabil || null, termen: L.campuri.termen || null,
      parti: L.parti.filter((x) => x.stare === 'propus').map(parte),
    };
  }
  throw eroare('validare', `Bagheta nu reface ${fel}.`, 'fel');
}

const CHEI_PROIECT_REFACUT = ['cheie', 'titlu', 'obiectiv', 'conditiiFinalizare', 'responsabil', 'termen', 'parti'];
const CHEI_PARTE_REFACUTA = ['cheie', 'tip', 'titlu', 'responsabil', 'termen', 'parti'];
const ACTOR = /^(om|rol|asistent):[a-z0-9][a-z0-9-]{0,63}$/;
// Răspunsul modelului pe un proiect, verificat: aceleași chei; părțile existente rămân unde erau (un task nu se mută
// în alt livrabil); o parte fără cheie e nouă; actorii, doar cei din listă (sau cei care erau deja în propunere); date
// reale; cel mult 12 livrabile și 40 de taskuri; titluri de cel mult 200 de caractere. Un câmp lipsă rămâne cum era.
function valideazaProiectul(vechi, nou, { oameni = [], azi = null } = {}) {
  const nu = (m) => eroare('validare', m);
  const obiect = (o, ce) => { if (!o || typeof o !== 'object' || Array.isArray(o)) throw nu(`${ce} nu e un obiect.`); return o; };
  obiect(nou, 'Răspunsul');
  const straine = Object.keys(nou).filter((c) => !CHEI_PROIECT_REFACUT.includes(c));
  if (straine.length) throw nu(`Chei care nu sunt ale proiectului: ${straine.join(', ')}.`);
  if (nou.cheie !== vechi.cheie) throw nu('Răspunsul nu e același proiect.');
  const permisi = new Set(oameni.map((o) => (typeof o === 'string' ? o : o.ref)));
  const vechile = new Map();
  const strange = (x, parinte) => { vechile.set(x.cheie, { ...x, parinte }); for (const t of x.parti || []) strange(t, x.cheie); };
  for (const x of vechi.parti || []) strange(x, null);
  for (const x of [vechi, ...vechile.values()]) if (x.responsabil) permisi.add(x.responsabil);
  const titlu = (v, ce) => { const t = unRand(v); if (!t) throw nu(`${ce} are nevoie de un titlu.`); if (t.length > 200) throw nu(`Titlul are cel mult 200 de caractere: „${t.slice(0, 40)}…”.`); return t; };
  const om = (v) => { if (v == null || v === '') return null; if (!ACTOR.test(String(v)) || !permisi.has(String(v))) throw nu(`„${v}” nu e unul dintre oamenii locului.`); return String(v); };
  // `azi` e în cererea dată modelului; o dată din trecut nu se refuză aici (omul o vede ca diferență și alege)
  void azi;
  const zi = (v) => { if (v == null || v === '') return null; if (!taskuri.esteData(v)) throw nu(`„${v}” nu e o dată AAAA-LL-ZZ.`); return String(v); };
  const camp = (n, v, c) => (c in n ? n[c] : v[c]);
  let nL = 0;
  let nT = 0;
  const vazute = new Set();
  const parte = (x, parinte) => {
    obiect(x, 'O parte');
    const st = Object.keys(x).filter((c) => !CHEI_PARTE_REFACUTA.includes(c));
    if (st.length) throw nu(`Chei care nu sunt ale unei părți: ${st.join(', ')}.`);
    const v = x.cheie == null ? null : vechile.get(x.cheie);
    if (x.cheie != null && !v) throw nu(`„${x.cheie}” nu e o parte a proiectului.`);
    if (v && (vazute.has(x.cheie) || v.parinte !== parinte)) throw nu(`„${v.titlu}” nu se mută și nu apare de două ori.`);
    if (v) vazute.add(x.cheie);
    const tip = v ? v.tip : x.tip;
    if (!['livrabil', 'task'].includes(tip) || (x.tip != null && x.tip !== tip)) throw nu('O parte e „livrabil” sau „task”.');
    if (tip === 'livrabil' && parinte) throw nu('Un livrabil nu stă în alt livrabil.');
    if (tip === 'livrabil') nL += 1; else nT += 1;
    const r = { cheie: v ? v.cheie : null, tip, titlu: titlu(camp(x, v || {}, 'titlu'), tip === 'livrabil' ? 'Livrabilul' : 'Taskul'), responsabil: om(camp(x, v || {}, 'responsabil')), termen: zi(camp(x, v || {}, 'termen')) };
    if (tip === 'livrabil') {
      const lista = 'parti' in x ? x.parti : (v ? v.parti : []);
      if (!Array.isArray(lista)) throw nu('„parti” e o listă.');
      r.parti = lista.map((t) => parte(t, r.cheie));
    } else if (x.parti != null && !(Array.isArray(x.parti) && !x.parti.length)) throw nu('Un task nu are părți.');
    return r;
  };
  const lista = 'parti' in nou ? nou.parti : vechi.parti;
  if (!Array.isArray(lista)) throw nu('„parti” e o listă.');
  const r = {
    cheie: vechi.cheie, titlu: titlu(camp(nou, vechi, 'titlu'), 'Proiectul'), obiectiv: unRand(camp(nou, vechi, 'obiectiv')) ? String(camp(nou, vechi, 'obiectiv')).trim() : null,
    conditiiFinalizare: unRand(camp(nou, vechi, 'conditiiFinalizare')) || null, responsabil: om(camp(nou, vechi, 'responsabil')), termen: zi(camp(nou, vechi, 'termen')),
    parti: lista.map((x) => parte(x, null)),
  };
  if (!r.responsabil) throw nu('Proiectul are nevoie de un responsabil.');
  if (nL > 12) throw nu('Cel mult 12 livrabile.');
  if (nT > 40) throw nu('Cel mult 40 de taskuri.');
  return r;
}

// Răspunsul modelului, verificat: aceeași formă, chei existente, date reale, plafoane. Altfel `validare`.
// Al patrulea argument, { oameni, azi } (actorii permiși, ziua de azi), îl primesc felurile cu oameni și termene (1.17).
function valideazaRefacerea(fel, vechi, nou, optiuni = {}) {
  if (fel === 'proiect-pregatit') return valideazaProiectul(vechi, nou, optiuni);
  if (fel !== 'task-propus') throw eroare('validare', `Bagheta nu reface ${fel}.`, 'fel');
  if (!nou || typeof nou !== 'object' || Array.isArray(nou)) throw eroare('validare', 'Răspunsul nu e un obiect.');
  const straine = Object.keys(nou).filter((c) => !CHEI_PROPUNERE.includes(c));
  if (straine.length) throw eroare('validare', `Chei care nu sunt ale propunerii: ${straine.join(', ')}.`);
  if (nou.cheie !== vechi.cheie) throw eroare('validare', 'Răspunsul nu e aceeași propunere.');
  for (const c of CHEI_PROPUNERE) if (!(c in nou)) throw eroare('validare', `Lipsește „${c}”.`);
  return { cheie: vechi.cheie, ...taskuri.verificaCampuriPropus({ titlu: nou.titlu, ziLucru: nou.ziLucru, durataMin: nou.durataMin }) };
}

// Părțile unui lucru, aplatizate: lucrul însuși (fără `parti`), apoi fiecare parte, cu cheia părintelui ei. Un lucru
// fără părți (propunerea unei rulări) e o singură parte.
// O parte nouă (fără cheie) primește un nume de lucru, `nou:<n>`, ca taskurile ei să știe în ce livrabil nou stau.
function aplatizeaza(o, parinte = null, r = [], n = { i: 0 }) {
  if (!o) return r;
  const { parti: p, ...rest } = o;
  const al = o.cheie || (r.length ? `nou:${(n.i += 1)}` : 'radacina');
  r.push({ ...rest, parinte, al });
  for (const x of Array.isArray(p) ? p : []) aplatizeaza(x, al, r, n);
  return r;
}
const STRUCTURA = ['cheie', 'parti', 'tip', 'parinte', 'al'];
const campurileParti = (x) => Object.keys(x || {}).filter((c) => !STRUCTURA.includes(c));
const la = (v) => (v === undefined ? null : v);
// Diferența dintre lucrul de acum și cel refăcut, pentru afișare: [{ parte, camp, vechi, nou }] sau { parte, fel: nou |
// scos }. 1.17: o parte nouă are și `tip`, `titlu`, `responsabil`, `termen` și `in` (cheia livrabilului în care stă).
function diferente(vechi, nou) {
  const r = [];
  const vechile = aplatizeaza(vechi);
  const noi = aplatizeaza(nou);
  const scoase = new Set();
  // rădăcina (lucrul însuși) se potrivește cu rădăcina, și fără cheie; părțile, după cheie
  const pereche = (v) => (v === vechile[0] ? noi[0] : noi.find((x, i) => i > 0 && x.cheie && x.cheie === v.cheie));
  for (const v of vechile) {
    const n = pereche(v);
    if (!n) {
      scoase.add(v.cheie);
      // un task al unui livrabil scos pleacă odată cu el: nu se spune separat
      if (!scoase.has(v.parinte)) r.push({ parte: v.cheie, fel: 'scos' });
      continue;
    }
    for (const c of [...new Set([...campurileParti(v), ...campurileParti(n)])]) {
      if (JSON.stringify(la(v[c])) !== JSON.stringify(la(n[c]))) r.push({ parte: v.cheie, camp: c, vechi: la(v[c]), nou: la(n[c]) });
    }
  }
  for (const n of noi) {
    if (n === noi[0] || (n.cheie && vechile.some((v, i) => i > 0 && v.cheie === n.cheie))) continue;
    r.push({ parte: n.cheie || null, fel: 'nou', ...(n.tip ? { tip: n.tip, titlu: n.titlu, responsabil: la(n.responsabil), termen: la(n.termen), al: n.al, in: n.parinte && n.parinte !== noi[0].al ? n.parinte : null } : {}) });
  }
  return r;
}
// Schimbările gata de trimis la `propus.schimba`, din diferențe: câmpurile, pe părți; o parte scoasă, `scoate`; 1.17,
// o parte nouă, `adauga` (un task nou într-un livrabil nou merge cu livrabilul lui, la `taskuri`).
function schimbariDin(dif) {
  const r = [];
  const pe = new Map();
  for (const d of dif) {
    if (d.fel === 'scos') { if (d.parte) r.push({ scoate: d.parte }); continue; }
    if (d.fel === 'nou') continue;
    if (!pe.has(d.parte)) { pe.set(d.parte, { parte: d.parte, campuri: {} }); r.push(pe.get(d.parte)); }
    pe.get(d.parte).campuri[d.camp] = d.nou;
  }
  const noi = dif.filter((d) => d.fel === 'nou' && d.tip);
  const cuCe = (t) => ({ titlu: t.titlu, ...(t.responsabil ? { responsabil: t.responsabil } : {}), ...(t.termen ? { termen: t.termen } : {}) });
  for (const d of noi.filter((x) => x.tip === 'livrabil')) {
    const taskuriNoi = noi.filter((t) => t.tip === 'task' && t.in === d.al);
    r.push({ adauga: { tip: 'livrabil', ...cuCe(d), ...(taskuriNoi.length ? { taskuri: taskuriNoi.map(cuCe) } : {}) } });
  }
  for (const d of noi.filter((x) => x.tip === 'task' && !String(x.in || '').startsWith('nou:'))) {
    r.push({ adauga: { tip: 'task', ...cuCe(d), ...(d.in ? { livrabil: d.in } : {}) } });
  }
  return r;
}
const NUME_DIF = { responsabil: 'omul', termen: 'termenul', obiectiv: 'obiectivul', conditiiFinalizare: 'când se termină' };
// Diferențele pe scurt, pentru om: „ziua: joi → vineri; 20 → 10 minute”; la proiect, „termenul: 20 dec. → 27 dec.”.
function rezumatDiferente(dif) {
  if (!dif.length) return 'Nimic de schimbat.';
  return dif.map((d) => (d.fel === 'scos' ? `scos: ${d.parte}` : d.fel === 'nou' ? (d.titlu ? `nou: „${unRand(d.titlu)}”` : 'o parte nouă')
    : d.camp === 'ziLucru' ? `ziua: ${d.vechi ? ziSaptamanii(d.vechi) : 'nespusă'} → ${d.nou ? ziSaptamanii(d.nou) : 'nespusă'}`
      : d.camp === 'durataMin' ? `${d.vechi == null ? '?' : d.vechi} → ${d.nou == null ? '?' : d.nou} minute`
        : d.camp === 'titlu' ? `titlul: „${d.nou}”`
          : NUME_DIF[d.camp] ? `${NUME_DIF[d.camp]}: ${valoareScurta(d.camp, d.vechi)} → ${valoareScurta(d.camp, d.nou)}` : `${d.camp}: ${d.vechi} → ${d.nou}`)).join('; ');
}

// ---------- Tabelul și lista pentru pagină ----------

function celula(g) {
  if (!g) return '—';
  const pe = { porneste: 'Pornește proiectul', hotaraste: 'Hotărăște', ramane: 'Rămâne de discutat' }[g.text];
  if (g.operatie) return `\`${g.operatie}\`${pe ? ` („${pe}”)` : ''}`;
  return `\`${g.cale}\`${g.apoi ? `, apoi \`${g.apoi}\`` : ''}`;
}
// Tabelul gesturilor, pentru specificație (§13): `node contract.js gesturi --tabel`.
function tabel() {
  const cap = `| Lucrul pregătit | ${GESTURI.map((g) => NUME_GEST[g]).join(' | ')} |`;
  const linie = `|${GESTURI.map(() => '---').concat('---').join('|')}|`;
  const randuri = Object.values(FELURI).map((f) => `| ${f.nume} (${f.unde}) | ${GESTURI.map((g) => celula(f.gesturi[g])).join(' | ')} |`);
  return [cap, linie, ...randuri].join('\n');
}
// Lista pentru pagină (`GET /contract/gesturi`), fără expresiile cheilor.
function publica() {
  return Object.fromEntries(Object.entries(FELURI).map(([id, f]) => [id, { nume: f.nume, unde: f.unde, tine: f.tine, gesturi: JSON.parse(JSON.stringify(f.gesturi)) }]));
}

module.exports = {
  GESTURI, NUME_GEST, FELURI, felul, gestul, lucrul, pastreaza, schimba, lasa, razgandeste, alegeri, textAlegere, randuriAlegeri, randuriAleseAzi, randuriNeatinse, textPentruChat,
  schemaRefacerii, valideazaRefacerea, diferente, schimbariDin, rezumatDiferente, tabel, publica,
};
