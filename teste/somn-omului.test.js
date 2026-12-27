'use strict';
// Somnul omului și „Țin de <organizație>” (docs/memoria-organizatiei.md §3; §14, scenariile 5 și 6; pachetul P5):
// somnul locului personal citește și discuțiile omului din organizațiile lui de pe calculator, cu un semn pe organizație
// ținut în locul personal, și ia din ele doar ce ține de om; un fapt despre o organizație aflat într-o discuție personală
// rămâne personal până alege omul: „du” (textul notei ajunge în notele zilei ale organizației) sau „închide”. Model fals;
// organizația Delta și oamenii ei sunt inventați.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const somn = require('../nucleu/somn');
const C = require('../nucleu/caiet');
const K = require('../nucleu/cunoastere');
const TD = require('../nucleu/tin-de');
const note = require('../nucleu/note');
const { conversatia } = require('./memoria-exemplu');

const OAMENI = [['ilinca', 'Ilinca Marin'], ['luciana', 'Luciana Pop'], ['andreea', 'Andreea Ionescu']];
const NUME = Object.fromEntries(OAMENI);

// O rădăcină founderOS: locul personal al Andreei (asistenta Iris) și clona organizației Delta.
function radacina() {
  const r = temp('fos-somn-om-');
  const scrie = (rel, t) => { fs.mkdirSync(path.dirname(path.join(r, rel)), { recursive: true }); fs.writeFileSync(path.join(r, rel), t); };
  scrie('personal/loc.yaml', 'id: personal\nnume: Andreea\nfel: personal\n');
  scrie('personal/membri.yaml', 'membri:\n  - id: andreea\n    nume: Andreea Ionescu\n');
  scrie('personal/roluri/personal-asistent/fisa.md', '---\nid: personal-asistent\npersonaj: "Iris"\n---\n\n# Iris\n');
  scrie('personal/memorie/stare.md', '# Starea locului\n');
  scrie('organizatii/delta/loc.yaml', 'id: delta\nnume: Delta\nfel: organizatie\nadmin_agenti: ilinca\n');
  scrie('organizatii/delta/membri.yaml', `membri:\n${OAMENI.map(([id, n]) => `  - id: ${id}\n    nume: ${n}\n`).join('')}`);
  scrie('organizatii/delta/reguli.md', '# Regulile organizației\n');
  scrie('organizatii/delta/memorie/stare.md', '# Starea locului\n');
  fs.mkdirSync(path.join(r, 'organizatii/delta/jurnal-operational'), { recursive: true });
  return { personal: path.join(r, 'personal'), delta: path.join(r, 'organizatii/delta') };
}

const disc = (d, nume, om, mesaje, zi = '2026-11-23') => conversatia(d, nume, { zi, om, numeOm: NUME[om], titlu: nume, mesaje });

function model(raspunde) {
  const apeluri = [];
  const m = async (a) => { apeluri.push(a); return a.fel === 'extragere' ? { candidati: raspunde(a, apeluri) } : a.fel === 'extras' ? { text: '- Andreea lucrează în Delta.' } : { generale: [] }; };
  m.apeluri = apeluri;
  return m;
}
const fara = () => model(() => { throw new Error('modelul nu trebuia chemat'); });
const cand = (o) => ({ provenienta: 'spus de om', temei: 'omul', ...o });
const citeste = (d, rel) => { try { return fs.readFileSync(path.join(d, rel), 'utf8'); } catch { return null; } };
const instantaneu = (d) => {
  const out = {};
  const umbla = (rel) => { for (const e of fs.readdirSync(path.join(d, rel), { withFileTypes: true })) { const r = rel ? `${rel}/${e.name}` : e.name; if (e.isDirectory()) umbla(r); else out[r] = fs.readFileSync(path.join(d, r), 'utf8'); } };
  umbla('');
  return out;
};

test('preferința pleacă cu omul (§14, scenariul 6): somnul omului citește doar discuțiile lui din organizație, ia doar ce ține de om, nu scrie nimic în organizație; semnul pe organizație face ca a doua rulare să nu le citească din nou', async () => {
  const { personal, delta } = radacina();
  const a = disc(delta, 'ofertele', 'andreea', [['om', 'Mie scrie-mi scurt, fără formule. Și Lumina plătește la 30 de zile.'], ['model', 'Bine.']]);
  const l = disc(delta, 'luciana', 'luciana', [['om', 'Eu vreau ofertele mereu în PDF, nu în Word.'], ['model', 'Bine.']]);

  // somnul organizației: preferința nu se scrie acolo
  const mo = model(() => [cand({ fel: 'preferinta', text: 'Andreea vrea mesajele scurte, fără formule.', titlu: 'Scurt', vorbe: '„scrie-mi scurt, fără formule”', conversatia: a })]);
  const ro = await somn.ruleaza(delta, { cheama: mo, azi: '2026-11-24' });
  assert.deepStrictEqual([ro.adaugate, ro.neasezate], [0, 1]);
  assert.strictEqual(fs.existsSync(path.join(delta, 'cunoastere/profil')), false, 'nimic despre om în organizație');

  // somnul omului
  assert.strictEqual(somn.areCeva(personal), true, 'discuția din organizație e de lucru pentru somnul omului');
  const inainte = instantaneu(delta);
  const m = model((x) => {
    assert.match(x.text, /Organizațiile omului de pe acest calculator \(id: nume\): delta: Delta\./);
    assert.match(x.text, /conversația: organizatii\/delta\/memorie\/conversatii\/2026\/11\/2026-11-23-ofertele\.md · om · 2026-11-23 · din organizația „Delta” \(delta\)\n/);
    assert.doesNotMatch(x.text, /ofertele mereu în PDF/, 'conversația altui om din aceeași clonă nu se citește');
    assert.match(x.instructiuni, /din ele scoți doar „preferinta” și „despre-om”/);
    return [
      cand({ fel: 'preferinta', text: 'Mesajele către Andreea, scurte și fără formule.', titlu: 'Scurt, fără formule', vorbe: '„scrie-mi scurt, fără formule”', conversatia: `organizatii/delta/${a}` }),
      cand({ fel: 'fapt', organizatie: 'delta', text: 'Lumina plătește la 30 de zile.', vorbe: '„Lumina plătește la 30 de zile”', conversatia: `organizatii/delta/${a}` }),
      cand({ fel: 'meserie', tema: 'oferte', text: 'Ofertele pentru Delta pleacă dimineața.', provenienta: 'dedus de model', temei: 'lucru', conversatia: `organizatii/delta/${a}` }),
    ];
  });
  const r = await somn.ruleaza(personal, { cheama: m, azi: '2026-11-24' });
  assert.strictEqual(r.eroare, null);
  assert.deepStrictEqual([r.adaugate, r.neasezate, r.tinDe], [1, 2, 0]);
  const [pref] = fs.readdirSync(path.join(personal, 'cunoastere/profil/preferinte'));
  assert.match(citeste(personal, `cunoastere/profil/preferinte/${pref}`), /- 2026-11-23 · discuția „ofertele”, în Delta · spus de om: Mesajele către Andreea, scurte și fără formule\./);
  const ns = citeste(personal, 'memorie/somn/2026-11-24.md');
  assert.match(ns, /\*\*neașezat\*\*: „Lumina plătește la 30 de zile\.” · discuția e în Delta: de aici somnul omului ia doar ce ține de om/);
  assert.deepStrictEqual(instantaneu(delta), inainte, 'somnul omului nu scrie nimic în organizație');
  assert.strictEqual(fs.existsSync(path.join(personal, 'memorie/tin-de.md')), false);

  // semnul pe organizație, în locul personal: doar conversația Andreei; semnul locului personal nu o are
  const semn = JSON.parse(citeste(personal, 'memorie/somn/organizatii/delta.json'));
  assert.deepStrictEqual(Object.keys(semn.conversatii), [a]);
  assert.strictEqual(fs.existsSync(path.join(personal, 'memorie/somn/semn.json')), false);
  assert.ok(!Object.keys(semn.conversatii).includes(l));

  // a doua rulare nu citește din nou
  assert.strictEqual(somn.areCeva(personal), false);
  assert.strictEqual((await somn.ruleaza(personal, { cheama: fara(), azi: '2026-11-25' })).nimic, true);

  // discuția continuată: doar mesajele noi
  const abs = path.join(delta, a);
  fs.appendFileSync(abs, '\n**Andreea Ionescu** (10:00):\nSăptămâna asta lucrez de acasă.\n');
  const m3 = model((x) => { assert.match(x.text, /continuare, de la mesajul 3/); assert.doesNotMatch(x.text, /Lumina plătește/); return []; });
  await somn.ruleaza(personal, { cheama: m3, azi: '2026-11-25' });
  assert.strictEqual(m3.apeluri.filter((x) => x.fel === 'extragere').length, 1);
});

test('personalul nu trece (§14, scenariul 5): faptul despre o organizație, spus într-o discuție personală, stă în „Țin de”; ajunge în organizație doar după „du”, cu omul în sursă și proveniența păstrată, iar somnul organizației îl așază', async () => {
  const { personal, delta } = radacina();
  const p = disc(personal, 'planul-saptamanii', 'andreea', [['om', 'Iris, să știi: Editura Nord plătește la 45 de zile, nu la 30.'], ['om', 'Brutăria Sud vrea facturile pe adresa din Pipera.'], ['model', 'Am reținut.']]);
  const inainte = instantaneu(delta);
  const m = model((x) => {
    assert.match(x.instructiuni, /„fapt”: doar din discuțiile din locul personal, despre una din organizațiile omului; „organizatie”: id-ul ei/);
    return [
      cand({ fel: 'fapt', organizatie: 'delta', text: 'Editura Nord plătește la 45 de zile, nu la 30.', vorbe: '„Editura Nord plătește la 45 de zile”', conversatia: p }),
      cand({ fel: 'fapt', organizatie: 'delta', text: 'Brutăria Sud vrea facturile pe adresa din Pipera.', vorbe: '„Brutăria Sud vrea facturile pe adresa din Pipera”', conversatia: p }),
      cand({ fel: 'fapt', organizatie: 'gamma', text: 'Gamma are birou nou.', provenienta: 'dedus de model', temei: 'lucru', conversatia: p }),
    ];
  });
  const r = await somn.ruleaza(personal, { cheama: m, azi: '2026-11-24' });
  assert.deepStrictEqual([r.tinDe, r.neasezate, r.adaugate], [2, 1, 0]);
  assert.match(citeste(personal, 'memorie/somn/2026-11-24.md'), /„gamma” nu e o organizație a omului de pe acest calculator/);
  assert.deepStrictEqual(somn.ceAmInvatat(personal, { de: '2026-11-24' }).n, 0, '„Țin de” nu e „Ce am învățat ieri”');
  assert.deepStrictEqual(instantaneu(delta), inainte, 'nimic nu trece singur');

  // forma listei: nota, cu organizația, starea, ziua somnului și conversația în coadă
  const t = citeste(personal, 'memorie/tin-de.md');
  assert.match(t, /^# Țin de organizațiile tale\n/);
  assert.match(t, new RegExp(`\\n- 2026-11-23 · discuția „planul-saptamanii” · spus de om: Editura Nord plătește la 45 de zile, nu la 30\\. \`n-[a-z0-9]+ ×1 2026-11-23 · ține de delta · nehotărât · aflat 2026-11-24 · conversația ${p.replace(/[.]/g, '\\.')}\`\\n`));
  const l = TD.lista(personal, { deLa: '2026-11-24' });
  assert.deepStrictEqual(l.organizatii.map((o) => [o.id, o.nume, o.noi.length, o.vechi.length, o.adunat]), [['delta', 'Delta', 2, 0, null]]);
  const [nord, sud] = l.organizatii[0].noi;

  // același lucru aflat din nou nu se pune a doua oară
  const p2 = disc(personal, 'iar-nord', 'andreea', [['om', 'Repet: Editura Nord plătește la 45 de zile.'], ['model', 'Știu.']], '2026-11-24');
  const m2 = model((x) => {
    assert.match(x.text, new RegExp(`- ${nord.nume} \\(ține de delta, nehotărât\\): Editura Nord`));
    return [cand({ fel: 'fapt', organizatie: 'delta', text: 'la fel', aceeasi_cu: nord.nume, vorbe: '„Editura Nord plătește la 45 de zile”', conversatia: p2 })];
  });
  const r2 = await somn.ruleaza(personal, { cheama: m2, azi: '2026-11-25' });
  assert.strictEqual(r2.tinDe, 0);
  assert.strictEqual(TD.citeste(personal).length, 2);

  // „du-l în Delta”: textul notei, nu conversația, în notele zilei ale organizației
  const d = TD.du(personal, { nume: nord.nume, azi: '2026-11-25' });
  assert.deepStrictEqual(d.alese.map((x) => x.nume), [nord.nume]);
  assert.deepStrictEqual(d.organizatii.map((o) => [o.id, o.randuri]), [['delta', 1]]);
  const zilei = citeste(delta, K.ZILEI);
  assert.match(zilei, /^# Notele zilei ale locului\n/);
  assert.match(zilei, /\n- 2026-11-23 · Andreea Ionescu, adus din locul personal, discuția „planul-saptamanii” · spus de om: Editura Nord plătește la 45 de zile, nu la 30\.\n$/);
  assert.doesNotMatch(zilei, /Brutăria|să știi/, 'doar textul notei duse, nu discuția');
  assert.ok(!fs.existsSync(path.join(delta, 'memorie/conversatii')), 'conversația rămâne a omului');
  assert.deepStrictEqual(TD.citeste(personal).map((x) => [x.nume, x.stare, x.cand]), [[nord.nume, 'dus', '2026-11-25'], [sud.nume, 'nehotarat', null]]);

  // „închide”: rămâne personal și nu mai e arătat
  TD.inchide(personal, { nume: sud.nume, azi: '2026-11-25' });
  assert.deepStrictEqual(TD.lista(personal).organizatii, []);
  assert.match(citeste(personal, 'memorie/tin-de.md'), /Brutăria Sud vrea facturile pe adresa din Pipera\. `n-[a-z0-9]+ ×1 2026-11-23 · ține de delta · închis 2026-11-25 · aflat 2026-11-24/);
  assert.doesNotMatch(citeste(delta, K.ZILEI), /Brutăria/);

  // somnul organizației îl așază pe pagina subiectului, ca spus de Andreea (nu e primul somn al locului, deci vorbele
  // omului s-ar căuta în conversație, pe care organizația n-o are)
  fs.mkdirSync(path.join(delta, 'memorie/somn'), { recursive: true });
  fs.writeFileSync(path.join(delta, 'memorie/somn/semn.json'), '{\n  "conversatii": {}\n}\n');
  const mo = model((x) => {
    assert.match(x.text, /- z-1: 2026-11-23 · Andreea Ionescu, adus din locul personal/);
    return [cand({ fel: 'fapt', text: 'la fel', tema: 'clienti', din_zilei: 'z-1' })];
  });
  const ro = await somn.ruleaza(delta, { cheama: mo, azi: '2026-11-26' });
  assert.strictEqual(ro.adaugate, 1);
  const [n] = C.citesteParte(delta, K.RADACINA, 'clienti').note;
  assert.deepStrictEqual([n.provenienta, n.sursa, n.text], ['spus de om', 'Andreea Ionescu, adus din locul personal, discuția „planul-saptamanii”', 'Editura Nord plătește la 45 de zile, nu la 30.']);
  assert.doesNotMatch(citeste(delta, 'memorie/somn/2026-11-26.md'), /coborât la „dedus de model”/);
  assert.strictEqual(C.citesteParte(delta, K.RADACINA, 'zilei').note.length, 0);
});

test('lista: cele noi rând cu rând, cele din zilele trecute într-un singur rând adunat; „du” toate și „închide” toate, pe organizație și pe „din”; ce e hotărât nu se mai alege', () => {
  const { personal, delta } = radacina();
  const pune = (text, aflat) => TD.adauga(personal, { nota: note.cuNume({ data: '2026-11-20', sursa: 'discuția „x”', provenienta: 'dedus de model', text }), organizatie: 'delta', aflat });
  pune('Vechi unu.', '2026-11-21');
  pune('Vechi doi.', '2026-11-22');
  pune('Vechi trei.', '2026-11-22');
  pune('Nou unu.', '2026-11-24');
  pune('Nou doi.', '2026-11-24');
  assert.strictEqual(pune('Nou doi.', '2026-11-24').nou, false, 'același lucru nu se pune de două ori');

  const l = TD.lista(personal, { deLa: '2026-11-24' });
  const [o] = l.organizatii;
  assert.deepStrictEqual([l.nehotarate, o.noi.map((x) => x.text), o.vechi.length, o.adunat], [5, ['Nou unu.', 'Nou doi.'], 3, '3 lucruri țin de Delta, nehotărâte']);
  assert.strictEqual(TD.randAdunat(1, 'Delta'), 'Un lucru ține de Delta, nehotărât');
  assert.strictEqual(TD.randAdunat(21, 'Delta'), '21 de lucruri țin de Delta, nehotărâte');
  const t = TD.text(l);
  assert.match(t, /^Țin de Delta:\n- `n-[a-z0-9]+` Nou unu\. \(dedus de model; discuția „x”; 2026-11-20\)\n/);
  assert.match(t, /\n- 3 lucruri țin de Delta, nehotărâte \(din zilele trecute; nu se mai arată rând cu rând/);
  assert.match(t, /Alegi, la fiecare sau la toate: „du-l în Delta” \(duce acolo doar textul notei\) sau „închide” \(rămâne doar al tău\)\.$/);

  // „du-le pe toate” din rândul adunat: doar cele din zilele trecute
  const d = TD.du(personal, { toate: true, din: 'vechi', deLa: '2026-11-24', azi: '2026-11-24' });
  assert.deepStrictEqual(d.alese.map((x) => x.text), ['Vechi unu.', 'Vechi doi.', 'Vechi trei.']);
  const zilei = C.citesteParte(delta, K.RADACINA, 'zilei').note;
  assert.deepStrictEqual(zilei.map((x) => [x.text, x.sursa, x.provenienta]), ['Vechi unu.', 'Vechi doi.', 'Vechi trei.'].map((x) => [x, 'Andreea Ionescu, adus din locul personal, discuția „x”', 'dedus de model']));
  assert.ok(TD.eAdus(zilei[0].sursa));

  // ce e dus nu se mai duce; un nume necunoscut e o eroare
  const n = TD.citeste(personal).find((x) => x.text === 'Vechi unu.').nume;
  assert.deepStrictEqual(TD.du(personal, { nume: n, azi: '2026-11-25' }).sarite, [{ nume: n, motiv: 'dus deja, pe 2026-11-24' }]);
  assert.strictEqual(C.citesteParte(delta, K.RADACINA, 'zilei').note.length, 3);
  assert.throws(() => TD.du(personal, { nume: 'n-zzzz' }), (e) => e.cod === 'inexistent');
  assert.throws(() => TD.du(personal, {}), (e) => e.cod === 'validare');

  // „închide-le pe toate”, din linia de comandă, din locul organizației: rămân personale; lista e goală
  const cli = (...a) => spawnSync(process.execPath, [path.join(__dirname, '..', 'consolidare.js'), ...a, '--loc', delta], { encoding: 'utf8' });
  const lista = JSON.parse(cli('tin-de', '--de-la', '2026-11-24', '--json').stdout);
  assert.deepStrictEqual(lista.organizatii[0].noi.length, 2);
  const inch = cli('inchide', 'toate', '--organizatie', 'delta');
  assert.strictEqual(inch.status, 0, inch.stderr);
  assert.match(inch.stdout, /- Închis: „Nou unu\.”: rămâne doar al tău\./);
  assert.strictEqual(cli('tin-de').stdout.trim(), 'Nimic nu ține de organizațiile tale, nehotărât.');
  assert.strictEqual(C.citesteParte(delta, K.RADACINA, 'zilei').note.length, 3, '„închide” nu scrie nimic în organizație');

  // o organizație care nu mai e pe calculator: nimic nu se duce pe jumătate
  pune('Al altei organizații.', '2026-11-25');
  const [x] = TD.citeste(personal).filter((y) => y.stare === 'nehotarat');
  fs.rmSync(path.join(delta, 'membri.yaml'));
  assert.throws(() => TD.du(personal, { nume: x.nume }), (e) => e.cod === 'indisponibil');
  assert.strictEqual(TD.citeste(personal).find((y) => y.nume === x.nume).stare, 'nehotarat');
});

// Raportul 93 (punctul 6 al probei 92): în locul personal, rândurile din `cunoastere/notele-zilei.md`, scrise ziua de
// sesiune, nu le consuma nimeni. Le consumă somnul omului, ca orice lucru aflat.
test('notele zilei ale locului personal le consumă somnul omului: ce e despre o organizație a lui trece la „Țin de”, restul la profil sau la caiet; fișierul se golește (raportul 93)', async () => {
  const { personal, delta } = radacina();
  fs.mkdirSync(path.join(personal, '.git'), { recursive: true });
  fs.mkdirSync(path.join(personal, 'cunoastere'), { recursive: true });
  fs.writeFileSync(path.join(personal, 'cunoastere/notele-zilei.md'), '# Notele zilei ale locului\n\n- 2026-11-23 · discuția „planul” · dedus de model: Delta lucrează cu Antalis pentru hârtie.\n- 2026-11-23 · discuția „planul” · dedus de model: Andreea preferă rapoartele lunea.\n- 2026-11-23 · discuția „planul” · dedus de model: Ceva fără loc.\n');
  assert.strictEqual(somn.areCeva(personal), true, 'notele zilei ale locului personal sunt de lucru');
  assert.strictEqual(require('../nucleu/somn-ritm').deLucru(personal).are, true, 'și pentru ceas');
  const inainte = instantaneu(delta);
  const m = model((x) => {
    assert.match(x.text, /## Notele zilei ale locului personal de așezat \(`cunoastere\/notele-zilei\.md`\)\n\n- z-1: /);
    return [
      cand({ fel: 'fapt', organizatie: 'delta', text: 'Delta lucrează cu Antalis pentru hârtie.', provenienta: 'dedus de model', temei: 'lucru', din_zilei: 'z-1', conversatia: null }),
      cand({ fel: 'despre-om', fisier_profil: 'stil-de-lucru', text: 'Andreea preferă rapoartele lunea.', provenienta: 'dedus de model', temei: 'lucru', din_zilei: 'z-2', conversatia: null }),
    ];
  });
  const r = await somn.ruleaza(personal, { cheama: m, azi: '2026-11-24' });
  assert.strictEqual(r.eroare, null);
  assert.deepStrictEqual(TD.citeste(personal).map((x) => [x.organizatie, x.text, x.stare]), [['delta', 'Delta lucrează cu Antalis pentru hârtie.', 'nehotarat']]);
  assert.match(citeste(personal, 'cunoastere/profil/stil-de-lucru.md') || '', /Andreea preferă rapoartele lunea/);
  assert.match(C.citesteParte(personal, 'personal-asistent', 'diverse').note.map((n) => n.text).join('\n'), /Ceva fără loc/, 'restul, în caietul asistentului personal');
  assert.strictEqual(citeste(personal, 'cunoastere/notele-zilei.md').split('\n').filter((x) => x.startsWith('- ')).length, 0, 'golite');
  assert.deepStrictEqual(instantaneu(delta), inainte, 'nimic nu trece singur în organizație');
  assert.strictEqual(somn.areCeva(personal), false);
});
