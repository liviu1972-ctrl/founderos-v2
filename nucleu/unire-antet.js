'use strict';
// Unirea a două variante ale unui proiect, livrabil sau ale unei observații (pachetul 22), cu regulile unirii
// taskurilor (`unire-taskuri.js`): fiecare cheie a antetului și textul de sub antet se unesc pe trei căi (strămoșul,
// varianta de aici, cea de pe GitHub). Schimbată într-un singur loc, cheia rămâne cum a lăsat-o acela; în ambele, în
// feluri diferite, rămâne varianta elementului mai nou (la egalitate, cea de pe GitHub), iar celui înlocuit i se scrie
// un rând în lista `inlocuiri` din antet (`inlocuiri.js`). Starea cu închiderea ei rămâne întreagă, ca la taskuri.
// `versiune` trece peste amândouă. Nu citește și nu scrie fișiere; un text pe care nu-l recunoaște întoarce null, iar
// sincronizarea păstrează atunci ambele variante, ca înainte.
const { frontmatter } = require('./yaml');
const antet = require('./antet');
const inlocuiri = require('./inlocuiri');

const TIPURI = ['proiect', 'livrabil', 'observatie'];
// Ce se schimbă împreună, pe tip.
const UNITATI = {
  proiect: { stare: ['stare', 'inchis_la', 'decizie', 'inchis_de'] },
  livrabil: {},
  observatie: { stare: ['stare', 'urmare', 'alegere', 'legatura', 'sesiune_jurnal', 'sedinta', 'analizata_de', 'analizata_la', 'de_discutat_de', 'de_discutat_la', 'inchisa_de', 'inchisa_la'] },
};
// Listele la care doi oameni doar adaugă (memoria organizației, P1): se unesc rând cu rând, fără dubluri, în ordinea
// în care au apărut; nimic nu se pierde când doi adaugă deodată la aceeași observație.
const ADAUGATE = { observatie: ['vorbe', 'alegeri', 'adaugari'] };
const NEUNITE = new Set(['tip', 'id', 'versiune', 'creat_de', 'creat_la', 'modificat_de', 'modificat_la', 'inlocuiri', 'de', 'la']);
const ETICHETE = { stare: 'starea', titlu: 'titlul', responsabil: 'responsabilul', termen: 'termenul', etapa: 'etapa', strategie: 'strategia', divizie: 'divizia',
  inceput: 'începutul', conditii_finalizare: 'condițiile de finalizare', criterii_acceptare: 'criteriile de acceptare', etape: 'etapele', despre: 'despre ce e', fel: 'felul', text: 'textul' };
const MAX_OCTETI = 512 * 1024;
const MAX_PIERDUT = 300;
const BOM = String.fromCharCode(0xfeff);
const eHarta = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const esteMoment = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) && Number.isFinite(Date.parse(v));

function stabil(v) {
  if (Array.isArray(v)) return `[${v.map(stabil).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stabil(v[k])}`).join(',')}}`;
  return JSON.stringify(v === undefined ? null : v);
}
const semn = (v) => (v === undefined ? 'lipsa' : `v${stabil(v)}`);
function treiCai(baza, a, g) {
  if (semn(a) === semn(g) || semn(a) === semn(baza)) return { v: g };
  if (semn(g) === semn(baza)) return { v: a };
  return { conflict: true };
}

function citeste(text) {
  if (typeof text !== 'string' || Buffer.byteLength(text) > MAX_OCTETI) return null;
  const t = (text.startsWith(BOM) ? text.slice(1) : text).replace(/\r\n/g, '\n');
  let p;
  try { p = frontmatter(t); } catch { return null; }
  if (!eHarta(p.date) || !TIPURI.includes(p.date.tip)) return null;
  return { date: p.date, corp: String(p.corp || '').replace(/^(?:[ \t]*\n)+/, '').replace(/\s+$/, '') };
}

// Momentul ultimei schimbări: cel mai nou dintre câmpurile „…_la” și „la” (o observație nu are „modificat_la”).
const ultima = (d) => Math.max(0, ...Object.entries(d).filter(([k, v]) => (k === 'la' || k.endsWith('_la')) && esteMoment(v)).map(([, v]) => Date.parse(v)));
const scurt = (v) => { const t = (typeof v === 'string' ? v : v == null ? '' : antet.val(v)).replace(/\s+/g, ' ').trim(); return t.length > MAX_PIERDUT ? `${t.slice(0, MAX_PIERDUT)} […]` : t; };

// Lista `inlocuiri`: rând cu rând, după id; un rând văzut într-o parte rămâne văzut.
function unesteInlocuiri(b, a, g) {
  const m = (l) => new Map((Array.isArray(l) ? l : []).filter(eHarta).map((x) => [x.id, x]));
  const [mb, ma, mg] = [m(b), m(a), m(g)];
  const r = [];
  for (const id of [...new Set([...mg.keys(), ...ma.keys()])]) {
    const t = treiCai(mb.get(id), ma.get(id), mg.get(id));
    const v = t.conflict ? ([ma.get(id), mg.get(id)].find((x) => x && x.vazuta) || mg.get(id)) : t.v;
    if (v !== undefined) r.push(v);
  }
  return r.sort((x, y) => String(x.la).localeCompare(String(y.la)));
}

// `baza`, `a` (aici), `g` (GitHub): textele. `oameni`: { a, g }, id-urile oamenilor. Întoarce { text, suprapuneri } sau null.
function uneste({ baza, a, g, oameni = {} }) {
  const B = citeste(baza);
  const A = citeste(a);
  const G = citeste(g);
  if (!B || !A || !G) return null;
  const [db, da, dg] = [B.date, A.date, G.date];
  for (const k of ['tip', 'id']) if (stabil(da[k]) !== stabil(dg[k]) || stabil(da[k]) !== stabil(db[k])) return null;
  const maiNouA = ultima(da) > ultima(dg);
  const nou = maiNouA ? da : dg;
  const la = new Date(Math.max(ultima(da), ultima(dg)) || Date.now()).toISOString().replace(/\.\d{3}Z$/, 'Z');
  const suprapuneri = [];
  const randuri = [];
  const noteaza = (camp, pierdut) => {
    const x = inlocuiri.rand({ camp, valoare: scurt(pierdut), pentru: maiNouA ? oameni.g : oameni.a, inlocuitDe: maiNouA ? oameni.a : oameni.g });
    randuri.push({ id: x.inlocuire, la, camp: x.camp, valoare: x.valoare, pentru: x.pentru, inlocuitDe: x.inlocuitDe, vazuta: null });
    suprapuneri.push({ unde: camp, pierde: maiNouA ? 'github' : 'aici' });
  };
  const d = {};
  const ordinea = [...Object.keys(nou), ...Object.keys(maiNouA ? dg : da).filter((k) => !(k in nou))];
  for (const k of ordinea) d[k] = nou[k];
  const unitati = UNITATI[da.tip];
  const inUnitate = new Set(Object.values(unitati).flat());
  for (const [nume, chei] of Object.entries(unitati)) {
    const u = (x) => Object.fromEntries(chei.map((k) => [k, x[k] === undefined ? null : x[k]]));
    const t = treiCai(u(db), u(da), u(dg));
    // valoarea pierdută, pentru om: fără cine și când (`…_de`, `…_la`), care sunt ale programului
    if (t.conflict) noteaza(ETICHETE[nume] || nume, Object.entries(u(maiNouA ? dg : da)).filter(([k, x]) => x !== null && !/_(de|la)$/.test(k)).map(([, x]) => (typeof x === 'string' ? x : antet.val(x))).join(', '));
    const v = t.conflict ? u(nou) : t.v;
    for (const k of chei) { if (v[k] === null && !(k in da) && !(k in dg)) delete d[k]; else d[k] = v[k]; }
  }
  const adaugate = new Set(ADAUGATE[da.tip] || []);
  for (const k of ordinea) {
    if (NEUNITE.has(k) || inUnitate.has(k)) continue;
    if (adaugate.has(k)) {
      const l = (x) => (Array.isArray(x) ? x : []);
      const vazute = new Set();
      const v = [...l(db[k]), ...l(dg[k]), ...l(da[k])].filter((x) => { const s = stabil(x); if (vazute.has(s)) return false; vazute.add(s); return true; });
      if (v.length) d[k] = v; else delete d[k];
      continue;
    }
    const t = treiCai(db[k], da[k], dg[k]);
    if (t.conflict) noteaza(ETICHETE[k] || k, maiNouA ? dg[k] : da[k]);
    const v = t.conflict ? nou[k] : t.v;
    if (v === undefined) delete d[k]; else d[k] = v;
  }
  const tc = treiCai(B.corp, A.corp, G.corp);
  // la o observație, două constatări adăugate deodată la sfârșitul textului (`adaugaLa`) se păstrează amândouă
  const doarAdaugat = da.tip === 'observatie' && tc.conflict && A.corp.startsWith(B.corp) && G.corp.startsWith(B.corp);
  if (tc.conflict && !doarAdaugat) noteaza(ETICHETE.text, maiNouA ? G.corp : A.corp);
  const corp = doarAdaugat ? `${G.corp}${A.corp.slice(B.corp.length)}` : tc.conflict ? (maiNouA ? A.corp : G.corp) : tc.v;
  const vb = (x) => (Number.isInteger(x.versiune) ? x.versiune : 1);
  d.versiune = Math.max(vb(da), vb(dg)) + 1;
  const lista = [...unesteInlocuiri(db.inlocuiri, da.inlocuiri, dg.inlocuiri), ...randuri];
  if (lista.length) d.inlocuiri = lista; else delete d.inlocuiri;
  let text;
  try { text = antet.compune(d, corp, { ordine: Object.keys(d) }); } catch { return null; }
  const verificat = citeste(text);
  if (!verificat || stabil(verificat.date) !== stabil(d) || verificat.corp !== String(corp || '').replace(/^(?:[ \t]*\n)+/, '').replace(/\s+$/, '')) return null;
  // titlul, pentru raportul de pornire; observația n-are titlu: începutul textului ei, ca în contract
  const inceput = String(corp || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  return { text, suprapuneri, titlu: String(d.titlu || inceput || d.id || '') };
}

module.exports = { uneste };
