'use strict';
// Consolidarea memoriei (docs/memoria-agentilor.md §6): procesul `consolidare`, somnul agenților, cu instalarea lui în
// locul nou și în cel vechi, cadența (zilnic, noaptea, `prin: somn`) și comanda `consolidare.js` (somn, --proba,
// invatat, verifica). Modelul e comanda falsă `claude-fals.js`; oamenii și conversațiile sunt inventate.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { frontmatter } = require('../nucleu/yaml');
const C = require('../nucleu/consolidare');

const RADACINA = path.join(__dirname, '..');
const FALS = path.join(__dirname, 'claude-fals.js');
const ENV = { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com' };
Object.assign(process.env, ENV);
// agenții generați de loc-nou nu ajung în ~/.claude al calculatorului
process.env.FOUNDEROS_CLAUDE_HOME = temp('fos-consolidare-acasa-');

function loc(fisiere) {
  const dir = temp('fos-consolidare-');
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
  return dir;
}
const git = (dir, ...a) => execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@t', ...a], { cwd: dir, stdio: 'pipe' }).toString();
const citeste = (d, rel) => { try { return fs.readFileSync(path.join(d, rel), 'utf8'); } catch { return null; } };
const fisa = (id, extra = '') => `---\nid: ${id}\ntitular: liviu\n${extra}---\n`;
const P = 'operational/procese/consolidare/proces.md';
const A = 'operational/procese/consolidare/activitati/consolidare.md';

test('instaleaza: procesul zilnic de noapte, `grup: founderos`, cu activitatea autonomă `prin: somn`, fără rol; pasul care scria în reguli și standard nu mai e', () => {
  const org = loc({ 'loc.yaml': 'fel: organizatie\nadmin_agenti: liviu\n', 'roluri/knowledge/fisa.md': fisa('knowledge') });
  assert.deepStrictEqual(C.instaleaza(org), { proces: P, activitate: A });
  const proces = frontmatter(citeste(org, P)).date;
  assert.deepStrictEqual(proces, { id: 'consolidare', titlu: 'Consolidarea memoriei', grup: 'founderos', stare: 'activ', rezultat: proces.rezultat,
    declansator: { fel: 'timp', cadenta: 'zilnic', ore: '1-5' }, gazda: 'organizatie', activitati: ['consolidare'] });
  const act = frontmatter(citeste(org, A));
  assert.deepStrictEqual([act.date.id, act.date.titlu, 'rol' in act.date, act.date.fel_de_lucru, act.date.prin, act.date.unelte_permise, act.date.citeste_din_afara], ['consolidare', 'Somnul locului', false, 'autonom', 'somn', undefined, false]);
  assert.match(act.corp, /## Pași\n\n1\. [^\n]+\n(\d\. [^\n]+\n){4}\n## Procedura\n/, 'cinci pași, apoi procedura');
  assert.doesNotMatch(`${JSON.stringify(proces)}${act.corp}`, /\{\{|consolidare\.js|scriere-fisiere|săptămân/i);
  assert.doesNotMatch(act.corp, /scrii[^\n]*`reguli\.md`|în `standard\.md` al lui/, 'pasul vechi, care scria în reguli.md și standard.md, a plecat');
  assert.match(act.corp, /Somnul nu scrie în `fisa\.md`, în `reguli\.md` și în `standard\.md`/);

  const personal = loc({ 'loc.yaml': 'fel: personal\nadmin_agenti: liviu\n', 'roluri/personal-asistent/fisa.md': fisa('personal-asistent') });
  C.instaleaza(personal);
  assert.match(citeste(personal, P), /^gazda: liviu$/m, 'în locul personal, gazda e omul lui');
  assert.doesNotMatch(citeste(personal, A), /^rol:/m, 'nici în locul personal, la asistent');
});

test('procesul instalat e citit de model și de ceas: zilnic, între 1 și 5, activitatea făcută de somn, fără rol și fără probleme', () => {
  const model = require('../nucleu/model');
  const R = require('../nucleu/ceas');
  const org = loc({ 'loc.yaml': 'fel: organizatie\nadmin_agenti: liviu\n', 'roluri/knowledge/fisa.md': fisa('knowledge') });
  execFileSync('node', [path.join(RADACINA, 'consolidare.js'), 'instaleaza', '--loc', org], { stdio: 'pipe' });
  const p = model.proces(org, 'consolidare');
  assert.deepStrictEqual([p.grup, p.macroproces, p.stare, p.declansator.fel, p.declansator.cadenta, p.gazda, p.activitati], ['founderos', null, 'activ', 'timp', 'zilnic', 'organizatie', ['consolidare']]);
  const [a] = model.activitati(org, 'consolidare');
  assert.deepStrictEqual([a.id, a.rol, a.felDeLucru, a.prin, a.unelte, a.pasi.length], ['consolidare', null, 'autonom', 'somn', [], 5]);
  assert.deepStrictEqual(model.verifica(org), [], 'modelul nu are nimic de reproșat procesului instalat');
  const [r] = R.citesteProcese(org);
  assert.deepStrictEqual([r.cadenta, r.ore, R.fereastraLui(r).text, r.rol, r.autonom], [{ tip: 'zilnic', n: 1 }, { de: 1, pana: 5 }, '1–5', null, true]);
});

test('locul nou (24 nov.): somnul e al locului peste tot, fără rol: personal (cu asistent), organizație fără asistent, organizație cu asistent', () => {
  const r = temp('fos-consolidare-rad-');
  const model = require('../nucleu/model');
  const R = require('../nucleu/ceas');
  const personal = path.join(r, 'personal');
  execFileSync('node', [path.join(RADACINA, 'loc-nou.js'), personal, '--nume', 'Ilinca Marin', '--fel', 'personal', '--om', 'ilinca', '--nume-om', 'Ilinca Marin', '--asistent', 'Janice'], { stdio: 'pipe' });
  assert.match(citeste(personal, A), /^prin: somn/m);
  assert.match(citeste(personal, A), /^titlu: "Somnul locului"$/m);
  assert.doesNotMatch(citeste(personal, A), /^rol:/m, 'nu la asistentă: somnul e al locului');
  assert.strictEqual(git(personal, 'status', '--porcelain'), '', 'e în commitul locului');
  assert.deepStrictEqual(model.verifica(personal).filter((m) => m.includes('consolidare')), [], 'modelul nu cere rol activității făcute de somn');
  assert.deepStrictEqual(R.citesteProcese(personal).filter((p) => p.id === 'consolidare').map((p) => [p.rol, p.autonom, R.omulProcesului(personal, p)]), [[null, true, 'ilinca']], 'rulează pe calculatorul omului');

  // organizația fără niciun agent
  const org = path.join(r, 'organizatii', 'zarva');
  execFileSync('node', [path.join(RADACINA, 'loc-nou.js'), org, '--nume', 'Zarva', '--fel', 'organizatie', '--om', 'ilinca'], { stdio: 'pipe' });
  assert.match(citeste(org, A), /^prin: somn/m);
  assert.doesNotMatch(citeste(org, A), /^rol:/m, 'fără rol');
  assert.strictEqual(git(org, 'status', '--porcelain'), '', 'e în commitul locului');
  assert.deepStrictEqual(C.punePeLoc(org), { deja: true });
  assert.deepStrictEqual(model.verifica(org).filter((m) => m.includes('consolidare')), [], 'modelul nu cere rol activității făcute de somn');
  const [p] = R.citesteProcese(org);
  assert.deepStrictEqual([p.id, p.rol, p.autonom], ['consolidare', null, true], 'ceasul o vede ca autonomă');
  assert.strictEqual(C.rand(org, { pus: true }), 'Somnul locului e pus în zarva: founderOS pune memoria în ordine în fiecare noapte, între 1 și 5.');

  // o organizație cu un agent pornit, fără somn (făcută înainte de el): îl primește tot fără rol, o singură dată
  const alta = path.join(r, 'organizatii', 'alta');
  execFileSync('node', [path.join(RADACINA, 'loc-nou.js'), alta, '--nume', 'Alta', '--fel', 'organizatie', '--om', 'ilinca'], { stdio: 'pipe' });
  fs.rmSync(path.join(alta, 'operational', 'procese', 'consolidare'), { recursive: true });
  fs.mkdirSync(path.join(alta, 'roluri', 'birou'), { recursive: true });
  fs.writeFileSync(path.join(alta, 'roluri', 'birou', 'fisa.md'), fisa('birou'));
  const pus = C.punePeLoc(alta);
  assert.strictEqual(pus.pus, true);
  assert.doesNotMatch(citeste(alta, A), /^rol:/m, 'nici la asistentul pornit');
  const dupa = [citeste(alta, P), citeste(alta, A)];
  assert.deepStrictEqual(C.punePeLoc(alta), { deja: true });
  assert.deepStrictEqual([citeste(alta, P), citeste(alta, A)], dupa, 'a doua oară nu schimbă nimic');
});

// Activitatea de somn cum a pus-o programul înainte de 24 nov.: la asistent în locul personal, la un agent într-o
// organizație, cu titlul „Somnul agenților”; restul fișierului e al locului și rămâne neatins.
const SOMN_LA_ROL = (rol) => `---\nid: consolidare\ntitlu: "Somnul asistenților"\nrol: ${rol}\nfel_de_lucru: autonom\nprin: somn                        # o face programul somnului\nintrare: "conversațiile"\nrezultat: "ce s-a aflat"\nciteste_din_afara: false\n---\n\n## Pași\n\n1. Ia conversațiile\n\n## Procedura\n\nUn rând scris de mână în loc.\n`;

test('locul vechi (24 nov.): la instalare, activitatea de somn agățată de un rol rămâne fără rol și cu titlul la zi, cu commitul ei, fără să atingă altceva; a doua oară, nimic', () => {
  const r = temp('fos-consolidare-la-zi-');
  const personal = path.join(r, 'personal');
  const delta = path.join(r, 'organizatii', 'delta');
  const PROCES = (gazda) => `---\nid: consolidare\ntitlu: "Consolidarea memoriei"\ngrup: founderos\nstare: activ\nrezultat: "x"\ndeclansator:\n  fel: timp\n  cadenta: zilnic\n  ore: 1-5\ngazda: ${gazda}\nactivitati: [consolidare]\n---\n`;
  for (const [d, f] of [[personal, { 'loc.yaml': 'fel: personal\nadmin_agenti: ilinca\n', 'membri.yaml': 'membri:\n  - id: ilinca\n', 'roluri/personal-asistent/fisa.md': fisa('personal-asistent'), [P]: PROCES('ilinca'), [A]: SOMN_LA_ROL('personal-asistent') }],
    [delta, { 'loc.yaml': 'fel: organizatie\nadmin_agenti: ilinca\n', 'membri.yaml': 'membri:\n  - id: ilinca\n', 'roluri/ssm/fisa.md': fisa('ssm'), [P]: PROCES('organizatie'), [A]: SOMN_LA_ROL('ssm').replace(/\n---\n/, '\n---\r\n') }]]) {
    for (const [rel, text] of Object.entries(f)) { fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true }); fs.writeFileSync(path.join(d, rel), text); }
    git(d, 'init', '-q');
    git(d, 'add', '-A');
    git(d, 'commit', '-q', '-m', 'loc vechi');
  }
  // ceva în lucru în loc, nesalvat: commitul programului nu-l ia
  fs.writeFileSync(path.join(delta, 'roluri', 'ssm', 'caiet.md'), '- în lucru\n');
  const inainte = citeste(personal, A);
  const { aduSomnul } = require('../instaleaza');
  assert.deepStrictEqual(aduSomnul(personal), [
    'Somnul din personal e acum al locului, nu al rolului personal-asistent: founderOS pune memoria în ordine în fiecare noapte.',
    'Somnul din delta e acum al locului, nu al rolului ssm: founderOS pune memoria în ordine în fiecare noapte.',
  ]);
  assert.strictEqual(citeste(personal, A), inainte.replace('titlu: "Somnul asistenților"\nrol: personal-asistent\n', 'titlu: "Somnul locului"\n'), 'doar rândul rolului și titlul');
  assert.doesNotMatch(citeste(delta, A), /^rol:/m);
  assert.match(citeste(delta, A), /^titlu: "Somnul locului"$/m);
  assert.match(citeste(delta, A), /Un rând scris de mână în loc\./);
  for (const d of [personal, delta]) {
    assert.strictEqual(git(d, 'log', '-1', '--format=%s').trim(), 'Somnul locului: activitatea de somn e a locului, fără rol', `commitul lui: ${path.basename(d)}`);
    assert.deepStrictEqual(git(d, 'show', '--name-only', '--format=', 'HEAD').trim().split('\n'), [A], 'doar activitatea');
  }
  assert.strictEqual(git(personal, 'status', '--porcelain'), '');
  assert.strictEqual(git(delta, 'status', '--porcelain').trim(), '?? roluri/ssm/caiet.md', 'lucrul nesalvat al locului rămâne nesalvat');
  const n = (d) => git(d, 'rev-list', '--count', 'HEAD').trim();
  const commituri = [n(personal), n(delta)];
  assert.deepStrictEqual(aduSomnul(personal), [], 'a doua oară nu mai face nimic');
  assert.deepStrictEqual([n(personal), n(delta)], commituri, 'și niciun commit');
  // comanda programului face același lucru (de mână): pe un loc la zi, nimic
  assert.match(execFileSync('node', [path.join(RADACINA, 'consolidare.js'), 'instaleaza', '--loc', delta], { stdio: 'pipe' }).toString(), /^Somnul locului e deja la zi\./);
});

test('aplicația (24 nov.): somnul nu e al niciunui asistent (nici activitatea, nici rulările, nici costul asistentului), chiar într-un loc vechi, nedus încă la zi; rândul locului are ultima rulare și costul ei', () => {
  const r = temp('fos-consolidare-aplicatia-');
  const LM = require('../interfete/baza/pagina/memoria-logica.js');
  const contract = require('../nucleu/contract');
  const acum = new Date();
  const doi = (n) => String(n).padStart(2, '0');
  for (const [nume, fel, rol] of [['personal', 'personal', 'personal-asistent'], [path.join('organizatii', 'delta'), 'organizatie', 'ssm']]) {
    const d = path.join(r, nume);
    execFileSync('node', [path.join(RADACINA, 'loc-nou.js'), d, '--nume', path.basename(d), '--fel', fel, '--om', 'ilinca', '--nume-om', 'Ilinca Marin', '--asistent', 'Janice'], { stdio: 'pipe' });
    if (fel !== 'personal') { fs.mkdirSync(path.join(d, 'roluri', rol), { recursive: true }); fs.writeFileSync(path.join(d, 'roluri', rol, 'fisa.md'), fisa(rol)); }
    // locul vechi: somnul agățat de un rol, cum îl punea programul înainte de 24 nov.
    fs.writeFileSync(path.join(d, A), SOMN_LA_ROL(rol));
    fs.mkdirSync(path.join(d, 'memorie', 'rulari'), { recursive: true });
    fs.writeFileSync(path.join(d, 'memorie', 'rulari', `${acum.getFullYear()}-${doi(acum.getMonth() + 1)}.md`), `# Rulările ceasului\n\n- ${acum.toISOString()} · consolidare · reusita · 0.05 $ · Somnul locului: 1 lot așezat; 2 adăugate; nota în memorie/somn/x.md\n`);
    const i = contract.instantaneu(d, { acum, om: 'ilinca' });
    const act = i.elemente.find((e) => e.cheie === 'activitate:consolidare/consolidare');
    assert.deepStrictEqual([act.campuri.rol, act.responsabil], [null, null], `${nume}: activitatea de somn n-are rol în aplicație`);
    assert.deepStrictEqual(i.rulari.filter((x) => x.proces === 'consolidare').map((x) => [x.rol, x.cost]), [[null, 0.05]], `${nume}: rularea somnului nu e a asistentului`);
    const agent = i.elemente.find((e) => e.cheie === `rol:${rol}`);
    assert.deepStrictEqual([agent.campuri.cost.rulari, agent.campuri.cost.total], [{ numar: 0, cost: null }, null], `${nume}: costul somnului nu intră în „Cât costă” al asistentului`);
    assert.deepStrictEqual(i.elemente.filter((e) => e.tip === 'activitate' && e.campuri.rol === rol && e.id.startsWith('consolidare/')), [], `${nume}: la „Ce face”, nimic din somn`);
    // rândul locului: al programului, cu ultima rulare și costul ei
    const s = LM.somnulLocului(i, acum);
    assert.strictEqual(s.text, 'founderOS pune memoria în ordine în fiecare noapte, între 1 și 5.');
    assert.match(s.ultima, /^ultima dată: (azi|azi-noapte), la \d{1,2}:\d{2} · 0,05 \$$/);
    assert.strictEqual(s.rau, false);
  }
});

test('locul vechi: consolidarea de dinainte (agent cu unelte, săptămânal) e adusă la forma nouă la aducerea la zi, cu starea și gazda ei, fără rol; o dată', () => {
  const r = temp('fos-consolidare-vechi-');
  const personal = path.join(r, 'personal');
  const yobi = path.join(r, 'organizatii', 'yobi');
  const VECHI_P = '---\nid: consolidare\ntitlu: "Consolidarea memoriei"\ngrup: founderos\nstare: pauza\nrezultat: "x"\ndeclansator:\n  fel: timp\n  cadenta: saptamanal\n  fereastra: noaptea\ngazda: madalina\nactivitati: [consolidare]\n---\n';
  const VECHI_A = '---\nid: consolidare\ntitlu: "Consolidarea memoriei"\nrol: knowledge\nfel_de_lucru: autonom\nunelte_permise: [citire-fisiere, scriere-fisiere]\n---\n\n## Pași\n\n1. Scrie în `reguli.md`\n';
  for (const [d, f] of [[personal, { 'loc.yaml': 'fel: personal\nadmin_agenti: liviu\n', 'membri.yaml': 'membri:\n  - id: liviu\n', 'roluri/personal-asistent/fisa.md': fisa('personal-asistent') }],
    [yobi, { 'loc.yaml': 'fel: organizatie\nadmin_agenti: liviu\n', 'membri.yaml': 'membri:\n  - id: liviu\n', 'roluri/knowledge/fisa.md': fisa('knowledge'), 'roluri/metoda/fisa.md': fisa('metoda'), [P]: VECHI_P, [A]: VECHI_A, 'operational/procese/consolidare/activitati/alta.md': '---\nid: alta\n---\n' }]]) {
    for (const [rel, text] of Object.entries(f)) { fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true }); fs.writeFileSync(path.join(d, rel), text); }
    git(d, 'init', '-q');
    git(d, 'add', '-A');
    git(d, 'commit', '-q', '-m', 'loc vechi');
  }
  const { aduSomnul } = require('../instaleaza');
  const spus = aduSomnul(personal);
  assert.deepStrictEqual(spus, [
    'Somnul locului e pus în personal: founderOS pune memoria în ordine în fiecare noapte, între 1 și 5.',
    'Consolidarea din yobi e adusă la forma nouă: somnul locului, în fiecare noapte, făcut de founderOS.',
  ]);
  const p = frontmatter(citeste(yobi, P)).date;
  assert.deepStrictEqual([p.stare, p.gazda, p.declansator.cadenta], ['pauza', 'madalina', 'zilnic'], 'starea și gazda locului rămân');
  assert.doesNotMatch(citeste(yobi, A), /^rol:/m, 'fără rol, și cu asistentul de dinainte pornit');
  assert.match(citeste(yobi, A), /^prin: somn/m);
  assert.strictEqual(citeste(yobi, 'operational/procese/consolidare/activitati/alta.md'), null, 'activitățile vechi ale procesului pleacă');
  for (const d of [personal, yobi]) assert.strictEqual(git(d, 'status', '--porcelain'), '', `salvat în Git: ${path.basename(d)}`);
  assert.deepStrictEqual(aduSomnul(personal), [], 'a doua aducere la zi nu mai face nimic');
  // un proces „consolidare” care nu e al programului rămâne neatins
  const alt = loc({ 'loc.yaml': 'fel: organizatie\n', 'roluri/birou/fisa.md': fisa('birou'), [P]: '---\nid: consolidare\ntitlu: "Al nostru"\n---\n' });
  assert.deepStrictEqual(C.punePeLoc(alt), { altul: true });
});

// ---------- Comanda: somn, --proba, invatat ----------

function personalCuConversatie() {
  const r = temp('fos-consolidare-somn-');
  const personal = path.join(r, 'personal');
  execFileSync('node', [path.join(RADACINA, 'loc-nou.js'), personal, '--nume', 'Ilinca Marin', '--fel', 'personal', '--om', 'ilinca', '--nume-om', 'Ilinca Marin', '--asistent', 'Janice'], { stdio: 'pipe' });
  const { text } = require('../nucleu/conversatii');
  const t = '2026-11-20T09:00:00.000Z';
  const md = text({ info: { sesiune: 's-wa', inceput: t, sfarsit: t, modele: [], titlu: 'WhatsApp' }, mesaje: [
    { t, rol: 'om', text: 'Trimite-i Anei mesajul. Pe WhatsApp îmi scrii scurt, fără saluturi.' }, { t, rol: 'model', text: 'Am trimis.' }] },
  { loc: 'personal', om: 'ilinca', numeOm: 'Ilinca Marin', sursa: 's' });
  const rel = 'memorie/conversatii/2026/11/2026-11-20-wa.md';
  fs.mkdirSync(path.dirname(path.join(personal, rel)), { recursive: true });
  fs.writeFileSync(path.join(personal, rel), md);
  git(personal, 'add', '-A');
  git(personal, 'commit', '-q', '-m', 'conversația');
  const raspunsuri = {
    candidati: { candidati: [{ fel: 'preferinta', text: 'Pe WhatsApp îi scriu scurt, fără saluturi.', titlu: 'WhatsApp: scurt, fără saluturi', provenienta: 'spus de om', vorbe: '„îmi scrii scurt, fără saluturi”', temei: 'omul', conversatia: rel, sursa: 'discuția despre WhatsApp' }] },
    text: { text: '- Ilinca Marin.' },
  };
  return { personal, rel, env: { ...process.env, FOUNDEROS_CLAUDE: FALS, FALS_OBIECTE: JSON.stringify(raspunsuri), FALS_JURNAL: path.join(r, 'apeluri.ndjson') }, jurnal: path.join(r, 'apeluri.ndjson') };
}

const toate = (d) => fs.readdirSync(d, { recursive: true }).filter((f) => !String(f).startsWith('.git')).sort().map((f) => [f, fs.statSync(path.join(d, f)).isFile() ? fs.readFileSync(path.join(d, f), 'utf8') : '']);

test('consolidare.js somn --proba: modelul e chemat, locul rămâne neatins, iar comanda arată ce ar scrie', () => {
  const { personal, env, jurnal } = personalCuConversatie();
  const inainte = toate(personal);
  const out = execFileSync('node', [path.join(RADACINA, 'consolidare.js'), 'somn', '--proba', '--loc', personal], { env, stdio: 'pipe' }).toString();
  assert.deepStrictEqual(toate(personal), inainte, 'nimic scris în loc, semnul nemutat');
  assert.match(out, /^Proba somnului \(pe o copie; locul nu s-a schimbat\), personal/);
  assert.match(out, /adăugate 1/);
  assert.match(out, /Ce ar scrie:[\s\S]*\+ cunoastere\/profil\/preferinte\/[^\n]+\.md[\s\S]*\+ memorie\/somn\/semn\.json/);
  assert.match(out, /- \*\*adaugă\*\* `n-[a-z0-9]+` [^\n]*Pe WhatsApp îi scriu scurt/);
  assert.ok(fs.readFileSync(jurnal, 'utf8').trim().split('\n').length >= 1, 'modelul (fals) a fost chemat');
});

test('consolidare.js somn și invatat: preferința din treacăt ajunge în profil; „Ce am învățat” o spune; a doua rulare nu mai pornește modelul (scenariile 1, 4)', () => {
  const { personal, env, jurnal } = personalCuConversatie();
  const cmd = (...a) => execFileSync('node', [path.join(RADACINA, 'consolidare.js'), ...a, '--loc', personal], { env, stdio: 'pipe' }).toString();
  const out = cmd('somn');
  assert.match(out, /^Somnul, personal/);
  assert.match(out, /apelul extragere \(sonnet/);
  const pref = fs.readdirSync(path.join(personal, 'cunoastere/profil/preferinte')).filter((f) => f.endsWith('.md'));
  assert.strictEqual(pref.length, 1);
  assert.match(citeste(personal, `cunoastere/profil/preferinte/${pref[0]}`), /spus de om: Pe WhatsApp îi scriu scurt, fără saluturi\./);
  assert.ok(citeste(personal, 'memorie/somn/semn.json'));
  const apeluri = fs.readFileSync(jurnal, 'utf8').trim().split('\n').length;
  assert.match(cmd('invatat'), /^- Pe WhatsApp îi scriu scurt, fără saluturi\. \(spus de om; /);
  assert.match(cmd('invatat', '--de-la', '2026-01-01'), /Pe WhatsApp îi scriu scurt/);
  assert.match(cmd('invatat', '--de-la', '2099-01-01'), /^Somnul n-a notat nimic nou\./);
  assert.strictEqual(JSON.parse(cmd('invatat', '--json')).n, 1);
  assert.match(cmd('somn'), /^Nimic nou: modelul nu a pornit\./);
  assert.strictEqual(fs.readFileSync(jurnal, 'utf8').trim().split('\n').length, apeluri, 'a doua rulare nu cheamă modelul');
});

const STARE = `---
consolidat: 2026-11-01
---

# Starea

## Fire active
- **Taskurile cu Mădălina** (livrabilul): aer condiționat, blaturi.
- **Închiderea lunii**: Liviu validează „Recurente”.
- Revizia lui O'Brien la început de noiembrie, apoi lunar

## Decizii în așteptare
- (niciuna)
`;

test('S8, comanda: verifica pornește de la starea din ultimul commit și se oprește la un fir pierdut', () => {
  const d = loc({ 'memorie/stare.md': STARE });
  git(d, 'init', '-q');
  git(d, 'add', '-A');
  git(d, 'commit', '-q', '-m', 'stare');
  fs.writeFileSync(path.join(d, 'memorie/stare.md'), '---\nconsolidat: 2026-11-10\n---\n\n## Fire active\n- **Taskurile cu Mădălina**: blaturi.\n- **Închiderea lunii**: Recurente.\n');
  const cmd = (...a) => { try { return { cod: 0, out: execFileSync('node', [path.join(RADACINA, 'consolidare.js'), ...a, '--loc', d], { stdio: 'pipe' }).toString() }; } catch (e) { return { cod: e.status, out: e.stdout.toString() }; } };
  let r = cmd('verifica');
  assert.strictEqual(r.cod, 2);
  assert.deepStrictEqual(JSON.parse(r.out).pierdute, ["Revizia lui O'Brien la început de"]);
  fs.mkdirSync(path.join(d, 'memorie/sesiuni'), { recursive: true });
  fs.writeFileSync(path.join(d, 'memorie/sesiuni/2026-11-10-consolidare.md'), "- Revizia lui O'Brien la început de noiembrie: făcută pe 3 nov.\n");
  r = cmd('verifica');
  assert.strictEqual(r.cod, 0);
  assert.strictEqual(JSON.parse(r.out).consolidat, '2026-11-10');
  // o legătură ruptă în ce s-a scris o oprește
  fs.appendFileSync(path.join(d, 'memorie/sesiuni/2026-11-10-consolidare.md'), '- [livrabilul](../../crestere/proiecte/crm/livrabile/nu-exista.md)\n');
  r = cmd('verifica');
  assert.strictEqual(r.cod, 2);
  assert.deepStrictEqual(JSON.parse(r.out).legaturiRupte, ['memorie/sesiuni/2026-11-10-consolidare.md → ../../crestere/proiecte/crm/livrabile/nu-exista.md']);
});
