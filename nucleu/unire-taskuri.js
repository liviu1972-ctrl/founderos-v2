'use strict';
// Unirea a două variante ale aceluiași task, când doi oameni l-au schimbat înainte să sincronizeze (§9).
// Luată din v1 (`hooks/lib/unire-sarcini.js`), cu regulile și testele ei. Ce s-a schimbat și de ce: forma pe disc
// (cheile, scrierea, amprenta) nu mai e copiată aici, ci vine din `taskuri.js`, fiindcă în v2 nu mai există copia
// aprobată a frânelor, care în v1 nu avea voie să depindă de bibliotecă; calea e `taskuri/<an>/<id>.md`.
// Nu citește și nu scrie fișiere: primește cele trei texte (strămoșul comun, varianta de aici, varianta de pe GitHub)
// și întoarce textul unit.
//
// Regulile:
//   - listele cu ID (pașii, listele de pași, legăturile, contribuțiile, verificările, comentariile) se unesc element cu
//     element, după ID: ce a adăugat fiecare rămâne; ce a scos unul și celălalt n-a atins iese; un element schimbat în
//     ambele locuri ia varianta taskului mai nou;
//   - acțiunile se unesc după cheie și momentul începerii; istoricul se adună, în ordinea timpului;
//   - unitățile care se schimbă împreună rămân întregi: starea (stare, motiv, verificator, rezultat, explicație,
//     blocataDe), părinții (caz, activitate, proiect, livrabil) și responsabilul cu continuarea lui;
//   - orice altă cheie și descrierea: schimbată într-un singur loc, rămâne cum a lăsat-o acela; în ambele, în feluri
//     diferite, rămâne varianta taskului mai nou (la egalitate, cea de pe GitHub), iar cealaltă intră în istoric, cu
//     tipul „suprapunere”;
//   - identitatea (id, tip, crearea) trebuie să fie aceeași; `versiune` trece peste amândouă.
//
// Siguranța: unește doar taskuri pe care le poate rescrie identic, literă cu literă, în forma bibliotecii; strămoșului
// i se cere doar să se citească. Un task editat de mână, cu chei necunoscute sau cu alt ID întoarce null, iar
// sincronizarea păstrează ambele variante. Rezultatul e recitit înainte să fie întors.
const { frontmatter } = require('./yaml');
const { CHEI, PARINTI, LISTE_DE_OBIECTE, ID_TASK, stabil, val, compune: scrie, caleTask } = require('./taskuri');
const inlocuiri = require('./inlocuiri');

const CONTRACT = 'task-v1';
const CU_ID = ['liste', 'pasi', 'legaturi', 'contributii', 'verificari', 'comentarii'];
const UNITATI = { stare: ['stare', 'motiv', 'verificator', 'rezultat', 'explicatie', 'blocataDe'], parinti: PARINTI, responsabil: ['responsabil', 'continua', 'continuaMotiv'] };
const NEUNITE = new Set(['contract', 'id', 'tip', 'versiune', 'actualizata', 'modificataDe', 'amprenta', 'creataDe', 'creataLa', 'creataPrin', 'creare', 'istoric', 'actiuni', ...CU_ID, ...Object.values(UNITATI).flat()]);
const ETICHETE = { stare: 'starea', parinti: 'cazul sau proiectul', responsabil: 'responsabilul', titlu: 'titlul', descriere: 'descrierea', participanti: 'participanții', solicitant: 'solicitantul',
  inceput: 'începutul', ziLucru: 'ziua de lucru', termen: 'termenul', durataMin: 'durata', prioritate: 'prioritatea', fel: 'tipul', criteriu: 'criteriul',
  cerinte: 'cerințele criteriului', cerere: 'intervenția următoare', predare: 'predarea', cos: 'coșul', ordine: 'ordinea', recurenta: 'recurența' };
const PLAFON = { istoric: 300, contributii: 300, verificari: 100, comentarii: 300, actiuni: 50 }; // ca în bibliotecă
const MAX_OCTETI = 512 * 1024;
const MAX_PIERDUT = 300;
const BOM = String.fromCharCode(0xfeff);

const are = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const obiect = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const esteMoment = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) && Number.isFinite(Date.parse(v));
const compune = (date, descriere) => scrie({ ...date, descriere: descriere || '' });

// Textul unui task → { data, descriere } sau null. `canonic`: textul trebuie să fie exact cel scris de bibliotecă,
// cu amprenta bună (strămoșul nu se rescrie, deci lui i se cere doar să se citească).
function citeste(text, { canonic = true } = {}) {
  if (typeof text !== 'string' || Buffer.byteLength(text) > MAX_OCTETI) return null;
  const t = (text.startsWith(BOM) ? text.slice(1) : text).replace(/\r\n/g, '\n');
  let p;
  try { p = frontmatter(t); } catch { return null; }
  const data = p.date;
  if (!obiect(data) || data.tip !== 'task' || data.contract !== CONTRACT) return null;
  if (!Object.keys(data).every((k) => CHEI.includes(k))) return null;
  if (typeof data.id !== 'string' || !ID_TASK.test(data.id)) return null;
  if (typeof data.titlu !== 'string' || !data.titlu.trim() || /[\r\n]/.test(data.titlu)) return null;
  if (!Number.isInteger(data.versiune) || data.versiune < 1 || !esteMoment(data.actualizata)) return null;
  for (const k of LISTE_DE_OBIECTE) {
    if (are(data, k) && data[k] !== null && !(Array.isArray(data[k]) && data[k].every(obiect))) return null;
  }
  for (const k of CU_ID) if (Array.isArray(data[k]) && new Set(data[k].map((x) => x.id)).size !== data[k].length) return null;
  if (Array.isArray(data.istoric) && !data.istoric.every((x) => esteMoment(x.la))) return null;
  const m = /^\s*## Descriere\s*\n([\s\S]*)$/.exec(p.corp || '');
  const descriere = m ? m[1].trim() : String(p.corp || '').trim();
  if (canonic && compune(data, descriere) !== t) return null;
  return { data, descriere };
}

// ---------- Unirea ----------

const semn = (v) => (v === undefined ? 'lipsa' : `v${stabil(v)}`);
function treiCai(baza, a, g) {
  if (semn(a) === semn(g) || semn(a) === semn(baza)) return { v: g, din: 'g' };
  if (semn(g) === semn(baza)) return { v: a, din: 'a' };
  return { conflict: true };
}
function ordine(principala, secundara) {
  const r = [...principala];
  secundara.forEach((k, i) => {
    if (r.includes(k)) return;
    const inainte = secundara.slice(0, i).reverse().find((x) => r.includes(x));
    r.splice(inainte === undefined ? 0 : r.indexOf(inainte) + 1, 0, k);
  });
  return r;
}
const lista = (v) => (Array.isArray(v) ? v : []);

// O listă cu ID: element cu element (lipsa = scos). Un element schimbat în ambele locuri ia varianta taskului mai nou.
function unesteDupaId(baza, a, g, maiNouA) {
  const [mb, ma, mg] = [baza, a, g].map((l) => new Map(lista(l).map((x) => [x.id, x])));
  const r = [];
  for (const id of ordine([...mg.keys()], [...ma.keys()])) {
    const t = treiCai(mb.get(id), ma.get(id), mg.get(id));
    const v = t.conflict ? (maiNouA ? ma.get(id) : mg.get(id)) ?? ma.get(id) ?? mg.get(id) : t.v;
    if (v !== undefined) r.push(v);
  }
  return r;
}
const cheieActiune = (x) => `${x.cheie}\n${typeof x.inceputa === 'string' ? x.inceputa : ''}`;
const timp = (x) => { const t = Date.parse((x && (x.la || x.inceputa)) || ''); return Number.isFinite(t) ? t : 0; };
function unesteActiuni(baza, a, g) {
  const [mb, ma, mg] = [baza, a, g].map((l) => new Map(lista(l).map((x) => [cheieActiune(x), x])));
  if (ma.size !== lista(a).length || mg.size !== lista(g).length) return null;
  const r = [];
  for (const k of ordine([...mg.keys()], [...ma.keys()])) {
    const t = treiCai(mb.get(k), ma.get(k), mg.get(k));
    const v = t.conflict ? (timp(ma.get(k)) > timp(mg.get(k)) ? ma.get(k) : mg.get(k)) : t.v;
    if (v !== undefined) r.push(v);
  }
  return r;
}
// Istoricul: rândurile ambelor variante, fără cele scoase de plafon într-una, în ordinea timpului.
function reuneste(baza, a, g) {
  const [sb, sa, sg] = [baza, a, g].map((l) => new Set(lista(l).map(stabil)));
  const ramane = (x) => { const k = stabil(x); return !(sb.has(k) && (!sa.has(k) || !sg.has(k))); };
  const dinG = lista(g).filter(ramane);
  const dinA = lista(a).filter((x) => !sg.has(stabil(x)) && ramane(x));
  const r = [];
  let i = 0;
  let j = 0;
  while (i < dinG.length && j < dinA.length) r.push(Date.parse(dinG[i].la) <= Date.parse(dinA[j].la) ? dinG[i++] : dinA[j++]);
  return [...r, ...dinG.slice(i), ...dinA.slice(j)];
}

const scurt = (v) => { const t = (typeof v === 'string' ? v : val(v)).replace(/\s+/g, ' ').trim(); return t.length > MAX_PIERDUT ? `${t.slice(0, MAX_PIERDUT)} […]` : t; };
const numeBun = (v) => (typeof v === 'string' && /^[\p{L}\p{N}][\p{L}\p{N} .'’-]{0,59}$/u.test(v) ? v : null);
const refBun = (v) => (typeof v === 'string' && /^[0-9a-f]{7,40}$/.test(v) ? v.slice(0, 12) : null);

// `a` e varianta de aici, `g` cea de pe GitHub, `baza` strămoșul. `cale`: calea taskului în loc (se verifică față de
// id-ul lui). `cine`: { a, g }, numele oamenilor; `oameni`: { a, g }, id-urile lor din `membri.yaml` (pentru rândul
// celui înlocuit); `refs`: { a, g }, commiturile. Întoarce { text, suprapuneri, id, titlu } sau null.
function uneste({ baza, a, g, cale = null, cine = {}, oameni = {}, refs = {} }) {
  const B = citeste(baza, { canonic: false });
  const A = citeste(a);
  const G = citeste(g);
  if (!B || !A || !G) return null;
  const [db, da, dg] = [B.data, A.data, G.data];
  for (const k of ['id', 'tip', 'creataDe', 'creataLa', 'creare']) if (stabil(da[k]) !== stabil(dg[k]) || stabil(da[k]) !== stabil(db[k])) return null;
  const maiNouA = Date.parse(da.actualizata) > Date.parse(dg.actualizata); // la egalitate rămâne varianta de pe GitHub
  const suprapuneri = [];
  const evenimente = [];
  const parte = (peA) => { const n = numeBun(peA ? cine.a : cine.g); return peA ? (n ? `${n}, de aici` : 'de aici') : (n ? `${n}, de pe GitHub` : 'de pe GitHub'); };
  // Rândul e și al celui înlocuit (pachetul 22): `pentru` e omul a cărui schimbare a pierdut, `inlocuitDe` cel a cărui
  // schimbare a rămas; cu ele, rândul apare la „Te așteaptă” în pagina lui și la pornirea sesiunii lui, până îl vede.
  const noteaza = (unde, pierdut) => {
    const ref = refBun(maiNouA ? refs.g : refs.a);
    const valoare = scurt(pierdut);
    evenimente.push({ la: (maiNouA ? da : dg).actualizata, de: 'sistem', tip: 'suprapunere', ce: `Suprapunere la „${unde}”: a rămas varianta mai nouă (${parte(maiNouA)}). Cealaltă (${parte(!maiNouA)}): ${valoare}${ref ? ` Întreagă în Git, la ${ref}.` : ''}`, client: null,
      ...inlocuiri.rand({ camp: unde, valoare, pentru: maiNouA ? oameni.g : oameni.a, inlocuitDe: maiNouA ? oameni.a : oameni.g }) });
    suprapuneri.push({ unde, pierde: maiNouA ? 'github' : 'aici' });
  };
  const unitate = (chei, x) => Object.fromEntries(chei.map((k) => [k, x[k] === undefined ? null : x[k]]));

  const d = { ...(maiNouA ? da : dg) };
  d.versiune = Math.max(da.versiune, dg.versiune) + 1;
  for (const [nume, chei] of Object.entries(UNITATI)) {
    const t = treiCai(unitate(chei, db), unitate(chei, da), unitate(chei, dg));
    const v = t.conflict ? unitate(chei, maiNouA ? da : dg) : t.v;
    if (t.conflict) noteaza(ETICHETE[nume], Object.values(unitate(chei, maiNouA ? dg : da)).filter((x) => x !== null).map((x) => (typeof x === 'string' ? x : val(x))).join(', '));
    Object.assign(d, v);
  }
  for (const k of CHEI) {
    if (NEUNITE.has(k)) continue;
    const t = treiCai(db[k], da[k], dg[k]);
    if (t.conflict) noteaza(ETICHETE[k] || k, maiNouA ? dg[k] : da[k]);
    d[k] = t.conflict ? (maiNouA ? da[k] : dg[k]) : (t.v === undefined ? null : t.v);
  }
  for (const k of CU_ID) d[k] = unesteDupaId(db[k], da[k], dg[k], maiNouA);
  const act = unesteActiuni(db.actiuni, da.actiuni, dg.actiuni);
  if (!act) return null;
  d.actiuni = act.slice(-PLAFON.actiuni);
  // Descrierea, ca orice cheie.
  const td = treiCai(B.descriere, A.descriere, G.descriere);
  if (td.conflict) noteaza(ETICHETE.descriere, maiNouA ? G.descriere : A.descriere);
  const descriere = td.conflict ? (maiNouA ? A.descriere : G.descriere) : td.v;
  d.istoric = [...reuneste(db.istoric, da.istoric, dg.istoric), ...evenimente].slice(-PLAFON.istoric);
  for (const [k, max] of Object.entries(PLAFON)) if (Array.isArray(d[k])) d[k] = d[k].slice(-max);
  if (typeof d.titlu !== 'string' || !d.titlu.trim()) return null;
  if (cale !== null && cale !== caleTask(d.id)) return null;

  const text = compune(d, descriere);
  const verificat = citeste(text);
  if (!verificat || verificat.descriere !== (descriere || '').trim()) return null;
  return { text, suprapuneri, id: d.id, titlu: d.titlu };
}

module.exports = { uneste, citeste, compune };
