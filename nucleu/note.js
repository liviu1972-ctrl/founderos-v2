'use strict';
// Nota din memoria unui agent (docs/memoria-agentilor.md §4): un rând, cu formă fixă.
//
//   - 2026-11-22 · rezumatul serii · verificat în sursă: Textul notei. `n-7k2a ×3 2026-11-30 · până la 2027-01-01`
//
// data · sursa · proveniența: textul, apoi coada, doar a programului: numele (`n-…`), de câte ori a fost întărită și
// când ultima oară, apoi, după caz, bucățile `până la <data>`, `înlocuiește n-…`, `carte: <carte>#<titlu>`,
// `de reverificat`. O bucată pe care programul n-o știe se păstrează la rescriere.
// Citirea e îngăduitoare: proveniența se recunoaște fără să conteze majusculele și diacriticele („Dedus de model”,
// „verificat in sursa”). Scrierea e doar a programului și e strictă: textul pe un rând, în forma NFKC, cu caracterele
// ascunse făcute vizibile, cel mult 240 de caractere; peste, nota se respinge cu motivul, nu se taie.
// Din v1 (`tools/lib/caiete-om.js`) vin, pe funcție, `textFinal` (textul pe un rând, NFKC, fără separatoare ascunse)
// și `scurt` (rândul scurtat pentru context, cu caracterele ascunse vizibile).

const crypto = require('crypto');
const inv = require('./invizibile');
const { MARGINI } = require('./trepte');

const MAX_TEXT = MARGINI.nota;
const MAX_SURSA = MARGINI.sursa;

// Proveniențele, în forma canonică (cea scrisă). Cheile sunt numele scurte pe care le folosește programul.
const PROVENIENTE = { om: 'spus de om', sursa: 'verificat în sursă', dedus: 'dedus de model' };

const fara = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const DUPA_FORMA = new Map(Object.entries(PROVENIENTE).map(([k, v]) => [fara(v), k]));

// Proveniența, din orice scriere („Dedus de model”, „verificat in sursa”, „om”) → cheia ei (`om`, `sursa`, `dedus`),
// sau null.
function cheiaProvenientei(v) {
  const f = fara(v);
  if (Object.hasOwn(PROVENIENTE, f)) return f;
  return DUPA_FORMA.get(f) || null;
}
const provenienta = (v) => { const k = cheiaProvenientei(v); return k ? PROVENIENTE[k] : null; };

// O zi reală, AAAA-LL-ZZ.
function eData(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ''));
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]);
}

// ---------- Textul, din v1 ----------

// Separatoarele de rând și de paragraf din Unicode (U+2028, U+2029): ar rupe rândul fără să se vadă.
const SEPARATOARE = [String.fromCharCode(0x2028), String.fromCharCode(0x2029)];

// Textul pe un rând (v1 `textFinal`): forma NFKC (literele „late” devin obișnuite), separatoarele și sfârșiturile de
// rând devin spații, spațiile strânse. Față de v1 rămân marcajele caietelor v1 („[generală]”, „Ce fac:”), care nu
// există aici, și scoaterea sublinierilor (`**`, `__`): o notă rescrisă trebuie să se citească la fel ca înainte, iar
// `__` e și în nume de fișiere sau de unelte; în rândul unei liste, sublinierea nu face nimic.
function textFinal(t) {
  let s = String(t == null ? '' : t);
  for (const x of SEPARATOARE) s = s.split(x).join(' ');
  return s.normalize('NFKC').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
}

// Caracterele ascunse, făcute vizibile (⟦U+200B⟧); originalul nu se schimbă.
function vizibil(t) {
  const g = inv.gaseste(t);
  return g.length ? inv.marcheaza(t, g) : t;
}

// Textul pe care îl scrie programul: pe un rând, NFKC, cu ascunsele vizibile. Lungimea se măsoară pe el.
const textScris = (t) => vizibil(textFinal(t));

// Rândul scurtat pentru context (v1 `scurt`): întâi se scurtează, apoi ascunsele devin vizibile, ca un marcaj să nu fie
// tăiat la jumătate.
function scurt(t, max = MAX_TEXT) {
  let s = textFinal(t);
  if (s.length > max) s = `${s.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
  return vizibil(s);
}

// ---------- Numele ----------

const ALFABET = '0123456789abcdefghijklmnopqrstuvwxyz';
const NUME = /^n-[a-z0-9]{4,16}$/;

// Amprenta unei note: data și textul normalizat (fără diacritice, litere mici, spațiile strânse). Aceeași notă scrisă
// cu altă majusculă sau fără diacritice are aceeași amprentă.
const amprenta = (data, text) => crypto.createHash('sha256').update(`${data}\n${fara(textFinal(text))}`).digest();

// Numele notei: `n-` + 4 caractere din amprentă; dacă e deja luat (`ocupate`, un Set de nume), se lungește câte un
// caracter. Aceeași notă dă același nume: dacă o notă e „aceeași” cu una existentă se hotărăște înainte, după amprentă.
function nume(data, text, ocupate = new Set()) {
  const h = amprenta(data, text);
  for (let n = 4; n <= 16; n++) {
    const x = `n-${Array.from(h.subarray(0, n), (b) => ALFABET[b % ALFABET.length]).join('')}`;
    if (!ocupate.has(x)) return x;
  }
  throw new Error('Nu se mai poate face un nume liber pentru notă.');
}

// ---------- Citirea ----------

// - data · sursa · proveniența: text   (sursa poate avea „ · ” în ea; proveniența e ultima bucată dinaintea primului „:”)
const RAND = /^- (\d{4}-\d{2}-\d{2}) · (.+?) · ([^:·`]+?): (.*?)\s*$/;
// Coada: ultimul `…` de la capătul rândului, care începe cu numele notei.
const COADA = /^(.*?)\s*`(n-[a-z0-9]{4,16})((?:[^`])*)`$/;

function bucatileCozii(rest) {
  const o = { intariri: null, ultima: null, panaLa: null, inlocuieste: [], carti: [], deReverificat: false, alte: [] };
  const parti = String(rest).split(' · ');
  const cap = parti.shift().trim();
  const m = /^(?:×(\d+))?\s*(\d{4}-\d{2}-\d{2})?$/.exec(cap);
  if (m) {
    if (m[1]) o.intariri = Number(m[1]);
    if (m[2] && eData(m[2])) o.ultima = m[2];
    else if (m[2]) o.alte.push(m[2]);
  } else if (cap) o.alte.push(cap);
  for (const p0 of parti) {
    const p = p0.trim();
    if (!p) continue;
    const f = fara(p);
    let x;
    if ((x = /^pana la (\d{4}-\d{2}-\d{2})$/.exec(f)) && eData(x[1]) && !o.panaLa) o.panaLa = x[1];
    else if ((x = /^inlocuieste ((?:n-[a-z0-9]{4,16})(?:\s*,\s*n-[a-z0-9]{4,16})*)$/.exec(f))) o.inlocuieste.push(...x[1].split(/\s*,\s*/));
    else if (/^carte:\s*\S/.test(f)) o.carti.push(p.replace(/^carte:\s*/i, ''));
    else if (f === 'de reverificat') o.deReverificat = true;
    else o.alte.push(p);
  }
  return o;
}

// Un rând → nota, sau null dacă rândul nu e o notă (un titlu, un text, o notă fără proveniență cunoscută).
// `coada: false`: coada nu se ia în seamă (ca la notele zilei, scrise de agent: coada o pune doar programul).
// Nota: { data, sursa, provenienta, text, nume, intariri, ultima, panaLa, inlocuieste, carti, deReverificat, alte, coada }.
// Fără coadă: nume null, întărită o dată, ultima oară la data notei.
function citesteRand(rand, { coada = true } = {}) {
  const m = RAND.exec(String(rand == null ? '' : rand).replace(/\r$/, ''));
  if (!m || !eData(m[1])) return null;
  const prov = provenienta(m[3]);
  if (!prov) return null;
  let text = m[4];
  let b = null;
  let numele = null;
  const c = COADA.exec(text);
  if (c) {
    text = c[1];
    if (coada) { numele = c[2]; b = bucatileCozii(c[3]); }
  }
  if (!text.trim()) return null;
  b = b || bucatileCozii('');
  return {
    data: m[1], sursa: m[2].trim(), provenienta: prov, text: text.trim(),
    nume: numele, intariri: b.intariri || 1, ultima: b.ultima || m[1],
    panaLa: b.panaLa, inlocuieste: b.inlocuieste, carti: b.carti, deReverificat: b.deReverificat, alte: b.alte,
    coada: !!numele,
  };
}

// Toate notele dintr-un text, cu rândul fiecăreia (de la 0).
function citesteText(text, optiuni) {
  const out = [];
  String(text == null ? '' : text).split(/\r?\n/).forEach((r, i) => { const n = citesteRand(r, optiuni); if (n) out.push({ ...n, rand: i }); });
  return out;
}

// ---------- Scrierea, doar a programului ----------

// Ce e greșit într-o notă, înainte de scriere: o listă de motive, goală când nota se poate scrie.
// Se verifică forma de după normalizare, adică exact ce s-ar scrie.
function probleme(n) {
  const pb = [];
  if (!n || typeof n !== 'object') return ['nota lipsește'];
  if (!eData(n.data)) pb.push(`data „${n.data || ''}” nu e o zi (AAAA-LL-ZZ)`);
  const sursa = sursaScrisa(n.sursa);
  if (!sursa) pb.push('sursa lipsește');
  if (sursa.length > MAX_SURSA) pb.push(`sursa are ${sursa.length} de caractere, peste ${MAX_SURSA}`);
  if (!provenienta(n.provenienta)) pb.push(`proveniența „${n.provenienta || ''}” nu e una din: ${Object.values(PROVENIENTE).join(', ')}`);
  const text = textScris(n.text);
  if (!text) pb.push('textul lipsește');
  if (text.length > MAX_TEXT) pb.push(`textul are ${text.length} de caractere, peste ${MAX_TEXT}: o notă e un singur lucru; nu se taie`);
  if (/`n-[a-z0-9]+[^`]*`$/.test(text)) pb.push('textul se termină ca o coadă (`n-…`), deci n-ar mai putea fi citit');
  if (n.nume != null && !NUME.test(String(n.nume))) pb.push(`numele „${n.nume}” nu e de forma n-xxxx`);
  if (n.intariri != null && !(Number.isInteger(n.intariri) && n.intariri >= 1)) pb.push(`întăririle („${n.intariri}”) sunt un număr întreg, de la 1`);
  if (n.ultima != null && !eData(n.ultima)) pb.push(`data ultimei întăriri („${n.ultima}”) nu e o zi`);
  if (n.panaLa != null && !eData(n.panaLa)) pb.push(`„până la” („${n.panaLa}”) nu e o zi`);
  for (const x of n.inlocuieste || []) if (!NUME.test(String(x))) pb.push(`„înlocuiește ${x}”: nu e numele unei note`);
  for (const x of n.carti || []) if (!/^[^#`·]+#[^`]+$/.test(textFinal(x)) || / · /.test(x)) pb.push(`„carte: ${x}”: forma e <carte>#<titlu>`);
  for (const x of n.alte || []) if (/`| · /.test(String(x))) pb.push(`bucata „${x}” din coadă are „\`” sau „ · ”`);
  return pb;
}

// Sursa, pe un rând: fără „ · ” (desparte bucățile notei) și fără „`” (închide coada).
function sursaScrisa(s) {
  return textScris(s).replace(/`/g, "'").split(' · ').join(', ').replace(/\s{2,}/g, ' ').trim();
}

// Rândul unei note. Coada se scrie doar când nota are nume (o pune programul, la somn). Aruncă o eroare cu motivele
// (`e.probleme`) când nota nu se poate scrie.
function scrieRand(n) {
  const pb = probleme(n);
  if (pb.length) throw Object.assign(new Error(`Nota nu se poate scrie: ${pb.join('; ')}.`), { cod: 'nota', probleme: pb });
  let r = `- ${n.data} · ${sursaScrisa(n.sursa)} · ${provenienta(n.provenienta)}: ${textScris(n.text)}`;
  if (n.nume) {
    const bucati = [];
    if (n.panaLa) bucati.push(`până la ${n.panaLa}`);
    const inl = [...new Set(n.inlocuieste || [])];
    if (inl.length) bucati.push(`înlocuiește ${inl.join(', ')}`);
    for (const x of n.carti || []) bucati.push(`carte: ${textFinal(x)}`);
    if (n.deReverificat) bucati.push('de reverificat');
    for (const x of n.alte || []) bucati.push(String(x).trim());
    r += ` \`${n.nume} ×${n.intariri || 1} ${n.ultima || n.data}${bucati.length ? ` · ${bucati.join(' · ')}` : ''}\``;
  }
  return r;
}

// Nota pregătită de program dintr-o notă nouă (a zilei sau a unui candidat): cu nume și coada de început.
function cuNume(n, ocupate = new Set()) {
  return { ...n, nume: n.nume || nume(n.data, n.text, ocupate), intariri: n.intariri || 1, ultima: n.ultima || n.data };
}

// Rândurile pentru context: textul fiecărei note, scurtat (v1 `scurt`), fără dubluri (fără să conteze majusculele),
// cele mai întărite întâi, apoi cele mai noi; cel mult `randuri` rânduri și `caractere` caractere.
function pentruContext(note, { randuri = Infinity, caractere = Infinity } = {}) {
  const ordonate = [...note].sort((a, b) => (b.intariri || 1) - (a.intariri || 1) || String(b.ultima || b.data).localeCompare(String(a.ultima || a.data)));
  const out = [];
  const vazute = new Set();
  let total = 0;
  for (const n of ordonate) {
    const s = scurt(n.text);
    const k = fara(s);
    if (!s || vazute.has(k)) continue;
    if (out.length >= randuri || total + s.length + 1 > caractere) break;
    vazute.add(k);
    out.push(s);
    total += s.length + 1;
  }
  return out;
}

module.exports = {
  PROVENIENTE, MAX_TEXT, MAX_SURSA, NUME,
  cheiaProvenientei, provenienta, eData, textFinal, textScris, scurt, vizibil, amprenta, nume, cuNume,
  citesteRand, citesteText, probleme, scrieRand, pentruContext, fara,
};
