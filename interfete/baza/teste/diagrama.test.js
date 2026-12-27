'use strict';
// Diagrama procesului (raportul 31a, 33a): funcția de așezare a machetei, pe instantaneul din exemplele contractului.
// Stabilitatea (același model, același desen; o schimbare mică mută puțin) și câteva modele cu rezultatul așteptat.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const L = require('../pagina/logica.js');
const S = require('../pagina/diagrama.js');

const program = process.env.FOUNDEROS_PROGRAM || path.join(__dirname, '..', '..', '..');
const inst = JSON.parse(fs.readFileSync(path.join(program, 'contract', 'exemple.json'), 'utf8')).instantaneu;
const idx = L.indexeaza(inst);
const ctx = S.contextDin(idx);

const deseneaza = (m, opt = {}) => {
  const g = S.grafDin(m, ctx, opt);
  const Lz = S.aseaza(g, { orient: opt.orient });
  return { g, L: Lz, svg: S.text(S.deseneaza(Lz, { model: m, ctx, G: [] })) };
};

test('modelul din instantaneu: cei din afară, fazele, sfârșiturile, decizia cu ieșirile ei, subprocesul cu responsabil', () => {
  const m = S.modelDin(idx, 'livrare');
  assert.deepStrictEqual([m.activitati, m.din_afara, m.faze], [['pregatire', 'predare'], [{ id: 'client', titlu: 'Clientul' }], [{ id: 'expediere', titlu: 'Expediere', activitati: ['pregatire', 'predare'] }]]);
  assert.deepStrictEqual(m.sfarsituri, [{ id: 'livrat', titlu: 'Livrat', fel: 'rezultat', proces: 'facturare' }, { id: 'refuzat', titlu: 'Refuzat la livrare', fel: 'fara-rezultat', proces: null }]);
  assert.deepStrictEqual(m.activitate.predare.decizie.iesiri.map((e) => [e.eticheta, e.duce.fel, e.duce.id]), [['primește', 'mai-departe', null], ['returnează', 'subproces', 'retur'], ['refuză', 'sfarsit', 'refuzat']]);
  assert.deepStrictEqual([m.activitate.predare.asteapta, m.subprocese[0].responsabil, m.subprocese[0].apoi], ['client', 'vanzari', 'pregatire']);
  assert.strictEqual(S.modelDin(idx, 'nu-exista'), null);
});

test('stabilitatea: același model dă același desen; desfăcut și strâns la loc, la fel', () => {
  const m = S.modelDin(idx, 'livrare');
  const a = deseneaza(m).svg;
  assert.strictEqual(deseneaza(m).svg, a);
  assert.strictEqual(S.amprenta(deseneaza(m).svg), S.amprenta(a));
  // desfăcut, apoi strâns: același desen ca la început
  assert.notStrictEqual(deseneaza(m, { desfacute: new Set(['retur']) }).svg, a);
  assert.strictEqual(deseneaza(m, { desfacute: new Set() }).svg, a);
  // și pe telefon
  assert.strictEqual(deseneaza(m, { orient: 'vert', unSir: true }).svg, deseneaza(m, { orient: 'vert', unSir: true }).svg);
});

test('o schimbare mică mută puțin: o activitate adăugată la sfârșit nu mută nimic din ce era înainte', () => {
  const m = S.modelDin(idx, 'ofertare');
  const inainte = deseneaza(m).g;
  const m2 = JSON.parse(JSON.stringify(m));
  m2.activitati.push('arhivare');
  m2.activitate.arhivare = { titlu: 'Arhivarea', rol: 'vanzari', fel_de_lucru: 'manual', unelte: [], pasi: [] };
  const dupa = deseneaza(m2).g;
  for (const id of ['start', 'a:calcul-pret', 'a:redactare', 'a:trimitere']) assert.deepStrictEqual([dupa.N[id].x, dupa.N[id].y], [inainte.N[id].x, inainte.N[id].y], id);
  assert.ok(dupa.N['a:arhivare'].x > inainte.N['a:trimitere'].x);
});

test('așezarea „Livrare”: banda clientului sus, decizia lui în coloana activității, sfârșitul fără rezultat lângă ea, ramura după, trimiterea la capăt', () => {
  const { g, L: Lz } = deseneaza(S.modelDin(idx, 'livrare'));
  const N = g.N;
  assert.deepStrictEqual(g.benzi.map((b) => b.id), ['afara:client', 'rol:vanzari']);
  assert.deepStrictEqual([g.benzi[0].afara, g.benzi[1].titlu, g.benzi[1].titulari, g.benzi[1].agent], [true, 'Vânzări', ['Mădălina'], 'Vera']);
  // decizia clientului: în banda lui, în coloana activității „Predarea”
  assert.deepStrictEqual([N['d:predare'].banda, N['d:predare'].col], ['afara:client', N['a:predare'].col]);
  assert.ok(N['d:predare'].y < N['a:predare'].y, 'banda clientului e deasupra');
  // „refuză”: sfârșitul fără rezultat, lângă decizie, în aceeași bandă
  const refuz = N['sf:refuzat@predare'];
  assert.deepStrictEqual([refuz.fel, refuz.banda, refuz.col, refuz.rand], ['pierdut', 'afara:client', N['d:predare'].col + 1, 0]);
  // ramura „Retur”, strânsă, după decizie, cu întoarcerea la „Pregătirea” (înapoi)
  assert.ok(N['s:retur'].col > N['d:predare'].col);
  const intoarcere = g.muchii.find((m) => m.de === 's:retur');
  assert.deepStrictEqual([intoarcere.la, intoarcere.eticheta], ['a:pregatire', 'înapoi']);
  // sfârșitul cu rezultat, apoi procesul la care trimite
  assert.deepStrictEqual([N['sf:rezultat'].titlu, N['p:facturare'].titlu], ['Livrat', 'Facturare']);
  assert.ok(N['p:facturare'].col > N['sf:rezultat'].col);
  // faza desfăcută: o acoladă peste cele două activități
  assert.deepStrictEqual(Lz.faze.map((f) => f.titlu), ['Expediere']);
  assert.ok(Lz.faze[0].u0 <= N['a:pregatire'].x - N['a:pregatire'].w / 2 && Lz.faze[0].u1 >= N['a:predare'].x + N['a:predare'].w / 2);
  // nicio săgeată nu trece prin cutia altui nod (traseele ortogonale stau pe culoare și coridoare)
  for (const m of g.muchii.filter((x) => x.pts)) {
    for (const n of g.noduri.filter((x) => x.id !== m.de && x.id !== m.la)) {
      for (let i = 1; i < m.pts.length; i++) {
        const [[ax, ay], [bx, by]] = [m.pts[i - 1], m.pts[i]];
        const prin = ax === bx ? ax > n.x - n.w / 2 + 1 && ax < n.x + n.w / 2 - 1 && Math.max(ay, by) > n.y - n.h / 2 + 1 && Math.min(ay, by) < n.y + n.h / 2 - 1
          : ay > n.y - n.h / 2 + 1 && ay < n.y + n.h / 2 - 1 && Math.max(ax, bx) > n.x - n.w / 2 + 1 && Math.min(ax, bx) < n.x + n.w / 2 - 1;
        assert.ok(!prin, `${m.de} → ${m.la} trece prin ${n.id}`);
      }
    }
  }
});

test('subprocesul desfăcut: activitățile lui în locul cutiei, cu eticheta lui pe prima și întoarcerea', () => {
  const { g } = deseneaza(S.modelDin(idx, 'livrare'), { desfacute: new Set(['retur']) });
  assert.ok(!g.N['s:retur']);
  const a = g.N['a:primire-retur@retur'];
  assert.deepStrictEqual([a.fel, a.primulDin, a.sub], ['activitate', 'retur', 'retur']);
  assert.ok(g.muchii.some((m) => m.de === 'a:primire-retur@retur' && m.la === 'a:pregatire' && m.eticheta === 'înapoi'));
});

test('faza strânsă: o singură cutie în locul activităților ei; ieșirile deciziilor ei pleacă din cutie', () => {
  const { g, L: Lz } = deseneaza(S.modelDin(idx, 'livrare'), { strante: new Set(['expediere']) });
  assert.ok(!g.N['a:pregatire'] && !g.N['a:predare'] && !g.N['d:predare']);
  assert.deepStrictEqual([g.N['f:expediere'].fel, g.N['f:expediere'].titlu, g.N['f:expediere'].nr], ['faza', 'Expediere', 2]);
  assert.ok(g.muchii.some((m) => m.de === 'f:expediere' && m.la === 'sf:refuzat@predare'));
  assert.ok(g.muchii.some((m) => m.de === 'f:expediere' && m.la === 's:retur'));
  assert.deepStrictEqual(Lz.faze, [], 'o fază strânsă nu are acoladă');
});

test('un proces scris înaintea diagramei („Ofertare”) se desenează ca un șir, cu ramura lui de sub activitate', () => {
  const { g } = deseneaza(S.modelDin(idx, 'ofertare'));
  assert.deepStrictEqual(g.P, ['start', 'a:calcul-pret', 'a:redactare', 'a:trimitere', 'sf:rezultat']);
  assert.deepStrictEqual(g.benzi.map((b) => b.id), ['rol:vanzari']);
  const pl = g.muchii.find((m) => m.la === 's:negociere');
  assert.deepStrictEqual([pl.de, pl.dinJos, pl.eticheta], ['a:trimitere', true, 'clientul cere alt preț']);
  assert.strictEqual(g.N['sf:rezultat'].titlu, 'oferta trimisă clientului');
});

test('pe telefon: o singură bandă, diagrama curge de sus în jos', () => {
  const { g, L: Lz } = deseneaza(S.modelDin(idx, 'livrare'), { orient: 'vert', unSir: true });
  assert.deepStrictEqual(g.benzi.map((b) => b.id), ['tot']);
  assert.strictEqual(Lz.cap, 0);
  const sir = g.P.map((id) => g.N[id]);
  for (let i = 1; i < sir.length; i++) assert.ok(sir[i].y >= sir[i - 1].y, `${sir[i].id} e sub ${sir[i - 1].id}`);
  assert.ok(Lz.H > Lz.W);
});

test('desenul: textele sunt text (escapate la scriere), golurile „?” și semnele stau pe cutia lor', () => {
  const m = S.modelDin(idx, 'livrare');
  m.activitate.pregatire.titlu = 'Pregătirea <coletului> & „marfa”';
  const g = S.grafDin(m, ctx);
  const Lz = S.aseaza(g);
  const arbore = S.deseneaza(Lz, { model: m, ctx, G: [{ tinta: 'a:pregatire', intrebare: 'Cine?' }], marci: { 'a:predare': { fel: 'nou' } }, obs: { pregatire: 2 } });
  const t = S.text(arbore);
  assert.match(t, /Pregătirea &lt;coletului&gt; &amp;/);
  assert.doesNotMatch(t, /<coletului>/);
  const nodul = (id) => arbore.k.find((x) => x.a && x.a['data-nod'] === id);
  const are = (n, cls) => JSON.stringify(n).includes(`"class":"${cls}"`);
  assert.ok(are(nodul('a:pregatire'), 'gol-semn') && are(nodul('a:pregatire'), 'obs-semn'));
  assert.ok(are(nodul('a:predare'), 'pastila nou'));
  assert.ok(!are(nodul('a:predare'), 'gol-semn'));
});

test('semnele de pe diagramă: „nou” și „schimbat” din ultima schimbare a procesului; observațiile deschise pe activitate; unde duce o ieșire', () => {
  const copie = JSON.parse(JSON.stringify(inst));
  copie.schimbari = [
    { la: '2026-11-17T10:00:00Z', cine: 'Liviu', cum: 'sesiune', autonom: false, elemente: ['activitate:livrare/predare', 'activitate:livrare/primire-retur'], noi: ['activitate:livrare/primire-retur'], subiect: 'Returul', commit: 'abc1234' },
    { la: '2026-11-16T10:00:00Z', cine: 'Liviu', cum: 'sesiune', autonom: false, elemente: ['activitate:livrare/pregatire'], noi: [], subiect: 'Mai vechi', commit: 'abc0000' },
  ];
  assert.deepStrictEqual(Object.entries(L.marciProcesului(copie, 'livrare')).map(([k, v]) => [k, v.fel, v.subiect]), [['a:predare', 'schimbat', 'Returul'], ['a:primire-retur', 'nou', 'Returul']]);
  assert.deepStrictEqual(L.marciProcesului(copie, 'ofertare'), {});
  copie.elemente.push({ ...copie.elemente.find((e) => e.tip === 'observatie'), cheie: 'observatie:o-x', id: 'o-x', stare: 'noua', campuri: { ...copie.elemente.find((e) => e.tip === 'observatie').campuri, despre: 'activitate:livrare/predare' } });
  assert.deepStrictEqual(L.observatiiPeActivitati(L.indexeaza(copie), 'livrare'), { predare: 1 });
  const predare = idx.element('activitate:livrare/predare');
  assert.deepStrictEqual(predare.campuri.decizie.iesiri.map((e) => L.undeDuce(idx, predare, e)), ['mai departe: cazul se încheie cu rezultatul procesului', 'ramura „Retur”', 'cazul se închide: Refuzat la livrare']);
});

test('harta proceselor: o săgeată unde un proces trimite cazurile în altul; fără început și sfârșit', () => {
  const procese = idx.toate('proces').filter((p) => p.campuri.grup !== 'founderos');
  const { g, model } = S.hartaGraf(idx, procese, 'Toate');
  assert.ok(!g.N.start && !g.N['sf:rezultat']);
  assert.ok(g.muchii.some((m) => m.de === 'a:livrare' && m.la === 'a:facturare'));
  assert.ok(model.activitati.indexOf('facturare') === model.activitati.indexOf('livrare') + 1, 'cel la care se trimite stă după');
  const Lz = S.aseaza(g);
  assert.ok(S.text(S.deseneaza(Lz, { model, ctx })).includes('Livrare'));
});

// ---------- Partea a doua (2.3.0, contractul 1.6): diferența, propunerea, „cum a fost”, locurile de arătat ----------

const exemple = JSON.parse(fs.readFileSync(path.join(program, 'contract', 'exemple.json'), 'utf8'));
const cuElemente = (elemente, pid) => L.indexeaza({ ...inst, elemente: inst.elemente.filter((e) => !(e.cheie === `proces:${pid}` || e.cheie.startsWith(`activitate:${pid}/`) || e.cheie.startsWith(`subproces:${pid}/`))).concat(elemente) });

test('diferența dintre două modele: ce apare, ce dispare, ce se schimbă; ce dispare rămâne pe loc, tăiat', () => {
  const m = S.modelDin(idx, 'ofertare');
  const nou = JSON.parse(JSON.stringify(m));
  nou.activitati = ['calcul-pret', 'verificare', 'trimitere'];
  nou.activitate.verificare = { titlu: 'Verificarea', rol: 'vanzari', fel_de_lucru: 'manual', unelte: [], pasi: [] };
  delete nou.activitate.redactare;
  nou.activitate.trimitere = { ...nou.activitate.trimitere, rol: null };
  const d = S.diferenta(m, nou);
  assert.deepStrictEqual(d.model.activitati, ['calcul-pret', 'redactare', 'verificare', 'trimitere'], 'scoasa stă unde era, după cea de dinaintea ei');
  assert.deepStrictEqual([d.dif['a:verificare'], d.dif['a:redactare'], d.dif['a:trimitere'], d.dif['a:calcul-pret']], ['apare', 'dispare', 'schimbat', undefined]);
  assert.strictEqual(d.model.activitate.redactare.scos, true);
  assert.deepStrictEqual(d.numar, { apare: 1, dispare: 1, schimbat: 1 });
  // același model: nicio diferență; un proces nou: totul apare
  assert.deepStrictEqual(S.diferenta(m, m).dif, {});
  assert.ok(Object.values(S.diferenta(null, m).dif).every((x) => x === 'apare'));
  // desenul: clasele diferenței, pastila „scos”, legăturile noi verzi și cele scoase tăiate
  const g = S.grafCuDif({ model: d.model, vechi: m }, ctx, {});
  assert.ok(g.muchii.some((x) => x.dif === 'apare'));
  const svg = S.text(S.deseneaza(S.aseaza(g), { model: d.model, ctx, G: [], dif: d.dif }));
  for (const c of ['dif-apare', 'dif-dispare', 'dif-schimbat', 'pastila scos', 'pastila nou', 'url(#vfbun)']) assert.ok(svg.includes(c), c);
});

test('propunerea din exemplele contractului (1.6): desenată peste „Livrare”, cu activitatea nouă și „?” pe ce a ghicit asistentul', () => {
  const [p] = exemple.propuneri.propuneri;
  const idxP = cuElemente(p.elemente, 'livrare');
  const nou = S.modelDin(idxP, 'livrare');
  const d = S.diferenta(S.modelDin(idx, 'livrare'), nou);
  assert.strictEqual(d.dif['a:verificare'], 'apare');
  const G = nou.goluri.filter((x) => x.grav === 'nesigur');
  assert.deepStrictEqual(G.map((x) => [x.tinta, x.intrebare]), [['a:verificare', 'Verifică tot cine pregătește coletul?']]);
  const svg = S.text(S.deseneaza(S.aseaza(S.grafCuDif({ model: d.model, vechi: S.modelDin(idx, 'livrare') }, ctx, {})), { model: d.model, ctx, G, dif: d.dif }));
  assert.match(svg, /data-gol="a:verificare"/);
});

test('„cum a fost” din exemple: „Livrare” de atunci se desenează; diferența până azi e goală (nu s-a schimbat)', () => {
  const r = exemple.procesLa;
  const vechi = S.modelDin(cuElemente(r.elemente, 'livrare'), 'livrare');
  assert.deepStrictEqual(vechi.activitati, ['pregatire', 'predare']);
  assert.deepStrictEqual(S.diferenta(vechi, S.modelDin(idx, 'livrare')).numar, { apare: 0, dispare: 0, schimbat: 0 });
});

test('arătând: locurile dintre cutii, săgețile cu loc de clic și „+”-urile, doar când se cere', () => {
  const m = S.modelDin(idx, 'ofertare');
  const Lz = S.aseaza(S.grafDin(m, ctx, {}));
  assert.ok(Lz.locuri.length >= 3);
  assert.deepStrictEqual(Lz.locuri[0].de, 'start');
  const fara = S.text(S.deseneaza(Lz, { model: m, ctx, G: [] }));
  assert.ok(!fara.includes('data-maner') && !fara.includes('data-muchie'));
  const cu = S.text(S.deseneaza(Lz, { model: m, ctx, G: [], arata: true, manere: true, locAles: `${Lz.locuri[1].de}>${Lz.locuri[1].la}` }));
  assert.ok(cu.includes('data-maner="0"') && cu.includes('data-muchie="start&gt;a:calcul-pret"'));
  assert.match(cu, /class="maner ales"/);
  // 36a: fiecare „+” spune locul lui, nu „între cele două”
  assert.match(cu, /aria-label="Aici, între început și „[^"]+”"/);
  assert.ok(!cu.includes('între cele două'));
  // pe telefon, la fel
  assert.ok(S.aseaza(S.grafDin(m, ctx, { unSir: true }), { orient: 'vert' }).locuri.length >= 3);
});

test('locul unui caz pe diagramă (Zona de lucru, 35a): ce s-a făcut, unde e acum, drumul parcurs; sfârșitul și trimiterea', () => {
  const m = S.modelDin(idx, 'livrare');
  const g = S.grafDin(m, ctx, {});
  // la predare: pregătirea făcută, predarea acum; drumul, de la început până la predare
  let c = S.cazPeGraf(g, m, { stari: { pregatire: 'gata', predare: 'acum' } });
  assert.deepStrictEqual(c.noduri, { start: 'gata', 'a:pregatire': 'gata', 'a:predare': 'acum' });
  assert.deepStrictEqual([...c.muchii].sort(), ['a:pregatire>a:predare', 'start>a:pregatire']);
  // închis la „Refuzat la livrare”: sfârșitul fără rezultat e locul lui; decizia, făcută
  c = S.cazPeGraf(g, m, { stari: { pregatire: 'gata', predare: 'gata' }, sfarsit: 'refuzat', inchis: true });
  assert.strictEqual(c.noduri['sf:refuzat@predare'], 'acum');
  assert.strictEqual(c.noduri['d:predare'], 'gata');
  assert.ok(c.muchii.has('d:predare>sf:refuzat@predare') && !c.muchii.has('d:predare>sf:rezultat'));
  assert.strictEqual(c.noduri['sf:rezultat'], undefined);
  // livrat și trimis în facturare: sfârșitul cu rezultat e trecut, procesul următor e locul lui
  c = S.cazPeGraf(g, m, { stari: { pregatire: 'gata', predare: 'gata' }, sfarsit: 'livrat', trimis: 'facturare', inchis: true });
  assert.deepStrictEqual([c.noduri['sf:rezultat'], c.noduri['p:facturare']], ['gata', 'acum']);
  assert.ok(c.muchii.has('d:predare>sf:rezultat') && c.muchii.has('sf:rezultat>p:facturare'));
  // faza strânsă ține starea activităților ei
  const gf = S.grafDin(m, ctx, { strante: new Set(['expediere']) });
  assert.strictEqual(S.cazPeGraf(gf, m, { stari: { pregatire: 'gata', predare: 'acum' } }).noduri['f:expediere'], 'acum');
  // desenul: semnul „aici e cazul” pe cutia de acum, bifa pe cele făcute, săgețile drumului verzi
  const Lz = S.aseaza(g);
  const svg = S.text(S.deseneaza(Lz, { model: m, ctx, G: [], caz: S.cazPeGraf(g, m, { stari: { pregatire: 'gata', predare: 'acum' } }) }));
  assert.match(svg, /class="nod n-activitate fel-[a-z]+ caz-acum"[^>]*aria-label="Predarea/);
  assert.ok(svg.includes('aici e cazul') && svg.includes('class="facut"') && (svg.match(/class="m parcurs"/g) || []).length === 2);
  // fără caz, nimic din toate acestea
  const fara = S.text(S.deseneaza(Lz, { model: m, ctx, G: [] }));
  assert.ok(!fara.includes('aici e cazul') && !fara.includes('parcurs') && !fara.includes('caz-'));
});

test('locul cazului ca semn (36a): același cât cazul stă pe loc, altul după o mutare; derularea omului se ține doar pe el', () => {
  const m = S.modelDin(idx, 'livrare');
  const g = S.grafDin(m, ctx, {});
  const la = (stari, alt) => S.loculCazului(S.cazPeGraf(g, m, Object.assign({ stari }, alt || {})));
  assert.strictEqual(la({ pregatire: 'acum' }), 'a:pregatire');
  assert.strictEqual(la({ pregatire: 'acum' }), la({ pregatire: 'acum' }), 'același loc, același semn');
  assert.notStrictEqual(la({ pregatire: 'gata', predare: 'acum' }), la({ pregatire: 'acum' }), 'cazul s-a mutat');
  assert.strictEqual(la({ pregatire: 'gata', predare: 'gata' }, { sfarsit: 'refuzat', inchis: true }), 'sf:refuzat@predare');
  assert.deepStrictEqual([S.loculCazului(null), S.loculCazului({ noduri: {} })], ['', '']);
});

test('2.22.0 (macheta 3A): obiectul predat pe săgeată, în starea lui; predarea dintre roluri pe hotar, cu criteriu sau „?”', () => {
  const m = S.modelDin(idx, 'ofertare');
  // din contractul 1.19: „Redactarea ofertei” predă oferta în ciornă, cu criteriul de predare; „Calculul prețului”, niciun obiect
  assert.deepStrictEqual(m.activitate.redactare.predaObiect, { id: 'oferta', cheie: 'obiect:oferta', titlu: 'Ofertă', stare: 'ciornă', necunoscut: false });
  assert.deepStrictEqual([m.activitate['calcul-pret'].predaObiect, m.activitate.redactare.criteriuPredare], [null, 'prețul verificat, PDF-ul în Drive']);
  const g = S.grafDin(m, ctx);
  assert.deepStrictEqual(g.muchii.find((x) => x.de === 'a:redactare' && x.la === 'a:trimitere').preda, { act: 'redactare', text: 'Ofertă · ciornă', t1: 'Ofertă', t2: 'ciornă' });
  // în aceeași bandă: cilindrul și numele, fără predare; culoarul de după „Redactarea ofertei” crește cât numele
  const { L: L1, svg: s1 } = deseneaza(m);
  assert.match(s1, /<g class="obiect" data-obiect="redactare"[^>]*><title>Ofertă, ciornă<\/title>/);
  assert.doesNotMatch(s1, /data-predare=/);
  const mic = S.aseaza(S.grafDin(m, ctx), { orient: 'oriz' });
  assert.ok(L1.g.N['a:trimitere'].x - L1.g.N['a:redactare'].x === mic.g.N['a:trimitere'].x - mic.g.N['a:redactare'].x, 'aceeași așezare');
  const faraObiect = JSON.parse(JSON.stringify(m));
  faraObiect.activitate.redactare.predaObiect = null;
  const L0 = S.aseaza(S.grafDin(faraObiect, ctx), { orient: 'oriz' });
  assert.ok(L1.g.N['a:trimitere'].x - L1.g.N['a:redactare'].x > L0.g.N['a:trimitere'].x - L0.g.N['a:redactare'].x, 'cu obiect, cutiile se depărtează');
  // trimiterea, a altui rol: predarea pe hotar, „✓” cu criteriu, „?” fără
  const m2 = JSON.parse(JSON.stringify(m));
  m2.activitate.trimitere.rol = 'contabil';
  assert.match(deseneaza(m2).svg, /<g class="predare" data-predare="redactare"[^>]*>.*?✓<\/text>.*?predare<\/text>/);
  m2.activitate.redactare.criteriuPredare = null;
  assert.match(deseneaza(m2).svg, /<g class="predare lipsa" data-predare="redactare"[^>]*>.*?\?<\/text>.*?predare fără criteriu<\/text>/);
  // o stare pe care obiectul n-o are: linie punctată („necunoscut”); fără obiecte cerute, nimic din ele
  m2.activitate.redactare.predaObiect = { ...m2.activitate.redactare.predaObiect, stare: 'verificată', necunoscut: true };
  assert.match(deseneaza(m2).svg, /<g class="obiect necunoscut" data-obiect="redactare"/);
  const Lz = S.aseaza(S.grafDin(m2, ctx), {});
  assert.doesNotMatch(S.text(S.deseneaza(Lz, { model: m2, ctx, G: [], obiecte: false })), /data-obiect=|data-predare=/);
  // pe telefon: cilindrul pe săgeata dintre cutii, cu numele în dreapta
  assert.match(deseneaza(m2, { orient: 'vert', unSir: true }).svg, /data-obiect="redactare"/);
});


// 2.42.0 (gesturile pe diagramă; hotărârea lui Liviu, 19 dec.: „lane-urile rămân la fel, se mișcă doar dreptunghiul”)
test('benzile nu se mută singure: ordinea scrisă în proces; la propunere, banda golită rămâne pe locul ei', () => {
  const m = S.modelDin(idx, 'ofertare');
  const cu = (f) => { const x = JSON.parse(JSON.stringify(m)); f(x); return x; };
  // fără ordine scrisă, ordinea în care apar; o activitate mutată la contabil pe prima poziție ar urca banda contabilului
  const mutata = cu((x) => { x.activitate['calcul-pret'].rol = 'contabil'; });
  assert.deepStrictEqual(deseneaza(mutata).g.benzi.map((b) => b.id), ['rol:contabil', 'rol:vanzari']);
  // cu ordinea scrisă, benzile stau cum le vedea omul
  const scrisa = cu((x) => { x.activitate['calcul-pret'].rol = 'contabil'; x.benzi = ['vanzari', 'contabil']; });
  assert.deepStrictEqual(deseneaza(scrisa).g.benzi.map((b) => b.id), ['rol:vanzari', 'rol:contabil']);
  // la propunere: toate activitățile vânzărilor trec la contabil; banda vânzărilor rămâne, goală, pe locul ei
  const toate = cu((x) => { ['calcul-pret', 'redactare', 'trimitere', 'recalculare'].forEach((id) => { x.activitate[id].rol = 'contabil'; }); x.benzi = ['vanzari', 'contabil']; });
  const d = S.diferenta(m, toate);
  const g = S.grafCuDif({ model: d.model, vechi: m }, ctx, {});
  assert.deepStrictEqual(g.benzi.map((b) => b.id), ['rol:vanzari', 'rol:contabil']);
  assert.ok(!g.noduri.some((n) => n.banda === 'rol:vanzari'), 'banda vânzărilor e goală');
  assert.strictEqual(d.dif['a:calcul-pret'], 'schimbat');
  // după păstrare (fără propunere), banda goală nu se mai desenează
  assert.deepStrictEqual(deseneaza(toate).g.benzi.map((b) => b.id), ['rol:contabil']);
});

test('activitatea e un dreptunghi cu colțuri drepte; subprocesul la fel, cu câte o linie dublă doar la stânga și la dreapta (2.43.2)', () => {
  const { svg } = deseneaza(S.modelDin(idx, 'livrare'), { desfacute: new Set() });
  assert.match(svg, /class="nod n-activitate[^"]*"[^>]*>\s*<rect class="corp"[^>]* rx="0"/);
  assert.match(svg, /class="nod n-subproces[^"]*"[^>]*>\s*<rect class="corp"[^>]* rx="0"[^>]*>(<\/rect>)?\s*<path class="corp2" d="M[\d.]+ [\d.]+V[\d.]+M[\d.]+ [\d.]+V[\d.]+"/);
  assert.doesNotMatch(svg, /class="nod n-subproces[^"]*"[^>]*>\s*<rect class="corp"[^>]*>(<\/rect>)?\s*<rect class="corp2"/);
});

test('2.44.0: activitatea și subprocesul sunt pătrate, fără iconiță, cu textul la mijloc; obiectul de pe săgeată, numele deasupra stării', () => {
  const m = S.modelDin(idx, 'livrare');
  const { L: Lz, svg } = deseneaza(m, { desfacute: new Set() });
  ['a:pregatire', 'a:predare'].forEach((id) => assert.strictEqual(Lz.g.N[id].w, Lz.g.N[id].h, id));
  assert.strictEqual(Lz.g.N['s:retur'].w, Lz.g.N['s:retur'].h);
  const nod = (id) => svg.match(new RegExp(`data-nod="${id}"[\\s\\S]*?</g>(?=<g class="nod|<g class="peste|</svg>)`))[0];
  assert.doesNotMatch(nod('a:pregatire'), /class="ic"/);
  assert.doesNotMatch(nod('s:retur'), /class="ic"/);
  assert.match(nod('a:pregatire'), /<text class="tt"[^>]*text-anchor="middle"/);
  // pe telefon, la fel de pătrate
  const v = deseneaza(m, { orient: 'vert', unSir: true }).L;
  assert.strictEqual(v.g.N['a:pregatire'].w, v.g.N['a:pregatire'].h);
  // obiectul: „Ofertă” deasupra, „ciornă” dedesubt; culoarul cât rândul cel mai lung, nu cât „Ofertă · ciornă”
  const o = S.modelDin(idx, 'ofertare');
  const { L: Lo, svg: so } = deseneaza(o);
  assert.match(so, /<tspan class="o">Ofertă<\/tspan><\/text><text[^>]*><tspan class="s">ciornă<\/tspan>/);
  const gol = Lo.g.N['a:trimitere'].x - Lo.g.N['a:trimitere'].w / 2 - (Lo.g.N['a:redactare'].x + Lo.g.N['a:redactare'].w / 2);
  assert.ok(gol < S.estimare('Ofertă · ciornă', '650 12.5px Inter') + 56, `culoarul ${gol}`);
});

test('2.44.0: ramura care se întoarce în șir și pornește în altă bandă stă în coloana deciziei, cu o săgeată dreaptă; șirul nu se lungește', () => {
  const m = JSON.parse(JSON.stringify(S.modelDin(idx, 'livrare')));
  const d = m.activitate.predare.decizie;
  Object.assign(d, { ia: null, iaDinAfara: false, iesiri: d.iesiri.filter((e) => e.duce.fel !== 'sfarsit') });
  m.activitate.predare.asteapta = null;
  Object.assign(m.subprocese[0], { apoi: null, responsabil: 'contabil' });
  m.activitate['primire-retur'].rol = 'contabil';
  const { L: Lz } = deseneaza(m);
  const N = Lz.g.N;
  assert.strictEqual(N['s:retur'].col, N['d:predare'].col);
  assert.strictEqual(N['sf:rezultat'].col, N['d:predare'].col + 1);
  assert.strictEqual(Lz.g.muchii.find((x) => x.de === 'd:predare' && x.la === 's:retur').k, 'W');
  // în aceeași bandă cu decizia, ramura rămâne după ea
  m.activitate['primire-retur'].rol = 'vanzari';
  m.subprocese[0].responsabil = 'vanzari';
  const N2 = deseneaza(m).L.g.N;
  assert.strictEqual(N2['s:retur'].col, N2['d:predare'].col + 1);
});

// 2.45.0: forma exemplului lui Liviu (o decizie cu trei ieșiri: drumul principal, o ramură în banda ei care se întoarce,
// una în banda de dedesubt care se întoarce), cu nume inventate
function formaCuTreiIesiri() {
  const m = JSON.parse(JSON.stringify(S.modelDin(idx, 'livrare')));
  const act = (titlu, rol, extra = {}) => Object.assign(JSON.parse(JSON.stringify(m.activitate.pregatire)), { titlu, rol, pasi: [], procedura: '', pasiProcedurii: [] }, extra);
  Object.assign(m, { faze: [], din_afara: [], activitati: ['contactare', 'cerere', 'aprobare'] });
  m.activitate = {
    contactare: act('Contactarea clientului', 'vanzari', { decizie: { intrebare: 'E leadul calificat?', ia: null, iaDinAfara: false, iesiri: [
      { eticheta: 'calificat', duce: { fel: 'mai-departe', id: null } },
      { eticheta: 'necalificat', duce: { fel: 'subproces', id: 'nec' } },
      { eticheta: 'special', duce: { fel: 'subproces', id: 'spec' } }] } }),
    cerere: act('Cererea aprobării', 'vanzari'),
    aprobare: act('Aprobarea', 'contabil'),
    mesaj: act('Mesajul către prospect', 'vanzari', { predaObiect: { titlu: 'Lead', stare: 'pierdut' } }),
    dimensiune: act('Dimensiunea nouă', 'contabil'),
  };
  m.subprocese = [
    { id: 'nec', cheie: 'subproces:livrare/nec', titlu: 'Prospect necalificat', responsabil: 'vanzari', cand: 'necalificat', dupa: null, apoi: 'cerere', activitati: ['mesaj'] },
    { id: 'spec', cheie: 'subproces:livrare/spec', titlu: 'Dimensiune nouă', responsabil: 'contabil', cand: 'special', dupa: null, apoi: 'cerere', activitati: ['dimensiune'] },
  ];
  return m;
}

test('2.45.0, varianta A: un singur rând pe bandă; drumul principal pe sus; ramura de dedesubt din vârful de jos; întoarcerile se unesc', () => {
  const m = formaCuTreiIesiri();
  for (const desf of [new Set(), new Set(['nec', 'spec'])]) {
    const { g, L: Lz, svg } = deseneaza(m, { desfacute: desf });
    const N = g.N;
    const nec = desf.size ? 'a:mesaj@nec' : 's:nec';
    const spec = desf.size ? 'a:dimensiune@spec' : 's:spec';
    const k = (de, la) => g.muchii.find((x) => x.de === de && x.la === la).k;
    // fiecare bandă, un singur rând
    assert.ok(g.noduri.every((n) => n.rand === 0), 'niciun al doilea rând');
    // ramura din banda deciziei, imediat după ea, pe rândul șirului; drumul principal o ocolește pe sus
    assert.strictEqual(N[nec].col, N['d:contactare'].col + 1);
    assert.strictEqual(k('d:contactare', nec), 'A');
    assert.strictEqual(k('d:contactare', 'a:cerere'), 'S');
    const sus = g.muchii.find((x) => x.k === 'S').pts;
    assert.ok(sus[0][1] < N['d:contactare'].y && sus[sus.length - 1][1] < N['a:cerere'].y, 'iese prin vârful de sus și intră pe sus');
    // ramura din banda de dedesubt, în coloana deciziei, drept în jos
    assert.strictEqual(N[spec].col, N['d:contactare'].col);
    assert.strictEqual(k('d:contactare', spec), 'W');
    // întoarcerile intră prin stânga cutiei, în același loc, cu un punct de unire
    assert.strictEqual(k(spec, 'a:cerere'), 'R');
    const cap = (de) => g.muchii.find((x) => x.de === de && x.la === 'a:cerere').pts.slice(-1)[0];
    assert.deepStrictEqual(cap(spec), cap(nec));
    assert.strictEqual(Lz.unire.length, 1);
    assert.match(svg, /<circle class="unire"/);
  }
  // obiectul, lângă cine îl predă: pe săgeata dreaptă de după „Mesajul către prospect”
  const { g: g2, svg: s2 } = deseneaza(m, { desfacute: new Set(['nec']) });
  const iese = g2.muchii.find((x) => x.de === 'a:mesaj@nec').pts;
  assert.strictEqual(iese.length, 2);
  const xc = Number(/<g class="obiect"[^>]*>(?:<title>[^<]*<\/title>)?<path class="ob-corp" d="M([\d.]+)/.exec(s2)[1]) + 10;
  assert.ok(xc - iese[0][0] < 80, 'cilindrul imediat după cutie');
  // pe telefon, ca înainte: o singură coloană, ramurile alături
  const { g: g3 } = deseneaza(m, { orient: 'vert', unSir: true });
  assert.ok(!g3.muchii.some((x) => x.k === 'S' || x.k === 'R'));
});

test('2.46.0, decizie după decizie: două romburi la rând, fiecare cu întrebarea și răspunsurile lui; al doilea în banda celui care îl ia', () => {
  const m = formaCuTreiIesiri();
  m.activitate.contactare.decizie = { intrebare: 'Leadul e calificat?', ia: null, iaDinAfara: false, iesiri: [
    { eticheta: 'nu', duce: { fel: 'subproces', id: 'nec' } },
    { eticheta: 'da', duce: { fel: 'decizie', id: null }, decizie: { intrebare: 'Produsul e special?', ia: null, iaDinAfara: false, iesiri: [
      { eticheta: 'da', duce: { fel: 'subproces', id: 'spec' } },
      { eticheta: 'nu', duce: { fel: 'mai-departe', id: null } }] } }] };
  for (const desf of [new Set(), new Set(['nec', 'spec'])]) {
    const { g, svg } = deseneaza(m, { desfacute: desf });
    const N = g.N;
    const spec = desf.size ? 'a:dimensiune@spec' : 's:spec';
    const k = (de, la) => (g.muchii.find((x) => x.de === de && x.la === la) || {});
    // drumul principal: activitatea, primul romb, al doilea romb, cererea
    assert.deepStrictEqual(g.P.slice(1, 5), ['a:contactare', 'd:contactare', 'd:contactare.1', 'a:cerere']);
    assert.strictEqual(k('d:contactare', 'd:contactare.1').eticheta, 'da');
    assert.strictEqual(k('d:contactare.1', 'a:cerere').eticheta, 'nu');
    // „nu” la prima: ramura ei pleacă din primul romb; „da” la a doua: din al doilea, drept în jos, în banda de dedesubt
    assert.strictEqual(g.muchii.find((x) => x.la === (desf.size ? 'a:mesaj@nec' : 's:nec')).de, 'd:contactare');
    assert.strictEqual(k('d:contactare.1', spec).k, 'W');
    assert.strictEqual(N[spec].col, N['d:contactare.1'].col);
    assert.match(svg, /Leadul e/);
    assert.match(svg, /Produsul e/);
  }
  // al doilea romb îl ia alt rol: stă în banda lui
  m.activitate.contactare.decizie.iesiri[1].decizie.ia = 'contabil';
  const { g: g2 } = deseneaza(m);
  assert.strictEqual(g2.N['d:contactare.1'].banda, 'rol:contabil');
  // o decizie de după alta care nu e pe drumul principal atârnă sub cea dinaintea ei
  const m3 = formaCuTreiIesiri();
  m3.activitate.contactare.decizie = { intrebare: 'Leadul e calificat?', ia: null, iaDinAfara: false, iesiri: [
    { eticheta: 'da', duce: { fel: 'mai-departe', id: null } },
    { eticheta: 'nu', duce: { fel: 'decizie', id: null }, decizie: { intrebare: 'Revine peste o lună?', ia: null, iaDinAfara: false, iesiri: [
      { eticheta: 'da', duce: { fel: 'subproces', id: 'nec' } },
      { eticheta: 'nu', duce: { fel: 'sfarsit', id: 'refuzat' } }] } }] };
  m3.subprocese = m3.subprocese.slice(0, 1);
  const { g: g3 } = deseneaza(m3);
  assert.ok(!g3.P.includes('d:contactare.1'));
  assert.deepStrictEqual([g3.N['d:contactare.1'].col, g3.muchii.find((x) => x.la === 'd:contactare.1').k], [g3.N['d:contactare'].col, 'V']);
  assert.ok(g3.muchii.some((x) => x.de === 'd:contactare.1' && x.la === 'sf:refuzat@contactare.1'));
  // ieșirile de la capăt, cu drumul
  assert.deepStrictEqual(S.iesiriFinale(m3.activitate.contactare.decizie).map((e) => e.eticheta), ['da', 'nu › da', 'nu › nu']);
});

test('2.45.0: întoarcerile spre aceeași cutie, pe dedesubt, intră prin același loc, unite pe coridor', () => {
  const m = formaCuTreiIesiri();
  // a doua ramură de dedesubt nu mai poate sta sub decizie (locul e luat): se întoarce pe coridor
  m.activitate.contactare.decizie.iesiri.push({ eticheta: 'separator', duce: { fel: 'subproces', id: 'sep' } });
  m.activitate.separator = JSON.parse(JSON.stringify(m.activitate.dimensiune));
  m.subprocese.push({ id: 'sep', cheie: 'subproces:livrare/sep', titlu: 'Separator', responsabil: 'contabil', cand: 'separator', dupa: null, apoi: 'cerere', activitati: ['separator'] });
  m.activitate.contactare.decizie.iesiri.push({ eticheta: 'altul', duce: { fel: 'subproces', id: 'alt' } });
  m.activitate.altul = JSON.parse(JSON.stringify(m.activitate.dimensiune));
  m.subprocese.push({ id: 'alt', cheie: 'subproces:livrare/alt', titlu: 'Altul', responsabil: 'contabil', cand: 'altul', dupa: null, apoi: 'cerere', activitati: ['altul'] });
  const { g, L: Lz } = deseneaza(m);
  const intra = g.muchii.filter((x) => x.la === 'a:cerere' && x.intoarcere);
  const pe = intra.filter((x) => x.k === 'C');
  assert.ok(pe.length >= 2, intra.map((x) => `${x.de}:${x.k}`).join(' '));
  assert.strictEqual(new Set(pe.map((x) => JSON.stringify(x.pts.slice(-1)[0]))).size, 1, 'același loc de intrare');
  assert.strictEqual(new Set(pe.map((x) => x.c.join())).size, 1, 'aceeași pistă pe coridor');
  assert.ok(Lz.unire.length >= 1);
  assert.ok(g.noduri.every((n) => n.rand === 0), 'tot un singur rând');
});

test('„+” pentru gesturi: și pe săgețile propunerii și în subprocesul desfăcut, nu între activitate și decizia ei; locul adăugării', () => {
  const m = S.modelDin(idx, 'livrare');
  const nou = JSON.parse(JSON.stringify(m));
  nou.activitati.splice(1, 0, 'cantarire');
  nou.activitate.cantarire = { titlu: 'Cântărirea', rol: 'vanzari', fel_de_lucru: 'manual', unelte: [], pasi: [] };
  const d = S.diferenta(m, nou);
  const g = S.grafCuDif({ model: d.model, vechi: m }, ctx, { desfacute: new Set(['retur']) });
  const Lz = S.aseaza(g, {});
  const loc = Lz.locuri.map((l) => `${l.de}>${l.la}`);
  assert.ok(loc.includes('a:pregatire>a:cantarire') && loc.includes('a:cantarire>a:predare'), 'pe săgețile noi');
  assert.ok(!loc.includes('a:predare>d:predare'), 'nu între activitate și decizia ei');
  assert.ok(loc.includes('d:predare>a:primire-retur@retur'), 'la intrarea în subprocesul desfăcut');
  assert.deepStrictEqual(S.loculAdaugarii(g, 'start', 'a:pregatire'), { sub: null, dupa: null });
  assert.deepStrictEqual(S.loculAdaugarii(g, 'a:cantarire', 'a:predare'), { sub: null, dupa: 'cantarire' });
  assert.deepStrictEqual(S.loculAdaugarii(g, 'd:predare', 'sf:rezultat'), { sub: null, dupa: 'predare' });
  assert.deepStrictEqual(S.loculAdaugarii(g, 'd:predare', 'a:primire-retur@retur'), { sub: 'retur', dupa: null });
  const intoarcere = g.muchii.find((x) => x.de === 'a:primire-retur@retur');
  assert.deepStrictEqual(S.loculAdaugarii(g, intoarcere.de, intoarcere.la), { sub: 'retur', dupa: 'primire-retur' });
  assert.strictEqual(S.loculAdaugarii(g, 'nu-e', 'start'), null);
  // benzile trimise cu gestul: doar ale rolurilor, fără cei din afară
  assert.deepStrictEqual(S.benzileVazute(Lz), ['vanzari']);
  assert.strictEqual(S.bandaLa(Lz, (Lz.benzi[1].v0 + Lz.benzi[1].v1) / 2).id, 'rol:vanzari');
  // o activitate scoasă n-are „+” lângă ea
  const fara = JSON.parse(JSON.stringify(m));
  fara.activitati = ['predare'];
  delete fara.activitate.pregatire;
  const d2 = S.diferenta(m, fara);
  const L2 = S.aseaza(S.grafCuDif({ model: d2.model, vechi: m }, ctx, {}), {});
  assert.ok(!L2.locuri.some((l) => l.de === 'a:pregatire' || l.la === 'a:pregatire'));
});
