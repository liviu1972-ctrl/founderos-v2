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

test('instaleaza: procesul zilnic de noapte, `grup: founderos`, cu activitatea autonomă `prin: somn`; pasul care scria în reguli și standard nu mai e', () => {
  const org = loc({ 'loc.yaml': 'fel: organizatie\nadmin_agenti: liviu\n', 'roluri/knowledge/fisa.md': fisa('knowledge') });
  assert.deepStrictEqual(C.instaleaza(org, 'knowledge'), { proces: P, activitate: A });
  const proces = frontmatter(citeste(org, P)).date;
  assert.deepStrictEqual(proces, { id: 'consolidare', titlu: 'Consolidarea memoriei', grup: 'founderos', stare: 'activ', rezultat: proces.rezultat,
    declansator: { fel: 'timp', cadenta: 'zilnic', ore: '1-5' }, gazda: 'organizatie', activitati: ['consolidare'] });
  const act = frontmatter(citeste(org, A));
  assert.deepStrictEqual([act.date.id, act.date.rol, act.date.fel_de_lucru, act.date.prin, act.date.unelte_permise, act.date.citeste_din_afara], ['consolidare', 'knowledge', 'autonom', 'somn', undefined, false]);
  assert.match(act.corp, /## Pași\n\n1\. [^\n]+\n(\d\. [^\n]+\n){4}\n## Procedura\n/, 'cinci pași, apoi procedura');
  assert.doesNotMatch(`${JSON.stringify(proces)}${act.corp}`, /\{\{|consolidare\.js|scriere-fisiere|săptămân/i);
  assert.doesNotMatch(act.corp, /scrii[^\n]*`reguli\.md`|în `standard\.md` al lui/, 'pasul vechi, care scria în reguli.md și standard.md, a plecat');
  assert.match(act.corp, /Somnul nu scrie în `fisa\.md`, în `reguli\.md` și în `standard\.md`/);

  const personal = loc({ 'loc.yaml': 'fel: personal\nadmin_agenti: liviu\n', 'roluri/personal-asistent/fisa.md': fisa('personal-asistent') });
  C.instaleaza(personal, 'personal-asistent');
  assert.match(citeste(personal, P), /^gazda: liviu$/m, 'pentru un rol personal, gazda e omul lui');
  assert.throws(() => C.instaleaza(org, 'nu-exista'), /nu are fișă/);
});

test('procesul instalat e citit de model și de ceas: zilnic, între 1 și 5, activitatea făcută de somn, fără probleme', () => {
  const model = require('../nucleu/model');
  const R = require('../nucleu/ceas');
  const org = loc({ 'loc.yaml': 'fel: organizatie\nadmin_agenti: liviu\n', 'roluri/knowledge/fisa.md': fisa('knowledge') });
  execFileSync('node', [path.join(RADACINA, 'consolidare.js'), 'instaleaza', '--rol', 'knowledge', '--loc', org], { stdio: 'pipe' });
  const p = model.proces(org, 'consolidare');
  assert.deepStrictEqual([p.grup, p.macroproces, p.stare, p.declansator.fel, p.declansator.cadenta, p.gazda, p.activitati], ['founderos', null, 'activ', 'timp', 'zilnic', 'organizatie', ['consolidare']]);
  const [a] = model.activitati(org, 'consolidare');
  assert.deepStrictEqual([a.id, a.rol, a.felDeLucru, a.prin, a.unelte, a.pasi.length], ['consolidare', 'knowledge', 'autonom', 'somn', [], 5]);
  assert.deepStrictEqual(model.verifica(org), [], 'modelul nu are nimic de reproșat procesului instalat');
  const [r] = R.citesteProcese(org);
  assert.deepStrictEqual([r.cadenta, r.ore, R.fereastraLui(r).text], [{ tip: 'zilnic', n: 1 }, { de: 1, pana: 5 }, '1–5']);
});

test('rolulSomnului: în locul personal, asistentul; în organizație, Yobi (`metoda`), apoi cunoașterea, apoi primul agent pornit; fără agent pornit, nimeni', () => {
  const personal = loc({ 'loc.yaml': 'fel: personal\n', 'roluri/personal-asistent/fisa.md': fisa('personal-asistent') });
  assert.strictEqual(C.rolulSomnului(personal), 'personal-asistent');
  const org = (roluri) => loc({ 'loc.yaml': 'fel: organizatie\nadmin_agenti: liviu\n', ...Object.fromEntries(Object.entries(roluri).map(([id, x]) => [`roluri/${id}/fisa.md`, fisa(id, x)])) });
  assert.strictEqual(C.rolulSomnului(org({ vanzari: '', knowledge: '', metoda: '' })), 'metoda');
  assert.strictEqual(C.rolulSomnului(org({ vanzari: '', knowledge: '' })), 'knowledge');
  assert.strictEqual(C.rolulSomnului(org({ vanzari: '', birou: '' })), 'birou', 'primul pornit, în ordinea hărții');
  assert.strictEqual(C.rolulSomnului(org({ metoda: 'stare: pregatit\n', vanzari: '' })), 'vanzari', 'un rol pregătit nu are agent');
  assert.strictEqual(C.rolulSomnului(org({ metoda: 'stare: pregatit\n', arhiva: 'agent: false\n' })), null);
});

test('locul nou: cel personal are somnul la asistent; organizația nouă îl are de la început, fără agent (P4c); cu un agent pornit, la el', () => {
  const r = temp('fos-consolidare-rad-');
  const personal = path.join(r, 'personal');
  execFileSync('node', [path.join(RADACINA, 'loc-nou.js'), personal, '--nume', 'Ilinca Marin', '--fel', 'personal', '--om', 'ilinca', '--nume-om', 'Ilinca Marin', '--asistent', 'Janice'], { stdio: 'pipe' });
  assert.match(citeste(personal, A), /^rol: personal-asistent$/m);
  assert.match(citeste(personal, A), /^prin: somn/m);
  assert.strictEqual(git(personal, 'status', '--porcelain'), '', 'e în commitul locului');

  // organizația fără niciun agent: somnul e al locului, activitatea n-are rol (memoria organizației §5)
  const org = path.join(r, 'organizatii', 'zarva');
  execFileSync('node', [path.join(RADACINA, 'loc-nou.js'), org, '--nume', 'Zarva', '--fel', 'organizatie', '--om', 'ilinca'], { stdio: 'pipe' });
  assert.match(citeste(org, A), /^prin: somn/m);
  assert.doesNotMatch(citeste(org, A), /^rol:/m, 'fără rol');
  assert.strictEqual(git(org, 'status', '--porcelain'), '', 'e în commitul locului');
  assert.deepStrictEqual(C.punePeLoc(org), { deja: true, rol: '' });
  const model = require('../nucleu/model');
  assert.deepStrictEqual(model.verifica(org).filter((m) => m.includes('consolidare')), [], 'modelul nu cere rol activității făcute de somn');
  const R = require('../nucleu/ceas');
  const [p] = R.citesteProcese(org);
  assert.deepStrictEqual([p.id, p.rol, p.autonom], ['consolidare', null, true], 'ceasul o vede ca autonomă');
  assert.strictEqual(C.rand(org, { pus: true, rol: null }), 'Somnul organizației e pus în zarva: rulează noaptea, între 1 și 5, fără niciun agent.');

  // o organizație veche, fără somn, care are acum un agent pornit: îl primește la el, o singură dată
  const alta = path.join(r, 'organizatii', 'alta');
  execFileSync('node', [path.join(RADACINA, 'loc-nou.js'), alta, '--nume', 'Alta', '--fel', 'organizatie', '--om', 'ilinca'], { stdio: 'pipe' });
  fs.rmSync(path.join(alta, 'operational', 'procese', 'consolidare'), { recursive: true });
  fs.mkdirSync(path.join(alta, 'roluri', 'birou'), { recursive: true });
  fs.writeFileSync(path.join(alta, 'roluri', 'birou', 'fisa.md'), fisa('birou', 'stare: pregatit\n'));
  const faraAgent = C.punePeLoc(alta);
  assert.deepStrictEqual([faraAgent.pus, faraAgent.rol], [true, null], 'un rol pregătit nu e încă agent: somnul fără rol');
  fs.rmSync(path.join(alta, 'operational', 'procese', 'consolidare'), { recursive: true });
  fs.writeFileSync(path.join(alta, 'roluri', 'birou', 'fisa.md'), fisa('birou'));
  const pus = C.punePeLoc(alta);
  assert.deepStrictEqual([pus.pus, pus.rol], [true, 'birou']);
  const dupa = citeste(alta, P);
  assert.deepStrictEqual(C.punePeLoc(alta), { deja: true, rol: 'birou' });
  assert.strictEqual(citeste(alta, P), dupa, 'a doua oară nu schimbă nimic');
});

test('locul vechi: consolidarea de dinainte (agent cu unelte, săptămânal) e adusă la forma nouă la aducerea la zi, cu starea, gazda și rolul ei; o dată', () => {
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
    'Somnul agenților e pus în personal, la personal-asistent: rulează noaptea, între 1 și 5.',
    'Consolidarea din yobi e adusă la forma nouă: somnul agenților, zilnic, noaptea, la knowledge.',
  ]);
  const p = frontmatter(citeste(yobi, P)).date;
  assert.deepStrictEqual([p.stare, p.gazda, p.declansator.cadenta], ['pauza', 'madalina', 'zilnic'], 'starea și gazda locului rămân');
  assert.match(citeste(yobi, A), /^rol: knowledge$/m, 'rolul de dinainte rămâne, cât are agent pornit');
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
