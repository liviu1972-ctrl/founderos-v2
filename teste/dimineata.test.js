'use strict';
// Verificarea săptămânală a memoriei și rândurile de dimineață (docs/memoria-organizatiei.md §6, §7, §9; §14,
// scenariile 2, 4 și 7; pachetul P7): fiecare fel de constatare, cu responsabilul ei; căutarea care nu găsește pagina;
// adunarea pe subiect și rândul adunat al celor nehotărâte; fiecare închidere cu un cuvânt; omul fără procesul
// dimineții; verificarea rulată de două ori în aceeași săptămână. Modelul e fals; Delta și oamenii ei sunt inventați.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const somn = require('../nucleu/somn');
const C = require('../nucleu/caiet');
const K = require('../nucleu/cunoastere');
const H = require('../nucleu/decizii');
const J = require('../nucleu/jurnal');
const V = require('../nucleu/verificare-memorie');
const D = require('../nucleu/dimineata');
const note = require('../nucleu/note');
const { MARGINI } = require('../nucleu/trepte');
const { ziLocala } = require('../nucleu/structura');
const { conversatia } = require('./memoria-exemplu');

const PROGRAM = path.resolve(__dirname, '..');
const AZI = ziLocala();
const plus = (z, n) => new Date(Date.parse(`${z}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const OAMENI = [['ilinca', 'Ilinca Marin', 'admin'], ['luciana', 'Luciana Pop', 'membru'], ['andreea', 'Andreea Ionescu', 'membru']];
const NUME = Object.fromEntries(OAMENI.map(([id, n]) => [id, n]));
const REGULI = '# Regulile organizației\n\n- Nicio ofertă nu pleacă fără prețul verificat.\n- Ofertele se trimit doar în PDF.\n';

const scrie = (dir, rel, t) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), t); };
const citeste = (dir, rel) => { try { return fs.readFileSync(path.join(dir, rel), 'utf8'); } catch { return null; } };

// O rădăcină cu locul personal al Ilincăi și organizația Delta (trei oameni; Luciana e titulara Vânzărilor).
function radacina({ oameni = OAMENI } = {}) {
  const r = temp('fos-dimineata-');
  const org = path.join(r, 'organizatii', 'delta');
  const personal = path.join(r, 'personal');
  scrie(personal, 'loc.yaml', 'id: personal\nnume: Ilinca Marin\nfel: personal\nadmin_agenti: ilinca\n');
  scrie(personal, 'membri.yaml', 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n');
  scrie(org, 'loc.yaml', 'id: delta\nnume: Delta\nfel: organizatie\nadmin_agenti: ilinca\n');
  scrie(org, 'membri.yaml', `membri:\n${oameni.map(([id, n, nivel]) => `  - id: ${id}\n    nume: ${n}\n    nivel: ${nivel}\n`).join('')}`);
  scrie(org, 'reguli.md', REGULI);
  scrie(org, 'memorie/stare.md', '# Starea locului\n');
  scrie(org, 'roluri/vanzari/fisa.md', '---\nid: vanzari\npersonaj: "Nog"\ntitular: luciana\n---\n\n# Nog\n');
  fs.mkdirSync(path.join(org, 'jurnal-operational'), { recursive: true });
  return { r, org, personal };
}

// Modelul fals: la verificare, ce i se dă; la extragere, candidații; altfel nimic.
function model({ contraziceri = [], formulari = [], candidati = () => [] } = {}) {
  const apeluri = [];
  const m = async (a) => {
    apeluri.push(a);
    if (a.fel === 'verificare') return { contraziceri, formulari };
    return a.fel === 'extragere' ? { candidati: candidati(a) } : { generale: [] };
  };
  m.apeluri = apeluri;
  return m;
}
const fara = () => { const m = async () => { throw new Error('modelul nu trebuia chemat'); }; m.apeluri = []; return m; };

// O pagină a cunoașterii, cu proprietar și ziua verificării, și notele ei: [{ text, deReverificat? }].
function pagina(org, subiect, { proprietar, verificat = AZI, note: lista = [] }) {
  K.facePagina(org, subiect, { proprietar, azi: verificat });
  return lista.map((x, i) => {
    const n = { ...note.cuNume({ data: plus(verificat, -i - 1), sursa: 'discuția de probă', provenienta: 'spus de om', text: x.text }), deReverificat: Boolean(x.deReverificat) };
    C.scrieNota(org, K.RADACINA, subiect, n);
    return n;
  });
}

const randuri = (d) => d.deInchis.flatMap((g) => g.randuri);
const deFel = (d, fel) => randuri(d).filter((r) => r.fel === fel);

test('scenariul 2 (§14): două vorbe dau un rând în dimineața responsabilului, cu vorbele, recomandarea și alegerile; se închide cu un cuvânt, somnul aplică alegerea, iar cei doi află', async () => {
  const { org } = radacina();
  const disc = (nume, om, mesaje, zi) => conversatia(org, nume, { zi, om, numeOm: NUME[om], titlu: nume, mesaje });
  const cand = (o) => ({ fel: 'fapt', provenienta: 'spus de om', temei: 'omul', ...o });
  const c1 = disc('oferta-a', 'luciana', [['om', 'Ofertele le trimitem în PDF, întotdeauna.'], ['model', 'Bine.']], '2026-11-20');
  await somn.ruleaza(org, { cheama: model({ candidati: () => [cand({ text: 'Ofertele se trimit în PDF.', vorbe: '„Ofertele le trimitem în PDF”', tema: 'oferte', conversatia: c1 })] }), azi: '2026-11-21' });
  const [luc] = C.citesteParte(org, K.RADACINA, 'oferte').note;
  const c2 = disc('oferta-b', 'andreea', [['om', 'Ofertele le trimitem în Word, să le poată schimba clientul.'], ['model', 'Bine.']], '2026-11-21');
  await somn.ruleaza(org, { cheama: model({ candidati: () => [cand({ text: 'Ofertele se trimit în Word.', vorbe: '„Ofertele le trimitem în Word”', inlocuieste: [luc.nume], conversatia: c2, recomandare: 'veche', motiv: 'regulamentul cere PDF', sprijin: 'reguli.md' })] }), azi: '2026-11-22' });
  const [o] = J.lista(org);

  const d = D.dimineata(org, { om: 'ilinca' });
  assert.deepStrictEqual(d.om, { id: 'ilinca', nume: 'Ilinca Marin' });
  assert.strictEqual(d.deInchis.length, 1, 'un subiect');
  const [r] = d.deInchis[0].randuri;
  assert.deepStrictEqual([r.cheie, r.fel, r.felul, r.organizatie, r.numeOrganizatie, r.nou, r.observatie], [`delta:contrazicere:${o.id}`, 'contrazicere', 'de-inchis', 'delta', 'Delta', true, o.id]);
  assert.deepStrictEqual(r.vorbe, [{ om: 'luciana', nume: 'Luciana Pop', text: 'Ofertele le trimitem în PDF' }, { om: 'andreea', nume: 'Andreea Ionescu', text: 'Ofertele le trimitem în Word' }]);
  assert.deepStrictEqual(r.alegeri, ['rămâne ce a spus Luciana', 'rămâne ce a spus Andreea', somn.AMANDOUA]);
  assert.strictEqual(r.recomandare, 'rămâne ce a spus Luciana');
  assert.match(r.motiv, /regulamentul cere PDF \(reguli\.md\)/);
  assert.match(r.text, /^Vorbe diferite despre oferte: Luciana a spus „Ofertele le trimitem în PDF”, Andreea a spus „Ofertele le trimitem în Word”\.$/);
  assert.strictEqual(r.comenzi['rămâne ce a spus Luciana'], `node "${PROGRAM.split(path.sep).join('/')}/consolidare.js" raspunde delta:contrazicere:${o.id} "rămâne ce a spus Luciana"`);
  assert.match(D.text(d), /Recomandarea: „rămâne ce a spus Luciana”/);
  assert.strictEqual(D.dimineata(org, { om: 'luciana' }).deInchis.length, 0, 'Luciana nu răspunde de lucru: nu are de hotărât');

  // Ilinca închide cu un cuvânt (numărul alegerii), din orice loc: aici, din locul ei personal
  const rasp = D.raspunde(path.join(path.dirname(path.dirname(org)), 'personal'), r.cheie, '1');
  assert.deepStrictEqual(rasp.facute.map((x) => [x.fel, x.alegere]), [['contrazicere', 'rămâne ce a spus Luciana']]);
  assert.match(rasp.facute[0].text, /^Închis: „rămâne ce a spus Luciana”\. Somnul o aplică la noapte: vorba aleasă rămâne, cealaltă trece în istoric; Luciana și Andreea află dimineața\.$/);
  const inchisa = J.gaseste(org, o.id);
  assert.deepStrictEqual([inchisa.stare, inchisa.alegere, inchisa.inchisaDe], ['inchisa', 'rămâne ce a spus Luciana', 'om:ilinca']);
  assert.strictEqual(randuri(D.dimineata(org, { om: 'ilinca' })).length, 0, 'rândul s-a închis');

  // noaptea, somnul aplică alegerea (P4); dimineața, cei doi află
  await somn.ruleaza(org, { cheama: fara(), azi: '2026-11-24' });
  assert.deepStrictEqual(C.citesteParte(org, K.RADACINA, 'oferte').note.map((x) => x.text), ['Ofertele se trimit în PDF.']);
  const maine = plus(AZI, 1);
  const andreea = D.dimineata(org, { om: 'andreea', zi: maine });
  assert.strictEqual(andreea.deAflat.length, 1);
  assert.match(andreea.deAflat[0].text, /^„Vorbe diferite despre oferte” s-a închis: Ilinca a ales „rămâne ce a spus Luciana”\. Vorba ta trece în istoric\.$/);
  assert.match(D.dimineata(org, { om: 'luciana', zi: maine }).deAflat[0].text, /Vorba ta rămâne\.$/);
  assert.strictEqual(D.dimineata(org, { om: 'ilinca', zi: maine }).deAflat.length, 0, 'cine a închis nu află ce a făcut');
  // „am văzut”
  D.raspunde(org, andreea.deAflat[0].cheie, 'am văzut', { om: 'andreea', zi: maine });
  assert.strictEqual(D.dimineata(org, { om: 'andreea', zi: maine }).deAflat.length, 0);
  assert.ok(D.citesteVazut(org, 'andreea')[`inchisa:${o.id}`], 'văzut, în fișierul Andreei');
  assert.strictEqual(J.lista(org).length, 1, 'niciun task, nicio observație nouă');
  assert.ok(!fs.existsSync(path.join(org, 'taskuri')), 'niciun task');
});

test('scenariul 4 (§14): lecția unei rulări devine observație, se închide în sesiunea de Jurnal, iar autorul (titularul rolului) află dimineața; vorba lui n-a rămas, la fel', () => {
  const { org } = radacina();
  const o = J.adauga(org, { text: 'Prețul de la furnizor vine după ce oferta e gata: rularea a trebuit să aștepte.', subiect: 'pretul vine tarziu' }, { de: 'rol:vanzari' });
  J.deDiscutat(org, o.id, { de: 'om:ilinca' });
  const SD = require('../nucleu/sesiune-jurnal');
  const { sesiuneJurnal } = SD.incepe(org, {}, { de: 'om:ilinca' });
  SD.hotaraste(org, sesiuneJurnal.id, o.id, { urmare: 'task' }, { de: 'om:ilinca' });
  SD.incheie(org, sesiuneJurnal.id, {}, { de: 'om:ilinca' });
  // o închidere de ziua e nouă în dimineața de după; nevăzută, apoi intră în rândul adunat
  const maine = plus(AZI, 1);
  const d = D.dimineata(org, { om: 'luciana', zi: maine });
  assert.deepStrictEqual(d.deAflat.map((x) => [x.fel, x.felul, x.alegeri, x.din]), [['observatie-inchisa', 'de-aflat', ['am văzut'], maine]]);
  assert.match(d.deAflat[0].text, /^Observația ta „Pretul vine tarziu” s-a închis: Ilinca a făcut din ea un task, la sesiunea de Jurnal\.$/);
  assert.deepStrictEqual(D.dimineata(org, { om: 'luciana', zi: plus(AZI, 2) }).adunate.map((x) => x.n), [1]);
  assert.strictEqual(D.dimineata(org, { om: 'andreea', zi: maine }).deAflat.length, 0, 'Andreea n-a scris-o');
  // raportul 93: o lămurire care se termină cu punct nu lasă două puncte la capătul rândului
  const o2 = J.adauga(org, { text: 'Hârtia vine târziu.', subiect: 'hartia tarziu' }, { de: 'rol:vanzari' });
  const s2 = SD.incepe(org, {}, { de: 'om:ilinca' }).sesiuneJurnal;
  SD.hotaraste(org, s2.id, o2.id, { urmare: 'nimic', lamurire: 'Comandăm cu o săptămână înainte.' }, { de: 'om:ilinca' });
  const r2 = D.dimineata(org, { om: 'luciana', zi: maine }).deAflat.find((x) => x.observatie === o2.id);
  assert.strictEqual(r2.text, 'Observația ta „Hartia tarziu” s-a închis: Ilinca a închis-o fără urmare, la sesiunea de Jurnal: Comandăm cu o săptămână înainte.');

  // „de anunțat” din nota somnului: vorba Andreei n-a rămas, a rămas a responsabilului
  scrie(org, `memorie/somn/${AZI}.md`, `# Somnul din ${AZI}\n\n## organizatie · 01:10, lotul 1\n\n- **de anunțat** \`om:andreea\`: Luciana, care răspunde de lucrul acesta, a spus altceva decât tine: „Mostrele merg doar la cerere”.\n`);
  const a = D.dimineata(org, { om: 'andreea' });
  assert.deepStrictEqual(a.deAflat.map((x) => [x.fel, x.text]), [['de-anuntat', 'Luciana, care răspunde de lucrul acesta, a spus altceva decât tine: „Mostrele merg doar la cerere”.']]);
  // nevăzut, a doua zi e în rândul adunat, nu rând cu rând
  const dupa = D.dimineata(org, { om: 'andreea', zi: plus(AZI, 2) });
  assert.deepStrictEqual([dupa.deAflat.length, dupa.adunate.length, dupa.adunate[0].n], [0, 1, 1]);
  assert.strictEqual(dupa.adunate[0].text, 'Un lucru din Delta așteaptă un cuvânt de la tine, din zilele trecute');
});

test('scenariul 7 (§14): pagina trecută de termen e „veche”, iar proprietarul primește rândul; „E tot așa” reînnoiește termenul, ca verificare spusă de el', async () => {
  const { org } = radacina();
  pagina(org, 'clienti', { proprietar: 'rol:vanzari', verificat: '2026-01-10', note: [{ text: 'Lumina plătește facturile la 30 de zile.' }] });
  assert.strictEqual(K.veche(org, 'clienti', AZI), true);
  const v = await V.ruleaza(org, { cheama: model(), azi: AZI });
  assert.strictEqual(v.facuta, true);
  const c = v.constatari.find((x) => x.fel === 'pagina-veche');
  assert.deepStrictEqual([c.cheie, c.oameni, c.termen], [`${V.saptamana(AZI)}:pagina-veche:clienti`, ['luciana'], '2026-05-25']);
  assert.match(citeste(org, `memorie/somn/${AZI}.md`), new RegExp(`## Verificarea memoriei · săptămâna ${V.saptamana(AZI)} · \\d\\d:\\d\\d\\n[\\s\\S]*- \\*\\*constatare\\*\\* \`om:luciana\` pagina-veche: Pagina „Clienti” e veche\\.`));

  const d = D.dimineata(org, { om: 'luciana' });
  const [r] = deFel(d, 'pagina-veche');
  assert.deepStrictEqual([r.text, r.alegeri, r.pagina], ['Pagina „Clienti” e veche.', ['E tot așa', 'Nu mai e așa'], 'clienti']);
  assert.strictEqual(r.detaliu, 'Trebuia verificată până pe 2026-05-25. E a ta, prin rolul vanzari.');
  assert.strictEqual(D.dimineata(org, { om: 'ilinca' }).deInchis.length, 0, 'doar proprietarul');

  const rasp = D.raspunde(org, r.cheie, 'e tot asa', { om: 'luciana' });
  assert.match(rasp.facute[0].text, /^Pagina „Clienti” e verificată de tine azi; următoarea verificare, până pe \d{4}-\d{2}-\d{2}\.$/);
  assert.deepStrictEqual([K.antet(org, 'clienti').verificatLa, K.antet(org, 'clienti').verificatDe], [AZI, 'om:luciana']);
  assert.match(citeste(org, 'cunoastere/clienti.md'), new RegExp(`\\nverificat_la: ${AZI}\\nverificat_de: om:luciana\\n---`));
  assert.strictEqual(K.veche(org, 'clienti', AZI), false);
  assert.match(citeste(org, 'cunoastere/cuprins.md'), new RegExp(`verificată la ${AZI}\\n`));
  assert.strictEqual(randuri(D.dimineata(org, { om: 'luciana' })).length, 0, 'rândul s-a închis singur: pagina nu mai e veche');
  // o verificare în sursă (somnul) nu mai e vorba unui om
  K.reinnoieste(org, 'clienti', plus(AZI, 1));
  assert.strictEqual(K.antet(org, 'clienti').verificatDe, null);
});

test('fiecare fel de constatare, cu responsabilul ei; modelul doar numește, programul verifică; ce cere schimbarea regulamentului devine o observație, adunată pe subiect', async () => {
  const { org } = radacina();
  const zi = plus(AZI, 40);
  // regulamentul lung și o hotărâre mai nouă care spune altceva
  scrie(org, 'reguli.md', `${REGULI}${Array.from({ length: 30 }, (_, i) => `- Regula ${i}: ${'fiecare ofertă are prețul verificat la furnizor și acordul vânzărilor, '.repeat(2)}`).join('\n')}\n`);
  H.scrie(org, { data: '2026-11-20', titlu: 'Ofertele merg și în Word', om: 'luciana', numeOm: 'Luciana Pop', vorbe: 'ofertele pot merge și în Word', ceASchimbat: 'Ofertele se pot trimite și în Word.', conversatia: 'memorie/conversatii/2026/11/x.md' });
  const [hot] = H.lista(org);
  // două note care se contrazic, pe pagina Andreei; o notă de reverificat pe pagina vânzărilor; pagina Ilincăi
  const [a, b] = pagina(org, 'productie', { proprietar: 'om:andreea', verificat: zi, note: [{ text: 'Tiparul mare se face doar la Cluj.' }, { text: 'Tiparul mare se face și la București.' }] });
  const [rev] = pagina(org, 'furnizori', { proprietar: 'rol:vanzari', verificat: zi, note: [{ text: 'Antalis livrează hârtia în 2 zile lucrătoare.', deReverificat: true }] });
  pagina(org, 'clienti', { proprietar: 'om:ilinca', verificat: zi, note: [{ text: 'Lumina plătește facturile la 30 de zile.' }] });
  // o observație deschisă de peste 30 de zile; pornirea locului peste margine
  const veche = J.adauga(org, { text: 'Fișele de lucru se pierd între ture.', subiect: 'fisele se pierd' }, { de: 'om:luciana' });
  scrie(org, 'CLAUDE.md', '@AGENTS.md\n\n@reguli.md\n');
  scrie(org, 'AGENTS.md', `# Cum lucrezi\n\n${'Regula zilei, scrisă lung. '.repeat(500)}\n`);

  const m = model({
    contraziceri: [
      { intre: ['reguli.md', `${hot.id}.md`], motiv: 'regulamentul spune doar PDF, hotărârea și Word' },
      { intre: [b.nume, a.nume], motiv: 'doar la Cluj, față de și la București' },
      { intre: ['n-nuexista', a.nume], motiv: 'inventat' },
    ],
    formulari: [{ pagina: 'clienti', intrebari: ['Lumina plătește', 'garantia utilajelor vechi', 'lumina plateste'] }, { pagina: 'inexistenta', intrebari: ['x y', 'z w'] }],
  });
  const v = await V.ruleaza(org, { cheama: m, azi: zi });
  assert.strictEqual(m.apeluri.length, 1);
  const apel = m.apeluri[0];
  assert.deepStrictEqual([apel.fel, apel.clasa, apel.schema], ['verificare', 'ieftin', V.SCHEMA]);
  assert.match(apel.text, new RegExp(`## Hotărârile mai noi decât regulamentul\\n\\n- ${hot.id} \\(2026-11-20\\): Ofertele merg și în Word`));
  assert.match(apel.text, new RegExp(`- ${a.nume} \\(pagina „productie”\\): Tiparul mare se face doar la Cluj\\.`));
  assert.match(apel.text, /## Paginile cunoașterii\n\n- clienti: „Clienti”; de pe ea: Lumina plătește facturile la 30 de zile\./);
  const cui = Object.fromEntries(v.constatari.map((c) => [c.fel, c.oameni]));
  assert.deepStrictEqual(cui, {
    'regulament-si-hotarare': ['ilinca'], 'note-care-se-contrazic': ['andreea'], 'pagina-negasita': ['ilinca'], 'nota-de-reverificat': ['luciana'],
    'observatie-veche': ['ilinca'], 'regulament-lung': ['ilinca'], 'pornire-peste-margine': ['ilinca'],
  });
  assert.deepStrictEqual(v.constatari.find((c) => c.fel === 'pagina-negasita').formulari, ['garantia utilajelor vechi'], 'căutarea a rulat-o programul, fără diacritice; doar formularea ratată');
  assert.deepStrictEqual(v.constatari.find((c) => c.fel === 'note-care-se-contrazic').id, [a.nume, b.nume].sort().join('-'));
  assert.strictEqual(v.constatari.find((c) => c.fel === 'nota-de-reverificat').nota, rev.nume);
  assert.strictEqual(v.constatari.find((c) => c.fel === 'observatie-veche').observatie, veche.id);
  assert.match(v.constatari.find((c) => c.fel === 'pornire-peste-margine').text, /^Pornirea unei sesiuni are cam [\d.]+ de caractere, peste marginea de 16\.000\.$/);
  assert.match(citeste(org, `memorie/somn/${zi}.md`), /- nelăsat în seamă: contrazicerea „n-nuexista · n-[a-z0-9]+”: nu sunt două note din față/);

  // regulamentul: o singură observație pentru amândouă (adunată pe subiect), fără task
  const obs = J.lista(org).filter((o) => o.id !== veche.id);
  assert.strictEqual(obs.length, 1);
  assert.deepStrictEqual([obs[0].subiect, obs[0].de, obs[0].adaugari.length], ['verificarea memoriei: regulamentul', 'sistem', 1]);
  assert.deepStrictEqual(v.observatii, [obs[0].id]);
  assert.ok(!fs.existsSync(path.join(org, 'taskuri')), 'niciun task');
  assert.strictEqual(citeste(org, 'reguli.md').startsWith(REGULI), true, 'raportează, nu rescrie');

  // fiecare ajunge la omul lui, ca rând de dimineață: Ilinca are cinci, pe patru subiecte
  const d = D.dimineata(org, { om: 'ilinca', zi });
  assert.deepStrictEqual(d.deInchis.map((g) => [g.subiect, g.titlu, g.randuri.map((r) => r.fel)]), [
    ['regulamentul', 'Regulamentul', ['regulament-si-hotarare', 'regulament-lung']],
    ['pagina:clienti', 'Pagina „Clienti”', ['pagina-negasita']],
    ['observatii-vechi', 'Observațiile vechi', ['observatie-veche']],
    ['pornirea', 'Pornirea sesiunilor', ['pornire-peste-margine']],
  ]);
  assert.ok(randuri(d).every((r) => r.alegeri.length === 1 && r.alegeri[0] === 'am văzut'));
  assert.deepStrictEqual(deFel(D.dimineata(org, { om: 'andreea', zi }), 'note-care-se-contrazic').map((r) => r.note.length), [2]);
  assert.strictEqual(V.tineInca(org, v.constatari.find((c) => c.fel === 'note-care-se-contrazic'), zi), true);
});

test('adunarea pe subiect, rândul adunat al celor nehotărâte și închiderile la o notă de reverificat și la o pagină veche', async () => {
  const { org } = radacina();
  const [rev, alta] = pagina(org, 'furnizori', { proprietar: 'rol:vanzari', verificat: '2026-01-10', note: [{ text: 'Antalis livrează hârtia în 2 zile lucrătoare.', deReverificat: true }, { text: 'Hârtia groasă vine de la Arca.' }] });
  const [retrasa] = pagina(org, 'livrari', { proprietar: 'rol:vanzari', verificat: AZI, note: [{ text: 'Curierul trece la ora 16.', deReverificat: true }] });
  await V.ruleaza(org, { cheama: model(), azi: AZI });
  const d = D.dimineata(org, { om: 'luciana' });
  assert.deepStrictEqual(d.deInchis.map((g) => [g.titlu, g.randuri.map((r) => r.fel)]), [['Pagina „Clienti”'.replace('Clienti', 'Furnizori'), ['pagina-veche', 'nota-de-reverificat']], ['Pagina „Livrari”', ['nota-de-reverificat']]]);
  assert.match(D.text(d), /^Pagina „Furnizori” \(Delta\), de închis cu un cuvânt:\n- Pagina „Furnizori” e veche\. /);

  // ce n-a primit răspuns nu se repetă rând cu rând: a doua zi, un singur rând adunat
  const maine = D.dimineata(org, { om: 'luciana', zi: plus(AZI, 1) });
  assert.deepStrictEqual([maine.deInchis.length, maine.adunate.length, maine.adunate[0].n], [0, 1, 3]);
  assert.strictEqual(maine.adunate[0].text, '3 lucruri din Delta așteaptă un cuvânt de la tine, din zilele trecute');
  assert.match(D.text(maine), /^- 3 lucruri din Delta așteaptă un cuvânt de la tine, din zilele trecute\. Nu se mai arată rând cu rând: `delta:/);
  assert.deepStrictEqual(maine.adunate[0].chei, randuri(d).map((r) => r.cheie));

  // „E tot așa” la nota de reverificat: întărită, cu vorba Luciănei
  const cheie = (fel, nota) => randuri(d).find((r) => r.fel === fel && (!nota || r.nota === nota)).cheie;
  D.raspunde(org, cheie('nota-de-reverificat', rev.nume), 'E tot așa', { om: 'luciana' });
  const intarita = C.citesteParte(org, K.RADACINA, 'furnizori').note.find((x) => x.nume === rev.nume);
  assert.deepStrictEqual([intarita.deReverificat, intarita.intariri, intarita.alte], [false, 2, [`verificat de om:luciana ${AZI}`]]);
  // „Nu mai e așa” la nota de reverificat: retrasă, în istoricul cunoașterii
  const r2 = D.raspunde(org, cheie('nota-de-reverificat', retrasa.nume), '2', { om: 'luciana' });
  assert.match(r2.facute[0].text, /^Nota „Curierul trece la ora 16\.” e retrasă\. Ce e acum spui într-o discuție în Delta; somnul scrie faptul nou\.$/);
  assert.deepStrictEqual(C.citesteParte(org, K.RADACINA, 'livrari').note, []);
  assert.deepStrictEqual(C.citesteParte(org, K.RADACINA, `istoric/${AZI.slice(0, 4)}`).note.map((x) => [x.nume, x.alte]), [[retrasa.nume, [`retras ${AZI}`]]]);
  // „Nu mai e așa” la pagina veche: notele ei, de reverificat; pagina rămâne veche; se deschide o discuție
  const r3 = D.raspunde(org, cheie('pagina-veche'), 'Nu mai e așa', { om: 'luciana' });
  assert.match(r3.facute[0].text, /^Notele paginii „Furnizori” sunt acum „de reverificat”, iar pagina rămâne veche\. Se deschide o discuție în Delta, cu asistentul rolului vanzari: spui ce s-a schimbat; /);
  assert.deepStrictEqual(C.citesteParte(org, K.RADACINA, 'furnizori').note.map((x) => [x.nume, x.deReverificat]), [[rev.nume, true], [alta.nume, true]]);
  assert.strictEqual(K.veche(org, 'furnizori', AZI), true);
  assert.strictEqual(randuri(D.dimineata(org, { om: 'luciana' })).length, 0, 'toate trei, închise');
  assert.throws(() => D.raspunde(org, cheie('pagina-veche'), 'E tot așa', { om: 'luciana' }), (e) => e.cod === 'inexistent');
});

test('„am văzut”, una sau toate; alegerea greșită și cheia necunoscută se refuză cu motivul', async () => {
  const { org } = radacina();
  J.adauga(org, { text: 'Fișele de lucru se pierd între ture.', subiect: 'fisele se pierd' }, { de: 'om:luciana' });
  scrie(org, 'reguli.md', `${REGULI}${'- O regulă lungă, scrisă pe larg, pentru încercare. '.repeat(120)}\n`);
  const zi = plus(AZI, 31);
  await V.ruleaza(org, { cheama: null, azi: zi });
  const d = D.dimineata(org, { om: 'ilinca', zi });
  assert.deepStrictEqual(randuri(d).map((r) => r.fel).sort(), ['observatie-veche', 'regulament-lung']);
  const [r] = randuri(d);
  assert.throws(() => D.raspunde(org, r.cheie, 'E tot așa', { om: 'ilinca', zi }), (e) => e.cod === 'validare' && /alegi una din: 1\. „am văzut”/.test(e.message));
  assert.throws(() => D.raspunde(org, 'delta:nimic', 'am văzut', { om: 'ilinca', zi }), (e) => e.cod === 'inexistent');
  assert.throws(() => D.raspunde(org, 'toate', 'E tot așa', { om: 'ilinca', zi }), (e) => e.cod === 'validare');
  const t = D.raspunde(org, 'toate', 'am vazut', { om: 'ilinca', zi });
  assert.strictEqual(t.facute.length, 2);
  assert.strictEqual(randuri(D.dimineata(org, { om: 'ilinca', zi })).length, 0);
  assert.deepStrictEqual(Object.keys(D.citesteVazut(org, 'ilinca')).sort(), randuri(d).map((x) => x.cheieLocala).sort());
  // săptămâna următoare, ce se ține încă revine, ca rând nou (plus observația regulamentului, veche și ea acum)
  await V.ruleaza(org, { cheama: null, azi: plus(zi, 7) });
  assert.deepStrictEqual(randuri(D.dimineata(org, { om: 'ilinca', zi: plus(zi, 7) })).map((r) => r.fel).sort(), ['observatie-veche', 'observatie-veche', 'regulament-lung']);
});

test('verificarea rulată de două ori în aceeași săptămână nu face nimic; săptămâna următoare, da; fără nimic de verificat, nu pornește; somnul o vede scadentă', async () => {
  const { org, personal } = radacina();
  assert.strictEqual(V.deFacut(org, AZI), false, 'nimic de verificat: nici pagini, nici note, nici hotărâri');
  assert.strictEqual(require('../nucleu/somn-ritm').deLucru(org, { azi: AZI }).are, false);
  pagina(org, 'clienti', { proprietar: 'om:ilinca', note: [{ text: 'Lumina plătește facturile la 30 de zile.' }] });
  assert.strictEqual(V.deFacut(org, AZI), true);
  const r = require('../nucleu/somn-ritm').deLucru(org, { azi: AZI });
  assert.deepStrictEqual([r.are, r.verificare], [true, true], 'ceasul pornește somnul pentru verificare');
  assert.strictEqual(V.deFacut(personal, AZI), false, 'locul personal n-are verificarea organizației');

  const m = model({ formulari: [{ pagina: 'clienti', intrebari: ['lumina plateste', 'facturile luminii'] }] });
  assert.strictEqual((await V.ruleaza(org, { cheama: m, azi: AZI })).facuta, true);
  const semn = citeste(org, 'memorie/somn/verificare.json');
  const nota = citeste(org, `memorie/somn/${AZI}.md`);
  assert.strictEqual(JSON.parse(semn).saptamana, V.saptamana(AZI));
  const a2 = await V.ruleaza(org, { cheama: fara(), azi: AZI });
  assert.deepStrictEqual([a2.facuta, a2.motiv], [false, 'făcută deja săptămâna asta']);
  assert.deepStrictEqual(await V.dupaSomn(org, { cheama: fara(), azi: AZI }), { facuta: false });
  assert.deepStrictEqual([citeste(org, 'memorie/somn/verificare.json'), citeste(org, `memorie/somn/${AZI}.md`)], [semn, nota], 'nimic schimbat');
  assert.strictEqual(require('../nucleu/somn-ritm').deLucru(org, { azi: AZI }).verificare, false);
  assert.strictEqual(V.deFacut(org, plus(AZI, 7)), true, 'săptămâna următoare');
  // o verificare căzută nu pune semnul: se reia la somnul următor
  const cazut = async () => { throw new Error('limita'); };
  assert.deepStrictEqual(await V.dupaSomn(org, { cheama: cazut, azi: plus(AZI, 7) }), { facuta: false, eroare: 'limita' });
  assert.strictEqual(V.deFacut(org, plus(AZI, 7)), true);
});

test('omul fără procesul dimineții vede rândurile lui la prima sesiune a zilei în organizație, la „ale tale”, în marginea lor; a doua sesiune tace; din 10 dec., și cu procesul dimineții', async () => {
  const { org, personal } = radacina();
  fs.mkdirSync(path.join(org, '.git'), { recursive: true });
  pagina(org, 'clienti', { proprietar: 'rol:vanzari', verificat: '2026-01-10', note: [{ text: 'Lumina plătește facturile la 30 de zile.' }] });
  pagina(org, 'furnizori', { proprietar: 'rol:vanzari', verificat: '2026-01-10', note: [{ text: 'Antalis livrează hârtia în 2 zile.', deReverificat: true }] });
  for (let i = 0; i < 4; i++) pagina(org, `pagina-${i}`, { proprietar: 'rol:vanzari', verificat: '2026-01-10', note: [{ text: `Faptul ${i}, cu un text destul de lung ca să umple rândul de la pornire.` }] });
  await V.ruleaza(org, { cheama: model(), azi: AZI });
  const St = require('../nucleu/stare');
  const rows = D.laPornire(org, 'luciana');
  assert.strictEqual(rows.length, 7);
  const t = St.aleTale(org, 'luciana', { dimineata: D.randPornire(rows) });
  assert.match(t, /^founderOS: ale tale, Luciana Pop, întâi;[^\n]*\n- din memoria organizației, de închis cu un cuvânt \(7; `consolidare\.js raspunde <cheia> "<cuvântul>"`\): Pagina „Clienti” e veche\. \[E tot așa \/ Nu mai e așa: `delta:/);
  assert.match(t, /; și încă 3: `consolidare\.js dimineata`/);
  assert.ok(t.length <= MARGINI.aleTale, `„ale tale” are ${t.length} caractere`);
  assert.deepStrictEqual(D.laPornire(org, 'luciana'), [], 'a doua sesiune a zilei tace');
  assert.deepStrictEqual(D.laPornire(org, 'necunoscut'), [], 'cine nu e membru');
  // Ilinca are procesul dimineții în locul ei personal: din 10 dec. (§19, 128) pagina ei nu citește organizațiile, deci
  // rândurile vin tot aici, la prima sesiune a zilei în organizație
  scrie(personal, 'operational/procese/dimineata/proces.md', '---\nid: dimineata\nstare: activ\n---\n');
  pagina(org, 'interna', { proprietar: 'om:ilinca', verificat: '2026-01-10', note: [{ text: 'Cheile stau la Ilinca.' }] });
  fs.rmSync(path.join(org, 'memorie/somn/verificare.json'));
  await V.ruleaza(org, { cheama: model(), azi: AZI });
  assert.strictEqual(randuri(D.dimineata(org, { om: 'ilinca' })).length, 1);
  assert.strictEqual(D.laPornire(org, 'ilinca').length, 1);
  // într-o organizație cu un singur om, starea e toată a lui, dar rândurile de dimineață tot vin
  const unu = radacina({ oameni: [['luciana', 'Luciana Pop', 'admin']] });
  pagina(unu.org, 'clienti', { proprietar: 'om:luciana', verificat: '2026-01-10', note: [{ text: 'Lumina plătește la 30 de zile.' }] });
  await V.ruleaza(unu.org, { cheama: model(), azi: AZI });
  assert.match(St.aleTale(unu.org, 'luciana', { dimineata: D.randPornire(D.laPornire(unu.org, 'luciana')) }), /- din memoria organizației, de închis cu un cuvânt \(1; /);
  assert.strictEqual(St.aleTale(unu.org, 'luciana'), '', 'fără rânduri, nimic');
});

test('pe ceas: somnul fără nimic nou, dar cu verificarea făcută, e o rulare reușită, cu constatările în rezumat', () => {
  const { rezumatSomn } = require('../ceas');
  const baza = { loturi: { asezate: 0, ramase: 0, cazute: 0 }, nota: `memorie/somn/${AZI}.md` };
  assert.deepStrictEqual(rezumatSomn({ ...baza, nimic: true }, {}), { rezultat: 'sarita', rezumat: 'nimic nou' });
  assert.deepStrictEqual(rezumatSomn({ ...baza, nimic: true, verificare: { facuta: true, constatari: [{}, {}], nota: baza.nota } }, {}),
    { rezultat: 'reusita', rezumat: `Somnul locului: nimic nou; verificarea memoriei: 2 constatări; nota în ${baza.nota}` });
  assert.match(rezumatSomn({ ...baza, loturi: { asezate: 1, ramase: 0, cazute: 0 }, adaugate: 1, verificare: { facuta: true, constatari: [{}] } }, {}).rezumat, /^Somnul locului: 1 lot așezat; 1 adăugate; verificarea memoriei: o constatare; nota în /);
});

test('comenzile: `consolidare.js dimineata --om … --json` din locul personal, cu „Țin de”; `raspunde` închide în organizație', async () => {
  const { org, personal } = radacina();
  pagina(org, 'clienti', { proprietar: 'om:ilinca', verificat: '2026-01-10', note: [{ text: 'Lumina plătește facturile la 30 de zile.' }] });
  await V.ruleaza(org, { cheama: model(), azi: AZI });
  const cli = (...a) => execFileSync('node', [path.join(PROGRAM, 'consolidare.js'), ...a, '--loc', personal], { stdio: 'pipe' }).toString();
  const d = JSON.parse(cli('dimineata', '--om', 'ilinca', '--json'));
  assert.deepStrictEqual(Object.keys(d), ['om', 'zi', 'deLa', 'organizatii', 'deInchis', 'deAflat', 'adunate', 'tinDe', 'n']);
  assert.deepStrictEqual(d.organizatii, [{ id: 'delta', nume: 'Delta', membru: { id: 'ilinca', nume: 'Ilinca Marin' } }]);
  assert.deepStrictEqual(d.n, { deInchis: 1, deAflat: 0, adunate: 0, tinDe: 0 });
  assert.deepStrictEqual(d.tinDe, { organizatii: [], nehotarate: 0 }, '„Țin de” din locul personal al Ilincăi');
  assert.match(cli('dimineata'), /^Pagina „Clienti” \(Delta\), de închis cu un cuvânt:\n- Pagina „Clienti” e veche\. Trebuia verificată până pe 2026-05-25\. E a ta\.\n  Alegi: 1\. „E tot așa”, 2\. „Nu mai e așa” → `consolidare\.js raspunde delta:/);
  const [r] = d.deInchis[0].randuri;
  assert.match(cli('raspunde', r.cheie, 'E tot așa'), /^- Pagina „Clienti” e verificată de tine azi/);
  assert.strictEqual(cli('dimineata'), 'Nimic de închis și nimic de aflat din organizațiile tale.\n');
});

// Proba 92: constatările și observațiile le scrie somnul pe calculatorul administratorului; Luciana, pe calculatorul ei,
// le vede dimineața doar dacă clona ei e adusă la zi. `dimineata` aduce întâi organizațiile omului, fără salvare.
test('pe calculatorul altui om: `consolidare.js dimineata` aduce întâi organizațiile lui, ca rândul scris de somn la administrator să ajungă la el (proba 92)', async () => {
  const git = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, stdio: 'pipe' }).toString();
  // calculatorul Ilincăi: Delta, cu depozitul la distanță
  const { r: rad, org } = radacina();
  const gh = path.join(rad, 'delta.git');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', gh]);
  git(org, 'init', '-q', '-b', 'main'); git(org, 'add', '-A'); git(org, 'commit', '-q', '-m', 'Delta');
  git(org, 'remote', 'add', 'origin', gh); git(org, 'push', '-q', '-u', 'origin', 'main');
  // calculatorul Lucianei: locul ei personal și clona Deltei, adusă acum
  const luc = temp('fos-dimineata-luciana-');
  scrie(luc, 'personal/loc.yaml', 'id: personal\nnume: Luciana Pop\nfel: personal\nadmin_agenti: luciana\n');
  scrie(luc, 'personal/membri.yaml', 'membri:\n  - id: luciana\n    nume: Luciana Pop\n');
  fs.mkdirSync(path.join(luc, 'organizatii'), { recursive: true });
  const clona = path.join(luc, 'organizatii', 'delta');
  execFileSync('git', ['clone', '-q', gh, clona]);
  git(clona, 'config', 'user.name', 'Luciana Pop');
  git(clona, 'config', 'user.email', 'luciana@example.com');
  // noaptea, la Ilinca: somnul scrie o contrazicere despre meseria Vânzărilor, de care răspunde Luciana, și o trimite
  J.adauga(org, { text: 'Două vorbe despre pierderi.', subiect: 'vorbe diferite despre hartie', fel: 'problema', despre: 'rol:vanzari', vorbe: [{ om: 'andreea', text: 'pierderi 5%' }, { om: 'ilinca', text: 'pierderi 8%' }], alegeri: ['rămâne ce a spus Andreea', 'rămâne ce a spus Ilinca', somn.AMANDOUA] }, { de: 'sistem' });
  git(org, 'add', '-A'); git(org, 'commit', '-q', '-m', 'Somnul'); git(org, 'push', '-q');
  const cli = (...a) => JSON.parse(execFileSync('node', [path.join(PROGRAM, 'consolidare.js'), ...a, '--loc', path.join(luc, 'personal'), '--json'], { stdio: 'pipe' }).toString());
  const d = cli('dimineata', '--om', 'luciana');
  assert.strictEqual(d.n.deInchis, 1, 'rândul scris la Ilinca ajunge în dimineața Lucianei');
  assert.strictEqual(deFel(d, 'contrazicere')[0].vorbe.length, 2);
  assert.strictEqual(git(clona, 'status', '--porcelain'), '', 'fără salvare și fără nimic lăsat în urmă');
});

// Raportul 93 (punctul 2 al probei 92): fără procesul dimineții, asistentul personal întrebat „ce am de închis?” nu
// găsea nimic. La prima sesiune a zilei în locul personal, pornirea spune câte sunt și comanda; a doua sesiune tace.
test('în locul personal, prima sesiune a zilei spune într-un rând câte rânduri de dimineață are omul în organizațiile lui și comanda; a doua tace; fără rânduri, nimic (raportul 93)', async () => {
  const { contextDimineataPersonal } = require('../adaptoare/claude/hook');
  const { org, personal } = radacina();
  fs.mkdirSync(path.join(personal, '.git'), { recursive: true });
  pagina(org, 'clienti', { proprietar: 'om:ilinca', verificat: '2026-01-10', note: [{ text: 'Lumina plătește facturile la 30 de zile.' }] });
  await V.ruleaza(org, { cheama: model(), azi: AZI });
  const adusa = [];
  const r = D.laPornirePersonal(personal, 'ilinca', { adu: (l) => adusa.push(path.resolve(l)) });
  assert.deepStrictEqual(adusa, [path.resolve(org)], 'organizația se aduce întâi');
  assert.deepStrictEqual(r, { n: { deInchis: 1, deAflat: 0, adunate: 0, tinDe: 0 }, organizatii: ['Delta'] });
  assert.strictEqual(D.laPornirePersonal(personal, 'ilinca'), null, 'a doua sesiune a zilei tace');
  const t = D.randPornirePersonal(r);
  assert.strictEqual(t, 'founderOS: din memoria organizațiilor (Delta), omul are 1 de închis cu un cuvânt. Când le cere, i le arăți cu `consolidare.js dimineata`, cu alegerile, și închizi ce alege cu `consolidare.js raspunde <cheia> "<alegerea>"`.\n');
  assert.ok(t.length < 300);
  // prin pornire, o dată pe zi; în organizație, nimic de aici
  fs.rmSync(path.join(personal, '.git', 'founderos-dimineata.json'));
  assert.match(contextDimineataPersonal(personal, { om: 'ilinca', numeOm: 'Ilinca Marin' }), /^founderOS: din memoria organizațiilor \(Delta\), omul are 1 de închis/);
  assert.strictEqual(contextDimineataPersonal(personal, { om: 'ilinca', numeOm: 'Ilinca Marin' }), '');
  assert.strictEqual(contextDimineataPersonal(org, { om: 'ilinca', numeOm: 'Ilinca Marin' }), '');
  // fără rânduri: nimic
  const gol = radacina();
  fs.mkdirSync(path.join(gol.personal, '.git'), { recursive: true });
  assert.strictEqual(D.laPornirePersonal(gol.personal, 'ilinca'), null);
});
