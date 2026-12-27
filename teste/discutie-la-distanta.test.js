'use strict';
// Discuția de la distanță (§10, §11; §19, 73): pornirea și reluarea unei sesiuni a omului din afara chatului, cu acordul
// cerut prin unealta apelantului, cu starea conectorilor din primul mesaj (și pornirea din nou când lipsesc), cu costul
// pe pas și cu semnul pentru hook-ul de sfârșit; salvările unui fir strânse: munca pleacă pe loc, conversația o dată.
// Claude e simulat; Git e adevărat, cu un „GitHub” local (un depozit gol).
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

Object.assign(process.env, { GIT_AUTHOR_NAME: 'Ela', GIT_AUTHOR_EMAIL: 'ela@example.com', GIT_COMMITTER_NAME: 'Ela', GIT_COMMITTER_EMAIL: 'ela@example.com' });
const SI = require('../nucleu/sesiune-interfata');
const S = require('../nucleu/sincronizare');
const conversatii = require('../nucleu/conversatii');

const git = (loc, ...a) => execFileSync('git', ['-C', loc, ...a], { encoding: 'utf8' }).trim();

// Un „claude” simulat cu ieșirea pe rânduri: primul mesaj (`system/init`) cu starea conectorilor din `stari` (una pe
// apel, apoi ultima), apoi rezultatul. Notează argumentele, stdin-ul și mediul fiecărui apel.
function simulat(rezultat, { stari = [[{ name: 'claude.ai Gmail', status: 'connected' }]], intarziere = 0 } = {}) {
  const dir = temp('fos-discutie-sim-');
  const jurnal = path.join(dir, 'apeluri.jsonl');
  const script = path.join(dir, 'claude.js');
  fs.writeFileSync(script, `const fs=require('fs');let i='';process.stdin.on('data',d=>i+=d);process.stdin.on('end',()=>{
const n=fs.existsSync(${JSON.stringify(jurnal)})?fs.readFileSync(${JSON.stringify(jurnal)},'utf8').split('\\n').filter(Boolean).length:0;
fs.appendFileSync(${JSON.stringify(jurnal)},JSON.stringify({args:process.argv.slice(2),cwd:process.cwd(),stdin:i,salvare:process.env.FOUNDEROS_SALVARE||null,om:process.env.FOUNDEROS_OM||null,discutie:process.env.FOUNDEROS_DISCUTIE||null,claude:Object.keys(process.env).filter(k=>/^CLAUDE/.test(k))})+'\\n');
const stari=${JSON.stringify(stari)};const r=${JSON.stringify(rezultat)};const ses=process.argv.includes('--resume')?process.argv[process.argv.indexOf('--resume')+1]:'ses-'+n;
process.stdout.write(JSON.stringify({type:'system',subtype:'init',session_id:ses,mcp_servers:stari[Math.min(n,stari.length-1)]})+'\\n');
setTimeout(()=>{process.stdout.write(JSON.stringify({type:'assistant',message:{content:[{type:'text',text:'…'}]}})+'\\n');process.stdout.write(JSON.stringify(Object.assign({type:'result',session_id:ses},Array.isArray(r)?r[Math.min(n,r.length-1)]:r))+'\\n');},${intarziere});});`);
  return { exe: [process.execPath, script], apeluri: () => (fs.existsSync(jurnal) ? fs.readFileSync(jurnal, 'utf8').split('\n').filter(Boolean).map(JSON.parse) : []) };
}

function loc() {
  const d = temp('fos-discutie-loc-');
  fs.writeFileSync(path.join(d, 'loc.yaml'), 'id: personal\nfel: personal\nmodel_sesiune: haiku\n');
  return d;
}

test('discuția: o sesiune nouă, în locul dat, cu fața și asistentul în cap, cu unealta de acord, modul „auto” și semnul de salvare', async () => {
  const l = loc();
  const s = simulat({ is_error: false, result: '  Mâine ai două întâlniri.  ', total_cost_usd: 0.0069, modelUsage: { 'claude-haiku': {} } });
  const r = await SI.discutie({ loc: l, om: { id: 'ela' }, text: 'ce am mâine?', cap: 'Ada', uneltaAcord: 'mcp__slack__cere_acordul', exe: s.exe, asteptati: ['claude.ai Gmail'], mediu: { FOUNDEROS_DISCUTIE: 'T1:123.4' } });
  assert.deepStrictEqual([r.text, r.sesiune, r.cost, r.costSesiune, r.repornita, r.conectoriLipsa], ['Mâine ai două întâlniri.', 'ses-0', 0.0069, 0.0069, false, []]);
  assert.deepStrictEqual(r.conectori, { 'claude.ai Gmail': 'connected' });
  const [a] = s.apeluri();
  assert.strictEqual(path.resolve(a.cwd), path.resolve(l));
  assert.strictEqual(a.stdin, '[din Slack] Ada, ce am mâine?');
  assert.deepStrictEqual([a.salvare, a.om, a.discutie, a.claude], ['apelant', 'ela', 'T1:123.4', []], 'semnul de salvare, omul și firul; nimic din sesiunea care a pornit ușa');
  for (const [o, v] of [['--output-format', 'stream-json'], ['--permission-mode', 'auto'], ['--permission-prompt-tool', 'mcp__slack__cere_acordul'], ['--model', 'haiku']]) assert.strictEqual(a.args[a.args.indexOf(o) + 1], v, o);
  assert.ok(a.args.includes('--verbose') && !a.args.includes('--resume') && !a.args.includes('--agent'), 'stream-json cere --verbose; asistentul personal se cheamă pe nume, nu cu --agent');
});

test('discuția: numele scris deja de om nu se pune a doua oară; la reluare, mesajul rămâne cum e și costul e al pasului', async () => {
  const l = loc();
  const s = simulat([{ is_error: false, result: 'Da.', total_cost_usd: 0.0081 }]);
  const r = await SI.discutie({ loc: l, om: { id: 'ela' }, text: 'și poimâine?', sesiune: 'ses-9', costInainte: 0.0069, exe: s.exe, asteptati: [] });
  assert.deepStrictEqual([r.sesiune, r.cost, r.costSesiune], ['ses-9', 0.0012, 0.0081]);
  const [a] = s.apeluri();
  assert.strictEqual(a.stdin, 'și poimâine?');
  assert.strictEqual(a.args[a.args.indexOf('--resume') + 1], 'ses-9');
  assert.strictEqual(SI.textDiscutie({ text: 'Ada, ce am mâine?', cap: 'Ada' }), '[din Slack] Ada, ce am mâine?');
  assert.strictEqual(SI.textDiscutie({ text: 'ada ce am mâine?', cap: 'Ada' }), '[din Slack] ada ce am mâine?');
  assert.strictEqual(SI.textDiscutie({ text: 'Janice, ce am?', cap: 'Deanna Troi' }), '[din Slack] Deanna Troi, Janice, ce am?', 'numele altui asistent rămâne al omului; capul e al conversației');
  // la reluare fără cumulatul de dinainte, pasul e „fără cost” (55a)
  const s2 = simulat({ is_error: false, result: 'Da.', total_cost_usd: 0.01 });
  assert.strictEqual((await SI.discutie({ loc: l, om: { id: 'ela' }, text: 'x', sesiune: 'ses-9', exe: s2.exe, asteptati: [] })).cost, null);
});

test('discuția: un conector conectat vreodată, nelegat în primul mesaj, pornește sesiunea din nou o singură dată; „needs-auth” nu', async () => {
  const l = loc();
  const s = simulat({ is_error: false, result: 'Am citit emailul.', total_cost_usd: 0.002 }, { stari: [[{ name: 'claude.ai Gmail', status: 'pending' }, { name: 'claude.ai Canva', status: 'needs-auth' }], [{ name: 'claude.ai Gmail', status: 'connected' }, { name: 'claude.ai Canva', status: 'needs-auth' }]] });
  const r = await SI.discutie({ loc: l, om: { id: 'ela' }, text: 'ce emailuri am?', exe: s.exe, asteptati: ['claude.ai Gmail', 'claude.ai Canva'] });
  assert.deepStrictEqual([r.repornita, r.conectoriLipsa, r.text, s.apeluri().length], [true, [], 'Am citit emailul.', 2]);
  // rămas nelegat și a doua oară: lucrează fără el și spune care lipsește
  const s2 = simulat({ is_error: false, result: 'Fără email.' }, { stari: [[{ name: 'claude.ai Gmail', status: 'failed' }]] });
  const r2 = await SI.discutie({ loc: l, om: { id: 'ela' }, text: 'ce emailuri am?', exe: s2.exe, asteptati: ['claude.ai Gmail'] });
  assert.deepStrictEqual([r2.repornita, r2.conectoriLipsa, s2.apeluri().length], [true, ['claude.ai Gmail'], 2]);
  assert.deepStrictEqual(SI.conectoriNelegati([{ name: 'claude.ai Gmail', status: 'connected' }, { name: 'claude.ai Google Calendar', status: 'pending' }], ['claude.ai Gmail', 'claude.ai Google Calendar', 'claude.ai Dropbox']), ['claude.ai Google Calendar'], 'unul scos din cont (lipsă din listă) nu pornește sesiunea din nou');
  // așteptați (8 dec.): întâi ce a aflat programul, doar cei legați; câmpul vechi, doar fără el
  assert.deepStrictEqual(SI.conectoriAsteptati({ claudeAiMcpEverConnected: ['claude.ai Gmail'] }), ['claude.ai Gmail']);
  assert.deepStrictEqual(SI.conectoriAsteptati({ claudeAiMcpEverConnected: ['claude.ai Gmail', 'claude.ai Slack'], conectoriCont: { conectori: { 'claude.ai Gmail': 'legat', 'claude.ai Canva': 'de_reconectat' } } }), ['claude.ai Gmail']);
  assert.deepStrictEqual(SI.conectoriAsteptati({}), []);
});

test('discuția: primul mesaj al sesiunii ține la zi conectorii din contul Claude, pentru pornire și Legături (8 dec.)', async () => {
  const l = loc();
  const f = path.join(temp('fos-discutie-cont-'), 'conectori-cont.json');
  const inainte = process.env.FOUNDEROS_CONECTORI_CONT;
  process.env.FOUNDEROS_CONECTORI_CONT = f;
  try {
    const s = simulat({ is_error: false, result: 'Da.' }, { stari: [[{ name: 'claude.ai Gmail', status: 'connected' }, { name: 'claude.ai Canva', status: 'needs-auth' }, { name: 'registru', status: 'connected' }]] });
    await SI.discutie({ loc: l, om: { id: 'ela' }, text: 'x', exe: s.exe, asteptati: [] });
    const o = JSON.parse(fs.readFileSync(f, 'utf8'));
    assert.deepStrictEqual([o.sursa, o.conectori], ['sesiune', { 'claude.ai Gmail': 'legat', 'claude.ai Canva': 'de_reconectat' }], 'serverele de utilizator nu sunt ale contului');
    // o sesiune fără niciun conector din cont nu spune nimic despre cont: fișierul rămâne
    const s2 = simulat({ is_error: false, result: 'Da.' }, { stari: [[{ name: 'registru', status: 'connected' }]] });
    await SI.discutie({ loc: l, om: { id: 'ela' }, text: 'x', exe: s2.exe, asteptati: [] });
    assert.deepStrictEqual(JSON.parse(fs.readFileSync(f, 'utf8')).conectori, o.conectori);
  } finally { if (inainte === undefined) delete process.env.FOUNDEROS_CONECTORI_CONT; else process.env.FOUNDEROS_CONECTORI_CONT = inainte; }
});

test('discuția: refuzurile la „întreabă” rămase fără acord se despart de celelalte; erorile se spun pe înțeles', async () => {
  const l = loc();
  fs.mkdirSync(path.join(l, '.claude'));
  fs.writeFileSync(path.join(l, '.claude', 'settings.json'), JSON.stringify({ permissions: { ask: ['mcp__*__send_email'] } }));
  const s = simulat({ is_error: false, result: 'N-am trimis.', permission_denials: [{ tool_name: 'mcp__claude_ai_Gmail__send_email', tool_input: { to: 'maria@example.com' } }, { tool_name: 'Bash', tool_input: { command: 'rm -rf x' } }] });
  const r = await SI.discutie({ loc: l, om: { id: 'ela' }, text: 'scrie-i Mariei', exe: s.exe, asteptati: [] });
  assert.deepStrictEqual([r.asteapta.map((x) => x.unealta), r.refuzate], [['mcp__claude_ai_Gmail__send_email'], ['Bash']]);
  await assert.rejects(SI.discutie({ loc: l, om: { id: 'ela' }, text: '  ', exe: s.exe }), /lipsește/);
  const lim = simulat({ is_error: true, result: "You've hit your limit · resets 5pm" });
  await assert.rejects(SI.discutie({ loc: l, om: { id: 'ela' }, text: 'x', exe: lim.exe, asteptati: [] }), /Limita abonamentului/);
});

// ---------- Salvările unui fir se strâng ----------

function locCuGitHub() {
  const r = temp('fos-discutie-git-');
  const gh = path.join(r, 'github.git');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', gh]);
  const l = path.join(r, 'personal');
  fs.mkdirSync(l);
  git(l, 'init', '-q', '-b', 'main');
  fs.writeFileSync(path.join(l, 'loc.yaml'), 'id: personal\nfel: personal\n');
  git(l, 'add', '-A'); git(l, 'commit', '-q', '-m', 'început');
  git(l, 'remote', 'add', 'origin', gh); git(l, 'push', '-q', '-u', 'origin', 'main');
  return { l, gh, commituri: () => Number(execFileSync('git', ['--git-dir', gh, 'rev-list', '--count', 'main'], { encoding: 'utf8' }).trim()) };
}

test('salvarea doar a muncii: conversația, nota și starea rămân pe disc; un răspuns care doar a vorbit nu trimite nimic', () => {
  const { l, commituri } = locCuGitHub();
  const scrie = (rel, t) => { fs.mkdirSync(path.dirname(path.join(l, rel)), { recursive: true }); fs.writeFileSync(path.join(l, rel), t); };
  // zece răspunsuri care doar vorbesc: nimic trimis
  for (let i = 0; i < 10; i++) {
    scrie('memorie/conversatii/2026/11/2026-11-21-ela-fir-abc.md', `pasul ${i}`);
    scrie('memorie/stare.md', `stare ${i}`);
    assert.strictEqual(S.sincronizeaza(l, { om: 'ela', mesaj: 'munca', fara: SI.CAI_CONVERSATIE, doarCuMunca: true }).rezultat, 'nimic');
  }
  assert.strictEqual(commituri(), 1);
  // un răspuns care a scris un task: pleacă pe loc, fără conversație
  scrie('taskuri/2026/t1.md', 'task');
  assert.strictEqual(S.sincronizeaza(l, { om: 'ela', mesaj: 'munca', fara: SI.CAI_CONVERSATIE, doarCuMunca: true }).rezultat, 'sincronizat');
  assert.strictEqual(commituri(), 2);
  assert.deepStrictEqual(git(l, 'show', '--name-only', '--format=', 'HEAD').split('\n'), ['taskuri/2026/t1.md']);
  assert.match(git(l, 'status', '--porcelain'), /memorie/);
  // la liniște, conversația pleacă într-un singur commit
  assert.strictEqual(SI.salveazaDiscutia({ loc: l, om: 'ela', numeOm: 'Ela', acum: new Date('2026-11-21T10:00:00Z') }).rezultat, 'sincronizat');
  assert.strictEqual(commituri(), 3);
  assert.strictEqual(git(l, 'status', '--porcelain'), '');
  assert.match(git(l, 'log', '-1', '--format=%s'), /^Conversația din Slack, 2026-11-21, Ela$/);
});

test('salvarea doar a muncii: dacă un coleg a schimbat chiar fișierele lăsate pe disc, se salvează tot și nu se pierde nimic', () => {
  const { l, gh } = locCuGitHub();
  const coleg = path.join(path.dirname(l), 'coleg');
  execFileSync('git', ['clone', '-q', gh, coleg]);
  // nota discuției (starea o face acum programul și nu lasă variante: memoria organizației §10, raportul 89)
  fs.mkdirSync(path.join(coleg, 'memorie', 'sesiuni'), { recursive: true });
  fs.writeFileSync(path.join(coleg, 'memorie', 'sesiuni', '2026-11-21-fir.md'), 'a colegului');
  git(coleg, 'add', '-A'); git(coleg, 'commit', '-q', '-m', 'coleg'); git(coleg, 'push', '-q');
  fs.mkdirSync(path.join(l, 'memorie', 'sesiuni'), { recursive: true });
  fs.writeFileSync(path.join(l, 'memorie', 'sesiuni', '2026-11-21-fir.md'), 'a mea');
  fs.mkdirSync(path.join(l, 'taskuri'));
  fs.writeFileSync(path.join(l, 'taskuri', 't.md'), 'task');
  const r = S.sincronizeaza(l, { om: 'ela', mesaj: 'munca', fara: SI.CAI_CONVERSATIE, doarCuMunca: true });
  assert.strictEqual(r.rezultat, 'sincronizat');
  assert.strictEqual(git(l, 'status', '--porcelain'), '');
  assert.ok(r.variante.length === 1 && fs.existsSync(path.join(l, r.variante[0].varianta)), 'varianta de aici e păstrată lângă');
});

test('hook-ul de sfârșit: cu semnul apelantului, procesul detașat primește „doar-munca”; fără semn, ca până acum', () => {
  const hook = fs.readFileSync(path.join(__dirname, '..', 'adaptoare', 'claude', 'hook.js'), 'utf8');
  assert.match(hook, /process\.env\.FOUNDEROS_SALVARE === 'apelant' \? \['doar-munca'\]/);
  assert.match(hook, /const fara = process\.env\.FOUNDEROS_SALVARE === 'apelant' \? CAI_CONVERSATIE : \[\];/, 'și la pornire (reluarea firului), conversația rămâne pe disc');
  // procesul detașat, rulat de mână pe un loc cu GitHub: o conversație fără muncă nu trimite nimic
  const { l, commituri } = locCuGitHub();
  fs.writeFileSync(path.join(l, 'membri.yaml'), 'membri:\n  - id: ela\n    nume: Ela\n');
  git(l, 'add', '-A'); git(l, 'commit', '-q', '-m', 'membri'); git(l, 'push', '-q');
  fs.mkdirSync(path.join(l, 'memorie', 'sesiuni'), { recursive: true });
  fs.writeFileSync(path.join(l, 'memorie', 'sesiuni', '2026-11-21-x.md'), 'nota');
  const ruleaza = (...a) => spawnSync(process.execPath, [path.join(__dirname, '..', 'adaptoare', 'claude', 'hook.js'), 'dupa-sfarsit', l, ...a], { encoding: 'utf8', env: { ...process.env, FOUNDEROS_OM: 'ela' } });
  const inainte = commituri();
  assert.strictEqual(ruleaza('doar-munca').status, 0);
  assert.strictEqual(commituri(), inainte, 'doar nota: nimic trimis');
  fs.writeFileSync(path.join(l, 'caz.md'), 'muncă');
  ruleaza('doar-munca');
  assert.strictEqual(commituri(), inainte + 1);
  assert.match(git(l, 'status', '--porcelain', '-uall'), /memorie\/sesiuni\/2026-11-21-x\.md/);
  ruleaza();
  assert.strictEqual(git(l, 'status', '--porcelain'), '', 'fără semn, tot locul, ca în chat');
});

test('conversia: „[din Slack]” din primul mesaj trece în antet, iar mesajul rămâne cum l-a scris omul, cu asistentul numit', () => {
  const brut = [
    { type: 'user', sessionId: 's1', timestamp: '2026-11-21T09:00:00Z', cwd: 'x', message: { content: '[din Slack] Ada, ce am mâine?' } },
    { type: 'assistant', sessionId: 's1', timestamp: '2026-11-21T09:00:05Z', message: { model: 'claude-haiku', content: [{ type: 'text', text: 'Două întâlniri.' }] } },
    { type: 'user', sessionId: 's1', timestamp: '2026-11-21T09:01:00Z', message: { content: '[din Slack] nu e primul' } },
  ].map((x) => JSON.stringify(x)).join('\n');
  const e = conversatii.extrage(brut);
  assert.strictEqual(e.info.din, 'Slack');
  assert.deepStrictEqual(e.mesaje.filter((x) => x.rol === 'om').map((x) => x.text), ['Ada, ce am mâine?', '[din Slack] nu e primul']);
  const t = conversatii.text(e, { loc: 'personal', om: 'ela', numeOm: 'Ela', sursa: 'arhiva/x.jsonl', roluri: [{ id: 'personal-asistent', nume: ['ada'], semnatura: 'Ada', personal: true }] });
  assert.match(t, /^din: "Slack"$/m);
  assert.match(t, /^responsabil: "Ada"$/m);
  assert.match(t, /\*\*Ada\*\* \(/);
  assert.doesNotMatch(conversatii.text(conversatii.extrage(brut.replace(/\[din Slack\] Ada/, 'Ada')), { loc: 'p', om: 'ela', sursa: 'x' }), /^din:/m);
});
