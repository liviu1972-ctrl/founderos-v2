'use strict';
// „Țin de <organizație>” (docs/memoria-organizatiei.md §3; §14, scenariul 5): un fapt despre o organizație a omului,
// aflat într-o discuție din locul lui personal, rămâne personal până îl duce omul. Somnul omului îl pune într-o listă a
// programului, în locul personal, `memorie/tin-de.md`; nimic nu trece singur. Omul alege, la fiecare sau la toate:
//   du       textul notei, nu conversația, ajunge în `cunoastere/notele-zilei.md` al organizației, cu omul în sursă și
//            proveniența păstrată; somnul organizației îl așază pe pagina subiectului. Scrierea se comite și se
//            sincronizează pe drumul obișnuit al programului.
//   inchide  rămâne personal și nu mai e arătat.
// Ce n-a primit răspuns nu se mai arată rând cu rând: cele din zilele trecute fac un singur rând adunat. Nimic de aici
// nu face taskuri (principiul 8).
//
// Forma unui rând, nota din documentul agenților (`note.js`), cu bucățile programului în coadă:
//   - 2026-11-23 · discuția „Planul săptămânii” · spus de om: Editura Nord plătește la 45 de zile. `n-ab12 ×1 2026-11-23 · ține de delta · nehotărât · aflat 2026-11-24 · conversația memorie/conversatii/2026/11/2026-11-23-plan.md`
// Starea: `nehotărât`, `dus <zi>` sau `închis <zi>`; `aflat <zi>` e ziua somnului care l-a pus.
//
//   citeste(personal)                         toate, cu starea: [{ nume, text, sursa, provenienta, data, organizatie, stare, cand, aflat, conversatia }]
//   adauga(personal, { nota, organizatie, aflat, conversatia })     → { nou }
//   lista(personal, { deLa, organizatie })   cele nehotărâte, pe organizație: noi (aflate de la `deLa`, implicit azi)
//                                             rând cu rând, cele din zilele trecute adunate într-un singur rând
//   du(personal, { nume | toate, organizatie, din, azi, deLa })      → { ce, alese, sarite, organizatii }
//   inchide(personal, { … la fel })

const fs = require('fs');
const path = require('path');
const { cale, ziLocala } = require('./structura');
const note = require('./note');
const K = require('./cunoastere');
const S = require('./sursa-somnului');
const D = require('./somn-asezare');

// Semnul din sursa unei note a zilei din organizație adusă de om din locul lui personal: „<Nume>, adus din locul
// personal, …”. Somnul organizației îi păstrează proveniența (vorbele au fost găsite de somnul omului, în discuția lui).
const ADUS = 'adus din locul personal';
const eAdus = (sursa) => /^[^,]+, adus din locul personal(?:,|$)/.test(String(sursa || ''));

const CAP = [
  '# Țin de organizațiile tale',
  '',
  'Ce a aflat somnul despre organizațiile tale în discuțiile din locul tău personal. Rămâne al tău până alegi, la fiecare sau la toate: „du-l în <organizație>” duce acolo doar textul notei, nu discuția; „închide” îl lasă doar al tău. Scris de program.',
  '',
];

const eroare = (cod, mesaj) => Object.assign(new Error(mesaj), { cod });
const abs = (personal) => path.join(personal, cale.tinDe());

// Bucățile programului din coada unui rând.
function bucati(alte) {
  const o = { organizatie: null, stare: null, cand: null, aflat: null, conversatia: null, rest: [] };
  for (const p of alte || []) {
    const f = note.fara(p);
    let m;
    if ((m = /^tine de ([a-z0-9][a-z0-9-]{0,63})$/.exec(f))) o.organizatie = m[1];
    else if (f === 'nehotarat') o.stare = 'nehotarat';
    else if ((m = /^(dus|inchis) (\d{4}-\d{2}-\d{2})$/.exec(f))) { o.stare = m[1]; o.cand = m[2]; }
    else if ((m = /^aflat (\d{4}-\d{2}-\d{2})$/.exec(f))) o.aflat = m[1];
    else if (/^conversatia \S/.test(f)) o.conversatia = String(p).trim().replace(/^\S+\s+/, '');
    else o.rest.push(p);
  }
  return o;
}

const textStare = (stare, zi) => (stare === 'dus' ? `dus ${zi}` : stare === 'inchis' ? `închis ${zi}` : 'nehotărât');
const alteDin = (x) => [`ține de ${x.organizatie}`, textStare(x.stare, x.cand), `aflat ${x.aflat}`, ...(x.conversatia ? [`conversația ${x.conversatia}`] : []), ...(x.rest || [])];

function citeste(personal) {
  const doc = D.citesteFisier(abs(personal));
  return doc.note.map(({ rand: _r, ...n }) => {
    const b = bucati(n.alte);
    if (!b.organizatie) return null;
    return {
      nume: n.nume, text: n.text, sursa: n.sursa, provenienta: n.provenienta, data: n.data,
      organizatie: b.organizatie, stare: b.stare || 'nehotarat', cand: b.cand, aflat: b.aflat || n.data, conversatia: b.conversatia,
      nota: { ...n, alte: b.rest },
    };
  }).filter(Boolean);
}

const scrie = (personal, x) => D.scrieNotaInFisier(abs(personal), { ...x.nota, alte: alteDin(x) }, { cap: CAP });

// Un lucru nou, nehotărât. Același nume (aceeași zi și același text) nu se pune a doua oară, în orice stare ar fi.
function adauga(personal, { nota, organizatie, aflat = ziLocala(), conversatia = null }) {
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(String(organizatie || ''))) throw eroare('validare', `„${organizatie}” nu e id-ul unei organizații.`);
  if (!nota || !nota.nume) throw eroare('validare', 'Nota nu are nume: o pune programul, cu `note.cuNume`.');
  if (citeste(personal).some((x) => x.nume === nota.nume)) return { nou: false };
  const conv = conversatia && !/`| · /.test(conversatia) ? conversatia : null;
  scrie(personal, { nota, organizatie, stare: 'nehotarat', aflat, conversatia: conv, rest: nota.alte || [] });
  return { nou: true };
}

// Rândul adunat al celor din zilele trecute.
function randAdunat(n, numeOrg) {
  if (n === 1) return `Un lucru ține de ${numeOrg}, nehotărât`;
  return `${n}${n >= 20 ? ' de' : ''} lucruri țin de ${numeOrg}, nehotărâte`;
}

const deAratat = (x) => ({ nume: x.nume, text: x.text, sursa: x.sursa, provenienta: x.provenienta, data: x.data, aflat: x.aflat, conversatia: x.conversatia });

// Cele nehotărâte, pe organizație, în ordinea organizațiilor de pe calculator (cele care nu mai sunt aici, la urmă).
// → { organizatii: [{ id, nume, peCalculator, noi, vechi, adunat }], nehotarate }
function lista(personal, { deLa = ziLocala(), organizatie = null } = {}) {
  const orgs = S.organizatiileOmului(personal);
  const nehot = citeste(personal).filter((x) => x.stare === 'nehotarat' && (!organizatie || x.organizatie === organizatie));
  const ids = [...new Set([...orgs.map((o) => o.id), ...nehot.map((x) => x.organizatie)])].filter((id) => nehot.some((x) => x.organizatie === id));
  const out = ids.map((id) => {
    const o = orgs.find((x) => x.id === id);
    const nume = o ? o.nume : id;
    const ale = nehot.filter((x) => x.organizatie === id);
    const noi = ale.filter((x) => String(x.aflat) >= deLa).map(deAratat);
    const vechi = ale.filter((x) => String(x.aflat) < deLa).map(deAratat);
    return { id, nume, peCalculator: Boolean(o), noi, vechi, adunat: vechi.length ? randAdunat(vechi.length, nume) : null };
  });
  return { organizatii: out, nehotarate: nehot.length };
}

// Textul listei, pentru asistent și pentru mesajul de dimineață.
function text(l) {
  if (!l.organizatii.length) return 'Nimic nu ține de organizațiile tale, nehotărât.';
  const b = [];
  for (const o of l.organizatii) {
    b.push(`Țin de ${o.nume}:`);
    for (const x of o.noi) b.push(`- \`${x.nume}\` ${x.text} (${x.provenienta}; ${x.sursa}; ${x.data})`);
    if (o.adunat) b.push(`- ${o.adunat} (din zilele trecute; nu se mai arată rând cu rând: \`${o.vechi.map((x) => x.nume).join('`, `')}\`)`);
    b.push(`Alegi, la fiecare sau la toate: „du-l în ${o.nume}” (duce acolo doar textul notei) sau „închide” (rămâne doar al tău).`, '');
  }
  return b.join('\n').trim();
}

// Rândul din notele zilei ale organizației: textul notei, cu omul în sursă și proveniența păstrată; fără coadă (coada
// o pune somnul organizației).
function randOrganizatie(x, membru) {
  const sursa = note.scurt(`${membru.nume}, ${ADUS}, ${x.sursa}`, note.MAX_SURSA);
  return note.scrieRand({ data: x.data, sursa, provenienta: x.provenienta, text: x.text });
}

function scrieInZileiOrganizatiei(org, randuri) {
  const p = path.join(org.loc, K.ZILEI);
  let t = null;
  try { t = fs.readFileSync(p, 'utf8'); } catch { t = `${K.RADACINA.cap('zilei').join('\n')}\n`; }
  const noi = randuri.filter((r) => !t.split(/\r?\n/).includes(r));
  if (!noi.length) return 0;
  const eol = t.includes('\r\n') ? '\r\n' : '\n';
  const baza = t.replace(/\s*$/, '');
  // după un rând de listă, rândurile noi continuă lista; după text (antetul), vin după un rând gol
  const gol = baza.split(/\r?\n/).pop().startsWith('- ') ? '' : eol;
  const text = `${baza}${eol}${gol}${noi.join(eol)}${eol}`;
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const tmp = `${p}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, p);
  return noi.length;
}

// Commitul și sincronizarea, pe drumul obișnuit al programului: se comite doar fișierul scris, apoi se trimite. Un loc
// fără Git sau o rețea căzută nu strică scrierea, care e deja pe disc: pleacă la salvarea următoare.
function salveaza(loc, mesaj, cai, { om = null, sincronizeaza = false } = {}) {
  const S2 = require('./sincronizare');
  const r = { salvat: false, sincronizare: null };
  try { r.salvat = S2.salveazaCai(loc, mesaj, cai); } catch (e) { r.eroare = e.message; }
  if (sincronizeaza) { try { r.sincronizare = S2.sincronizeaza(loc, { om: om || 'necunoscut', cuSalvare: false }).rezultat; } catch (e) { r.sincronizare = 'eroare'; r.eroare = e.message; } }
  return r;
}

// Alegerea omului: `du` sau `inchide`, pentru lucrurile numite (`nume`: unul sau o listă) sau pentru toate cele
// nehotărâte (`toate`), după caz ale unei organizații și doar cele noi sau doar cele din zilele trecute (`din`).
function alege(personal, ce, { nume = [], toate = false, organizatie = null, din = null, azi = ziLocala(), deLa = null, salvare = true } = {}) {
  if (!['du', 'inchide'].includes(ce)) throw eroare('validare', `„${ce}”: alegerea e „du” sau „inchide”.`);
  if (din && !['noi', 'vechi'].includes(din)) throw eroare('validare', `„${din}”: cu „din” se aleg „noi” sau „vechi”.`);
  const prag = deLa || azi;
  const toti = citeste(personal);
  const numite = [].concat(nume || []).map(String).filter(Boolean);
  if (!toate && !numite.length) throw eroare('validare', 'Spune ce: numele unui lucru (n-…) sau „toate”.');
  const sarite = [];
  let alese;
  if (toate) {
    alese = toti.filter((x) => x.stare === 'nehotarat' && (!organizatie || x.organizatie === organizatie)
      && (!din || (din === 'noi' ? String(x.aflat) >= prag : String(x.aflat) < prag)));
  } else {
    alese = [];
    for (const n of numite) {
      const x = toti.find((y) => y.nume === n);
      if (!x) throw eroare('inexistent', `„${n}” nu e în „Țin de”.`);
      if (x.stare !== 'nehotarat') { sarite.push({ nume: n, motiv: x.stare === 'dus' ? `dus deja, pe ${x.cand}` : `închis deja, pe ${x.cand}` }); continue; }
      if (!alese.includes(x)) alese.push(x);
    }
  }
  const organizatii = [];
  if (ce === 'du' && alese.length) {
    const orgs = S.organizatiileOmului(personal);
    const peOrg = new Map();
    for (const x of alese) { if (!peOrg.has(x.organizatie)) peOrg.set(x.organizatie, []); peOrg.get(x.organizatie).push(x); }
    // întâi se verifică toate organizațiile, ca să nu se ducă jumătate
    for (const id of peOrg.keys()) if (!orgs.some((o) => o.id === id)) throw eroare('indisponibil', `Organizația „${id}” nu e pe acest calculator sau nu ești membru în ea: ce ține de ea rămâne aici până se poate duce.`);
    for (const [id, xs] of peOrg) {
      const org = orgs.find((o) => o.id === id);
      const scrise = scrieInZileiOrganizatiei(org, xs.map((x) => randOrganizatie(x, org.membru)));
      const n = xs.length;
      const s = salvare ? salveaza(org.loc, `„Țin de”: ${n === 1 ? 'un lucru adus' : `${n} lucruri aduse`} de ${org.membru.nume} din locul personal`, [K.ZILEI], { om: org.membru.id, sincronizeaza: true }) : null;
      organizatii.push({ id, nume: org.nume, randuri: scrise, ...(s || {}) });
    }
  }
  for (const x of alese) scrie(personal, { ...x, stare: ce === 'du' ? 'dus' : 'inchis', cand: azi, rest: x.nota.alte });
  const personalSalvat = salvare && alese.length ? salveaza(personal, `„Țin de”: ${alese.length === 1 ? 'un lucru' : `${alese.length} lucruri`} ${ce === 'du' ? 'duse în organizație' : 'închise'}`, [cale.tinDe()]) : null;
  return { ce, alese: alese.map((x) => ({ nume: x.nume, text: x.text, organizatie: x.organizatie })), sarite, organizatii, personal: personalSalvat };
}

const du = (personal, o) => alege(personal, 'du', o);
const inchide = (personal, o) => alege(personal, 'inchide', o);

module.exports = { ADUS, eAdus, CAP, citeste, adauga, lista, text, randAdunat, alege, du, inchide };
