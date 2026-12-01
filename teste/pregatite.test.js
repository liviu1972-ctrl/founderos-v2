'use strict';
// Lista lucrului pregătit (`nucleu/pregatite.js`, raportul 105, §2): fiecare gest al fiecărui fel are o operație a
// contractului sau o cale tratată de server; funcțiile comune care transformă date (alegerile, diferențele, verificarea
// refacerii, tabelul) au testul lor. Pagina (`pagina/gesturi.js`) are un control pentru fiecare gest din listă (ETICHETE
// și ACTIUNI) și cheamă operațiile din listă; tabelul din specificație (§13) e întocmai cel al listei.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const P = require('../nucleu/pregatite');
const forma = require('../contract/verifica');

const SERVER = fs.readFileSync(path.join(__dirname, '..', 'nucleu', 'server-interfata.js'), 'utf8');
// O cale e tratată de server când ruta lui o numește întocmai (`p === '/server/…'`); metoda e GET sau POST.
const tratata = (cale) => {
  const [metoda, drum] = cale.split(' ');
  return ['GET', 'POST'].includes(metoda) && SERVER.includes(`p === '${drum}'`);
};

test('fiecare gest al fiecărui fel are o operație a contractului sau o cale tratată de server; nimic în afara listei', () => {
  assert.deepStrictEqual(P.GESTURI, forma.GESTURI);
  for (const [fel, f] of Object.entries(P.FELURI)) {
    assert.ok(f.cheie instanceof RegExp && f.nume && f.unde && f.tine, fel);
    for (const [gest, g] of Object.entries(f.gesturi)) {
      const unde = `${fel}/${gest}`;
      assert.ok(P.GESTURI.includes(gest), `${unde}: gestul e în GESTURI`);
      assert.ok(!!g.operatie !== !!g.cale, `${unde}: fie operație, fie cale`);
      if (g.operatie) assert.ok(forma.OPERATII[g.operatie], `${unde}: „${g.operatie}” e o operație a contractului`);
      if (g.cale) {
        assert.ok(tratata(g.cale), `${unde}: „${g.cale}” e tratată de server`);
        assert.ok(['predare', 'model'].includes(g.fel) || g.apoi, `${unde}: o cale spune de ce nu e operație (fel) sau ce operație scrie după ea (apoi)`);
      }
      if (g.apoi) assert.ok(forma.OPERATII[g.apoi], `${unde}: „${g.apoi}” e o operație a contractului`);
      if (g.alegere) assert.ok(forma.OPERATII['propus.lasa'].poate.alegere.includes(g.alegere), `${unde}: alegerea e a lui propus.lasa`);
    }
  }
  // operațiile lucrului pregătit sunt folosite de listă
  const folosite = new Set(Object.values(P.FELURI).flatMap((f) => Object.values(f.gesturi).flatMap((g) => [g.operatie, g.apoi]).filter(Boolean)));
  for (const op of Object.keys(forma.OPERATII).filter((n) => n.startsWith('propus.'))) assert.ok(folosite.has(op), `${op} e a unui gest`);
  // lista pentru pagină, fără expresii
  const pub = P.publica();
  assert.deepStrictEqual(Object.keys(pub), Object.keys(P.FELURI));
  assert.ok(!JSON.stringify(pub).includes('cheie'), 'fără expresiile cheilor');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(pub)), pub, 'doar date JSON');
});

test('felul după cheie; un gest fără obiect la fel: „validare”', () => {
  assert.strictEqual(P.felul('propus:t-20261201-abcd2345/2'), 'task-propus');
  for (const k of ['propus:t-20261201-abcd2345/123', 'propus:x/1', 'altceva', null]) assert.throws(() => P.felul(k), (e) => e.cod === 'inexistent' && e.camp === 'cheie', String(k));
  assert.throws(() => P.gestul('task-propus', 'scoate'), (e) => e.cod === 'validare' && e.message === '„scoate” nu are obiect la taskul propus de o rulare.');
  assert.strictEqual(P.gestul('task-propus', 'pastreaza').operatie, 'propus.pastreaza');
});

test('tabelul gesturilor: un rând pe fel, o coloană pe gest, „—” unde gestul n-are obiect', () => {
  const t = P.tabel().split('\n');
  assert.strictEqual(t[0], '| Lucrul pregătit | Păstrează | Corectează | Scoate | Nu acum | Nu e cazul | Am făcut deja | Bagheta | Discut în chat | Mă răzgândesc |');
  assert.strictEqual(t[1], '|---|---|---|---|---|---|---|---|---|---|');
  assert.strictEqual(t[2], '| Taskul propus de o rulare (Pagina omului, la asistent) | `propus.pastreaza` | `propus.schimba` | — | `propus.lasa` | `propus.lasa` | `propus.lasa` | `POST /server/bagheta`, apoi `propus.schimba` | `POST /server/subiect` | `propus.razgandeste` |');
  assert.strictEqual(t.length, 2 + Object.keys(P.FELURI).length);
});

test('alegerile, în forma comună: evenimentele din 1.14 și din 1.16; cele mai noi întâi; textul gata scris', () => {
  const k = 'propus:t-20261201-abcd2345/1';
  const ev = (la, x) => ({ la, de: 'om:sorina', tip: 'propus', ce: 'A lăsat propunerea „Plătește factura de făină”: făcut deja.', client: 'interfata:baza', propus: k, ...x });
  const ist = [
    ev('2026-11-30T08:00:00Z', { alegere: 'facut' }),                          // 1.14
    ev('2026-11-30T08:01:00Z', { alegere: null }),                             // 1.14, „Anulează”
    ev('2026-12-01T07:00:00Z', { gest: 'corecteaza', prin: 'om', schimbat: { ziLucru: ['2026-12-03', '2026-12-04'] } }),
    ev('2026-12-01T07:01:00Z', { gest: 'bagheta', prin: 'bagheta', rand: 'fă-l de 10 minute', schimbat: { durataMin: [20, 10] } }),
    ev('2026-12-01T07:02:00Z', { gest: 'nu-acum', alegere: 'nu-acum', pana: '2026-12-02' }),
    ev('2026-12-01T07:03:00Z', { gest: 'nu-e-cazul', alegere: 'nu-e-cazul', motiv: 'am plătit-o ieri din aplicație' }),
    ev('2026-12-01T07:04:00Z', { gest: 'razgandire', alegere: null, sters: 't-20261201-xyz98765' }),
    ev('2026-12-01T07:05:00Z', { gest: 'pastreaza', task: 't-20261201-xyz98765', schimbat: { titlu: ['Plătește factura de făină', 'Plătește factura morii'] } }),
    { la: '2026-12-01T07:06:00Z', de: 'om:sorina', tip: 'comentariu', ce: 'Altceva.' },
  ];
  const a = P.alegeri('task-propus', { istoric: ist, titluri: new Map([[k, 'Plătește factura de făină']]) });
  assert.deepStrictEqual(a.map((x) => [x.gest, x.text]), [
    ['pastreaza', 'Păstrat, titlul: „Plătește factura morii”'],
    ['razgandire', 'Răzgândit: taskul s-a șters, propunerea e iar de ales'],
    ['nu-e-cazul', 'Nu e cazul: „am plătit-o ieri din aplicație”'],
    ['nu-acum', 'Nu acum: revine pe 2 dec.'],
    ['bagheta', 'Cu bagheta („fă-l de 10 minute”): 20 → 10 minute'],
    ['corecteaza', 'Corectat: mutat de joi pe vineri'],
    ['razgandire', 'Răzgândit: propunerea e iar de ales'],
    ['facut', 'Făcut deja'],
  ]);
  for (const x of a) assert.deepStrictEqual(Object.keys(x), Object.keys(forma.PARTI.alegereGest), 'forma AlegereGest');
  assert.deepStrictEqual([a[2].motiv, a[4].rand, a[0].titlu, a[0].tinta, a[0].de], ['am plătit-o ieri din aplicație', 'fă-l de 10 minute', 'Plătește factura de făină', k, 'om:sorina']);
  assert.deepStrictEqual(P.alegeri('proiect-pregatit', { istoric: ist }), [], 'un fel fără implementare: nimic');
  assert.deepStrictEqual(P.alegeri('task-propus', null), []);
});

test('bagheta: verificarea răspunsului (chei străine, altă parte, date, plafoane); diferențele și schimbările gata de trimis', () => {
  const vechi = { cheie: 'propunere', titlu: 'Lista de cumpărături', ziLucru: '2026-12-03', durataMin: 20 };
  const bun = { cheie: 'propunere', titlu: '  Lista  de cumpărături ', ziLucru: '2026-12-04', durataMin: 10 };
  const nou = P.valideazaRefacerea('task-propus', vechi, bun);
  assert.deepStrictEqual(nou, { cheie: 'propunere', titlu: 'Lista de cumpărături', ziLucru: '2026-12-04', durataMin: 10 });
  const rau = (x) => assert.throws(() => P.valideazaRefacerea('task-propus', vechi, x), (e) => e.cod === 'validare', JSON.stringify(x));
  rau({ ...bun, responsabil: 'om:x' });
  rau({ ...bun, cheie: 'alta' });
  rau({ cheie: 'propunere', titlu: 'x', ziLucru: null });
  rau({ ...bun, ziLucru: '2026-02-30' });
  rau({ ...bun, ziLucru: 'joi' });
  rau({ ...bun, durataMin: 4 });
  rau({ ...bun, durataMin: 481 });
  rau({ ...bun, durataMin: 12.5 });
  rau({ ...bun, titlu: 'x'.repeat(201) });
  rau({ ...bun, titlu: '' });
  rau([bun]);
  rau(null);
  const d = P.diferente(vechi, nou);
  assert.deepStrictEqual(d, [{ parte: 'propunere', camp: 'ziLucru', vechi: '2026-12-03', nou: '2026-12-04' }, { parte: 'propunere', camp: 'durataMin', vechi: 20, nou: 10 }]);
  assert.deepStrictEqual(P.schimbariDin(d), [{ parte: 'propunere', campuri: { ziLucru: '2026-12-04', durataMin: 10 } }]);
  assert.strictEqual(P.rezumatDiferente(d), 'ziua: joi → vineri; 20 → 10 minute');
  assert.deepStrictEqual(P.diferente(vechi, { ...vechi }), []);
  assert.strictEqual(P.rezumatDiferente([]), 'Nimic de schimbat.');
  // forma cu părți (proiectul pregătit, tranșa 2): o parte scoasă și una nouă
  const pv = { parti: [{ cheie: 'livrabil:a', titlu: 'A' }, { cheie: 'livrabil:b', titlu: 'B' }] };
  const pn = { parti: [{ cheie: 'livrabil:a', titlu: 'A' }, { titlu: 'C' }] };
  assert.deepStrictEqual(P.diferente(pv, pn), [{ parte: 'livrabil:b', fel: 'scos' }, { parte: null, fel: 'nou' }]);
  assert.deepStrictEqual(P.schimbariDin(P.diferente(pv, pn)), [{ scoate: 'livrabil:b' }]);
  assert.throws(() => P.schemaRefacerii('proiect-pregatit', {}), (e) => e.cod === 'validare');
});

// ---------- pagina (pasul 6 din §9) ----------

const PAGINA = path.join(__dirname, '..', 'interfete', 'baza', 'pagina');
const Gesturi = require(path.join(PAGINA, 'gesturi.js'));

test('pagina: fiecare gest al fiecărui fel are control în pagină (ETICHETE, ACTIUNI); meniul „Altceva” e din listă; app.js încarcă piesa înaintea Paginii omului', () => {
  for (const [fel, f] of Object.entries(P.publica())) {
    for (const gest of Object.keys(f.gesturi)) {
      assert.ok(Gesturi.ETICHETE[gest], `${fel}/${gest}: are etichetă`);
      assert.strictEqual(typeof Gesturi.ACTIUNI[gest], 'function', `${fel}/${gest}: are acțiune`);
    }
    assert.ok(Gesturi.ETICHETE.pastreaza.text[fel], `${fel}: „Păstrează” are textul felului`);
    for (const x of f.gesturi.bagheta ? f.gesturi.bagheta.exemple : []) assert.strictEqual(typeof Gesturi.EXEMPLE[x], 'function', `${fel}: exemplul „${x}” are text`);
    for (const x of f.gesturi['nu-acum'] ? f.gesturi['nu-acum'].pana : []) assert.ok(Gesturi.CAND[x], `${fel}: „Nu acum” până „${x}”`);
  }
  for (const g of P.GESTURI) assert.ok(Gesturi.ETICHETE[g] && Gesturi.ACTIUNI[g], `${g}: control în pagină, pentru orice fel`);
  assert.ok(Gesturi.MENIU.every((x) => P.GESTURI.includes(x)));
  // `index.html` rămâne cel comun cu Zona de lucru: piesa o încarcă app.js, înainte de omul.js
  const app = fs.readFileSync(path.join(PAGINA, 'app.js'), 'utf8');
  const piese = /const pieseleAplicatiei = [^\n]+\n[^\n]+/.exec(app)[0];
  assert.ok(piese.includes("incarcaScript('gesturi.js')") && piese.indexOf('gesturi.js') < piese.indexOf('omul.js'), piese);
  assert.ok(!fs.readFileSync(path.join(PAGINA, 'index.html'), 'utf8').includes('gesturi.js'));
  // în pagină nu e scrisă nicio operație a lucrului pregătit: vin din listă
  assert.ok(!/propus\.(pastreaza|schimba|lasa|razgandeste)/.test(fs.readFileSync(path.join(PAGINA, 'gesturi.js'), 'utf8').replace(/^\s*\/\/.*$/gm, '')));
  assert.ok(!/propus\.(pastreaza|lasa|razgandeste)|'task\.creeaza', Object\.assign\(\{ titlu: x\.titlu/.test(fs.readFileSync(path.join(PAGINA, 'omul.js'), 'utf8').replace(/^\s*\/\/.*$/gm, '')), 'omul.js nu mai scrie direct propunerile');
});

// O pagină de probă pentru componentă: elemente simple, cu ascultătorii lor; serverul și scrierile, înlocuite.
function paginaDeProba({ bagheta } = {}) {
  const h = (tag, atr, ...copii) => {
    const e = { tag, atr: {}, la: {}, copii: [], value: '', addEventListener(t, f) { this.la[t] = f; }, focus() {}, setSelectionRange() {} };
    for (const [k, v] of Object.entries(atr || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith('la')) e.la[k.slice(2)] = v; else e.atr[k] = v;
      if (k === 'value') e.value = v;
    }
    const pune = (c) => { if (c == null || c === false) return; if (Array.isArray(c)) c.forEach(pune); else e.copii.push(c); };
    copii.forEach(pune);
    return e;
  };
  const scrieri = [];
  const cereri = [];
  const pagina = {
    h, ic: () => null, spune: () => {}, anunta: (m) => { throw new Error(`anunț: ${m}`); }, L: { ziRelativa: () => 'azi' },
    scrie: (nume, intrare, o) => { scrieri.push([nume, intrare]); if (o && o.dupa) o.dupa({}); return Promise.resolve({}); },
    cere: (metoda, cale, corp) => {
      cereri.push([metoda, cale, corp]);
      if (cale === '/contract/gesturi') return Promise.resolve({ json: { contract: '1.16', feluri: P.publica() } });
      if (cale === '/server/subiect' && metoda === 'GET') return Promise.resolve({ json: { subiect: null } });
      if (cale === '/server/subiect') return Promise.resolve({ json: { subiect: { ...corp, titlu: 'x', la: '2026-12-01T07:00:00Z', expira: '2026-12-01T09:00:00Z' } } });
      if (cale === '/server/subiect/scoate') return Promise.resolve({ json: { subiect: null } });
      if (cale === '/server/bagheta') return Promise.resolve({ json: bagheta });
      return Promise.resolve({ json: {} });
    },
  };
  return { pagina, scrieri, cereri };
}
const toate = (e, f) => (!e || typeof e !== 'object' ? [] : [...(f(e) ? [e] : []), ...(e.copii || []).flatMap((c) => toate(c, f))]);
const text = (e) => (typeof e === 'string' ? e : !e || typeof e !== 'object' ? '' : (e.atr.text || '') + e.copii.map(text).join(''));
const buton = (e, t) => toate(e, (x) => x.tag === 'button' && text(x) === t)[0];
const apasa = (b) => b.la.click({ currentTarget: b, stopPropagation() {} });
const pas = () => new Promise((r) => setImmediate(r));

test('pagina: gesturile cheamă operațiile din listă; „Discut în chat” trimite doar felul și cheia; bagheta (apelul înlocuit) nu scrie până la „Păstrează schimbarea”', async () => {
  const fals = { contains: () => false, getElementById: () => null, addEventListener: () => {}, body: { appendChild: () => {} }, querySelectorAll: () => [] };
  const inainte = global.document;
  global.document = fals;
  try {
    const cheie = 'propus:t-20261201-abcd2345/2';
    const schimbari = [{ parte: 'propunere', campuri: { ziLucru: '2026-12-04' } }];
    const { pagina, scrieri, cereri } = paginaDeProba({ bagheta: { cerere: 'refa', fel: 'task-propus', cheie, propunere: {}, diferente: [{ parte: 'propunere', camp: 'ziLucru', vechi: '2026-12-03', nou: '2026-12-04' }], schimbari, rezumat: 'ziua: joi → vineri', cost: null, model: 'x' } });
    const G = Gesturi.creeaza(pagina, { randeaza: () => {} });
    const o = { fel: 'task-propus', cheie, titlu: 'Plătește factura de făină', personaj: 'Ada', cui: 'Adei', parte: 'propunere' };
    assert.strictEqual(G.rand(o), null, 'fără lista din program, niciun gest');
    await pas();
    const r = G.rand(o);
    assert.deepStrictEqual(toate(r, (x) => x.atr.role === 'menuitem').map((x) => x.atr['data-gest']), ['nu-acum', 'facut', 'bagheta', 'in-chat'], 'meniul, din listă, în ordinea machetei');
    assert.deepStrictEqual(toate(r, (x) => x.tag === 'button' && !x.atr.role).map(text), ['Păstrează', 'Altceva', 'Nu e cazul']);
    const din = (g) => toate(r, (x) => x.atr['data-gest'] === g)[0];
    const zi = (n) => { const d = new Date(); const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

    apasa(buton(r, 'Păstrează'));
    apasa(din('nu-acum'));
    apasa(din('facut'));
    apasa(buton(r, 'Nu e cazul'));
    await pas();
    assert.deepStrictEqual(scrieri.splice(0), [
      ['propus.pastreaza', { cheie }],
      ['propus.lasa', { cheie, alegere: 'nu-acum', pana: zi(1) }],
      ['propus.lasa', { cheie, alegere: 'facut' }],
      ['propus.lasa', { cheie, alegere: 'nu-e-cazul' }],
    ]);
    assert.ok(G.alesAcum(cheie), 'rândul ales rămâne pe loc cât e deschisă pagina');
    // „de ce”, după „Nu e cazul”: aceeași alegere, cu motivul
    const dc = G.deCe(o);
    toate(dc, (x) => x.tag === 'input')[0].value = '  am plătit-o ieri  ';
    apasa(buton(dc, 'Gata'));
    assert.deepStrictEqual(scrieri.splice(0), [['propus.lasa', { cheie, alegere: 'nu-e-cazul', motiv: 'am plătit-o ieri' }]]);
    assert.strictEqual(G.deCe(o), null);
    apasa(buton(G.dupaAlegere(o), 'Mă răzgândesc'));
    assert.deepStrictEqual(scrieri.splice(0), [['propus.razgandeste', { cheie }]]);

    // corectarea pe loc: un clic face câmpul; Enter scrie doar ce s-a schimbat
    apasa(G.peLoc({ ...o, camp: 'titlu', valoare: o.titlu, text: o.titlu, eticheta: 'Titlul' }));
    const camp = G.peLoc({ ...o, camp: 'titlu', valoare: o.titlu, text: o.titlu, eticheta: 'Titlul' });
    assert.strictEqual(camp.tag, 'input');
    camp.value = 'Plătește factura morii';
    camp.la.keydown({ key: 'Enter', preventDefault() {} });
    assert.deepStrictEqual(scrieri.splice(0), [['propus.schimba', { cheie, schimbari: [{ parte: 'propunere', campuri: { titlu: 'Plătește factura morii' } }] }]]);

    // „Discut în chat”: doar felul și cheia; semnul apare; o alegere pe el îl scoate
    apasa(din('in-chat'));
    await pas();
    assert.deepStrictEqual(cereri.filter((c) => c[1] === '/server/subiect' && c[0] === 'POST').map((c) => c[2]), [{ fel: 'task-propus', cheie }]);
    assert.ok(text(G.rand(o)).includes('În chat'));
    apasa(buton(G.rand(o), 'Păstrează'));
    await pas();
    assert.ok(cereri.some((c) => c[1] === '/server/subiect/scoate'));
    assert.ok(!text(G.rand(o)).includes('În chat'));
    scrieri.splice(0);

    // bagheta: rândul pleacă la server; nimic scris până la „Păstrează schimbarea”
    apasa(din('bagheta'));
    const pb = G.panouBagheta(o);
    assert.deepStrictEqual(toate(pb, (x) => x.tag === 'button' && x.atr.type === 'button' && !['Refă', 'Lasă'].includes(text(x))).map(text), ['mută-l pe vineri', 'fă-l de 10 minute', 'spune mai precis ce am de făcut'], 'exemplele, puse în câmp');
    toate(pb, (x) => x.tag === 'input')[0].value = 'mută-l pe vineri';
    apasa(buton(pb, 'Refă'));
    await pas();
    assert.deepStrictEqual(cereri.filter((c) => c[1] === '/server/bagheta').map((c) => c[2]), [{ cerere: 'refa', fel: 'task-propus', cheie, rand: 'mută-l pe vineri' }]);
    assert.deepStrictEqual(scrieri, [], 'bagheta nu scrie nimic');
    const arata = G.panouBagheta({ ...o, arata: (c, v) => (c === 'ziLucru' ? { '2026-12-03': 'joi', '2026-12-04': 'vineri' }[v] : v) });
    assert.match(text(arata), /Ada a refăcut propunerea.*Ai cerut: „mută-l pe vineri”\..*Ziua.*joi.*vineri/);
    apasa(buton(arata, 'Păstrează schimbarea'));
    assert.deepStrictEqual(scrieri.splice(0), [['propus.schimba', { cheie, schimbari, prin: 'bagheta', rand: 'mută-l pe vineri' }]]);
    assert.strictEqual(G.panouBagheta(o), null);
    await new Promise((r) => setTimeout(r, 5)); // focusul pus după desen, cu pagina de probă încă pe loc
  } finally {
    global.document = inainte;
  }
});

test('specificația, §13: tabelul gesturilor e întocmai cel al listei (node contract.js gesturi --tabel)', () => {
  const spec = fs.readFileSync(path.join(__dirname, '..', 'docs', 'specificatie.md'), 'utf8');
  const m = /<!-- tabelul gesturilor \(node contract\.js gesturi --tabel\) -->\n([\s\S]*?)\n<!-- sfârșitul tabelului -->/.exec(spec);
  assert.ok(m, 'marcajele tabelului sunt în specificație');
  assert.strictEqual(m[1], P.tabel());
  const s13 = spec.indexOf('\n## 13.');
  assert.ok(s13 > 0 && m.index > s13 && m.index < spec.indexOf('\n## 14.'), 'tabelul stă în §13');
});
