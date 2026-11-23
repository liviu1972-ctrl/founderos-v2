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
// 10.911 caractere. Cu „pe de rost” plin, pornirea nu trece de ea (D §6; `peDeRostLaPornire` 2.200).
const PORNIRE = 10911;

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

test('la pornire: ce a notat somnul (doar N > 0), memoria doar pe acest calculator, rulările căzute, somnul pus unde lipsește (D §6, §10)', () => {
  const { loc, env, scrie } = locPersonal();
  const azi = require('../nucleu/structura').ziLocala();
  let ctx = hook(loc, env);
  assert.doesNotMatch(ctx, /somnul a notat|din rulările ceasului|Somnul agenților e pus/, 'nimic de spus');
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
  assert.match(ctx, new RegExp(`founderOS: azi-noapte somnul a notat ${n === 1 ? 'un lucru' : `${n} lucruri`} \\(\`consolidare\\.js invatat\`\\); le spui omului când le cere\\.`));
  assert.match(ctx, /founderOS: din rulările ceasului, seara a căzut \(\d{4}-\d{2}-\d{2}\); detaliul e în `memorie\/rulari\/` și în aplicație\./);
  assert.match(ctx, /founderOS: Somnul agenților e pus în personal, la personal-asistent/);
  assert.ok(fs.existsSync(path.join(loc, 'operational', 'procese', 'consolidare', 'proces.md')), 'procesul e la loc');
  assert.match(execFileSync('git', ['status', '--porcelain'], { cwd: loc }).toString(), /^$/, 'ce a pus pornirea e salvat');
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
  const hookFara = ctx.split('\n').filter((l) => !l.startsWith('founderOS: onboardingul')).join('\n').length;
  const total = fara + importuri.reduce((a, b) => a + b, 0) + hookFara;
  assert.ok(total <= PORNIRE, `pornirea are ${total} de caractere (CLAUDE.md ${fara}, importurile ${importuri.join(' + ')}, hook-ul ${hookFara})`);
});
