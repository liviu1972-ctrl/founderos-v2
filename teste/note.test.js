'use strict';
// Nota din memoria unui agent (docs/memoria-agentilor.md §4): citirea îngăduitoare, scrierea strictă a programului,
// coada, numele. Plus testele v1 ale comportamentelor păstrate (`tests/caiete-om.test.js`), pe forma notei.
const test = require('node:test');
const assert = require('node:assert');
const N = require('../nucleu/note');

// Cele cinci forme de pe teren (exemple inventate, cu aceeași formă): fără coadă, una cu „Dedus” cu majusculă, cu
// „:” și „ · ” în sursă sau în text, cu ghilimele și cod.
const TEREN = [
  '- 2026-11-14 · discuția despre facturi · spus de om: Facturile către Atelierul Verde pleacă marțea, nu vinerea.',
  '- 2026-11-15 · rularea ceasului · verificat în sursă: Conexiunea WhatsApp poate rămâne în „porneste”; verific întâi starea.',
  '- 2026-11-16 · discuție, 14:30 · Dedus de model: Ilinca preferă răspunsuri scurte dimineața.',
  '- 2026-11-18 · documentul „Regulament intern” · verificat în sursă: Concediul se cere cu 5 zile înainte, ca task în `taskuri/`.',
  '- 2026-11-20 · discuția cu Ilinca · dedus de model: Programările la dentist: în calendarul personal · nu în cel al firmei.',
];

test('cele cinci forme de pe teren se citesc fără pierderi: ×1, data notei, fără nume', () => {
  const citite = TEREN.map((r) => N.citesteRand(r));
  assert.ok(citite.every(Boolean), 'toate sunt note');
  assert.deepStrictEqual(citite.map((n) => n.provenienta), ['spus de om', 'verificat în sursă', 'dedus de model', 'verificat în sursă', 'dedus de model']);
  assert.deepStrictEqual(citite.map((n) => n.sursa), ['discuția despre facturi', 'rularea ceasului', 'discuție, 14:30', 'documentul „Regulament intern”', 'discuția cu Ilinca']);
  assert.strictEqual(citite[4].text, 'Programările la dentist: în calendarul personal · nu în cel al firmei.');
  assert.strictEqual(citite[3].text, 'Concediul se cere cu 5 zile înainte, ca task în `taskuri/`.');
  for (const n of citite) {
    assert.strictEqual(n.intariri, 1);
    assert.strictEqual(n.ultima, n.data);
    assert.strictEqual(n.nume, null);
    assert.strictEqual(n.coada, false);
  }
});

test('citire → scriere → citire dă același lucru; rândul scris e cel de pe teren, cu proveniența canonică', () => {
  for (const r of TEREN) {
    const a = N.citesteRand(r);
    const scris = N.scrieRand(a);
    assert.deepStrictEqual(N.citesteRand(scris), a, r);
    assert.strictEqual(scris, r.replace('Dedus de model', 'dedus de model'));
  }
  // și cu nume și coadă întreagă
  for (const r of TEREN) {
    const a = N.cuNume(N.citesteRand(r));
    const b = N.citesteRand(N.scrieRand(a));
    assert.deepStrictEqual({ ...b, coada: true }, { ...a, coada: true });
    assert.match(b.nume, /^n-[a-z0-9]{4}$/);
  }
});

test('coada: numele, întăririle, ultima dată și bucățile; o bucată necunoscută se păstrează', () => {
  const r = '- 2026-11-22 · rezumatul serii · verificat în sursă: Conexiunea WhatsApp poate rămâne în „porneste”; verific întâi starea. `n-7k2a ×3 2026-11-30 · până la 2027-01-31 · înlocuiește n-ab12, n-cd34 · carte: codul-muncii#Articolul 145 · de reverificat · ceva nou`';
  const n = N.citesteRand(r);
  assert.strictEqual(n.text, 'Conexiunea WhatsApp poate rămâne în „porneste”; verific întâi starea.');
  assert.strictEqual(n.nume, 'n-7k2a');
  assert.strictEqual(n.intariri, 3);
  assert.strictEqual(n.ultima, '2026-11-30');
  assert.strictEqual(n.panaLa, '2027-01-31');
  assert.deepStrictEqual(n.inlocuieste, ['n-ab12', 'n-cd34']);
  assert.deepStrictEqual(n.carti, ['codul-muncii#Articolul 145']);
  assert.strictEqual(n.deReverificat, true);
  assert.deepStrictEqual(n.alte, ['ceva nou']);
  assert.strictEqual(N.scrieRand(n), r, 'rescrisă întocmai');
  // bucățile se citesc și fără diacritice
  const f = N.citesteRand('- 2026-11-22 · s · spus de om: t `n-7k2a ×2 2026-11-23 · pana la 2026-12-01 · inlocuieste n-ab12`');
  assert.strictEqual(f.panaLa, '2026-12-01');
  assert.deepStrictEqual(f.inlocuieste, ['n-ab12']);
  // doar numele: ×1, data notei
  const s = N.citesteRand('- 2026-11-22 · s · spus de om: t `n-7k2a`');
  assert.deepStrictEqual([s.nume, s.intariri, s.ultima], ['n-7k2a', 1, '2026-11-22']);
  // un `…` de la capăt care nu e coadă rămâne în text
  assert.strictEqual(N.citesteRand('- 2026-11-22 · s · spus de om: deschid `caiet.md`').text, 'deschid `caiet.md`');
});

test('o coadă care nu se ia în seamă (notele zilei, scrise de asistent) cade întreagă', () => {
  const n = N.citesteRand('- 2026-11-22 · s · spus de om: Textul. `n-zzzz ×9 2026-11-23`', { coada: false });
  assert.deepStrictEqual([n.text, n.nume, n.intariri, n.ultima], ['Textul.', null, 1, '2026-11-22']);
});

test('proveniența se citește fără să conteze majusculele și diacriticele și se scrie canonic', () => {
  for (const [scris, canonic] of [['Spus De Om', 'spus de om'], ['verificat in sursa', 'verificat în sursă'], ['VERIFICAT ÎN SURSĂ', 'verificat în sursă'], ['Dedus de model', 'dedus de model']]) {
    const n = N.citesteRand(`- 2026-11-22 · s · ${scris}: t`);
    assert.strictEqual(n.provenienta, canonic, scris);
    assert.ok(N.scrieRand(n).includes(` · ${canonic}: `));
  }
  assert.strictEqual(N.cheiaProvenientei('om'), 'om');
  assert.strictEqual(N.cheiaProvenientei('Dedus de model'), 'dedus');
});

test('rândurile care nu sunt note nu se citesc ca note', () => {
  for (const r of ['# Caietul', 'Ce a învățat asistentul personal.', '- fără dată: text', '- 2026-11-22 · s · părere: text', '- 2026-13-40 · s · spus de om: text',
    '- 2026-11-22 · spus de om: fără sursă', '  - 2026-11-22 · s · spus de om: în listă adâncită', '- 2026-11-22 · s · spus de om: ', '']) {
    assert.strictEqual(N.citesteRand(r), null, r);
  }
});

test('scrierea: peste 240 de caractere nota se respinge cu motiv, nu se taie', () => {
  const baza = { data: '2026-11-22', sursa: 'discuția', provenienta: 'spus de om' };
  assert.ok(N.scrieRand({ ...baza, text: 'a'.repeat(240) }).endsWith(`: ${'a'.repeat(240)}`));
  assert.throws(() => N.scrieRand({ ...baza, text: 'a'.repeat(241) }), (e) => e.cod === 'nota' && /241 de caractere, peste 240/.test(e.message) && /nu se taie/.test(e.message));
  assert.deepStrictEqual(N.probleme({ ...baza, text: 'scurt' }), []);
  assert.match(N.probleme({ ...baza, text: 't', data: '2026-02-30' }).join(), /nu e o zi/);
  assert.match(N.probleme({ ...baza, text: 't', provenienta: 'bănuit' }).join(), /proveniența „bănuit”/);
  assert.match(N.probleme({ ...baza, text: '' }).join(), /textul lipsește/);
  assert.match(N.probleme({ ...baza, text: 't', sursa: 's'.repeat(81) }).join(), /sursa are 81/);
  assert.match(N.probleme({ ...baza, text: 'scriu `n-abcd ×2`' }).join(), /coadă/);
  assert.match(N.probleme({ ...baza, text: 't', nume: 'n-AB' }).join(), /numele/);
});

test('scrierea: textul pe un rând, NFKC, ascunsele vizibile; sursa fără „ · ” și fără „`”', () => {
  const ch = (...c) => String.fromCharCode(...c);
  const r = N.scrieRand({ data: '2026-11-22', sursa: 'discuția · `Slack`', provenienta: 'om', text: `rândul unu\nrândul doi${ch(0x2028)}trei, ｆｕｌｌ, a${ch(0x200b)}b` });
  assert.strictEqual(r, '- 2026-11-22 · discuția, \'Slack\' · spus de om: rândul unu rândul doi trei, full, a⟦U+200B⟧b');
  const n = N.citesteRand(r);
  assert.strictEqual(N.scrieRand(n), r, 'scrierea a doua nu mai schimbă nimic');
  // marcajul intră în socoteala celor 240
  assert.throws(() => N.scrieRand({ data: '2026-11-22', sursa: 's', provenienta: 'om', text: `${'a'.repeat(235)}${ch(0x200b)}` }), /peste 240/);
});

test('numele: n- și 4 caractere din amprenta textului normalizat și a datei; lungit la ciocnire', () => {
  const a = N.nume('2026-11-22', 'Pe WhatsApp îi scriu scurt.');
  assert.match(a, /^n-[a-z0-9]{4}$/);
  assert.strictEqual(N.nume('2026-11-22', 'pe whatsapp ii scriu  scurt.'), a, 'aceeași notă, altfel scrisă');
  assert.notStrictEqual(N.nume('2026-11-23', 'Pe WhatsApp îi scriu scurt.'), a, 'altă zi, alt nume');
  const b = N.nume('2026-11-22', 'Pe WhatsApp îi scriu scurt.', new Set([a]));
  assert.match(b, /^n-[a-z0-9]{5}$/);
  assert.ok(b.startsWith(a), 'se lungește același nume');
  assert.strictEqual(N.cuNume({ data: '2026-11-22', text: 'x' }, new Set()).intariri, 1);
});

// ---------- Din v1, `tests/caiete-om.test.js`, pe forma notei ----------

test('v1: pleacă doar rândurile cu dată (și cu proveniența spusă); restul nu sunt note', () => {
  const text = [
    '# Caietul',
    '- 2026-10-07 · discuția · spus de om: Răspund scurt.',
    '- Răspund pe larg, fără dată.',
    '- (2026-10-07) cu dată, fără forma notei.',
    '- 2026-10-07 · discuția · verificat în sursă: Rapoartele, fără TVA.',
  ].join('\n');
  assert.deepStrictEqual(N.citesteText(text).map((n) => [n.rand, n.text]), [[1, 'Răspund scurt.'], [4, 'Rapoartele, fără TVA.']]);
});

test('v1: separatoarele și controalele de direcție nu trec ascunse', () => {
  const rlo = String.fromCharCode(0x202e);
  const ls = String.fromCharCode(0x2028);
  const t = N.scurt(`a${rlo}b${ls}c`);
  assert.ok(!t.includes(rlo) && !t.includes(ls) && t.includes('U+202E'), t);
  const s = N.textScris(`a${rlo}b${ls}c`);
  assert.ok(!s.includes(rlo) && !s.includes(ls) && s.includes('U+202E'), s);
  // literele „late” devin obișnuite înainte de orice verificare
  assert.strictEqual(N.textFinal('ｈｔｔｐｓ://exemplu'), 'https://exemplu');
});

test('v1: contextul rămâne scurt, fără dubluri și fără caractere ascunse', () => {
  const note = Array.from({ length: 40 }, (_, i) => ({ data: '2026-10-01', text: `regula ${i}${i === 3 ? ` ${'foarte lung '.repeat(60)}` : ''}`, intariri: 1 }));
  note.splice(2, 0, { data: '2026-10-01', text: 'REGULA 1', intariri: 1 });
  const toate = N.pentruContext(note, { randuri: 12 });
  assert.strictEqual(toate.length, 12);
  assert.ok(toate.every((x) => x.length <= N.MAX_TEXT), 'fiecare rând e scurtat');
  assert.strictEqual(new Set(toate.map((x) => x.toLowerCase())).size, toate.length, 'fără dubluri');
  const zw = String.fromCharCode(0x200b);
  const ascuns = N.scurt(`a${zw}b`);
  assert.ok(!ascuns.includes(zw) && ascuns.includes('U+200B'), 'caracterul ascuns devine vizibil');
  // cele mai întărite întâi, iar marginea în caractere se ține
  const ord = N.pentruContext([{ text: 'rar', intariri: 1, data: '2026-11-01' }, { text: 'des', intariri: 5, data: '2026-10-01' }], {});
  assert.deepStrictEqual(ord, ['des', 'rar']);
  assert.ok(N.pentruContext(note, { caractere: 100 }).join('\n').length <= 100);
});
