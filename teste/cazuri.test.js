'use strict';
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const C = require('../nucleu/cazuri');
const T = require('../nucleu/taskuri');
const R = require('../nucleu/ceas');
const antet = require('../nucleu/antet');
const { frontmatter } = require('../nucleu/yaml');
const model = require('../nucleu/model');

const RADACINA = path.join(__dirname, '..');
process.env.FOUNDEROS_OM = 'liviu';
process.env.FOUNDEROS_CALCULATOR = 'desktop';
process.env.FOUNDEROS_CLAUDE_HOME = temp('fos-claude-gol-');

const MADALINA = { de: 'om:madalina', client: 'claude', sesiune: 'abc' };
const SISTEM = { de: 'sistem' };

function scrie(dir, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}

const activitate = (id, { titlu = id, rol = 'vanzari', fel = null, extra = '', pasi = [], procedura = '' } = {}) => `---\nid: ${id}\ntitlu: "${titlu}"\n${rol ? `rol: ${rol}\n` : ''}${fel ? `fel_de_lucru: ${fel}\n` : ''}${extra}---\n${pasi.length ? `\n## Pași\n\n${pasi.map((p) => `- ${p}`).join('\n')}\n` : ''}${procedura ? `\n## Procedura\n\n${procedura}\n` : ''}`;

// Rădăcina founderOS de probă: spațiul personal al lui Liviu (cu ceasul pe acest calculator) și organizația Yobi, cu
// procesul „Ofertare” din scenariul C al arhitecturii: calcul asistat, redactare autonomă, trimitere manuală, și
// subprocesul „negociere”, după trimitere. Rolul Vânzări e al Mădălinei; administratorul agenților e Liviu.
function radacina() {
  const r = temp('fos-cazuri-');
  const personal = path.join(r, 'personal');
  const yobi = path.join(r, 'organizatii', 'yobi');
  scrie(personal, {
    'loc.yaml': 'id: personal\nfel: personal\nadmin_agenti: liviu\ncalculator_ceas: desktop\n',
    'membri.yaml': 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n',
  });
  scrie(yobi, {
    'loc.yaml': 'id: yobi\nfel: organizatie\nadmin_agenti: liviu\n',
    'membri.yaml': 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n  - id: madalina\n    nume: Mădălina\n    nivel: membru\n',
    'roluri/vanzari/fisa.md': '---\nid: vanzari\ntitular: madalina\n---\n',
    'roluri/arhiva/fisa.md': '---\nid: arhiva\n---\n',
    'operational/procese/ofertare/proces.md': '---\nid: ofertare\ntitlu: "Ofertare"\nmacroproces: flux-de-valoare\nstare: activ\nrezultat: "oferta trimisă clientului"\ndeclansator:\n  fel: om\nactivitati: [calcul-pret, redactare, trimitere]\nsubprocese:\n  - { id: negociere, dupa: trimitere, cand: "clientul cere alt preț", activitati: [recalculare] }\n---\n',
    'operational/procese/ofertare/activitati/calcul-pret.md': activitate('calcul-pret', { titlu: 'Calculul prețului', fel: 'asistat', extra: 'intrare: "cererea clientului"\nrezultat: "prețul calculat"\ntermen_zile: 2\n', pasi: ['Ia costurile din tabel', 'Aplică adaosul'], procedura: 'Prețul se calculează din costuri și adaos.' }),
    'operational/procese/ofertare/activitati/redactare.md': activitate('redactare', { titlu: 'Redactarea ofertei', fel: 'autonom', extra: 'intrare: "prețul calculat"\nrezultat: "ciorna ofertei, în Drive"\nunelte_permise: [citeste-drive, scrie-drive]\n', pasi: ['Ia prețul din taskul precedent', 'Completează șablonul de ofertă'] }),
    'operational/procese/ofertare/activitati/trimitere.md': activitate('trimitere', { titlu: 'Trimiterea ofertei', fel: 'manual', pasi: ['Trimite oferta clientului'] }),
    'operational/procese/ofertare/activitati/recalculare.md': activitate('recalculare', { titlu: 'Recalcularea prețului' }),
  });
  for (const d of [personal, yobi]) execFileSync('git', ['init', '-q'], { cwd: d });
  return { r, personal, yobi };
}

const inchide = (loc, task, explicatie, A = MADALINA, subprocese) => {
  const t = T.gaseste(loc, task.id);
  const I = T.incheie(loc, t.id, { versiune: t.versiune, rezultat: 'reusita', explicatie }, A);
  return C.dupaInchidere(loc, I, subprocese ? { subprocese } : {}, A);
};

function ziPeste(n) {
  const d = new Date();
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

test('deschiderea: fișierul cazului în folderul anului, cu formatul din plan; taskul primei activități, cu pașii, termenul și procedura', () => {
  const { yobi } = radacina();
  const { caz, task } = C.deschide(yobi, { proces: 'ofertare', titlu: 'Ofertă client X: 20 de „bucăți”', context: 'Clientul vrea 20 de bucăți.\n\nA scris pe 10 nov.' }, MADALINA);
  assert.match(caz.id, /^ofertare-\d{8}-[a-z0-9]{8}$/);
  const an = caz.deschis_la.slice(0, 4);
  assert.strictEqual(caz.cale, `operational/cazuri/${an}/${caz.id}.md`);
  const { date, corp } = frontmatter(fs.readFileSync(path.join(yobi, caz.cale), 'utf8'));
  assert.deepStrictEqual(Object.keys(date), ['tip', 'id', 'proces', 'titlu', 'stare', 'declansator', 'deschis_de', 'deschis_la', 'inchis_la', 'rezultat', 'subprocese', 'taskuri']);
  assert.deepStrictEqual(date, {
    tip: 'caz', id: caz.id, proces: 'ofertare', titlu: 'Ofertă client X: 20 de „bucăți”', stare: 'deschis', declansator: 'om', deschis_de: 'om:madalina',
    deschis_la: caz.deschis_la, inchis_la: null, rezultat: null, subprocese: [], taskuri: [task.id],
  });
  assert.match(caz.deschis_la, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
  assert.strictEqual(corp.trim(), 'Clientul vrea 20 de bucăți.\n\nA scris pe 10 nov.');
  // taskul: asistat, deci la titularul rolului; pașii activității drept checklist; termenul din termen_zile
  assert.deepStrictEqual([task.titlu, task.responsabil, task.caz, task.activitate, task.creare, task.termen, task.creataDe],
    ['Calculul prețului: Ofertă client X: 20 de „bucăți”', 'om:madalina', caz.id, 'calcul-pret', `caz:${caz.id}/calcul-pret`, ziPeste(2), 'om:madalina']);
  assert.deepStrictEqual(task.pasi.map((p) => [p.text, p.gata]), [['Ia costurile din tabel', false], ['Aplică adaosul', false]]);
  assert.match(task.descriere, /Intrare: cererea clientului/);
  assert.match(task.descriere, /Rezultat așteptat: prețul calculat/);
  assert.match(task.descriere, /Procedura: operational\/procese\/ofertare\/activitati\/calcul-pret\.md/);
  assert.doesNotMatch(task.descriere, /taskului dinainte/, 'prima activitate nu are un task înaintea ei');
  assert.deepStrictEqual(C.toate(yobi).map((x) => x.id), [caz.id]);
  assert.deepStrictEqual(C.gaseste(yobi, caz.id).context, 'Clientul vrea 20 de bucăți.\n\nA scris pe 10 nov.');
  assert.throws(() => C.gaseste(yobi, 'ofertare-20260101-aaaaaaaa'), (e) => e.cod === 'lipsa');
});

test('cine primește taskul: rolul la autonom; titularul la manual și asistat; fără titular, omul care a deschis cazul, altfel administratorul agenților', () => {
  const { yobi } = radacina();
  scrie(yobi, {
    'operational/procese/arhivare/proces.md': '---\nid: arhivare\ntitlu: "Arhivare"\ndeclansator:\n  fel: om\nactivitati: [strangere, indosariere, predare]\n---\n',
    // rolul „arhiva” nu are titular; fără fel_de_lucru, activitatea e asistată
    'operational/procese/arhivare/activitati/strangere.md': activitate('strangere', { titlu: 'Strângerea', rol: 'arhiva' }),
    'operational/procese/arhivare/activitati/indosariere.md': activitate('indosariere', { titlu: 'Îndosarierea', rol: 'arhiva', fel: 'autonom' }),
    'operational/procese/arhivare/activitati/predare.md': activitate('predare', { titlu: 'Predarea', rol: 'vanzari', fel: 'manual' }),
  });
  const a = C.deschide(yobi, { proces: 'arhivare', titlu: 'Arhiva pe 2025' }, { de: 'om:liviu' });
  assert.strictEqual(a.task.responsabil, 'om:liviu', 'fără titular: cine a deschis cazul');
  const doi = inchide(yobi, a.task, 'strânse', { de: 'om:liviu' }).urmator;
  assert.strictEqual(doi.responsabil, 'rol:arhiva', 'autonom: rolul');
  const trei = inchide(yobi, doi, 'îndosariate', SISTEM).urmator;
  assert.strictEqual(trei.responsabil, 'om:madalina', 'manual: titularul rolului');
  const b = C.deschide(yobi, { proces: 'arhivare', titlu: 'Arhiva pe 2026', id: 'arhivare-2026-11-11', declansator: 'timp' }, SISTEM);
  assert.deepStrictEqual([b.caz.deschis_de, b.task.responsabil], ['sistem', 'om:liviu'], 'deschis de sistem, fără titular: administratorul agenților, nu rolul (un task manual al unui rol nu-l ia nimeni)');
  const c = C.deschide(yobi, { proces: 'arhivare', titlu: 'Arhiva veche' }, { de: 'rol:arhiva' });
  assert.strictEqual(c.task.responsabil, 'om:liviu', 'deschis de un rol: tot administratorul agenților');
  assert.strictEqual(C.deschide(yobi, { proces: 'arhivare', titlu: 'Arhiva Anei' }, { de: 'asistent:ana' }).task.responsabil, 'om:ana', 'deschis de asistentul personal unui om: omul');
  assert.throws(() => C.deschide(yobi, { proces: 'arhivare', titlu: 'X' }, { de: 'cineva' }), (e) => e.cod === 'validare');
});

test('mai mulți titulari pe un rol (hotărârea lui Liviu, 17 nov.): taskul merge la titularul care a deschis cazul; altfel la primul', () => {
  const { yobi } = radacina();
  const M = require('../nucleu/model');
  scrie(yobi, {
    'membri.yaml': 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n  - id: madalina\n    nume: Mădălina\n    nivel: membru\n  - id: andreea\n    nume: Andreea\n  - id: cristina\n    nume: Cristina\n',
    // formatul cu o listă; cel cu unul singur (vanzari) rămâne valabil
    'roluri/cont/fisa.md': '---\nid: cont\nfunctie: "Manager de cont"\ntitular: [andreea, cristina]\n---\n',
    'operational/procese/contractare/proces.md': '---\nid: contractare\ntitlu: "Contractare"\ndeclansator:\n  fel: om\nactivitati: [cerere, oferta]\n---\n',
    'operational/procese/contractare/activitati/cerere.md': activitate('cerere', { titlu: 'Cererea', rol: 'cont', fel: 'asistat' }),
    'operational/procese/contractare/activitati/oferta.md': activitate('oferta', { titlu: 'Oferta', rol: 'cont', fel: 'manual' }),
  });
  assert.deepStrictEqual([M.titulari(yobi, 'cont'), M.titular(yobi, 'cont'), M.titulari(yobi, 'vanzari'), M.titulari(yobi, 'arhiva')], [['andreea', 'cristina'], 'andreea', ['madalina'], []]);
  // deschis de Cristina, titulară: la ea, și taskul următor al aceluiași rol
  const cr = C.deschide(yobi, { proces: 'contractare', titlu: 'Client de la Cristina' }, { de: 'om:cristina' });
  assert.strictEqual(cr.task.responsabil, 'om:cristina');
  assert.strictEqual(inchide(yobi, cr.task, 'cerere primită', { de: 'om:cristina' }).urmator.responsabil, 'om:cristina');
  // deschis de Andreea: la ea; deschis de cineva care nu e titular (Liviu) sau de sistem: la primul titular
  assert.strictEqual(C.deschide(yobi, { proces: 'contractare', titlu: 'Client de la Andreea' }, { de: 'om:andreea' }).task.responsabil, 'om:andreea');
  assert.strictEqual(C.deschide(yobi, { proces: 'contractare', titlu: 'Client de la Liviu' }, { de: 'om:liviu' }).task.responsabil, 'om:andreea');
  assert.strictEqual(C.deschide(yobi, { proces: 'contractare', titlu: 'Client din quiz', id: 'contractare-2026-11-17', declansator: 'timp' }, SISTEM).task.responsabil, 'om:andreea');
  // model.js verifica: un titular din listă care nu e în membri.yaml se spune
  assert.deepStrictEqual(M.verifica(yobi).filter((x) => /titularul/.test(x)), []);
  scrie(yobi, { 'roluri/cont/fisa.md': '---\nid: cont\ntitular: [andreea, ioana]\n---\n' });
  assert.deepStrictEqual(M.verifica(yobi).filter((x) => /titularul/.test(x)), ['roluri/cont/fisa.md: titularul „ioana” nu e un om al locului (membri.yaml)']);
});

test('scenariul C: un caz cu trei activități, asistată, autonomă și manuală, dus cap-coadă prin task.js incheie și prin ceas', () => {
  const { personal, yobi } = radacina();
  const comanda = (script, om, ...args) => JSON.parse(execFileSync('node', [path.join(RADACINA, script), ...args, '--loc', yobi], { env: { ...process.env, FOUNDEROS_OM: om } }).toString());
  const ACUM = new Date(2026, 10, 12, 10, 0);
  // Mădălina deschide cazul; calculul prețului e asistat, deci taskul apare la ea
  const d = comanda('caz.js', 'madalina', 'deschide', 'ofertare', JSON.stringify({ titlu: 'Ofertă client X', context: 'Clientul vrea 20 de bucăți.' }));
  assert.deepStrictEqual([d.caz.stare, d.caz.deschis_de, d.task.activitate, d.task.responsabil], ['deschis', 'om:madalina', 'calcul-pret', 'om:madalina']);
  assert.strictEqual(R.scadente(personal, { acum: ACUM }).rulari.length, 0, 'nimic pentru ceas cât lucrează omul');
  // îl face cu agentul rolului și îl încheie din chat: task.js incheie dă ștafeta mai departe
  const unu = comanda('task.js', 'madalina', 'incheie', d.task.id, JSON.stringify({ versiune: d.task.versiune, rezultat: 'reusita', explicatie: 'prețul: 1.200 lei, cu transport' }));
  assert.deepStrictEqual([unu.stare, unu.cazInchis, unu.urmator.activitate, unu.urmator.responsabil, unu.urmator.titlu], ['incheiata', false, 'redactare', 'rol:vanzari', 'Redactarea ofertei: Ofertă client X']);
  assert.match(unu.urmator.descriere, /Rezultatul taskului dinainte \(„Calculul prețului: Ofertă client X”, t-\d{8}-[a-z0-9]{8}\): prețul: 1\.200 lei, cu transport/);
  assert.deepStrictEqual(unu.urmator.pasi.map((p) => p.text), ['Ia prețul din taskul precedent', 'Completează șablonul de ofertă']);
  // redactarea e autonomă: la bătaia următoare, ceasul gazdei (Liviu, administratorul agenților) pornește agentul
  const doi = unu.urmator;
  const s = R.scadente(personal, { acum: ACUM });
  assert.deepStrictEqual(s.rulari.map((x) => x.ref), [`yobi/ofertare#${doi.id}`]);
  const l = R.incepe(yobi, 'ofertare', { acum: ACUM, program: RADACINA, task: doi.id });
  assert.deepStrictEqual(l.unelte, ['citeste-drive', 'scrie-drive']);
  for (const p of doi.pasi) T.bifeaza(yobi, doi.id, { versiune: T.gaseste(yobi, doi.id).versiune, pas: p.id }, { de: 'rol:vanzari' });
  const r = R.incheie(yobi, 'ofertare', { rezultat: 'reusita', rezumat: 'ciorna ofertei e în Drive, în folderul clientului', acum: ACUM, task: doi.id });
  assert.deepStrictEqual([r.rezultat, r.cazInchis], ['reusita', false]);
  // trimiterea e manuală: taskul apare la Mădălina, cu rezultatul redactării
  const trei = T.gaseste(yobi, r.urmator);
  assert.deepStrictEqual([trei.activitate, trei.responsabil, trei.stare], ['trimitere', 'om:madalina', 'de_facut']);
  assert.match(trei.descriere, /ciorna ofertei e în Drive, în folderul clientului/);
  assert.strictEqual(R.scadente(personal, { acum: ACUM }).rulari.length, 0);
  const arata = comanda('caz.js', 'madalina', 'arata', d.caz.id);
  // materialele cazului, lângă el (§7): sesiunea află din comandă unde scrie ce produce pentru caz
  assert.strictEqual(arata.materiale, `operational/cazuri/${d.caz.id.slice(9, 13)}/${d.caz.id}/`);
  assert.strictEqual(comanda('caz.js', 'madalina', 'lista')[0].materiale, arata.materiale);
  assert.match(require('../adaptoare/claude/hook').CONTEXT, /Ce produci pentru un caz \(o ciornă, un document\) e un fișier în materialele lui \(`caz\.js arata`\); în răspuns spui ce e și unde\./, 'sesiunea află la pornire unde scrie ce produce pentru caz');
  assert.deepStrictEqual(arata.taskuri.map((x) => [x.activitate, x.stare, x.responsabil]), [['calcul-pret', 'incheiata', 'om:madalina'], ['redactare', 'incheiata', 'rol:vanzari'], ['trimitere', 'de_facut', 'om:madalina']]);
  assert.deepStrictEqual(comanda('caz.js', 'madalina', 'lista').map((x) => [x.id, x.taskuri_deschise.map((y) => y.activitate)]), [[d.caz.id, ['trimitere']]]);
  // ea trimite oferta și încheie taskul: după ultima activitate, cazul se închide cu rezultatul ei
  const gata = comanda('task.js', 'madalina', 'incheie', trei.id, JSON.stringify({ versiune: trei.versiune, rezultat: 'reusita', explicatie: 'oferta a plecat la client' }));
  assert.deepStrictEqual([gata.urmator, gata.cazInchis], [null, true]);
  const caz = C.gaseste(yobi, d.caz.id);
  assert.deepStrictEqual([caz.stare, caz.rezultat, caz.taskuri, caz.subprocese], ['inchis', 'oferta a plecat la client', [d.task.id, doi.id, trei.id], []]);
  assert.match(caz.inchis_la, /^\d{4}-\d{2}-\d{2}T/);
  assert.deepStrictEqual(comanda('caz.js', 'madalina', 'lista'), []);
  assert.deepStrictEqual(comanda('caz.js', 'madalina', 'lista', '--toate').map((x) => x.stare), ['inchis']);
  assert.strictEqual(T.toate(yobi).length, 3, 'trei activități, trei taskuri, niciunul în plus');
});

test('subprocesul: aplicat, urmează activitățile lui, apoi ordinea principală; sărit, nu lasă nicio urmă; programul nu evaluează condiții', () => {
  const { yobi } = radacina();
  scrie(yobi, {
    'operational/procese/reclamatie/proces.md': '---\nid: reclamatie\ntitlu: "Reclamație"\ndeclansator:\n  fel: om\nactivitati: [primire, raspuns, inchidere]\nsubprocese:\n  - { id: expertiza, dupa: primire, cand: "produsul trebuie văzut", activitati: [programare, constatare] }\n---\n',
    ...Object.fromEntries(['primire', 'raspuns', 'inchidere', 'programare', 'constatare'].map((a) => [`operational/procese/reclamatie/activitati/${a}.md`, activitate(a, { titlu: `Pasul ${a}` })])),
  });
  // sărit: nimeni nu-l cere, deci după primire urmează răspunsul
  const sarit = C.deschide(yobi, { proces: 'reclamatie', titlu: 'Reclamația 1' }, MADALINA);
  assert.strictEqual(inchide(yobi, sarit.task, 'primită').urmator.activitate, 'raspuns');
  assert.deepStrictEqual(C.gaseste(yobi, sarit.caz.id).subprocese, []);
  // aplicat: cine închide taskul dinaintea lui spune că se aplică
  const { caz, task } = C.deschide(yobi, { proces: 'reclamatie', titlu: 'Reclamația 2' }, MADALINA);
  const ordine = [];
  let urm = inchide(yobi, task, 'primită; produsul trebuie văzut', MADALINA, ['expertiza']).urmator;
  assert.deepStrictEqual(C.gaseste(yobi, caz.id).subprocese, ['expertiza'], 'cazul ține minte subprocesul aplicat');
  while (urm) {
    ordine.push(urm.activitate);
    urm = inchide(yobi, urm, `gata: ${urm.activitate}`).urmator;
  }
  assert.deepStrictEqual(ordine, ['programare', 'constatare', 'raspuns', 'inchidere']);
  const inchis = C.gaseste(yobi, caz.id);
  assert.deepStrictEqual([inchis.stare, inchis.rezultat, inchis.taskuri.length], ['inchis', 'gata: inchidere', 5]);
  // la întoarcerea în ordinea principală, taskul primește rezultatul ultimei activități a subprocesului
  assert.match(T.toate(yobi).find((x) => x.caz === caz.id && x.activitate === 'raspuns').descriere, /gata: constatare/);
  // un subproces după ultima activitate principală: după el, cazul se închide
  const of = C.deschide(yobi, { proces: 'ofertare', titlu: 'Ofertă cu negociere' }, MADALINA);
  const t2 = inchide(yobi, of.task, 'preț').urmator;
  const t3 = inchide(yobi, t2, 'ciornă', SISTEM).urmator;
  const neg = inchide(yobi, t3, 'trimisă; clientul cere alt preț', MADALINA, ['negociere']);
  assert.deepStrictEqual([neg.urmator.activitate, neg.cazInchis], ['recalculare', false]);
  assert.deepStrictEqual(inchide(yobi, neg.urmator, 'preț nou acceptat'), { urmator: null, cazInchis: true });
  // un subproces necunoscut sau care nu urmează după această activitate e o eroare de validare
  const rau = C.deschide(yobi, { proces: 'reclamatie', titlu: 'Reclamația 3' }, MADALINA);
  const I = T.incheie(yobi, rau.task.id, { versiune: rau.task.versiune, rezultat: 'reusita', explicatie: 'primită' }, MADALINA);
  assert.throws(() => C.dupaInchidere(yobi, I, { subprocese: ['inventat'] }, MADALINA), (e) => e.cod === 'validare' && /nu are subprocesul „inventat”/.test(e.message));
  const rasp = C.dupaInchidere(yobi, I, {}, MADALINA).urmator;
  const I2 = T.incheie(yobi, rasp.id, { versiune: rasp.versiune, rezultat: 'reusita', explicatie: 'răspuns' }, MADALINA);
  assert.throws(() => C.dupaInchidere(yobi, I2, { subprocese: ['expertiza'] }, MADALINA), (e) => e.cod === 'validare' && /urmează după activitatea „primire”, nu după „raspuns”/.test(e.message));
  assert.strictEqual(T.toate(yobi).filter((x) => x.caz === rau.caz.id).length, 2, 'cererea greșită n-a creat nimic');
});

test('subprocesul prin task.js incheie: "subprocese" în JSON', () => {
  const { yobi } = radacina();
  const task = (...args) => JSON.parse(execFileSync('node', [path.join(RADACINA, 'task.js'), ...args, '--loc', yobi], { env: { ...process.env, FOUNDEROS_OM: 'madalina' } }).toString());
  const { caz, task: t1 } = C.deschide(yobi, { proces: 'ofertare', titlu: 'Ofertă Y' }, MADALINA);
  const t2 = inchide(yobi, t1, 'preț').urmator;
  const t3 = inchide(yobi, t2, 'ciornă', SISTEM).urmator;
  const r = task('incheie', t3.id, JSON.stringify({ versiune: t3.versiune, rezultat: 'reusita', explicatie: 'trimisă; clientul cere alt preț', subprocese: ['negociere'] }));
  assert.deepStrictEqual([r.urmator.activitate, r.cazInchis], ['recalculare', false]);
  assert.deepStrictEqual(C.gaseste(yobi, caz.id).subprocese, ['negociere']);
  // aceeași încheiere, reluată fără „subprocese”: cazul îl ține minte, deci același rezultat
  const iar = task('incheie', t3.id, JSON.stringify({ versiune: r.versiune, rezultat: 'reusita', explicatie: 'trimisă; clientul cere alt preț' }));
  assert.deepStrictEqual([iar.urmator.id, iar.cazInchis], [r.urmator.id, false]);
  // o încheiere fără succes nu trece prin ștafetă
  const n = task('incheie', r.urmator.id, JSON.stringify({ versiune: r.urmator.versiune, rezultat: 'nereusita', explicatie: 'clientul a renunțat' }));
  assert.ok(!('urmator' in n) && !('cazInchis' in n));
  assert.strictEqual(C.gaseste(yobi, caz.id).stare, 'deschis');
});

// Diagrama procesului (17 nov.): o decizie a clientului după trimitere, cu trei ieșiri; sfârșitul cu rezultat trimite la
// „Facturare”, care e tot în baza.
function cuDecizie(yobi) {
  scrie(yobi, {
    'operational/procese/ofertare/proces.md': '---\nid: ofertare\ntitlu: "Ofertare"\nrezultat: "oferta acceptată"\ndeclansator:\n  fel: om\nactivitati: [calcul-pret, trimitere]\ndin_afara: [{ id: client, titlu: "Clientul" }]\nsfarsituri:\n  - { id: acceptata, titlu: "Ofertă acceptată", fel: rezultat, proces: facturare }\n  - { id: pierdut, titlu: "Client pierdut", fel: fara-rezultat }\nsubprocese:\n  - { id: negociere, responsabil: vanzari, cand: "clientul cere alt preț", activitati: [recalculare], apoi: trimitere }\n---\n',
    'operational/procese/ofertare/activitati/trimitere.md': activitate('trimitere', { titlu: 'Trimiterea ofertei', fel: 'manual', extra: 'asteapta: client\ndecizie:\n  intrebare: "Ce răspunde clientul?"\n  ia: client\n  iesiri:\n    - { eticheta: "acceptă", duce: mai-departe }\n    - { eticheta: "alt preț", duce: "subproces:negociere" }\n    - { eticheta: "nu acceptă", duce: "sfarsit:pierdut" }\n' }),
    'operational/procese/facturare/proces.md': '---\nid: facturare\ntitlu: "Facturare"\nactivitati: [emitere]\n---\n',
    'operational/procese/facturare/activitati/emitere.md': activitate('emitere', { titlu: 'Emiterea facturii', fel: 'manual' }),
  });
  return yobi;
}

test('decizia: cine închide alege ieșirea; un sfârșit fără rezultat închide cazul; „mai departe” duce la sfârșitul cu rezultat și la procesul următor (17 nov.)', () => {
  const yobi = cuDecizie(radacina().yobi);
  // la eroare, task.js iese cu alt cod decât 0, dar tot cu JSON-ul erorii
  const task = (...args) => { try { return JSON.parse(execFileSync('node', [path.join(RADACINA, 'task.js'), ...args, '--loc', yobi], { env: { ...process.env, FOUNDEROS_OM: 'madalina' } }).toString()); } catch (e) { return JSON.parse(String(e.stdout)); } };
  const pana = (titlu) => { const { caz, task: t1 } = C.deschide(yobi, { proces: 'ofertare', titlu }, MADALINA); return { caz, t: inchide(yobi, t1, 'preț').urmator }; };
  // fără ieșire: refuzul vine înainte, taskul rămâne deschis
  const { caz: c1, t } = pana('Ofertă A');
  const fara = task('incheie', t.id, JSON.stringify({ versiune: t.versiune, rezultat: 'reusita' }));
  assert.strictEqual(fara.eroare, 'validare');
  assert.match(fara.mesaj, /Ce răspunde clientul\? Alege ieșirea .*„acceptă”, „alt preț”, „nu acceptă”/);
  assert.strictEqual(T.gaseste(yobi, t.id).stare, 'de_facut');
  // „nu acceptă”: cazul se închide la sfârșitul „Client pierdut”, cu explicația
  const r = task('incheie', t.id, JSON.stringify({ versiune: t.versiune, rezultat: 'reusita', iesire: 'nu acceptă', explicatie: 'prețul' }));
  assert.deepStrictEqual([r.urmator, r.cazInchis, C.gaseste(yobi, c1.id).rezultat, C.gaseste(yobi, c1.id).sfarsit], [null, true, 'Client pierdut: prețul', 'pierdut']);
  // „alt preț”: subprocesul, apoi întoarcerea la trimitere
  const { t: t2 } = pana('Ofertă B');
  const s = task('incheie', t2.id, JSON.stringify({ versiune: t2.versiune, rezultat: 'reusita', iesire: 'alt preț' }));
  assert.strictEqual(s.urmator.activitate, 'recalculare');
  assert.strictEqual(inchide(yobi, s.urmator, 'preț nou').urmator.activitate, 'trimitere');
  // „acceptă”: ultima activitate; sfârșitul cu rezultat trimite cazul la „Facturare”, o singură dată
  const { caz: c3, t: t3 } = pana('Ofertă C');
  const ok = task('incheie', t3.id, JSON.stringify({ versiune: t3.versiune, rezultat: 'reusita', iesire: 'acceptă', explicatie: 'semnat' }));
  assert.deepStrictEqual([ok.cazInchis, ok.cazNou.proces, ok.cazNou.din_caz], [true, 'facturare', c3.id]);
  assert.deepStrictEqual([C.gaseste(yobi, c3.id).sfarsit, C.gaseste(yobi, c3.id).trimis_in], ['acceptata', ok.cazNou.id]);
  const iar = C.dupaInchidere(yobi, T.gaseste(yobi, t3.id), { iesire: 'acceptă' }, MADALINA);
  assert.strictEqual(iar.cazNou.id, ok.cazNou.id);
  assert.strictEqual(C.toate(yobi).filter((x) => x.proces === 'facturare').length, 1);
  // drumul ceasului (fără ieșire aleasă): cazul rămâne pe loc, hotărăște omul
  const { caz: c4, t: t4 } = pana('Ofertă D');
  const I = T.incheie(yobi, t4.id, { versiune: t4.versiune, rezultat: 'reusita', explicatie: 'gata' }, MADALINA);
  assert.deepStrictEqual(C.dupaInchidere(yobi, I, {}, SISTEM), { urmator: null, cazInchis: false });
  assert.strictEqual(C.gaseste(yobi, c4.id).stare, 'deschis');
});

// §19, 157 (decizie după decizie, 20 dec.): „Ce răspunde clientul?”, iar la „acceptă”, „Plătește avans?”; cine închide
// taskul alege drumul întreg („acceptă › nu”), ca o ieșire oarecare.
test('S279: decizie după decizie: se alege drumul întreg; ieșirea de la capăt duce cazul; o ieșire de la jumătate e refuzată', () => {
  const yobi = cuDecizie(radacina().yobi);
  scrie(yobi, {
    'operational/procese/ofertare/proces.md': '---\nid: ofertare\ntitlu: "Ofertare"\nrezultat: "oferta acceptată"\ndeclansator:\n  fel: om\nactivitati: [calcul-pret, trimitere]\ndin_afara: [{ id: client, titlu: "Clientul" }]\nsfarsituri:\n  - { id: acceptata, titlu: "Ofertă acceptată", fel: rezultat, proces: facturare }\n  - { id: pierdut, titlu: "Client pierdut", fel: fara-rezultat }\nsubprocese:\n  - { id: negociere, responsabil: vanzari, cand: "clientul cere alt preț", activitati: [recalculare], apoi: trimitere }\n  - { id: avans, responsabil: vanzari, cand: "fără avans", activitati: [garantie] }\n---\n',
    'operational/procese/ofertare/activitati/garantie.md': activitate('garantie', { titlu: 'Cererea garanției', fel: 'manual' }),
    'operational/procese/ofertare/activitati/trimitere.md': activitate('trimitere', { titlu: 'Trimiterea ofertei', fel: 'manual', extra: 'asteapta: client\ndecizie:\n  intrebare: "Ce răspunde clientul?"\n  ia: client\n  iesiri:\n    - eticheta: "acceptă"\n      decizie:\n        intrebare: "Plătește avans?"\n        iesiri:\n          - { eticheta: "da", duce: mai-departe }\n          - { eticheta: "nu", duce: "subproces:avans" }\n    - { eticheta: "alt preț", duce: "subproces:negociere" }\n    - { eticheta: "nu acceptă", duce: "sfarsit:pierdut" }\n' }),
  });
  assert.deepStrictEqual(model.verifica(yobi).filter((x) => /trimitere|garantie|avans/.test(x)), []);
  const p = model.proces(yobi, 'ofertare');
  const a = model.activitate(yobi, 'ofertare', 'trimitere');
  assert.deepStrictEqual(model.iesiriFinale(a.decizie).map((e) => [e.eticheta, e.duce.fel]), [['acceptă › da', 'mai-departe'], ['acceptă › nu', 'subproces'], ['alt preț', 'subproces'], ['nu acceptă', 'sfarsit']]);
  assert.deepStrictEqual(model.goluri(yobi, p).filter((g) => g.parte === 'decizie'), []);
  const task = (...args) => { try { return JSON.parse(execFileSync('node', [path.join(RADACINA, 'task.js'), ...args, '--loc', yobi], { env: { ...process.env, FOUNDEROS_OM: 'madalina' } }).toString()); } catch (e) { return JSON.parse(String(e.stdout)); } };
  const pana = (titlu) => { const { caz, task: t1 } = C.deschide(yobi, { proces: 'ofertare', titlu }, MADALINA); return { caz, t: inchide(yobi, t1, 'preț').urmator }; };
  const { t } = pana('Ofertă A');
  const fara = task('incheie', t.id, JSON.stringify({ versiune: t.versiune, rezultat: 'reusita' }));
  assert.match(fara.mesaj, /decizii, una după alta: Ce răspunde clientul\? Plătește avans\? Alege ieșirea .*„acceptă › da”, „acceptă › nu”, „alt preț”, „nu acceptă”/);
  // o ieșire de la jumătate nu duce nicăieri: refuzată
  assert.strictEqual(task('incheie', t.id, JSON.stringify({ versiune: t.versiune, rezultat: 'reusita', iesire: 'acceptă' })).eroare, 'validare');
  // „acceptă › nu” (scris și cu „>”): subprocesul avansului
  const s = task('incheie', t.id, JSON.stringify({ versiune: t.versiune, rezultat: 'reusita', iesire: 'acceptă > nu' }));
  assert.strictEqual(s.urmator.activitate, 'garantie');
  // „acceptă › da”: mai departe, la sfârșitul cu rezultat
  const { caz: c2, t: t2 } = pana('Ofertă B');
  const ok = task('incheie', t2.id, JSON.stringify({ versiune: t2.versiune, rezultat: 'reusita', iesire: 'acceptă › da' }));
  assert.deepStrictEqual([ok.cazInchis, C.gaseste(yobi, c2.id).sfarsit], [true, 'acceptata']);
  // regula rombului: două întrebări într-un romb sunt „de lămurit”
  scrie(yobi, { 'operational/procese/ofertare/activitati/calcul-pret.md': activitate('calcul-pret', { titlu: 'Calculul prețului', fel: 'manual', extra: 'decizie:\n  intrebare: "E client nou? Are datorii?"\n  iesiri:\n    - { eticheta: "da", duce: mai-departe }\n    - { eticheta: "nu", duce: "sfarsit:pierdut" }\n' }) });
  assert.match(model.goluri(yobi, model.proces(yobi, 'ofertare')).map((g) => g.intrebare).join('\n'), /pune două întrebări într-un romb/);
});

// §19, 163 (granița cu cei din afară, 30 dec.): calificarea unui lead, cu două porniri, un mesaj de refuz pe ieșirea „nu” și
// un subproces care se încheie singur, fără decizie de umplutură.
function cuGranita(yobi) {
  scrie(yobi, {
    'operational/procese/calificare/proces.md': '---\nid: calificare\ntitlu: "Calificare"\nrezultat: "lead calificat"\ndeclansator:\n  fel: om\ndeclansatoare:\n  - { id: chestionar, titlu: "Chestionar completat", cine: client }\n  - { id: contact-direct, titlu: "Contact direct", cine: client }\nactivitati: [discutie, predare]\ndin_afara: [{ id: client, titlu: "Client" }]\nsfarsituri:\n  - { id: calificat, titlu: "Lead calificat", fel: rezultat }\n  - { id: pierdut, titlu: "Lead pierdut", fel: fara-rezultat }\nsubprocese:\n  - { id: recomandare, titlu: "Recomandare", responsabil: vanzari, cand: "nu lucrăm așa ceva", activitati: [partener, mesaj-partener], apoi: "sfarsit:pierdut" }\n---\n',
    'operational/procese/calificare/activitati/discutie.md': activitate('discutie', { titlu: 'Discuția', fel: 'manual', extra: 'decizie:\n  intrebare: "Ni se potrivește?"\n  iesiri:\n    - { eticheta: "da", duce: mai-departe }\n    - { eticheta: "nu", duce: "sfarsit:pierdut", trimite: { cui: client, ce: "Mesaj de refuz" } }\n    - { eticheta: "o face altcineva", duce: "subproces:recomandare" }\n' }),
    'operational/procese/calificare/activitati/predare.md': activitate('predare', { titlu: 'Predarea', fel: 'manual' }),
    'operational/procese/calificare/activitati/partener.md': activitate('partener', { titlu: 'Alegerea partenerului', fel: 'manual' }),
    'operational/procese/calificare/activitati/mesaj-partener.md': activitate('mesaj-partener', { titlu: 'Recomandarea', fel: 'manual', extra: 'trimite: { cui: client, ce: "Contactul partenerului" }\n' }),
  });
  return yobi;
}

test('S285: cazul ține minte prin ce a pornit; alegerea se poate sări; una care nu e în proces e refuzată', () => {
  const yobi = cuGranita(radacina().yobi);
  assert.deepStrictEqual(model.verifica(yobi).filter((x) => x.includes('calificare')), []);
  const { caz, task } = C.deschide(yobi, { proces: 'calificare', titlu: 'Hotel Lac', prin: 'chestionar' }, MADALINA);
  assert.deepStrictEqual([C.gaseste(yobi, caz.id).pornit_prin, C.gaseste(yobi, caz.id).declansator, task.activitate], ['chestionar', 'om', 'discutie']);
  const fara = C.deschide(yobi, { proces: 'calificare', titlu: 'Pensiunea Sud' }, MADALINA);
  assert.ok(!('pornit_prin' in C.gaseste(yobi, fara.caz.id)), 'sărită, alegerea nu lasă nicio urmă');
  assert.strictEqual(fara.task.activitate, 'discutie', 'aceeași primă activitate');
  assert.throws(() => C.deschide(yobi, { proces: 'calificare', titlu: 'X', prin: 'telefon' }, MADALINA), (e) => e.cod === 'validare' && /Pornește prin: chestionar, contact-direct/.test(e.message));
  assert.throws(() => C.deschide(yobi, { proces: 'ofertare', titlu: 'X', prin: 'telefon' }, MADALINA), (e) => e.cod === 'validare' && /nu are declanșatoare de ales/.test(e.message));
  // comanda din chat
  const cli = JSON.parse(execFileSync('node', [path.join(RADACINA, 'caz.js'), 'deschide', 'calificare', JSON.stringify({ titlu: 'Hotel Munte', prin: 'contact-direct' }), '--loc', yobi], { env: { ...process.env, FOUNDEROS_OM: 'madalina' } }).toString());
  assert.strictEqual(cli.caz.pornit_prin, 'contact-direct');
});

test('S286: subprocesul care se încheie singur: după ultima lui activitate, cazul se închide la sfârșitul lui; cu alt task deschis, sfârșitul așteaptă', () => {
  const yobi = cuGranita(radacina().yobi);
  const laPartener = (titlu) => {
    const { caz, task } = C.deschide(yobi, { proces: 'calificare', titlu }, MADALINA);
    const I = T.incheie(yobi, task.id, { versiune: task.versiune, rezultat: 'reusita' }, MADALINA);
    const r = C.dupaInchidere(yobi, I, { iesire: 'o face altcineva' }, MADALINA);
    assert.strictEqual(r.urmator.activitate, 'partener');
    return { caz, t: inchide(yobi, r.urmator, 'partener ales').urmator };
  };
  const { caz, t } = laPartener('Hotel Lac');
  assert.strictEqual(t.activitate, 'mesaj-partener');
  const r = inchide(yobi, t, 'trimis la Atelierul Vechi');
  assert.deepStrictEqual([r.urmator, r.cazInchis], [null, true]);
  const inchis = C.gaseste(yobi, caz.id);
  assert.deepStrictEqual([inchis.stare, inchis.sfarsit, inchis.rezultat, inchis.subprocese], ['inchis', 'pierdut', 'Lead pierdut: trimis la Atelierul Vechi', ['recomandare@discutie']]);
  assert.ok(!T.toate(yobi).some((x) => x.caz === caz.id && x.activitate === 'predare'), 'cazul nu se întoarce în flux');
  // aceeași închidere, reluată
  assert.strictEqual(C.dupaInchidere(yobi, T.gaseste(yobi, t.id), {}, MADALINA).cazInchis, true);
  // §19, 151: cu un task pus de om încă deschis, cazul ține minte sfârșitul, iar ultimul task îl închide
  const { caz: c2, t: t2 } = laPartener('Pensiunea Sud');
  const alt = T.creeaza(yobi, { titlu: 'Sună clientul', responsabil: 'om:madalina', caz: c2.id }, MADALINA);
  const asteapta = inchide(yobi, t2, 'trimis');
  assert.deepStrictEqual([asteapta.cazInchis, C.gaseste(yobi, c2.id).stare, C.gaseste(yobi, c2.id).sfarsit_ales.id], [false, 'deschis', 'pierdut']);
  assert.match(asteapta.mesaj, /Lead pierdut/);
  assert.strictEqual(inchide(yobi, alt, 'sunat').cazInchis, true);
  assert.deepStrictEqual([C.gaseste(yobi, c2.id).sfarsit, C.gaseste(yobi, c2.id).rezultat], ['pierdut', 'Lead pierdut: trimis']);
});

test('S287: gestul de pe ieșire: programul i-l amintește celui care închide taskul, fără să trimită și fără task în plus', () => {
  const yobi = cuGranita(radacina().yobi);
  const task = (...args) => JSON.parse(execFileSync('node', [path.join(RADACINA, 'task.js'), ...args, '--loc', yobi], { env: { ...process.env, FOUNDEROS_OM: 'madalina' } }).toString());
  const { caz, task: t } = C.deschide(yobi, { proces: 'calificare', titlu: 'Hotel Lac' }, MADALINA);
  const r = task('incheie', t.id, JSON.stringify({ versiune: t.versiune, rezultat: 'reusita', iesire: 'nu', explicatie: 'prea mic' }));
  assert.deepStrictEqual([r.cazInchis, r.deTrimis], [true, 'De trimis către client: Mesaj de refuz']);
  assert.strictEqual(C.gaseste(yobi, caz.id).sfarsit, 'pierdut');
  assert.strictEqual(T.toate(yobi).filter((x) => x.caz === caz.id).length, 1, 'niciun task în plus');
  // o ieșire fără gest nu amintește nimic
  const b = C.deschide(yobi, { proces: 'calificare', titlu: 'Hotel Munte' }, MADALINA);
  assert.ok(!('deTrimis' in task('incheie', b.task.id, JSON.stringify({ versiune: b.task.versiune, rezultat: 'reusita', iesire: 'da' }))));
});

// §19, 164 (procesul chemat, cu întoarcere; 30 dec.): „Contractare” cheamă „Livrarea mostrelor” după ofertă și îi așteaptă
// rezultatul. `pune` schimbă cheile chemării (apoi, cand, dupa) sau ale procesului chemat.
function cuChemat(yobi, { chemare = 'dupa: oferta', livrare = '', sistem = '', decizie = '' } = {}) {
  scrie(yobi, {
    ...(sistem ? { 'loc.yaml': 'id: yobi\nfel: organizatie\nadmin_agenti: liviu\nsisteme_de_lucru:\n  curierat: { nume: "Curierat", adresa: "https://curierat.example/mostre" }\n' } : {}),
    'operational/procese/contractare/proces.md': `---\nid: contractare\ntitlu: "Contractare"\nresponsabil: om:madalina\nrezultat: "contract semnat"\ndeclansator:\n  fel: om\nactivitati: [oferta, urmarire]\nprocese_chemate:\n  - { id: mostre, proces: livrare-mostre, ${chemare} }\ndin_afara:\n  - { id: client, titlu: "Clientul" }\nsfarsituri:\n  - { id: semnat, titlu: "Contract semnat", fel: rezultat }\n  - { id: pierdut, titlu: "Client pierdut", fel: fara-rezultat }\n---\n`,
    'operational/procese/contractare/activitati/oferta.md': activitate('oferta', { titlu: 'Trimiterea ofertei', extra: decizie }),
    'operational/procese/contractare/activitati/urmarire.md': activitate('urmarire', { titlu: 'Urmărirea clientului' }),
    'operational/procese/livrare-mostre/proces.md': `---\nid: livrare-mostre\ntitlu: "Livrarea mostrelor"\nresponsabil: om:liviu\nrezultat: "mostre livrate"\ndeclansator:\n  fel: om\nactivitati: [pregatire]\nsfarsituri:\n  - { id: livrate, titlu: "Mostre livrate", fel: rezultat }\n  - { id: refuzate, titlu: "Mostre refuzate", fel: fara-rezultat }\n${livrare}---\n`,
    'operational/procese/livrare-mostre/activitati/pregatire.md': activitate('pregatire', { titlu: 'Pregătirea mostrelor', extra: 'decizie:\n  intrebare: "Au ajuns?"\n  iesiri:\n    - { eticheta: "da", duce: mai-departe }\n    - { eticheta: "nu", duce: "sfarsit:refuzate" }\n' }),
  });
  return yobi;
}
const cu = (loc, task, iesire, explicatie = null, plus = {}) => {
  const t = T.gaseste(loc, task.id);
  const I = T.incheie(loc, t.id, { versiune: t.versiune, rezultat: 'reusita', explicatie }, MADALINA);
  return C.dupaInchidere(loc, I, { iesire, ...plus }, MADALINA);
};

test('S289: procesul chemat: se deschide singur un caz legat, cel de aici așteaptă deschis, iar la rezultat ștafeta continuă aici', () => {
  const yobi = cuChemat(radacina().yobi);
  assert.deepStrictEqual(model.verifica(yobi).filter((x) => !/ofertare/.test(x)), []);
  const { caz, task } = C.deschide(yobi, { proces: 'contractare', titlu: 'Hotel Lac' }, MADALINA);
  const r = inchide(yobi, task, 'ofertă de 40 de fețe');
  assert.deepStrictEqual([r.urmator, r.cazInchis, r.chemat.proces, r.chemat.titlu, r.chemat.chemat_din], [null, false, 'livrare-mostre', 'Hotel Lac', caz.id]);
  assert.match(r.mesaj, /S-a deschis cazul în „Livrarea mostrelor”/);
  assert.match(r.chemat.context, /Chemat din cazul „Hotel Lac” .*Contractare[\s\S]*ofertă de 40 de fețe/);
  const asteapta = C.gaseste(yobi, caz.id);
  assert.deepStrictEqual([asteapta.stare, asteapta.chemate], ['deschis', [{ id: 'mostre', proces: 'livrare-mostre', activitate: 'oferta', dupa: task.id, caz: r.chemat.id, task: null, stare: 'asteapta' }]]);
  // aceeași închidere, reluată: același caz, nu altul
  assert.strictEqual(C.dupaInchidere(yobi, T.gaseste(yobi, task.id), {}, MADALINA).chemat.id, r.chemat.id);
  assert.strictEqual(C.toate(yobi).filter((x) => x.proces === 'livrare-mostre').length, 1);
  // un task pus de om, închis cât se așteaptă, nu încheie cazul
  const liber = T.creeaza(yobi, { titlu: 'Sună', responsabil: 'om:madalina', caz: caz.id }, MADALINA);
  assert.strictEqual(inchide(yobi, liber, 'sunat').cazInchis, false);
  // cazul chemat ajunge la rezultat: aici apare singur taskul următor, cu rezultatul venit
  const t2 = T.toate(yobi).find((x) => x.caz === r.chemat.id);
  const gata = cu(yobi, t2, 'da', 'trei mostre, primite de recepție');
  assert.deepStrictEqual([gata.cazInchis, gata.urmator], [true, null]);
  assert.match(gata.mesaj, /cazul „Hotel Lac” din „Contractare”, care merge mai departe/);
  const u = T.toate(yobi).filter((x) => x.caz === caz.id && x.activitate === 'urmarire');
  assert.strictEqual(u.length, 1);
  assert.match(u[0].descriere, /Rezultatul din procesul „Livrarea mostrelor” .*trei mostre, primite de recepție/);
  assert.strictEqual(C.gaseste(yobi, caz.id).chemate[0].stare, 'venit');
  C.dupaInchidere(yobi, T.gaseste(yobi, t2.id), { iesire: 'da' }, MADALINA);
  assert.strictEqual(T.toate(yobi).filter((x) => x.caz === caz.id && x.activitate === 'urmarire').length, 1, 'reluat, nu dublează');
  assert.strictEqual(inchide(yobi, u[0], 'a semnat').cazInchis, true);
  assert.deepStrictEqual([C.gaseste(yobi, caz.id).sfarsit, C.gaseste(yobi, caz.id).rezultat], ['semnat', 'a semnat']);
});

test('S290: procesul chemat se încheie fără rezultat: omul de aici hotărăște: mai departe, din nou sau închidem', () => {
  const yobi = cuChemat(radacina().yobi);
  const pana = (titlu, sfarsit) => {
    const { caz, task } = C.deschide(yobi, { proces: 'contractare', titlu }, MADALINA);
    const r = inchide(yobi, task, 'trimisă');
    sfarsit(r.chemat);
    const h = T.toate(yobi).filter((x) => x.caz === caz.id && x.stare === 'de_facut');
    assert.strictEqual(h.length, 1);
    return { caz, h: h[0] };
  };
  const refuzate = (K) => cu(yobi, T.toate(yobi).find((x) => x.caz === K.id), 'nu', 'clientul era plecat');
  // 1. mergem mai departe
  const a = pana('A', refuzate);
  assert.deepStrictEqual([a.h.activitate, a.h.responsabil], [null, 'om:madalina']);
  assert.match(a.h.descriere, /fără rezultat: Mostre refuzate: clientul era plecat/);
  assert.deepStrictEqual(C.hotarareaTaskului(yobi, a.h).iesiri.map((x) => x.eticheta), ['Mergem mai departe', 'Îl cerem din nou', 'Închidem: Client pierdut']);
  assert.throws(() => C.verificaIesirea(yobi, a.h, null), /„Livrarea mostrelor” s-a încheiat fără rezultat. Ce urmează\?.*„Mergem mai departe”/);
  const m = cu(yobi, a.h, 'Mergem mai departe', 'nu mai are nevoie de ele');
  assert.strictEqual(m.urmator.activitate, 'urmarire');
  // 2. din nou: alt caz, legat și el; al doilea vine cu rezultat
  const b = pana('B', (K) => C.anuleaza(yobi, K.id, { explicatie: 'deschis greșit' }, MADALINA));
  assert.match(b.h.descriere, /a fost anulat: deschis greșit/);
  const n = cu(yobi, b.h, 'Îl cerem din nou');
  assert.deepStrictEqual([n.chemat.chemat_din, C.gaseste(yobi, b.caz.id).chemate.map((x) => x.stare)], [b.caz.id, ['fara-rezultat', 'asteapta']]);
  cu(yobi, T.toate(yobi).find((x) => x.caz === n.chemat.id), 'da', 'livrate');
  assert.ok(T.toate(yobi).some((x) => x.caz === b.caz.id && x.activitate === 'urmarire'));
  // 3. închidem la un sfârșit fără rezultat; un caz închis de om înainte de capăt e tot fără rezultat
  const c = pana('C', (K) => C.inchide(yobi, K.id, { rezultat: 'nu mai avem mostre' }, MADALINA));
  const f = cu(yobi, c.h, 'Închidem: Client pierdut', 'fără mostre nu vrea');
  assert.deepStrictEqual([f.cazInchis, C.gaseste(yobi, c.caz.id).sfarsit, C.gaseste(yobi, c.caz.id).rezultat], [true, 'pierdut', 'Client pierdut: fără mostre nu vrea']);
});

test('S291: procesul chemat se lucrează în alt sistem: un task de aici îl urmărește; reușită: a venit rezultatul, nereușită: hotărăște omul', () => {
  const yobi = cuChemat(radacina().yobi, { sistem: 'da', livrare: 'sistem_de_lucru: curierat\n' });
  const urmarit = (titlu) => { const { caz, task } = C.deschide(yobi, { proces: 'contractare', titlu }, MADALINA); return { caz, r: inchide(yobi, task, 'trimisă') }; };
  const a = urmarit('A');
  assert.ok(!a.r.chemat);
  assert.match(a.r.mesaj, /„Livrarea mostrelor” se lucrează în Curierat: https:\/\/curierat\.example\/mostre/);
  assert.deepStrictEqual([a.r.urmator.titlu, a.r.urmator.activitate, a.r.urmator.responsabil], ['Așteptăm „Livrarea mostrelor”: A', null, 'om:madalina']);
  assert.strictEqual(inchide(yobi, a.r.urmator, 'livrate marți').urmator.activitate, 'urmarire');
  const b = urmarit('B');
  const t = T.incheie(yobi, b.r.urmator.id, { versiune: b.r.urmator.versiune, rezultat: 'nereusita', explicatie: 'pierdute pe drum' }, MADALINA);
  const h = C.dupaInchidere(yobi, t, {}, MADALINA);
  assert.match(h.urmator.titlu, /fără rezultat, ce urmează: B/);
  // „din nou”: încă un task de urmărire
  assert.match(cu(yobi, h.urmator, 'Îl cerem din nou').urmator.titlu, /^Așteptăm/);
  // pe pauză: la fel, cu motivul
  const y2 = cuChemat(radacina().yobi, { livrare: 'stare: pauza\n' });
  const { task } = C.deschide(y2, { proces: 'contractare', titlu: 'C' }, MADALINA);
  assert.match(inchide(y2, task, 'trimisă').mesaj, /pe pauză/);
});

test('S292: procesul chemat la cerere („cand”), de pe o ieșire, cu „apoi”; după ultima activitate, cazul se încheie cu rezultatul venit', () => {
  // la cerere: fără cerere, cazul merge mai departe; cu ea, așteaptă
  const y1 = cuChemat(radacina().yobi, { chemare: 'dupa: oferta, cand: "clientul vrea mostre", apoi: "sfarsit:semnat"' });
  const d = (loc, titlu) => C.deschide(loc, { proces: 'contractare', titlu }, MADALINA);
  assert.strictEqual(inchide(y1, d(y1, 'A').task, 'x').urmator.activitate, 'urmarire');
  const b = d(y1, 'B');
  assert.throws(() => C.verificaChemarea(y1, b.task, 'altceva'), /nu cheamă „altceva”/);
  const r = cu(y1, b.task, null, 'x', { cheama: 'mostre' });
  cu(y1, T.toate(y1).find((x) => x.caz === r.chemat.id), 'da', 'livrate');
  assert.deepStrictEqual([C.gaseste(y1, b.caz.id).stare, C.gaseste(y1, b.caz.id).sfarsit], ['inchis', 'semnat']);
  // de pe o ieșire, cu întoarcere la ofertă (al doilea drum prin aceeași activitate)
  const y2 = cuChemat(radacina().yobi, { chemare: 'apoi: oferta', decizie: 'decizie:\n  intrebare: "Vrea mostre?"\n  iesiri:\n    - { eticheta: "da", duce: "cheama:mostre" }\n    - { eticheta: "nu", duce: mai-departe }\n' });
  assert.deepStrictEqual(model.verifica(y2).filter((x) => !/ofertare/.test(x)), []);
  const c = d(y2, 'C');
  const r2 = cu(y2, c.task, 'da');
  cu(y2, T.toate(y2).find((x) => x.caz === r2.chemat.id), 'da', 'livrate');
  const iar = T.toate(y2).filter((x) => x.caz === c.caz.id && x.activitate === 'oferta' && x.stare === 'de_facut');
  assert.strictEqual(iar.length, 1);
  assert.strictEqual(cu(y2, iar[0], 'nu').urmator.activitate, 'urmarire');
  // după ultima activitate
  const y3 = cuChemat(radacina().yobi, { chemare: 'dupa: urmarire' });
  const e = d(y3, 'D');
  const r3 = inchide(y3, inchide(y3, e.task, 'x').urmator, 'y');
  cu(y3, T.toate(y3).find((x) => x.caz === r3.chemat.id), 'da', 'livrate');
  assert.deepStrictEqual([C.gaseste(y3, e.caz.id).stare, C.gaseste(y3, e.caz.id).sfarsit, C.gaseste(y3, e.caz.id).rezultat], ['inchis', 'semnat', 'livrate']);
});

test('procesul chemat: verificările și golurile modelului', () => {
  const pb = (o) => model.verifica(cuChemat(radacina().yobi, o)).join('\n');
  assert.match(pb({ chemare: 'dupa: nimic' }), /procesul chemat „mostre”: „dupa: nimic” nu e o activitate principală/);
  assert.match(pb({ chemare: 'dupa: oferta, apoi: "sfarsit:altul"' }), /un sfârșit care nu e în sfarsituri/);
  assert.match(pb({ livrare: 'procese_chemate:\n  - { proces: contractare, dupa: pregatire }\n' }), /cazurile s-ar deschide în cerc/);
  assert.match(pb({ livrare: 'procese_chemate:\n  - { proces: livrare-mostre, dupa: pregatire }\n' }), /un proces nu se cheamă pe sine/);
  assert.match(pb({ livrare: 'procese_chemate:\n  - { proces: nu-e, dupa: pregatire }\n' }), /procesul „nu-e” nu există/);
  assert.match(pb({ decizie: 'decizie:\n  intrebare: "Vrea?"\n  iesiri:\n    - { eticheta: "da", duce: "cheama:alta" }\n    - { eticheta: "nu", duce: mai-departe }\n' }), /cheamă „alta”, care nu e în procese_chemate/);
  const yobi = cuChemat(radacina().yobi, { chemare: 'cand: "vrea mostre"' });
  assert.ok(model.goluri(yobi, model.proces(yobi, 'contractare')).some((g) => /După ce activitate chemăm procesul „Livrarea mostrelor”/.test(g.intrebare)));
  assert.match(model.hartaOrganizatiei(yobi), /Cheamă procesul `livrare-mostre`/);
});

test('scenariul F: o activitate fără pași dă un task fără checklist, care se închide cu un rezultat', () => {
  const { yobi } = radacina();
  scrie(yobi, {
    'operational/procese/vizita/proces.md': '---\nid: vizita\ntitlu: "Vizită la client"\ndeclansator:\n  fel: om\nactivitati: [vizita]\n---\n',
    'operational/procese/vizita/activitati/vizita.md': '---\nid: vizita\nrol: vanzari\n---\n',
  });
  const { caz, task } = C.deschide(yobi, { proces: 'vizita', titlu: 'Vizită la Y' }, MADALINA);
  assert.deepStrictEqual([task.pasi, task.termen, task.responsabil, task.titlu], [[], null, 'om:madalina', 'vizita: Vizită la Y']);
  assert.doesNotMatch(task.descriere, /Intrare|Rezultat așteptat/);
  assert.deepStrictEqual(inchide(yobi, task, 'clientul vrea o ofertă'), { urmator: null, cazInchis: true });
  assert.deepStrictEqual([C.gaseste(yobi, caz.id).stare, C.gaseste(yobi, caz.id).rezultat], ['inchis', 'clientul vrea o ofertă']);
});

test('deschiderea repetată cu același id: același caz și același task, fără dubluri, și când prima încercare n-a apucat să creeze taskul', () => {
  const { yobi } = radacina();
  scrie(yobi, {
    'operational/procese/raport/proces.md': '---\nid: raport\ntitlu: "Raportul"\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  fereastra: noaptea\nactivitati: [raport]\n---\n',
    'operational/procese/raport/activitati/raport.md': activitate('raport', { titlu: 'Raportul', fel: 'autonom', pasi: ['Citește', 'Scrie'] }),
  });
  const cerere = { proces: 'raport', titlu: 'Raportul, 2026-11-12', declansator: 'timp', id: 'raport-2026-11-12', acum: new Date(2026, 10, 12, 3, 0) };
  const a = C.deschide(yobi, cerere, SISTEM);
  assert.deepStrictEqual([a.caz.id, a.caz.declansator, a.caz.cale, a.task.responsabil], ['raport-2026-11-12', 'timp', 'operational/cazuri/2026/raport-2026-11-12.md', 'rol:vanzari']);
  T.bifeaza(yobi, a.task.id, { versiune: a.task.versiune, pas: a.task.pasi[0].id }, { de: 'rol:vanzari' });
  const b = C.deschide(yobi, { ...cerere, titlu: 'alt titlu, la reluare', acum: new Date(2026, 10, 12, 5, 0) }, SISTEM);
  assert.deepStrictEqual([b.caz.id, b.task.id, b.caz.titlu, b.caz.deschis_la], [a.caz.id, a.task.id, 'Raportul, 2026-11-12', a.caz.deschis_la]);
  assert.deepStrictEqual(b.task.pasi.map((p) => p.gata), [true, false], 'taskul regăsit, cu pașii bifați');
  assert.deepStrictEqual([C.toate(yobi).length, T.toate(yobi).length], [1, 1]);
  // prima încercare a scris cazul, dar s-a oprit înaintea taskului: reluarea îl creează
  antet.scrie(yobi, 'operational/cazuri/2026/raport-2026-11-13.md', { tip: 'caz', id: 'raport-2026-11-13', proces: 'raport', titlu: 'Raportul, 2026-11-13', stare: 'deschis', declansator: 'timp', deschis_de: 'sistem', deschis_la: '2026-11-13T01:00:00Z', inchis_la: null, rezultat: null, subprocese: [], taskuri: [] }, '', { ordine: C.ORDINE });
  const c = C.deschide(yobi, { ...cerere, id: 'raport-2026-11-13' }, SISTEM);
  assert.deepStrictEqual([c.task.creare, c.task.titlu, c.caz.taskuri], ['caz:raport-2026-11-13/raport', 'Raportul: Raportul, 2026-11-13', [c.task.id]]);
  assert.deepStrictEqual(C.gaseste(yobi, 'raport-2026-11-13').taskuri, [c.task.id]);
  assert.strictEqual(C.deschide(yobi, { ...cerere, id: 'raport-2026-11-13' }, SISTEM).task.id, c.task.id);
  assert.deepStrictEqual([C.toate(yobi).length, T.toate(yobi).length], [2, 2]);
  // un caz închis, redeschis cu același id, rămâne închis și își arată taskul
  inchide(yobi, c.task, 'scris', SISTEM);
  const d = C.deschide(yobi, { ...cerere, id: 'raport-2026-11-13' }, SISTEM);
  assert.deepStrictEqual([d.caz.stare, d.task.id, d.task.stare], ['inchis', c.task.id, 'incheiata']);
  // id-ul trebuie să fie al procesului
  assert.throws(() => C.deschide(yobi, { ...cerere, id: 'ofertare-2026-11-12' }, SISTEM), (e) => e.cod === 'validare');
  assert.throws(() => C.deschide(yobi, { ...cerere, id: 'raport de azi' }, SISTEM), (e) => e.cod === 'validare');
  // fără id, două deschideri sunt două cazuri
  const x = C.deschide(yobi, { proces: 'ofertare', titlu: 'Ofertă' }, MADALINA);
  const y = C.deschide(yobi, { proces: 'ofertare', titlu: 'Ofertă' }, MADALINA);
  assert.notStrictEqual(x.caz.id, y.caz.id);
  assert.notStrictEqual(x.task.id, y.task.id);
});

test('dupaInchidere repetată: același rezultat, fără să creeze nimic; și după ce cazul a mers mai departe sau s-a închis', () => {
  const { yobi } = radacina();
  const { caz, task } = C.deschide(yobi, { proces: 'ofertare', titlu: 'Ofertă Z' }, MADALINA);
  const I = T.incheie(yobi, task.id, { versiune: task.versiune, rezultat: 'reusita', explicatie: 'preț' }, MADALINA);
  const a = C.dupaInchidere(yobi, I, {}, MADALINA);
  const b = C.dupaInchidere(yobi, I, {}, MADALINA);
  assert.deepStrictEqual([b.urmator.id, b.cazInchis, b.urmator.versiune], [a.urmator.id, false, a.urmator.versiune]);
  assert.strictEqual(T.toate(yobi).length, 2);
  assert.deepStrictEqual(C.gaseste(yobi, caz.id).taskuri, [task.id, a.urmator.id]);
  // un task încă deschis nu duce cazul mai departe
  assert.deepStrictEqual(C.dupaInchidere(yobi, a.urmator, {}, MADALINA), { urmator: null, cazInchis: false });
  const t3 = inchide(yobi, a.urmator, 'ciornă', SISTEM).urmator;
  const ultim = T.incheie(yobi, t3.id, { versiune: t3.versiune, rezultat: 'reusita', explicatie: 'trimisă' }, MADALINA);
  const sfarsit = C.dupaInchidere(yobi, ultim, {}, MADALINA);
  const inchis = C.gaseste(yobi, caz.id);
  assert.deepStrictEqual(C.dupaInchidere(yobi, ultim, {}, MADALINA), sfarsit);
  assert.deepStrictEqual(sfarsit, { urmator: null, cazInchis: true });
  assert.deepStrictEqual(C.gaseste(yobi, caz.id), inchis, 'a doua chemare nu rescrie cazul');
  // primul task, chemat din nou după ce cazul s-a închis: tot taskul al doilea
  assert.strictEqual(C.dupaInchidere(yobi, I, {}, MADALINA).urmator.id, a.urmator.id);
  assert.strictEqual(T.toate(yobi).length, 3);
});

test('un task nereușit sau anulat nu înaintează cazul: rămâne deschis, pentru om, care îl închide sau îl anulează', () => {
  const { yobi } = radacina();
  // nereușită: cazul rămâne deschis, fără task nou
  const a = C.deschide(yobi, { proces: 'ofertare', titlu: 'Ofertă A' }, MADALINA);
  const N = T.incheie(yobi, a.task.id, { versiune: a.task.versiune, rezultat: 'nereusita', explicatie: 'nu avem costurile' }, MADALINA);
  assert.deepStrictEqual(C.dupaInchidere(yobi, N, {}, MADALINA), { urmator: null, cazInchis: false });
  assert.deepStrictEqual([C.gaseste(yobi, a.caz.id).stare, T.toate(yobi).length], ['deschis', 1]);
  // omul îl închide, cu un rezultat
  assert.throws(() => C.inchide(yobi, a.caz.id, {}, MADALINA), (e) => e.cod === 'validare');
  const inchis = C.inchide(yobi, a.caz.id, { rezultat: 'fără ofertă: nu avem costurile' }, MADALINA);
  assert.deepStrictEqual([inchis.stare, inchis.rezultat], ['inchis', 'fără ofertă: nu avem costurile']);
  assert.deepStrictEqual(C.inchide(yobi, a.caz.id, { rezultat: 'altceva' }, MADALINA).rezultat, 'fără ofertă: nu avem costurile', 'aceeași închidere, reluată');
  assert.throws(() => C.anuleaza(yobi, a.caz.id, { explicatie: 'x' }, MADALINA), /deja închis/);
  // anulat: la fel
  const b = C.deschide(yobi, { proces: 'ofertare', titlu: 'Ofertă B' }, MADALINA);
  const X = T.incheie(yobi, b.task.id, { versiune: b.task.versiune, rezultat: 'anulata', explicatie: 'dublură' }, MADALINA);
  assert.deepStrictEqual(C.dupaInchidere(yobi, X, {}, MADALINA), { urmator: null, cazInchis: false });
  assert.strictEqual(C.gaseste(yobi, b.caz.id).stare, 'deschis');
  // anularea cazului cere explicație și anulează taskurile lui deschise, cu aceeași explicație
  const c = C.deschide(yobi, { proces: 'ofertare', titlu: 'Ofertă C' }, MADALINA);
  const c2 = inchide(yobi, c.task, 'preț').urmator;
  const ajutor = T.creeaza(yobi, { titlu: 'Sună clientul', responsabil: 'om:madalina', caz: c.caz.id }, MADALINA);
  assert.throws(() => C.anuleaza(yobi, c.caz.id, {}, MADALINA), (e) => e.cod === 'validare' && /explicație/.test(e.message));
  const anulat = C.anuleaza(yobi, c.caz.id, { explicatie: 'clientul a renunțat' }, MADALINA);
  assert.deepStrictEqual([anulat.stare, anulat.rezultat], ['anulat', 'clientul a renunțat']);
  assert.deepStrictEqual([c.task.id, c2.id, ajutor.id].map((id) => { const t = T.gaseste(yobi, id); return [t.stare, t.explicatie]; }),
    [['incheiata', 'preț'], ['anulata', 'clientul a renunțat'], ['anulata', 'clientul a renunțat']]);
  assert.throws(() => C.inchide(yobi, c.caz.id, { rezultat: 'x' }, MADALINA), /e anulat/);
  assert.strictEqual(C.anuleaza(yobi, c.caz.id, { explicatie: 'clientul a renunțat' }, MADALINA).stare, 'anulat', 'anularea reluată');
  // un task pus de om în caz, fără activitate, nu e al ștafetei
  const e = C.deschide(yobi, { proces: 'ofertare', titlu: 'Ofertă E' }, MADALINA);
  const m = T.creeaza(yobi, { titlu: 'Cere datele clientului', responsabil: 'om:madalina', caz: e.caz.id }, MADALINA);
  const M = T.incheie(yobi, m.id, { versiune: m.versiune, rezultat: 'reusita', explicatie: 'le-am primit' }, MADALINA);
  assert.deepStrictEqual(C.dupaInchidere(yobi, M, {}, MADALINA), { urmator: null, cazInchis: false });
  assert.strictEqual(T.toate(yobi).filter((x) => x.caz === e.caz.id).length, 2);
});

test('un proces fără activități primește cazuri fără task (19 dec.); unul pe pauză nu primește cazuri noi; cazul are nevoie de titlu', () => {
  const { yobi } = radacina();
  scrie(yobi, { 'operational/procese/gol/proces.md': '---\nid: gol\ntitlu: "Gol"\ndeclansator:\n  fel: om\n---\n' });
  const g = C.deschide(yobi, { proces: 'gol', titlu: 'X' }, MADALINA);
  assert.deepStrictEqual([g.task, g.caz.stare, g.caz.taskuri, C.faraStafeta(yobi, g.caz)], [null, 'deschis', [], true]);
  assert.throws(() => C.deschide(yobi, { proces: 'inexistent', titlu: 'X' }, MADALINA), (e) => e.cod === 'lipsa');
  assert.throws(() => C.deschide(yobi, { proces: 'ofertare', titlu: '  ' }, MADALINA), (e) => e.cod === 'validare' && /titlu/.test(e.message));
  const p = path.join(yobi, 'operational', 'procese', 'ofertare', 'proces.md');
  const deschis = C.deschide(yobi, { proces: 'ofertare', titlu: 'Dinainte de pauză' }, MADALINA);
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace('stare: activ', 'stare: pauza'));
  assert.throws(() => C.deschide(yobi, { proces: 'ofertare', titlu: 'X' }, MADALINA), (e) => e.cod === 'validare' && /pe pauză/.test(e.message));
  // cazul deschis înainte merge mai departe
  assert.strictEqual(inchide(yobi, deschis.task, 'preț').urmator.activitate, 'redactare');
  assert.strictEqual(C.toate(yobi).length, 2);
  // și procesul fără activități, pus pe pauză
  const pg = path.join(yobi, 'operational', 'procese', 'gol', 'proces.md');
  fs.writeFileSync(pg, fs.readFileSync(pg, 'utf8').replace('titlu: "Gol"\n', 'titlu: "Gol"\nstare: pauza\n'));
  assert.throws(() => C.deschide(yobi, { proces: 'gol', titlu: 'Y' }, MADALINA), (e) => e.cod === 'validare' && /pe pauză/.test(e.message));
});

test('un fișier de caz care nu se poate citi se raportează, nu dispare; varianta lăsată de sincronizare nu e un al doilea caz', () => {
  const { yobi } = radacina();
  const { caz } = C.deschide(yobi, { proces: 'ofertare', titlu: 'Ofertă bună' }, MADALINA);
  const an = caz.deschis_la.slice(0, 4);
  const dir = path.join(yobi, 'operational', 'cazuri', an);
  fs.copyFileSync(path.join(yobi, caz.cale), path.join(dir, `${caz.id}.varianta-liviu-2026-11-12.md`));
  fs.writeFileSync(path.join(dir, 'ofertare-20261112-stricat1.md'), '---\ntip: caz\nid: ofertare-20261112-stricat1\nproces: ofertare\nstare: [deschis\n---\n');
  fs.writeFileSync(path.join(dir, 'ofertare-20261112-altceva2.md'), '---\ntip: nota\n---\n');
  // un caz pus de mână în folderul altui an decât cel în care s-a deschis
  fs.mkdirSync(path.join(yobi, 'operational', 'cazuri', '2020'), { recursive: true });
  fs.copyFileSync(path.join(yobi, caz.cale), path.join(yobi, 'operational', 'cazuri', '2020', `${caz.id}.md`));
  assert.deepStrictEqual(C.toate(yobi).map((x) => x.id), [caz.id]);
  const stricate = C.ilizibile(yobi);
  assert.deepStrictEqual(stricate.map((x) => x.cale), [`operational/cazuri/2020/${caz.id}.md`, `operational/cazuri/${an}/ofertare-20261112-altceva2.md`, `operational/cazuri/${an}/ofertare-20261112-stricat1.md`]);
  assert.match(stricate[0].mesaj, /folderul anului 2020/);
  assert.match(stricate[1].mesaj, /nu e un caz/);
  assert.throws(() => C.gaseste(yobi, 'ofertare-20261112-stricat1'), (e) => e.cod === 'validare' && /nu se poate citi/.test(e.message));
  const lista = JSON.parse(execFileSync('node', [path.join(RADACINA, 'caz.js'), 'lista', '--loc', yobi], { env: process.env }).toString());
  assert.deepStrictEqual([lista.cazuri.map((x) => x.id), lista.ilizibile.length], [[caz.id], 3]);
  // o cheie pe care programul nu o cunoaște, pusă de mână în caz, se păstrează la scriere
  const text = fs.readFileSync(path.join(yobi, caz.cale), 'utf8');
  fs.writeFileSync(path.join(yobi, caz.cale), text.replace('tip: caz\n', 'tip: caz\nclient: "Client X"\n'));
  C.inchide(yobi, caz.id, { rezultat: 'închis de mână' }, MADALINA);
  assert.strictEqual(frontmatter(fs.readFileSync(path.join(yobi, caz.cale), 'utf8')).date.client, 'Client X');
});

test('caz.js: deschide, lista, arata, inchide și anuleaza; erorile vin cu cod', () => {
  const { yobi } = radacina();
  const caz = (...args) => {
    try { return JSON.parse(execFileSync('node', [path.join(RADACINA, 'caz.js'), ...args, '--loc', yobi], { env: { ...process.env, FOUNDEROS_OM: 'madalina' }, stdio: ['ignore', 'pipe', 'pipe'] }).toString()); } catch (e) { return JSON.parse(e.stdout.toString()); }
  };
  const d = caz('deschide', 'ofertare', '{"titlu": "Ofertă client X", "context": "20 de bucăți"}');
  assert.deepStrictEqual([d.caz.proces, d.caz.deschis_de, d.caz.context, d.task.activitate, d.task.versiune], ['ofertare', 'om:madalina', '20 de bucăți', 'calcul-pret', 1]);
  // un rol poate deschide un caz: „de” în JSON
  const r = caz('deschide', 'ofertare', '{"titlu": "Ofertă client Y", "de": "rol:vanzari"}');
  assert.strictEqual(r.caz.deschis_de, 'rol:vanzari');
  assert.deepStrictEqual(caz('lista').map((x) => x.titlu).sort(), ['Ofertă client X', 'Ofertă client Y']);
  assert.deepStrictEqual(caz('arata', d.caz.id).taskuri.map((x) => [x.id, x.stare]), [[d.task.id, 'de_facut']]);
  assert.deepStrictEqual(caz('inchide', d.caz.id, '{}'), { eroare: 'validare', mesaj: 'Spune cu ce rezultat se închide cazul.' });
  const inchis = caz('inchide', d.caz.id, '{"rezultat": "clientul a luat oferta veche"}');
  assert.deepStrictEqual([inchis.stare, inchis.rezultat, inchis.taskuri.map((x) => x.stare)], ['inchis', 'clientul a luat oferta veche', ['de_facut']], 'taskurile rămase deschise se văd');
  const anulat = caz('anuleaza', r.caz.id, '{"explicatie": "deschis din greșeală"}');
  assert.deepStrictEqual([anulat.stare, anulat.taskuri.map((x) => x.stare)], ['anulat', ['anulata']]);
  assert.deepStrictEqual(caz('lista'), []);
  assert.strictEqual(caz('lista', '--toate').length, 2);
  assert.strictEqual(caz('arata', 'ofertare-20200101-aaaaaaaa').eroare, 'lipsa');
  assert.strictEqual(caz('deschide', 'inexistent', '{"titlu": "X"}').eroare, 'lipsa');
  assert.match(execFileSync('node', [path.join(RADACINA, 'caz.js'), 'ajutor']).toString(), /Cazurile locului founderOS/);
});

test('subprocesul fără „dupa” se aplică după activitatea la care e cerut; cazul ține minte locul (hotărârea din 12 nov.)', () => {
  const { yobi } = radacina();
  scrie(yobi, {
    'operational/procese/ofertare/proces.md': '---\nid: ofertare\ntitlu: "Ofertare"\ndeclansator:\n  fel: om\nactivitati: [calcul-pret, redactare, trimitere]\nsubprocese:\n  - { id: aprobare, cand: "prețul trece de buget", activitati: [recalculare] }\n---\n',
  });
  const { caz, task: t1 } = C.deschide(yobi, { proces: 'ofertare', titlu: 'Ofertă Z' }, MADALINA);
  const r = inchide(yobi, t1, 'preț mare', MADALINA, ['aprobare']);
  assert.strictEqual(r.urmator.activitate, 'recalculare', 'imediat după calculul prețului, unde a fost cerut');
  assert.deepStrictEqual(C.gaseste(yobi, caz.id).subprocese, ['aprobare@calcul-pret']);
  assert.strictEqual(inchide(yobi, r.urmator, 'preț aprobat').urmator.activitate, 'redactare', 'apoi ordinea principală');
  // nu se cere după o activitate care nu e principală
  const { task: u1 } = C.deschide(yobi, { proces: 'ofertare', titlu: 'Ofertă W' }, MADALINA);
  const u2 = inchide(yobi, u1, 'preț', MADALINA, ['aprobare']).urmator;
  assert.throws(() => inchide(yobi, u2, 'x', MADALINA, ['aprobare']), /după o activitate principală/);
});

test('cazul nu se închide cât are un task deschis, nici pus de om în afara ștafetei; îl închide ultimul, cu rezultatul ultimei activități (12 nov., 09)', () => {
  const { yobi } = radacina();
  const { caz, task: t1 } = C.deschide(yobi, { proces: 'ofertare', titlu: 'Ofertă V' }, MADALINA);
  const pus = T.creeaza(yobi, { titlu: 'Sună clientul pentru detalii', responsabil: 'om:madalina', caz: caz.id }, MADALINA);
  const t2 = inchide(yobi, t1, 'preț').urmator;
  const t3 = inchide(yobi, t2, 'ciornă', SISTEM).urmator;
  const r = inchide(yobi, t3, 'trimisă');
  assert.deepStrictEqual([r.urmator, r.cazInchis, C.gaseste(yobi, caz.id).stare], [null, false, 'deschis']);
  const P = T.incheie(yobi, pus.id, { versiune: 1, rezultat: 'nereusita', explicatie: 'n-a răspuns; oferta a plecat oricum' }, MADALINA);
  assert.deepStrictEqual(C.dupaInchidere(yobi, P, {}, MADALINA), { urmator: null, cazInchis: true });
  // rezultatul cazului e al ultimei activități din ștafetă; taskul liber doar l-a ținut deschis (09)
  assert.deepStrictEqual([C.gaseste(yobi, caz.id).stare, C.gaseste(yobi, caz.id).rezultat], ['inchis', 'trimisă']);
});

test('`taskuri:` din caz cuprinde și taskurile libere puse în el, din task.js și din contract (09)', () => {
  const { yobi } = radacina();
  const { caz, task: t1 } = C.deschide(yobi, { proces: 'ofertare', titlu: 'Ofertă L' }, MADALINA);
  const { main } = require('../task');
  const liber = main(['creeaza', JSON.stringify({ titlu: 'Sună clientul', responsabil: 'om:madalina', caz: caz.id }), '--loc', yobi]);
  const contract = require('../nucleu/contract').executa(yobi, 'task.creeaza', { titlu: 'Trimite mostra', responsabil: 'om:madalina', caz: caz.id }, { de: 'om:madalina' });
  assert.ok(contract.element && !contract.eroare, JSON.stringify(contract.eroare));
  assert.ok(contract.atinse.some((e) => e.cheie === `caz:${caz.id}`), 'cazul apare printre cele atinse');
  assert.deepStrictEqual(C.gaseste(yobi, caz.id).taskuri, [t1.id, liber.id, contract.element.id]);
});

test('taskul scris de o rulare a ceasului intră în cazul rulării: îl pune programul, nu modelul (09)', () => {
  const { yobi } = radacina();
  const { caz, task: t1 } = C.deschide(yobi, { proces: 'ofertare', titlu: 'Ofertă R' }, MADALINA);
  const { main } = require('../task');
  const lacat = path.join(yobi, '.git', 'founderos-ceas.json');
  fs.mkdirSync(path.dirname(lacat), { recursive: true });
  const scrieLacat = (expira) => fs.writeFileSync(lacat, JSON.stringify({ id: 'ofertare', stafeta: true, rol: 'vanzari', caz: caz.id, task: t1.id, expira }));
  const vechi = process.env.FOUNDEROS_CEAS;
  try {
    scrieLacat(new Date(Date.now() + 3600000).toISOString());
    // fără marcajul ceasului (o sesiune cu omul de față, în timpul rulării), taskul rămâne liber
    delete process.env.FOUNDEROS_CEAS;
    assert.strictEqual(main(['creeaza', JSON.stringify({ titlu: 'De la om', responsabil: 'om:liviu' }), '--loc', yobi]).caz, null);
    process.env.FOUNDEROS_CEAS = '1';
    const R = main(['creeaza', JSON.stringify({ titlu: 'Întârzieri pentru Liviu', responsabil: 'om:liviu', de: 'rol:vanzari' }), '--loc', yobi]);
    assert.strictEqual(R.caz, caz.id);
    assert.ok(C.gaseste(yobi, caz.id).taskuri.includes(R.id));
    // al unui proiect rămâne al proiectului; un lacăt expirat nu mai pune nimic
    scrieLacat(new Date(Date.now() - 1000).toISOString());
    assert.strictEqual(main(['creeaza', JSON.stringify({ titlu: 'După lacăt', responsabil: 'om:liviu' }), '--loc', yobi]).caz, null);
  } finally { if (vechi === undefined) delete process.env.FOUNDEROS_CEAS; else process.env.FOUNDEROS_CEAS = vechi; }
});

// Pachetul 22: subprocesul cu „apoi” (raportul 20: a doua verificare a trebuit să fie o activitate a subprocesului).
test('subprocesul cu „apoi”: după ultima lui activitate, ștafeta continuă de la activitatea numită, cu un task nou; fără „apoi”, ca înainte', () => {
  const { yobi } = radacina();
  scrie(yobi, {
    'operational/procese/tipar/proces.md': '---\nid: tipar\ntitlu: "Tipar"\ndeclansator:\n  fel: om\nactivitati: [preluare, verificare, tiparire]\nsubprocese:\n  - { id: refacere, dupa: verificare, cand: "fișierele clientului au greșeli", activitati: [cerere-fisiere], apoi: verificare }\n---\n',
    'operational/procese/tipar/activitati/preluare.md': activitate('preluare'),
    'operational/procese/tipar/activitati/verificare.md': activitate('verificare', { pasi: ['Verifică rezoluția'] }),
    'operational/procese/tipar/activitati/tiparire.md': activitate('tiparire'),
    'operational/procese/tipar/activitati/cerere-fisiere.md': activitate('cerere-fisiere'),
  });
  assert.deepStrictEqual(require('../nucleu/model').verifica(yobi).filter((x) => /tipar/.test(x)), []);
  const { task: t1, caz } = C.deschide(yobi, { proces: 'tipar', titlu: 'Comanda 701' }, MADALINA);
  const v1 = inchide(yobi, t1, 'preluată').urmator;
  assert.strictEqual(v1.activitate, 'verificare');
  // verificarea cere refacerea: cererea fișierelor, apoi din nou verificarea, cu task nou
  const cerere = inchide(yobi, v1, 'rezoluție prea mică', MADALINA, ['refacere']).urmator;
  assert.strictEqual(cerere.activitate, 'cerere-fisiere');
  const r2 = inchide(yobi, cerere, 'fișiere noi primite');
  const v2 = r2.urmator;
  assert.strictEqual(v2.activitate, 'verificare');
  assert.notStrictEqual(v2.id, v1.id, 'a doua verificare e un task nou');
  assert.strictEqual(v2.creare, `caz:${caz.id}/verificare~${cerere.id}`);
  assert.deepStrictEqual(v2.pasi.map((p) => p.text), ['Verifică rezoluția']);
  // reluată, aceeași închidere găsește același task
  assert.strictEqual(C.dupaInchidere(yobi, T.gaseste(yobi, cerere.id), {}, MADALINA).urmator.id, v2.id);
  // a doua oară se poate cere din nou refacerea; apoi, fără ea, tiparul, iar cazul se închide
  const cerere2 = inchide(yobi, v2, 'tot greșit', MADALINA, ['refacere']).urmator;
  assert.strictEqual(cerere2.activitate, 'cerere-fisiere');
  assert.notStrictEqual(cerere2.id, cerere.id);
  const v3 = inchide(yobi, cerere2, 'acum bune').urmator;
  const tipar = inchide(yobi, v3, 'verificat').urmator;
  assert.strictEqual(tipar.activitate, 'tiparire');
  const fin = inchide(yobi, tipar, 'tipărit');
  assert.strictEqual(fin.cazInchis, true);
  assert.strictEqual(C.gaseste(yobi, caz.id).rezultat, 'tipărit');
  // ceasul recunoaște taskul de la al doilea drum ca task de ștafetă
  assert.ok(C.deStafeta(T.gaseste(yobi, v2.id)));
  // două subprocese cu „apoi” deodată nu se pot cere; „apoi” spre o activitate care nu e principală e o problemă a modelului
  scrie(yobi, { 'operational/procese/tipar/proces.md': '---\nid: tipar\ntitlu: "Tipar"\ndeclansator:\n  fel: om\nactivitati: [preluare, verificare, tiparire]\nsubprocese:\n  - { id: refacere, dupa: verificare, activitati: [cerere-fisiere], apoi: nicaieri }\n---\n' });
  assert.ok(require('../nucleu/model').verifica(yobi).some((x) => /„apoi: nicaieri” nu e o activitate principală/.test(x)));
});

// ---------- Cazul fără activități și cazul lucrat în afara sistemului (19 dec.; arhitectura, punctele 4, 8 și 9) ----------

// Atelier Nord, organizația inventată a probei: Ilinca (administratoarea) și Maria. „Comandă” e doar numit (fără
// activități), cu Maria responsabilă; „Livrare” stă în MiniCRM și are o activitate.
const ILINCA = { de: 'om:ilinca' };
const MARIA = { de: 'om:maria' };
function atelier() {
  const { r } = radacina();
  const loc = path.join(r, 'organizatii', 'atelier-nord');
  scrie(loc, {
    'loc.yaml': 'id: atelier-nord\nnume: "Atelier Nord"\nfel: organizatie\nadmin_agenti: ilinca\nsisteme_de_lucru:\n  minicrm: { nume: "MiniCRM", adresa: "https://crm.example/" }\n',
    'membri.yaml': 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n  - id: maria\n    nume: Maria Pop\n    nivel: membru\n',
    'roluri/productie/fisa.md': '---\nid: productie\ntitular: maria\nagent: false\n---\n',
    'operational/procese/comanda/proces.md': '---\nid: comanda\ntitlu: "Comandă"\nresponsabil: om:maria\ndeclansator:\n  fel: om\n---\n',
    'operational/procese/livrare/proces.md': '---\nid: livrare\ntitlu: "Livrare"\nresponsabil: om:maria\nsistem_de_lucru: minicrm\nactivitati: [predare]\n---\n',
    'operational/procese/livrare/activitati/predare.md': activitate('predare', { titlu: 'Predarea', rol: 'productie', fel: 'manual' }),
  });
  execFileSync('git', ['init', '-q'], { cwd: loc });
  return loc;
}
const taskInCaz = (loc, caz, titlu, cui, A = ILINCA) => T.creeaza(loc, { titlu, responsabil: cui, caz: caz.id }, A);
const incheieTask = (loc, t, A = ILINCA, rezultat = 'reusita') => {
  const x = T.gaseste(loc, t.id);
  return C.dupaInchidere(loc, T.incheie(loc, x.id, { versiune: x.versiune, rezultat, explicatie: rezultat === 'reusita' ? 'gata' : 'nu mai trebuie' }, A), {}, A);
};
const instantaneu = (loc, om) => require('../nucleu/contract').instantaneu(loc, { om, inchise: 0, instalarea: () => null });

test('S242: primul caz al unui proces doar numit se naște fără taskuri; organizația rămâne la nivelul 2', () => {
  const loc = atelier();
  const { caz, task } = C.deschide(loc, { proces: 'comanda', titlu: 'Comanda Brutăria Sud' }, ILINCA);
  assert.deepStrictEqual([task, caz.stare, caz.taskuri, caz.in_afara, C.faraStafeta(loc, caz)], [null, 'deschis', [], undefined, true]);
  const s = instantaneu(loc, 'ilinca');
  assert.deepStrictEqual(s.elemente.find((e) => e.cheie === `caz:${caz.id}`).campuri.faraStafeta, true);
  assert.strictEqual(s.loc.nivel.numar, 2);
  // prin caz.js, la fel
  const r = JSON.parse(execFileSync('node', [path.join(RADACINA, 'caz.js'), 'deschide', 'comanda', JSON.stringify({ titlu: 'Comanda Cofetăria Est' }), '--loc', loc], { env: { ...process.env, FOUNDEROS_OM: 'ilinca' } }).toString());
  assert.deepStrictEqual([r.task || null, r.caz.stare], [null, 'deschis']);
});

test('S243: taskurile cazului fără ștafetă intră în „Activitatea mea” a fiecăruia, cu „din cazul «…»”', () => {
  const loc = atelier();
  const { caz } = C.deschide(loc, { proces: 'comanda', titlu: 'Comanda Brutăria Sud' }, ILINCA);
  const a = taskInCaz(loc, caz, 'Confirmă cantitatea', 'om:ilinca');
  const b = taskInCaz(loc, caz, 'Coace tava de probă', 'om:maria');
  const pentru = (om) => instantaneu(loc, om).vederi.activitateaMea;
  assert.ok(pentru('ilinca').includes(`task:${a.id}`) && !pentru('ilinca').includes(`task:${b.id}`));
  assert.ok(pentru('maria').includes(`task:${b.id}`));
  const A = require('../nucleu/activitate');
  const rand = A.inLoc(loc, 'maria').randuri.find((x) => x.id === b.id);
  assert.strictEqual(rand.din, 'din cazul „Comanda Brutăria Sud” · Comandă');
  // regula din 17 nov. rămâne la cazurile cu ștafetă: taskul unei activități nu intră în „Activitatea mea”
  const yobi = radacina().yobi;
  const { task } = C.deschide(yobi, { proces: 'ofertare', titlu: 'Ofertă X' }, MADALINA);
  assert.ok(!instantaneu(yobi, 'madalina').vederi.activitateaMea.includes(`task:${task.id}`));
});

test('S244: ultimul task închis al cazului fără ștafetă: cazul rămâne deschis, răspunsul întreabă de închidere', () => {
  const loc = atelier();
  const { caz } = C.deschide(loc, { proces: 'comanda', titlu: 'Comanda Brutăria Sud' }, ILINCA);
  const a = taskInCaz(loc, caz, 'Confirmă cantitatea', 'om:ilinca');
  const b = taskInCaz(loc, caz, 'Coace', 'om:maria');
  assert.deepStrictEqual(incheieTask(loc, a), { urmator: null, cazInchis: false });
  // ultimul, și prin anulare
  assert.deepStrictEqual(incheieTask(loc, b, MARIA, 'anulata'), { urmator: null, cazInchis: false, ultimulTask: true, cazul: { id: caz.id, titlu: 'Comanda Brutăria Sud' } });
  assert.strictEqual(C.gaseste(loc, caz.id).stare, 'deschis');
  // prin task.js și prin contract, la fel
  const c = taskInCaz(loc, caz, 'Livrează', 'om:ilinca');
  const r = JSON.parse(execFileSync('node', [path.join(RADACINA, 'task.js'), 'incheie', c.id, JSON.stringify({ versiune: c.versiune, rezultat: 'reusita', explicatie: 'livrat' }), '--loc', loc], { env: { ...process.env, FOUNDEROS_OM: 'ilinca' } }).toString());
  assert.deepStrictEqual([r.ultimulTask, r.cazul], [true, { id: caz.id, titlu: 'Comanda Brutăria Sud' }]);
  const d = taskInCaz(loc, caz, 'Factura', 'om:ilinca');
  const K = require('../nucleu/contract');
  const o = K.executa(loc, 'task.incheie', { id: d.id, versiune: d.versiune, rezultat: 'reusita' }, ILINCA);
  assert.deepStrictEqual([o.ultimulTask, o.caz.cheie, o.cazInchis], [true, `caz:${caz.id}`, false]);
  // „Închide cazul”, cu rezultatul scris de om
  assert.strictEqual(C.inchide(loc, caz.id, { rezultat: 'Livrată și facturată.' }, ILINCA).stare, 'inchis');
});

test('S245: procesul numără cazurile din toate, deschise și închise', () => {
  const loc = atelier();
  for (let i = 1; i <= 5; i++) {
    const { caz } = C.deschide(loc, { proces: 'comanda', titlu: `Comanda ${i}` }, ILINCA);
    if (i <= 3) C.inchide(loc, caz.id, { rezultat: 'Livrată.' }, ILINCA);
  }
  const p = require('../nucleu/contract').instantaneu(loc, { om: 'ilinca', inchise: 0, instalarea: () => null }).elemente.find((e) => e.cheie === 'proces:comanda');
  assert.deepStrictEqual(p.campuri.cazuri, { deschise: 2, inchise: 3 });
});

test('S246: de la al cincilea caz închis al unui proces fără activități, golul „se poate scrie din ele”', () => {
  const M = require('../nucleu/model');
  const loc = atelier();
  const fa = (n) => { for (let i = 0; i < n; i++) C.inchide(loc, C.deschide(loc, { proces: 'comanda', titlu: `C${i}` }, ILINCA).caz.id, { rezultat: 'gata' }, ILINCA); };
  fa(M.PRAG_CAZURI_INCHISE - 1);
  assert.deepStrictEqual(M.goluriDinCazuri(loc), []);
  fa(1);
  assert.deepStrictEqual(M.goluriDinCazuri(loc), [{ grav: 'lamurit', element: 'proces:comanda', parte: null, intrebare: '5 cazuri închise și nicio activitate: procesul se poate scrie din ele.' }]);
  // golul e și în instantaneu, la proces, și în `model.js verifica`, „de lămurit”, fără să schimbe codul ieșirii
  const g = instantaneu(loc, 'ilinca').elemente.find((e) => e.cheie === 'proces:comanda').campuri.goluri;
  assert.ok(g.some((x) => x.intrebare === '5 cazuri închise și nicio activitate: procesul se poate scrie din ele.'));
  const v = require('../model').main(['verifica', '--loc', loc]);
  assert.match(v.text, /De lămurit \(proces:comanda\): 5 cazuri închise și nicio activitate: procesul se poate scrie din ele\./);
  assert.strictEqual(v.cod, v.probleme.length ? 1 : 0);
  // măsurătoarea ceasului le numără
  assert.ok(require('../nucleu/masuratori').MASURATORI['goluri-model'].masoara(loc, {}).lista.length >= 1);
});

test('S247: procesul primește activități; cazul deschis înainte rămâne fără ștafetă, cel nou primește taskul primei activități', () => {
  const loc = atelier();
  const { caz: vechi } = C.deschide(loc, { proces: 'comanda', titlu: 'Comanda veche' }, ILINCA);
  const t = taskInCaz(loc, vechi, 'Confirmă', 'om:ilinca');
  scrie(loc, {
    'operational/procese/comanda/proces.md': '---\nid: comanda\ntitlu: "Comandă"\nresponsabil: om:maria\ndeclansator:\n  fel: om\nactivitati: [preluare, coacere, livrare]\n---\n',
    'operational/procese/comanda/activitati/preluare.md': activitate('preluare', { titlu: 'Preluarea', rol: 'productie', fel: 'manual' }),
    'operational/procese/comanda/activitati/coacere.md': activitate('coacere', { titlu: 'Coacerea', rol: 'productie', fel: 'manual' }),
    'operational/procese/comanda/activitati/livrare.md': activitate('livrare', { titlu: 'Livrarea', rol: 'productie', fel: 'manual' }),
  });
  const { caz: nou, task } = C.deschide(loc, { proces: 'comanda', titlu: 'Comanda nouă' }, ILINCA);
  assert.deepStrictEqual([task.activitate, C.faraStafeta(loc, nou), C.faraStafeta(loc, C.gaseste(loc, vechi.id))], ['preluare', false, true]);
  // cel vechi tot nu se închide singur
  assert.strictEqual(incheieTask(loc, t).ultimulTask, true);
  assert.strictEqual(C.gaseste(loc, vechi.id).stare, 'deschis');
});

test('S248: taskul unui caz se dă doar unui membru al organizației', () => {
  const loc = atelier();
  const { caz } = C.deschide(loc, { proces: 'comanda', titlu: 'Comanda Brutăria Sud' }, ILINCA);
  assert.throws(() => taskInCaz(loc, caz, 'Transportul', 'om:vasile'), (e) => e.cod === 'validare' && e.message === '„vasile” nu e membru al organizației „Atelier Nord”: taskul unui caz se dă doar unui membru. Dacă munca e a cuiva din afară, procesul trebuie scris, cu activitatea lui.');
  const t = taskInCaz(loc, caz, 'Transportul', 'om:maria');
  assert.throws(() => T.modifica(loc, t.id, { versiune: t.versiune, responsabil: 'om:vasile' }, ILINCA), (e) => e.cod === 'validare' && /nu e membru/.test(e.message));
  // în afara unui caz, regula nu se schimbă
  assert.strictEqual(T.creeaza(loc, { titlu: 'Sună-l pe Vasile', responsabil: 'om:vasile' }, ILINCA).responsabil, 'om:vasile');
});

test('S261: cazul lucrat în afara MiniCRM se deschide fără task, chiar dacă procesul are activități, și ajunge la responsabilul procesului', () => {
  const loc = atelier();
  const { caz, task } = C.deschide(loc, { proces: 'livrare', titlu: 'Livrarea Brutăria Sud', inAfara: true }, ILINCA);
  assert.deepStrictEqual([task, caz.in_afara], [null, { sistem: 'minicrm', raspuns: null, adresa: null, la: null, de: null }]);
  assert.deepStrictEqual(C.gaseste(loc, caz.id).in_afara, caz.in_afara, 'se citește înapoi întocmai');
  // la Maria (responsabila procesului), în vederea „inAfara” și în rândurile din „Activitatea mea”; la Ilinca, nu
  assert.deepStrictEqual(instantaneu(loc, 'maria').vederi.inAfara, [`caz:${caz.id}`]);
  assert.deepStrictEqual(instantaneu(loc, 'ilinca').vederi.inAfara, []);
  const r = require('../nucleu/activitate').inLoc(loc, 'maria').in_afara;
  assert.deepStrictEqual(r.map((x) => [x.titlu, x.procesTitlu, x.sistem, x.sistemNume, x.deschisDe]), [['Livrarea Brutăria Sud', 'Livrare', 'minicrm', 'MiniCRM', 'Ilinca Marin']]);
  // niciun task pentru asta
  assert.deepStrictEqual(T.toate(loc).length, 0);
  const e = instantaneu(loc, 'maria').elemente.find((x) => x.cheie === `caz:${caz.id}`).campuri;
  assert.deepStrictEqual([e.inAfara.nume, e.faraStafeta], ['MiniCRM', true]);
  // la un proces din founderOS, „în afara sistemului” nu are sens
  assert.throws(() => C.deschide(loc, { proces: 'comanda', titlu: 'X', inAfara: true }, ILINCA), (x) => x.cod === 'validare' && /se lucrează aici, în founderOS/.test(x.message));
});

test('S262: „L-am trecut în MiniCRM”, cu adresa: rândul dispare; doar un om răspunde; null anulează', () => {
  const loc = atelier();
  const { caz } = C.deschide(loc, { proces: 'livrare', titlu: 'Livrarea Brutăria Sud', inAfara: true }, ILINCA);
  assert.throws(() => C.raspundeInAfara(loc, caz.id, { raspuns: 'trecut' }, { de: 'rol:productie' }), (e) => e.cod === 'interzis');
  assert.throws(() => C.raspundeInAfara(loc, caz.id, { raspuns: 'poate' }, MARIA), (e) => e.cod === 'validare');
  const X = C.raspundeInAfara(loc, caz.id, { raspuns: 'trecut', adresa: 'https://crm.example/livrari/42' }, MARIA);
  assert.deepStrictEqual([X.in_afara.raspuns, X.in_afara.adresa, X.in_afara.de, X.stare], ['trecut', 'https://crm.example/livrari/42', 'om:maria', 'deschis']);
  assert.match(X.in_afara.la, /^\d{4}-\d{2}-\d{2}T/);
  assert.deepStrictEqual(instantaneu(loc, 'maria').vederi.inAfara, []);
  // înapoi, cu null: rândul revine
  assert.deepStrictEqual(C.raspundeInAfara(loc, caz.id, { raspuns: null }, MARIA).in_afara, { sistem: 'minicrm', raspuns: null, adresa: null, la: null, de: null });
  assert.deepStrictEqual(instantaneu(loc, 'maria').vederi.inAfara, [`caz:${caz.id}`]);
  // prin contract și prin caz.js
  const K = require('../nucleu/contract');
  assert.strictEqual(K.executa(loc, 'caz.inAfara', { id: caz.id, raspuns: 'ramane' }, MARIA).element.campuri.inAfara.raspuns, 'ramane');
  assert.strictEqual(K.executa(loc, 'caz.inAfara', { id: caz.id, raspuns: 'trecut' }, { de: 'asistent:maria' }).eroare.cod, 'interzis');
  const j = JSON.parse(execFileSync('node', [path.join(RADACINA, 'caz.js'), 'in-afara', caz.id, JSON.stringify({ raspuns: 'trecut', adresa: 'https://crm.example/livrari/42' }), '--loc', loc], { env: { ...process.env, FOUNDEROS_OM: 'maria' } }).toString());
  assert.deepStrictEqual([j.in_afara.raspuns, j.in_afara.adresa],['trecut', 'https://crm.example/livrari/42']);
  // un caz care nu e în afara sistemului
  const { caz: c2 } = C.deschide(loc, { proces: 'comanda', titlu: 'Comanda' }, ILINCA);
  assert.throws(() => C.raspundeInAfara(loc, c2.id, { raspuns: 'ramane' }, MARIA), (e) => e.cod === 'validare');
});

test('S263: al treilea caz lucrat în afara MiniCRM în 30 de zile dă golul; cele trecute și cele vechi nu se numără', () => {
  const M = require('../nucleu/model');
  const loc = atelier();
  const p = M.proces(loc, 'livrare');
  const ids = [1, 2].map((i) => C.deschide(loc, { proces: 'livrare', titlu: `L${i}`, inAfara: true }, ILINCA).caz.id);
  assert.deepStrictEqual(M.goluriCazuri(loc, p), []);
  const trei = C.deschide(loc, { proces: 'livrare', titlu: 'L3', inAfara: true }, ILINCA).caz.id;
  assert.deepStrictEqual(M.goluriCazuri(loc, p).map((g) => g.intrebare), ['3 cazuri lucrate în afara MiniCRM în ultimele 30 de zile: de hotărât unde stă procesul.']);
  C.raspundeInAfara(loc, ids[0], { raspuns: 'trecut' }, MARIA);
  assert.deepStrictEqual(M.goluriCazuri(loc, p), [], 'cel trecut nu se mai numără');
  C.raspundeInAfara(loc, ids[0], { raspuns: 'ramane' }, MARIA);
  assert.strictEqual(M.goluriCazuri(loc, p).length, 1, '„rămâne aici” se numără');
  // peste 31 de zile, nimic
  const peste = new Date(Date.now() + 31 * 86400000);
  assert.deepStrictEqual(M.goluriCazuri(loc, p, { acum: peste }), []);
  assert.ok(trei);
});

test('S264: fără cererea „în afara sistemului”, un proces din alt sistem refuză ca azi și spune unde se lucrează', () => {
  const loc = atelier();
  assert.throws(() => C.deschide(loc, { proces: 'livrare', titlu: 'X' }, ILINCA), (e) => e.cod === 'validare' && e.message === 'Cazurile procesului „Livrare” se lucrează în MiniCRM: https://crm.example/. Programul nu le deschide aici; deschide cazul acolo.');
  let r;
  try { execFileSync('node', [path.join(RADACINA, 'caz.js'), 'deschide', 'livrare', JSON.stringify({ titlu: 'X' }), '--loc', loc], { env: { ...process.env, FOUNDEROS_OM: 'ilinca' } }); } catch (e) { r = JSON.parse(String(e.stdout)); }
  assert.match(r.mesaj, /se lucrează în MiniCRM/);
  assert.deepStrictEqual(C.toate(loc), []);
});

test('S265: sfârșitul ales la o decizie așteaptă celelalte taskuri deschise și închide cazul la ultimul', () => {
  const yobi = cuDecizie(radacina().yobi);
  const { caz, task: t1 } = C.deschide(yobi, { proces: 'ofertare', titlu: 'Ofertă E' }, MADALINA);
  const t = inchide(yobi, t1, 'preț').urmator;
  const liber = T.creeaza(yobi, { titlu: 'Arhivează mostrele', responsabil: 'om:madalina', caz: caz.id }, MADALINA);
  const I = T.incheie(yobi, t.id, { versiune: T.gaseste(yobi, t.id).versiune, rezultat: 'reusita', explicatie: 'prețul' }, MADALINA);
  const r = C.dupaInchidere(yobi, I, { iesire: 'nu acceptă' }, MADALINA);
  assert.deepStrictEqual(r, { urmator: null, cazInchis: false, mesaj: 'Cazul se închide cu „Client pierdut” când se închid și celelalte taskuri deschise ale lui.' });
  assert.deepStrictEqual([C.gaseste(yobi, caz.id).stare, C.gaseste(yobi, caz.id).sfarsit_ales], ['deschis', { id: 'pierdut', rezultat: 'Client pierdut: prețul', trimite: null }]);
  assert.deepStrictEqual(instantaneu(yobi, 'madalina').elemente.find((e) => e.cheie === `caz:${caz.id}`).campuri.sfarsitAles, { id: 'pierdut', rezultat: 'Client pierdut: prețul', trimite: null });
  const fin = incheieTask(yobi, liber, MADALINA);
  assert.strictEqual(fin.cazInchis, true);
  const X = C.gaseste(yobi, caz.id);
  assert.deepStrictEqual([X.stare, X.rezultat, X.sfarsit, X.sfarsit_ales], ['inchis', 'Client pierdut: prețul', 'pierdut', undefined]);
});

test('S266: taskul unei activități scoase se încheie fără eroare; cazul rămâne deschis, iar verificarea îl numără', () => {
  const M = require('../nucleu/model');
  const { yobi } = radacina();
  const { caz, task } = C.deschide(yobi, { proces: 'ofertare', titlu: 'Ofertă F' }, MADALINA);
  const pp = path.join(yobi, 'operational', 'procese', 'ofertare', 'proces.md');
  fs.writeFileSync(pp, fs.readFileSync(pp, 'utf8').replace('activitati: [calcul-pret, redactare, trimitere]', 'activitati: [redactare, trimitere]'));
  assert.deepStrictEqual(M.goluriCazuri(yobi, M.proces(yobi, 'ofertare')).map((g) => g.intrebare), ['Un caz deschis stă pe o activitate care nu mai e în proces.']);
  assert.deepStrictEqual(inchide(yobi, task, 'preț'), { urmator: null, cazInchis: false, mesaj: 'Activitatea „Calculul prețului” nu mai e în procesul „Ofertare”: cazul rămâne deschis. Închide-l sau pune un task.' });
  assert.strictEqual(C.gaseste(yobi, caz.id).stare, 'deschis');
  assert.match(require('../model').main(['verifica', '--loc', yobi]).text, /De lămurit \(proces:ofertare\): Un caz deschis stă pe o activitate care nu mai e în proces\./);
  // și când lipsește fișierul activității următoare
  const { task: t2 } = C.deschide(yobi, { proces: 'ofertare', titlu: 'Ofertă G' }, MADALINA);
  fs.rmSync(path.join(yobi, 'operational', 'procese', 'ofertare', 'activitati', 'trimitere.md'));
  assert.deepStrictEqual(inchide(yobi, t2, 'redactat'), { urmator: null, cazInchis: false, mesaj: 'Activitatea „trimitere” nu mai e în procesul „Ofertare”: cazul rămâne deschis. Închide-l sau pune un task.' });
  // „Ofertă G” stă pe „Redactarea”, care e tot în proces (fișierul lipsă al următoarei îl spune verificarea modelului)
  assert.deepStrictEqual(M.goluriCazuri(yobi, M.proces(yobi, 'ofertare')).map((g) => g.intrebare), ['Un caz deschis stă pe o activitate care nu mai e în proces.']);
  assert.ok(M.verifica(yobi).some((x) => /trimitere/.test(x)));
  // două cazuri pe activitatea scoasă
  fs.writeFileSync(pp, fs.readFileSync(pp, 'utf8').replace('activitati: [redactare, trimitere]', 'activitati: [trimitere]'));
  assert.deepStrictEqual(M.goluriCazuri(yobi, M.proces(yobi, 'ofertare')).map((g) => g.intrebare), ['2 cazuri deschise stau pe o activitate care nu mai e în proces.']);
});

test('cazuriText: „de” de la 20, ca în română', () => {
  const M = require('../nucleu/model');
  const loc = atelier();
  const p = M.proces(loc, 'comanda');
  const cazuri = (n) => Array.from({ length: n }, (_, i) => ({ id: `comanda-20261219-${String(i).padStart(8, 'a')}`, proces: 'comanda', stare: 'inchis', deschis_la: new Date().toISOString() }));
  const text = (n) => M.goluriCazuri(loc, p, { cazuri: cazuri(n), taskuri: [] })[0].intrebare;
  assert.strictEqual(text(19), '19 cazuri închise și nicio activitate: procesul se poate scrie din ele.');
  assert.strictEqual(text(20), '20 de cazuri închise și nicio activitate: procesul se poate scrie din ele.');
  assert.strictEqual(text(101), '101 cazuri închise și nicio activitate: procesul se poate scrie din ele.');
});

test('nivelul nu se schimbă: taskurile încheiate într-un caz fără ștafetă nu dau nivelul 4 și nu bifează „Primul proces”', () => {
  const loc = atelier();
  // doar „Comandă”, fără activități („Livrare” are una și ar fi el primul proces)
  fs.rmSync(path.join(loc, 'operational', 'procese', 'livrare'), { recursive: true });
  const { caz } = C.deschide(loc, { proces: 'comanda', titlu: 'Comanda Brutăria Sud' }, ILINCA);
  for (let i = 0; i < 3; i++) incheieTask(loc, taskInCaz(loc, caz, `Pasul ${i}`, 'om:ilinca'));
  C.inchide(loc, caz.id, { rezultat: 'gata' }, ILINCA);
  execFileSync('git', ['add', '-A'], { cwd: loc });
  assert.strictEqual(instantaneu(loc, 'ilinca').loc.nivel.numar, 2);
  assert.strictEqual(require('../nucleu/instalare').primulProces(loc), null);
});
