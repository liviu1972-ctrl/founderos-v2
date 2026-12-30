'use strict';
// Marginea pornirii (docs/memoria-agentilor.md §6 „Dimineața”: contextul de pornire nu crește; o ține programul și o
// păzește un test). Din v1, `tests/pornire-plafon.test.js` (3 teste, `incadreaza` din `hooks/lib/common.js`), adaptate:
// platforma ține 10.000 de caractere din contextul adăugat de hook; textul hook-ului se încadrează pe bucăți, iar
// tăierea cu notă e doar plasa. Pe lângă v1: pornirea întreagă a unui loc personal cu „pe de rost” plin, măsurată cu
// `CLAUDE.md` și importurile lui, nu trece de cât era înainte de memoria agenților.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { incadreaza } = require('../adaptoare/claude/hook');
const { MARGINI } = require('../nucleu/trepte');

const PROGRAM = path.resolve(__dirname, '..');
const ENV = { GIT_AUTHOR_NAME: 'P', GIT_AUTHOR_EMAIL: 'p@example.com', GIT_COMMITTER_NAME: 'P', GIT_COMMITTER_EMAIL: 'p@example.com', FOUNDEROS_FARA_INTERFATA: '1' };
// Pornirea dinainte de memoria agenților, măsurată pe locul de probă al raportului 77 (pe teren, ~11.600, raportul 69 e):
// 10.911 caractere. Cu „pe de rost” plin, pornirea nu trece de ea (D §6; `peDeRostLaPornire` 2.200). Marginea stă în
// `trepte.MARGINI`, lângă a organizației (memoria organizației §11).
const PORNIRE = MARGINI.pornirePersonal;
const STARE_77 = 516; // starea din măsurarea raportului 77

// Căile din contextul hook-ului, puse ca pe teren (programul în `C:\founderos\program`, locurile sub `C:\founderos`):
// hook-ul scrie calea programului de trei ori și, în organizație, calea locului personal o dată, deci aceeași pornire
// măsura cu până la ~250 de caractere mai mult sau mai puțin după folderul clonei și folderul temporar (raportul 116).
const radacina = (loc) => (path.basename(path.dirname(loc)) === 'organizatii' ? path.dirname(path.dirname(loc)) : path.dirname(loc));
const peTeren = (ctx, loc) => [[PROGRAM, 'C:/founderos/program'], [radacina(loc), 'C:/founderos']]
  .reduce((t, [cale, teren]) => t.split(cale.replace(/\\/g, '/')).join(teren).split(cale).join(teren.replace(/\//g, '\\')), ctx);

function locPersonal() {
  const rad = temp('fos-pornire-');
  const env = { ...process.env, ...ENV, FOUNDEROS_CLAUDE_HOME: path.join(rad, 'profil-claude') };
  const loc = path.join(rad, 'personal');
  execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), loc, '--nume', 'Ilinca Marin', '--fel', 'personal', '--om', 'ilinca', '--nume-om', 'Ilinca'], { stdio: 'pipe', env });
  const scrie = (rel, t) => { fs.mkdirSync(path.dirname(path.join(loc, rel)), { recursive: true }); fs.writeFileSync(path.join(loc, rel), t); };
  return { loc, env, scrie };
}

const hook = (loc, env) => execFileSync('node', [path.join(PROGRAM, 'adaptoare', 'claude', 'hook.js'), 'start'],
  { input: '{}', env: { ...env, CLAUDE_PROJECT_DIR: loc, FOUNDEROS_OM: 'Ilinca' }, stdio: ['pipe', 'pipe', 'pipe'] }).toString();

// „Pe de rost” plin: n note de ~240 de caractere, în forma notei, cu coadă.
const peDeRost = (n, lung = 225) => `# Pe de rost\n\nPuținele note care contează.\n\n${Array.from({ length: n }, (_, i) => `- 2026-11-${String((i % 28) + 1).padStart(2, '0')} · discuția · spus de om: Nota ${i + 1}: ${'verific starea conexiunii înainte să trimit, scriu scurt, fără saluturi lungi, cu pașii numerotați și fără termene pe care nu le-a spus omul; '.repeat(3).slice(0, lung)} \`n-${String(i).padStart(4, '0')} ×${(i % 5) + 1} 2026-11-20\``).join('\n')}\n`;
const extras = `---\namprenta: x\n---\n${'Ilinca Marin, fondatoarea Atelierului Nord (8 oameni, mobilier la comandă). Apropiați: Dan (soțul), Radu (contabilul). '.repeat(8).slice(0, 795)}\n`;

test('incadreaza: textul final, cu tot cu notă, nu trece de margine; fără jumătate de caracter (din v1)', () => {
  assert.ok(MARGINI.contextPornire <= 9500, 'marjă față de cele 10.000 ale platformei');
  assert.strictEqual(incadreaza('scurt'), 'scurt');
  const lung = incadreaza('a'.repeat(20000), 1000, 'x.md');
  assert.strictEqual(lung.length, 1000);
  assert.match(lung, /tăiat la 1000 de caractere; restul în x\.md\]$/);
  const emoji = incadreaza(`${'a'.repeat(940)}${'😀'.repeat(100)}`, 1000);
  assert.ok(emoji.length <= 1000);
  assert.doesNotMatch(emoji, /[\uD800-\uDBFF](?![\uDC00-\uDFFF])/, 'fără jumătate de caracter');
});

test('pornirea mare încape singură: pe de rost cu 40 de note, teme, istoric, 60 de preferințe; memoria în marginea ei, fără tăiere (din v1, adaptat)', () => {
  const { loc, env, scrie } = locPersonal();
  scrie('roluri/personal-asistent/caiet/pe-de-rost.md', peDeRost(40, 240));
  for (let t = 0; t < 12; t++) scrie(`roluri/personal-asistent/caiet/tema-${t}.md`, peDeRost(15).replace('# Pe de rost', `# Tema „tema-${t}”`));
  scrie('roluri/personal-asistent/caiet/istoric/2026.md', peDeRost(300).replace('# Pe de rost', '# Istoricul caietului, 2026'));
  scrie('cunoastere/profil/pe-scurt.md', extras);
  for (let i = 0; i < 60; i++) scrie(`cunoastere/profil/preferinte/p-${i}.md`, `---\ntitlu: "Preferința ${i}: ${'cu un titlu destul de lung '.repeat(3)}"\n---\n`);
  const ctx = hook(loc, env);
  assert.ok(ctx.length <= MARGINI.contextPornire, `contextul hook-ului are ${ctx.length} caractere`);
  assert.doesNotMatch(ctx, /tăiat la/, 'pachetul s-a încadrat singur, fără plasă');
  assert.match(ctx, /^founderOS: programul e în /, 'calea programului, prima');
  const memorie = /Despre Ilinca, pe scurt[\s\S]*?(?=\nfounderOS: |$)/.exec(ctx)[0];
  assert.ok(memorie.length <= MARGINI.peDeRostLaPornire + 250, `extrasul și pe de rost au ${memorie.length} caractere`);
  assert.match(memorie, /\n- Nota 5: /, 'cele mai întărite întâi (×5)');
  assert.doesNotMatch(memorie, /`n-\d{4}/, 'fără cozi');
  assert.doesNotMatch(ctx, /Tema „tema-|Istoricul caietului/, 'temele și istoricul nu se încarcă');
  assert.match(ctx, /\n- … și încă \d+, în același folder\n/, 'preferințele, plafonate');
});

test('la pornire: ce a notat somnul și rulările căzute (în stare), memoria doar pe acest calculator, somnul pus unde lipsește (D §6, §10)', () => {
  const { loc, env, scrie } = locPersonal();
  const azi = require('../nucleu/structura').ziLocala();
  let ctx = hook(loc, env);
  assert.doesNotMatch(ctx, /somnul a notat|din rulările ceasului|Somnul locului e pus|Somnul din/, 'nimic de spus');
  assert.match(ctx, /founderOS: memoria acestui loc stă doar pe acest calculator, fără copie pe GitHub; spune-i omului într-un rând\. Copia: „Copia pe GitHub a locului personal”/);
  // o dată pe zi: a doua pornire a zilei tace (raportul 77); fără om de față (ceasul) tace oricum
  assert.doesNotMatch(hook(loc, env), /stă doar pe acest calculator/, 'a doua pornire a zilei');
  fs.rmSync(path.join(loc, '.git', 'founderos-copie.json'));
  assert.doesNotMatch(execFileSync('node', [path.join(PROGRAM, 'adaptoare', 'claude', 'hook.js'), 'start'], { input: '{"permission_mode":"dontAsk"}', env: { ...env, CLAUDE_PROJECT_DIR: loc, FOUNDEROS_OM: 'Ilinca' } }).toString(), /stă doar pe acest calculator/);
  assert.ok(!fs.existsSync(path.join(loc, '.git', 'founderos-copie.json')), 'fără om, ziua nu se consumă');
  scrie(`memorie/somn/${azi}.md`, `# Somnul din ${azi}\n\n## personal-asistent · 01:10, lotul 1\n\nConversațiile: \`memorie/conversatii/x.md\` (mesajele 1–2).\n\n- **adaugă** \`n-ozbo\` în pe de rost (tema „whatsapp”, îndreptarea omului): Întâi verific starea conexiunii, apoi trimit.\n  - spus de om · discuția \`memorie/conversatii/x.md\` · vorbele: „întâi verifici starea”\n- **adaugă** \`n-ab12\` în tema „calendar”: Întâlnirile nu înainte de 9.\n  - dedus de model · discuția \`memorie/conversatii/x.md\`\n`);
  const n = require('../nucleu/somn').ceAmInvatat(loc).n;
  assert.ok(n > 0, 'nota somnului se citește');
  scrie('memorie/rulari/2026-11.md', `# Rulările ceasului, 2026-11\n\n- ${new Date(Date.now() - 3600e3).toISOString()} · seara · esuata · conexiunea a căzut\n`);
  fs.rmSync(path.join(loc, 'operational', 'procese', 'consolidare'), { recursive: true, force: true });
  ctx = hook(loc, env);
  // ce a notat somnul și rularea căzută: le spune starea făcută de program (memoria organizației §10, refăcută la
  // sfârșitul rulării somnului), nu un rând în plus al pornirii
  assert.doesNotMatch(ctx, /somnul a notat|din rulările ceasului/, 'pornirea nu repetă ce e în stare');
  require('../nucleu/stare').refa(loc);
  const stare = fs.readFileSync(path.join(loc, 'memorie', 'stare.md'), 'utf8');
  assert.match(stare, /## Rulările căzute\n\n- `seara` a căzut \(\d{4}-\d{2}-\d{2}\): conexiunea a căzut\n/);
  assert.match(stare, new RegExp(`## Ultimul somn\\n\\n- ${azi}: ${n === 1 ? 'un lucru notat' : `${n} lucruri notate`} \\(\`consolidare\\.js invatat\`; le spui omului când le cere\\)\\n`));
  execFileSync('git', ['checkout', '--', 'memorie/stare.md'], { cwd: loc });
  assert.match(ctx, /founderOS: Somnul locului e pus în personal: founderOS pune memoria în ordine în fiecare noapte/);
  assert.ok(fs.existsSync(path.join(loc, 'operational', 'procese', 'consolidare', 'proces.md')), 'procesul e la loc');
  assert.match(execFileSync('git', ['status', '--porcelain'], { cwd: loc }).toString(), /^$/, 'ce a pus pornirea e salvat');

  // un loc făcut înainte de 24 nov.: somnul agățat de asistentă. Pornirea îl face al locului, cu commitul lui, o dată.
  const act = path.join(loc, 'operational', 'procese', 'consolidare', 'activitati', 'consolidare.md');
  fs.writeFileSync(act, fs.readFileSync(act, 'utf8').replace(/^titlu: .*$/m, 'titlu: "Somnul asistenților"\nrol: personal-asistent'));
  execFileSync('git', ['commit', '-qam', 'somnul la asistentă, ca înainte de 24 nov.'], { cwd: loc, env });
  ctx = hook(loc, env);
  assert.match(ctx, /founderOS: Somnul din personal e acum al locului, nu al rolului personal-asistent: founderOS pune memoria în ordine în fiecare noapte\. Spune-i omului într-un rând\./);
  assert.doesNotMatch(fs.readFileSync(act, 'utf8'), /^rol:/m);
  assert.match(fs.readFileSync(act, 'utf8'), /^titlu: "Somnul locului"$/m);
  const subiecte = execFileSync('git', ['log', '--format=%s'], { cwd: loc }).toString();
  assert.match(subiecte, /^Somnul locului: activitatea de somn e a locului, fără rol$/m, 'commitul lui');
  assert.doesNotMatch(hook(loc, env), /Somnul din personal/, 'a doua pornire nu mai are ce face');
});

test('un pachet mic rămâne întreg; pornirea întreagă a unui loc personal cu pe de rost plin nu trece de cât era (D §6)', () => {
  const { loc, env, scrie } = locPersonal();
  // ce sesiunile țin în stare: cinci fire active, plus secțiunea veche a ceasului, pe care pornirea o scoate
  scrie('memorie/stare.md', `# Starea locului „Ilinca Marin”\n\nCe e în lucru acum.\n\n## Fire active\n\n${['Oferta pentru Lumina: de trimis joi, după prețul furnizorului.', 'WhatsApp: conexiunea a rămas o dată în „porneste”.', 'Contabilitatea pe noiembrie: lipsește extrasul.', 'Copia pe GitHub: amânată până după vacanță.', 'Calendarul: întâlnirea cu Radu, pe 28 nov.'].map((x) => `- **${x.split(':')[0]}**:${x.split(':').slice(1).join(':')}`).join('\n')}\n\n## Rulările ceasului\n\n${'- `seara-2026-11-23`: cazul e închis; rularea din 2026-11-23 21:05: reusita.\n'.repeat(8)}`);
  for (const t of ['Pe WhatsApp îi scriu scurt', 'Sumele: fără TVA', 'Pașii, câte unul, numerotați', 'Emailurile către clienți le semnează ea', 'Întâlnirile nu înainte de 9']) scrie(`cunoastere/profil/preferinte/${t.length}-${t.slice(0, 3).toLowerCase().replace(/[^a-z]/g, '')}.md`, `---\ntitlu: "${t}"\n---\n`);
  scrie('roluri/personal-asistent/caiet/pe-de-rost.md', peDeRost(20));
  scrie('cunoastere/profil/pe-scurt.md', extras);
  const ctx = hook(loc, env);
  assert.doesNotMatch(ctx, /tăiat la/);
  assert.doesNotMatch(fs.readFileSync(path.join(loc, 'memorie', 'stare.md'), 'utf8'), /Rulările ceasului/, 'rulările au ieșit din starea încărcată');
  // pornirea întreagă: CLAUDE.md cu importurile lui, plus contextul hook-ului; propunerea onboardingului nu intră (pe
  // teren, onboardingul e făcut)
  const claude = fs.readFileSync(path.join(loc, 'CLAUDE.md'), 'utf8');
  const importuri = claude.split('\n').filter((l) => /^@\S+$/.test(l)).map((l) => fs.readFileSync(path.join(loc, l.slice(1)), 'utf8').length);
  const fara = claude.split('\n').filter((l) => !/^@\S+$/.test(l)).join('\n').trim().length;
  const hookFara = peTeren(ctx, loc).split('\n').filter((l) => !l.startsWith('founderOS: onboardingul')).join('\n').length;
  const total = fara + importuri.reduce((a, b) => a + b, 0) + hookFara;
  assert.ok(total <= PORNIRE, `pornirea are ${total} de caractere (CLAUDE.md ${fara}, importurile ${importuri.join(' + ')}, hook-ul ${hookFara})`);
});

// ---------- Memoria organizației (§11, §14 scenariul 9; pachetul P6) ----------

// Pornirea întreagă, pe părți: CLAUDE.md fără importuri, fiecare import, contextul hook-ului (fără propunerea
// onboardingului, cu căile ca pe teren, ca mai sus).
function pornirea(loc, ctx) {
  const claude = fs.readFileSync(path.join(loc, 'CLAUDE.md'), 'utf8');
  const importuri = Object.fromEntries(claude.split('\n').filter((l) => /^@\S+$/.test(l)).map((l) => [l.slice(1), fs.readFileSync(path.join(loc, l.slice(1)), 'utf8').length]));
  const fara = claude.split('\n').filter((l) => !/^@\S+$/.test(l)).join('\n').trim().length;
  const hookFara = peTeren(ctx, loc).split('\n').filter((l) => !l.startsWith('founderOS: onboardingul')).join('\n').length;
  const total = fara + Object.values(importuri).reduce((a, b) => a + b, 0) + hookFara;
  return { total, fara, importuri, hook: hookFara, text: `${total} (CLAUDE.md ${fara}, ${Object.entries(importuri).map(([k, v]) => `${k} ${v}`).join(', ')}, hook-ul ${hookFara})` };
}

const zi = (n) => require('../nucleu/structura').ziLocala(new Date(Date.now() - n * 864e5));
const T = require('../nucleu/taskuri');
const idTask = (n, i) => `t-${zi(n).replace(/-/g, '')}-${String(i).padStart(8, '0').replace(/\d/g, (c) => 'abcdefghjk'[c])}`;

// Șase luni de lucru inventat într-un loc: taskuri (multe închise, destule deschise), câte o notă a discuției pe zi, cu
// firul ei, câte o notă a somnului pe noapte, rulări (unele căzute), cazuri și observații. `oameni`: responsabilii
// taskurilor, prin rotație.
function saseLuni(loc, oameni, { organizatie = false } = {}) {
  const scrie = (rel, t) => { fs.mkdirSync(path.dirname(path.join(loc, rel)), { recursive: true }); fs.writeFileSync(path.join(loc, rel), t); };
  for (let n = 0; n < 180; n++) {
    for (let k = 0; k < 3; k++) {
      const i = n * 3 + k;
      const id = idTask(n, i);
      const deschis = n < 40 && k === 0;
      scrie(`taskuri/${id.slice(2, 6)}/${id}.md`, T.compune({ id, tip: 'task', titlu: `Lucrul ${i}: ${'oferta, factura, inventarul, comanda, livrarea '.slice(0, 20 + (i % 25))}`, versiune: 1, responsabil: oameni[i % oameni.length], stare: deschis ? 'de_facut' : 'incheiata', rezultat: deschis ? null : 'reusita', termen: zi(n - 7), prioritate: 'normala' }));
    }
    scrie(`memorie/sesiuni/${zi(n)}-discutia-${n}.md`, `# Discuția din ${zi(n)}\n\nAm lucrat la oferte și la comenzi.\n\n**De unde se continuă:** firul zilei ${n}: ${'aștept răspunsul clientului și verific prețul la furnizor '.slice(0, 40 + (n % 20))}\n`);
    scrie(`memorie/somn/${zi(n)}.md`, `# Somnul din ${zi(n)}\n\n## ${organizatie ? 'organizatie' : 'personal-asistent'} · 01:10, lotul 1\n\n- **adaugă** \`n-${String(n).padStart(4, '0')}\` în pe de rost: nota nopții ${n}.\n  - dedus de model · discuția \`memorie/conversatii/x.md\`\n${organizatie && n % 5 === 0 ? `- **de anunțat** \`om:${oameni[n % oameni.length].split(':')[1]}\`: vorba ta din noaptea ${n} a rămas a responsabilului\n` : ''}`);
  }
  for (let m = 0; m < 6; m++) {
    const d = new Date(Date.now() - m * 30 * 864e5);
    scrie(`memorie/rulari/${d.toISOString().slice(0, 7)}.md`, `# Rulările ceasului\n\n${Array.from({ length: 30 }, (_, i) => `- ${new Date(d.getTime() - i * 864e5).toISOString()} · seara · ${i % 9 === 0 ? 'esuata' : 'reusita'} · rularea ${i}`).join('\n')}\n`);
  }
  if (!organizatie) return;
  // Asistentul de sistem vine cu orice organizație (raportul 119), cu onboardingul de făcut. După șase luni de lucru, onboardingul
  // lui e încheiat: așa e modelat locul, iar rândul lui din harta rolurilor nu mai are propoziția onboardingului.
  const fisaDeSistem = path.join(loc, 'roluri', 'sistem-organizational', 'fisa.md');
  if (fs.existsSync(fisaDeSistem)) fs.writeFileSync(fisaDeSistem, fs.readFileSync(fisaDeSistem, 'utf8').replace(/^onboarding: de-facut$/m, 'onboarding: incheiat'));
  for (let i = 0; i < 25; i++) scrie(`operational/cazuri/${zi(i).slice(0, 4)}/ofertare-${zi(i)}.md`, `---\ntip: caz\nid: ofertare-${zi(i)}\nproces: ofertare\ntitlu: "Oferta ${i} pentru un client"\nstare: ${i < 12 ? 'deschis' : 'inchis'}\ndeschis_de: om:luciana\ndeschis_la: ${zi(i)}T09:00:00Z\n---\n`);
  const J = require('../nucleu/jurnal');
  for (let i = 0; i < 30; i++) {
    const o = J.adauga(loc, { text: `Constatarea ${i} despre ofertare: prețul vine târziu.`, subiect: `constatarea ${i}`, despre: i % 2 ? 'proces:ofertare' : undefined, ...(i % 3 === 0 ? { alegeri: ['rămâne ce a spus Luciana', 'rămâne ce a spus Andreea'] } : {}) }, { de: 'om:andreea' });
    if (i % 4 === 0) J.deDiscutat(loc, o.id, { de: 'om:ilinca' });
    if (i >= 18) J.inchide(loc, o.id, { urmare: 'nimic' }, { de: 'om:ilinca' });
  }
}

// Delta, inventată: rădăcina cu locul personal al Lucianei (omul de la calculator) și organizația, cu trei oameni, două
// roluri, un proces și un regulament.
function delta({ reguli = null } = {}) {
  const rad = temp('fos-pornire-org-');
  const env = { ...process.env, ...ENV, FOUNDEROS_CLAUDE_HOME: path.join(rad, 'profil-claude') };
  const personal = path.join(rad, 'personal');
  const loc = path.join(rad, 'organizatii', 'delta');
  execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), personal, '--nume', 'Luciana Pop', '--fel', 'personal', '--om', 'luciana', '--nume-om', 'Luciana'], { stdio: 'pipe', env });
  execFileSync('node', [path.join(PROGRAM, 'loc-nou.js'), loc, '--nume', 'Delta', '--fel', 'organizatie', '--om', 'ilinca', '--nume-om', 'Ilinca Marin'], { stdio: 'pipe', env });
  const scrie = (rel, t, unde = loc) => { fs.mkdirSync(path.dirname(path.join(unde, rel)), { recursive: true }); fs.writeFileSync(path.join(unde, rel), t); };
  scrie('membri.yaml', 'membri:\n  - id: ilinca\n    nume: Ilinca Marin\n    nivel: admin\n  - id: luciana\n    nume: Luciana Pop\n    nivel: membru\n  - id: andreea\n    nume: Andreea Ionescu\n    nivel: membru\n');
  scrie('roluri/vanzari/fisa.md', '---\nid: vanzari\npersonaj: "Nog"\nfunctie: "Vânzări"\ntitular: luciana\nse_ocupa_de: "ofertele și clienții"\n---\n\n# Nog\n');
  scrie('roluri/logistica/fisa.md', '---\nid: logistica\npersonaj: "Vera"\nfunctie: "Logistică"\ntitular: andreea\nse_ocupa_de: "stocul și livrările"\n---\n\n# Vera\n');
  scrie('operational/procese/ofertare/proces.md', '---\nid: ofertare\ntitlu: "Ofertare"\nstare: activ\nresponsabil: rol:vanzari\nrezultat: "oferta trimisă clientului"\ndeclansator:\n  fel: om\nactivitati: [calcul-pret]\n---\n');
  scrie('operational/procese/ofertare/activitati/calcul-pret.md', '---\nid: calcul-pret\ntitlu: "Calculul prețului"\nrol: vanzari\nfel_de_lucru: asistat\n---\n\n## Pași\n\n- Ia cererea clientului\n');
  if (reguli) scrie('reguli.md', reguli);
  for (const t of ['Pe WhatsApp îi scriu scurt', 'Sumele: fără TVA', 'Pașii, câte unul, numerotați', 'Emailurile către clienți le semnează ea', 'Întâlnirile nu înainte de 9']) scrie(`cunoastere/profil/preferinte/${t.length}-${t.slice(0, 3).toLowerCase().replace(/[^a-z]/g, '')}.md`, `---\ntitlu: "${t}"\n---\n`, personal);
  const pornit = (dir = loc, om = 'Luciana Pop') => execFileSync('node', [path.join(PROGRAM, 'adaptoare', 'claude', 'hook.js'), 'start'],
    { input: '{}', env: { ...env, CLAUDE_PROJECT_DIR: dir, FOUNDEROS_OM: om }, stdio: ['pipe', 'pipe', 'pipe'] }).toString();
  return { loc, personal, env, scrie, pornit };
}

// Un regulament trecut de o pagină: 40 de reguli de câte ~180 de caractere.
const REGULAMENT_LUNG = `# Regulamentul Deltei\n\n${Array.from({ length: 40 }, (_, i) => `- Regula ${i + 1}: ${'nicio ofertă nu pleacă fără prețul verificat la furnizor și fără acordul responsabilului de vânzări, '.repeat(2).slice(0, 170)}`).join('\n')}\n`;

test('organizația, un pachet mic (din v1, extins): regulamentul scurt se încarcă întreg, fără tăiere, iar pornirea e mică', () => {
  const { loc, pornit } = delta();
  const ctx = pornit();
  assert.ok(ctx.length <= MARGINI.contextPornire);
  assert.doesNotMatch(ctx, /tăiat la/);
  assert.match(fs.readFileSync(path.join(loc, 'CLAUDE.md'), 'utf8'), /^@AGENTS\.md\n\n@reguli\.md\n\n/, 'regulamentul scurt, prin import, întreg');
  const p = pornirea(loc, ctx);
  assert.ok(p.total <= MARGINI.pornireOrganizatie, `pornirea organizației are ${p.text}`);
});

test('Drive-ul, pas „dacă vrei” cerut de asistentul de sistem: spus cel mult o dată pe zi, doar cu omul de față, deloc după „nu-l vreau”; cu numele canonic, fără personaj ales', () => {
  const { loc, personal, env } = delta();
  const config = path.join(path.dirname(personal), 'claude.json');
  fs.writeFileSync(config, '{}');
  const porneste = (intrare = '{}') => execFileSync('node', [path.join(PROGRAM, 'adaptoare', 'claude', 'hook.js'), 'start'],
    { input: intrare, env: { ...env, CLAUDE_PROJECT_DIR: loc, FOUNDEROS_OM: 'Luciana Pop', FOUNDEROS_CLAUDE_CONFIG: config }, stdio: ['pipe', 'pipe', 'pipe'] }).toString();
  const RAND = /- fisiere \(cerută de asistentul de sistem\): conectorul drive nu e conectat .*e un pas „dacă vrei”, spus azi o dată: dacă omul nu-l vrea, `node ".*instaleaza\.js" noteaza drive --nu-vreau`/;
  // 8 dec.: fără nicio sursă (nici fișierul programului, nici câmpul vechi), Drive-ul e „nu știu”: rândul tace
  assert.doesNotMatch(porneste(), /cerută de/, 'fără sursă nu se spune lipsă');
  // Claude Code a spus că Drive-ul nu e în cont
  fs.writeFileSync(path.join(path.dirname(config), 'conectori-cont.json'), JSON.stringify({ la: new Date().toISOString(), sursa: 'claude mcp list', conectori: { 'claude.ai Gmail': 'legat' } }));
  // pe ceas (fără om de față), nu se spune și nu se socotește
  assert.doesNotMatch(porneste('{"permission_mode":"dontAsk"}'), /cerută de/);
  assert.match(porneste(), RAND);
  assert.doesNotMatch(porneste(), /cerută de/, 'a doua sesiune a zilei tace');
  // a doua zi, iar o dată
  fs.writeFileSync(path.join(personal, '.git', 'founderos-capacitati.json'), JSON.stringify({ spus: { drive: '2020-01-01' } }));
  assert.match(porneste(), RAND);
  fs.writeFileSync(path.join(personal, '.git', 'founderos-capacitati.json'), JSON.stringify({ spus: { drive: '2020-01-01' } }));
  require('../nucleu/instalare').noteaza(personal, 'drive', { nuVreau: true });
  assert.doesNotMatch(porneste(), /cerută de/, 'omul nu-l vrea');
  // harta rolurilor și starea spun „asistentul de sistem”
  assert.match(fs.readFileSync(path.join(loc, 'roluri', 'harta.md'), 'utf8'), /^- \*\*asistentul de sistem\*\* \(`roluri\/sistem-organizational\/`\)/m);
  assert.doesNotMatch(fs.readFileSync(path.join(loc, 'roluri', 'harta.md'), 'utf8'), /\*\*Yobi\*\*/);
});

test('organizația: regulamentul trecut de o pagină se încarcă tăiat, cu notă că restul e în reguli.md; fișierul rămâne întreg (din v1, constituția)', () => {
  const { loc, pornit } = delta({ reguli: REGULAMENT_LUNG });
  pornit();
  const claude = fs.readFileSync(path.join(loc, 'CLAUDE.md'), 'utf8');
  assert.doesNotMatch(claude, /^@reguli\.md$/m);
  const bucata = /## Regulamentul locului \(`reguli\.md`\), tăiat la o pagină\n\n([\s\S]*?)\n\n@/.exec(claude);
  assert.ok(bucata, 'regulamentul, în CLAUDE.md');
  assert.ok(bucata[1].length <= MARGINI.pagina, `regulamentul încărcat are ${bucata[1].length} caractere`);
  assert.match(bucata[1], /^# Regulamentul Deltei\n\n- Regula 1: /);
  assert.match(bucata[1], /\[… tăiat la 4500 de caractere; restul în `reguli\.md`, întreg; îl citești când treaba îl atinge\]$/);
  assert.strictEqual(fs.readFileSync(path.join(loc, 'reguli.md'), 'utf8'), REGULAMENT_LUNG, 'fișierul rămâne întreg');
});

test('scenariul 9 (§14), organizația: după șase luni de lucru inventat, cu regulamentul plin, pornirea rămâne în margine; „ale tale” întâi, apoi restul', () => {
  const { loc, pornit } = delta({ reguli: REGULAMENT_LUNG });
  const inceput = pornirea(loc, pornit());
  saseLuni(loc, ['om:luciana', 'om:andreea', 'rol:logistica', 'om:ilinca', 'rol:vanzari'], { organizatie: true });
  require('../nucleu/stare').refa(loc); // ca la sfârșitul sesiunii de ieri
  const ctx = pornit();
  const p = pornirea(loc, ctx);
  assert.ok(p.total <= MARGINI.pornireOrganizatie, `pornirea organizației are ${p.text}; la început avea ${inceput.text}`);
  assert.ok(ctx.length <= MARGINI.contextPornire && !/tăiat la/.test(ctx), 'contextul hook-ului încape singur');
  assert.ok(p.importuri['memorie/stare.md'] <= MARGINI.stare, 'starea, pe o pagină');
  // ale tale: ale Lucianei (și ale rolului ei), întâi, înaintea preferințelor; ale celorlalți rămân în stare
  const ale = /founderOS: ale tale, Luciana Pop, întâi;[^\n]*\n((?:- [^\n]*\n)+)/.exec(ctx);
  assert.ok(ale, 'ale tale, la pornire');
  assert.ok(ale[0].length <= MARGINI.aleTale);
  assert.ok(ctx.indexOf('ale tale, Luciana Pop') < ctx.indexOf('Preferințele lui'), 'întâi ale ei');
  assert.match(ale[1], /^- taskurile tale \(\d+\): „Lucrul /);
  assert.match(ale[1], /- de hotărât de tine, ca responsabil \(\d+\): /, 'observațiile despre ofertare sunt ale ei, ca titulară a vânzărilor');
  const stare = fs.readFileSync(path.join(loc, 'memorie', 'stare.md'), 'utf8');
  assert.match(stare, /- Andreea Ionescu \(\d+\): /, 'restul e în stare');
});

test('scenariul 9 (§14), locul personal: după șase luni de lucru inventat, cu pe de rost plin, pornirea nu trece de cât era', () => {
  const { loc, env, scrie } = locPersonal();
  for (const t of ['Pe WhatsApp îi scriu scurt', 'Sumele: fără TVA', 'Pașii, câte unul, numerotați', 'Emailurile către clienți le semnează ea', 'Întâlnirile nu înainte de 9']) scrie(`cunoastere/profil/preferinte/${t.length}-${t.slice(0, 3).toLowerCase().replace(/[^a-z]/g, '')}.md`, `---\ntitlu: "${t}"\n---\n`);
  scrie('roluri/personal-asistent/caiet/pe-de-rost.md', peDeRost(20));
  scrie('cunoastere/profil/pe-scurt.md', extras);
  saseLuni(loc, ['om:ilinca', 'asistent:ilinca']);
  require('../nucleu/stare').refa(loc);
  const ctx = hook(loc, env);
  assert.doesNotMatch(ctx, /tăiat la/);
  assert.doesNotMatch(ctx, /ale tale/, 'în locul personal, starea e toată a omului');
  const p = pornirea(loc, ctx);
  const stare = p.importuri['memorie/stare.md'];
  assert.ok(stare <= MARGINI.stare, `starea are ${stare} caractere`);
  // Marginea de 10.911 s-a măsurat cu o stare scrisă de mână de 516 caractere (raportul 77). Starea făcută de program
  // crește până la pagina ei; restul pornirii nu trece de cât era (raportul 89, „ce n-a mers”, 1).
  assert.ok(p.total - stare <= PORNIRE - STARE_77, `pornirea fără stare are ${p.total - stare}: ${p.text}`);
});

test('cine nu are procesul dimineții vede rândurile lui de dimineață la prima sesiune a zilei, la „ale tale”, în marginea lor; a doua sesiune tace (memoria organizației §6, P7)', async () => {
  const { loc, pornit, personal } = delta();
  const K = require('../nucleu/cunoastere');
  K.facePagina(loc, 'clienti', { proprietar: 'rol:vanzari', azi: '2026-01-10' });
  await require('../nucleu/verificare-memorie').ruleaza(loc, { cheama: null });
  assert.ok(!fs.existsSync(path.join(personal, 'operational', 'procese', 'dimineata')), 'Luciana nu are procesul dimineții');
  const ctx = pornit();
  const ale = /founderOS: ale tale, Luciana Pop, întâi;[^\n]*\n((?:- [^\n]*\n)+)/.exec(ctx);
  assert.ok(ale, 'ale tale, la pornire');
  assert.match(ale[1], /- din memoria organizației, de închis cu un cuvânt \(1; `consolidare\.js raspunde <cheia> "<cuvântul>"`\): Pagina „Clienti” e veche\. \[E tot așa \/ Nu mai e așa: `delta:\d{4}-W\d\d:pagina-veche:clienti`\]/);
  assert.ok(ale[0].length <= MARGINI.aleTale);
  assert.ok(pornirea(loc, ctx).total <= MARGINI.pornireOrganizatie);
  assert.doesNotMatch(pornit(), /din memoria organizației/, 'a doua sesiune a zilei tace');
});

test('sesiunea pornită dintr-un subfolder al locului pornește ca în loc (memoria organizației §11)', () => {
  const { loc, pornit } = delta();
  require('../nucleu/taskuri').creeaza(loc, { titlu: 'Oferta Lumina', responsabil: 'om:luciana' }, { de: 'om:ilinca' });
  const sub = path.join(loc, 'operational', 'procese');
  const ctx = pornit(sub);
  assert.match(ctx, /^founderOS: programul e în /);
  assert.match(ctx, /founderOS: ale tale, Luciana Pop, întâi;[^\n]*\n- taskurile tale \(1\): „Oferta Lumina”/);
  assert.ok(!fs.existsSync(path.join(sub, '.claude')) && !fs.existsSync(path.join(sub, 'CLAUDE.md')), 'nimic scris în subfolder');
});
