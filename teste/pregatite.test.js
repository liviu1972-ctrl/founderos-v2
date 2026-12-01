'use strict';
// Lista lucrului pregătit (`nucleu/pregatite.js`, raportul 105, §2): fiecare gest al fiecărui fel are o operație a
// contractului sau o cale tratată de server; funcțiile comune care transformă date (alegerile, diferențele, verificarea
// refacerii, tabelul) au testul lor. Partea de pagină (`pagina/gesturi.js`: ETICHETE și ACTIUNI pe fiecare gest) și
// tabelul din specificație (§13) se adaugă aici odată cu ele (pasul 6 și 7 din §9).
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
