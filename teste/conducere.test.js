'use strict';
// Tranșa A, aplicația founderOS (§13, contractul 1.4): ce îi trebuie ca să conducă. Etapele cu titlu și ordine,
// strategia scrisă prin operații, setarea primei pagini în locul personal, „Activitatea mea” (doar conducere, nimic
// din cazuri, în afară de procesele despre founderOS) și istoricul Sistemului Operațional din Git.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const P = require('../nucleu/proiecte');
const m = require('../nucleu/model');
const c = require('../nucleu/contract');
const setari = require('../nucleu/setari');
const raport = require('../nucleu/raport');

process.env.FOUNDEROS_OM = 'liviu';
const LIVIU = { de: 'om:liviu' };

function scrie(dir, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}
const git = (loc, ...a) => execFileSync('git', a, { cwd: loc, stdio: 'pipe', encoding: 'utf8' });

// Rădăcina de probă: locul personal al lui Liviu și Tipografia Orion, cu un proces în baza, unul despre founderOS
// (cu un caz deschis și taskul lui la Liviu) și unul al organizației (cu un caz și taskul lui la Liviu).
function radacina() {
  const r = temp('fos-conducere-');
  const personal = path.join(r, 'personal');
  const loc = path.join(r, 'organizatii', 'orion');
  scrie(personal, { 'loc.yaml': 'id: personal\nfel: personal\n' });
  scrie(loc, {
    'loc.yaml': 'id: orion\nnume: "Tipografia Orion"\nfel: organizatie\nadmin_agenti: liviu\nproba: true\n',
    'membri.yaml': 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n  - id: teodora\n    nume: Teodora\n    nivel: admin\n',
    'roluri/vanzari/fisa.md': '---\nid: vanzari\ntitular: liviu\n---\n',
    'operational/procese/comenzi/proces.md': '---\nid: comenzi\ntitlu: "Comenzi"\nactivitati: [preluare]\n---\n',
    'operational/procese/comenzi/activitati/preluare.md': '---\nid: preluare\ntitlu: "Preluarea"\nrol: vanzari\nfel_de_lucru: manual\n---\n',
    'operational/procese/raport-lunar/proces.md': '---\nid: raport-lunar\ntitlu: "Raportul lunar"\ngrup: founderos\nactivitati: [citeste]\n---\n',
    'operational/procese/raport-lunar/activitati/citeste.md': '---\nid: citeste\ntitlu: "Citirea raportului"\nfel_de_lucru: manual\n---\n',
  });
  for (const d of [personal, loc]) { git(d, 'init', '-q'); git(d, 'config', 'user.name', 'Liviu'); git(d, 'config', 'user.email', 'liviu@example.test'); }
  git(loc, 'add', '-A'); git(loc, 'commit', '-qm', 'Începutul');
  return { r, personal, loc };
}

test('etapele: adăugate cu titlu, mutate în ordine, redenumite; id-ul rămâne, iar proiect.modifica le păstrează titlurile', () => {
  const { loc } = radacina();
  P.creeazaProiect(loc, { id: 'preturi', titlu: 'Politica de prețuri', responsabil: 'om:liviu', etape: ['analiza'] }, LIVIU);
  P.adaugaEtapa(loc, 'preturi', { titlu: 'Grila de reduceri', versiune: 1 }, LIVIU);
  assert.throws(() => P.adaugaEtapa(loc, 'preturi', { titlu: 'Grila de reduceri' }, LIVIU), (e) => e.cod === 'conflict' && e.camp === 'id');
  assert.throws(() => P.adaugaEtapa(loc, 'preturi', { titlu: 'Alta', versiune: 1 }, LIVIU), (e) => e.cod === 'conflict' && e.camp === 'versiune');
  P.schimbaEtapa(loc, 'preturi', 'grila-de-reduceri', { ordine: 1 }, LIVIU);
  P.schimbaEtapa(loc, 'preturi', 'analiza', { titlu: 'Analiza marjelor' }, LIVIU);
  let p = m.proiect(loc, 'preturi');
  assert.deepStrictEqual([p.etape, p.titluriEtape, p.versiune], [['grila-de-reduceri', 'analiza'], { 'grila-de-reduceri': 'Grila de reduceri', analiza: 'Analiza marjelor' }, 4]);
  assert.match(fs.readFileSync(path.join(loc, p.cale), 'utf8'), /etape:\n {2}- \{ id: grila-de-reduceri, titlu: "Grila de reduceri" \}\n {2}- \{ id: analiza, titlu: "Analiza marjelor" \}\n/);
  assert.throws(() => P.schimbaEtapa(loc, 'preturi', 'analiza', { ordine: 3 }, LIVIU), (e) => e.camp === 'ordine');
  assert.throws(() => P.schimbaEtapa(loc, 'preturi', 'nu-e', { titlu: 'X' }, LIVIU), (e) => e.cod === 'lipsa');
  // livrabilul se pune în etapă după id; o schimbare a proiectului cu etapele ca id-uri le păstrează titlurile
  P.creeazaLivrabil(loc, 'preturi', { titlu: 'Grila', etapa: 'grila-de-reduceri' }, LIVIU);
  P.schimbaProiect(loc, 'preturi', { etape: ['analiza', 'grila-de-reduceri'] }, LIVIU);
  p = m.proiect(loc, 'preturi');
  assert.deepStrictEqual([p.etape, p.titluriEtape.analiza], [['analiza', 'grila-de-reduceri'], 'Analiza marjelor']);
  assert.deepStrictEqual(m.verifica(loc), []);
  // închis, proiectul nu mai primește etape
  P.schimbaProiect(loc, 'preturi', { stare: 'incheiat', decizie: 'Avem grila.' }, LIVIU);
  assert.throws(() => P.adaugaEtapa(loc, 'preturi', { titlu: 'Încă una' }, LIVIU), /e închis/);
});

test('strategia: creată și schimbată cu versiunea ei; una scrisă de mână, fără versiune, e la 1', () => {
  const { loc } = radacina();
  scrie(loc, { 'crestere/strategii/digitalizare.md': '---\nid: digitalizare\ntitlu: "Digitalizare"\n---\n\nMai puțină hârtie.\n' });
  assert.strictEqual(m.strategii(loc)[0].versiune, 1);
  const s = P.schimbaStrategie(loc, 'digitalizare', { versiune: 1, descriere: 'Totul în CRM.' }, LIVIU);
  assert.deepStrictEqual([s.versiune, s.descriere], [2, 'Totul în CRM.']);
  assert.throws(() => P.schimbaStrategie(loc, 'digitalizare', { versiune: 1, titlu: 'X' }, LIVIU), (e) => e.cod === 'conflict');
  const n = P.creeazaStrategie(loc, { titlu: 'Clienți care revin', descriere: 'Comenzi repetate.' }, LIVIU);
  assert.deepStrictEqual([n.id, n.versiune, n.descriere], ['clienti-care-revin', 1, 'Comenzi repetate.']);
  assert.throws(() => P.creeazaStrategie(loc, { titlu: 'Clienți care revin' }, LIVIU), (e) => e.cod === 'conflict');
  assert.strictEqual(P.schimbaStrategie(loc, 'clienti-care-revin', { versiune: 1, descriere: 'Comenzi repetate.' }, LIVIU).versiune, 1, 'fără nimic nou, nu se rescrie');
});

test('prima pagină: implicit „cerere”; aleasă, se ține în personal\\setari.yaml, se comite acolo și ajunge în instantaneu', () => {
  const { personal, loc } = radacina();
  assert.deepStrictEqual(setari.citeste(loc), { prima_pagina: 'cerere', vedere_proces: 'lista', canal_catre_om: 'primul', ateliere: 'ascunse', recitire: '2-minute', versiune_vazuta: 0, deschidere: 'claude' });
  assert.strictEqual(c.instantaneu(loc, { om: 'liviu' }).om.primaPagina, 'cerere');
  assert.deepStrictEqual(setari.scrie(loc, { prima_pagina: 'placi' }), { prima_pagina: 'placi', vedere_proces: 'lista', canal_catre_om: 'primul', ateliere: 'ascunse', recitire: '2-minute', versiune_vazuta: 0, deschidere: 'claude' });
  assert.match(fs.readFileSync(path.join(personal, 'setari.yaml'), 'utf8'), /^prima_pagina: placi\b/m);
  assert.match(git(personal, 'log', '-1', '--format=%s', '--', 'setari.yaml'), /Setările: prima pagină „placi”/);
  assert.strictEqual(c.instantaneu(loc, { om: 'liviu' }).om.primaPagina, 'placi');
  setari.scrie(loc, { prima_pagina: 'cerere' });
  assert.strictEqual((fs.readFileSync(path.join(personal, 'setari.yaml'), 'utf8').match(/^prima_pagina:/gm) || []).length, 1, 'rândul se înlocuiește, nu se adaugă');
  assert.throws(() => setari.scrie(loc, { prima_pagina: 'tabel' }), (e) => e.cod === 'validare');
  // 7 dec. (§22): versiunea citită a jurnalului e un număr, nu o alegere din listă
  assert.strictEqual(setari.scrie(loc, { versiune_vazuta: 356 }).versiune_vazuta, 356);
  assert.strictEqual(setari.scrie(loc, { versiune_vazuta: '357' }).versiune_vazuta, 357);
  assert.throws(() => setari.scrie(loc, { versiune_vazuta: 'ieri' }), (e) => e.cod === 'validare' && /număr întreg/.test(e.message));
  assert.throws(() => setari.scrie(loc, { versiune_vazuta: -1 }), (e) => e.cod === 'validare');
  setari.scrie(loc, { versiune_vazuta: 0 });
  // 1.5: pagina procesului, „lista” sau „diagrama” (contractul 1.18), tot a omului; celelalte setări rămân
  assert.deepStrictEqual(setari.scrie(loc, { vedere_proces: 'diagrama' }), { prima_pagina: 'cerere', vedere_proces: 'diagrama', canal_catre_om: 'primul', ateliere: 'ascunse', recitire: '2-minute', versiune_vazuta: 0, deschidere: 'claude' });
  assert.strictEqual(c.instantaneu(loc, { om: 'liviu' }).om.vedereProces, 'diagrama');
  assert.match(git(personal, 'log', '-1', '--format=%s', '--', 'setari.yaml'), /Setările: pagina procesului „diagrama”/);
  assert.throws(() => setari.scrie(loc, { vedere_proces: 'tabel' }), (e) => e.cod === 'validare' && e.camp === 'vedere_proces');
  // numele vechi (până la 1 dec.): `vedere_proces: schema`, scris de mână sau de o aplicație mai veche, se citește ca diagramă
  fs.writeFileSync(path.join(personal, 'setari.yaml'), fs.readFileSync(path.join(personal, 'setari.yaml'), 'utf8').replace(/^vedere_proces:.*$/m, 'vedere_proces: schema'));
  assert.strictEqual(setari.citeste(loc).vedere_proces, 'diagrama');
  assert.strictEqual(c.instantaneu(loc, { om: 'liviu' }).om.vedereProces, 'diagrama');
  assert.strictEqual(setari.scrie(loc, { vedere_proces: 'schema' }).vedere_proces, 'diagrama');
  setari.scrie(loc, { vedere_proces: 'lista' });
  assert.match(fs.readFileSync(path.join(personal, 'setari.yaml'), 'utf8'), /^vedere_proces: lista\b/m);
  fs.rmSync(path.join(personal, 'loc.yaml'));
  assert.throws(() => setari.scrie(loc, { prima_pagina: 'placi' }), (e) => e.cod === 'indisponibil');
});

test('„Activitatea mea”: observațiile, livrabilele de acceptat, taskurile din afara cazurilor și ale proceselor despre founderOS, livrabilele și proiectele mele; nimic din cazurile organizației', () => {
  const { loc } = radacina();
  const C = require('../nucleu/cazuri');
  const J = require('../nucleu/jurnal');
  const T = require('../nucleu/taskuri');
  const TEO = { de: 'om:teodora' };
  const deCaz = C.deschide(loc, { proces: 'comenzi', titlu: 'Comanda ABC' }, LIVIU).task; // al organizației: nu intră
  const deGrup = C.deschide(loc, { proces: 'raport-lunar', titlu: 'Raportul pe octombrie' }, LIVIU).task; // fără rol: la cine a deschis
  P.creeazaProiect(loc, { id: 'preturi', titlu: 'Politica de prețuri', responsabil: 'om:liviu' }, LIVIU);
  P.creeazaProiect(loc, { id: 'site', titlu: 'Site nou', responsabil: 'om:teodora', stare: 'propus' }, TEO);
  P.creeazaLivrabil(loc, 'preturi', { titlu: 'Grila', responsabil: 'om:teodora', stare: 'de_acceptat' }, TEO);
  P.creeazaLivrabil(loc, 'preturi', { titlu: 'Procedura', responsabil: 'om:liviu', termen: '2026-12-01' }, LIVIU);
  P.creeazaLivrabil(loc, 'site', { titlu: 'Schița', responsabil: 'om:teodora', stare: 'de_acceptat' }, TEO); // proiectul Teodorei
  const dinLivrabil = T.creeaza(loc, { titlu: 'Cere ofertele vechi', responsabil: 'om:liviu', proiect: 'preturi', livrabil: 'procedura', termen: '2026-11-20' }, LIVIU);
  const liber = T.creeaza(loc, { titlu: 'Schimbă parola asistentului', responsabil: 'om:liviu', termen: '2026-11-18' }, LIVIU);
  T.creeaza(loc, { titlu: 'Al Teodorei', responsabil: 'om:teodora' }, TEO);
  const nou = J.adauga(loc, { text: 'Logourile stau cinci zile la client.', fel: 'problema' }, TEO);
  const analizata = J.adauga(loc, { text: 'Clienții întreabă de două ori de termen.' }, TEO);
  J.analizeaza(loc, analizata.id, LIVIU);
  const inchisa = J.adauga(loc, { text: 'Rezolvată.' }, TEO);
  J.inchide(loc, inchisa.id, { urmare: 'nimic' }, LIVIU);

  const inst = c.instantaneu(loc, { om: 'liviu' });
  assert.deepStrictEqual(inst.vederi.activitateaMea, [
    `observatie:${nou.id}`, `observatie:${analizata.id}`, 'livrabil:preturi/grila',
    `task:${liber.id}`, `task:${dinLivrabil.id}`, `task:${deGrup.id}`, 'livrabil:preturi/procedura', 'proiect:preturi',
  ]);
  assert.ok(!inst.vederi.activitateaMea.includes(`task:${deCaz.id}`), 'taskul unui caz al organizației stă în sistemul de lucru');
  // a Teodorei: livrabilul de acceptat din proiectul ei, livrabilul ei din proiectul lui Liviu, proiectul ei propus
  const teo = c.instantaneu(loc, { om: 'teodora' }).vederi.activitateaMea;
  assert.deepStrictEqual(teo.filter((k) => !k.startsWith('observatie:')), ['livrabil:site/schita', `task:${T.toate(loc).find((x) => x.titlu === 'Al Teodorei').id}`, 'livrabil:preturi/grila', 'proiect:site']);
});

test('„Activitatea mea”, observațiile: adminul le vede pe toate; alt membru, doar pe cele despre procesele și activitățile rolurilor lui și despre proiectele și livrabilele de care răspunde; Jurnalul le are pe toate', () => {
  const { loc } = radacina();
  const J = require('../nucleu/jurnal');
  const C = require('../nucleu/cazuri');
  // Ana, membru standard, titulara rolului „vanzari” (al activității „Preluarea” din procesul „Comenzi”)
  scrie(loc, {
    'membri.yaml': 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n  - id: ana\n    nume: Ana\n    nivel: standard\n',
    'roluri/vanzari/fisa.md': '---\nid: vanzari\ntitular: ana\n---\n',
  });
  const caz = C.deschide(loc, { proces: 'comenzi', titlu: 'Comanda ABC' }, LIVIU).caz;
  const ANA = { de: 'om:ana' };
  const peActivitate = J.adauga(loc, { text: 'Preluarea uită telefonul.', despre: 'activitate:comenzi/preluare' }, LIVIU);
  const peProces = J.adauga(loc, { text: 'Comenzile durează.', despre: 'proces:comenzi' }, LIVIU);
  const peCaz = J.adauga(loc, { text: 'Comanda ABC a stat.', despre: `caz:${caz.id}` }, ANA);
  const altProces = J.adauga(loc, { text: 'Raportul e prea lung.', despre: 'proces:raport-lunar' }, LIVIU);
  const libera = J.adauga(loc, { text: 'Biroul e rece.' }, ANA);
  const toate = [peActivitate, peProces, peCaz, altProces, libera].map((o) => `observatie:${o.id}`);
  const obs = (om) => c.instantaneu(loc, { om }).vederi.activitateaMea.filter((x) => x.startsWith('observatie:'));
  assert.deepStrictEqual(obs('liviu').sort(), [...toate].sort(), 'adminul: toate');
  assert.deepStrictEqual(obs('ana').sort(), toate.slice(0, 3).sort(), 'Ana: doar cele despre procesul și activitatea rolului ei');
  assert.deepStrictEqual(c.instantaneu(loc, { om: 'ana' }).vederi.jurnal.filter((x) => toate.includes(x)).sort(), [...toate].sort(), 'în Jurnal le vede pe toate');
  assert.deepStrictEqual(obs('cineva'), [], 'cine nu e membru nu e admin');
  assert.deepStrictEqual(c.activitateaMea(c.instantaneu(loc, { om: 'ana' }).elemente, 'ana').filter((x) => x.startsWith('observatie:')).length, 5, 'fără al treilea argument: ca înainte, toate');

  // și cele despre proiectele și livrabilele de care răspunde (al livrabilului sau al proiectului lui)
  P.creeazaProiect(loc, { id: 'grila', titlu: 'Grila de prețuri', responsabil: 'om:ana' }, LIVIU);
  P.creeazaLivrabil(loc, 'grila', { id: 'tabel', titlu: 'Tabelul', responsabil: 'om:liviu' }, LIVIU);
  P.creeazaProiect(loc, { id: 'site', titlu: 'Site nou', responsabil: 'om:liviu' }, LIVIU);
  P.creeazaLivrabil(loc, 'site', { id: 'texte', titlu: 'Textele', responsabil: 'om:ana' }, LIVIU);
  P.creeazaLivrabil(loc, 'site', { id: 'poze', titlu: 'Pozele', responsabil: 'om:liviu' }, LIVIU);
  const peProiect = J.adauga(loc, { text: 'Grila întârzie.', despre: 'proiect:grila' }, LIVIU);
  const peLivrabilulProiectului = J.adauga(loc, { text: 'Tabelul are greșeli.', despre: 'livrabil:grila/tabel' }, LIVIU);
  const peLivrabil = J.adauga(loc, { text: 'Textele sunt lungi.', despre: 'livrabil:site/texte' }, LIVIU);
  const proiectAltcuiva = J.adauga(loc, { text: 'Site-ul e lent.', despre: 'proiect:site' }, LIVIU);
  const livrabilAltcuiva = J.adauga(loc, { text: 'Pozele sunt mici.', despre: 'livrabil:site/poze' }, LIVIU);
  const noi = [peProiect, peLivrabilulProiectului, peLivrabil, proiectAltcuiva, livrabilAltcuiva].map((o) => `observatie:${o.id}`);
  assert.deepStrictEqual(obs('ana').sort(), [...toate.slice(0, 3), ...noi.slice(0, 3)].sort(), 'Ana: și proiectul ei, livrabilul din el și livrabilul ei; nu proiectul și livrabilul altcuiva');
  assert.deepStrictEqual(obs('liviu').sort(), [...toate, ...noi].sort(), 'adminul: toate');
});

test('lămurirea (prima ieșire a unei observații): se scrie în corp, sub „## Lămurirea”; textul observației rămâne cum era', () => {
  const { loc } = radacina();
  const J = require('../nucleu/jurnal');
  const o = J.adauga(loc, { text: 'Nu știu cine aprobă reducerile.' }, { de: 'om:teodora' });
  const r = c.executa(loc, 'observatie.inchide', { id: o.id, versiune: 1, urmare: 'nimic', lamurire: 'Până la 10%, Teodora; peste, Liviu.' }, LIVIU);
  assert.ok(!r.eroare, JSON.stringify(r.eroare));
  assert.deepStrictEqual([r.element.campuri.text, r.element.campuri.lamurire, r.element.campuri.urmare], ['Nu știu cine aprobă reducerile.', 'Până la 10%, Teodora; peste, Liviu.', 'nimic']);
  assert.match(fs.readFileSync(path.join(loc, r.element.cale), 'utf8'), /Nu știu cine aprobă reducerile\.\n\n## Lămurirea\n\nPână la 10%, Teodora; peste, Liviu\.\n$/);
  assert.strictEqual(J.adauga(loc, { text: 'Alta.' }, LIVIU).lamurire, null);
});

test('istoricul Sistemului Operațional: din Git, cele mai noi întâi, cu cine și elementele atinse; proiectele nu intră', () => {
  const { loc } = radacina();
  scrie(loc, { 'operational/procese/comenzi/activitati/preluare.md': '---\nid: preluare\ntitlu: "Preluarea comenzii"\nrol: vanzari\nfel_de_lucru: manual\n---\n\n## Pași\n\n- Notează data\n' });
  git(loc, 'add', '-A'); git(loc, 'commit', '-qm', 'Sesiunea: preluarea primește un pas');
  P.creeazaProiect(loc, { id: 'preturi', titlu: 'Prețuri', responsabil: 'om:liviu' }, LIVIU);
  git(loc, 'add', '-A'); git(loc, 'commit', '-qm', 'Interfața: proiect.creeaza, om:liviu');
  const h = raport.istoricOperational(loc, { zile: 1 });
  assert.deepStrictEqual(h.map((x) => [x.cine, x.cum, x.autonom, x.elemente, x.subiect]), [
    ['Liviu', 'sesiune', false, ['activitate:comenzi/preluare'], 'Sesiunea: preluarea primește un pas'],
    ['Liviu', 'sesiune', false, ['activitate:comenzi/preluare', 'proces:comenzi', 'activitate:raport-lunar/citeste', 'proces:raport-lunar'], 'Începutul'],
  ]);
  assert.match(h[0].commit, /^[0-9a-f]{7}$/);
  const inst = c.instantaneu(loc, { om: 'liviu' });
  assert.deepStrictEqual(inst.schimbari.map((x) => x.subiect), ['Sesiunea: preluarea primește un pas', 'Începutul']);
  assert.deepStrictEqual(require('../contract/verifica').verificaInstantaneu(inst), [], 'schimbările au forma din contract');
  assert.deepStrictEqual(raport.istoricOperational(temp('fos-fara-git-')), [], 'un loc fără Git n-are istoric');
  assert.deepStrictEqual(['operational/procese/a/proces.md', 'operational/procese/a/activitati/b.md', 'operational/macroprocese/m.md', 'crestere/proiecte/p/proiect.md'].map(raport.cheiaOperationala), ['proces:a', 'activitate:a/b', 'macroproces:m', null]);
});
