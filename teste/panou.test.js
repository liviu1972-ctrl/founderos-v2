'use strict';
// Panoul de onboarding (interfața de bază 2.8.0, contractul 1.9): funcțiile paginii care transformă modelul `Panou`
// (`interfete/baza/pagina/panou.js`): numerele pe limba omului, zilele, bulele, barele pe ani, inelul timpului, zonele
// care se arată și ce s-a schimbat între două citiri. Modelul vine din exemplele contractului și din profilul inventat
// al Ilincăi Marin (`profil-exemplu.js`), citit de program (`nucleu/profil.js`).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const LP = require('../interfete/baza/pagina/panou.js');
const profil = require('../nucleu/profil');
const exemplu = require('./profil-exemplu');

const PANOU = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'contract', 'exemple.json'), 'utf8')).panou;
const SP = ' ';
const copie = (x) => JSON.parse(JSON.stringify(x));

test('numerele: grupele de cifre, zecimala cu virgulă, „de” de la 20 încolo', () => {
  assert.strictEqual(LP.numar(11970), `11${SP}970`);
  assert.strictEqual(LP.numar(2420), `2${SP}420`);
  assert.strictEqual(LP.numar(312), '312');
  assert.strictEqual(LP.numar(1240000), `1${SP}240${SP}000`);
  assert.strictEqual(LP.numar(null), '–');
  assert.strictEqual(LP.zecimal(3.1), '3,1');
  assert.strictEqual(LP.zecimal(3.04), '3');
  assert.strictEqual(LP.zecimal(4.44, 1), '4,4');
  assert.strictEqual(LP.cate(1, 'email', 'emailuri'), '1 email');
  assert.strictEqual(LP.cate(12, 'email', 'emailuri'), '12 emailuri');
  assert.strictEqual(LP.cate(312, 'email', 'emailuri'), '312 emailuri');
  assert.strictEqual(LP.cate(380, 'email', 'emailuri'), '380 de emailuri');
  assert.strictEqual(LP.cate(90, 'zi', 'zile'), '90 de zile');
  assert.strictEqual(LP.cate(100, 'zi', 'zile'), '100 de zile');
  assert.strictEqual(LP.cate(101, 'zi', 'zile'), '101 zile');
  assert.strictEqual(LP.cate(11970, 'mesaj', 'mesaje'), `11${SP}970 de mesaje`);
});

test('costul citirii, în tokeni: un număr mare, cu unitatea scurtă și cea lungă', () => {
  assert.deepStrictEqual(LP.tokeni(3100000), { valoare: '3,1', unitate: 'mil. tokeni', text: '3,1 mil. tokeni', lung: '3,1 milioane de tokeni' });
  assert.strictEqual(LP.tokeni(2400000).text, '2,4 mil. tokeni');
  assert.strictEqual(LP.tokeni(1000000).lung, '1 milion de tokeni');
  assert.strictEqual(LP.tokeni(700000).text, '700 de mii de tokeni');
  assert.strictEqual(LP.tokeni(12000).text, '12 mii de tokeni');
  assert.strictEqual(LP.tokeni(1200000000).text, '1,2 mld. tokeni');
  assert.strictEqual(LP.tokeni(null).text, '–');
});

test('zilele: termenul cu ziua săptămânii, luna arhivei, lunile întregi dintre două zile', () => {
  const acum = new Date(2026, 10, 20);
  assert.strictEqual(LP.ziScurta('2026-11-22', acum), 'duminică, 22 nov.');
  assert.strictEqual(LP.ziScurta('2025-03-02', acum), 'duminică, 2 mar. 2025');
  assert.strictEqual(LP.ziFara('2026-11-20', acum), '20 nov.');
  assert.strictEqual(LP.lunaAn('2025-03-02'), 'martie 2025');
  assert.strictEqual(LP.luna('2026-08-01'), 'august');
  assert.strictEqual(LP.luniIntre('2025-03-02', '2026-11-20'), 20);
  assert.strictEqual(LP.luniIntre('2025-03-21', '2026-11-20'), 19);
  assert.strictEqual(LP.luniIntre(null, '2026-11-20'), null);
});

test('bulele oamenilor: aria crește cu emailurile, între 10 și 36', () => {
  assert.strictEqual(LP.razaBula(412, 412), 36);
  assert.strictEqual(LP.razaBula(0, 412), 10);
  assert.strictEqual(LP.razaBula(null, 412), 10);
  assert.strictEqual(LP.razaBula(103, 412), 23); // un sfert din emailuri: jumătate din drum
  assert.ok(LP.razaBula(380, 412) > LP.razaBula(140, 412));
  assert.strictEqual(LP.razaBula(900, 412), 36, 'peste maxim, tot cât cel mai mare');
});

test('barele pe ani: fiecare an de la primul la cel de acum, cei lipsă goi; anii scriși dedesubt', () => {
  const b = LP.bareAni(PANOU.citit.emailuri, 2026);
  assert.strictEqual(b.bare.length, 20);
  assert.deepStrictEqual([b.bare[0].an, b.bare[19].an], [2007, 2026]);
  assert.deepStrictEqual(b.bare[19], { an: 2026, citite: 96, trimise: 240, goala: false, inaltime: 100 });
  assert.deepStrictEqual(b.bare[18], { an: 2025, citite: 54, trimise: 2300, goala: false, inaltime: 56 });
  assert.deepStrictEqual(b.bare[0], { an: 2007, citite: 1, trimise: 60, goala: false, inaltime: 4 });
  assert.strictEqual(b.bare[5].goala, true);
  assert.deepStrictEqual(b.axa, [2007, 2012, 2017, 2022, 2026]);
  assert.deepStrictEqual(LP.axaAni([2020, 2021, 2022, 2023, 2024, 2025]), [2020, 2025]);
  assert.deepStrictEqual(LP.bareAni(null, 2026), { bare: [], axa: [] });
});

test('inelul timpului: părțile pe cerc, „restul” până la 100%; barele grupurilor; felul grupului', () => {
  const C = 100;
  const s = LP.inelTimp(PANOU.timp.parti, C);
  assert.deepStrictEqual(s.map((x) => [x.nume, x.start, x.lungime, x.rest]), [['Clienți și oferte', 0, 32, false], ['Mobilier pentru hotel', 32, 12, false], ['restul', 44, 56, true]]);
  assert.deepStrictEqual(LP.inelTimp([{ nume: 'a', procent: 70 }, { nume: 'b', procent: 50 }], C).map((x) => x.lungime), [70, 30], 'peste 100%, se taie');
  assert.deepStrictEqual(LP.inelTimp([], C), []);
  assert.deepStrictEqual(LP.grupBara({ mesaje: 4000, aleTale: 900 }, 4000), { lat: 100, eu: 22.5 });
  assert.deepStrictEqual(LP.grupBara({ mesaje: 30, aleTale: 0 }, 4000), { lat: 2, eu: 0 });
  assert.strictEqual(LP.felGrup({ fel: 'scrii-des' }), 'scrii des');
  assert.strictEqual(LP.felGrup({ fel: 'citesti' }), 'mai mult citești');
  assert.strictEqual(LP.felGrup({ fel: 'tacut', tacutDeLuni: 3 }), 'tăcut de 3 luni');
  assert.strictEqual(LP.felGrup({ fel: 'tacut', tacutDeLuni: 1 }), 'tăcut de 1 lună');
});

test('zonele: panoul gol nu arată nimic; o zonă fără date nu apare; ordinea e a machetei', () => {
  const gol = profil.panou(exemplu.gol());
  assert.strictEqual(gol.gol, true);
  assert.deepStrictEqual(LP.zone(gol), []);
  const jum = profil.panou(exemplu.jumatate());
  assert.deepStrictEqual(LP.zone(jum), ['unelte', 'citit', 'cine', 'oameni']);
  assert.deepStrictEqual(LP.zone(PANOU), LP.ORDINE);
  // uneltele încercate, nimic învățat încă: capul și uneltele, nu golul
  const doarUnelte = { ...copie(gol), unelte: gol.unelte.map((u, i) => (i ? u : { ...u, stare: 'merge' })) };
  assert.deepStrictEqual(LP.zone(doarUnelte), ['unelte']);
  // WhatsApp: cât e doar inventarul, stă în „Ce am citit”; zona lui apare după citire
  const inv = copie(PANOU);
  inv.citit.whatsapp.citit = false; inv.whatsapp.afirmatii = []; inv.whatsapp.grupuri.forEach((g) => { g.folosire = null; }); inv.whatsapp.conversatii.forEach((g) => { g.folosire = null; });
  assert.ok(!LP.zone(inv).includes('whatsapp'));
  assert.strictEqual(LP.waCitit(PANOU), true);
});

test('ce s-a schimbat: prima citire nimic; de la jumătate la complet, zonele și lucrurile noi', () => {
  assert.deepStrictEqual(LP.schimbari(null, PANOU), { zone: [], elemente: {} });
  assert.deepStrictEqual(LP.schimbari(PANOU, copie(PANOU)), { zone: [], elemente: {} });
  const loc = exemplu.jumatate();
  const a = profil.panou(loc);
  const b = profil.panou(exemplu.complet(loc));
  const s = LP.schimbari(a, b);
  assert.deepStrictEqual(s.zone, ['timp', 'lucru', 'prioritati', 'voce', 'whatsapp', 'test', 'fundatie', 'castig']);
  assert.strictEqual(s.elemente['org:Brutăria Sud'], 'nou');
  assert.strictEqual(s.elemente['om:Ioana'], 'nou');
  assert.strictEqual(s.elemente['unealta:whatsapp'], 'confirmat', 'unealta care începe să meargă se aprinde');
  assert.strictEqual(s.elemente['pas:cine'], 'confirmat', 'pasul bifat');
  assert.strictEqual(s.elemente['om:Oana'], 'schimbat', 'Oana e acum „și pe WhatsApp”');
  assert.strictEqual(s.elemente.cost, 'confirmat', 'citirea s-a încheiat');
  assert.strictEqual(s.elemente['org:Atelier Nord'], undefined, 'ce nu s-a schimbat nu se mișcă');
  assert.strictEqual(s.elemente.final, 'nou');
});

test('ce s-a schimbat: o propunere confirmată, un rând corectat (cu textul nou), un om nou, o prioritate mutată', () => {
  const v = copie(PANOU);
  const n = copie(PANOU);
  n.cine.organizatii[0].stare = 'confirmat'; n.cine.organizatii[0].la = '2026-11-21';
  // „corectat”: textul se schimbă, deci și cheia; se găsește după textul de dinainte
  v.lucru.afirmatii[0] = { text: 'Scrii dimineața și seara', stare: 'dedus', sursa: 'orele emailurilor', la: null, vechi: null };
  n.lucru.afirmatii[0] = { text: 'Scrii dimineața; seara vrei liber', stare: 'corectat', sursa: null, la: '2026-11-21', vechi: 'Scrii dimineața și seara' };
  n.oameni.oameni.push({ text: 'Radu', stare: 'dedus', sursa: null, la: null, vechi: null, nume: 'Radu', rol: 'Lemnobaza', organizatie: null, categorie: 'furnizorii', emailuri: 190, ani: null, ce: null, cum: null, whatsapp: null });
  n.prioritati.luni = [{ ...n.prioritati.luni[1], loc: 1 }, { ...n.prioritati.luni[0], loc: 2 }];
  n.timp.promisiuni[0].stare = 'facut';
  n.whatsapp.scoase.push({ nume: 'Vecinii', fel: 'grup' });
  const s = LP.schimbari(v, n);
  assert.deepStrictEqual(s.zone, []);
  assert.deepStrictEqual(s.elemente, {
    'org:Atelier Nord': 'confirmat',
    'lucru:Scrii dimineața; seara vrei liber': 'corectat',
    'om:Radu': 'nou',
    'prio:Mobilierul pentru hotel, livrat în ianuarie': 'mutat',
    'prio:Showroomul nou, deschis în februarie': 'mutat',
    'promis:Oferta pentru recepția hotelului': 'facut',
    'scos:Vecinii': 'nou',
  });
  // o corectură fără textul vechi: singurul rând rămas fără pereche în grupa lui
  const v2 = copie(PANOU);
  const n2 = copie(PANOU);
  n2.timp.observatii[0] = { text: 'Hotelul primește puțin timp', stare: 'corectat', sursa: null, la: '2026-11-21', vechi: null };
  assert.deepStrictEqual(LP.schimbari(v2, n2).elemente, { 'obs:Hotelul primește puțin timp': 'corectat' });
});

test('stările: fiecare stare a contractului are clasa și eticheta ei, pe limba omului', () => {
  for (const s of profil.STARI) { assert.ok(LP.CLASA[s], s); assert.ok(LP.ETICHETA[s], s); }
  assert.strictEqual(LP.ETICHETA.dedus, 'de confirmat');
  assert.strictEqual(LP.ETICHETA.corectat, 'corectat de tine');
  assert.strictEqual(LP.ETICHETA.facut, 'făcut');
});

// 1.24: Miza și Misiunea, la „Cine ești”: zona apare și doar cu ele; o corectură e „corectat”, nu un rând nou.
test('Miza și Misiunea: „Cine ești” apare și doar cu ele; o corectură a Misiunii e o schimbare a aceluiași rând', () => {
  assert.strictEqual(PANOU.cine.miza.text, 'meșteșugul și oamenii cu care lucrez', 'exemplele contractului au Miza');
  const p = copie(PANOU);
  p.cine = { afirmatii: [], organizatii: [], miza: { text: 'libertatea', stare: 'spus', sursa: null, la: '2026-12-14', vechi: null }, misiunea: null };
  assert.ok(LP.zone(p).includes('cine'));
  p.cine.miza = null;
  assert.ok(!LP.zone(p).includes('cine'), 'fără nimic, zona nu apare');
  const v = copie(PANOU);
  const n = copie(PANOU);
  n.cine.misiunea = { ...n.cine.misiunea, text: 'altă misiune', stare: 'corectat', vechi: v.cine.misiunea.text };
  n.cine.miza = null;
  const s = LP.schimbari(v, n);
  assert.strictEqual(s.elemente.misiunea, 'schimbat');
  assert.ok(!('miza' in s.elemente), 'Miza scoasă nu e „nouă”');
  const e = LP.elemente(PANOU).filter((x) => x.zona === 'miza' || x.zona === 'misiunea').map((x) => [x.cheie, x.stare]);
  assert.deepStrictEqual(e, [['miza', 'spus'], ['misiunea', 'corectat']]);
});
