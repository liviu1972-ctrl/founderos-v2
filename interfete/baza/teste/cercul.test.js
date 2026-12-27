'use strict';
// Logica cercului vieții (2.39.0; §13, „Cercul vieții”; arhitectura coach-ului, punctele 6 și 8; macheta r, varianta B):
// cele patru stări (gol, harta în lucru, anul ales, în trimestru), cele trei semne ale unei arii, citite din date fără
// câmp nou, proiectul anului, cardul „Urmează” (cu coach, cu asistentul, fără agent), anul cercului și așezarea pe cerc.
// Date inventate: Ilinca Marin, asistenta Ada, coach-ul Deanna.
const test = require('node:test');
const assert = require('node:assert');
const LC = require('../pagina/cercul-logica.js');

const ADA = { rol: 'personal-asistent', personaj: 'Ada', functie: 'Asistent personal' };
const DEANNA = { rol: 'personal-coach', personaj: 'Deanna', functie: 'Coach personal' };
const arie = (id, titlu, o) => Object.assign({ id, cheie: `strategie:${id}`, titlu, stare: 'activa', descriere: '', directia: '', obiectiv: null, orizont: null }, o || {});
const proiect = (id, titlu, o) => Object.assign({ id, cheie: `proiect:${id}`, titlu, stare: 'activ', strategie: null, inceput: null, termen: null, acceptate: 0, total: 0, livrabile: [] }, o || {});
const ALEASA = { descriere: 'Somnul, mișcarea.', directia: 'În 2027 aleg să-mi păzesc somnul.', obiectiv: 'Alerg 10 km.', orizont: '2027-12-31' };
const m = (o) => LC.model(Object.assign({ azi: '2027-02-10', arii: [], proiecte: [], miza: null, misiunea: null, agenti: [ADA, DEANNA] }, o));
const semn = (a, fel) => a.semne.find((x) => x.fel === fel);

test('starea 1, gol: nicio arie; centrul fără Miză; „Începe de aici”, cu coach-ul, cu asistentul personal sau fără asistent', () => {
  const x = m({});
  assert.deepStrictEqual([x.stare, x.arii.length, x.miza, x.an, x.trimestru], ['gol', 0, null, 2027, 1]);
  assert.deepStrictEqual([x.urmeaza.eticheta, x.urmeaza.deMana, x.urmeaza.arie], ['Începe de aici', true, null]);
  assert.strictEqual(x.urmeaza.text, 'Deanna te ajută să-ți desenezi cercul: ariile vieții tale și ce contează în mijlocul lor.');
  assert.deepStrictEqual(x.cuCine, { rol: 'personal-coach', personaj: 'Deanna', coach: true });
  const a = m({ agenti: [ADA] });
  assert.deepStrictEqual(a.cuCine, { rol: 'personal-asistent', personaj: 'Ada', coach: false }, 'fără coach, „Discut cu Ada”');
  assert.strictEqual(a.urmeaza.text, 'Desenează-ți cercul: ariile vieții tale și ce contează în mijlocul lor.');
  assert.strictEqual(a.urmeaza.sub, 'Le faci de mână, cu „Arie nouă”, sau vorbind cu Ada.');
  const f = m({ agenti: [] });
  assert.deepStrictEqual([f.cuCine, f.urmeaza.sub], [null, 'Le faci de mână, cu „Arie nouă”.']);
  assert.strictEqual(m({ miza: '  Claritate și grijă ' }).miza, 'Claritate și grijă', 'Miza, fără spații; se vede și pe cercul gol');
});

test('starea 2, harta în lucru: semnul „ce cuprinde” din descriere; „Urmează” cere ce cuprinde prima arie nedefinită', () => {
  const x = m({ miza: 'Claritate și grijă', arii: [arie('familie', 'Familie', { descriere: 'Andrei și copiii.' }), arie('sanatate', 'Sănătate'), arie('prieteni', 'Prieteni', { descriere: '   ' })] });
  assert.strictEqual(x.stare, 'harta');
  assert.deepStrictEqual(x.arii.map((a) => [a.id, a.definita, a.aleasa, a.proiect]), [['familie', true, false, null], ['sanatate', false, false, null], ['prieteni', false, false, null]]);
  assert.deepStrictEqual(semn(x.arii[0], 'definita'), { fel: 'definita', iconita: 'circle-check', da: true, eticheta: 'ce cuprinde', text: 'Ce cuprinde: scris.' });
  assert.strictEqual(semn(x.arii[1], 'definita').text, 'Ce cuprinde: încă nescris.');
  assert.strictEqual(semn(x.arii[0], 'obiectiv').text, 'Fără obiectiv pe 2027: aria nu e printre cele alese anul acesta.');
  assert.strictEqual(semn(x.arii[0], 'proiect').text, 'Fără proiect în trimestrul 1.');
  assert.deepStrictEqual([x.urmeaza.arie, x.urmeaza.element, x.urmeaza.text], ['sanatate', 'strategie:sanatate', 'Scrie cu Deanna ce cuprinde „Sănătate”.']);
  assert.strictEqual(x.urmeaza.sub, '2 arii au doar nume. Nu trebuie să fie perfect: se poate schimba oricând.');
  assert.deepStrictEqual(x.arii.map((a) => a.urmeaza), [false, true, false], 'inelul punctat, pe aria pasului următor');
  // toate definite, niciuna aleasă: alegerea ariilor anului; fără Miză, o spune, fără să oprească
  const d = m({ arii: [arie('familie', 'Familie', { descriere: 'x' })] });
  assert.strictEqual(d.urmeaza.text, 'Alege cu Deanna ariile pentru 2027: direcția și obiectivul anului.');
  assert.strictEqual(d.urmeaza.sub, 'Miza ta, în mijlocul cercului, încă lipsește: o poți spune oricând.');
  assert.strictEqual(m({ miza: 'M', arii: [arie('familie', 'Familie', { descriere: 'x' })] }).urmeaza.sub, 'Două-trei arii ajung. Celelalte rămân cu numele și ce cuprind.');
  assert.strictEqual(m({ agenti: [], arii: [arie('s', 'Sănătate')] }).urmeaza.text, 'Scrie ce cuprinde „Sănătate”.', 'fără asistent, fără nume');
  assert.deepStrictEqual(m({ arii: [arie('x', 'Veche', { stare: 'incheiata', descriere: 'x' })] }).stare, 'gol', 'aria încheiată nu e pe cerc');
});

test('starea 3, anul ales: aleasă = obiectiv cu orizontul în anul cercului; proiectul trimestrului = termenul în trimestru; alesele ies în față', () => {
  const x = m({
    miza: 'Claritate și grijă',
    arii: [arie('prieteni', 'Prieteni', { descriere: 'Corina.', obiectiv: 'Ne vedem lunar.', orizont: '2026-12-31' }), arie('familie', 'Familie', ALEASA), arie('sanatate', 'Sănătate', ALEASA), arie('vocatie', 'Vocație', { descriere: 'x', obiectiv: '' , orizont: '2027-12-31' })],
    proiecte: [
      proiect('serile', 'Serile fără telefon', { strategie: 'familie', termen: '2027-03-31', acceptate: 1, total: 4 }),
      proiect('vara', 'Vacanța', { strategie: 'sanatate', termen: '2027-06-30' }),
      proiect('oprit', 'Oprit', { strategie: 'sanatate', termen: '2027-03-15', stare: 'oprit' }),
      proiect('fara-termen', 'Fără termen', { strategie: 'sanatate', inceput: '2027-01-10' }),
    ],
  });
  assert.strictEqual(x.stare, 'an');
  assert.deepStrictEqual(x.arii.map((a) => [a.id, a.aleasa, a.proiect ? a.proiect.id : null]), [['familie', true, 'serile'], ['sanatate', true, null], ['prieteni', false, null], ['vocatie', false, null]]);
  const f = x.arii[0];
  assert.deepStrictEqual(f.semne.map((s) => s.da), [true, true, true]);
  assert.strictEqual(semn(f, 'obiectiv').text, 'Obiectivul anului: scris, până la 31 decembrie.');
  assert.strictEqual(semn(f, 'proiect').text, 'Proiectul trimestrului 1: „Serile fără telefon”, 1 din 4 livrabile acceptate.');
  assert.strictEqual(semn(x.arii[1], 'proiect').text, 'Proiectul trimestrului 1: încă neales.');
  assert.deepStrictEqual([f.cuprinde, f.directia, f.obiectiv, f.termen], ['Somnul, mișcarea.', 'În 2027 aleg să-mi păzesc somnul.', 'Alerg 10 km.', '2027-12-31'], 'detaliul ariei: ce cuprinde, direcția, obiectivul anului');
  assert.strictEqual(x.urmeaza.text, 'Alege cu Deanna proiectul trimestrului 1 pentru „Sănătate”.');
  assert.strictEqual(x.urmeaza.sub, '„Familie” are deja unul.');
  assert.strictEqual(x.urmeaza.element, 'strategie:sanatate');
  const doua = m({ arii: [arie('a', 'A', ALEASA), arie('b', 'B', ALEASA), arie('c', 'C', ALEASA)], proiecte: [proiect('pa', 'PA', { strategie: 'a', termen: '2027-02-01' }), proiect('pb', 'PB', { strategie: 'b', termen: '2027-01-31' })] });
  assert.strictEqual(doua.urmeaza.sub, '„A” și „B” au deja câte unul.');
  assert.strictEqual(m({ arii: [arie('a', 'A', ALEASA)] }).urmeaza.sub, 'Un proiect pe trimestru, cu termenul la 31 martie.');
});

test('starea 4, în trimestru: proiectul rămas în urmă, apoi cel încă propus, altfel totul merge', () => {
  const arii = [arie('familie', 'Familie', ALEASA), arie('sanatate', 'Sănătate', ALEASA), arie('financiar', 'Financiar', { descriere: 'Bugetul.' })];
  const pr = (sf, ss) => [proiect('serile', 'Serile fără telefon', Object.assign({ strategie: 'familie', termen: '2027-03-31', acceptate: 3, total: 4 }, sf)), proiect('km', 'Primii 5 km', Object.assign({ strategie: 'sanatate', termen: '2027-03-31', acceptate: 0, total: 4 }, ss))];
  const x = m({ azi: '2027-03-10', miza: 'M', arii, proiecte: pr() });
  assert.strictEqual(x.stare, 'trimestru');
  assert.deepStrictEqual([x.urmeaza.arie, x.urmeaza.element], ['sanatate', 'proiect:km']);
  assert.strictEqual(x.urmeaza.text, 'La „Sănătate”, proiectul a rămas în urmă: vezi cu Deanna ce schimbi până la 31 martie.');
  assert.strictEqual(x.urmeaza.sub, 'Are 0 din 4 livrabile acceptate.');
  // la începutul trimestrului nimic nu e în urmă
  const devreme = m({ azi: '2027-01-05', arii, proiecte: pr() });
  assert.strictEqual(devreme.urmeaza.text, 'Proiectele trimestrului merg. Le închizi la sfârșitul lui, pe 31 martie.');
  // unul încă propus: „Pornește proiectul”
  const p = m({ azi: '2027-01-05', arii, proiecte: pr({}, { stare: 'propus' }) });
  assert.deepStrictEqual([p.stare, p.urmeaza.proiect, p.urmeaza.text], ['trimestru', 'km', 'Pornește proiectul „Primii 5 km”, la „Sănătate”: e încă o propunere.']);
  assert.strictEqual(m({ azi: '2027-03-10', agenti: [ADA], arii, proiecte: pr() }).urmeaza.text, 'La „Sănătate”, proiectul a rămas în urmă: vezi cu Ada ce schimbi până la 31 martie.');
  // proiectul anului: „Obiectivele 2027”, fără arie, cu livrabilele lui
  const an = m({ arii, proiecte: pr().concat([proiect('obiectivele-2027', 'Obiectivele 2027', { stare: 'activ', acceptate: 2, total: 4,
    livrabile: [{ titlu: 'Harta vieții', stare: 'acceptat' }, { titlu: 'Inventarul lui 2026', stare: 'acceptat' }, { titlu: 'Intențiile și obiectivele anului', stare: 'in_lucru' }, { titlu: 'Obiectivele trimestrului 1', stare: 'propus' }, { titlu: 'Anulat', stare: 'anulat' }] })]) });
  assert.deepStrictEqual(an.proiectulAnului, { id: 'obiectivele-2027', cheie: 'proiect:obiectivele-2027', titlu: 'Obiectivele 2027', an: 2027, stare: 'activ', acceptate: 2, total: 4,
    livrabile: [{ titlu: 'Harta vieții', fel: 'gata' }, { titlu: 'Inventarul lui 2026', fel: 'gata' }, { titlu: 'Intențiile și obiectivele anului', fel: 'lucru' }, { titlu: 'Obiectivele trimestrului 1', fel: 'neinceput' }] });
  assert.strictEqual(m({ proiecte: [proiect('o', 'Obiectivele 2027', { strategie: 'familie' })] }).proiectulAnului, null, 'sub o arie nu e proiectul anului');
});

test('anul cercului: anul de azi; în decembrie, anul pregătit („Obiectivele <an următor>” deschis), în trimestrul 1', () => {
  const p27 = proiect('obiectivele-2027', 'Obiectivele 2027', { stare: 'propus' });
  assert.deepStrictEqual(LC.perioada('2026-12-14', [p27]), { an: 2027, trimestru: 1, viitor: true, proiect: p27 });
  assert.deepStrictEqual(LC.perioada('2026-12-14', []), { an: 2026, trimestru: 4, viitor: false, proiect: null });
  assert.deepStrictEqual(LC.perioada('2026-12-14', [Object.assign({}, p27, { stare: 'oprit' })]).an, 2026, 'unul oprit nu mută anul');
  assert.deepStrictEqual(LC.perioada('2026-05-02', [proiect('o', 'Obiectivele 2028')]).an, 2026, 'doar anul următor');
  // în decembrie, cu „Obiectivele 2027” deschis, aria cu orizontul în 2027 e aleasă, iar proiectul din martie 2027 e al trimestrului
  const x = m({ azi: '2026-12-14', arii: [arie('s', 'Sănătate', ALEASA)], proiecte: [p27, proiect('km', 'Alerg 10 km', { strategie: 's', termen: '2027-03-31', stare: 'propus' })] });
  assert.deepStrictEqual([x.an, x.trimestru, x.arii[0].aleasa, x.arii[0].proiect.id, x.stare], [2027, 1, true, 'km', 'trimestru']);
  assert.deepStrictEqual([1, 2, 3, 4].map((t) => [LC.inceputTrimestru(2027, t), LC.sfarsitTrimestru(2027, t)]), [['2027-01-01', '2027-03-31'], ['2027-04-01', '2027-06-30'], ['2027-07-01', '2027-09-30'], ['2027-10-01', '2027-12-31']]);
  assert.deepStrictEqual(['2027-01-01', '2027-04-30', '2027-09-30', '2027-12-31', 'x'].map(LC.trimestrulZilei), [1, 2, 3, 4, null]);
  assert.deepStrictEqual([LC.ziText('2027-03-31', 2027), LC.ziText('2028-01-05', 2027), LC.ziText(null)], ['31 martie', '5 ianuarie 2028', '']);
  assert.deepStrictEqual([LC.trecut('2026-12-01', 2027, 1), LC.trecut('2027-04-02', 2027, 1)], [0, 1]);
});

test('cuvintele: „o arie”, „3 arii”, „20 de arii”; înșiruirea cu ghilimele', () => {
  assert.deepStrictEqual([1, 3, 19, 20, 101, 120].map((n) => LC.cate(n, 'arie', 'arii')), ['o arie', '3 arii', '19 arii', '20 de arii', '101 arii', '120 de arii']);
  assert.deepStrictEqual([['A'], ['A', 'B'], ['A', 'B', 'C']].map(LC.insirate), ['„A”', '„A” și „B”', '„A”, „B” și „C”']);
  assert.deepStrictEqual(LC.randuri('Claritate și grijă', 12), ['Claritate și', 'grijă']);
  // o Miză mai lungă decât încape în centru se taie cu „…”, nu pe tăcute (proba 169)
  assert.deepStrictEqual(LC.randuri('să am timp pentru ai mei și pentru lucrul făcut cu mâna, fără grabă', 12, 3), ['să am timp', 'pentru ai', 'mei și…']);
  assert.deepStrictEqual(LC.randuri('Claritate și grijă', 12, 3), ['Claritate și', 'grijă']);
});

test('desenul: așezarea pe unghiuri, de sus, în sensul acelor; ariile nu se ating, nu ating mijlocul și nu ies din desen (1–10 arii)', () => {
  const G = LC.G;
  const p = LC.asezare(4);
  assert.deepStrictEqual(p.map((x) => [Math.round(x.x), Math.round(x.y), x.unghi]), [[G.cx, G.cy - G.R, -90], [G.cx + G.R, G.cy, 0], [G.cx, G.cy + G.R, 90], [G.cx - G.R, G.cy, 180]]);
  for (let n = 1; n <= 10; n++) {
    const poz = LC.asezare(n);
    const r = LC.raza(n, G.aleasa);
    assert.ok(r <= G.aleasa, `${n}: cel mult raza dorită`);
    for (let i = 0; i < n && n > 1; i++) {
      const a = poz[i]; const b = poz[(i + 1) % n];
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 2 * r, `${n} arii: vecinii ${i}, ${(i + 1) % n} nu se ating`);
    }
    for (const x of poz) {
      assert.ok(Math.hypot(x.x - G.cx, x.y - G.cy) - r > G.centruDeschis, `${n}: nu atinge mijlocul`);
      // cu inelul pasului următor (r + 9), tot în desen
      assert.ok(x.x - r - 9 >= 0 && x.x + r + 9 <= G.latura && x.y - r - 9 >= 0 && x.y + r + 9 <= G.latura, `${n}: în desen`);
    }
  }
});

test('ce s-a schimbat între două citiri: doar ariile noi sau cu alt semn, și Miza', () => {
  const v = m({ arii: [arie('familie', 'Familie'), arie('sanatate', 'Sănătate', { descriere: 'x' })] });
  const n = m({ miza: 'Claritate', arii: [arie('familie', 'Familie', { descriere: 'Andrei.' }), arie('sanatate', 'Sănătate', { descriere: 'x' }), arie('prieteni', 'Prieteni')] });
  assert.deepStrictEqual(LC.schimbari(v, n), { arii: ['familie', 'prieteni'], miza: true });
  assert.deepStrictEqual(LC.schimbari(n, n), { arii: [], miza: false });
  assert.deepStrictEqual(LC.schimbari(null, n), { arii: [], miza: false }, 'la prima citire, nimic nu se mișcă');
});
