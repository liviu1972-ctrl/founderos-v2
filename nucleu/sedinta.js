'use strict';
// Ședința Jurnalului (metodologia 1.3, §9; specificația, §7): întâlnirea în care un responsabil, cu echipa lui, hotărăște
// asupra observațiilor puse „de discutat” din zona lui și de sub ea. La fiecare se alege una din cele patru ieșiri sau
// rămâne de discutat pentru ședința următoare. Ședința lasă o urmă, care e o hotărâre (docs/memoria-organizatiei.md §8):
// `memorie/decizii/<AAAA-LL-ZZ>-sedinta-<zona>.md`, cu data, cine a ținut-o, cine a fost și ce s-a hotărât la fiecare
// observație. Observația hotărâtă se închide prin aceeași operație ca oricând (`jurnal.inchide`) și ține minte ședința
// (`sedinta:` în antet). După încheiere, urma nu se mai rescrie.

const fs = require('fs');
const path = require('path');
const antet = require('./antet');
const { ID, cale, ziLocala } = require('./structura');
const { subLacat } = require('./lacat');
const j = require('./jurnal');

const id = ID.source.slice(1, -1);
const ZONA = new RegExp(`^(?:organizatie|(?:macroproces|proces|strategie|proiect):${id}|subproces:${id}/${id})$`);
const ID_SEDINTA = /^\d{4}-\d{2}-\d{2}-sedinta-[a-z0-9][a-z0-9-]{0,80}$/;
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
  if (!/^om:[a-z0-9][a-z0-9-]{0,63}$/.test(String(A.de))) throw eroare('validare', `Ședința o ține un om („om:<id>”), nu „${A.de}”.`);
  return A.de;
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

const titluObservatie = (loc, idObs) => {
  try { const o = j.gaseste(loc, idObs); return o.subiect || o.text.replace(/\s+/g, ' ').slice(0, 80); } catch { return idObs; }
};

function citeste(loc, rel) {
  const { date: d, corp } = antet.citeste(loc, rel);
  if (d.tip !== 'sedinta') throw new Error(`${rel} nu e o ședință a Jurnalului`);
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
  const rel = ID_SEDINTA.test(String(idS)) ? cale.sedinta(idS) : null;
  if (!rel || !fs.existsSync(path.join(loc, rel))) throw eroare('lipsa', `Nu există ședința „${idS}”.`);
  return citeste(loc, rel);
}

// Ședințele locului, de la cea mai veche. Celelalte hotărâri din `memorie/decizii/` nu sunt ședințe și se sar.
function sedinte(loc) {
  const dir = path.join(loc, cale.decizii());
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)).filter((f) => ID_SEDINTA.test(f)).sort()
    .map((f) => { try { return citeste(loc, cale.sedinta(f)); } catch { return null; } }).filter(Boolean);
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
    tip: 'sedinta', id: s.id, versiune: s.versiune, titlu: s.titlu, zona: s.zona, tinuta_de: s.tinutaDe, au_fost: s.auFost, data: s.data, stare: s.stare,
    observatii: s.observatii.map((x) => ({ id: x.id, urmare: x.urmare, legatura: x.legatura || undefined, alegere: x.alegere || undefined, hotarare: x.hotarare })),
    la: s.la, incheiata_la: s.incheiataLa || undefined,
  };
  antet.scrie(loc, s.cale, d, corpul(loc, s), { ordine: ORDINE });
  return gaseste(loc, s.id);
}

// Observațiile de discutat din zonă și de sub ea: zona e pe drumul lor în sus (`responsabil.lant`).
function deDiscutatIn(loc, zona = 'organizatie') {
  if (!ZONA.test(String(zona))) throw eroare('validare', `Zona ședinței e „organizatie”, „macroproces:<id>”, „proces:<id>”, „subproces:<proces>/<id>”, „strategie:<id>” sau „proiect:<id>”; nu „${zona}”.`);
  const { lant } = require('./responsabil');
  return j.lista(loc, { stare: 'de_discutat' }).filter((o) => zona === 'organizatie' || lant(loc, o.despre).includes(zona));
}

// input: { zona (implicit organizatie), au_fost?: [om:<id> | <id>] }. Întoarce { sedinta, deDiscutat }.
function incepe(loc, input = {}, A) {
  const de = unOm(A);
  const zona = text(input.zona) || 'organizatie';
  const deDiscutat = deDiscutatIn(loc, zona);
  const auFost = [...new Set([de, ...(Array.isArray(input.au_fost) ? input.au_fost : []).map((x) => `om:${String(x).trim().replace(/^om:/, '')}`)])];
  for (const x of auFost) if (!/^om:[a-z0-9][a-z0-9-]{0,63}$/.test(x)) throw eroare('validare', `„au_fost” e o listă de oameni („om:<id>” sau „<id>”); nu „${x}”.`);
  const sedinta = subLacat(lacatul(loc), () => {
    const zi = ziLocala();
    const baza = `${zi}-sedinta-${zona.replace(/[:/]/g, '-')}`.slice(0, 90).replace(/-+$/, '');
    let idS = baza;
    for (let n = 2; fs.existsSync(path.join(loc, cale.sedinta(idS))); n++) idS = `${baza}-${n}`;
    return scrie(loc, {
      id: idS, versiune: 1, titlu: `Ședința Jurnalului: ${numeZona(loc, zona)}, ${zi}`, zona, tinutaDe: de, auFost, data: zi, stare: 'deschisa',
      observatii: [], note: null, la: moment(), incheiataLa: null, cale: cale.sedinta(idS),
    });
  });
  return { sedinta, deDiscutat };
}

function schimba(loc, idS, fn) {
  return subLacat(lacatul(loc), () => {
    const s = gaseste(loc, idS);
    if (s.stare === 'incheiata') throw eroare('validare', `Ședința „${s.id}” e încheiată; urma ei nu se mai rescrie.`);
    const n = fn(s);
    return scrie(loc, { ...n, versiune: s.versiune + 1 });
  });
}

// Ce s-a hotărât la o observație. input: { urmare?, legatura?, lamurire?, alegere?, hotarare? }.
// Cu „urmare” sau „alegere”, observația se închide (cu `sedinta:` în antet); fără ele, rămâne de discutat pentru
// ședința următoare. `hotarare` e ce s-a hotărât, în cuvinte; nespusă, se ia din alegere, lămurire sau urmare.
// Hotărâtă a doua oară în aceeași ședință, observația își înlocuiește rândul. Întoarce { sedinta, observatie }.
function hotaraste(loc, idS, idObs, input = {}, A) {
  const de = unOm(A);
  const s0 = gaseste(loc, idS);
  if (s0.stare === 'incheiata') throw eroare('validare', `Ședința „${s0.id}” e încheiată; urma ei nu se mai rescrie.`);
  const o0 = j.gaseste(loc, idObs);
  const inchide = !gol(input.urmare) || !gol(input.alegere);
  let o;
  if (inchide) o = j.inchide(loc, idObs, { urmare: text(input.urmare) || undefined, legatura: input.legatura, lamurire: input.lamurire, alegere: input.alegere, sedinta: idS }, { de });
  else {
    if (o0.stare === 'inchisa') throw eroare('validare', `Observația „${o0.id}” e deja închisă (urmare: ${o0.urmare || 'nespusă'}).`);
    o = j.deDiscutat(loc, idObs, { de });
  }
  const hotarare = text(input.hotarare) || o.alegere || text(input.lamurire) || (inchide ? `ieșirea: ${URMARE_TEXT[o.urmare]}` : 'rămâne de discutat');
  const rand = { id: o.id, urmare: inchide ? o.urmare : null, legatura: inchide ? o.legatura : null, alegere: inchide ? o.alegere : null, hotarare: String(hotarare).replace(/\s+/g, ' ').trim() };
  const sedinta = schimba(loc, idS, (s) => {
    const i = s.observatii.findIndex((x) => x.id === o.id);
    const observatii = [...s.observatii];
    if (i >= 0) observatii[i] = rand; else observatii.push(rand);
    return { ...s, observatii, auFost: s.auFost.includes(de) ? s.auFost : [...s.auFost, de] };
  });
  return { sedinta, observatie: o };
}

// Încheierea: urma rămâne cum e de acum înainte. input: { note? }: notițele ședinței, în cuvinte.
function incheie(loc, idS, input = {}, A) {
  unOm(A);
  const note = text(input.note);
  return schimba(loc, idS, (s) => ({ ...s, stare: 'incheiata', incheiataLa: moment(), note: note || s.note }));
}

module.exports = { incepe, hotaraste, incheie, deDiscutatIn, sedinte, gaseste, ZONA, ID_SEDINTA, STARI };
