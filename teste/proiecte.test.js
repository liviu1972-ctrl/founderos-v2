'use strict';
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const p = require('../nucleu/proiecte');
const m = require('../nucleu/model');
const antet = require('../nucleu/antet');

const RADACINA = path.join(__dirname, '..');
const LIVIU = { de: 'om:liviu' };
const MADALINA = { de: 'om:madalina' };
const MOMENT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

function locGol() {
  const loc = temp('founderos-proiecte-');
  fs.mkdirSync(path.join(loc, '.git'));
  return loc;
}

const validare = (re) => (e) => e.cod === 'validare' && re.test(e.message);
const brut = (loc, rel) => antet.citeste(loc, rel);
const CRM = 'crestere/proiecte/implementarea-crm/proiect.md';

test('proiect nou: id din titlu, fișierul în forma din plan, cu obiectivul în corp', () => {
  const loc = locGol();
  const P = p.creeazaProiect(loc, {
    titlu: 'Implementarea CRM', responsabil: 'om:liviu', strategie: 'digitalizare', inceput: '2026-11-12',
    conditii_finalizare: 'CRM-ul e folosit de vânzări: două săptămâni „la rând”', etape: ['analiza', 'implementare'], obiectiv: 'Un singur loc pentru clienți.',
  }, LIVIU);
  assert.deepStrictEqual(P, {
    id: 'implementarea-crm', titlu: 'Implementarea CRM', strategie: 'digitalizare', divizie: null, responsabil: 'om:liviu', stare: 'activ',
    inceput: '2026-11-12', conditii: 'CRM-ul e folosit de vânzări: două săptămâni „la rând”', etape: ['analiza', 'implementare'], titluriEtape: {},
    inchisLa: null, decizie: null, obiectiv: 'Un singur loc pentru clienți.', versiune: 1, cale: CRM,
  });
  assert.deepStrictEqual(m.proiecte(loc), [P]);
  const { date, corp } = brut(loc, CRM);
  assert.deepStrictEqual(Object.keys(date), ['tip', 'id', 'versiune', 'titlu', 'strategie', 'divizie', 'responsabil', 'stare', 'inceput', 'conditii_finalizare', 'etape', 'inchis_la', 'decizie', 'creat_de', 'creat_la']);
  assert.deepStrictEqual([date.tip, date.creat_de, date.inchis_la, date.decizie], ['proiect', 'om:liviu', null, null]);
  assert.match(date.creat_la, MOMENT);
  assert.strictEqual(corp, '## Obiectiv\n\nUn singur loc pentru clienți.');
  assert.deepStrictEqual(m.verifica(loc), ['crestere/proiecte/implementarea-crm/proiect.md: strategia „digitalizare” nu există']);
  // fără rest temporar și fără blocarea rămasă
  assert.deepStrictEqual(fs.readdirSync(path.join(loc, 'crestere/proiecte/implementarea-crm')), ['proiect.md']);
  assert.deepStrictEqual(fs.readdirSync(path.join(loc, '.git')), []);
});

test('proiect nou: valorile implicite, id dat, diacritice în titlu', () => {
  const loc = locGol();
  const P = p.creeazaProiect(loc, { titlu: '  Lista de prețuri „la zi”: șabloane & țări  ', responsabil: 'rol:vanzari' }, { de: 'rol:vanzari' });
  assert.strictEqual(P.id, 'lista-de-preturi-la-zi-sabloane-tari');
  assert.strictEqual(P.titlu, 'Lista de prețuri „la zi”: șabloane & țări');
  assert.deepStrictEqual([P.stare, P.strategie, P.divizie, P.conditii, P.etape, P.obiectiv], ['activ', null, null, null, [], '']);
  assert.strictEqual(P.inceput, p.azi());
  assert.ok(p.esteData(P.inceput));
  const Q = p.creeazaProiect(loc, { id: 'crm', titlu: 'CRM', responsabil: 'asistent:liviu', stare: 'propus', divizie: 'retail' }, { de: 'sistem' });
  assert.deepStrictEqual([Q.id, Q.stare, Q.divizie, Q.responsabil, Q.cale], ['crm', 'propus', 'retail', 'asistent:liviu', 'crestere/proiecte/crm/proiect.md']);
  // un titlu foarte lung dă un id în limita de 64 de caractere, fără cratimă la capăt
  const lung = p.creeazaProiect(loc, { titlu: `${'cuvânt '.repeat(12)}`, responsabil: 'om:liviu' }, LIVIU);
  assert.ok(lung.id.length <= 64 && /^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(lung.id), lung.id);
});

test('proiect nou: validările', () => {
  const loc = locGol();
  const ok = { titlu: 'CRM', responsabil: 'om:liviu' };
  const refuza = (input, re, A = LIVIU) => assert.throws(() => p.creeazaProiect(loc, { ...ok, ...input }, A), validare(re), JSON.stringify(input));
  refuza({ titlu: '  ' }, /are nevoie de un titlu/);
  refuza({ titlu: undefined }, /are nevoie de un titlu/);
  refuza({ titlu: '„…”' }, /nu iese un id/);
  refuza({ id: 'Implementare CRM' }, /Id invalid/);
  refuza({ id: '../crm' }, /Id invalid/);
  refuza({ responsabil: undefined }, /are nevoie de un responsabil/);
  refuza({ responsabil: 'liviu' }, /„responsabil” e „om:<id>”, „rol:<id>” sau „asistent:<id>”/);
  refuza({ responsabil: 'sistem' }, /„responsabil” e/);
  refuza({ stare: 'terminat' }, /Starea e una dintre: propus, activ, incheiat, oprit/);
  refuza({ inceput: '12.11.2026' }, /„inceput” e o dată de forma AAAA-LL-ZZ/);
  refuza({ inceput: '2026-02-30' }, /„inceput” e o dată/);
  refuza({ strategie: 'Digitalizare și automatizare' }, /„strategie” e un id/);
  refuza({ divizie: 'Retail' }, /„divizie” e un id/);
  refuza({ etape: 'analiza' }, /„etape” e o listă/);
  refuza({ etape: ['analiza', 'Etapa 2'] }, /„etape” e un id/);
  refuza({ etape: ['analiza', 'analiza'] }, /apare de două ori/);
  refuza({ decizie: 'Gata.' }, /„decizie” se scrie doar la închidere/);
  refuza({ stare: 'incheiat' }, /cere „decizie”/);
  refuza({ termen: '2026-12-01' }, /Câmp necunoscut: „termen”/);
  refuza({}, /Cine scrie trebuie să fie/, { de: 'liviu' });
  refuza({}, /Cine scrie trebuie să fie/, {});
  assert.deepStrictEqual(m.proiecte(loc), []);
  assert.strictEqual(fs.existsSync(path.join(loc, 'crestere')), false);
});

test('proiect nou: un id folosit deja e conflict, cu id dat sau ieșit din titlu', () => {
  const loc = locGol();
  p.creeazaProiect(loc, { titlu: 'CRM', responsabil: 'om:liviu', obiectiv: 'Primul.' }, LIVIU);
  assert.throws(() => p.creeazaProiect(loc, { titlu: 'CRM', responsabil: 'om:madalina' }, MADALINA), (e) => e.cod === 'conflict' && /Există deja proiectul „crm”/.test(e.message));
  assert.throws(() => p.creeazaProiect(loc, { id: 'crm', titlu: 'Altul', responsabil: 'om:madalina' }, MADALINA), (e) => e.cod === 'conflict');
  assert.deepStrictEqual([m.proiect(loc, 'crm').responsabil, m.proiect(loc, 'crm').obiectiv], ['om:liviu', 'Primul.']);
});

test('schimbarea proiectului: câmpurile, obiectivul, ce a scris omul de mână se păstrează', () => {
  const loc = locGol();
  p.creeazaProiect(loc, { id: 'crm', titlu: 'CRM', responsabil: 'om:liviu', strategie: 'digitalizare', obiectiv: 'Vechi.' }, LIVIU);
  // omul adaugă de mână o cheie în antet și o secțiune în corp
  const { date, corp } = brut(loc, 'crestere/proiecte/crm/proiect.md');
  antet.scrie(loc, 'crestere/proiecte/crm/proiect.md', { ...date, buget: '10.000 lei' }, `${corp}\n\n## Note\n\nDe vorbit cu Mădălina: „furnizorul”.`);
  const P = p.schimbaProiect(loc, 'crm', {
    titlu: 'CRM pentru vânzări', strategie: null, divizie: 'retail', responsabil: 'om:madalina', inceput: '2026-12-01',
    conditii_finalizare: 'Folosit zilnic', etape: ['analiza', 'implementare'], obiectiv: 'Nou: un singur loc.', stare: 'propus',
  }, MADALINA);
  assert.deepStrictEqual([P.titlu, P.strategie, P.divizie, P.responsabil, P.inceput, P.conditii, P.etape, P.obiectiv, P.stare],
    ['CRM pentru vânzări', null, 'retail', 'om:madalina', '2026-12-01', 'Folosit zilnic', ['analiza', 'implementare'], 'Nou: un singur loc.', 'propus']);
  const dupa = brut(loc, 'crestere/proiecte/crm/proiect.md');
  assert.strictEqual(dupa.date.buget, '10.000 lei');
  assert.deepStrictEqual([dupa.date.creat_de, dupa.date.modificat_de], ['om:liviu', 'om:madalina']);
  assert.match(dupa.date.modificat_la, MOMENT);
  assert.strictEqual(dupa.corp, '## Obiectiv\n\nNou: un singur loc.\n\n## Note\n\nDe vorbit cu Mădălina: „furnizorul”.');
  // obiectivul gol scoate secțiunea, restul corpului rămâne
  assert.strictEqual(p.schimbaProiect(loc, 'crm', { obiectiv: '' }, LIVIU).obiectiv, '');
  assert.strictEqual(brut(loc, 'crestere/proiecte/crm/proiect.md').corp, '## Note\n\nDe vorbit cu Mădălina: „furnizorul”.');
});

test('schimbarea proiectului: fără nimic nou, fișierul nu se rescrie; validările și proiectul lipsă', () => {
  const loc = locGol();
  p.creeazaProiect(loc, { id: 'crm', titlu: 'CRM', responsabil: 'om:liviu', etape: ['analiza'], obiectiv: 'Unu.' }, LIVIU);
  const fisier = path.join(loc, 'crestere/proiecte/crm/proiect.md');
  const inainte = fs.readFileSync(fisier, 'utf8');
  const P = p.schimbaProiect(loc, 'crm', { titlu: 'CRM', responsabil: 'om:liviu', stare: 'activ', etape: ['analiza'], obiectiv: 'Unu.', strategie: null }, MADALINA);
  assert.strictEqual(fs.readFileSync(fisier, 'utf8'), inainte);
  assert.strictEqual(P.titlu, 'CRM');
  assert.strictEqual(p.schimbaProiect(loc, 'crm', {}, MADALINA).id, 'crm');
  assert.strictEqual(fs.readFileSync(fisier, 'utf8'), inainte);
  const refuza = (input, re) => assert.throws(() => p.schimbaProiect(loc, 'crm', input, LIVIU), validare(re), JSON.stringify(input));
  refuza({ titlu: '' }, /are nevoie de un titlu/);
  refuza({ id: 'altul' }, /Câmpul „id” nu se schimbă așa/);
  refuza({ inchis_la: null }, /Câmpul „inchis_la” nu se schimbă așa/);
  refuza({ responsabil: null }, /„responsabil” e/);
  refuza({ stare: 'gata' }, /Starea e una dintre/);
  refuza({ inceput: '2026-13-01' }, /„inceput” e o dată/);
  refuza({ etape: [1, 'Doi'] }, /„etape” e un id/);
  refuza({ decizie: 'Fără închidere' }, /„decizie” se scrie doar la închidere/);
  assert.throws(() => p.schimbaProiect(loc, 'crm', { titlu: 'X' }, { de: 'nimeni' }), validare(/Cine scrie/));
  assert.throws(() => p.schimbaProiect(loc, 'altul', { titlu: 'X' }, LIVIU), (e) => e.cod === 'lipsa' && /Nu există proiectul „altul”/.test(e.message));
  assert.strictEqual(fs.readFileSync(fisier, 'utf8'), inainte);
});

test('scenariu: proiect cu etape și livrabile, închis cu decizie', () => {
  const loc = locGol();
  p.creeazaProiect(loc, { id: 'implementare-crm', titlu: 'Implementarea CRM', responsabil: 'om:liviu', etape: ['analiza', 'implementare'], conditii_finalizare: 'Folosit două săptămâni la rând' }, LIVIU);
  const lista = p.creeazaLivrabil(loc, 'implementare-crm', {
    titlu: 'Lista câmpurilor din CRM', etapa: 'analiza', responsabil: 'om:madalina', termen: '2026-11-20', criterii_acceptare: 'aprobată de Liviu',
    pasi: ['Adună câmpurile: din tabel', 'Trimite lista'], text: 'Pornim de la tabelul „Clienți”.',
  }, LIVIU);
  assert.deepStrictEqual(lista, {
    id: 'lista-campurilor-din-crm', proiect: 'implementare-crm', titlu: 'Lista câmpurilor din CRM', etapa: 'analiza', responsabil: 'om:madalina',
    termen: '2026-11-20', stare: 'de_facut', criterii: 'aprobată de Liviu', pasi: ['Adună câmpurile: din tabel', 'Trimite lista'],
    text: 'Pornim de la tabelul „Clienți”.', versiune: 1, cale: 'crestere/proiecte/implementare-crm/livrabile/lista-campurilor-din-crm.md',
  });
  p.creeazaLivrabil(loc, 'implementare-crm', { id: 'import', titlu: 'Importul datelor', etapa: 'implementare' }, LIVIU);
  p.creeazaLivrabil(loc, 'implementare-crm', { id: 'instruire', titlu: 'Instruirea echipei', etapa: 'implementare', responsabil: 'rol:vanzari' }, LIVIU);
  assert.deepStrictEqual(m.livrabile(loc, 'implementare-crm').map((l) => [l.id, l.etapa, l.responsabil, l.stare]), [
    // fără responsabil spus, livrabilul e al responsabilului de proiect
    ['import', 'implementare', 'om:liviu', 'de_facut'], ['instruire', 'implementare', 'rol:vanzari', 'de_facut'], ['lista-campurilor-din-crm', 'analiza', 'om:madalina', 'de_facut'],
  ]);
  assert.deepStrictEqual(m.verifica(loc), []);
  assert.match(m.hartaOrganizatiei(loc), /\*\*Implementarea CRM\*\* \(`implementare-crm`\), activ, responsabil om:liviu, 3 livrabile deschise/);

  // livrabilele merg spre acceptare
  assert.strictEqual(p.schimbaLivrabil(loc, 'implementare-crm', 'lista-campurilor-din-crm', { stare: 'in_lucru' }, MADALINA).stare, 'in_lucru');
  assert.strictEqual(p.schimbaLivrabil(loc, 'implementare-crm', 'lista-campurilor-din-crm', { stare: 'de_acceptat' }, MADALINA).stare, 'de_acceptat');
  assert.strictEqual(p.schimbaLivrabil(loc, 'implementare-crm', 'lista-campurilor-din-crm', { stare: 'acceptat' }, LIVIU).stare, 'acceptat');
  p.schimbaLivrabil(loc, 'implementare-crm', 'import', { stare: 'acceptat' }, LIVIU);
  p.schimbaLivrabil(loc, 'implementare-crm', 'instruire', { stare: 'anulat' }, LIVIU);
  assert.match(m.hartaOrganizatiei(loc), /responsabil om:liviu, niciun livrabil deschis/);

  // închiderea cere decizia; cu ea, proiectul primește momentul închiderii
  assert.throws(() => p.schimbaProiect(loc, 'implementare-crm', { stare: 'incheiat' }, LIVIU), validare(/cere „decizie”: textul hotărârii/));
  assert.throws(() => p.schimbaProiect(loc, 'implementare-crm', { stare: 'oprit', decizie: '  ' }, LIVIU), validare(/cere „decizie”/));
  assert.strictEqual(m.proiect(loc, 'implementare-crm').stare, 'activ');
  const inchis = p.schimbaProiect(loc, 'implementare-crm', { stare: 'incheiat', decizie: 'Liviu: CRM-ul e folosit de două săptămâni; proiectul e „gata”.' }, LIVIU);
  assert.deepStrictEqual([inchis.stare, inchis.decizie], ['incheiat', 'Liviu: CRM-ul e folosit de două săptămâni; proiectul e „gata”.']);
  assert.match(inchis.inchisLa, MOMENT);
  assert.strictEqual(brut(loc, 'crestere/proiecte/implementare-crm/proiect.md').date.inchis_de, 'om:liviu');
  assert.strictEqual(m.hartaOrganizatiei(loc), '');

  // închis, nu mai primește livrabile noi; cele existente se pot încă schimba
  assert.throws(() => p.creeazaLivrabil(loc, 'implementare-crm', { titlu: 'Încă unul' }, LIVIU), validare(/e închis \(incheiat\); nu primește livrabile noi/));
  assert.strictEqual(m.livrabile(loc, 'implementare-crm').length, 3);
  assert.strictEqual(p.schimbaLivrabil(loc, 'implementare-crm', 'instruire', { text: 'Anulat: s-a făcut pe loc.' }, LIVIU).text, 'Anulat: s-a făcut pe loc.');
  // decizia unui proiect închis se poate corecta, dar nu șterge
  assert.strictEqual(p.schimbaProiect(loc, 'implementare-crm', { decizie: 'Corectată.' }, LIVIU).decizie, 'Corectată.');
  assert.throws(() => p.schimbaProiect(loc, 'implementare-crm', { decizie: null }, LIVIU), validare(/își păstrează decizia/));
  assert.strictEqual(p.schimbaProiect(loc, 'implementare-crm', { stare: 'incheiat' }, MADALINA).inchisLa, inchis.inchisLa);
  // din încheiat în oprit e altă hotărâre: cere din nou decizia
  assert.throws(() => p.schimbaProiect(loc, 'implementare-crm', { stare: 'oprit' }, LIVIU), validare(/cere „decizie”/));

  // redeschiderea șterge închiderea, iar proiectul primește din nou livrabile
  const redeschis = p.schimbaProiect(loc, 'implementare-crm', { stare: 'activ' }, LIVIU);
  assert.deepStrictEqual([redeschis.stare, redeschis.inchisLa, redeschis.decizie], ['activ', null, null]);
  assert.strictEqual('inchis_de' in brut(loc, 'crestere/proiecte/implementare-crm/proiect.md').date, false);
  assert.strictEqual(p.creeazaLivrabil(loc, 'implementare-crm', { titlu: 'Încă unul', etapa: 'analiza' }, LIVIU).id, 'inca-unul');
  // oprit, la creare, cu decizie
  const oprit = p.creeazaProiect(loc, { titlu: 'Site nou', responsabil: 'om:liviu', stare: 'oprit', decizie: 'Nu acum.' }, LIVIU);
  assert.deepStrictEqual([oprit.stare, oprit.decizie, MOMENT.test(oprit.inchisLa)], ['oprit', 'Nu acum.', true]);
});

test('livrabil nou: validările, etapa din etapele proiectului, conflictul', () => {
  const loc = locGol();
  p.creeazaProiect(loc, { id: 'crm', titlu: 'CRM', responsabil: 'om:liviu', etape: ['analiza', 'implementare'] }, LIVIU);
  p.creeazaProiect(loc, { id: 'fara-etape', titlu: 'Fără etape', responsabil: 'om:liviu' }, LIVIU);
  const refuza = (input, re, proiect = 'crm') => assert.throws(() => p.creeazaLivrabil(loc, proiect, { titlu: 'Lista', ...input }, LIVIU), validare(re), JSON.stringify(input));
  refuza({ titlu: '' }, /Livrabilul are nevoie de un titlu/);
  refuza({ id: 'Lista 1' }, /Id invalid/);
  refuza({ etapa: 'testare' }, /Etapa „testare” nu e în etapele proiectului \(analiza, implementare\)/);
  refuza({ etapa: 'Etapa 1' }, /„etapa” e un id/, 'fara-etape');
  refuza({ responsabil: 'madalina' }, /„responsabil” e/);
  refuza({ termen: '20 noiembrie' }, /„termen” e o dată/);
  refuza({ termen: '2026-11-31' }, /„termen” e o dată/);
  refuza({ stare: 'incheiata' }, /Starea e una dintre: de_facut, in_lucru, de_acceptat, acceptat, anulat/);
  refuza({ pasi: 'unul singur' }, /„pasi” e o listă de texte/);
  refuza({ pasi: ['Unu', ''] }, /„pasi” e o listă de texte/);
  refuza({ strategie: 'x' }, /Câmp necunoscut: „strategie”/);
  assert.throws(() => p.creeazaLivrabil(loc, 'crm', { titlu: 'Lista' }, { de: 'om:Liviu' }), validare(/Cine scrie/));
  assert.throws(() => p.creeazaLivrabil(loc, 'lipsa', { titlu: 'Lista' }, LIVIU), (e) => e.cod === 'lipsa' && /Nu există proiectul „lipsa”/.test(e.message));
  assert.deepStrictEqual(m.livrabile(loc, 'crm'), []);
  // un proiect fără etape primește livrabile cu orice etapă, sau fără
  assert.strictEqual(p.creeazaLivrabil(loc, 'fara-etape', { titlu: 'Lista', etapa: 'oricare' }, LIVIU).etapa, 'oricare');
  assert.strictEqual(p.creeazaLivrabil(loc, 'fara-etape', { titlu: 'Alta' }, LIVIU).etapa, null);
  // același id în alt proiect nu e conflict; în același proiect, da
  const L = p.creeazaLivrabil(loc, 'crm', { titlu: 'Lista', stare: 'in_lucru' }, MADALINA);
  assert.deepStrictEqual([L.id, L.stare, L.etapa, L.termen, L.criterii, L.pasi, L.text], ['lista', 'in_lucru', null, null, null, [], '']);
  assert.throws(() => p.creeazaLivrabil(loc, 'crm', { titlu: 'Lista' }, LIVIU), (e) => e.cod === 'conflict' && /Există deja livrabilul „lista” în proiectul „crm”/.test(e.message));
  const { date } = brut(loc, 'crestere/proiecte/crm/livrabile/lista.md');
  assert.deepStrictEqual(Object.keys(date), ['tip', 'id', 'versiune', 'titlu', 'etapa', 'responsabil', 'termen', 'stare', 'criterii_acceptare', 'creat_de', 'creat_la']);
  assert.deepStrictEqual([date.tip, date.creat_de], ['livrabil', 'om:madalina']);
});

test('schimbarea livrabilului: câmpurile, pașii și textul; fără nimic nou, fișierul rămâne', () => {
  const loc = locGol();
  p.creeazaProiect(loc, { id: 'crm', titlu: 'CRM', responsabil: 'om:liviu', etape: ['analiza', 'implementare'] }, LIVIU);
  p.creeazaLivrabil(loc, 'crm', { id: 'lista', titlu: 'Lista', etapa: 'analiza', termen: '2026-11-20', pasi: ['Unu', 'Doi'], text: 'Text liber.\n\n- un rând de listă din text, nu un pas' }, LIVIU);
  const fisier = path.join(loc, 'crestere/proiecte/crm/livrabile/lista.md');
  // un rând de listă din text nu devine pas
  assert.deepStrictEqual(m.livrabil(loc, 'crm', 'lista').pasi, ['Unu', 'Doi']);
  assert.strictEqual(m.livrabil(loc, 'crm', 'lista').text, 'Text liber.\n\n- un rând de listă din text, nu un pas');
  const inainte = fs.readFileSync(fisier, 'utf8');
  p.schimbaLivrabil(loc, 'crm', 'lista', { titlu: 'Lista', etapa: 'analiza', pasi: ['Unu', 'Doi'], text: 'Text liber.\n\n- un rând de listă din text, nu un pas', stare: 'de_facut' }, MADALINA);
  p.schimbaLivrabil(loc, 'crm', 'lista', {}, MADALINA);
  assert.strictEqual(fs.readFileSync(fisier, 'utf8'), inainte);

  const L = p.schimbaLivrabil(loc, 'crm', 'lista', { titlu: 'Lista „finală”', etapa: 'implementare', responsabil: 'rol:vanzari', termen: '2026-12-01', criterii_acceptare: 'Aprobată: de Liviu', pasi: ['Unu', 'Doi și jumătate', 'Trei'] }, MADALINA);
  assert.deepStrictEqual([L.titlu, L.etapa, L.responsabil, L.termen, L.criterii, L.pasi, L.text],
    ['Lista „finală”', 'implementare', 'rol:vanzari', '2026-12-01', 'Aprobată: de Liviu', ['Unu', 'Doi și jumătate', 'Trei'], 'Text liber.\n\n- un rând de listă din text, nu un pas']);
  assert.strictEqual(brut(loc, 'crestere/proiecte/crm/livrabile/lista.md').date.modificat_de, 'om:madalina');
  // doar textul: pașii rămân; null scoate etapa, responsabilul și termenul; pașii goi scot secțiunea
  const M = p.schimbaLivrabil(loc, 'crm', 'lista', { text: 'Alt text.', etapa: null, responsabil: null, termen: null }, LIVIU);
  assert.deepStrictEqual([M.text, M.pasi, M.etapa, M.responsabil, M.termen], ['Alt text.', ['Unu', 'Doi și jumătate', 'Trei'], null, null, null]);
  const N = p.schimbaLivrabil(loc, 'crm', 'lista', { pasi: [] }, LIVIU);
  assert.deepStrictEqual([N.pasi, N.text], [[], 'Alt text.']);
  assert.strictEqual(brut(loc, 'crestere/proiecte/crm/livrabile/lista.md').corp, 'Alt text.');

  const refuza = (input, re) => assert.throws(() => p.schimbaLivrabil(loc, 'crm', 'lista', input, LIVIU), validare(re), JSON.stringify(input));
  refuza({ titlu: ' ' }, /are nevoie de un titlu/);
  refuza({ etapa: 'testare' }, /nu e în etapele proiectului/);
  refuza({ responsabil: 'toți' }, /„responsabil” e/);
  refuza({ termen: 'mâine' }, /„termen” e o dată/);
  refuza({ stare: 'gata' }, /Starea e una dintre/);
  refuza({ pasi: [{ text: 'obiect' }] }, /„pasi” e o listă de texte/);
  refuza({ proiect: 'altul' }, /Câmpul „proiect” nu se schimbă așa/);
  assert.throws(() => p.schimbaLivrabil(loc, 'crm', 'altul', { stare: 'in_lucru' }, LIVIU), (e) => e.cod === 'lipsa' && /Nu există livrabilul „altul” în proiectul „crm”/.test(e.message));
  assert.throws(() => p.schimbaLivrabil(loc, 'lipsa', 'lista', { stare: 'in_lucru' }, LIVIU), (e) => e.cod === 'lipsa' && /Nu există proiectul „lipsa”/.test(e.message));
});

test('livrabil scris de mână, cu pașii înaintea textului: schimbarea unui câmp nu-i atinge corpul', () => {
  const loc = locGol();
  p.creeazaProiect(loc, { id: 'crm', titlu: 'CRM', responsabil: 'om:liviu' }, LIVIU);
  const rel = 'crestere/proiecte/crm/livrabile/manual.md';
  fs.mkdirSync(path.dirname(path.join(loc, rel)), { recursive: true });
  fs.writeFileSync(path.join(loc, rel), '---\ntip: livrabil\nid: manual\ntitlu: "Manualul"\nnota_mea: "de păstrat"\n---\n\n## Pași\n\n1. Scrie cuprinsul\n2. Scrie capitolele\n\nText liber, după pași.\n');
  const L = p.schimbaLivrabil(loc, 'crm', 'manual', { stare: 'in_lucru' }, LIVIU);
  assert.deepStrictEqual([L.stare, L.pasi, L.text], ['in_lucru', ['Scrie cuprinsul', 'Scrie capitolele'], 'Text liber, după pași.']);
  const { date, corp } = brut(loc, rel);
  assert.strictEqual(date.nota_mea, 'de păstrat');
  assert.strictEqual(corp, '## Pași\n\n1. Scrie cuprinsul\n2. Scrie capitolele\n\nText liber, după pași.');
  // la schimbarea pașilor, textul rămâne
  const M = p.schimbaLivrabil(loc, 'crm', 'manual', { pasi: ['Unul singur'] }, LIVIU);
  assert.deepStrictEqual([M.pasi, M.text], [['Unul singur'], 'Text liber, după pași.']);
});

test('esteData și cereId', () => {
  assert.deepStrictEqual(['2026-11-12', '2024-02-29', '2026-02-29', '2026-1-2', '2026-11-12T10:00:00Z', 20261112, null].map(p.esteData), [true, true, false, false, false, false, false]);
  assert.strictEqual(p.cereId(null, 'Îmbunătățirea Țintelor: ȘTIINȚĂ și artă'), 'imbunatatirea-tintelor-stiinta-si-arta');
  assert.strictEqual(p.cereId('dat-de-mine', 'Orice'), 'dat-de-mine');
  assert.match(p.azi(), /^\d{4}-\d{2}-\d{2}$/);
});

// ---------- Comanda ----------

function comanda(loc, ...args) {
  const r = spawnSync(process.execPath, [path.join(RADACINA, 'proiect.js'), ...args, '--loc', loc], { encoding: 'utf8', env: { ...process.env, FOUNDEROS_OM: 'Liviu' } });
  return { cod: r.status, json: r.stdout.trim().startsWith('{') || r.stdout.trim().startsWith('[') ? JSON.parse(r.stdout) : null, text: r.stdout };
}

test('comanda proiect.js: creeaza, livrabil, modifica, arata, lista; erorile ca JSON', () => {
  const loc = locGol();
  const P = comanda(loc, 'creeaza', JSON.stringify({ titlu: 'Implementarea CRM', responsabil: 'om:liviu', etape: ['analiza'] }));
  assert.deepStrictEqual([P.cod, P.json.id, P.json.stare], [0, 'implementarea-crm', 'activ']);
  // cine scrie: implicit omul de la calculator; „de” din JSON îl schimbă și nu ajunge câmp
  assert.strictEqual(brut(loc, CRM).date.creat_de, 'om:liviu');
  const L = comanda(loc, 'livrabil', 'implementarea-crm', JSON.stringify({ titlu: 'Lista', etapa: 'analiza', de: 'rol:personal-asistent' }));
  assert.deepStrictEqual([L.cod, L.json.id, L.json.responsabil], [0, 'lista', 'om:liviu']);
  assert.strictEqual(brut(loc, 'crestere/proiecte/implementarea-crm/livrabile/lista.md').date.creat_de, 'asistent:liviu');
  const L2 = comanda(loc, 'livrabil', 'implementarea-crm', 'lista', JSON.stringify({ stare: 'in_lucru', de: 'rol:vanzari' }));
  assert.deepStrictEqual([L2.cod, L2.json.stare], [0, 'in_lucru']);
  assert.strictEqual(brut(loc, 'crestere/proiecte/implementarea-crm/livrabile/lista.md').date.modificat_de, 'rol:vanzari');
  comanda(loc, 'creeaza', JSON.stringify({ titlu: 'Site nou', responsabil: 'om:madalina', stare: 'propus', strategie: 'digitalizare' }));

  const arata = comanda(loc, 'arata', 'implementarea-crm');
  assert.deepStrictEqual([arata.json.id, arata.json.livrabile.map((l) => l.id)], ['implementarea-crm', ['lista']]);
  assert.deepStrictEqual(comanda(loc, 'lista').json, [
    { id: 'implementarea-crm', titlu: 'Implementarea CRM', strategie: null, stare: 'activ', responsabil: 'om:liviu', livrabileDeschise: 1 },
    { id: 'site-nou', titlu: 'Site nou', strategie: 'digitalizare', stare: 'propus', responsabil: 'om:madalina', livrabileDeschise: 0 },
  ]);

  const fara = comanda(loc, 'modifica', 'implementarea-crm', JSON.stringify({ stare: 'incheiat' }));
  assert.deepStrictEqual([fara.cod, fara.json.eroare], [1, 'validare']);
  assert.match(fara.json.mesaj, /cere „decizie”/);
  const inchis = comanda(loc, 'modifica', 'implementarea-crm', JSON.stringify({ stare: 'incheiat', decizie: 'Gata: e folosit.' }));
  assert.deepStrictEqual([inchis.cod, inchis.json.stare, inchis.json.decizie], [0, 'incheiat', 'Gata: e folosit.']);
  assert.deepStrictEqual(comanda(loc, 'lista').json.map((x) => x.id), ['site-nou']);
  assert.deepStrictEqual(comanda(loc, 'lista', '--toate').json.map((x) => x.id), ['implementarea-crm', 'site-nou']);

  const conflict = comanda(loc, 'creeaza', JSON.stringify({ titlu: 'Site nou', responsabil: 'om:liviu' }));
  assert.deepStrictEqual([conflict.cod, conflict.json.eroare], [1, 'conflict']);
  const lipsa = comanda(loc, 'arata', 'nu-exista');
  assert.deepStrictEqual([lipsa.cod, lipsa.json.eroare], [1, 'lipsa']);
  const ajutor = comanda(loc, 'ajutor');
  assert.strictEqual(ajutor.cod, 0);
  assert.match(ajutor.text, /Proiectele locului founderOS/);
  assert.strictEqual(comanda(loc, 'altceva').cod, 1);
});

test('§7: un proiect se închide doar cu decizia unui om (citirea critică din 12 nov.)', () => {
  const loc = locGol();
  p.creeazaProiect(loc, { titlu: 'Lista de prețuri', responsabil: 'rol:vanzari' }, LIVIU);
  assert.throws(() => p.schimbaProiect(loc, 'lista-de-preturi', { stare: 'incheiat', decizie: 'gata' }, { de: 'rol:vanzari' }), validare(/îl închide un om/));
  assert.strictEqual(p.schimbaProiect(loc, 'lista-de-preturi', { stare: 'incheiat', decizie: 'Lista e completă.' }, LIVIU).stare, 'incheiat');
});
