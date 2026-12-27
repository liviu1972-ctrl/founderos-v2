'use strict';
// Memoria agentului, cum o vede omul (memoria-agentilor.md §9; contractul 1.12): rezumatul de la rol, memoria întreagă
// la cerere, drumul unei note din notele somnului, discuția numită cu titlul și ziua ei, starea somnului, copia,
// „Despre organizație”, cărțile și semnele, istoricul cu căutarea din v1 și citirea prin serverul interfeței. Datele
// sunt inventate (Ada, asistenta Ilincăi Marin), făcute prin program: trei nopți de somn cu un model fals.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const M = require('../nucleu/memoria-agentului');
const C = require('../nucleu/caiet');
const contract = require('../nucleu/contract');
const forma = require('../contract/verifica');
const T = require('../nucleu/trepte');
const E = require('./memoria-exemplu');

const ACUM = new Date('2026-11-22T10:00:00');
const scrie = (d, rel, text) => { fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true }); fs.writeFileSync(path.join(d, rel), text); };

async function ada() {
  const d = E.faLocul(temp('founderos-memoria-'));
  const conv = await E.nopti(d);
  return { d, ...conv };
}

test('pasul din drumul unei note, pe limba omului; „scrisă pe loc” doar unde programul o știe (nota zilei)', () => {
  const p = (miscare, unde, o) => M.pasul({ data: '2026-11-20', miscare, unde }, o);
  assert.deepStrictEqual(p('adaugă', 'în tema „facturi”'), { la: '2026-11-20', fel: 'adaugat', text: 'Adăugată în tema „facturi”.' });
  assert.strictEqual(p('adaugă', 'în pe de rost (tema „facturi”, îndreptarea omului)').text, 'Pusă pe de rost: o îndreptare de la tine ține de la prima.');
  assert.strictEqual(p('adaugă', 'în pe de rost (tema „facturi”, îndreptarea omului)', { personal: false }).text, 'Pusă pe de rost: o îndreptare de la om ține de la prima.');
  assert.strictEqual(p('adaugă', 'în tema „diverse” (nota zilei, fără loc găsit de model)').text, 'Scrisă pe loc, în notele zilei; somnul a pus-o în tema „diverse”.');
  assert.doesNotMatch(p('adaugă', 'în tema „email”').text, /pe loc/, 'fără nota zilei, „scrisă pe loc” nu se inventează');
  assert.strictEqual(p('întărește', 'în tema „whatsapp” (×3)', { discutia: { titlu: 'Factura de curent' } }).text, 'Întărită, a 3-a oară: în discuția „Factura de curent”.');
  assert.strictEqual(p('întărește', 'în pe de rost (×2, nu mai e de reverificat)').text, 'Întărită, a 2-a oară. Nu mai e de reverificat.');
  assert.strictEqual(p('urcă', 'din tema „whatsapp” în pe de rost (verificată, a 3-a întărire)').text, 'Urcată pe de rost: verificată, la a 3-a întărire.');
  assert.strictEqual(p('coboară', 'din pe de rost în tema „email”').text, 'Coborâtă din pe de rost în tema „email”: pe de rost era plin.');
  assert.strictEqual(p('coboară', 'din tema „email” în istoric 2026 (tema trecea de pagină)').text, 'Ieșită în istoric: tema „email” trecea de o pagină.');
  assert.strictEqual(p('înlocuiește', 'în pe de rost (tema „calendar”, omul s-a răzgândit) (în locul lui n-a98b)').text, 'Pusă pe de rost, în locul celei vechi: te-ai răzgândit.');
  assert.strictEqual(p('înlocuită', 'în istoric 2026 (de n-pz0x)').text, 'Înlocuită; a trecut în istoric.');
  assert.strictEqual(p('retrage', 'din tema „email” în istoric 2026 (termenul 2026-11-01 a trecut)').text, 'Retrasă în istoric: termenul ei a trecut.');
  assert.strictEqual(p('contopită', 'din tema „email” în istoric 2026 (în n-x1y2)').fel, 'contopita');
  assert.strictEqual(p('aceeași', 'în tema „email”, fără întărire: aceeași discuție'), null, '„aceeași” nu e un pas');
});

test('discuția din care vine o notă: titlul și ziua, din capul fișierului; fără fișier, ziua și atât', () => {
  const d = E.faLocul(temp('founderos-memoria-'));
  const rel = E.conversatia(d, 'factura', { zi: '2026-11-19', ora: '22:30', titlu: 'Factura de la Antalis', mesaje: [['om', 'Unde trimit factura?'], ['model', 'La Mădălina.']] });
  assert.deepStrictEqual(M.discutia(d, rel), { titlu: 'Factura de la Antalis', zi: require('../nucleu/structura').ziLocala(new Date('2026-11-19T22:30:00Z')), om: 'ilinca' });
  assert.deepStrictEqual(M.discutia(d, 'memorie/conversatii/2026/10/2026-10-02-stearsa.md'), { titlu: null, zi: '2026-10-02', om: null });
  assert.strictEqual(M.discutia(d, '../secret.md'), null, 'doar conversațiile locului');
  assert.strictEqual(M.discutia(d, null), null);
});

test('memoria întreagă: pe de rost, teme, „Despre tine”; fiecare notă cu discuția, vorbele omului, drumul și ce a înlocuit', async () => {
  const { d } = await ada();
  const m = M.memoria(d, E.AS, { personal: d, acum: ACUM });
  assert.deepStrictEqual(forma.verificaMemorie({ contract: forma.VERSIUNE, rol: E.AS, ...m }), []);
  const dupa = (l, t) => l.find((n) => n.text === t);
  const facturi = dupa(m.peDeRost, E.TEXTE.facturi);
  assert.deepStrictEqual([facturi.provenienta, facturi.intariri, facturi.parte, facturi.tema], ['om', 2, 'pe-de-rost', 'facturi']);
  assert.deepStrictEqual(facturi.deUnde, { discutia: { titlu: 'Factura de la Antalis', zi: '2026-11-19', om: 'ilinca' }, vorbe: 'tot ce e factură pentru tipografie merge direct la ea' });
  assert.deepStrictEqual(facturi.drum.map((x) => [x.la, x.fel]), [['2026-11-20', 'adaugat'], ['2026-11-21', 'intarit']]);
  assert.match(facturi.drum[1].text, /în discuția „Factura de curent”/);
  const wa = dupa(m.peDeRost, E.TEXTE.whatsapp);
  assert.deepStrictEqual(wa.drum.map((x) => x.fel), ['adaugat', 'intarit', 'intarit', 'urcat'], 'verificată, urcată la a treia întărire');
  const noua = dupa(m.peDeRost, E.TEXTE.sedinta930);
  assert.deepStrictEqual(noua.inlocuieste.map((x) => [x.text, x.provenienta, x.data]), [[E.TEXTE.sedinta10, 'om', '2026-11-19']]);
  assert.deepStrictEqual(m.teme.map((t) => t.tema), ['email']);
  assert.deepStrictEqual(m.teme[0].note.map((n) => n.provenienta).sort(), ['dedus', 'om']);
  assert.strictEqual(m.despre.fel, 'profil');
  assert.match(m.despre.peScurt, /Tipografia Delta/);
  assert.deepStrictEqual(m.despre.preferinte.map((n) => [n.text, n.parte, n.deUnde.vorbe]), [[E.TEXTE.scurt, 'preferinta', 'pe whatsapp scrie-mi scurt, fără formule']]);
  assert.deepStrictEqual(m.despre.aflat.map((n) => [n.text, n.tema, n.provenienta]), [[E.TEXTE.radu, 'oameni', 'dedus']]);
  assert.deepStrictEqual([m.carti, m.semne, m.nuNePrivesc], [[], [], []], 'asistentul personal are bibliotecă, goală');
});

test('nopțile: cele mai noi întâi, o notă pe rând cu felurile ei; nota înlocuită nu are rândul ei; ce a adus ultima noapte', async () => {
  const { d } = await ada();
  const m = M.memoria(d, E.AS, { personal: d, acum: ACUM });
  assert.deepStrictEqual(m.nopti.map((n) => n.data), ['2026-11-22', '2026-11-21', '2026-11-20']);
  assert.deepStrictEqual(m.nopti[0].miscari.map((x) => [x.nota.text, x.fel]), [[E.TEXTE.sedinta930, ['inlocuit']], [E.TEXTE.whatsapp, ['intarit', 'urcat']]]);
  assert.ok(!m.nopti[0].miscari.some((x) => x.nota.text === E.TEXTE.sedinta10), 'nota veche apare la cea nouă, la „A înlocuit”');
  // prima noapte: nota de atunci, înlocuită între timp, se arată din istoric
  const veche = m.nopti[2].miscari.find((x) => x.nota.text === E.TEXTE.sedinta10).nota;
  assert.deepStrictEqual([veche.parte, veche.iesita.fel, veche.iesita.la, veche.iesita.inlocuitaDe], ['istoric', 'inlocuita', '2026-11-22', noua(m).nume]);
  assert.deepStrictEqual(m.rezumat.somn.ultimaNoapte, { data: '2026-11-22', noi: 0, schimbari: 2 });
  assert.deepStrictEqual(M.ceAAdus(M.stareaLocului(d, { acum: ACUM }).miscari, 'alt-rol'), null);
  function noua(x) { return x.peDeRost.find((n) => n.text === E.TEXTE.sedinta930); }
});

test('rezumatul de la rol: numerele pe părți, treapta și marginile ei din trepte.js, somnul, fără Git nicio copie', async () => {
  const { d } = await ada();
  const r = M.rezumat(d, E.AS, { treapta: 'medie', personal: d, acum: ACUM });
  assert.deepStrictEqual(r, {
    treapta: 'medie', margini: { peDeRost: T.margini('medie').peDeRost, teme: T.margini('medie').teme },
    peDeRost: 3, teme: 1, noteInTeme: 2, noteleZilei: 0, istoric: 1,
    despre: { fel: 'profil', peScurt: true, preferinte: 1, aflat: 1, randuri: 0 },
    carti: 0, cartiVechi: 0, semne: 0, deReverificat: 0,
    somn: { ultima: '2026-11-22', noptiFara: 0, ultimaNoapte: { data: '2026-11-22', noi: 0, schimbari: 2 } }, copie: null,
  });
  assert.deepStrictEqual(M.rezumat(d, E.AS, { treapta: 'mica', personal: d, acum: ACUM }).margini, { peDeRost: 10, teme: 8 }, 'marginile vin din trepte.js');
  // o notă a zilei, de așezat la noapte
  fs.appendFileSync(path.join(d, 'roluri', E.AS, 'caiet.md'), '- 2026-11-22 · discuția de azi · spus de om: Joia nu programez nimic după 16.\n');
  assert.strictEqual(M.rezumat(d, E.AS, { personal: d, acum: ACUM }).noteleZilei, 1);
  // un agent nou: totul gol
  const nou = E.faLocul(temp('founderos-memoria-nou-'));
  assert.deepStrictEqual(M.rezumat(nou, E.AS, { personal: nou, acum: ACUM }), {
    treapta: 'medie', margini: { peDeRost: 20, teme: 12 }, peDeRost: 0, teme: 0, noteInTeme: 0, noteleZilei: 0, istoric: 0,
    despre: { fel: 'profil', peScurt: false, preferinte: 0, aflat: 0, randuri: 0 }, carti: 0, cartiVechi: 0, semne: 0, deReverificat: 0,
    somn: { ultima: null, noptiFara: null, ultimaNoapte: null }, copie: null,
  });
});

test('starea somnului: ultima noapte reușită din notele somnului sau din rulările lui („nimic nou” e somn făcut); căzutul nu se numără; nopțile fără somn, după ora 6', async () => {
  const d = E.faLocul(temp('founderos-memoria-somn-'));
  assert.deepStrictEqual(M.stareaSomnului(d, { acum: ACUM, rulari: [] }), { ultima: null, noptiFara: null });
  scrie(d, 'memorie/somn/2026-11-18.md', '# Somnul din 2026-11-18\n\n## Pe scurt · 03:10\n\n- loturi: 1 așezate\n');
  scrie(d, 'memorie/somn/2026-11-19.md', '# Somnul din 2026-11-19\n\n## Pe scurt · 03:10\n\n- loturi: 0 așezate, 1 căzute\n- **căzut**: lotul 1 a căzut: limita\n');
  assert.deepStrictEqual(M.stareaSomnului(d, { acum: new Date('2026-11-22T10:00:00'), rulari: [] }), { ultima: '2026-11-18', noptiFara: 4 });
  assert.deepStrictEqual(M.stareaSomnului(d, { acum: new Date('2026-11-22T03:00:00'), rulari: [] }), { ultima: '2026-11-18', noptiFara: 3 }, 'la 3 noaptea, noaptea de azi nu s-a încheiat');
  // o rulare „sarita · nimic nou” a procesului somnului nu lasă notă, dar e somn făcut; una eșuată nu
  const rulari = [{ la: '2026-11-21T01:30:00.000Z', proces: 'consolidare', rezultat: 'esuata' }, { la: '2026-11-20T01:30:00.000Z', proces: 'consolidare', rezultat: 'sarita' }, { la: '2026-11-21T07:00:00.000Z', proces: 'dimineata', rezultat: 'reusita' }];
  assert.deepStrictEqual(M.stareaSomnului(d, { acum: new Date('2026-11-22T10:00:00'), rulari }), { ultima: require('../nucleu/structura').ziLocala(new Date('2026-11-20T01:30:00.000Z')), noptiFara: 2 });
  // fără listă, rulările se citesc din memorie/rulari/
  scrie(d, 'memorie/rulari/2026-11.md', '# Rulările ceasului, 2026-11\n\n- 2026-11-22T01:20:00.000Z · consolidare · sarita · nimic nou\n');
  assert.deepStrictEqual(M.stareaSomnului(d, { acum: new Date('2026-11-22T10:00:00') }), { ultima: require('../nucleu/structura').ziLocala(new Date('2026-11-22T01:20:00.000Z')), noptiFara: 0 });
});

test('copia memoriei: aceeași verificare ca pornirea sesiunii (fără depozit la distanță, „doar pe acest calculator”)', () => {
  const d = E.faLocul(temp('founderos-memoria-git-'));
  assert.strictEqual(M.copia(d), null, 'fără Git');
  const git = (cwd, ...a) => execFileSync('git', ['-C', cwd, ...a], { stdio: 'pipe' });
  git(d, 'init', '-q');
  git(d, '-c', 'user.name=Proba', '-c', 'user.email=proba@example.com', 'commit', '-q', '--allow-empty', '-m', 'început');
  assert.strictEqual(M.copia(d), false, 'fără depozit la distanță');
  const dep = temp('founderos-memoria-depozit-');
  git(dep, 'init', '-q', '--bare');
  git(d, 'remote', 'add', 'origin', dep);
  git(d, 'push', '-q', '-u', 'origin', 'HEAD');
  assert.strictEqual(M.copia(d), true);
});

test('„Despre organizație”: rândurile din organizatia.md, cu data când o au; fără dată, fără dată; niciun format nou', () => {
  const d = E.faLocul(temp('founderos-memoria-org-'), { fel: 'organizatie', roluri: { ssm: 'Nog' }, nume: 'Tipografia Delta' });
  assert.deepStrictEqual(M.organizatia(d, 'ssm'), []);
  scrie(d, 'roluri/ssm/organizatia.md', '---\ntitlu: Despre organizație\n---\n\n# Tipografia Delta\n\n<!-- formular: un rând pe lucru -->\n\n## Oamenii\n\n- 2026-09-04 · Radu e șeful turei de zi.\n- Mădălina se ocupă de ITM.\n\n## Locul\n\n- 2026-10-02 · onboarding · spus de om: Tura de noapte are 9 oameni.\n- _Nimic încă._\n');
  assert.deepStrictEqual(M.organizatia(d, 'ssm'), [
    { text: 'Radu e șeful turei de zi.', data: '2026-09-04', sectiune: 'Oamenii' },
    { text: 'Mădălina se ocupă de ITM.', data: null, sectiune: 'Oamenii' },
    { text: 'Tura de noapte are 9 oameni.', data: '2026-10-02', sectiune: 'Locul' },
  ]);
  const r = M.rezumat(d, 'ssm', { acum: ACUM });
  assert.deepStrictEqual(r.despre, { fel: 'organizatie', peScurt: false, preferinte: 0, aflat: 0, randuri: 3 });
});

test('cărțile și semnele: puterea din antet, veche după termen, din pachet sau ale locului, semnele „de reverificat”; doar antetul se citește', () => {
  const d = E.faLocul(temp('founderos-memoria-carti-'), { fel: 'organizatie', roluri: { ssm: 'Nog' } });
  const carte = (id, antet) => scrie(d, `roluri/ssm/biblioteca/${id}.md`, `---\n${antet}\n---\n\n# Carte\n\n## Articolul 1\n\n${'Text de lege. '.repeat(2000)}\n`);
  carte('legea-ssm', 'titlu: "Legea securității și sănătății în muncă"\nfel: lege\nputere: obliga\nse_verifica: lunar\nverificat_la: 2026-11-02\nforma_din: 2026-06-01');
  carte('spete-itm', 'titlu: "Spețe din controalele ITM"\nfel: spete\nse_verifica: trimestrial\nverificat_la: 2026-03-01');
  carte('ghid-registru', 'titlu: "Ghidul aplicației de registru"\nfel: documentatie\nputere: descrie\nse_verifica: niciodata');
  scrie(d, 'roluri/ssm/biblioteca/cuprins.md', '# Biblioteca: cuprinsul\n');
  scrie(d, 'roluri/ssm/pachet.json', JSON.stringify({ fisiere: { 'roluri/ssm/biblioteca/legea-ssm.md': 'x', 'roluri/ssm/biblioteca/spete-itm.md': 'y' } }));
  scrie(d, 'roluri/ssm/biblioteca/semne.md', '# Semnele locului\n\n## Semnele\n\n- legea-ssm#Articolul 1 · instruirea la angajare `×3 2026-11-20 · de reverificat`\n- ghid-registru#Fișa de instruire · semnarea fișelor `×7 2026-11-21`\n\n## Ce nu privește locul\n\n- nu ne privește: spete-itm · firma nu are depozit `2026-11-01`\n');
  const b = M.cartile(d, 'ssm', { acum: ACUM });
  assert.deepStrictEqual(b.carti.map((c) => [c.carte, c.putere, c.dinPachet, c.veche, c.deReverificat, c.verificatLa, c.formaDin]), [
    ['ghid-registru', 'descrie', false, false, 0, null, null],
    ['legea-ssm', 'obliga', true, false, 1, '2026-11-02', '2026-06-01'],
    ['spete-itm', 'sfatuieste', true, true, 0, '2026-03-01', null],
  ]);
  assert.deepStrictEqual(b.semne.map((s) => [s.titluCarte, s.loc, s.intariri, s.ultima, s.deReverificat]), [
    ['Legea securității și sănătății în muncă', 'Articolul 1', 3, '2026-11-20', true],
    ['Ghidul aplicației de registru', 'Fișa de instruire', 7, '2026-11-21', false],
  ]);
  assert.deepStrictEqual(b.nuNePrivesc, [{ carte: 'spete-itm', titluCarte: 'Spețe din controalele ITM', loc: null, text: 'firma nu are depozit' }]);
  const r = M.rezumat(d, 'ssm', { acum: ACUM });
  assert.deepStrictEqual([r.carti, r.cartiVechi, r.semne, r.deReverificat], [3, 1, 2, 1]);
});

test('istoricul: cele ieșite mai de curând întâi; căutarea din v1, fără diacritice, toate cuvintele (cel mult 8)', async () => {
  const { d } = await ada();
  const i = M.istoricul(d, E.AS, { personal: d });
  assert.deepStrictEqual([i.total, i.gasite, i.note.map((n) => n.text)], [1, 1, [E.TEXTE.sedinta10]]);
  assert.strictEqual(M.istoricul(d, E.AS, { cauta: 'SEDINTELE luni' }).gasite, 1, 'fără diacritice și fără majuscule');
  assert.strictEqual(M.istoricul(d, E.AS, { cauta: 'ședințele marți' }).gasite, 0, 'toate cuvintele');
  assert.strictEqual(M.cautaPotriveste('Ședințele de luni', 'sedint luni'), true);
  assert.strictEqual(M.cautaPotriveste('a b c d e f g h', 'a b c d e f g h nuexista'), true, 'al nouălea cuvânt nu se mai ia');
});

test('contractul 1.12: rezumatul la rol în instantaneu (null fără asistent), memoria la cerere; rol necunoscut: inexistent', async () => {
  const { d } = await ada();
  E.faLocul(d, { roluri: { 'personal-om': { personaj: 'Om' } } });
  fs.writeFileSync(path.join(d, 'roluri', 'personal-om', 'fisa.md'), '---\nid: personal-om\nagent: false\n---\n\n# Om\n');
  const inst = contract.instantaneu(d, { om: 'ilinca' });
  assert.deepStrictEqual(forma.verificaInstantaneu(inst), []);
  const rol = inst.elemente.find((e) => e.cheie === `rol:${E.AS}`);
  assert.deepStrictEqual([rol.campuri.memorie.peDeRost, rol.campuri.memorie.istoric, rol.campuri.memorie.despre.fel], [3, 1, 'profil']);
  assert.strictEqual(inst.elemente.find((e) => e.cheie === 'rol:personal-om').campuri.memorie, null);
  const m = contract.memoriaRolului(d, E.AS, { acum: ACUM });
  assert.deepStrictEqual(forma.verificaMemorie(m), []);
  const ist = contract.memoriaRolului(d, E.AS, { istoric: true, cauta: 'luni' });
  assert.deepStrictEqual(forma.verificaIstoricMemorie(ist), []);
  assert.strictEqual(ist.istoric.gasite, 1);
  assert.throws(() => contract.memoriaRolului(d, 'nimeni'), (e) => e.cod === 'inexistent');
  assert.throws(() => contract.memoriaRolului(d, 'personal-om'), (e) => e.cod === 'inexistent', 'un rol fără asistent');
  assert.throws(() => contract.memoriaRolului(d, E.AS, { istoric: true, cauta: 'x'.repeat(201) }), (e) => e.cod === 'validare');
  // pagina nu scrie nimic: citirea lasă fișierele cum erau
  const inainte = fs.readFileSync(path.join(d, 'roluri', E.AS, 'caiet', 'pe-de-rost.md'), 'utf8');
  contract.memoriaRolului(d, E.AS);
  assert.strictEqual(fs.readFileSync(path.join(d, 'roluri', E.AS, 'caiet', 'pe-de-rost.md'), 'utf8'), inainte);
});

test('nota scrisă de mână, fără coadă: apare, fără nume și fără drum; partea nu se rescrie', async () => {
  const d = E.faLocul(temp('founderos-memoria-mana-'));
  C.scrieNota(d, E.AS, 'pe-de-rost', { data: '2026-11-01', sursa: 'onboarding', provenienta: 'spus de om', text: 'Ilinca vrea rezumatul la 7:30.' });
  const m = M.memoria(d, E.AS, { personal: d, acum: ACUM });
  assert.deepStrictEqual(m.peDeRost.map((n) => [n.nume, n.text, n.drum.length, n.intariri]), [[null, 'Ilinca vrea rezumatul la 7:30.', 0, 1]]);
  assert.deepStrictEqual(m.nopti, []);
});
