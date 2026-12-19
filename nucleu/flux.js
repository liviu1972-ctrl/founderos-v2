'use strict';
// Fluxul de valoare desenat la nivel de macroproces (hotărârea lui Liviu, 13 dec., pe macheta s; raportul 161; §7,
// „Macroproces”; metodologia 1.5, §20: „Întâi se face vizibil fluxul de valoare […] cu procesele ca niște cutii”).
// Ordinea o scrie omul: `procese: [<id>, …]` în fișierul macroprocesului. Programul doar o verifică, după obiectele care
// există deja pe activități (intrarea primei activități principale, rezultatul ultimei; `nucleu/obiecte.js`):
// - între doi vecini din listă, obiectul predat, când rezultatul primului e chiar intrarea următorului (cilindrul de pe
//   săgeată), sau când următorul nu spune din ce pornește (o cutie goală, o primă activitate fără obiect la intrare) și
//   primul predă un obiect (2.43.1); altfel nimic: săgeata rămâne simplă;
// - unde lista și modelul spun altceva, o nepotrivire, „de lămurit” (nu oprește nimic). După o cutie goală sau un proces
//   fără obiecte nu se semnalează nimic: la început nu e nepotrivire, e începutul.
// Un id din listă care nu e proces e singura problemă adevărată: o spune `model.js verifica` (`probleme`).
// Interfața nu deduce nimic: primește rezultatul prin contract (`macroproces.campuri.flux`, 1.23).

const model = () => require('./model');
const obiecte = () => require('./obiecte');

const FELURI = ['paralel', 'ordine', 'nu-se-leaga', 'nepreluat', 'trimitere-inapoi', 'lipsa-din-lista', 'alt-macroproces', 'de-doua-ori', 'necunoscut'];

// Capetele unui proces: obiectele din care pornește (intrările primei activități principale) și cele pe care le predă
// (rezultatele ultimei), fiecare citit față de obiectele organizației, cu cheia de comparat (obiectul și starea).
function capete(p, activ, L) {
  const A = new Map(activ.map((a) => [a.id, a]));
  const principale = p.activitati.filter((id) => A.has(id) && !A.get(id).subproces).map((id) => A.get(id));
  const forma = (r) => {
    const x = obiecte().rezolva(L, r);
    const o = x.obiect ? L.find((y) => y.id === x.obiect) : null;
    return {
      cheie: `${x.obiect || obiecte().slug(x.scris)}:${x.stare || obiecte().slug(x.stareScrisa || '')}`,
      obiect: { obiect: x.obiect || x.scris, cheie: x.obiect ? `obiect:${x.obiect}` : null, stare: x.stare || x.stareScrisa || null, text: x.text }, titlu: o ? o.titlu : x.scris,
    };
  };
  const prima = principale[0];
  const ultima = principale[principale.length - 1];
  return { intra: prima ? (prima.intrari || []).map(forma) : [], preda: ultima ? (ultima.rezultate || []).map(forma) : [], scris: activ.length > 0 };
}

// Unde trimite cazul un proces: sfârșitul cu proces și ieșirile deciziilor spre alt proces (id-uri).
function trimiteri(p, activ) {
  const spre = [...p.sfarsituri.map((s) => s.proces), ...activ.flatMap((a) => (a.decizie ? a.decizie.iesiri : []).filter((e) => e.duce && e.duce.fel === 'proces').map((e) => e.duce.id))];
  return [...new Set(spre.filter((x) => x && x !== p.id))];
}

// Fluxul unui macroproces. `m`: macroprocesul citit (cu `procese`, lista scrisă, sau null); `toate`: [{ p, activ }],
// toate procesele locului cu activitățile lor; `L`: obiectele. → null fără listă; altfel { procese (id-urile din listă
// care sunt procese, în ordinea ei), deoparte (procesele macroprocesului care nu sunt în listă), necunoscute (id-urile din
// listă care nu sunt procese), predari: [{ de, la, obiect, titlu }], nepotriviri: [{ proces | null, fel, text }] }.
function deduce(m, toate, L) {
  if (!m || !m.procese || !m.procese.length) return null;
  const P = new Map(toate.map((x) => [x.p.id, x]));
  const T = (id) => (P.has(id) ? P.get(id).p.titlu : id);
  const nep = [];
  const pune = (proces, fel, text) => nep.push({ proces, fel, text });
  const ale = toate.filter((x) => x.p.macroproces === m.id && x.p.grup !== 'founderos').map((x) => x.p.id);
  const ordine = [];
  const necunoscute = [];
  for (const id of m.procese) {
    if (ordine.includes(id)) { pune(id, 'de-doua-ori', `${T(id)} e scris de două ori în lista fluxului; desenul îl ia o dată, la primul loc.`); continue; }
    if (!P.has(id)) { if (!necunoscute.includes(id)) { necunoscute.push(id); pune(null, 'necunoscut', `„${id}”, din lista fluxului, nu e un proces al organizației.`); } continue; }
    ordine.push(id);
    if (!ale.includes(id)) {
      const q = P.get(id).p;
      pune(id, 'alt-macroproces', q.grup === 'founderos' ? `${T(id)} e un proces despre founderOS, nu al fluxului; e în lista lui ${m.titlu}.`
        : q.macroproces ? `${T(id)} e în lista lui ${m.titlu}, dar ține de ${(m.titluri && m.titluri[q.macroproces]) || q.macroproces}.`
          : `${T(id)} e în lista lui ${m.titlu}, dar nu spune că ține de el (n-are macroproces).`);
    }
  }
  const deoparte = ale.filter((id) => !ordine.includes(id));
  const C = new Map(toate.map(({ p, activ }) => [p.id, capete(p, activ, L)]));
  const comun = (a, b) => C.get(a).preda.find((o) => C.get(b).intra.some((i) => i.cheie === o.cheie)) || null;
  const producatori = (k) => toate.filter(({ p }) => C.get(p.id).preda.some((o) => o.cheie === k)).map(({ p }) => p.id);
  const predari = [];
  const paralel = new Set();
  ordine.forEach((id, i) => {
    if (i === 0) return;
    const prev = ordine[i - 1];
    const o = comun(prev, id);
    if (o) { predari.push({ de: prev, la: id, obiect: o.obiect, titlu: o.titlu }); return; }
    const c = C.get(id);
    // fără obiect la intrare (o cutie goală, un proces fără obiecte): e începutul, nu o nepotrivire. Din 19 dec.
    // (aplicația 2.43.1; Liviu, pe Yobi Manufacturing: „procesul de contractare se încheie cu contract semnat … arată
    // clar că pornește procesul Comanda. dar în fluxul de valoare nu apare nimic”), cilindrul arată atunci ce predă
    // procesul dinainte: cel care primește nu spune altceva
    if (!c.intra.length) {
      const o2 = C.get(prev).preda[0];
      if (o2) predari.push({ de: prev, la: id, obiect: o2.obiect, titlu: o2.titlu });
      return;
    }
    // cel dinainte, peste cele care merg în paralel (Facturarea dintre Livrare și Feedback nu e „cel dinainte”)
    let j = i - 1;
    while (j > 0 && paralel.has(ordine[j])) j--;
    const ef = ordine[j];
    if (ef !== prev && comun(ef, id)) return;
    // cine predă ce așteaptă procesul, în model
    const surse = [];
    for (const x of c.intra) for (const s of producatori(x.cheie)) if (s !== id && !surse.some((y) => y.s === s)) surse.push({ s, x });
    if (surse.length) {
      const { s, x } = surse.find((y) => ordine.includes(y.s)) || surse[0];
      const k = ordine.indexOf(s);
      if (k > i) { pune(id, 'ordine', `În lista ta, ${T(id)} vine înaintea lui ${T(s)}. În model, pornește din „${x.obiect.text}”, pe care îl predă ${T(s)}.`); return; }
      paralel.add(id);
      const dupa = k >= 0 ? ordine[k + 1] : null;
      pune(id, 'paralel', k >= 0
        ? `În lista ta, ${T(id)} vine după ${T(prev)}. În model, pornește din „${x.obiect.text}”, predat de ${T(s)}: merge deci în paralel cu ${dupa && dupa !== id ? T(dupa) : 'ce urmează'}.`
        : `În lista ta, ${T(id)} vine după ${T(prev)}. În model, pornește din „${x.obiect.text}”, predat de ${T(s)}, care nu e în lista fluxului.`);
      return;
    }
    // nimeni nu predă ce așteaptă: după o cutie goală sau un proces fără obiecte, e începutul
    const ce = C.get(ef);
    if (!ce.preda.length) return;
    pune(id, 'nu-se-leaga', `În lista ta, ${T(id)} vine după ${T(ef)}. ${T(ef)} predă „${ce.preda[0].obiect.text}”, iar ${T(id)} pornește din „${c.intra[0].obiect.text}”: nu se leagă.`);
  });
  // un rezultat pe care nu-l ia niciun proces (metodologia, §20, pasul 4); nu la ultimul din listă, al cărui rezultat
  // iese din flux, spre client, și nu înaintea unei cutii goale (acolo nu se știe încă cine îl ia)
  ordine.forEach((id, i) => {
    const urm = ordine[i + 1];
    if (!urm || !C.get(urm).intra.length || predari.some((x) => x.de === id)) return;
    const luat = (o) => toate.some(({ p }) => p.id !== id && C.get(p.id).intra.some((x) => x.cheie === o.cheie));
    const preda = C.get(id).preda;
    if (preda.length && !preda.some(luat)) pune(id, 'nepreluat', `Rezultatul lui ${T(id)}, „${preda[0].obiect.text}”, nu-l ia niciun proces.`);
  });
  // o trimitere de caz înapoi, spre un proces care în listă vine înainte
  for (const id of ordine) {
    for (const b of trimiteri(P.get(id).p, P.get(id).activ)) {
      const k = ordine.indexOf(b);
      if (k >= 0 && k < ordine.indexOf(id)) pune(id, 'trimitere-inapoi', `${T(id)} trimite cazul în ${T(b)}, care în lista ta vine înaintea lui.`);
    }
  }
  for (const id of deoparte) pune(id, 'lipsa-din-lista', `${T(id)} ține de ${m.titlu}, dar nu e în lista lui, deci nu se știe unde stă în șir.`);
  return { procese: ordine, deoparte, necunoscute, predari, nepotriviri: nep };
}

// Procesele locului cu activitățile lor, citite o dată.
function toateProcesele(loc) {
  return model().procese(loc).map((p) => ({ p, activ: model().activitati(loc, p) }));
}

// Fluxul fiecărui macroproces cu listă: Map(<id macroproces> → fluxul lui). Celelalte nu sunt în Map.
function fluxurile(loc, { toate = null, L = null } = {}) {
  const mps = model().macroprocese(loc);
  const out = new Map();
  if (!mps.some((m) => m.procese && m.procese.length)) return out;
  const tt = toate || toateProcesele(loc);
  const LL = L || obiecte().obiecte(loc);
  const titluri = Object.fromEntries(mps.map((m) => [m.id, m.titlu]));
  for (const m of mps) {
    const f = deduce({ ...m, titluri }, tt, LL);
    if (f) out.set(m.id, f);
  }
  return out;
}

// „De lămurit” (`model.js verifica`): nepotrivirile fiecărui flux, ca golurile ontologiei; id-urile care nu sunt procese
// rămân la `probleme`.
function deLamurit(loc) {
  const out = [];
  for (const [id, f] of fluxurile(loc)) {
    for (const n of f.nepotriviri) if (n.fel !== 'necunoscut') out.push({ grav: 'lamurit', element: n.proces ? `proces:${n.proces}` : `macroproces:${id}`, parte: null, intrebare: n.text });
  }
  return out;
}

// Problemele listei (`model.js verifica`): un id care nu e proces. `mp`: macroprocesele citite; `existente`: id-urile
// proceselor locului.
function probleme(mp, existente) {
  const out = [];
  for (const m of mp) {
    for (const id of [...new Set(m.procese || [])]) if (!existente.includes(id)) out.push(`${m.cale}: procese: „${id}” nu e un proces al organizației (operational/procese/${id}/proces.md)`);
  }
  return out;
}

module.exports = { FELURI, capete, deduce, fluxurile, deLamurit, probleme, toateProcesele };
