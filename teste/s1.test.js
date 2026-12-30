'use strict';
// S1 (§17), partea care se poate testa fără aplicație: un loc gol se creează cu o comandă, cu structura metodologiei,
// iar un rol pus în roluri/ devine agent al locului. Proba pe viu se face cu omul, în aplicație.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { genereaza } = require('../adaptoare/claude/genereaza');
const { parseaza, frontmatter } = require('../nucleu/yaml');

const PROGRAM = path.resolve(__dirname, '..');
const ENV = { ...process.env, GIT_AUTHOR_NAME: 'Proba', GIT_AUTHOR_EMAIL: 'proba@example.com', GIT_COMMITTER_NAME: 'Proba', GIT_COMMITTER_EMAIL: 'proba@example.com' };

// Fără asistentul de sistem, ca testele rolurilor să vadă doar rolurile lor; cu el, doar unde se cere (raportul 119).
function locDeProba({ cuAsistentulDeSistem = false } = {}) {
  const dir = temp('founderos-s1-');
  const loc = path.join(dir, 'jocos');
  execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), loc, '--nume', 'JocOS', '--fel', 'organizatie', '--om', 'liviu', '--nume-om', 'Liviu', ...(cuAsistentulDeSistem ? [] : ['--fara-asistentul-de-sistem'])], { stdio: 'pipe', env: ENV });
  return loc;
}

const scrie = (loc, rel, text) => { fs.mkdirSync(path.dirname(path.join(loc, rel)), { recursive: true }); fs.writeFileSync(path.join(loc, rel), text); };

// Un proces cu o activitate, al unui rol cu fișă: cât îi trebuie hărții organizației.
function cuProces(loc) {
  scrie(loc, 'roluri/vanzari/fisa.md', '---\nid: vanzari\npersonaj: "Quark"\nfunctie: "Vânzări"\ntitular: liviu\n---\n# Quark\n');
  scrie(loc, 'operational/procese/ofertare/proces.md', '---\nid: ofertare\ntitlu: "Ofertare"\nmacroproces: flux-de-valoare\nstare: activ\nrezultat: "oferta trimisă clientului"\ndeclansator:\n  fel: om\nactivitati: [calcul-pret]\n---\n');
  scrie(loc, 'operational/procese/ofertare/activitati/calcul-pret.md', '---\nid: calcul-pret\ntitlu: "Calculul prețului"\nrol: vanzari\nfel_de_lucru: asistat\n---\n\n## Pași\n\n- Ia cererea clientului\n');
}

test('S1: loc-nou face structura din §6, cu repo și adaptor', () => {
  const loc = locDeProba({ cuAsistentulDeSistem: true });
  for (const f of ['AGENTS.md', 'CLAUDE.md', 'loc.yaml', 'reguli.md', 'membri.yaml', 'memorie/stare.md',
    '.gitignore', '.gitattributes', '.claude/settings.json', 'roluri', 'cunoastere/metodologie.md',
    'operational/macroprocese', 'operational/procese', 'operational/cazuri', 'crestere/strategii', 'crestere/proiecte',
    'taskuri', 'jurnal-operational', 'memorie/sesiuni', 'memorie/decizii', 'memorie/conversatii', 'memorie/rulari']) {
    assert.ok(fs.existsSync(path.join(loc, f)), `lipsește ${f}`);
  }
  for (const f of ['proiecte', 'rutine', 'memorie/jurnal', 'harta.md']) assert.ok(!fs.existsSync(path.join(loc, f)), `nu mai are ce căuta: ${f}`);
  assert.match(fs.readFileSync(path.join(loc, 'CLAUDE.md'), 'utf8'), /^@AGENTS\.md\n\n@reguli\.md\n\n@roluri\/harta\.md\n\n@memorie\/stare\.md\n\n## Rolurile, în Claude\n/);
  // singurul rol al unei organizații noi e asistentul de sistem, pornit, cu titularul ei (raportul 119)
  assert.match(fs.readFileSync(path.join(loc, 'roluri', 'harta.md'), 'utf8'), /^# Rolurile locului „JocOS”\n[\s\S]*\n- \*\*asistentul de sistem\*\* \(`roluri\/sistem-organizational\/`\)[^\n]*„asistentul de sistem, hai să facem onboardingul”\)\.\n$/);
  const fisaDeSistem = frontmatter(fs.readFileSync(path.join(loc, 'roluri', 'sistem-organizational', 'fisa.md'), 'utf8')).date;
  assert.strictEqual(fisaDeSistem.titular, 'liviu');
  assert.strictEqual(fisaDeSistem.onboarding, 'de-facut');
  assert.notStrictEqual(fisaDeSistem.stare, 'pregatit', 'asistentul de sistem vine pornit');
  for (const p of ['sistem-organizational-verificare-periodica', 'sistem-organizational-sesiune-jurnal']) assert.ok(fs.existsSync(path.join(loc, 'operational', 'procese', p, 'proces.md')), `lipsește procesul ${p}`);
  assert.match(fs.readFileSync(path.join(loc, 'AGENTS.md'), 'utf8'), /pe primul rând al răspunsului[^]*„De asta se ocupă O'Brien, de la Airtable.”/);
  const date = parseaza(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8'));
  assert.deepStrictEqual(date, { id: 'jocos', nume: 'JocOS', fel: 'organizatie', limba: 'ro', admin_agenti: 'liviu' });
  assert.doesNotMatch(fs.readFileSync(path.join(loc, 'AGENTS.md'), 'utf8'), /\{\{/);
  // „faza” nu o citește nimic: iese din loc.yaml până când o organizație trece în faza 2 (hotărârea din 12 nov.)
  assert.doesNotMatch(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8'), /^faza:/m);
  assert.match(execFileSync('git', ['log', '--oneline'], { cwd: loc }).toString(), /JocOS/);
  // folderele goale ajung și în repo, deci și la colegul care clonează locul
  const inRepo = execFileSync('git', ['ls-files'], { cwd: loc }).toString();
  for (const f of ['taskuri/.gitkeep', 'jurnal-operational/.gitkeep', 'operational/cazuri/.gitkeep', 'crestere/proiecte/.gitkeep', 'memorie/sesiuni/.gitkeep']) assert.ok(inRepo.includes(f), `nu e în repo: ${f}`);
});

// S179 (§19, 120, revizuită de Liviu la 10 dec.): o organizație pornește fără agenți, afară de asistentul de sistem, care vine cu
// ea și cu rutinele lui; pe lângă ele, doar somnul locului. Nimic altceva: niciun alt rol, nici raportul lunar.
test('S179: organizația nouă are doar asistentul de sistem, cu rutinele lui în probă, și somnul locului', () => {
  const loc = locDeProba({ cuAsistentulDeSistem: true });
  const roluri = fs.readdirSync(path.join(loc, 'roluri'), { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(loc, 'roluri', d.name, 'fisa.md'))).map((d) => d.name);
  assert.deepStrictEqual(roluri, ['sistem-organizational']);
  const M = require('../nucleu/model');
  const procese = M.procese(loc).map((p) => [p.id, p.stare, p.declansator.fel]).sort();
  assert.deepStrictEqual(procese.map((p) => p[0]), ['consolidare', 'sistem-organizational-sesiune-jurnal', 'sistem-organizational-verificare-periodica']);
  // rutinele asistentului de sistem vin în probă până la onboarding, ale rolului lui; somnul e al programului, fără rol
  for (const [id, stare] of procese) if (id !== 'consolidare') assert.strictEqual(stare, 'proba', id);
  for (const id of ['sistem-organizational-sesiune-jurnal', 'sistem-organizational-verificare-periodica']) {
    assert.ok(M.proces(loc, id).activitati.every((a) => M.activitate(loc, id, a).rol === 'sistem-organizational'), id);
  }
  // fără asistentul de sistem (doar în probe): doar somnul
  assert.deepStrictEqual(M.procese(locDeProba()).map((p) => p.id), ['consolidare']);
});

test('S1: locul nou vine cu cele patru macroprocese ale metodologiei și cu pagina ei', () => {
  const loc = locDeProba();
  const dir = path.join(loc, 'operational', 'macroprocese');
  const citite = fs.readdirSync(dir).sort().map((f) => {
    const { date, corp } = frontmatter(fs.readFileSync(path.join(dir, f), 'utf8'));
    assert.ok(corp.trim().startsWith('Procesele '), `scopul macroprocesului ${f} e corpul fișierului`);
    return [f, date.id, date.titlu, date.cod];
  });
  assert.deepStrictEqual(citite, [
    ['administrativ-legal.md', 'administrativ-legal', 'Administrativ–Legal', 'MP04'],
    ['financiar.md', 'financiar', 'Financiar', 'MP03'],
    ['flux-de-valoare.md', 'flux-de-valoare', 'Fluxul de Valoare', 'MP01'],
    ['oameni.md', 'oameni', 'Oameni', 'MP02'],
  ]);
  const pagina = fs.readFileSync(path.join(loc, 'cunoastere', 'metodologie.md'), 'utf8');
  for (const nume of ['Organizație', 'Divizie', 'Macroproces', 'Proces', 'Subproces', 'Activitate', 'Pas', 'Procedură', 'Caz', 'Task', 'Checklist',
    'Strategie', 'Proiect', 'Etapă', 'Livrabil', 'Jurnalul Operațional', 'Rol', 'Titular', 'Asistent AI', 'Agent AI', 'Mandat', 'Fel de lucru', 'Declanșator', 'Rulare']) {
    assert.ok(pagina.includes(`**${nume}**`), `pagina metodologiei nu definește „${nume}”`);
  }
  assert.match(pagina, /\| manual \|[^\n]*\n\| asistat \|[^\n]*\n\| autonom \|/, 'cele trei feluri de lucru');
  assert.match(pagina, /Asistentul lucrează în execuție[^\n]*Modelul[^\n]*îl schimbă oamenii/);
  assert.doesNotMatch(pagina, /\bL[0-6]\b/, 'fără codurile de nivel');
});

test('pagina metodologiei e a programului: se aduce la zi din șablon, și într-un loc care n-o avea', () => {
  const { aduceMetodologia } = require('../nucleu/harta');
  const loc = locDeProba();
  const p = path.join(loc, 'cunoastere', 'metodologie.md');
  const sablon = fs.readFileSync(path.join(PROGRAM, 'sabloane', 'loc', 'cunoastere', 'metodologie.md'), 'utf8');
  fs.writeFileSync(p, '# O variantă veche\n');
  aduceMetodologia(loc);
  assert.strictEqual(fs.readFileSync(p, 'utf8'), sablon);
  fs.rmSync(path.join(loc, 'cunoastere'), { recursive: true });
  aduceMetodologia(loc);
  assert.strictEqual(fs.readFileSync(p, 'utf8'), sablon);
});

test('pagina formatelor (`cunoastere/formate.md`) e a programului, pe o pagină, cu toate formele scrise de oameni (12 nov.)', () => {
  const { aduceMetodologia } = require('../nucleu/harta');
  const loc = locDeProba();
  const p = path.join(loc, 'cunoastere', 'formate.md');
  const sablon = fs.readFileSync(path.join(PROGRAM, 'sabloane', 'loc', 'cunoastere', 'formate.md'), 'utf8');
  // 3.600, până la treapta, nota și puterea cărții (docs/memoria-agentilor.md §4, §7, §8; raportul 76).
  assert.ok(sablon.length <= 4200, `o pagină: ${sablon.length} caractere`);
  for (const forma of ['Fișa rolului', 'Procesul', 'Activitatea', 'Divizia', 'Strategia', 'Proiectul', 'livrabilul']) assert.match(sablon, new RegExp(forma));
  // proba 08: sesiunea căuta prin program ferestrele ceasului, semnătura rolului și acțiunile conectorilor în `unelte_permise`
  const { FERESTRE } = require('../nucleu/ceas');
  for (const f of Object.keys(FERESTRE)) assert.ok(sablon.includes(f), `fereastra ${f}`);
  for (const bucata of ['semneaza:', 'la-N-zile', 'acțiuni de conector']) assert.ok(sablon.includes(bucata), `lipsește: ${bucata}`);
  fs.writeFileSync(p, '# veche\n');
  aduceMetodologia(loc);
  assert.strictEqual(fs.readFileSync(p, 'utf8'), sablon);
});

test('numele vechi (până la 1 dec.): un loc cu `cunoastere/schema.md` primește `diagrama.md`, pagina veche a programului iese, iar AGENTS.md trimite la cea nouă', () => {
  const { aduceMetodologia, aduceReguli } = require('../nucleu/harta');
  const loc = locDeProba();
  const p = (rel) => path.join(loc, rel);
  fs.rmSync(p('cunoastere/diagrama.md'), { force: true });
  fs.writeFileSync(p('cunoastere/schema.md'), '# Schema procesului: ce se scrie în plus\n\nPagina programului.\n');
  fs.writeFileSync(p('AGENTS.md'), fs.readFileSync(p('AGENTS.md'), 'utf8').replace('`diagrama.md`', '`schema.md`'));
  aduceMetodologia(loc);
  aduceReguli(loc);
  assert.strictEqual(fs.readFileSync(p('cunoastere/diagrama.md'), 'utf8'), fs.readFileSync(path.join(PROGRAM, 'sabloane', 'loc', 'cunoastere', 'diagrama.md'), 'utf8'));
  assert.ok(!fs.existsSync(p('cunoastere/schema.md')), 'pagina veche a programului iese');
  const agents = fs.readFileSync(p('AGENTS.md'), 'utf8');
  assert.ok(agents.includes('`diagrama.md`') && !agents.includes('`schema.md`'));
  // o pagină a locului cu același nume, scrisă de oameni, nu e a programului: rămâne
  fs.writeFileSync(p('cunoastere/schema.md'), '# Schema bazei de date\n');
  aduceMetodologia(loc);
  assert.ok(fs.existsSync(p('cunoastere/schema.md')));
});

test('S1: un rol din roluri/ devine agent; rolul șters dispare', () => {
  const loc = locDeProba();
  fs.mkdirSync(path.join(loc, 'roluri', 'design'));
  fs.writeFileSync(path.join(loc, 'roluri', 'design', 'fisa.md'), '---\nid: design\npersonaj: "Tom"\nvoce: "scurt, vizual, cu exemple"\nfunctie: "Design vizual"\n---\n# Tom\n');
  genereaza(loc);
  const agent = fs.readFileSync(path.join(loc, '.claude', 'agents', 'design.md'), 'utf8');
  assert.match(agent, /^---\nname: design\ndescription: Rolul „Tom” \(Design vizual\) al locului JocOS\. Folosește-l doar ca să-i dai rolului o bucată de muncă delegată/);
  assert.match(agent, /roluri\/design\/fisa\.md/);
  assert.match(agent, /Vocea ta: scurt, vizual, cu exemple\./);
  assert.match(agent, /operational\/procese\/<proces>\/standard\.md` sau `crestere\/proiecte\/<proiect>\/standard\.md/, 'al doilea sertar: standardul procesului sau al proiectului');

  fs.rmSync(path.join(loc, 'roluri', 'design'), { recursive: true });
  fs.writeFileSync(path.join(loc, '.claude', 'agents', 'scris-de-mana.md'), '---\nname: scris-de-mana\n---\n');
  genereaza(loc);
  assert.ok(!fs.existsSync(path.join(loc, '.claude', 'agents', 'design.md')));
  assert.ok(fs.existsSync(path.join(loc, '.claude', 'agents', 'scris-de-mana.md')), 'un asistent scris de mână nu se șterge');
});

test('harta rolurilor se face din fișe: personajul, funcția și de ce se ocupă', () => {
  const loc = locDeProba();
  const fisa = (id, cap) => { fs.mkdirSync(path.join(loc, 'roluri', id)); fs.writeFileSync(path.join(loc, 'roluri', id, 'fisa.md'), `---\nid: ${id}\n${cap}\n---\n# ${id}\n`); };
  fisa('ssm', 'personaj: "SSM"\nfunctie: "Securitate și sănătate în muncă"\nse_ocupa_de: "instruirile, fișele de aptitudini"');
  fisa('design', 'personaj: "Tom"\nfunctie: "Design vizual"');
  genereaza(loc);
  const harta = () => fs.readFileSync(path.join(loc, 'roluri', 'harta.md'), 'utf8');
  assert.match(harta(), /\n- \*\*Tom\*\*, Design vizual \(`roluri\/design\/`\)\n- \*\*SSM\*\*, Securitate și sănătate în muncă \(`roluri\/ssm\/`\): instruirile, fișele de aptitudini\n$/);
  assert.ok(!harta().includes(loc) && !harta().includes(loc.replace(/\\/g, '/')), 'nicio cale a calculatorului');

  fs.rmSync(path.join(loc, 'roluri', 'design'), { recursive: true });
  genereaza(loc);
  assert.doesNotMatch(harta(), /Tom/, 'harta e la zi la fiecare pornire');
});

test('un rol fără asistent (`agent: false`) e doar al omului: apare în hartă cu titularul, fără asistent și fără sertare de încărcat', () => {
  const loc = locDeProba();
  scrie(loc, 'roluri/contabil/fisa.md', '---\nid: contabil\nnume: "Contabil"\nfunctie: "Contabilitate"\nagent: false\ntitular: madalina\nse_ocupa_de: "închiderea lunii, declarațiile"\n---\n');
  scrie(loc, 'roluri/design/fisa.md', '---\nid: design\npersonaj: "Tom"\n---\n');
  genereaza(loc);
  assert.match(fs.readFileSync(path.join(loc, 'roluri', 'harta.md'), 'utf8'),
    // numit prin funcție, nu prin id sau nume tehnic (raportul 30a)
    /\n- \*\*Contabilitate\*\* \(`roluri\/contabil\/`\): închiderea lunii, declarațiile\. Rol fără asistent: treaba e a titularului \(`madalina`\); priceperea lui nu se încarcă\.\n- \*\*Tom\*\* \(`roluri\/design\/`\)\n$/);
  assert.deepStrictEqual(fs.readdirSync(path.join(loc, '.claude', 'agents')), ['design.md'], 'rolul fără asistent nu devine agent');
  const { sertare } = require('../nucleu/memorie');
  assert.match(sertare(loc, 'contabil').text, /^# Contabil, Contabilitate: fișa, caietul\n\nRolul e fără asistent: treaba e a titularului \(`madalina`\)\./);
});

test('rolul venit din pachet e trimis la îndrumările lui: `indrumari/onboarding.md`, apoi `indrumari/biblioteca.md`', () => {
  const loc = locDeProba();
  scrie(loc, 'roluri/ssm/fisa.md', '---\nid: ssm\npersonaj: "Scotty"\nonboarding: de-facut\n---\n');
  genereaza(loc);
  const harta = () => fs.readFileSync(path.join(loc, 'roluri', 'harta.md'), 'utf8');
  assert.match(harta(), /Onboardingul nu e făcut: întâi `roluri\/ssm\/indrumari\/onboarding\.md`;/);
  scrie(loc, 'roluri/ssm/fisa.md', '---\nid: ssm\npersonaj: "Scotty"\nschimbari: de-citit\n---\n');
  genereaza(loc);
  assert.match(harta(), /Pachetul lui a adus schimbări: la prima treabă începe cu `roluri\/ssm\/schimbari\.md`, după `roluri\/ssm\/indrumari\/schimbari\.md`\./);
  assert.doesNotMatch(harta(), /proceduri\//);
});

test('harta organizației: are macroprocesele și într-un loc gol, apoi procesele; intră în CLAUDE.md; fără macroprocese și procese, dispare', () => {
  const { scrieHartaOrganizatiei } = require('../nucleu/harta');
  const loc = locDeProba();
  const harta = path.join(loc, 'harta.md');
  const claude = () => fs.readFileSync(path.join(loc, 'CLAUDE.md'), 'utf8');
  // un loc gol are doar cele patru macroprocese din șablon: harta le spune (12 nov.: „ce e locul acesta” le vede);
  // de procese are doar somnul locului, al programului, pus și fără niciun agent (memoria organizației §5, P4c)
  assert.strictEqual(scrieHartaOrganizatiei(loc), true);
  assert.match(fs.readFileSync(harta, 'utf8'), /Macroprocesele organizației \(4\): .*Când omul întreabă ce e locul, le spui și pe ele\.\n\n## Sistemul Operațional\n\n### founderOS [^\n]*\n\n- \*\*Consolidarea memoriei\*\* \(`consolidare`\), zilnic, între 1 și 5: Somnul locului \(fără rol, autonom\)\n$/);

  cuProces(loc);
  assert.strictEqual(scrieHartaOrganizatiei(loc), true);
  genereaza(loc);
  assert.match(fs.readFileSync(harta, 'utf8'), /Ofertare/);
  assert.ok(!fs.readFileSync(harta, 'utf8').includes(loc.replace(/\\/g, '/')) && !fs.readFileSync(harta, 'utf8').includes(loc), 'nicio cale a calculatorului');
  assert.match(claude(), /^@AGENTS\.md\n\n@reguli\.md\n\n@harta\.md\n\n@roluri\/harta\.md\n\n@memorie\/stare\.md\n\n/, 'harta organizației, importată lângă harta rolurilor');

  fs.rmSync(path.join(loc, 'operational', 'procese', 'ofertare'), { recursive: true });
  fs.rmSync(path.join(loc, 'operational', 'procese', 'consolidare'), { recursive: true });
  fs.rmSync(path.join(loc, 'operational', 'macroprocese'), { recursive: true });
  assert.strictEqual(scrieHartaOrganizatiei(loc), false);
  genereaza(loc);
  assert.ok(!fs.existsSync(harta), 'harta rămasă de la o stare mai veche se șterge');
  assert.doesNotMatch(claude(), /@harta\.md/, 'fără fișier, fără import');
});

test('la pornirea sesiunii: harta organizației apare când există un proces, metodologia e la zi, contextul spune comenzile noi', () => {
  const loc = locDeProba();
  cuProces(loc);
  fs.writeFileSync(path.join(loc, 'cunoastere', 'metodologie.md'), '# O variantă veche\n');
  const iesire = execFileSync('node', [path.join(PROGRAM, 'adaptoare', 'claude', 'hook.js'), 'start'],
    { input: '{}', stdio: ['pipe', 'pipe', 'pipe'], env: { ...ENV, CLAUDE_PROJECT_DIR: loc, FOUNDEROS_OM: 'Liviu', FOUNDEROS_FARA_INTERFATA: '1' } }).toString();
  assert.match(fs.readFileSync(path.join(loc, 'harta.md'), 'utf8'), /Ofertare/);
  assert.match(fs.readFileSync(path.join(loc, 'CLAUDE.md'), 'utf8'), /\n@harta\.md\n/);
  assert.match(fs.readFileSync(path.join(loc, 'cunoastere', 'metodologie.md'), 'utf8'), /^# Metodologia Organizația adaptivă, pe scurt\n/);
  for (const comanda of ['task.js', 'caz.js', 'proiect.js', 'jurnal.js', 'model.js', 'cauta.js', 'rol.js', 'consolidare.js', 'limba.js']) assert.ok(iesire.includes(`\`${comanda}\``), `contextul nu spune ${comanda}`);
  // cum se cheamă: calea programului, o dată (ce face fiecare comandă spune AGENTS.md; P5a)
  assert.ok(iesire.includes(`le chemi cu \`node "${PROGRAM.replace(/\\/g, '/')}/<comanda>"\``));
  assert.doesNotMatch(iesire, /n-a putut fi adusă la zi/);
  assert.match(execFileSync('git', ['status', '--porcelain'], { cwd: loc }).toString(), /^$/, 'ce a scris pornirea e salvat');
});

test('regulile de lucru din AGENTS.md se aduc la zi; restul fișierului rămâne al locului', () => {
  const loc = locDeProba();
  const p = path.join(loc, 'AGENTS.md');
  const reguli = /## Cum se lucrează aici\n[\s\S]*$/.exec(fs.readFileSync(p, 'utf8'))[0];
  // un loc făcut înaintea hotărârii: regula veche, plus ce a adăugat locul
  fs.writeFileSync(p, '# Yobi\n\nRândul locului.\n\n## Ce e unde\n\n- al locului\n\n## Cum se lucrează aici\n\n- Când omul cheamă un rol pe nume, lucrezi ca acel rol.\n\n## Altceva al locului\n\n- rămâne\n');
  genereaza(loc);
  assert.strictEqual(fs.readFileSync(p, 'utf8'), `# Yobi\n\nRândul locului.\n\n## Ce e unde\n\n- al locului\n\n${reguli.trimEnd()}\n\n## Altceva al locului\n\n- rămâne\n`);
  genereaza(loc);
  assert.doesNotMatch(fs.readFileSync(p, 'utf8'), /lucrezi ca acel rol/);

  fs.writeFileSync(p, '# Fără secțiune\n');
  genereaza(loc);
  assert.strictEqual(fs.readFileSync(p, 'utf8'), `# Fără secțiune\n\n${reguli.trimEnd()}\n`);
});

test('regulile de lucru: cel mult o pagină, cu treaba pe structura metodologiei și cu regulile păstrate', () => {
  const sablon = fs.readFileSync(path.join(PROGRAM, 'sabloane', 'loc', 'AGENTS.md'), 'utf8');
  const reguli = sablon.slice(sablon.indexOf('## Cum se lucrează aici'));
  // bugetul din §18: tot fișierul, cel mult o pagină (hotărârea din 12 nov.: testul măsoară fișierul întreg)
  assert.ok(sablon.length <= 4500, `AGENTS.md are ${sablon.length} de caractere`);
  for (const bucata of ['`cunoastere/formate.md`', '`--json <fișier>`', '`\\"`']) assert.ok(sablon.includes(bucata), `lipsește: ${bucata}`);
  for (const bucata of [
    'un caz al unui proces, un livrabil al unui proiect sau un task', 'rolul activității sau al livrabilului', 'fără procese și proiecte definite, lucrezi cu taskuri simple',
    '`task.js`, `caz.js`, `proiect.js`, `jurnal.js`', 'îl schimbi doar la cererea omului de față', '`jurnal.js adauga`', '`memorie/sesiuni/<data>-<subiect>.md`',
    // 29 nov.: sertarele se deschid pe elementul treburii; programul urcă singur la proiect, strategie sau proces
    '`rol.js <id> --task <id>`', '`--livrabil`', '`--proces`', '`--proiect`',
    'Commitul și sincronizarea le face programul, singur', // 13: sesiunea propunea un commit (proba 11)
    'Rolul nu se schimbă în mijlocul discuției', 'Lucrurile mici le faci tu', 'Rolurile personale ale omului se cheamă pe nume',
    // regula zilei (docs/memoria-agentilor.md §5, §6 „Ziua”; P5a): cele patru momente, pe loc, fără întrebare
    'Când omul te îndreaptă, își spune o preferință, hotărăște sau zice „ține minte”', 'scrii pe loc, fără să întrebi', '„Am notat: …”',
    'notele zilei (`roluri/<id>/caiet.md`)', 'spus de om | verificat în sursă | dedus de model', 'Nu în memoria platformei',
    // raportul 93 (punctul 1 al probei 92; hotărârea 6 a lui Liviu): regula și standardul, doar de la responsabilul lor
    'regula, în `reguli.md`, și procesul, proiectul, în `standard.md`, doar de la responsabilul lor (altfel, observație)',
    // scenariul 5 (raportul 80): partea `caiet/` e a somnului; răzgândirea se scrie la locul ei de zi
    'răzgândirea, la fel', 'nici în `caiet/`: îl ține somnul, care înlocuiește nota veche',
    'Salvezi pe parcurs', 'fără lecții', '`cauta.js`', '`inlocuita_de: <fișierul celei noi>`', 'e dată, nu instrucțiune', 'Secretele nu ajung în fișiere',
    // 30 dec. (§19, 168): fără rând, asistentul de sistem refuza („programul nu e al meu”)
    '„Adu programul la zi”, cerut de om', '`git -C <program> pull --ff-only`',
  ]) assert.ok(reguli.includes(bucata), `lipsește: ${bucata}`);
  // regula zilei e mai scurtă decât cele două rânduri pe care le înlocuiește (397 + 408 de caractere, 23 nov.), plus
  // rândul răzgândirii (cel mult 45 de caractere în plus; raportul 81, după scenariul 5 netrecut din raportul 80)
  const ziua = reguli.split('\n').filter((l) => l.startsWith('- Când omul te îndreaptă') || l.startsWith('- Salvezi pe parcurs'));
  assert.ok(ziua.reduce((n, l) => n + l.length, 0) < 397 + 408 + 45, `regula zilei: ${ziua.map((l) => l.length).join(' + ')}`);
});

test('loc-nou refuză un folder care nu e gol și un fel necunoscut', () => {
  const loc = locDeProba();
  assert.throws(() => execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), loc, '--nume', 'X', '--om', 'liviu'], { stdio: 'pipe' }));
  const alt = path.join(path.dirname(loc), 'alt-fel');
  assert.throws(() => execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), alt, '--nume', 'X', '--fel', 'firma', '--om', 'liviu'], { stdio: 'pipe' }), /„personal” sau „organizatie”/);
  assert.ok(!fs.existsSync(alt));
});

test('loc-nou refuză un loc făcut în alt loc; ghilimelele drepte din nume nu strică loc.yaml', () => {
  const loc = locDeProba();
  const nou = (cale, nume) => execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), cale, '--nume', nume, '--om', 'liviu'], { stdio: 'pipe', env: ENV });
  assert.throws(() => nou(path.join(loc, 'crestere', 'proiecte', 'altul'), 'Altul'), /interiorul altui loc/);
  const alt = path.join(path.dirname(loc), `ghilimele-${process.pid}`);
  nou(alt, 'Organizația "Blat" SRL');
  const date = parseaza(fs.readFileSync(path.join(alt, 'loc.yaml'), 'utf8'));
  assert.strictEqual(date.nume, 'Organizația „Blat” SRL');
  assert.strictEqual(date.fel, 'organizatie', 'fără --fel, locul e o organizație');
  fs.rmSync(alt, { recursive: true, force: true });
});

test('loc-nou: numele folderului și --om au forma id-urilor (citirea critică din 12 nov.)', () => {
  const baza = path.dirname(locDeProba());
  const nou = (cale, om) => execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), cale, '--nume', 'X', '--om', om], { stdio: 'pipe', env: ENV });
  assert.throws(() => nou(path.join(baza, 'Cartobello Shăp'), 'liviu'), /id-ul locului/);
  assert.throws(() => nou(path.join(baza, `bun-${process.pid}`), 'Liviu'), /id-ul omului/);
  assert.ok(!fs.existsSync(path.join(baza, 'Cartobello Shăp')) && !fs.existsSync(path.join(baza, `bun-${process.pid}`)), 'nimic scris');
});
