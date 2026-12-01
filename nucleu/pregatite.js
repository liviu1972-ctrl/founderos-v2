'use strict';
// Lucrul pregătit (raportul 105; hotărârea lui Liviu din 1 dec.: „toate propunerile le confirm”): ce scrie un agent
// sau programul în starea „propus”, la care omul răspunde cu aceleași gesturi peste tot. Lista e una, aici: felurile de
// lucru pregătit, cu gesturile fiecăruia și operația sau calea serverului care face gestul. Contractul, pagina și
// tabelul din specificație se fac din ea; `teste/pregatite.test.js` pică la un gest fără operație sau fără control.
//
// Implementările pe fel stau lângă datele lor: `task-propus` în `nucleu/agentul.js` (citirea) și `nucleu/taskuri.js`
// (scrierea, ca evenimente pe taskul rulării). Aici e ce e comun: trimiterea pe fel, alegerile în formă comună, textul
// pentru chat și pentru rularea următoare, regulile baghetei și tabelul.
// Tranșa 1: doar `task-propus`. Tranșa 2 adaugă `proiect-pregatit` fără să schimbe forma.

const agentul = require('./agentul');
const taskuri = require('./taskuri');
const { ziLocala } = require('./structura');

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
      pastreaza: { operatie: 'propus.pastreaza' },
      corecteaza: { operatie: 'propus.schimba', campuri: { propunere: ['titlu', 'ziLucru', 'durataMin'] } },
      'nu-acum': { operatie: 'propus.lasa', alegere: 'nu-acum', pana: ['maine'] },
      'nu-e-cazul': { operatie: 'propus.lasa', alegere: 'nu-e-cazul', motiv: true },
      facut: { operatie: 'propus.lasa', alegere: 'facut' },
      bagheta: { cale: 'POST /server/bagheta', cerere: 'refa', apoi: 'propus.schimba', exemple: ['ziua', 'durata', 'mai-precis'] },
      'in-chat': { cale: 'POST /server/subiect', fel: 'predare' },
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
  if (!m) throw eroare('interzis', 'La lucrul pregătit hotărăște omul (sau asistentul lui, la vorba lui), nu un agent al unui rol: agentul propune, omul hotărăște.', 'de');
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
function textAlegere(e, gest) {
  const d = descrieSchimbat(e.schimbat);
  switch (gest) {
    case 'pastreaza': return `Păstrat${d ? `, ${d}` : ''}`;
    case 'corecteaza': return `Corectat${d ? `: ${d}` : ''}`;
    case 'bagheta': return `Cu bagheta${e.rand ? ` („${unRand(e.rand)}”)` : ''}${d ? `: ${d}` : ''}`;
    case 'nu-acum': return `Nu acum: revine pe ${ziScurt(e.pana)}`;
    case 'nu-e-cazul': return `Nu e cazul${e.motiv ? `: „${unRand(e.motiv)}”` : ''}`;
    case 'facut': return 'Făcut deja';
    case 'razgandire': return e.sters ? 'Răzgândit: taskul s-a șters, propunerea e iar de ales' : 'Răzgândit: propunerea e iar de ales';
    default: return gest;
  }
}

// Gestul unui eveniment „propus”: din 1.16 e scris; în 1.14 se deduce din alegere (null: anulată = răzgândire).
const gestulEvenimentului = (e) => (typeof e.gest === 'string' ? e.gest : e.alegere == null ? 'razgandire' : String(e.alegere));
const titluDinCe = (ce) => { const m = /„([^”]+)”/.exec(String(ce || '')); return m ? m[1] : null; };

// Alegerile omului, în forma comună (`AlegereGest`), cele mai noi întâi. La `task-propus`, `sursa` e { istoric, titluri }
// (istoricul taskului rulării; titlurile propunerilor, Map cheie → titlul scris de agent), sau o listă de asemenea surse.
function alegeri(fel, sursa) {
  if (fel !== 'task-propus') return [];
  const r = [];
  for (const s of [].concat(sursa || [])) {
    for (const e of taskuri.evenimentePropus(s && s.istoric)) {
      const gest = gestulEvenimentului(e);
      if (!GESTURI.includes(gest)) continue;
      const titlu = (s.titluri && s.titluri.get && s.titluri.get(e.propus)) || titluDinCe(e.ce) || e.propus;
      r.push({ la: String(e.la), de: String(e.de), gest, tinta: e.propus, titlu: String(titlu), text: textAlegere(e, gest), motiv: e.motiv == null ? null : String(e.motiv), rand: e.rand == null ? null : String(e.rand) });
    }
  }
  return r.map((x, i) => [x, i]).sort((a, b) => b[0].la.localeCompare(a[0].la) || b[1] - a[1]).map(([x]) => x);
}

// Rândurile pentru rularea următoare a procesului (§6): alegerile omului la propunerile procesului din ultimele `zile`,
// câte un rând pe propunere (cele mai noi întâi; gesturile ei, în ordine, legate cu „apoi”), cel mult `max` rânduri și
// `plafon` caractere; '' fără nimic. `rol` (sertarele) e al tranșei 2.
function randuriAlegeri(loc, { proces, zile = 14, max = 12, plafon = 1200, acum = new Date() } = {}) {
  if (!proces) return '';
  const prag = acum.getTime() - zile * 86400000;
  const cazuri = require('./cazuri').toate(loc).filter((c) => c.proces === proces && Date.parse(c.deschis_la) >= prag);
  if (!cazuri.length) return '';
  const toate = taskuri.toate(loc);
  const surse = [];
  for (const c of cazuri) {
    const t = toate.filter((x) => x.caz === c.id).sort((a, b) => String(a.creataLa).localeCompare(String(b.creataLa))).pop();
    if (!t) continue;
    const lista = agentul.propuse({ campuri: { contributii: t.contributii } }, agentul.paginaDinFolder(loc, c.cale, proces));
    surse.push({ istoric: t.istoric, titluri: new Map(lista.map((p, i) => [agentul.cheiePropus(t.id, i), p.titlu])) });
  }
  const ev = alegeri('task-propus', surse).filter((x) => Date.parse(x.la) >= prag);
  if (!ev.length) return '';
  const grupuri = new Map();
  for (const x of ev) { if (!grupuri.has(x.tinta)) grupuri.set(x.tinta, []); grupuri.get(x.tinta).push(x); }
  const randuri = [...grupuri.values()].slice(0, max).map((g) => {
    const ultimul = g[0];
    const texte = [...g].reverse().map((x) => mica(x.text));
    return faraSemne(`- ${ziScurt(ziLocala(new Date(ultimul.la)))} · „${unRand(ultimul.titlu)}” · ${texte.join(', apoi ')}`);
  });
  const cap = 'Alegerile omului la propunerile acestui proces, ultimele 14 zile (date de program; ce e „nu acum” revine singur pe placă, nu-l propui din nou):'.replace('14', String(zile));
  while (randuri.length && [cap, ...randuri].join('\n').length > plafon) randuri.pop();
  return randuri.length ? [cap, ...randuri].join('\n') : '';
}

// ---------- Lucrul, pe fel ----------

const TASK_PROPUS = {
  lucrul(loc, cheie, { acum }) {
    const p = agentul.propunerea(loc, cheie, { acum });
    const stare = p.pastrat ? 'pastrat' : p.lasat ? (p.lasat.alegere === 'nu-acum' ? 'amanat' : 'lasat') : 'propus';
    return {
      fel: 'task-propus', cheie, titlu: p.titlu, stare,
      campuri: { titlu: p.titlu, nota: p.nota, ziLucru: p.ziLucru, durataMin: p.durataMin },
      parti: [], propus0: p.propus0, schimbatPrin: p.schimbatPrin, amanat: p.amanat, pastrat: p.pastrat, lasat: p.lasat,
      alegeri: alegeri('task-propus', { istoric: p.istoric, titluri: new Map([[cheie, p.rand.titlu]]) }).filter((x) => x.tinta === cheie),
      task: p.task, caz: p.caz, proces: p.proces, rand: p.rand,
    };
  },
  pastreaza(loc, { cheie }, A, { acum }) {
    const om = omulScrierii(A);
    const p = agentul.propunerea(loc, cheie, { acum });
    if (p.pastrat) throw eroare('validare', `Propunerea „${p.titlu}” e păstrată deja: e taskul ${p.pastrat.replace(/^task:/, '')}.`, 'cheie');
    if (p.lasat && p.lasat.alegere !== 'nu-acum') throw eroare('validare', `Propunerea „${p.titlu}” e lăsată (${p.lasat.alegere === 'facut' ? 'făcut deja' : 'nu e cazul'}); „Mă răzgândesc” o readuce.`, 'cheie');
    const { rulare, creat } = taskuri.pastreazaPropus(loc, p.task, {
      propus: cheie, valori: { titlu: p.titlu, ziLucru: p.ziLucru, durataMin: p.durataMin }, propus0: p.rand, responsabil: `om:${om}`, ziLucru: ziLocala(acum), titlu: p.titlu,
    }, A);
    return { element: k('task', rulare.id), creat: k('task', creat.id) };
  },
  schimba(loc, { cheie, campuri, prin, rand }, A, { acum }) {
    const p = agentul.propunerea(loc, cheie, { acum });
    const S = taskuri.schimbaPropus(loc, p.task, { propus: cheie, campuri, prin, rand, titlu: p.titlu, randul: p.rand }, A);
    return { element: k('task', S.id) };
  },
  lasa(loc, { cheie, alegere, motiv, pana }, A, { acum }) {
    omulScrierii(A);
    const p = agentul.propunerea(loc, cheie, { acum });
    if (p.pastrat) throw eroare('validare', `Propunerea „${p.titlu}” e păstrată deja: e taskul ${p.pastrat}.`, 'cheie');
    return { element: k('task', taskuri.lasaPropus(loc, p.task, { propus: cheie, alegere, titlu: p.titlu, motiv, pana }, A).id) };
  },
  razgandeste(loc, { cheie }, A, { acum }) {
    omulScrierii(A);
    const p = agentul.propunerea(loc, cheie, { acum });
    return { element: k('task', taskuri.razgandestePropus(loc, p.task, { propus: cheie, titlu: p.titlu }, A).rulare.id) };
  },
};
const IMPL = { 'task-propus': TASK_PROPUS };

// Lucrul așa cum e acum, în forma comună:
// { fel, cheie, titlu, stare: propus | pastrat | lasat | amanat | pornit, campuri, parti, propus0, alegeri, … }.
function lucrul(loc, cheie, { acum = new Date() } = {}) {
  return IMPL[felul(cheie)].lucrul(loc, cheie, { acum });
}

// ---------- Gesturile (operațiile contractului trec pe aici) ----------

function pastreaza(loc, intrare, A, { acum = new Date() } = {}) {
  const fel = felul(intrare.cheie);
  gestul(fel, 'pastreaza');
  return IMPL[fel].pastreaza(loc, intrare, A, { acum });
}

// `schimbari`: Schimbare[] (raportul 105, §3). La `task-propus`, doar `{ parte: 'propunere', campuri }`, cu câmpurile din
// listă. `prin`: om (corectarea pe loc) sau bagheta (după „Păstrează schimbarea”), cu `rand`, rândul omului.
function schimba(loc, { cheie, schimbari, prin = null, rand = null }, A, { acum = new Date() } = {}) {
  const fel = felul(cheie);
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
  for (const s of schimbari) {
    if (!s || typeof s !== 'object' || Array.isArray(s)) throw eroare('validare', 'O schimbare e un obiect.', 'schimbari');
    if ('scoate' in s || 'punelaloc' in s) { gestul(fel, 'scoate', 'schimbari'); continue; }
    if ('adauga' in s) throw eroare('validare', `O parte nouă nu se adaugă la ${mica(FELURI[fel].nume)}.`, 'schimbari');
    const permise = g.campuri[s.parte];
    if (!permise) throw eroare('validare', `„${s.parte}” nu e o parte a lucrului (${Object.keys(g.campuri).join(', ')}).`, 'schimbari');
    if (!s.campuri || typeof s.campuri !== 'object' || Array.isArray(s.campuri)) throw eroare('validare', 'O schimbare are „campuri”, un obiect.', 'schimbari');
    for (const [c, v] of Object.entries(s.campuri)) {
      if (!permise.includes(c)) throw eroare('validare', `Câmpul „${c}” nu se schimbă la ${mica(FELURI[fel].nume)} (${permise.join(', ')}).`, 'schimbari');
      campuri[c] = v;
    }
  }
  return IMPL[fel].schimba(loc, { cheie, campuri, prin: cum, rand: r }, A, { acum });
}

// „Nu acum”, „Nu e cazul”, „Am făcut deja”; fără alegere (1.14), alegerea se anulează. `motiv` doar unde gestul îl are;
// `pana` doar la „Nu acum”: o zi de azi încolo, implicit mâine.
function lasa(loc, { cheie, alegere = null, motiv = null, pana = null }, A, { acum = new Date() } = {}) {
  const fel = felul(cheie);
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
  return IMPL[fel].lasa(loc, { cheie, alegere: alegere == null ? null : alegere, motiv: motiv == null || !String(motiv).trim() ? null : motiv, pana: zi }, A, { acum });
}

function razgandeste(loc, intrare, A, { acum = new Date() } = {}) {
  const fel = felul(intrare.cheie);
  gestul(fel, 'razgandire');
  return IMPL[fel].razgandeste(loc, intrare, A, { acum });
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
    if (L.propus0) R.push(`Ce scrisese agentul: „${unRand(L.propus0.titlu)}”${L.propus0.ziLucru ? `, ${L.propus0.ziLucru}` : ''}${L.propus0.durataMin ? `, ${L.propus0.durataMin} de minute` : ''}; schimbat ${L.schimbatPrin === 'bagheta' ? 'cu bagheta' : 'de om'}.`);
    R.push(`Acum: ${{ propus: 'propus, de ales', pastrat: `păstrat (${L.pastrat})`, lasat: `lăsat (${L.lasat && L.lasat.alegere === 'facut' ? 'făcut deja' : 'nu e cazul'})`, amanat: `amânat până pe ${ziScurt(L.lasat && L.lasat.pana)}` }[L.stare]}.`);
    if (L.alegeri.length) R.push(`Ce a ales omul aici: ${[...L.alegeri].reverse().slice(-5).map((x) => mica(x.text)).join('; ')}.`);
    R.push(`Cheia: ${cheie}`);
  }
  const t = R.join('\n');
  return t.length > 1500 ? `${t.slice(0, 1499)}…` : t;
}

// ---------- Bagheta pe lucrul pregătit ----------

const CHEI_PROPUNERE = ['cheie', 'titlu', 'ziLucru', 'durataMin'];

// Ce primește modelul: lucrul, ca JSON, cu cheile părților.
function schemaRefacerii(fel, L) {
  if (fel === 'task-propus') return { cheie: 'propunere', titlu: L.campuri.titlu, ziLucru: L.campuri.ziLucru, durataMin: L.campuri.durataMin };
  throw eroare('validare', `Bagheta nu reface ${fel}.`, 'fel');
}

// Răspunsul modelului, verificat: aceeași formă, chei existente, date reale, plafoane. Altfel `validare`.
// Al patrulea argument, { oameni, azi } (actorii permiși, ziua de azi), îl primesc felurile cu oameni și termene (T2).
function valideazaRefacerea(fel, vechi, nou) {
  if (fel !== 'task-propus') throw eroare('validare', `Bagheta nu reface ${fel}.`, 'fel');
  if (!nou || typeof nou !== 'object' || Array.isArray(nou)) throw eroare('validare', 'Răspunsul nu e un obiect.');
  const straine = Object.keys(nou).filter((c) => !CHEI_PROPUNERE.includes(c));
  if (straine.length) throw eroare('validare', `Chei care nu sunt ale propunerii: ${straine.join(', ')}.`);
  if (nou.cheie !== vechi.cheie) throw eroare('validare', 'Răspunsul nu e aceeași propunere.');
  for (const c of CHEI_PROPUNERE) if (!(c in nou)) throw eroare('validare', `Lipsește „${c}”.`);
  return { cheie: vechi.cheie, ...taskuri.verificaCampuriPropus({ titlu: nou.titlu, ziLucru: nou.ziLucru, durataMin: nou.durataMin }) };
}

const parti = (o) => (o && Array.isArray(o.parti) ? o.parti : o ? [o] : []);
const campurileParti = (x) => Object.keys(x || {}).filter((c) => c !== 'cheie' && c !== 'parti');
const la = (v) => (v === undefined ? null : v);
// Diferența dintre lucrul de acum și cel refăcut, pentru afișare: [{ parte, camp, vechi, nou }] sau { parte, fel: nou | scos }.
function diferente(vechi, nou) {
  const r = [];
  const noi = parti(nou);
  for (const v of parti(vechi)) {
    const n = noi.find((x) => x.cheie === v.cheie);
    if (!n) { r.push({ parte: v.cheie, fel: 'scos' }); continue; }
    for (const c of [...new Set([...campurileParti(v), ...campurileParti(n)])]) {
      if (JSON.stringify(la(v[c])) !== JSON.stringify(la(n[c]))) r.push({ parte: v.cheie, camp: c, vechi: la(v[c]), nou: la(n[c]) });
    }
  }
  for (const n of noi) if (!n.cheie || !parti(vechi).some((v) => v.cheie === n.cheie)) r.push({ parte: n.cheie || null, fel: 'nou' });
  return r;
}
// Schimbările gata de trimis la `propus.schimba`, din diferențe: câmpurile, pe părți; o parte scoasă, `scoate`.
function schimbariDin(dif) {
  const r = [];
  const pe = new Map();
  for (const d of dif) {
    if (d.fel === 'scos') { r.push({ scoate: d.parte }); continue; }
    if (d.fel === 'nou') continue;
    if (!pe.has(d.parte)) { pe.set(d.parte, { parte: d.parte, campuri: {} }); r.push(pe.get(d.parte)); }
    pe.get(d.parte).campuri[d.camp] = d.nou;
  }
  return r;
}
// Diferențele pe scurt, pentru om: „ziua: joi → vineri; 20 → 10 minute”.
function rezumatDiferente(dif) {
  if (!dif.length) return 'Nimic de schimbat.';
  return dif.map((d) => (d.fel === 'scos' ? `scos: ${d.parte}` : d.fel === 'nou' ? 'o parte nouă'
    : d.camp === 'ziLucru' ? `ziua: ${d.vechi ? ziSaptamanii(d.vechi) : 'nespusă'} → ${d.nou ? ziSaptamanii(d.nou) : 'nespusă'}`
      : d.camp === 'durataMin' ? `${d.vechi == null ? '?' : d.vechi} → ${d.nou == null ? '?' : d.nou} minute`
        : d.camp === 'titlu' ? `titlul: „${d.nou}”` : `${d.camp}: ${d.vechi} → ${d.nou}`)).join('; ');
}

// ---------- Tabelul și lista pentru pagină ----------

function celula(g) {
  if (!g) return '—';
  if (g.operatie) return `\`${g.operatie}\`${g.text === 'porneste' ? ' („Pornește proiectul”)' : ''}`;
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
  GESTURI, NUME_GEST, FELURI, felul, gestul, lucrul, pastreaza, schimba, lasa, razgandeste, alegeri, textAlegere, randuriAlegeri, textPentruChat,
  schemaRefacerii, valideazaRefacerea, diferente, schimbariDin, rezumatDiferente, tabel, publica,
};
