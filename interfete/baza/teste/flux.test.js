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
  assert.deepStrictEqual(f.predari, [{ de: 'atragere', la: 'ofertare', titlu: 'Lead', obiect: OB('lead', 'calificat', 'Lead (calificat)'), tip: 'Atragerea clienților predă „Lead (calificat)”; Ofertarea pornește din el.' }]);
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

// Desenul (2.43.0; hotărârea lui Liviu, 19 dec.: „asemănătoare cu cea pentru procese”): același motor ca diagrama
// procesului, cu două benzi, „Procese” și „Subprocese”. Măsurarea textului, aproximată.
const masoara = (t, f) => String(t).length * (/12/.test(f) ? 6.5 : 8);
// Fluxul de mai sus, cu subprocese, un obiect necunoscut și, la cerere, un proces care trimite cazuri în mai multe locuri.
function cuSubprocese({ trimite = false } = {}) {
  const inst = instantaneu();
  const E = inst.elemente;
  const sub = (p, id, titlu, rest = {}) => el('subproces', `${p}/${id}`, titlu, `proces:${p}`, { responsabil: rest.responsabil || null, campuri: { cand: rest.cand || null } });
  const act = (parinte, id, rol, fel = 'asistat') => el('activitate', id, id, parinte, { campuri: { rol, felDeLucru: fel } });
  E.push(sub('ofertare', 'reducere', 'Aprobarea reducerii', { responsabil: 'rol:fondator', cand: 'cere reducere' }), act('subproces:ofertare/reducere', 'ofertare/aprobare', 'fondator', 'manual'));
  E.push(sub('ofertare', 'mostre-gratuite', 'mostre-gratuite', { cand: 'vrea mostre' }), act('subproces:ofertare/mostre-gratuite', 'ofertare/mostre', 'manager-cont'));
  E.push(sub('atragere', 'targ', 'Târgul de toamnă'));
  if (trimite) {
    const o = E.find((x) => x.cheie === 'proces:ofertare');
    o.campuri.sfarsituri = [{ id: 'semnat', titlu: 'contract semnat', fel: 'rezultat', proces: 'proces:livrare' }, { id: 'pierdut', titlu: 'client pierdut', fel: 'fara-rezultat' }];
    const t = E.find((x) => x.cheie === 'activitate:ofertare/trimitere');
    t.campuri.decizie = { intrebare: 'Ce vrea clientul?', iesiri: [{ eticheta: 'altă ofertă', duce: 'proces', proces: 'proces:atragere' }, { eticheta: 'doar mostre', duce: 'proces', proces: 'proces:mostre' }] };
  }
  return L.indexeaza(inst);
}
const cfgDin = (idx, rest = {}) => {
  const f = L.sistemOperational(idx, 'andreea').fluxuri[0];
  return Object.assign({
    titlu: 'Fluxul de Valoare',
    procese: f.procese.map((p) => ({ id: p.id, titlu: p.titlu, goala: !idx.copii(p.cheie, 'activitate').length, activitati: idx.copii(p.cheie, 'activitate').length, proba: p.stare === 'proba', eu: f.esti.procese.includes(p.id), marca: f.marci[p.id] || null, cazuri: p.id === 'livrare' ? 2 : 0 })),
    predari: f.predari.map((x) => ({ de: x.de, la: x.la, titlu: x.titlu, stare: 'calificat', tip: x.tip })),
  }, rest);
};
const desen = (idx, orient = 'oriz', cfg = cfgDin(idx)) => {
  const { g, model } = S.fluxGraf(idx, cfg, { unSir: orient === 'vert' });
  const Lz = S.aseaza(g, { orient, masoara });
  return { g, model, L: Lz, svg: S.text(S.deseneaza(Lz, { model, ctx: S.contextDin(idx), G: [], zoom: 1, litera: 'A', titlu: 'Fluxul de Valoare' })) };
};

test('S215: fluxul pe două benzi, ca diagrama procesului: procesele în ordinea scrisă, subprocesele sub procesul lor, legate de el', () => {
  const { g, L: Lz } = desen(cuSubprocese());
  assert.deepStrictEqual(Lz.benzi.map((b) => [b.titlu, b.cine]), [['Procese', 'în ordinea fluxului'], ['Subprocese', 'sub procesul lor']]);
  const N = g.N;
  // procesele, de la stânga la dreapta, toate pe banda lor
  const ordine = ['atragere', 'ofertare', 'livrare', 'facturare'].map((id) => N[`p:${id}`]);
  assert.ok(ordine.every((n, i) => n.banda === 'procese' && (!i || n.x > ordine[i - 1].x)));
  // subprocesele, în coloana procesului lor, unul sub altul, în ordinea din proces; titlul sau, fără el, condiția
  const [r, m] = [N['s:ofertare/reducere'], N['s:ofertare/mostre-gratuite']];
  assert.deepStrictEqual([r.banda, r.col, m.col, r.rand, m.rand], ['subprocese', N['p:ofertare'].col, N['p:ofertare'].col, 0, 1]);
  assert.deepStrictEqual([r.titlu, m.titlu, N['s:atragere/targ'].titlu], ['Aprobarea reducerii', 'vrea mostre', 'Târgul de toamnă']);
  assert.ok(m.y > r.y && r.y > Lz.benzi[1].v0, 'sub proces, în banda subproceselor');
  // legătura procesului cu subprocesul: un arbore pe lângă subprocese, nu prin ele
  const t = g.muchii.find((x) => x.de === 'p:ofertare' && x.la === 's:ofertare/mostre-gratuite');
  assert.strictEqual(t.k, 'T');
  const xLinie = t.pts[0][0];
  assert.ok(xLinie < r.x - r.w / 2 && xLinie < m.x - m.w / 2 && xLinie > N['p:ofertare'].x - N['p:ofertare'].w / 2);
  assert.deepStrictEqual(t.pts[t.pts.length - 1], [m.x - m.w / 2, m.y]);
  // săgețile fluxului: trei, între patru procese; fără început și sfârșit, fluxul nu e un proces
  assert.strictEqual(g.muchii.filter((x) => x.principal).length, 3);
  assert.ok(!g.noduri.some((n) => n.fel === 'start' || n.fel === 'sfarsit'));
  // fără niciun subproces, o singură bandă
  assert.deepStrictEqual(desen(L.indexeaza(instantaneu())).L.benzi.map((b) => b.id), ['procese']);
});

test('S211: pe săgeată, cilindrul și numele obiectului doar unde a venit o predare, cu clic; pe colțuri, „!”, „în probă”, cazurile cutiei goale și litera omului', () => {
  const { svg } = desen(cuSubprocese());
  assert.strictEqual((svg.match(/data-obiect="flx:/g) || []).length, 1);
  assert.match(svg, /data-obiect="flx:atragere&gt;ofertare"|data-obiect="flx:atragere>ofertare"/);
  assert.match(svg, /data-tip="Atragerea clienților predă „Lead \(calificat\)”; Ofertarea pornește din el\."/);
  // 2.44.0: numele deasupra stării, pe două rânduri
  assert.match(svg, /<tspan class="o">Lead<\/tspan><\/text><text[^>]*><tspan class="s">calificat<\/tspan>/);
  assert.match(svg, /class="gol-semn marca" data-marca="facturare"[^>]*data-tip="În lista ta, Facturarea vine după Livrarea/);
  assert.match(svg, /class="pastila proba"/);
  assert.match(svg, /class="nod n-proces-flx eu" data-nod="p:ofertare"[^>]*aria-label="Ofertarea, ești aici"/);
  assert.match(svg, /class="eu-semn"><circle[^>]*\/?>(<\/circle>)?<text[^>]*>A<\/text>/);
  assert.match(svg, /class="nod n-proces-flx goala" data-nod="p:livrare"[^>]*aria-label="Livrarea, 2 cazuri deschise"/);
  assert.match(svg, />cutie goală</);
  assert.match(svg, /class="pastila cazuri-flx"[^>]*><rect[^>]*\/?>(<\/rect>)?<text[^>]*>2 cazuri</);
  // subprocesul are felul primei lui activități și cine răspunde de el
  assert.match(svg, /class="nod n-subproces fel-manual" data-nod="s:ofertare\/reducere"/);
  assert.match(svg, />răspunde Sorin Vlad</);
  // activitățile procesului spun câte sunt
  assert.match(svg, />2 activități</);
});

test('S216: romb doar unde un proces trimite cazuri spre două sau mai multe procese: ramura spre cel următor, spre altul din flux și spre unul din afara lui', () => {
  assert.ok(!desen(cuSubprocese()).g.noduri.some((n) => n.fel === 'decizie'), 'fără trimiteri, fără romb');
  const { g } = desen(cuSubprocese({ trimite: true }));
  const d = g.N['d:ofertare'];
  // trei ținte din două decizii diferite (sfârșitul și o activitate): întrebarea fluxului
  assert.deepStrictEqual([d.fel, d.banda, d.titlu], ['decizie', 'procese', 'Unde merge cazul?']);
  assert.deepStrictEqual(g.P, ['p:atragere', 'p:ofertare', 'd:ofertare', 'p:livrare', 'p:facturare']);
  const de = (la) => g.muchii.find((x) => x.de === 'd:ofertare' && x.la === la);
  assert.strictEqual(de('p:livrare').eticheta, 'contract semnat');
  assert.deepStrictEqual([de('p:atragere').eticheta, de('p:atragere').plecare], ['altă ofertă', true]);
  // „Mostrele” nu e în lista fluxului: cutia „procesul …”, sub romb
  const x = g.N['pa:mostre@ofertare'];
  assert.deepStrictEqual([x.fel, x.titlu, x.col, x.rand], ['proces', 'Mostrele', d.col, 1]);
  assert.strictEqual(de('pa:mostre@ofertare').eticheta, 'doar mostre');
  // obiectul predat de proces stă pe săgeata spre romb
  assert.ok(!g.muchii.some((y) => y.de === 'd:ofertare' && y.obiectFlx));
});

test('pe telefon, fluxul curge în jos, într-o singură bandă, cu subprocesele după procesul lor, legate de el', () => {
  const { g, L: Lz } = desen(cuSubprocese(), 'vert');
  assert.deepStrictEqual([Lz.orient, Lz.cap, Lz.benzi.map((b) => b.id)], ['vert', 0, ['tot']]);
  const N = g.N;
  assert.ok(N['p:ofertare'].y > N['s:atragere/targ'].y && N['s:ofertare/reducere'].y > N['p:ofertare'].y && N['p:livrare'].y > N['s:ofertare/mostre-gratuite'].y);
  assert.ok(N['s:ofertare/reducere'].x > N['p:ofertare'].x, 'subprocesele, deplasate spre dreapta');
  assert.strictEqual(g.muchii.find((x) => x.la === 's:ofertare/reducere').k, 'T');
});
