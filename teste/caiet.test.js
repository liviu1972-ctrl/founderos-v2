'use strict';
// Caietul unui rol, pe părți (docs/memoria-agentilor.md §3): citirea și scrierea notelor într-o parte, mutarea între
// părți, cuprinsul temelor; rândurile care nu sunt note rămân neatinse. Plus unirea notelor zilei pe rânduri, în Git.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const C = require('../nucleu/caiet');
const N = require('../nucleu/note');

const ROL = 'personal-asistent';
const dir = (loc) => path.join(loc, 'roluri', ROL);
const citeste = (loc, rel) => fs.readFileSync(path.join(dir(loc), rel), 'utf8');
const scrie = (loc, rel, text) => { fs.mkdirSync(path.dirname(path.join(dir(loc), rel)), { recursive: true }); fs.writeFileSync(path.join(dir(loc), rel), text); };

// Caietul de pe teren (exemple inventate, aceeași formă): titlul, un rând de text și cinci note fără coadă.
const TEREN = [
  '# Caietul asistentului personal',
  '',
  'Ce a învățat asistentul despre Ilinca, cu data și sursa. Profilul confirmat stă în `cunoastere/profil/`.',
  '',
  '- 2026-11-14 · discuția despre facturi · spus de om: Facturile către Atelierul Verde pleacă marțea, nu vinerea.',
  '- 2026-11-15 · rularea ceasului · verificat în sursă: Conexiunea WhatsApp poate rămâne în „porneste”; verific întâi starea.',
  '- 2026-11-16 · discuție, 14:30 · Dedus de model: Ilinca preferă răspunsuri scurte dimineața.',
  '- un rând de listă care nu e notă',
  '- 2026-11-18 · documentul „Regulament intern” · verificat în sursă: Concediul se cere cu 5 zile înainte.',
  '- 2026-11-20 · discuția cu Ilinca · dedus de model: Programările la dentist: în calendarul personal · nu în cel al firmei.',
  '',
].join('\n');

const nota = (text, extra = {}) => ({ data: '2026-11-22', sursa: 'discuția', provenienta: 'spus de om', text, ...extra });

test('notele zilei de pe teren se citesc toate; coada scrisă de asistent nu se ia în seamă', () => {
  const loc = temp('fos-caiet-');
  scrie(loc, 'caiet.md', `${TEREN}- 2026-11-21 · discuția · spus de om: Cu coada asistentului. \`n-zzzz ×7 2026-11-21\`\n`);
  const z = C.citesteParte(loc, ROL, 'zilei');
  assert.strictEqual(z.cale, `roluri/${ROL}/caiet.md`);
  assert.strictEqual(z.note.length, 6);
  assert.strictEqual(z.note[2].provenienta, 'dedus de model');
  assert.deepStrictEqual([z.note[5].nume, z.note[5].intariri, z.note[5].text], [null, 1, 'Cu coada asistentului.']);
  const c = C.citesteCaiet(loc, ROL);
  assert.strictEqual(c.peDeRost.exista, false);
  assert.deepStrictEqual(c.teme, []);
});

test('scoaterea unei note lasă celelalte rânduri întocmai, cu „Dedus” cu majusculă și rândurile care nu sunt note', () => {
  const loc = temp('fos-caiet-');
  scrie(loc, 'caiet.md', TEREN);
  const scoase = C.scoateNote(loc, ROL, 'zilei', (n) => n.data === '2026-11-15');
  assert.strictEqual(scoase.length, 1);
  assert.strictEqual(citeste(loc, 'caiet.md'), TEREN.split('\n').filter((r) => !r.startsWith('- 2026-11-15')).join('\n'));
  assert.deepStrictEqual(fs.readdirSync(dir(loc)), ['caiet.md'], 'fără fișiere temporare rămase');
});

test('scrierea într-o temă: fișierul se face cu titlu; aceeași notă (același nume) se rescrie pe loc; textul din jur rămâne', () => {
  const loc = temp('fos-caiet-');
  const a = N.cuNume(nota('Pe WhatsApp îi scriu scurt.'));
  C.scrieNota(loc, ROL, 'whatsapp', a);
  assert.strictEqual(citeste(loc, 'caiet/whatsapp.md'), `# Tema „whatsapp”\n\n${N.scrieRand(a)}\n`);
  // omul (sau o migrare) a pus un text sub notă; o notă nouă vine după el, cu un rând gol
  fs.appendFileSync(path.join(dir(loc), 'caiet/whatsapp.md'), '\nUn paragraf scris de mână.\n');
  const b = N.cuNume(nota('Mesajele lungi le despart în două.', { provenienta: 'dedus de model' }));
  C.scrieNota(loc, ROL, 'whatsapp', b);
  const intarita = { ...a, intariri: 2, ultima: '2026-11-25' };
  C.scrieNota(loc, ROL, 'whatsapp', intarita);
  assert.strictEqual(citeste(loc, 'caiet/whatsapp.md'), `# Tema „whatsapp”\n\n${N.scrieRand(intarita)}\n\nUn paragraf scris de mână.\n\n${N.scrieRand(b)}\n`);
  const t = C.citesteParte(loc, ROL, 'whatsapp');
  assert.deepStrictEqual(t.note.map((n) => [n.nume, n.intariri]), [[a.nume, 2], [b.nume, 1]]);
});

test('o notă care nu se poate scrie (peste 240) aruncă motivul, iar fișierul rămâne cum era', () => {
  const loc = temp('fos-caiet-');
  scrie(loc, 'caiet/facturi.md', '# Tema „facturi”\n');
  assert.throws(() => C.scrieNota(loc, ROL, 'facturi', nota('x'.repeat(241))), /peste 240/);
  assert.strictEqual(citeste(loc, 'caiet/facturi.md'), '# Tema „facturi”\n');
});

test('mutarea: din notele zilei în temă, din temă în istoric; titlurile rămân; numele părților sunt păzite', () => {
  const loc = temp('fos-caiet-');
  scrie(loc, 'caiet.md', TEREN);
  const mutate = C.mutaNota(loc, ROL, (n) => n.data === '2026-11-14', 'zilei', 'facturi');
  assert.strictEqual(mutate.length, 1);
  assert.ok(!citeste(loc, 'caiet.md').includes('Atelierul Verde'));
  assert.ok(citeste(loc, 'caiet.md').startsWith('# Caietul asistentului personal\n\nCe a învățat'));
  const n = { ...C.citesteParte(loc, ROL, 'facturi').note[0] };
  delete n.rand;
  const numita = N.cuNume(n);
  C.scrieNota(loc, ROL, 'facturi', numita);
  // somnul a pus numele: scrierea a doua cu același text și fără nume ar adăuga; cu nume, rescrie
  C.scoateNote(loc, ROL, 'facturi', (x) => !x.nume);
  assert.deepStrictEqual(C.citesteParte(loc, ROL, 'facturi').note.map((x) => x.nume), [numita.nume]);
  C.mutaNota(loc, ROL, numita.nume, 'facturi', 'istoric/2026');
  assert.strictEqual(C.citesteParte(loc, ROL, 'facturi').note.length, 0);
  const ist = C.citesteParte(loc, ROL, 'istoric/2026');
  assert.strictEqual(ist.cale, `roluri/${ROL}/caiet/istoric/2026.md`);
  assert.strictEqual(ist.note[0].nume, numita.nume);
  assert.deepStrictEqual(C.aniIstoric(loc, ROL), ['2026']);
  // pe de rost
  C.scrieNota(loc, ROL, 'pe-de-rost', N.cuNume(nota('Nu trimit nimic fără acordul ei.')));
  assert.ok(citeste(loc, 'caiet/pe-de-rost.md').startsWith('# Pe de rost\n'));
  assert.deepStrictEqual(C.teme(loc, ROL), ['facturi'], 'pe de rost, cuprinsul și istoricul nu sunt teme');
  for (const gresit of ['cuprins', 'istoric', '../x', 'Facturi', 'istoric/26']) assert.throws(() => C.caleParte(ROL, gresit), /nu e o parte/, gresit);
  assert.throws(() => C.caleParte('../alt', 'facturi'), /nu e id-ul unui rol/);
});

test('cuprinsul temelor: un rând pe temă, cu câte note și data ultimei; neschimbat, nu se rescrie', () => {
  const loc = temp('fos-caiet-');
  assert.match(C.faCuprins(loc, ROL), /Caietul nu are încă teme\./);
  C.scrieNota(loc, ROL, 'facturi', N.cuNume(nota('Facturile pleacă marțea.', { data: '2026-11-10' })));
  C.scrieNota(loc, ROL, 'facturi', N.cuNume(nota('Fără TVA la Atelierul Verde.', { data: '2026-11-12', ultima: '2026-11-28', intariri: 2 })));
  C.scrieNota(loc, ROL, 'calendar', N.cuNume(nota('Dimineața nu pun întâlniri.', { data: '2026-11-15' })));
  const text = C.faCuprins(loc, ROL);
  assert.strictEqual(citeste(loc, 'caiet/cuprins.md'), text);
  assert.match(text, /^# Cuprinsul caietului\n/);
  assert.ok(text.includes('- calendar (`caiet/calendar.md`): o notă, ultima din 2026-11-15\n- facturi (`caiet/facturi.md`): 2 note, ultima din 2026-11-28\n'), text);
  const p = path.join(dir(loc), 'caiet/cuprins.md');
  const vechi = new Date(2020, 0, 1);
  fs.utimesSync(p, vechi, vechi);
  C.faCuprins(loc, ROL);
  assert.strictEqual(fs.statSync(p).mtimeMs, vechi.getTime(), 'fișierul neschimbat nu se rescrie');
  assert.ok(!C.teme(loc, ROL).includes('cuprins'));
});

test('notele zilei: `.gitattributes` le unește pe rânduri; doi colegi care scriu în aceeași zi nu se calcă', () => {
  const sablon = fs.readFileSync(path.join(__dirname, '..', 'sabloane', 'loc', 'gitattributes'), 'utf8');
  assert.match(sablon, /^roluri\/\*\/caiet\.md merge=union$/m);
  // și notele zilei ale locului (memoria organizației §4, §7)
  assert.match(sablon, /^cunoastere\/notele-zilei\.md merge=union$/m);
  const { unesteCaietele } = require('../nucleu/harta');
  // un loc făcut înainte primește rândurile o singură dată, fără să-și piardă ce avea
  const vechi = temp('fos-caiet-git-');
  fs.writeFileSync(path.join(vechi, '.gitattributes'), '* text=auto eol=lf');
  assert.strictEqual(unesteCaietele(vechi), true);
  assert.strictEqual(unesteCaietele(vechi), false);
  const ga = fs.readFileSync(path.join(vechi, '.gitattributes'), 'utf8');
  assert.ok(ga.startsWith('* text=auto eol=lf\n'));
  assert.strictEqual(ga.match(/^roluri\/\*\/caiet\.md merge=union$/gm).length, 1);
  assert.strictEqual(ga.match(/^cunoastere\/notele-zilei\.md merge=union$/gm).length, 1);
  // și lista rulărilor ceasului (ceasul în cloud, §8a punctul 12)
  assert.strictEqual(ga.match(/^memorie\/rulari\/\*\.md merge=union$/gm).length, 1);
  assert.match(sablon, /^memorie\/rulari\/\*\.md merge=union$/m);
  // un loc care avea doar rândul caietelor le primește doar pe celelalte
  const doarCaiete = temp('fos-caiet-git-');
  fs.writeFileSync(path.join(doarCaiete, '.gitattributes'), 'roluri/*/caiet.md merge=union\n');
  assert.strictEqual(unesteCaietele(doarCaiete), true);
  assert.strictEqual(fs.readFileSync(path.join(doarCaiete, '.gitattributes'), 'utf8').match(/merge=union/g).length, 4);
  // un loc care le avea pe amândouă primește doar lista rulărilor și semnul zilei al ceasului din cloud
  const faraRulari = temp('fos-caiet-git-');
  fs.writeFileSync(path.join(faraRulari, '.gitattributes'), 'roluri/*/caiet.md merge=union\ncunoastere/notele-zilei.md merge=union\n');
  assert.strictEqual(unesteCaietele(faraRulari), true);
  assert.match(fs.readFileSync(path.join(faraRulari, '.gitattributes'), 'utf8'), /# Lista rulărilor ceasului: Git o unește pe rânduri\nmemorie\/rulari\/\*\.md merge=union\nmemorie\/ceas-cloud\.md merge=union\n$/);
  assert.match(sablon, /^memorie\/ceas-cloud\.md merge=union$/m);

  const git = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=Proba', '-c', 'user.email=proba@exemplu.test', '-c', 'commit.gpgsign=false', ...a], { cwd, stdio: 'pipe' }).toString();
  const loc = temp('fos-caiet-git-');
  git(loc, 'init', '-q', '-b', 'main');
  fs.writeFileSync(path.join(loc, '.gitattributes'), sablon);
  scrie(loc, 'caiet.md', '# Caietul\n\n- 2026-11-20 · discuția · spus de om: Prima.\n');
  git(loc, 'add', '-A');
  git(loc, 'commit', '-q', '-m', 'început');
  git(loc, 'checkout', '-q', '-b', 'coleg');
  fs.appendFileSync(path.join(dir(loc), 'caiet.md'), '- 2026-11-22 · discuția · spus de om: A colegului.\n');
  git(loc, 'commit', '-q', '-am', 'coleg');
  git(loc, 'checkout', '-q', 'main');
  fs.appendFileSync(path.join(dir(loc), 'caiet.md'), '- 2026-11-22 · discuția · dedus de model: A mea.\n');
  git(loc, 'commit', '-q', '-am', 'eu');
  git(loc, 'merge', '-q', '--no-edit', 'coleg');
  const unit = C.citesteParte(loc, ROL, 'zilei').note.map((n) => n.text).sort();
  assert.deepStrictEqual(unit, ['A colegului.', 'A mea.', 'Prima.']);
});
