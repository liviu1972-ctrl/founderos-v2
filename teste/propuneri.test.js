'use strict';
// Diagrama procesului, partea a doua (docs/diagrama-procesului.md, punctul 3; raportul 34a): propunerea de schimbare a
// modelului, făcută de agent din aplicație. Ce se cere: modelul rămâne neschimbat pentru ceilalți cât e deschisă;
// supraviețuiește reîncărcării; „Păstrează” scrie și comite doar fișierele ei, cu omul ca autor și cu observația din
// care vine; „Renunță” nu lasă nimic; lucrul nesalvat al altei sesiuni rămâne neatins (pachetul 17); un membru fără
// drept o trimite ca observație, iar un administrator o păstrează de acolo. Plus „nesigur” și „cum a fost”.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const http = require('http');
const { execFileSync } = require('child_process');

Object.assign(process.env, { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com', FOUNDEROS_OM: 'liviu' });
process.env.FOUNDEROS_PROPUNERI = temp('fos-propuneri-');
process.env.FOUNDEROS_STARE = temp('fos-stare-34-');
const Pr = require('../nucleu/propuneri');
const C = require('../nucleu/contract');
const model = require('../nucleu/model');
const forma = require('../contract/verifica');

const git = (loc, ...a) => execFileSync('git', ['-C', loc, ...a], { encoding: 'utf8' }).trim();
function scrie(dir, fisiere) {
  for (const [rel, text] of Object.entries(fisiere)) {
    if (text === null) { fs.rmSync(path.join(dir, rel), { force: true }); continue; }
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
}
const PROCES = '---\nid: contractare\ntitlu: "Contractare client"\nrezultat: "contract semnat"\nactivitati: [cotatie, oferta, contract]\nsfarsituri:\n  - { id: semnat, titlu: "Contract semnat", fel: rezultat }\n---\n';
const act = (id, titlu, rol = 'vanzari') => `---\nid: ${id}\ntitlu: "${titlu}"\nrol: ${rol}\nfel_de_lucru: asistat\n---\n`;

// SalesONE în mic: Liviu și Mădălina sunt administratori, Andreea nu; un proces cu trei activități, într-un repo Git.
function locul() {
  const loc = temp('fos-34-');
  scrie(loc, {
    'loc.yaml': 'id: salesmic\nnume: "Sales mic"\nfel: organizatie\nlimba: ro\nadmin_agenti: liviu\n',
    'membri.yaml': 'membri:\n  - id: liviu\n    nume: Liviu\n    nivel: admin\n  - id: madalina\n    nume: Mădălina\n    nivel: admin\n  - id: andreea\n    nume: Andreea\n    nivel: standard\n',
    'roluri/vanzari/fisa.md': '---\nid: vanzari\nfunctie: "Manager de cont"\ntitular: andreea\n---\n',
    'roluri/director/fisa.md': '---\nid: director\nfunctie: "Director vânzări"\ntitular: madalina\n---\n',
    'operational/procese/contractare/proces.md': PROCES,
    'operational/procese/contractare/activitati/cotatie.md': act('cotatie', 'Cotație'),
    'operational/procese/contractare/activitati/oferta.md': act('oferta', 'Ofertă'),
    'operational/procese/contractare/activitati/contract.md': act('contract', 'Contract', 'director'),
  });
  git(loc, 'init', '-q', '-b', 'main');
  git(loc, 'add', '-A');
  git(loc, 'commit', '-q', '-m', 'început');
  return loc;
}
// Ce face agentul pe copie: după ofertă, decizia reducerii și aprobarea Mădălinei (scenariul 4).
function schimbaCopia(m) {
  const d = path.join(m.dir, 'model', 'operational', 'procese', 'contractare');
  scrie(d, {
    'proces.md': PROCES.replace('activitati: [cotatie, oferta, contract]', 'activitati: [cotatie, oferta, contract]\nsubprocese:\n  - { id: reducere, titlu: "Aprobarea reducerii", responsabil: director, cand: "reducere peste 10%", activitati: [aprobare-reducere], apoi: contract }'),
    'activitati/oferta.md': '---\nid: oferta\ntitlu: "Ofertă"\nrol: vanzari\nfel_de_lucru: asistat\ndecizie:\n  intrebare: "Clientul cere reducere peste 10%?"\n  iesiri:\n    - { eticheta: "nu", duce: mai-departe }\n    - { eticheta: "da", duce: "subproces:reducere" }\n---\n',
    'activitati/aprobare-reducere.md': '---\nid: aprobare-reducere\ntitlu: "Aprobarea reducerii"\nrol: director\nfel_de_lucru: manual\nnesigur:\n  - { parte: rol, intrebare: "Aprobă Mădălina sau Liviu?" }\n---\n',
  });
}
const vazut = (loc) => C.instantaneu(loc, { inchise: 0, om: 'andreea' }).elemente.filter((e) => e.cheie.includes('contractare')).map((e) => e.cheie);

test('propunerea: copia procesului în afara locului; ceilalți și cazurile văd modelul neschimbat; reîncărcarea o găsește', () => {
  const loc = locul();
  const inainte = vazut(loc);
  const m = Pr.creeaza(loc, { om: 'liviu', proces: 'contractare', din: 'observatie:2026-11-17-reducere' });
  assert.ok(!m.dir.startsWith(loc), 'folderul propunerii nu e în loc');
  assert.deepStrictEqual(Pr.schimbate(loc, m), [], 'o propunere nouă nu schimbă nimic');
  schimbaCopia(m);
  // modelul organizației: neschimbat, pentru oricine îl citește (ceilalți membri, cazurile, ceasul)
  assert.deepStrictEqual(vazut(loc), inainte);
  assert.strictEqual(git(loc, 'status', '--porcelain'), '', 'nimic nou în loc');
  // „reîncărcarea”: lista citită din nou de pe disc are propunerea, cu procesul schimbat
  const [p] = C.propunerile(loc, { om: 'liviu' }).propuneri;
  assert.deepStrictEqual(forma.verificaPropuneri(C.propunerile(loc, { om: 'liviu' })), []);
  assert.strictEqual(p.id, m.id);
  assert.strictEqual(p.din, 'observatie:2026-11-17-reducere');
  assert.ok(p.elemente.some((e) => e.cheie === 'activitate:contractare/aprobare-reducere'));
  assert.ok(p.elemente.some((e) => e.cheie === 'subproces:contractare/reducere'));
  assert.deepStrictEqual(p.schimbate, ['operational/procese/contractare/activitati/aprobare-reducere.md', 'operational/procese/contractare/activitati/oferta.md', 'operational/procese/contractare/proces.md']);
  assert.deepStrictEqual(p.erori, []);
  assert.strictEqual(p.poatePastra, true);
  // „nesigur”: ce a ghicit agentul, cu întrebarea lui, e un gol al procesului propus
  const pr = p.elemente.find((e) => e.tip === 'proces');
  assert.deepStrictEqual(pr.campuri.goluri.filter((g) => g.grav === 'nesigur'), [{ grav: 'nesigur', element: 'activitate:contractare/aprobare-reducere', parte: 'rol', intrebare: 'Aprobă Mădălina sau Liviu?' }]);
  // alt om nu vede propunerea lui Liviu
  assert.deepStrictEqual(C.propunerile(loc, { om: 'madalina' }).propuneri, []);
});

test('„Păstrează”: scrie și comite doar fișierele propunerii, cu omul ca autor și cu observația; lucrul nesalvat al altei sesiuni rămâne', () => {
  const loc = locul();
  const m = Pr.creeaza(loc, { om: 'liviu', proces: 'contractare', din: 'observatie:2026-11-17-reducere' });
  schimbaCopia(m);
  Pr.actualizeaza(m, { rezumat: 'După ofertă, o reducere peste 10% o aprobă directorul de vânzări.' });
  // lucrul nesalvat al altei sesiuni din același loc: un fișier schimbat și unul nou
  scrie(loc, { 'roluri/vanzari/fisa.md': '---\nid: vanzari\nfunctie: "Manager de cont"\ntitular: andreea\nse_ocupa_de: "clienții"\n---\n', 'memorie/nota.md': 'nota altei sesiuni\n' });
  const r = Pr.pastreaza(loc, { om: 'liviu', id: m.id });
  assert.strictEqual(r.comis, true);
  assert.deepStrictEqual(git(loc, 'show', '--name-only', '--format=', 'HEAD').split('\n').sort(), r.fisiere);
  assert.strictEqual(git(loc, 'log', '-1', '--format=%an'), 'Liviu', 'autorul e omul care a păstrat');
  assert.match(git(loc, 'log', '-1', '--format=%s'), /^Schimbarea procesului „Contractare client”, păstrată de Liviu: După ofertă, o reducere peste 10% o aprobă directorul de vânzări\. \(din observația 2026-11-17-reducere\)$/);
  assert.strictEqual(git(loc, 'status', '--porcelain'), 'M roluri/vanzari/fisa.md\n?? memorie/', 'lucrul altei sesiuni a rămas nesalvat, neatins');
  assert.ok(fs.readFileSync(path.join(loc, 'roluri/vanzari/fisa.md'), 'utf8').includes('clienții'));
  assert.ok(!fs.existsSync(m.dir), 'propunerea păstrată nu mai e propunere');
  assert.ok(vazut(loc).includes('activitate:contractare/aprobare-reducere'), 'acum o văd toți');
  assert.deepStrictEqual(C.propunerile(loc, { om: 'liviu' }).propuneri, []);
  // istoricul: schimbarea apare la „Ce s-a schimbat”, cu Liviu
  assert.strictEqual(C.instantaneu(loc, { om: 'liviu' }).schimbari[0].cine, 'Liviu');
});

test('„Renunță” nu lasă nimic: nici în loc, nici în folderul propunerilor', () => {
  const loc = locul();
  const m = Pr.creeaza(loc, { om: 'liviu', proces: 'contractare' });
  schimbaCopia(m);
  const head = git(loc, 'rev-parse', 'HEAD');
  Pr.renunta(loc, { om: 'liviu', id: m.id });
  assert.ok(!fs.existsSync(m.dir));
  assert.deepStrictEqual(fs.readdirSync(Pr.dirOmului(loc, 'liviu')), []);
  assert.strictEqual(git(loc, 'rev-parse', 'HEAD'), head);
  assert.strictEqual(git(loc, 'status', '--porcelain'), '');
  assert.throws(() => Pr.renunta(loc, { om: 'liviu', id: m.id }), (e) => e.cod === 'inexistent');
});

test('„Păstrează” se oprește dacă procesul s-a schimbat între timp sau are lucru nesalvat al altei sesiuni', () => {
  const loc = locul();
  const m = Pr.creeaza(loc, { om: 'liviu', proces: 'contractare' });
  schimbaCopia(m);
  // lucru nesalvat în același fișier: nu se ia și nu se strică
  const oferta = path.join(loc, 'operational/procese/contractare/activitati/oferta.md');
  const scrisDeAlta = act('oferta', 'Ofertă fermă');
  fs.writeFileSync(oferta, scrisDeAlta);
  assert.throws(() => Pr.pastreaza(loc, { om: 'liviu', id: m.id }), (e) => e.cod === 'conflict' && /s-a schimbat de când/.test(e.message));
  assert.strictEqual(fs.readFileSync(oferta, 'utf8'), scrisDeAlta, 'lucrul celeilalte sesiuni a rămas');
  // același conținut ca la început, dar nesalvat: tot nu se comite peste el
  const m2 = Pr.creeaza(loc, { om: 'liviu', proces: 'contractare' });
  schimbaCopia(m2);
  assert.throws(() => Pr.pastreaza(loc, { om: 'liviu', id: m2.id }), (e) => e.cod === 'conflict' && /lucru nesalvat/.test(e.message));
  assert.ok(fs.existsSync(m2.dir), 'propunerea rămâne, de păstrat după');
});

test('membrul fără drept: nu păstrează; trimite propunerea ca observație, iar Mădălina o păstrează din Jurnal', () => {
  const loc = locul();
  const m = Pr.creeaza(loc, { om: 'andreea', proces: 'contractare' });
  schimbaCopia(m);
  Pr.actualizeaza(m, { rezumat: 'Reducerea peste 10% o aprobă Mădălina.', conversatie: [{ de: 'om', text: 'după ofertă, reducerea peste 10% o aprobă Mădălina', la: '2026-11-17T10:00:00Z' }] });
  assert.strictEqual(C.propunerile(loc, { om: 'andreea' }).propuneri[0].poatePastra, false);
  assert.throws(() => Pr.pastreaza(loc, { om: 'andreea', id: m.id }), (e) => e.cod === 'interzis');
  const { observatie } = Pr.trimite(loc, { om: 'andreea', id: m.id });
  assert.ok(!fs.existsSync(m.dir));
  const o = C.instantaneu(loc, { om: 'madalina' }).elemente.find((e) => e.cheie === observatie);
  assert.strictEqual(o.campuri.de, 'om:andreea');
  assert.strictEqual(o.campuri.despre, 'proces:contractare');
  assert.match(o.campuri.text, /Reducerea peste 10% o aprobă Mădălina/);
  assert.strictEqual(git(loc, 'status', '--porcelain'), '', 'observația și schimbarea atașată sunt comise');
  assert.deepStrictEqual(vazut(loc).includes('activitate:contractare/aprobare-reducere'), false, 'modelul nu s-a schimbat');
  // Mădălina (administrator) o vede atașată și o păstrează
  const [a] = C.propunerile(loc, { om: 'madalina' }).propuneri;
  assert.strictEqual(a.observatie, observatie);
  assert.strictEqual(a.de, 'om:andreea');
  assert.strictEqual(a.poatePastra, true);
  assert.ok(a.elemente.some((e) => e.cheie === 'activitate:contractare/aprobare-reducere'));
  const r = Pr.pastreaza(loc, { om: 'madalina', id: a.id, observatie });
  assert.strictEqual(git(loc, 'log', '-1', '--format=%an'), 'Mădălina');
  assert.match(git(loc, 'log', '-1', '--format=%s'), /păstrată de Mădălina, propusă de Andreea: Reducerea peste 10% o aprobă Mădălina\. \(din observația /);
  assert.ok(r.fisiere.length === 3);
  const inchisa = C.instantaneu(loc, { om: 'madalina' }).elemente.find((e) => e.cheie === observatie);
  assert.deepStrictEqual([inchisa.stare, inchisa.campuri.urmare], ['inchisa', 'ajustare']);
  assert.strictEqual(git(loc, 'status', '--porcelain'), '');
  assert.ok(vazut(loc).includes('activitate:contractare/aprobare-reducere'));
  assert.deepStrictEqual(C.propunerile(loc, { om: 'madalina' }).propuneri, [], 'atașamentul s-a dus odată cu hotărârea');
});

test('„cum a fost”: procesul la o dată din trecut, din Git, cu activitățile de atunci', () => {
  const loc = temp('fos-34-istoric-');
  const env = (zi) => ({ ...process.env, GIT_AUTHOR_DATE: `${zi}T10:00:00`, GIT_COMMITTER_DATE: `${zi}T10:00:00` });
  scrie(loc, {
    'loc.yaml': 'id: salesmic\nnume: "Sales mic"\nfel: organizatie\nlimba: ro\n',
    'roluri/vanzari/fisa.md': '---\nid: vanzari\nfunctie: "Manager de cont"\ntitular: liviu\n---\n',
    'operational/procese/contractare/proces.md': PROCES.replace('activitati: [cotatie, oferta, contract]', 'activitati: [cotatie, contract]'),
    'operational/procese/contractare/activitati/cotatie.md': act('cotatie', 'Cotație'),
    'operational/procese/contractare/activitati/contract.md': act('contract', 'Contract'),
  });
  git(loc, 'init', '-q', '-b', 'main');
  git(loc, 'add', '-A');
  execFileSync('git', ['-C', loc, 'commit', '-q', '-m', 'august'], { env: env('2026-08-17') });
  scrie(loc, { 'operational/procese/contractare/proces.md': PROCES, 'operational/procese/contractare/activitati/oferta.md': act('oferta', 'Ofertă') });
  git(loc, 'add', '-A');
  execFileSync('git', ['-C', loc, 'commit', '-q', '-m', 'noiembrie'], { env: env('2026-11-10') });
  const r = C.procesLa(loc, 'contractare', '2026-09-01');
  assert.deepStrictEqual(forma.verificaProcesLa(r), []);
  assert.strictEqual(r.din, new Date('2026-08-17T10:00:00').toISOString().replace(/\.\d{3}Z$/, 'Z'));
  assert.deepStrictEqual(r.elemente.filter((e) => e.tip === 'activitate').map((e) => e.id), ['contractare/cotatie', 'contractare/contract'], 'oferta nu era');
  assert.deepStrictEqual(C.procesLa(loc, 'contractare', '2026-11-17').elemente.filter((e) => e.tip === 'activitate').map((e) => e.id), ['contractare/cotatie', 'contractare/oferta', 'contractare/contract']);
  assert.throws(() => C.procesLa(loc, 'contractare', '2026-01-01'), (e) => e.cod === 'inexistent');
  // un moment al zilei: în ziua schimbării, înainte de ea, procesul era cel vechi
  assert.deepStrictEqual(C.procesLa(loc, 'contractare', '2026-11-10T09:59').elemente.filter((e) => e.tip === 'activitate').length, 2);
  assert.deepStrictEqual(C.procesLa(loc, 'contractare', '2026-11-10T10:00').elemente.filter((e) => e.tip === 'activitate').length, 3);
  assert.throws(() => C.procesLa(loc, 'contractare', 'ieri'), (e) => e.cod === 'validare');
  // modelul de azi a rămas cum e (suprapunerea ține doar cât citirea)
  assert.deepStrictEqual(model.activitati(loc, 'contractare').map((a) => a.id), ['cotatie', 'oferta', 'contract']);
});

test('suprapunerea: fișierele date stau peste cele din loc doar cât ține citirea; un proces nou apare, unul scos dispare', () => {
  const loc = locul();
  const nou = { 'operational/procese/mostre/proces.md': '---\ntitlu: "Mostre"\nstare: proba\nactivitati: [trimitere]\n---\n', 'operational/procese/mostre/activitati/trimitere.md': act('trimitere', 'Trimiterea mostrelor') };
  const ids = model.cuSuprapunere(loc, nou, () => model.procese(loc).map((p) => p.id));
  assert.deepStrictEqual(ids, ['contractare', 'mostre']);
  assert.deepStrictEqual(model.procese(loc).map((p) => p.id), ['contractare']);
  const fara = model.cuSuprapunere(loc, { 'operational/procese/contractare/activitati/oferta.md': null }, () => model.verifica(loc));
  assert.ok(fara.some((x) => /activitatea „oferta” nu are fișier/.test(x)));
  // „nesigur” la proces, cu `la` greșit, se spune la verificare
  const gresit = model.cuSuprapunere(loc, { 'operational/procese/contractare/proces.md': PROCES.replace('---\n\n', '').replace(/---\n$/, 'nesigur:\n  - { la: "subproces:nu-e", intrebare: "Unde?" }\n---\n') }, () => model.verifica(loc));
  assert.ok(gresit.some((x) => /nesigur: subprocesul „nu-e” nu e în proces/.test(x)), gresit.join('\n'));
});

// ---------- Prin server: agentul simulat lucrează pe copie ----------

// Un „claude” simulat care face ce face agentul: găsește folderul propunerii (după --add-dir) și schimbă copia.
function agentSimulat() {
  const dir = temp('fos-agent-simulat-');
  const jurnal = path.join(dir, 'apeluri.json');
  const script = path.join(dir, 'claude.js');
  fs.writeFileSync(script, `const fs=require('fs'),path=require('path');let i='';process.stdin.on('data',d=>i+=d);process.stdin.on('end',()=>{
const a=process.argv.slice(2);const d=a[a.indexOf('--add-dir')+1];
const f=path.join(d,'model','operational','procese','contractare','activitati','mostre.md');
fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,'---\\nid: mostre\\ntitlu: "Mostre"\\nnesigur:\\n  - { parte: rol, intrebare: "Cine trimite mostrele?" }\\n---\\n');
const p=path.join(d,'model','operational','procese','contractare','proces.md');fs.writeFileSync(p,fs.readFileSync(p,'utf8').replace('[cotatie, oferta, contract]','[cotatie, mostre, oferta, contract]'));
let l=[];try{l=JSON.parse(fs.readFileSync(${JSON.stringify(jurnal)},'utf8'))}catch{}l.push({args:a,stdin:i});fs.writeFileSync(${JSON.stringify(jurnal)},JSON.stringify(l));
process.stdout.write(JSON.stringify({result:'Am pus „Mostre” după cotație.\\nO întrebare e pe diagramă.',total_cost_usd:0.42,session_id:'ses-1',is_error:false}));});`);
  return { exe: [process.execPath, script], apeluri: () => JSON.parse(fs.readFileSync(jurnal, 'utf8')) };
}
function cerere(port, cheie, metoda, cale, corp) {
  return new Promise((rezolva, respinge) => {
    const date = corp === undefined ? null : Buffer.from(JSON.stringify(corp));
    const r = http.request({ host: '127.0.0.1', port, path: cale, method: metoda, headers: { Host: `127.0.0.1:${port}`, 'x-cheie': cheie, 'Content-Type': 'application/json', ...(date ? { 'Content-Length': date.length } : {}) } }, (res) => {
      let t = '';
      res.on('data', (b) => { t += b; });
      res.on('end', () => rezolva({ cod: res.statusCode, json: JSON.parse(t) }));
    });
    r.on('error', respinge);
    if (date) r.write(date);
    r.end();
  });
}
const asteapta = async (cond, ms = 15000) => { const t0 = Date.now(); while (!(await cond())) { if (Date.now() - t0 > ms) throw new Error('timp depășit'); await new Promise((r) => setTimeout(r, 60)); } };

test('prin server: cererea omului pornește asistentul pe copie, cu locul arătat; a doua cerere continuă aceeași sesiune; imaginea ajunge la asistent', async () => {
  const loc = locul();
  // rolul are agent în loc (cum îl scrie adaptorul la pornirea unei sesiuni)
  scrie(loc, { '.claude/agents/vanzari.md': '---\nname: vanzari\n---\n' });
  const ag = agentSimulat();
  const srv = require('../nucleu/server-interfata').creeazaServer({ loc, port: 0, om: 'liviu', claudeExe: ag.exe });
  await srv.porneste();
  const port = srv.port;
  try {
    const r = await cerere(port, srv.cheie, 'POST', '/server/propunere', { proces: 'contractare', text: 'și mai e treaba cu mostrele', loc: 'între „Cotație” și „Ofertă”' });
    assert.strictEqual(r.cod, 202, JSON.stringify(r.json));
    assert.strictEqual(r.json.rol, 'vanzari');
    await asteapta(async () => (await cerere(port, srv.cheie, 'GET', `/server/sesiune/${r.json.lucrare}`)).json.stare !== 'lucreaza');
    const [p] = (await cerere(port, srv.cheie, 'GET', '/contract/propuneri')).json.propuneri;
    assert.strictEqual(p.stare, 'gata');
    assert.strictEqual(p.rezumat, 'Am pus „Mostre” după cotație.');
    assert.deepStrictEqual(p.conversatie.map((x) => [x.de, x.loc]), [['om', 'între „Cotație” și „Ofertă”'], ['agent', null]]);
    assert.strictEqual(p.conversatie[1].cost, 0.42);
    assert.ok(p.elemente.some((e) => e.cheie === 'activitate:contractare/mostre'));
    const pr = p.elemente.find((e) => e.tip === 'proces');
    assert.ok(pr.campuri.goluri.some((g) => g.grav === 'nesigur' && g.intrebare === 'Cine trimite mostrele?'));
    const [a1] = ag.apeluri();
    assert.ok(a1.args.includes('--add-dir') && a1.args.includes('Edit(./operational/**)') && !a1.args.includes('--resume'));
    assert.match(a1.stdin, /între „Cotație” și „Ofertă”/);
    assert.match(a1.stdin, /nesigur/);
    assert.strictEqual(git(loc, 'status', '--porcelain').split('\n').filter((x) => /operational/.test(x)).length, 0, 'modelul din loc nu s-a atins');
    // răspunsul la întrebarea de pe „?”: aceeași propunere, aceeași sesiune
    const r2 = await cerere(port, srv.cheie, 'POST', '/server/propunere', { propunere: p.id, text: 'Le trimite Andreea.', loc: 'întrebarea: „Cine trimite mostrele?”' });
    assert.strictEqual(r2.cod, 202, JSON.stringify(r2.json));
    await asteapta(async () => (await cerere(port, srv.cheie, 'GET', `/server/sesiune/${r2.json.lucrare}`)).json.stare !== 'lucreaza');
    const a2 = ag.apeluri()[1];
    assert.strictEqual(a2.args[a2.args.indexOf('--resume') + 1], 'ses-1');
    assert.match(a2.stdin, /continuă pe aceeași propunere/);
    // o imagine: ajunge în folderul propunerii, iar agentul primește calea ei
    // o imagine JPEG mică, făcută aici: `lucru/` nu e în depozit, deci o clonă (Linux-ul din cloud, 9 dec.) n-o are
    const img = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
    const r3 = await cerere(port, srv.cheie, 'POST', '/server/propunere', { proces: 'contractare', text: '', imagine: { tip: 'image/jpeg', date: img.toString('base64') } });
    assert.strictEqual(r3.cod, 202, JSON.stringify(r3.json));
    assert.strictEqual(r3.json.propunere, p.id, 'pe un proces cu propunere deschisă, cererea merge pe ea');
    await asteapta(async () => (await cerere(port, srv.cheie, 'GET', `/server/sesiune/${r3.json.lucrare}`)).json.stare !== 'lucreaza');
    assert.match(ag.apeluri()[2].stdin, /imagine\.jpg/);
    // „Renunță” prin server
    const rr = await cerere(port, srv.cheie, 'POST', `/server/propunere/${p.id}/renunta`, {});
    assert.strictEqual(rr.cod, 200);
    assert.deepStrictEqual((await cerere(port, srv.cheie, 'GET', '/contract/propuneri')).json.propuneri, []);
    // „cum a fost”, prin server, și o zi greșită
    // ziua locală (36a: cu `toISOString`, între miezul nopții și 02:00 la București, era încă ieri în UTC: 404)
    const a = new Date();
    const z = `${a.getFullYear()}-${String(a.getMonth() + 1).padStart(2, '0')}-${String(a.getDate()).padStart(2, '0')}`;
    assert.strictEqual((await cerere(port, srv.cheie, 'GET', `/contract/proces-la?proces=contractare&la=${z}`)).cod, 200);
    assert.strictEqual((await cerere(port, srv.cheie, 'GET', '/contract/proces-la?proces=contractare&la=ieri')).cod, 400);
  } finally { await srv.opreste(); }
});

test('prin server: Andreea nu poate păstra (403); o trimite ca observație', async () => {
  const loc = locul();
  const srv = require('../nucleu/server-interfata').creeazaServer({ loc, port: 0, om: 'andreea', claudeExe: agentSimulat().exe });
  await srv.porneste();
  try {
    const m = Pr.creeaza(loc, { om: 'andreea', proces: 'contractare' });
    schimbaCopia(m);
    const r = await cerere(srv.port, srv.cheie, 'POST', `/server/propunere/${m.id}/pastreaza`, {});
    assert.strictEqual(r.cod, 403);
    const t = await cerere(srv.port, srv.cheie, 'POST', `/server/propunere/${m.id}/trimite`, {});
    assert.strictEqual(t.cod, 200, JSON.stringify(t.json));
    assert.match(t.json.observatie, /^observatie:/);
  } finally { await srv.opreste(); }
});
