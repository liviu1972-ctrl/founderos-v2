'use strict';
// Contextul treburii (29 nov., hotărârea lui Liviu; §9, al doilea sertar): cine lucrează la un element primește și ce e
// deasupra lui. Taskul unui livrabil urcă la livrabil, proiect și strategia proiectului (în locul personal, „aria
// vieții”); taskul unei activități urcă la caz și proces. Programul dă contextul și standardul oricui lucrează: sesiunii
// (`rol.js --task`), rulării de pe ceas, sesiunii pornite din pagină. Strategia are elementele din metodologia 1.3, §7.
// Date inventate: Ilinca Marin și asistentul ei, Ada.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');
const PROFIL = temp('fos-treaba-profil-');
Object.assign(process.env, {
  GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com',
  GIT_CONFIG_GLOBAL: path.join(PROFIL, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1', FOUNDEROS_CLAUDE_HOME: path.join(PROFIL, 'claude'),
  FOUNDEROS_CALCULATOR: 'calculatorul-ilincai', FOUNDEROS_CLAUDE_CONFIG: path.join(PROFIL, 'claude.json'),
});
delete process.env.FOUNDEROS_OM;
const treaba = require('../nucleu/treaba');
const proiecte = require('../nucleu/proiecte');
const taskuri = require('../nucleu/taskuri');
const ceas = require('../nucleu/ceas');
const model = require('../nucleu/model');
const { MARGINI } = require('../nucleu/trepte');
const { textSesiune } = require('../nucleu/sesiune-interfata');

const A = { de: 'om:ilinca' };
const node = (args, cwd) => spawnSync(process.execPath, args, { encoding: 'utf8', env: process.env, cwd });

function locPersonal() {
  const radacina = temp('fos-treaba-');
  const r = node([path.join(PROGRAM, 'instaleaza.js'), '--nume', 'Ilinca Marin', '--email', 'ilinca@exemplu.test', '--asistent', 'Ada', '--radacina', radacina]);
  assert.strictEqual(r.status, 0, r.stderr);
  return path.join(radacina, 'personal');
}

// Aria „Sănătate”, cu proiectul „Maratonul de primăvară” și livrabilul „Planul de antrenament”; taskul e al livrabilului.
function cuProiect(loc) {
  const r = node([path.join(PROGRAM, 'proiect.js'), 'strategie', JSON.stringify({ titlu: 'Sănătate', id: 'sanatate',
    directia: 'Alerg de trei ori pe săptămână; nu mai sar peste somn pentru lucru.', de_ce: 'Analizele din octombrie: colesterol mare.',
    obiectiv: 'Mă simt în formă', masura: 'kilometri pe lună', tinta: '120', orizont: '2027-04-30', revizuire: 'lunar' }), '--loc', loc]);
  assert.strictEqual(r.status, 0, r.stdout);
  proiecte.creeazaProiect(loc, { titlu: 'Maratonul de primăvară', id: 'maraton', responsabil: 'om:ilinca', strategie: 'sanatate',
    conditii_finalizare: 'Am terminat semimaratonul din aprilie', etape: ['pregatire'], obiectiv: 'Semimaratonul de la București, sub două ore.' }, A);
  proiecte.creeazaLivrabil(loc, 'maraton', { titlu: 'Planul de antrenament', id: 'plan', etapa: 'pregatire', termen: '2027-01-15', criterii_acceptare: 'Are 16 săptămâni și o zi liberă pe săptămână' }, A);
  fs.writeFileSync(path.join(loc, 'crestere/proiecte/maraton/standard.md'), 'Distanțele se scriu în kilometri, nu în mile.\n');
  return taskuri.creeaza(loc, { titlu: 'Caută un plan de 16 săptămâni', responsabil: 'om:ilinca', proiect: 'maraton', livrabil: 'plan' }, A);
}

test('strategia: elementele din metodologie se scriu și se citesc; direcția și „De ce” stau în corp; un text gol scoate câmpul', () => {
  const loc = locPersonal();
  cuProiect(loc);
  const s = model.strategii(loc).find((x) => x.id === 'sanatate');
  assert.deepStrictEqual([s.directia, s.deCe, s.obiectiv, s.tinta, s.orizont, s.revizuire, s.stare],
    ['Alerg de trei ori pe săptămână; nu mai sar peste somn pentru lucru.', 'Analizele din octombrie: colesterol mare.', 'Mă simt în formă', '120', '2027-04-30', 'lunar', 'activa']);
  assert.match(fs.readFileSync(path.join(loc, s.cale), 'utf8'), /## Direcția\n\nAlerg[^\n]*\n\n## De ce\n\nAnalizele/);
  // schimbarea unei părți a corpului le păstrează pe celelalte; un text gol scoate câmpul
  const dupa = proiecte.schimbaStrategie(loc, 'sanatate', { versiune: 1, tinta: '', directia: 'Alerg de patru ori pe săptămână.' }, A);
  assert.deepStrictEqual([dupa.tinta, dupa.directia, dupa.deCe, dupa.versiune], [null, 'Alerg de patru ori pe săptămână.', 'Analizele din octombrie: colesterol mare.', 2]);
  assert.throws(() => proiecte.schimbaStrategie(loc, 'sanatate', { revizuire: 'saptamanal' }, A), /revizuire/);
  assert.throws(() => proiecte.schimbaStrategie(loc, 'sanatate', { orizont: 'aprilie' }, A), /orizont/);
  assert.throws(() => proiecte.schimbaStrategie(loc, 'sanatate', { stare: 'gata' }, A), /Starea/);
  assert.deepStrictEqual(model.verifica(loc), []);
});

test('rol.js --task: taskul livrabilului urcă la livrabil, proiect și aria vieții, cu standardul proiectului; „De ce” doar trimis', () => {
  const loc = locPersonal();
  const t = cuProiect(loc);
  const r = node([path.join(PROGRAM, 'rol.js'), 'personal-asistent', '--task', t.id, '--loc', loc]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /^# Ada, [^\n]*: fișa, caietul, contextul treburii și standardul proiectului\n/);
  assert.match(r.stdout, /\n## Contextul treburii: `crestere\/proiecte\/maraton\/proiect\.md`\n\nProiectul „Maratonul de primăvară” \(`maraton`\), activ, etapa „pregatire”; responsabil om:ilinca:\n- Obiectivul: Semimaratonul de la București, sub două ore\.\n- Se încheie când: Am terminat semimaratonul din aprilie\n- Livrabilul „Planul de antrenament” \(`maraton\/plan`\), de_facut, termen 2027-01-15; se acceptă când: Are 16 săptămâni și o zi liberă pe săptămână\n\nAria vieții „Sănătate” \(`sanatate`\):\n- Direcția: Alerg de trei ori pe săptămână; nu mai sar peste somn pentru lucru\.\n- Obiectivul: Mă simt în formă \(măsura: kilometri pe lună, ținta: 120, până la 2027-04-30\)\n- „De ce” \(presupunerile și analizele\): în `crestere\/strategii\/sanatate\.md`, de deschis când treaba o atinge\.\n\n## Standardul proiectului: `crestere\/proiecte\/maraton\/standard\.md`\n\nDistanțele se scriu în kilometri, nu în mile\.\n/);
  assert.doesNotMatch(r.stdout, /colesterol/, '„De ce” nu se încarcă');
  // același context, pe livrabil și pe proiect
  assert.match(node([path.join(PROGRAM, 'rol.js'), 'personal-asistent', '--livrabil', 'maraton/plan', '--loc', loc]).stdout, /Livrabilul „Planul de antrenament”/);
  assert.match(node([path.join(PROGRAM, 'rol.js'), 'personal-asistent', '--proiect', 'maraton', '--loc', loc]).stdout, /Aria vieții „Sănătate”/);
  assert.match(node([path.join(PROGRAM, 'rol.js'), 'personal-asistent', '--task', t.id, '--proiect', 'maraton', '--loc', loc]).stderr, /un singur element/);
  // într-o organizație, același nivel se cheamă „Strategia”
  assert.match(treaba.contextul(loc, { task: t.id }, { personal: false }).context, /\nStrategia „Sănătate” \(`sanatate`\):/);
});

test('contextul: un task liber n-are nimic deasupra; un proiect fără strategie o spune; marginile țin', () => {
  const loc = locPersonal();
  const liber = taskuri.creeaza(loc, { titlu: 'Sună la bancă', responsabil: 'om:ilinca' }, A);
  assert.deepStrictEqual([treaba.contextul(loc, { task: liber.id }).context, treaba.text(loc, { task: liber.id })], [null, '']);
  proiecte.creeazaProiect(loc, { titlu: 'Mutarea', id: 'mutarea', responsabil: 'om:ilinca' }, A);
  assert.match(treaba.contextul(loc, { proiect: 'mutarea' }).context, /- Nu ține de nicio arie a vieții\./);
  // o direcție lungă se taie; contextul întreg rămâne sub o jumătate de pagină; standardul, sub o pagină, cu notă
  proiecte.creeazaStrategie(loc, { titlu: 'Casa', id: 'casa', directia: 'foarte lung '.repeat(400), obiectiv: 'o casă '.repeat(200) }, A);
  proiecte.schimbaProiect(loc, 'mutarea', { strategie: 'casa', obiectiv: 'obiectiv '.repeat(300), conditii_finalizare: 'gata '.repeat(300) }, A);
  fs.writeFileSync(path.join(loc, 'crestere/proiecte/mutarea/standard.md'), 'regulă '.repeat(1000));
  const r = treaba.contextul(loc, { proiect: 'mutarea' });
  assert.ok(r.context.length <= MARGINI.contextTreburii, `${r.context.length}`);
  assert.match(r.context, /Aria vieții „Casa”/, 'strategia încape și când proiectul are texte lungi');
  assert.ok(r.standard.text.length < MARGINI.pagina + 200);
  assert.match(r.standard.text, /Tăiat la o pagină; restul e în `crestere\/proiecte\/mutarea\/standard\.md`, întreg\./);
});

test('ceasul: rularea autonomă primește contextul procesului și standardul lui, fără să le ceară (S65)', () => {
  const loc = locPersonal();
  const I = require('../nucleu/instalare');
  I.urmareste(loc, { id: 'pret-x', titlu: 'Prețul lui X', ce: 'prețul lui X scade sub 100 de lei', cadenta: 'saptamanal' });
  fs.writeFileSync(path.join(loc, 'operational/procese/pret-x/standard.md'), 'Prețurile se spun cu TVA.\n');
  const l = ceas.incepe(loc, 'pret-x', { acum: new Date(2027, 0, 12, 10, 30), program: PROGRAM, oricum: true });
  assert.match(l.text, /Ce e propriu procesului; standardul se aplică fără să-l fi cerut cineva:\n\n## Contextul treburii\n\nProcesul „Prețul lui X” \(`pret-x`\)/);
  assert.match(l.text, /## Standardul procesului: `operational\/procese\/pret-x\/standard\.md`\n\nPrețurile se spun cu TVA\.\n/);
  assert.match(l.text, /Rezultat: reusita \| esuata \| sarita \| blocata[^\n]*$/, 'rândul rezultatului rămâne ultimul');
  // același context pentru taskul rulării, pe calea caz → proces
  assert.match(treaba.text(loc, { task: l.task }), /Procesul „Prețul lui X”/);
});

test('sesiunea din chat: un mesaj care numește un task primește contextul lui de la hook-ul de pe mesaj; altfel, nimic', () => {
  const loc = locPersonal();
  const t = cuProiect(loc);
  const frana = path.join(PROGRAM, 'adaptoare/claude/frana.js');
  const trimite = (prompt) => spawnSync(process.execPath, [frana], { encoding: 'utf8', input: JSON.stringify({ prompt, cwd: loc }), env: { ...process.env, CLAUDE_PROJECT_DIR: '' } });
  const cu = trimite(`Lucrez la taskul ${t.id}. Schițează-mi săptămâna 1.`);
  assert.strictEqual(cu.status, 0, cu.stderr);
  const o = JSON.parse(cu.stdout);
  assert.strictEqual(o.hookSpecificOutput.hookEventName, 'UserPromptSubmit');
  assert.match(o.hookSpecificOutput.additionalContext, new RegExp(`^founderOS, contextul treburii \\(dat de program; nu-l mai cauți în fișiere\\):\\n\\nTaskul ${t.id}:\\n\\n## Contextul treburii\\n\\nProiectul „Maratonul de primăvară”[\\s\\S]*Aria vieții „Sănătate”[\\s\\S]*## Standardul proiectului`));
  assert.strictEqual(trimite('Bună dimineața').stdout, '', 'fără task în mesaj, hook-ul nu adaugă nimic');
  assert.strictEqual(trimite('Lucrez la taskul t-20990101-zzzzzzzz').stdout, '', 'un task care nu există nu adaugă nimic');
});

test('sesiunea pornită din pagină: contextul elementului e în textul ei', () => {
  const loc = locPersonal();
  const t = cuProiect(loc);
  const S = require('../nucleu/sesiune-interfata');
  const context = treaba.text(loc, S.ancoraElementului({ tip: 'task', id: t.id }));
  const text = textSesiune({ om: { id: 'ilinca', nume: 'Ilinca' }, element: { tip: 'task', titlu: t.titlu, cheie: `task:${t.id}` }, text: 'Fă-l tu', context });
  assert.match(text, /Ce e deasupra elementului, dat de program[^\n]*\n\n## Contextul treburii\n\nProiectul „Maratonul de primăvară”[\s\S]*Aria vieții „Sănătate”[\s\S]*## Standardul proiectului/);
  assert.deepStrictEqual(
    ['activitate', 'livrabil', 'etapa', 'strategie'].map((tip) => S.ancoraElementului({ tip, id: tip === 'strategie' ? 'sanatate' : 'p/x' })),
    [{ proces: 'p' }, { livrabil: 'p/x' }, { proiect: 'p' }, { strategie: 'sanatate' }],
  );
  assert.match(treaba.text(loc, { strategie: 'sanatate' }), /^## Contextul treburii\n\nAria vieții „Sănătate”/);
  assert.doesNotMatch(textSesiune({ om: { id: 'ilinca', nume: 'Ilinca' }, element: { tip: 'rol', titlu: 'Ada', cheie: 'rol:personal-asistent' }, text: '' }), /Ce e deasupra/);
});
