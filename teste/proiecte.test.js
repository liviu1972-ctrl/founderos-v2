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
    // 1.17: un proiect făcut de om (din formular, din nucleu) nu e pregătit și n-are cheile lucrului pregătit pe disc
    termen: null, pregatit: null, revine: null, lasat: null, pornit: null, alegeri: [], din: null,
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
  // 1.17: termenul promis e un câmp al proiectului; `pregatit` nu se dă din intrare (îl pune programul)
  refuza({ termen: '2026-12-32' }, /„termen” e o dată de forma AAAA-LL-ZZ/);
  refuza({ pregatit: { de: 'rol:vanzari' } }, /Câmp necunoscut: „pregatit”/);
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
  // 1.17: din chat, „activ” doar când omul o spune; fără stare, proiectul iese propus, pregătit (testul de mai jos)
  const P = comanda(loc, 'creeaza', JSON.stringify({ titlu: 'Implementarea CRM', responsabil: 'om:liviu', etape: ['analiza'], stare: 'activ' }));
  assert.deepStrictEqual([P.cod, P.json.id, P.json.stare, P.json.pregatit], [0, 'implementarea-crm', 'activ', null]);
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

// ---------- 1.17: proiectul pregătit (lucrul pregătit, tranșa 2; raportul 105, §4.2; S130–S132) ----------

const C = require('../nucleu/contract');
const T = require('../nucleu/taskuri');
const ACT = require('../nucleu/activitate');
const forma = require('../contract/verifica');
const ADA = { de: 'asistent:liviu', client: 'test' };
const VANZARI = { de: 'rol:vanzari', client: 'test' };
const ZI = 86400000;
const ziLocala = require('../nucleu/structura').ziLocala;

// O organizație inventată: Liviu (admin), Ana și Matei; Vânzările au agent (Vera).
function org() {
  const loc = locGol();
  fs.writeFileSync(path.join(loc, 'loc.yaml'), 'id: atelier\nnume: "Atelierul de băi"\nfel: organizatie\nlimba: ro\nadmin_agenti: liviu\n');
  fs.writeFileSync(path.join(loc, 'membri.yaml'), 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n  - id: ana\n    nume: Ana\n    nivel: standard\n  - id: matei\n    nume: Matei\n    nivel: standard\n');
  fs.mkdirSync(path.join(loc, 'roluri', 'vanzari'), { recursive: true });
  fs.writeFileSync(path.join(loc, 'roluri', 'vanzari', 'fisa.md'), '---\nid: vanzari\npersonaj: "Vera"\nfunctie: "Vânzări"\ntitular: liviu\n---\n');
  return loc;
}
const VORBE = 'Am promis Mihaelei Dobre că până pe 20 decembrie îi trimit oferta pentru renovarea băii: planul, devizul și trei variante de gresie.\n# asta nu e un titlu';
const OFERTA = {
  titlu: 'Oferta pentru baia Mihaelei', responsabil: 'om:liviu', termen: '2026-12-20', obiectiv: 'Mihaela primește oferta completă.', conditii_finalizare: 'Oferta e trimisă.', din: VORBE,
  livrabile: [
    { titlu: 'Planul băii', termen: '2026-12-10', taskuri: [{ titlu: 'Măsoară baia' }, { titlu: 'Desenează planul', responsabil: 'om:ana' }] },
    { titlu: 'Devizul', responsabil: 'om:ana', termen: '2026-12-15', taskuri: [{ titlu: 'Cere prețurile de la furnizori' }] },
  ],
  taskuri: [{ titlu: 'Sună-o pe Mihaela pentru măsurători', termen: '2026-12-03' }],
};
const ID = 'oferta-pentru-baia-mihaelei';
const CHEIE = `proiect:${ID}`;
const bine = (r, ce) => { assert.ok(r && !r.eroare, `${ce}: ${JSON.stringify(r && r.eroare)}`); return r; };
const inst = (loc, om = 'liviu', acum = new Date()) => C.instantaneu(loc, { om, acum });
const aleProiectului = (s) => s.elemente.filter((e) => ['livrabil', 'task'].includes(e.tip) && (e.id.startsWith(`${ID}/`) || e.campuri.proiect === ID));
const taskulNumit = (loc, titlu) => T.toate(loc).find((t) => t.titlu === titlu);
const versiunea = (loc) => m.proiect(loc, ID).versiune;
const op = (loc, nume, intrare, A = LIVIU) => C.executa(loc, nume, { cheie: CHEIE, versiune: versiunea(loc), ...intrare }, A);
// Cheile proiectului care apar în vederile de lucru ale unui om (Activitatea mea, Taskurile mele, Pagina omului).
function inVederi(loc, om, acum = new Date()) {
  const s = inst(loc, om, acum);
  const ale = new Set(aleProiectului(s).map((e) => e.cheie));
  const pagina = ACT.inLoc(loc, om, acum);
  const randuri = ACT.randurile(s, om, ziLocala(acum));
  return {
    activitate: s.vederi.activitateaMea.filter((k) => ale.has(k) || k === CHEIE),
    taskurileMele: s.vederi.taskurileMele.filter((k) => ale.has(k)),
    pagina: [...pagina.de_facut, ...pagina.te_asteapta, ...pagina.delegate].map((x) => x.cheie).filter((k) => ale.has(k)),
    randuri: randuri.randuri.map((r) => r.cheie).filter((k) => ale.has(k)),
    maine: randuri.maine,
  };
}

test('2.39.0: în locul personal, răspunsul proiectului pregătit spune „Proiectele mele”, nu „Sistemul de Creștere”', () => {
  const loc = locGol();
  fs.writeFileSync(path.join(loc, 'loc.yaml'), 'id: personal\nnume: "Ilinca Marin"\nfel: personal\nlimba: ro\nadmin_agenti: ilinca\n');
  const r = p.pregateste(loc, { titlu: 'Alerg 10 km până la 31 martie', responsabil: 'om:ilinca', termen: '2027-03-31', obiectiv: 'Alerg 10 km fără pauză.' }, { de: 'rol:personal-coach' });
  assert.strictEqual(r.spune, 'L-am pregătit, propus: îl vezi în aplicație, la Proiectele mele → „Alerg 10 km până la 31 martie”; acolo îl pornești, îl schimbi sau îl lași.');
  assert.strictEqual(p.paginaProiectelor(org()), 'Sistemul de Creștere');
  assert.strictEqual(p.paginaProiectelor(locGol()), 'Sistemul de Creștere', 'fără loc.yaml, numele canonic');
});

test('S130: proiectul pregătit din chat: arborele întreg, propus, cu cine l-a pregătit și vorbele omului; nimic în vederile de lucru', () => {
  const loc = org();
  const r = p.pregateste(loc, { ...OFERTA, sesiune: 'sesiune-1' }, ADA);
  assert.deepStrictEqual([r.proiect.id, r.proiect.stare, r.proiect.termen, r.pagina], [ID, 'propus', '2026-12-20', `#/proiect/${ID}`]);
  assert.match(r.spune, /^L-am pregătit, propus: îl vezi în aplicație, la Sistemul de Creștere → „Oferta pentru baia Mihaelei”/);
  assert.deepStrictEqual({ ...r.proiect.pregatit, la: null }, { de: 'asistent:liviu', la: null, din: 'chat', sesiune: 'sesiune-1' });
  assert.strictEqual(r.proiect.din, VORBE, 'vorbele omului, întocmai');
  const { date, corp } = brut(loc, `crestere/proiecte/${ID}/proiect.md`);
  assert.match(corp, /^## Obiectiv\n\nMihaela primește oferta completă\.\n\n## Din ce\n\n> Am promis[^\n]*\n> # asta nu e un titlu$/);
  assert.deepStrictEqual(Object.keys(date).filter((k) => ['pregatit', 'termen', 'revine', 'lasat', 'pornit', 'alegeri'].includes(k)), ['termen', 'pregatit']);
  // livrabilele și taskurile, propuse; responsabilul implicit e al livrabilului, apoi al proiectului
  assert.deepStrictEqual(m.livrabile(loc, ID).map((l) => [l.id, l.stare, l.responsabil, l.termen]), [['devizul', 'propus', 'om:ana', '2026-12-15'], ['planul-baii', 'propus', 'om:liviu', '2026-12-10']]);
  assert.deepStrictEqual(T.toate(loc).map((t) => [t.titlu, t.stare, t.responsabil, t.livrabil]).sort(), [
    ['Cere prețurile de la furnizori', 'propus', 'om:ana', 'devizul'], ['Desenează planul', 'propus', 'om:ana', 'planul-baii'],
    ['Măsoară baia', 'propus', 'om:liviu', 'planul-baii'], ['Sună-o pe Mihaela pentru măsurători', 'propus', 'om:liviu', null]]);
  // taskul are chei stricte: nimic nou pe disc, iar fișierul nu e „editat în afară”
  for (const t of T.toate(loc)) assert.deepStrictEqual([Object.keys(t).filter((k) => !T.CHEI.includes(k) && !['descriere', 'cale', 'editataInAfara'].includes(k)), t.editataInAfara], [[], false]);
  // instantaneul are forma contractului; proiectul e în „Activitatea mea” a lui Liviu (de răspuns), părțile nu, la nimeni
  const s = inst(loc);
  assert.deepStrictEqual(forma.verificaInstantaneu(s), []);
  assert.deepStrictEqual(s.erori, []);
  const P = s.elemente.find((e) => e.cheie === CHEIE);
  assert.deepStrictEqual([P.campuri.termen, P.campuri.pregatit.de, P.campuri.din, P.campuri.revine, P.campuri.lasat, P.campuri.razgandire, P.campuri.alegeri], ['2026-12-20', 'asistent:liviu', VORBE, null, null, false, []]);
  assert.strictEqual(aleProiectului(s).length, 6, 'părțile propuse sunt în instantaneu');
  for (const om of ['liviu', 'ana']) {
    const v = inVederi(loc, om, new Date(Date.now() + 2 * ZI));
    assert.deepStrictEqual([v.activitate, v.taskurileMele, v.pagina, v.randuri], [om === 'liviu' ? [CHEIE] : [], [], [], []], om);
  }
  // și agentul unui rol pregătește (agentul propune); pregatit.de e al lui
  const v = p.pregateste(loc, { titlu: 'Oferta pentru bucătărie', responsabil: 'om:liviu' }, VANZARI);
  assert.deepStrictEqual([v.proiect.stare, v.proiect.pregatit.de, v.livrabile, v.taskuri], ['propus', 'rol:vanzari', [], []]);
});

test('S130: pregătirea se verifică întreagă înainte de prima scriere', () => {
  const loc = org();
  const refuza = (x, re) => assert.throws(() => p.pregateste(loc, { ...OFERTA, ...x }, ADA), validare(re), JSON.stringify(x).slice(0, 80));
  refuza({ din: 'x'.repeat(1501) }, /cel mult 1500/);
  refuza({ livrabile: Array.from({ length: 13 }, (_, i) => ({ titlu: `L${i}` })) }, /cel mult 12 livrabile/);
  refuza({ livrabile: [{ titlu: 'A', taskuri: Array.from({ length: 41 }, (_, i) => ({ titlu: `T${i}` })) }] }, /cel mult 40 de taskuri/);
  refuza({ livrabile: [{ titlu: 'Planul' }, { titlu: 'Planul' }] }, /același id/);
  refuza({ livrabile: [{ titlu: 'A', taskuri: [{ titlu: 'B', responsabil: 'ana' }] }] }, /„responsabil” e/);
  refuza({ livrabile: [{ titlu: 'A', termen: '2026-02-30' }] }, /„termen” e o dată/);
  refuza({ livrabile: [{ titlu: 'A', stare: 'de_facut' }] }, /câmp necunoscut „stare”/);
  refuza({ taskuri: [{ titlu: 'x'.repeat(201) }] }, /cel mult 200/);
  refuza({ pregatit: true }, /câmp necunoscut „pregatit”/);
  assert.ok(!fs.existsSync(path.join(loc, 'crestere')), 'nimic scris');
  p.pregateste(loc, OFERTA, ADA);
  assert.throws(() => p.pregateste(loc, OFERTA, ADA), (e) => e.cod === 'conflict');
});

test('S130: implicitul „propus” doar în proiectul pregătit; proiectele de azi și cel propus din formular rămân ca azi', () => {
  const loc = org();
  // un proiect propus făcut din formular (fără `pregatit`): părțile se nasc de făcut, iar gesturile nu sunt ale lui
  p.creeazaProiect(loc, { titlu: 'Site nou', responsabil: 'om:liviu', stare: 'propus' }, LIVIU);
  assert.strictEqual(p.creeazaLivrabil(loc, 'site-nou', { titlu: 'Pagina' }, LIVIU).stare, 'de_facut');
  assert.strictEqual(T.creeaza(loc, { titlu: 'Scrie textul', responsabil: 'om:liviu', proiect: 'site-nou' }, LIVIU).stare, 'de_facut');
  assert.deepStrictEqual(Object.keys(brut(loc, 'crestere/proiecte/site-nou/proiect.md').date).filter((k) => ['pregatit', 'termen', 'alegeri'].includes(k)), []);
  const r = C.executa(loc, 'propus.pastreaza', { cheie: 'proiect:site-nou', versiune: 1 }, LIVIU);
  assert.deepStrictEqual([r.eroare.cod, r.eroare.camp], ['validare', 'cheie']);
  assert.match(r.eroare.mesaj, /nu e pregătit de un asistent/);
  // „Pornește” din formular merge ca azi (proiect.modifica)
  assert.strictEqual(bine(C.executa(loc, 'proiect.modifica', { id: 'site-nou', versiune: 1, stare: 'activ' }, LIVIU), 'pornit ca azi').element.stare, 'activ');
  assert.strictEqual(T.toate(loc).find((t) => t.titlu === 'Scrie textul').stare, 'de_facut');
  // un proiect activ, al omului: la fel
  p.creeazaProiect(loc, { titlu: 'CRM', responsabil: 'om:liviu' }, LIVIU);
  assert.strictEqual(p.creeazaLivrabil(loc, 'crm', { titlu: 'Importul' }, LIVIU).stare, 'de_facut');
  assert.throws(() => p.creeazaLivrabil(loc, 'crm', { titlu: 'Altul', stare: 'propus' }, LIVIU), validare(/doar într-un proiect propus pregătit/));
  // în cel pregătit, o parte adăugată de mână se naște propusă și nu primește altă stare
  p.pregateste(loc, OFERTA, ADA);
  assert.strictEqual(p.creeazaLivrabil(loc, ID, { titlu: 'Variantele de gresie' }, ADA).stare, 'propus');
  assert.throws(() => p.creeazaLivrabil(loc, ID, { titlu: 'Altul', stare: 'de_facut' }, ADA), validare(/pornește odată cu proiectul/));
  assert.strictEqual(T.creeaza(loc, { titlu: 'Alege gresia', responsabil: 'om:liviu', proiect: ID, livrabil: 'variantele-de-gresie' }, ADA).stare, 'propus');
});

test('S130: o parte propusă se corectează cu modifica, dar nu-și schimbă starea și nu se încheie', () => {
  const loc = org();
  p.pregateste(loc, OFERTA, ADA);
  const t = taskulNumit(loc, 'Măsoară baia');
  assert.deepStrictEqual([T.modifica(loc, t.id, { versiune: 1, titlu: 'Măsoară baia și holul', termen: '2026-12-04' }, LIVIU)].map((x) => [x.titlu, x.termen, x.stare]), [['Măsoară baia și holul', '2026-12-04', 'propus']]);
  assert.throws(() => T.modifica(loc, t.id, { versiune: 2, stare: 'in_lucru' }, LIVIU), validare(/pornește odată cu proiectul/));
  assert.throws(() => T.incheie(loc, t.id, { versiune: 2, rezultat: 'reusita' }, LIVIU), validare(/nu se încheie/));
  const alt = T.creeaza(loc, { titlu: 'Liber', responsabil: 'om:liviu' }, LIVIU);
  assert.throws(() => T.modifica(loc, alt.id, { versiune: 1, stare: 'propus' }, LIVIU), validare(/Încheierea și anularea|doar gesturile/));
  assert.strictEqual(p.schimbaLivrabil(loc, ID, 'devizul', { termen: '2026-12-16' }, LIVIU).stare, 'propus');
  assert.throws(() => p.schimbaLivrabil(loc, ID, 'devizul', { stare: 'in_lucru' }, LIVIU), validare(/pornește odată cu proiectul/));
  // prin contract: `task.modifica` nu primește starea „propus”
  assert.strictEqual(C.executa(loc, 'task.modifica', { id: alt.id, versiune: 1, stare: 'propus' }, LIVIU).eroare.cod, 'validare');
});

test('S131: corectarea, scoaterea și punerea la loc (cu taskurile livrabilului); versiunea proiectului; cine scrie', () => {
  const loc = org();
  p.pregateste(loc, OFERTA, ADA);
  const desen = taskulNumit(loc, 'Desenează planul');
  const suna = taskulNumit(loc, 'Sună-o pe Mihaela pentru măsurători');
  // corectarea pe loc: termenul proiectului, termenul unui livrabil, omul unui task; agentul o poate face și el
  bine(op(loc, 'propus.schimba', { schimbari: [{ parte: CHEIE, campuri: { termen: '2026-12-22', obiectiv: 'Mihaela alege o variantă.' } }, { parte: `livrabil:${ID}/planul-baii`, campuri: { termen: '2026-12-11' } }] }), 'corectarea');
  bine(op(loc, 'propus.schimba', { schimbari: [{ parte: `task:${desen.id}`, campuri: { responsabil: 'om:matei' } }] }, VANZARI), 'asistentul își reface propunerea');
  const P = m.proiect(loc, ID);
  assert.deepStrictEqual([P.stare, P.termen, P.obiectiv, m.livrabil(loc, ID, 'planul-baii').termen, T.gaseste(loc, desen.id).responsabil, T.gaseste(loc, desen.id).stare], ['propus', '2026-12-22', 'Mihaela alege o variantă.', '2026-12-11', 'om:matei', 'propus']);
  assert.deepStrictEqual(P.alegeri.map((a) => [a.gest, a.de, a.tinta, a.camp, a.vechi, a.nou]), [
    ['corecteaza', 'om:liviu', CHEIE, 'termen', '2026-12-20', '2026-12-22'], ['corecteaza', 'om:liviu', CHEIE, 'obiectiv', 'Mihaela primește oferta completă.', 'Mihaela alege o variantă.'],
    ['corecteaza', 'om:liviu', `livrabil:${ID}/planul-baii`, 'termen', '2026-12-10', '2026-12-11'], ['corecteaza', 'rol:vanzari', `task:${desen.id}`, 'responsabil', 'om:ana', 'om:matei']]);
  // scoaterea unui livrabil: el și taskurile lui, anulate; un task scos: anulat, cu explicația
  bine(op(loc, 'propus.schimba', { schimbari: [{ scoate: `livrabil:${ID}/planul-baii` }, { scoate: `task:${suna.id}` }] }), 'scoaterea');
  assert.strictEqual(m.livrabil(loc, ID, 'planul-baii').stare, 'anulat');
  assert.deepStrictEqual(T.toate(loc).filter((t) => t.stare === 'anulata').map((t) => [t.titlu, t.explicatie]).sort(), [['Desenează planul', 'Scos din propunere.'], ['Măsoară baia', 'Scos din propunere.'], ['Sună-o pe Mihaela pentru măsurători', 'Scos din propunere.']]);
  // un task dintr-un livrabil scos nu se pune la loc singur; livrabilul, da, cu taskurile lui
  assert.match(op(loc, 'propus.schimba', { schimbari: [{ punelaloc: `task:${desen.id}` }] }).eroare.mesaj, /pune întâi livrabilul la loc/);
  bine(op(loc, 'propus.schimba', { schimbari: [{ punelaloc: `livrabil:${ID}/planul-baii` }] }), 'pus la loc');
  assert.deepStrictEqual([m.livrabil(loc, ID, 'planul-baii').stare, T.gaseste(loc, desen.id).stare, T.gaseste(loc, suna.id).stare], ['propus', 'propus', 'anulata']);
  // corectarea unei părți scoase: refuzată; o parte care nu e a proiectului; un câmp care nu se corectează
  const rau = (schimbari, re) => { const r = op(loc, 'propus.schimba', { schimbari }); assert.strictEqual(r.eroare.cod, 'validare', JSON.stringify(schimbari)); assert.match(r.eroare.mesaj, re); };
  rau([{ parte: `task:${suna.id}`, campuri: { titlu: 'Altceva' } }], /scos din propunere/);
  rau([{ parte: `livrabil:${ID}/nu-e`, campuri: { titlu: 'X' } }], /nu e un livrabil al proiectului/);
  rau([{ parte: 'task:t-20260101-aaaaaaaa', campuri: { titlu: 'X' } }], /nu e un task al proiectului/);
  rau([{ parte: CHEIE, campuri: { stare: 'activ' } }], /nu se schimbă la proiectul pregătit/);
  rau([{ parte: `task:${desen.id}`, campuri: { obiectiv: 'x' } }], /nu se schimbă/);
  rau([{ parte: `task:${desen.id}`, campuri: { responsabil: 'matei' } }], /„responsabil” e/);
  rau([{ scoate: CHEIE }], /primesc cheia unei părți: livrabil sau task/);
  rau([{ adauga: { tip: 'task', titlu: 'Nou' } }], /doar din baghetă/);
  // versiunea proiectului: obligatorie; una veche, conflict, cu proiectul de acum
  const v = versiunea(loc);
  assert.deepStrictEqual([C.executa(loc, 'propus.schimba', { cheie: CHEIE, schimbari: [{ parte: CHEIE, campuri: { titlu: 'X' } }] }, LIVIU).eroare.camp], ['versiune']);
  const vechi = C.executa(loc, 'propus.schimba', { cheie: CHEIE, versiune: v - 1, schimbari: [{ parte: CHEIE, campuri: { titlu: 'X' } }] }, LIVIU);
  assert.deepStrictEqual([vechi.eroare.cod, vechi.eroare.camp, vechi.eroare.actual.cheie, vechi.eroare.actual.versiune], ['conflict', 'versiune', CHEIE, v]);
  // la o propunere de task, „versiune” nu se trimite
  assert.strictEqual(C.executa(loc, 'propus.pastreaza', { cheie: 'propus:t-20260101-aaaaaaaa/1', versiune: 1 }, LIVIU).eroare.camp, 'versiune');
  // fără nimic nou: nimic scris
  bine(op(loc, 'propus.schimba', { schimbari: [{ parte: CHEIE, campuri: { termen: '2026-12-22' } }] }), 'la fel');
  assert.strictEqual(versiunea(loc), v);
  // alegerile, în instantaneu, în forma comună, cu textul gata scris
  const al = inst(loc).elemente.find((e) => e.cheie === CHEIE).campuri.alegeri;
  assert.deepStrictEqual(al.slice(0, 2).map((a) => [a.gest, a.tinta, a.titlu, a.text]), [['scoate', `livrabil:${ID}/planul-baii`, 'Planul băii', 'Pus la loc'], ['scoate', `task:${suna.id}`, 'Sună-o pe Mihaela pentru măsurători', 'Scos din propunere']]);
  assert.ok(al.some((a) => a.text === 'Corectat omul: ana → matei'));
});

test('S131: „Pornește proiectul”: doar omul; ce s-a scos nu intră; „Mă răzgândesc” cât nimic n-a fost lucrat, apoi gestul dispare', () => {
  const loc = org();
  p.pregateste(loc, OFERTA, ADA);
  const suna = taskulNumit(loc, 'Sună-o pe Mihaela pentru măsurători');
  bine(op(loc, 'propus.schimba', { schimbari: [{ scoate: `livrabil:${ID}/devizul` }] }), 'scos');
  // agentul unui rol nu pornește, nu lasă și nu se răzgândește
  for (const [nume, x] of [['propus.pastreaza', {}], ['propus.lasa', { alegere: 'nu-acum' }], ['propus.razgandeste', {}]]) {
    const r = op(loc, nume, x, VANZARI);
    assert.deepStrictEqual([r.eroare.cod, r.eroare.camp], ['interzis', 'de'], nume);
  }
  const r = bine(op(loc, 'propus.pastreaza', {}, ADA), 'pornit de asistentul omului');
  assert.deepStrictEqual([r.element.stare, r.creat, r.element.campuri.razgandire], ['activ', null, true]);
  assert.ok(r.atinse.some((e) => e.cheie === `task:${suna.id}` && e.stare === 'de_facut'), 'părțile pornite sunt în atinse');
  assert.deepStrictEqual([m.livrabil(loc, ID, 'planul-baii').stare, m.livrabil(loc, ID, 'devizul').stare], ['de_facut', 'anulat']);
  assert.strictEqual(taskulNumit(loc, 'Cere prețurile de la furnizori').stare, 'anulata', 'ce s-a scos rămâne scos');
  const v = inVederi(loc, 'liviu', new Date(Date.now() + 30 * ZI));
  assert.deepStrictEqual(v.taskurileMele.sort(), [`task:${taskulNumit(loc, 'Măsoară baia').id}`, `task:${suna.id}`].sort());
  assert.ok(v.activitate.includes(`livrabil:${ID}/planul-baii`) && v.activitate.includes(`task:${suna.id}`));
  assert.strictEqual(inVederi(loc, 'ana').taskurileMele.length, 1, 'al Anei: „Desenează planul”');
  // „Pornește” a doua oară: validare
  assert.strictEqual(op(loc, 'propus.pastreaza', {}).eroare.cod, 'validare');
  // „Mă răzgândesc”: iar propus, părțile ies din lucru, începutul de dinainte revine
  bine(op(loc, 'propus.razgandeste', {}), 'răzgândit');
  assert.deepStrictEqual([m.proiect(loc, ID).stare, m.proiect(loc, ID).pornit, m.livrabil(loc, ID, 'planul-baii').stare, T.gaseste(loc, suna.id).stare], ['propus', null, 'propus', 'propus']);
  assert.deepStrictEqual(inVederi(loc, 'liviu').taskurileMele, []);
  // din nou pornit; o bifă (aici, un pas adăugat) pe un task: gestul dispare, iar răzgândirea e refuzată, cu mesajul pentru om
  bine(op(loc, 'propus.pastreaza', {}), 'iar pornit');
  const t = T.gaseste(loc, suna.id);
  T.adaugaPas(loc, t.id, { versiune: t.versiune, text: 'Cere numărul de telefon' }, LIVIU);
  assert.strictEqual(inst(loc).elemente.find((e) => e.cheie === CHEIE).campuri.razgandire, false);
  const nu = op(loc, 'propus.razgandeste', {});
  assert.deepStrictEqual([nu.eroare.cod, nu.eroare.mesaj], ['validare', 'S-a lucrat deja la „Oferta pentru baia Mihaelei”; rămâne cum e.']);
  assert.strictEqual(m.proiect(loc, ID).stare, 'activ');
  // un task nou născut în proiect după pornire oprește și el răzgândirea
  const loc2 = org();
  p.pregateste(loc2, OFERTA, ADA);
  bine(op(loc2, 'propus.pastreaza', {}), 'pornit');
  assert.strictEqual(T.creeaza(loc2, { titlu: 'Încă ceva', responsabil: 'om:liviu', proiect: ID }, LIVIU).stare, 'de_facut');
  assert.strictEqual(op(loc2, 'propus.razgandeste', {}).eroare.cod, 'validare');
});

test('S131: pagina de azi (2.19.0) pornește un proiect pregătit cu proiect.modifica: e „Pornește proiectul”, cu părțile', () => {
  const loc = org();
  p.pregateste(loc, OFERTA, ADA);
  const r = bine(C.executa(loc, 'proiect.modifica', { id: ID, versiune: versiunea(loc), stare: 'activ' }, LIVIU), 'pornit din pagina veche');
  assert.strictEqual(r.element.stare, 'activ');
  assert.ok(T.toate(loc).every((t) => t.stare === 'de_facut'));
  const loc2 = org();
  p.pregateste(loc2, OFERTA, ADA);
  assert.match(C.executa(loc2, 'proiect.modifica', { id: ID, versiune: 1, stare: 'activ', titlu: 'Alt titlu' }, LIVIU).eroare.mesaj, /pornește singur/);
  assert.strictEqual(C.executa(loc2, 'proiect.modifica', { id: ID, versiune: 1, stare: 'activ' }, VANZARI).eroare.cod, 'interzis');
});

test('S132: „Nu acum” îl ascunde până în ziua aleasă; „Nu e cazul” îl oprește, cu motivul; „Mă răzgândesc” după fiecare', () => {
  const loc = org();
  p.pregateste(loc, OFERTA, ADA);
  const acum = new Date();
  const pana = ziLocala(new Date(acum.getFullYear(), acum.getMonth(), acum.getDate() + 3));
  bine(op(loc, 'propus.lasa', { alegere: 'nu-acum', pana }), 'nu acum');
  assert.deepStrictEqual([m.proiect(loc, ID).stare, m.proiect(loc, ID).revine], ['propus', pana]);
  assert.deepStrictEqual(inVederi(loc, 'liviu', acum).activitate, [], 'ascuns până atunci');
  assert.deepStrictEqual(inVederi(loc, 'liviu', new Date(acum.getTime() + 3 * ZI)).activitate, [CHEIE], 'în ziua lui revine');
  assert.strictEqual(inst(loc).elemente.find((e) => e.cheie === CHEIE).campuri.razgandire, true);
  // „facut” nu are obiect la proiect; o zi din trecut nu
  assert.strictEqual(op(loc, 'propus.lasa', { alegere: 'facut' }).eroare.cod, 'validare');
  assert.strictEqual(op(loc, 'propus.lasa', { alegere: 'nu-acum', pana: '2020-01-01' }).eroare.camp, 'pana');
  bine(op(loc, 'propus.razgandeste', {}), 'răzgândit');
  assert.strictEqual(m.proiect(loc, ID).revine, null);
  // „Nu e cazul”, apoi „de ce”: oprit, cu decizia scrisă de om (și când scrie asistentul lui)
  bine(op(loc, 'propus.lasa', { alegere: 'nu-e-cazul' }, ADA), 'nu e cazul');
  assert.deepStrictEqual([m.proiect(loc, ID).stare, m.proiect(loc, ID).decizie, brut(loc, `crestere/proiecte/${ID}/proiect.md`).date.inchis_de], ['oprit', 'Nu e cazul.', 'om:liviu']);
  bine(op(loc, 'propus.lasa', { alegere: 'nu-e-cazul', motiv: 'Mihaela a renunțat' }), 'de ce');
  assert.deepStrictEqual([m.proiect(loc, ID).decizie, m.proiect(loc, ID).lasat.motiv], ['Nu e cazul: Mihaela a renunțat.', 'Mihaela a renunțat']);
  const s = inst(loc);
  assert.deepStrictEqual(forma.verificaInstantaneu(s), []);
  assert.deepStrictEqual(s.elemente.find((e) => e.cheie === CHEIE).campuri.lasat, { alegere: 'nu-e-cazul', la: s.elemente.find((e) => e.cheie === CHEIE).campuri.lasat.la, motiv: 'Mihaela a renunțat', pana: null });
  assert.deepStrictEqual(inVederi(loc, 'liviu').activitate, []);
  // părțile propuse ale unui proiect oprit se închid odată cu el (ies din instantaneu după 30 de zile)
  assert.strictEqual(aleProiectului(C.instantaneu(loc, { om: 'liviu', acum: new Date(Date.now() + 40 * ZI) })).length, 0);
  // „Mă răzgândesc”: iar propus, fără decizie
  bine(op(loc, 'propus.razgandeste', {}), 'răzgândit');
  assert.deepStrictEqual([m.proiect(loc, ID).stare, m.proiect(loc, ID).decizie, m.proiect(loc, ID).lasat, m.proiect(loc, ID).inchisLa], ['propus', null, null, null]);
  assert.deepStrictEqual(m.proiect(loc, ID).alegeri.map((a) => a.gest), ['nu-acum', 'razgandire', 'nu-e-cazul', 'nu-e-cazul', 'razgandire']);
  assert.deepStrictEqual(m.verifica(loc), []);
});

test('S130: proiect.js pregateste (cum îl cheamă asistentul din chat) și creeaza fără stare: propus, pregătit; ajutorul', () => {
  const loc = org();
  const r = comanda(loc, 'pregateste', JSON.stringify({ ...OFERTA, de: 'rol:personal-asistent' }), '--sesiune', 's-42');
  assert.strictEqual(r.cod, 0, r.text);
  assert.deepStrictEqual([r.json.proiect.stare, r.json.proiect.pregatit.de, r.json.proiect.pregatit.sesiune, r.json.livrabile.length, r.json.taskuri.length, r.json.taskuri.every((t) => t.stare === 'propus')], ['propus', 'asistent:liviu', 's-42', 2, 4, true]);
  assert.match(r.json.spune, /^L-am pregătit, propus/);
  const arata = comanda(loc, 'arata', ID);
  assert.deepStrictEqual([arata.json.stare, arata.json.taskuri.length, arata.json.livrabile.map((l) => l.stare)], ['propus', 4, ['propus', 'propus']]);
  const c = comanda(loc, 'creeaza', JSON.stringify({ titlu: 'Oferta pentru hol', responsabil: 'om:liviu', din: 'Și pentru hol.' }));
  assert.deepStrictEqual([c.cod, c.json.stare, c.json.pregatit.de, c.json.din], [0, 'propus', 'om:liviu', 'Și pentru hol.']);
  assert.match(c.json.spune, /L-am pregătit, propus/);
  assert.strictEqual(p.creeazaLivrabil(loc, 'oferta-pentru-hol', { titlu: 'Planul' }, LIVIU).stare, 'propus');
  const greu = comanda(loc, 'pregateste', JSON.stringify({ titlu: 'X', responsabil: 'om:liviu', livrabile: 'nu' }));
  assert.deepStrictEqual([greu.cod, greu.json.eroare], [1, 'validare']);
  const ajutor = comanda(loc, 'ajutor');
  assert.match(ajutor.text, /pregateste '<json>'/);
  assert.match(ajutor.text, /Ce pregătești pentru om iese propus/);
});
