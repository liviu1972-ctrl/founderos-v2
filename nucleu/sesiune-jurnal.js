'use strict';
// Sesiunea de Jurnal Operațional, pe scurt sesiunea de Jurnal (metodologia 1.4, §9; specificația, §7): întâlnirea în
// care un responsabil, cu echipa lui, hotărăște asupra observațiilor puse „de discutat” din zona lui și de sub ea. La
// fiecare se alege una din cele patru ieșiri sau rămâne de discutat pentru sesiunea de Jurnal următoare. Sesiunea de
// Jurnal lasă o urmă, care e o hotărâre (docs/memoria-organizatiei.md §8):
// `memorie/decizii/<AAAA-LL-ZZ>-sesiune-jurnal-<zona>.md`, cu data, cine a ținut-o, cine a fost și ce s-a hotărât la
// fiecare observație. Observația hotărâtă se închide prin aceeași operație ca oricând (`jurnal.inchide`) și ține minte
// sesiunea de Jurnal (`sesiune_jurnal:` în antet). După încheiere, urma nu se mai rescrie.
//
// Numele vechi (metodologia 1.3, „ședința Jurnalului”, până la 1 dec.): urmele scrise atunci, `<zi>-sedinta-<zona>.md`
// cu `tip: sedinta`, se citesc mai departe și se pot continua sub id-ul lor; ce se scrie de acum poartă numele nou.

const fs = require('fs');
const path = require('path');
const antet = require('./antet');
const { ID, cale, ziLocala } = require('./structura');
const { subLacat } = require('./lacat');
const j = require('./jurnal');

const id = ID.source.slice(1, -1);
const ZONA = new RegExp(`^(?:organizatie|(?:macroproces|proces|strategie|proiect):${id}|subproces:${id}/${id})$`);
const ID_SESIUNE = /^\d{4}-\d{2}-\d{2}-sesiune-jurnal-[a-z0-9][a-z0-9-]{0,80}$/;
// numele vechi, doar citit
const ID_VECHI = /^\d{4}-\d{2}-\d{2}-sedinta-[a-z0-9][a-z0-9-]{0,80}$/;
const TIP = 'sesiune-jurnal';
const TIPURI = [TIP, 'sedinta'];
const eId = (x) => ID_SESIUNE.test(String(x)) || ID_VECHI.test(String(x));
const STARI = ['deschisa', 'incheiata'];
const ORDINE = ['tip', 'id', 'versiune', 'titlu', 'zona', 'tinuta_de', 'au_fost', 'data', 'stare', 'observatii', 'la', 'incheiata_la'];
const URMARE_TEXT = { ajustare: 'schimbarea modelului', task: 'un task de îmbunătățire', proiect: 'un proiect', strategie: 'pentru strategie', nimic: 'lămurire' };

const eroare = (cod, mesaj) => Object.assign(new Error(mesaj), { cod });
const moment = (d = new Date()) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
const gol = (v) => v === null || v === undefined || String(v).trim() === '';
const text = (v) => (gol(v) ? null : String(v).trim());
const eHarta = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const lacatul = (loc) => path.join(loc, '.git', 'founderos-jurnal.lock');

function unOm(A = {}) {
  if (!/^om:[a-z0-9][a-z0-9-]{0,63}$/.test(String(A.de))) throw eroare('validare', `Sesiunea de Jurnal o ține un om („om:<id>”), nu „${A.de}”.`);
  return A.de;
}

// Cine ține sesiunea de Jurnal a unei zone (metodologia 1.4, §9: „un responsabil, cu echipa lui, hotărăște”; hotărârea
// arhitectului, 1 dec.): cel mai apropiat responsabil al zonei și cei de deasupra lui (`responsabil.cine`); la
// sesiunea organizației, doar responsabilul organizației. Ceilalți membri o văd și pun observații de discutat.
// Întoarce id-urile oamenilor (fără „om:”); goală doar într-un loc fără niciun om scris.
function cineTin(loc, zona = 'organizatie') {
  const c = require('./responsabil').cine(loc, zona);
  return [...new Set([...c.seOcupa.oameni, ...c.vad.flatMap((v) => v.oameni)])];
}
// Paza: începe, hotărăște, ia înapoi și încheie doar cine ține sesiunea zonei; altcineva primește `interzis`, cu cine o
// ține și ce poate face el.
function doarCineTine(loc, zona, de) {
  const tin = cineTin(loc, zona);
  if (!tin.length || tin.includes(String(de).replace(/^om:/, ''))) return;
  const cine = tin.map((x) => numeOm(loc, x)).join(', ');
  const unde = zona === 'organizatie' ? 'a organizației' : `pentru ${numeZona(loc, zona)}`;
  throw eroare('interzis', `Sesiunea de Jurnal ${unde} o ține cine răspunde de ${zona === 'organizatie' ? 'organizație' : 'ea'}: ${cine}. Tu o vezi și poți pune o observație de discutat; hotărârile le ia ${tin.length > 1 ? 'unul dintre ei' : cine}.`);
}

// Zona, pentru om: „organizația”, „procesul „Ofertare””.
function numeZona(loc, zona) {
  if (zona === 'organizatie') return 'organizația';
  const m = require('./model');
  const [tip, rest] = [zona.split(':')[0], zona.slice(zona.indexOf(':') + 1)];
  const [a, b] = rest.split('/');
  const titlu = (fn) => { try { return fn(); } catch { return null; } };
  if (tip === 'proces') return `procesul „${titlu(() => m.proces(loc, a).titlu) || a}”`;
  if (tip === 'subproces') return `subprocesul „${titlu(() => { const s = m.proces(loc, a).subprocese.find((x) => x.id === b); return s.titlu || s.id; }) || b}” al procesului „${titlu(() => m.proces(loc, a).titlu) || a}”`;
  if (tip === 'macroproces') return `macroprocesul „${(m.macroprocese(loc).find((x) => x.id === a) || {}).titlu || a}”`;
  if (tip === 'strategie') return `strategia „${(m.strategii(loc).find((x) => x.id === a) || {}).titlu || a}”`;
  return `proiectul „${titlu(() => m.proiect(loc, a).titlu) || a}”`;
}

// Titlul ca în aplicații (`contract.titluObservatie`): un subiect scris ca id („mostre-de-material”, proba 122) nu e titlu.
const titluObservatie = (loc, idObs) => {
  try { return require('./contract').titluObservatie(j.gaseste(loc, idObs)); } catch { return idObs; }
};

function citeste(loc, rel) {
  const { date: d, corp } = antet.citeste(loc, rel);
  if (!TIPURI.includes(d.tip)) throw new Error(`${rel} nu e o sesiune de Jurnal`);
  const note = require('./model').sectiune(corp, 'Notițele') || null;
  return {
    id: path.basename(rel, '.md'), titlu: text(d.titlu), zona: text(d.zona) || 'organizatie', tinutaDe: text(d.tinuta_de),
    auFost: (Array.isArray(d.au_fost) ? d.au_fost : []).map(text).filter(Boolean), data: text(d.data), stare: text(d.stare) || 'deschisa',
    observatii: (Array.isArray(d.observatii) ? d.observatii : []).filter(eHarta).map((x) => ({
      id: text(x.id), urmare: text(x.urmare), legatura: text(x.legatura), alegere: text(x.alegere), hotarare: text(x.hotarare),
    })).filter((x) => x.id),
    note, la: text(d.la), incheiataLa: text(d.incheiata_la), versiune: Number.isInteger(d.versiune) && d.versiune > 0 ? d.versiune : 1, cale: rel,
  };
}

function gaseste(loc, idS) {
  const rel = eId(idS) ? cale.sesiuneJurnal(idS) : null;
  if (!rel || !fs.existsSync(path.join(loc, rel))) throw eroare('lipsa', `Nu există sesiunea de Jurnal „${idS}”.`);
  return citeste(loc, rel);
}

// Sesiunile de Jurnal ale locului, de la cea mai veche (după zi; cele cu numele vechi, ale aceleiași zile, întâi).
// Celelalte hotărâri din `memorie/decizii/` nu sunt sesiuni de Jurnal și se sar.
function sesiuni(loc) {
  const dir = path.join(loc, cale.decizii());
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)).filter(eId).sort()
    .map((f) => { try { return citeste(loc, cale.sesiuneJurnal(f)); } catch { return null; } }).filter(Boolean);
}

// Textul urmei, făcut din antet: cine a fost, ce s-a hotărât la fiecare observație, notițele.
// Oamenii cu numele lor din `membri.yaml` („Ilinca Marin”, nu „om:ilinca”; raportul 93), altfel id-ul.
function numeOm(loc, x) {
  const id = String(x).replace(/^om:/, '');
  const m = require('./om').membrul(loc, id);
  return m && m.nume ? String(m.nume) : id;
}
// Un singur punct la capăt: o hotărâre care se termină deja cu semn de punctuație nu mai primește altul (raportul 93).
const cuPunct = (t) => (/[.!?…]$/.test(t) ? t : `${t}.`);

function corpul(loc, s) {
  const L = [`# ${s.titlu}`, '', `Ținută de ${numeOm(loc, s.tinutaDe)}; au fost: ${s.auFost.map((x) => numeOm(loc, x)).join(', ')}.`, '', '## Ce s-a hotărât', ''];
  if (!s.observatii.length) L.push('Încă nimic.');
  for (const x of s.observatii) L.push(cuPunct(`- „${titluObservatie(loc, x.id)}” (\`${x.id}\`): ${x.urmare ? String(x.hotarare).replace(/[.\s]+$/, '') : x.hotarare}${x.urmare ? ` (ieșirea: ${URMARE_TEXT[x.urmare] || x.urmare}${x.legatura ? `, ${x.legatura}` : ''})` : ''}`));
  if (s.note) L.push('', '## Notițele', '', s.note);
  return L.join('\n');
}

function scrie(loc, s) {
  const d = {
    tip: TIP, id: s.id, versiune: s.versiune, titlu: s.titlu, zona: s.zona, tinuta_de: s.tinutaDe, au_fost: s.auFost, data: s.data, stare: s.stare,
    observatii: s.observatii.map((x) => ({ id: x.id, urmare: x.urmare, legatura: x.legatura || undefined, alegere: x.alegere || undefined, hotarare: x.hotarare })),
    la: s.la, incheiata_la: s.incheiataLa || undefined,
  };
  antet.scrie(loc, s.cale, d, corpul(loc, s), { ordine: ORDINE });
  return gaseste(loc, s.id);
}

// Observațiile de discutat din zonă și de sub ea: zona e pe drumul lor în sus (`responsabil.lant`).
function deDiscutatIn(loc, zona = 'organizatie') {
  if (!ZONA.test(String(zona))) throw eroare('validare', `Zona sesiunii de Jurnal e „organizatie”, „macroproces:<id>”, „proces:<id>”, „subproces:<proces>/<id>”, „strategie:<id>” sau „proiect:<id>”; nu „${zona}”.`);
  const { lant } = require('./responsabil');
  return j.lista(loc, { stare: 'de_discutat' }).filter((o) => zona === 'organizatie' || lant(loc, o.despre).includes(zona));
}

// input: { zona (implicit organizatie), au_fost?: [om:<id> | <id>] }. Întoarce { sesiuneJurnal, deDiscutat }.
function incepe(loc, input = {}, A) {
  const de = unOm(A);
  const zona = text(input.zona) || 'organizatie';
  const deDiscutat = deDiscutatIn(loc, zona);
  doarCineTine(loc, zona, de);
  const auFost = [...new Set([de, ...(Array.isArray(input.au_fost) ? input.au_fost : []).map((x) => `om:${String(x).trim().replace(/^om:/, '')}`)])];
  for (const x of auFost) if (!/^om:[a-z0-9][a-z0-9-]{0,63}$/.test(x)) throw eroare('validare', `„au_fost” e o listă de oameni („om:<id>” sau „<id>”); nu „${x}”.`);
  const sesiuneJurnal = subLacat(lacatul(loc), () => {
    const zi = ziLocala();
    const baza = `${zi}-sesiune-jurnal-${zona.replace(/[:/]/g, '-')}`.slice(0, 98).replace(/-+$/, '');
    let idS = baza;
    for (let n = 2; fs.existsSync(path.join(loc, cale.sesiuneJurnal(idS))); n++) idS = `${baza}-${n}`;
    return scrie(loc, {
      id: idS, versiune: 1, titlu: `Sesiunea de Jurnal: ${numeZona(loc, zona)}, ${zi}`, zona, tinutaDe: de, auFost, data: zi, stare: 'deschisa',
      observatii: [], note: null, la: moment(), incheiataLa: null, cale: cale.sesiuneJurnal(idS),
    });
  });
  return { sesiuneJurnal, deDiscutat };
}

function schimba(loc, idS, fn) {
  return subLacat(lacatul(loc), () => {
    const s = gaseste(loc, idS);
    if (s.stare === 'incheiata') throw eroare('validare', `Sesiunea de Jurnal „${s.id}” e încheiată; urma ei nu se mai rescrie.`);
    const n = fn(s);
    return scrie(loc, { ...n, versiune: s.versiune + 1 });
  });
}

// Cine a fost, din intrare: `au_fost` (sau `auFost`, din aplicație), ca listă de „om:<id>”; nedat, nimic.
function oameniDin(input) {
  const l = input.au_fost !== undefined ? input.au_fost : input.auFost;
  if (l === undefined || l === null) return [];
  if (!Array.isArray(l)) throw eroare('validare', '„au_fost” e o listă de oameni („om:<id>” sau „<id>”).');
  const r = l.map((x) => `om:${String(x).trim().replace(/^om:/, '')}`);
  for (const x of r) if (!/^om:[a-z0-9][a-z0-9-]{0,63}$/.test(x)) throw eroare('validare', `„au_fost” e o listă de oameni („om:<id>” sau „<id>”); nu „${x}”.`);
  return r;
}
const cuOameni = (auFost, noi) => [...new Set([...auFost, ...noi])];

// Sesiunea de Jurnal deschisă a unei zone (cea mai nouă), sau null.
function deschisa(loc, zona = 'organizatie') {
  return sesiuni(loc).filter((s) => s.zona === zona && s.stare === 'deschisa').pop() || null;
}

// Ce s-a hotărât la o observație. input: { urmare?, legatura?, lamurire?, alegere?, hotarare? }.
// Cu „urmare” sau „alegere”, observația se închide (cu `sesiune_jurnal:` în antet); fără ele, rămâne de discutat pentru
// sesiunea de Jurnal următoare. `hotarare` e ce s-a hotărât, în cuvinte; nespusă, se ia din alegere, lămurire sau urmare.
// Hotărâtă a doua oară în aceeași sesiune de Jurnal, observația își înlocuiește rândul. Întoarce { sesiuneJurnal, observatie }.
function hotaraste(loc, idS, idObs, input = {}, A) {
  const de = unOm(A);
  const s0 = gaseste(loc, idS);
  if (s0.stare === 'incheiata') throw eroare('validare', `Sesiunea de Jurnal „${s0.id}” e încheiată; urma ei nu se mai rescrie.`);
  doarCineTine(loc, s0.zona, de);
  const veniti = oameniDin(input);
  const o0 = j.gaseste(loc, idObs);
  const inchide = !gol(input.urmare) || !gol(input.alegere);
  let o;
  if (inchide) o = j.inchide(loc, idObs, { urmare: text(input.urmare) || undefined, legatura: input.legatura, lamurire: input.lamurire, alegere: input.alegere, sesiune_jurnal: idS }, { de });
  else {
    if (o0.stare === 'inchisa') throw eroare('validare', `Observația „${o0.id}” e deja închisă (urmare: ${o0.urmare || 'nespusă'}).`);
    o = j.deDiscutat(loc, idObs, { de });
  }
  const hotarare = text(input.hotarare) || o.alegere || text(input.lamurire) || (inchide ? `ieșirea: ${URMARE_TEXT[o.urmare]}` : 'rămâne de discutat');
  const rand = { id: o.id, urmare: inchide ? o.urmare : null, legatura: inchide ? o.legatura : null, alegere: inchide ? o.alegere : null, hotarare: String(hotarare).replace(/\s+/g, ' ').trim() };
  const sesiuneJurnal = schimba(loc, idS, (s) => {
    const i = s.observatii.findIndex((x) => x.id === o.id);
    const observatii = [...s.observatii];
    if (i >= 0) observatii[i] = rand; else observatii.push(rand);
    return { ...s, observatii, auFost: cuOameni(s.auFost, [de, ...veniti]) };
  });
  return { sesiuneJurnal, observatie: o };
}

// „Mă răzgândesc” (contractul 1.20): cât sesiunea de Jurnal e deschisă, hotărârea luată la o observație se ia înapoi:
// rândul ei pleacă din urmă, iar observația închisă acolo redevine de discutat. Întoarce { sesiuneJurnal, observatie }.
function retrage(loc, idS, idObs, A) {
  const de = unOm(A);
  const s0 = gaseste(loc, idS);
  if (s0.stare === 'incheiata') throw eroare('validare', `Sesiunea de Jurnal „${s0.id}” e încheiată; urma ei nu se mai rescrie.`);
  doarCineTine(loc, s0.zona, de);
  if (!s0.observatii.some((x) => x.id === idObs)) throw eroare('validare', `La observația „${idObs}” nu s-a hotărât nimic în sesiunea de Jurnal „${s0.id}”.`);
  const o0 = j.gaseste(loc, idObs);
  const observatie = o0.stare === 'inchisa' && o0.sesiuneJurnal === s0.id ? j.redeschide(loc, idObs, s0.id, { de }) : o0;
  const sesiuneJurnal = schimba(loc, idS, (s) => ({ ...s, observatii: s.observatii.filter((x) => x.id !== idObs) }));
  return { sesiuneJurnal, observatie };
}

// Încheierea: urma rămâne cum e de acum înainte. input: { note?, au_fost? }: notițele sesiunii de Jurnal, în cuvinte,
// și cine a fost. Dat, `au_fost` e lista întreagă, cum o arată pagina la „Au venit” (proba 122: pagina arăta doi oameni,
// urma pe unul): cine a ținut-o și cine o încheie rămân în ea; nedat, rămâne cine a venit până acum.
function incheie(loc, idS, input = {}, A) {
  const de = unOm(A);
  doarCineTine(loc, gaseste(loc, idS).zona, de);
  const note = text(input.note);
  const dat = (input.au_fost !== undefined ? input.au_fost : input.auFost) != null;
  const veniti = oameniDin(input);
  return schimba(loc, idS, (s) => ({ ...s, stare: 'incheiata', incheiataLa: moment(), note: note || s.note, auFost: dat ? cuOameni([s.tinutaDe, de], veniti) : s.auFost }));
}

module.exports = { incepe, hotaraste, retrage, incheie, deschisa, cineTin, doarCineTine, deDiscutatIn, sesiuni, gaseste, eId, ZONA, ID_SESIUNE, ID_VECHI, TIP, TIPURI, STARI, URMARE_TEXT };
