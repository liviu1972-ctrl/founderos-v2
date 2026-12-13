'use strict';
// Fluxul de valoare pe pagina Sistemului Operațional (aplicația 2.37.0; hotărârea lui Liviu, 13 dec., macheta s;
// contractul 1.23), pe un instantaneu mic, inventat (SalesONE): ordinea paginii (fluxurile, sprijinul, restul), „Ești
// aici” și desenul (șarpele după lățime, cilindrul doar unde l-a dedus programul, „!”, „în probă”, litera omului).
// Interfața nu deduce nimic: fluxul vine gata în `macroproces.campuri.flux`.
const test = require('node:test');
const assert = require('node:assert');
const L = require('../pagina/logica.js');
const S = require('../pagina/diagrama.js');

const el = (tip, id, titlu, parinte, rest = {}) => ({ tip, cheie: `${tip}:${id}`, id, titlu, parinte, stare: null, responsabil: null, divizie: null, versiune: 1, cale: null, campuri: {}, ...rest });
const OB = (o, s, t) => ({ obiect: o, cheie: `obiect:${o}`, stare: s, text: t });
const FLUX = {
  procese: ['proces:atragere', 'proces:ofertare', 'proces:livrare', 'proces:facturare'], deoparte: ['proces:mostre'],
  predari: [{ de: 'proces:atragere', la: 'proces:ofertare', obiect: OB('lead', 'calificat', 'Lead (calificat)'), titlu: 'Lead' }],
  nepotriviri: [
    { proces: 'proces:facturare', fel: 'paralel', text: 'În lista ta, Facturarea vine după Livrarea. În model, pornește din „Comandă (fermă)”.' },
    { proces: 'proces:mostre', fel: 'lipsa-din-lista', text: 'Mostrele ține de Fluxul de Valoare, dar nu e în lista lui.' },
  ],
};
function instantaneu({ flux = FLUX, om = 'andreea' } = {}) {
  const org = el('organizatie', 'salesone', 'SalesONE', null, { campuri: { fel: 'organizatie' } });
  const mp = 'macroproces:flux-de-valoare';
  const pr = (id, titlu, rest = {}) => el('proces', id, titlu, rest.parinte || mp, { stare: 'activ', ...rest, campuri: { grup: null, ...(rest.campuri || {}) } });
  const act = (p, id, rol) => el('activitate', `${p}/${id}`, id, `proces:${p}`, { campuri: { rol, felDeLucru: 'asistat' } });
  return {
    contract: '1.23', la: '2026-12-13T10:00:00Z',
    loc: { id: 'salesone', nume: 'SalesONE', fel: 'organizatie' },
    om: { id: om, nume: om === 'andreea' ? 'Andreea Pop' : 'Sorin Vlad', agentPersonal: null },
    elemente: [
      org,
      el('macroproces', 'flux-de-valoare', 'Fluxul de Valoare', org.cheie, { responsabil: 'om:ioana', campuri: { cod: 'MP01', scop: 'Cum ajunge o cutie la client.', flux } }),
      el('macroproces', 'oameni', 'Oameni', org.cheie, { responsabil: 'om:sorin', campuri: { cod: 'MP02', scop: 'Cum vin oamenii.', flux: null } }),
      el('macroproces', 'financiar', 'Financiar', org.cheie, { responsabil: 'om:ioana', campuri: { cod: 'MP03', scop: 'Banii.', flux: null } }),
      pr('atragere', 'Atragerea clienților'), act('atragere', 'calificare', 'manager-cont'),
      pr('ofertare', 'Ofertarea'), act('ofertare', 'cotatie', 'manager-cont'), act('ofertare', 'trimitere', 'manager-cont'),
      pr('livrare', 'Livrarea', { responsabil: 'rol:operator-logistica' }),
      pr('facturare', 'Facturarea', { stare: 'proba' }), act('facturare', 'proforma', 'operator-comenzi'),
      pr('mostre', 'Mostrele'), act('mostre', 'trimitere', 'manager-cont'),
      pr('recrutare', 'Recrutarea', { parinte: 'macroproces:oameni' }), act('recrutare', 'interviu', 'fondator'),
      pr('fara', 'Un proces fără macroproces', { parinte: org.cheie }),
      pr('verificare', 'Verificarea sistemului', { parinte: org.cheie, campuri: { grup: 'founderos' } }),
      el('rol', 'manager-cont', 'Manager de cont', org.cheie, { stare: 'pornit', campuri: { functie: 'Manager de cont', titulari: ['andreea', 'cristina'], areAgent: true, personaj: 'Uhura' } }),
      el('rol', 'operator-comenzi', 'Operator comenzi', org.cheie, { stare: 'pornit', campuri: { functie: 'Operator comenzi', titulari: ['oana'], areAgent: false } }),
      el('rol', 'operator-logistica', 'Operator logistică', org.cheie, { stare: 'pornit', campuri: { functie: 'Operator logistică', titulari: [], areAgent: false } }),
      el('rol', 'fondator', 'Fondator', org.cheie, { stare: 'pornit', campuri: { functie: 'Fondator', titulari: ['sorin'], areAgent: false } }),
    ],
    actori: [
      { ref: 'om:andreea', tip: 'om', id: 'andreea', nume: 'Andreea Pop' }, { ref: 'om:ioana', tip: 'om', id: 'ioana', nume: 'Ioana Rusu' },
      { ref: 'om:sorin', tip: 'om', id: 'sorin', nume: 'Sorin Vlad' },
    ],
    vederi: { operational: ['macroproces:oameni', 'macroproces:flux-de-valoare', 'macroproces:financiar'] },
  };
}

test('S210: pagina — fluxul de valoare întâi, desenat din ordinea primită; celelalte macroprocese, „Ce sprijină fluxul”; restul ca azi', () => {
  const idx = L.indexeaza(instantaneu());
  const P = L.sistemOperational(idx, 'andreea');
  assert.strictEqual(P.cuFlux, true);
  assert.deepStrictEqual(P.fluxuri.map((f) => f.grup.element.id), ['flux-de-valoare']);
  const f = P.fluxuri[0];
  assert.deepStrictEqual(f.procese.map((p) => p.id), ['atragere', 'ofertare', 'livrare', 'facturare']);
  assert.deepStrictEqual(f.deoparte.map((p) => p.id), ['mostre']);
  assert.deepStrictEqual(f.predari, [{ de: 'atragere', la: 'ofertare', titlu: 'Lead', tip: 'Atragerea clienților predă „Lead (calificat)”; Ofertarea pornește din el.' }]);
  assert.deepStrictEqual(Object.keys(f.marci), ['facturare', 'mostre']);
  assert.deepStrictEqual(P.sprijin.map((g) => g.titlu), ['Oameni', 'Financiar']);
  assert.deepStrictEqual(P.restul.map((g) => g.titlu), ['Fără macroproces', 'founderOS']);
  // ordinea paginii cu flux: desenul sus, sub frază doar ciornele omului; obiectele și „Adu o diagramă” la urmă
  assert.deepStrictEqual(L.ordineaOperational(P.cuFlux), ['cap', 'ciorne', 'fluxuri', 'sprijin', 'restul', 'obiecte', 'diagrama']);
});

test('S214: fără nicio ordine scrisă, pagina rămâne ca azi, cu fluxul de valoare primul (harta lui și rândul liniștit)', () => {
  const idx = L.indexeaza(instantaneu({ flux: null }));
  const P = L.sistemOperational(idx, 'andreea');
  assert.strictEqual(P.cuFlux, false);
  assert.deepStrictEqual(P.fluxuri.map((f) => [f.grup.titlu, f.flux]), [['Fluxul de Valoare', null]]);
  assert.deepStrictEqual(P.sprijin, []);
  assert.deepStrictEqual(P.restul.map((g) => g.titlu), ['Oameni', 'Financiar', 'Fără macroproces', 'founderOS']);
  // fără flux, nimic nu se mută: obiectele și „Adu o diagramă” sus, ca înainte
  assert.deepStrictEqual(L.ordineaOperational(P.cuFlux), ['cap', 'obiecte', 'diagrama', 'ciorne', 'fluxuri', 'sprijin', 'restul']);
  assert.strictEqual(L.esteFluxulDeValoare(idx.element('macroproces:flux-de-valoare')), true);
  assert.strictEqual(L.esteFluxulDeValoare(idx.element('macroproces:oameni')), false);
});

test('S213: „Ești aici” — procesele unde omul e titularul rolului unei activități; fraza de sub titlu', () => {
  let P = L.sistemOperational(L.indexeaza(instantaneu()), 'andreea');
  const e = P.fluxuri[0].esti;
  assert.deepStrictEqual([e.procese, e.din, e.roluri, e.raspunde], [['atragere', 'ofertare', 'mostre'], 5, ['Manager de cont'], false]);
  assert.deepStrictEqual(L.frazaEstiAici(e, 'Andreea', true), { tare: 'Ești aici, Andreea:', rest: ' în 3 procese din 5, ca Manager de cont.' });
  // cine nu lucrează în flux: locul lui e în sprijin
  P = L.sistemOperational(L.indexeaza(instantaneu({ om: 'sorin' })), 'sorin');
  assert.deepStrictEqual(P.fluxuri[0].esti.procese, []);
  assert.deepStrictEqual(L.frazaEstiAici(P.fluxuri[0].esti, 'Sorin', true).rest, ' nu lucrezi în fluxul de valoare: locul tău e mai jos, în sprijin.');
  assert.deepStrictEqual(L.frazaEstiAici({ procese: [], din: 4, roluri: [], raspunde: true }, 'Ioana', true).rest, ' nu lucrezi în niciun proces al fluxului, dar răspunzi de el.');
  assert.deepStrictEqual(L.frazaEstiAici({ procese: ['a'], din: 4, roluri: ['Director'], raspunde: true }, 'Ioana', true), { tare: 'Ești aici, Ioana:', rest: ' în un proces din 4, ca Director; și răspunzi de tot fluxul.' });
  // responsabilul unui proces prin rol, chiar fără activități (o cutie goală)
  const idx = L.indexeaza(instantaneu());
  idx.element('rol:operator-logistica').campuri.titulari = ['andreea'];
  assert.deepStrictEqual(L.aiciInProces(idx, idx.element('proces:livrare'), 'andreea'), { roluri: ['Operator logistică'], raspunde: true, aici: true });
});

// Desenul: lățimea în care se așază, ca pe ecran (scara 1); măsurarea textului, aproximată.
const masoara = (t, f) => String(t).length * (/12/.test(f) ? 6.5 : 8);
const cfg = () => ({
  titlu: 'Fluxul de Valoare', litera: 'A',
  procese: ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id, i) => ({ id, titlu: `Procesul ${id}`, goala: id === 'e', activitati: i + 1, proba: id === 'f', eu: id === 'b', marca: id === 'f' ? 'merge în paralel' : null })),
  predari: [{ de: 'a', la: 'b', titlu: 'Lead', tip: 'A predă „Lead (calificat)”; B pornește din el.' }, { de: 'd', la: 'e', titlu: 'Cutie', tip: '…' }],
});

test('S215: desenul se frânge după lățime, ca un șarpe, fără derulare orizontală (laptop, tabletă, telefon)', () => {
  const r = (w) => S.fluxDesen(cfg(), w, { masoara, zoom: 1 });
  // 4 + 3 la lățimea unui laptop; 3 + 3 + 1 la tabletă, două coloane mai îngust; o coloană pe un ecran foarte îngust
  assert.deepStrictEqual([r(1000).cols, r(1000).rows], [4, 2]);
  assert.deepStrictEqual([r(700).cols, r(700).rows], [3, 3]);
  assert.deepStrictEqual([r(560).cols, r(560).rows], [2, 4]);
  assert.deepStrictEqual([r(200).cols, r(200).rows], [1, 7]);
  for (const w of [1000, 700, 560, 300]) assert.ok(r(w).W <= w || r(w).cols === 1, `${w}: ${r(w).W}`);
  // al doilea rând merge înapoi: e (al cincilea) stă sub d (al patrulea), la dreapta
  const svg = S.text(r(1000).svg);
  const x = (id) => Number(new RegExp(`data-proces="${id}"[^>]*><rect class="corp" x="([0-9.]+)"`).exec(svg)[1]);
  assert.ok(x('e') === x('d') && x('g') < x('f') && x('f') < x('e'));
});

test('S211: pe săgeată, cilindrul și numele obiectului doar unde a venit o predare; pe colțuri, „!”, „în probă” și litera omului', () => {
  const svg = S.text(S.fluxDesen(cfg(), 1000, { masoara, zoom: 1 }).svg);
  assert.strictEqual((svg.match(/class="ob-loc"/g) || []).length, 2);
  assert.match(svg, /data-tip="A predă „Lead \(calificat\)”; B pornește din el\."/);
  assert.match(svg, /<text class="ob-t1"[^>]*>Lead<\/text>/);
  assert.strictEqual((svg.match(/class="m"/g) || []).length, 6, 'șase săgeți între șapte cutii');
  assert.match(svg, /class="gol-semn marca" data-marca="f"[^>]*data-tip="merge în paralel"/);
  assert.match(svg, /class="pastila proba"/);
  assert.match(svg, /class="nod n-proces-flx eu" data-proces="b"[^>]*aria-label="Procesul b, ești aici"/);
  assert.match(svg, /class="eu-semn"><circle[^>]*\/?>(<\/circle>)?<text[^>]*>A<\/text>/);
  assert.match(svg, /class="nod n-proces-flx goala" data-proces="e"/);
  assert.match(svg, />cutie goală</);
  // litera desenului crește cu scara omului: același viewBox, alt width
  const mare = S.fluxDesen(cfg(), 1250, { masoara, zoom: 1.25 });
  assert.strictEqual(mare.cols, 4);
  assert.match(S.text(mare.svg), /viewBox="0 0 [0-9.]+ [0-9.]+" width="[0-9.]+"/);
});
