#!/usr/bin/env node
'use strict';
// founderOS: lansatorul locului (§8, „Ceasul în cloud”). Fișierul e scris de program (`adaptoare/claude/genereaza.js`,
// din `lansatorul-locului.js`) și stă în Git-ul locului; nu se editează aici. Se schimbă rar: e mic și fără dependențe.
// Găsește programul founderOS și îi dă mai departe un hook al locului sau o comandă, cu intrarea, ieșirea și codul de
// ieșire neatinse:
//   node "$CLAUDE_PROJECT_DIR/.claude/founderos.js" hook <start|end|stop|dupa-unealta|frana|paza-email|paza-unelte>
//   node .claude/founderos.js <comanda> [argumente]     comanda programului (ceas, task, jurnal…), în folderul locului
// Programul: ../program, ../../program (așezarea din instalare), apoi ../<depozitul programului> (folderul din cloud).
// În cloud (sesiunea Claude din cloud sau FOUNDEROS_CALCULATOR=cloud), și numai acolo: dacă programul lipsește, îl
// clonează (depozitul public, ramura principală, clonă scurtă), sub un lacăt, ca două hook-uri pornite deodată să nu
// cloneze de două ori; apoi trece clona locului de pe HEAD detașat pe ramura principală, adusă întâi de pe GitHub și
// urmărită; programul îi pune identitatea (autorul: omul; cel care comite: platforma) și o trece pe ramura principală și
// de pe o ramură a platformei (`adaptoare/claude/clona.js`). Pe calculator, paza uneltelor nu are ce păzi, iar salvarea
// după o unealtă care scrie (`dupa-unealta`) și cea de la sfârșitul răspunsului (`stop`) sunt doar ale cloudului:
// lansatorul iese pe loc.

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ADRESA = 'https://github.com/liviu1972-ctrl/founderos-v2';
const LOC = path.resolve(__dirname, '..');
const HOOKURI = { start: ['hook.js', 'start'], end: ['hook.js', 'end'], stop: ['hook.js', 'stop'], 'dupa-unealta': ['hook.js', 'dupa-unealta'], frana: ['frana.js'], 'paza-email': ['paza-email.js'], 'paza-unelte': ['paza-unelte.js'] };
const PAZE = ['paza-email', 'paza-unelte'];
// hook-urile care lucrează doar în cloud: pe calculator, lansatorul iese pe loc, fără să pornească programul
const DOAR_IN_CLOUD = ['paza-unelte', 'stop', 'dupa-unealta'];

// Ca `executorul` din program: un FOUNDEROS_CALCULATOR spus are întâietate; altfel semnul platformei.
function inCloud(env) {
  const spus = String(env.FOUNDEROS_CALCULATOR || '').trim().toLowerCase();
  if (spus) return spus === 'cloud';
  const r = env.CLAUDE_CODE_REMOTE;
  return r != null && r !== '' && !/^(0|false|nu|no)$/i.test(String(r).trim());
}

const numeDepozit = () => (String(ADRESA).replace(/[/\\]+$/, '').split(/[/\\:]/).pop() || '').replace(/\.git$/, '');
const eProgram = (d) => fs.existsSync(path.join(d, 'ceas.js')) && fs.existsSync(path.join(d, 'adaptoare', 'claude', 'hook.js'));
function gaseste() {
  const unde = [path.join(LOC, '..', 'program'), path.join(LOC, '..', '..', 'program')];
  if (numeDepozit()) unde.push(path.join(LOC, '..', numeDepozit()));
  return unde.map((d) => path.resolve(d)).find(eProgram) || null;
}

const git = (args, cwd = LOC, timeout = 60000) => spawnSync('git', args, { cwd, encoding: 'utf8', timeout, windowsHide: true, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
const dorm = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

// Un singur lansator odată face clonarea și trecerea pe ramură; celălalt așteaptă (cel mult 90 s; un lacăt mai vechi de
// două minute e al unui proces mort).
function subLacat(fn) {
  const dir = path.join(LOC, '.git', 'founderos-lansator.lock');
  const pana = Date.now() + 90000;
  for (;;) {
    try { fs.mkdirSync(dir); break; } catch (e) {
      if (e.code !== 'EEXIST') return fn();
      try { if (Date.now() - fs.statSync(dir).mtimeMs > 120000) { fs.rmdirSync(dir); continue; } } catch { continue; }
      if (Date.now() > pana) return fn();
      dorm(200);
    }
  }
  try { return fn(); } finally { try { fs.rmdirSync(dir); } catch { /* rămâne; expiră */ } }
}

// Unde se clonează: așezarea din instalare, după felul locului (personal: ../program; organizație: ../../program), ca
// toate căile relative scrise de program în loc să meargă; dacă acolo nu se poate, ../program.
function tinte() {
  let fel = '';
  try { fel = (/^fel:\s*["']?([a-z]+)/m.exec(fs.readFileSync(path.join(LOC, 'loc.yaml'), 'utf8')) || [])[1] || ''; } catch { /* fără loc.yaml */ }
  const prima = path.resolve(LOC, fel === 'personal' ? '..' : path.join('..', '..'), 'program');
  return [...new Set([prima, path.resolve(LOC, '..', 'program')])];
}

function cloneaza() {
  for (const t of tinte()) {
    if (eProgram(t)) return t;
    const tmp = `${t}.clona-${process.pid}`;
    try {
      fs.mkdirSync(path.dirname(t), { recursive: true });
      const r = git(['clone', '-q', '--depth', '1', ADRESA, tmp], path.dirname(t), 120000);
      if (r.status === 0 && eProgram(tmp)) { fs.renameSync(tmp, t); return t; }
      process.stderr.write(`founderOS: programul nu s-a putut clona din ${ADRESA}: ${String(r.stderr || (r.error && r.error.message) || '').trim().slice(0, 300)}\n`);
    } catch (e) { process.stderr.write(`founderOS: programul nu s-a putut clona în ${t}: ${e.message}\n`); }
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* rămâne */ }
  }
  return null;
}

// Clona locului din cloud vine pe HEAD detașat, iar sincronizarea refuză atunci să salveze: trece pe ramura principală.
// Ramura se aduce întâi de pe GitHub: într-o clonă refolosită de platformă („Restored saved setup”), `origin/<r>` poate fi
// rămas în urmă (platforma aduce commitul nou pe HEAD detașat, fără să mute `origin/<r>`), iar trecerea pe el ar duce
// locul înapoi, pe un commit fără lansator (proba din 9 dec., în Delta). Dacă aducerea cade, locul rămâne pe commitul pus
// de platformă, doar cu ramura numită și urmărită; niciodată pe un `origin/<r>` neadus acum.
function peRamura() {
  if (git(['symbolic-ref', '-q', 'HEAD']).status === 0) return;
  const are = (x) => git(['rev-parse', '--verify', '-q', `refs/remotes/origin/${x}`]).status === 0;
  const adu = (x) => git(['fetch', '-q', 'origin', `+refs/heads/${x}:refs/remotes/origin/${x}`]).status === 0;
  const spus = String(git(['symbolic-ref', '-q', '--short', 'refs/remotes/origin/HEAD']).stdout || '').trim().replace(/^origin\//, '');
  const candidate = [...new Set([spus, 'main', 'master'].filter(Boolean))];
  let r = candidate.find(adu) || '';
  const adusa = !!r;
  if (!r) r = spus || candidate.find(are) || '';
  if (!r) return;
  const c = adusa ? git(['checkout', '-q', '-B', r, '--track', `origin/${r}`]) : git(['checkout', '-q', '-B', r]);
  if (c.status !== 0) { process.stderr.write(`founderOS: locul n-a putut trece pe ramura ${r}: ${String(c.stderr || '').trim().slice(0, 300)}\n`); return; }
  if (!adusa) {
    process.stderr.write(`founderOS: ramura ${r} nu s-a putut aduce de pe GitHub; locul rămâne pe commitul adus de platformă, pe ramura ${r}.\n`);
    if (are(r)) git(['branch', '-q', `--set-upstream-to=origin/${r}`, r]);
  }
  if (!fs.existsSync(__filename)) {
    process.stderr.write(`founderOS: GREȘEALĂ: după trecerea pe ramura ${r} (${String(git(['rev-parse', '--short', 'HEAD']).stdout || '').trim()}), lansatorul locului (.claude/founderos.js) nu mai e pe disc: ramura de pe GitHub e dinaintea lui. Comenzile prin lansator nu vor merge; locul trebuie adus la zi pe GitHub (ceas.js ceas --cloud da, pe calculator).\n`);
    pierdut = true;
  }
}
let pierdut = false;

// Programul la zi (raportul 146b, 4): la pornirea fiecărei sesiuni din cloud (o bătaie), o clonă găsită, nu făcută
// acum, se aduce de pe GitHub și trece pe ramura principală de acolo, fără unire (`reset --hard`: în cloud nimeni nu
// lucrează în program). Platforma refolosește mediul („Restored saved setup”), deci altfel bătaia ar rula pe un program
// vechi. O aducere care nu merge nu oprește bătaia: rulează cu programul de acum și o spune într-un rând.
// Doar pe platformă (CLAUDE_CODE_REMOTE), nu la o probă cu FOUNDEROS_CALCULATOR=cloud pe un calculator, și doar într-o
// clonă fără schimbări: un program în lucru nu se atinge.
function aduProgramul(program, env = process.env) {
  const r0 = env.CLAUDE_CODE_REMOTE;
  if (r0 == null || r0 === '' || /^(0|false|nu|no)$/i.test(String(r0).trim())) return;
  if (git(['rev-parse', '--is-inside-work-tree'], program).status !== 0) return;
  const st = git(['status', '--porcelain', '--untracked-files=no'], program);
  if (st.status !== 0 || String(st.stdout || '').trim()) { process.stderr.write('founderOS: programul are schimbări nesalvate: nu-l aduc la zi; bătaia rulează cu programul de acum.\n'); return; }
  const r = String(git(['symbolic-ref', '-q', '--short', 'refs/remotes/origin/HEAD'], program).stdout || '').trim().replace(/^origin\//, '') || 'main';
  const f = git(['fetch', '-q', '--depth', '1', 'origin', `+refs/heads/${r}:refs/remotes/origin/${r}`], program, 60000);
  const x = f.status === 0 ? git(['reset', '-q', '--hard', `origin/${r}`], program) : f;
  if (x.status !== 0) {
    const acum = String(git(['rev-parse', '--short', 'HEAD'], program).stdout || '').trim();
    process.stderr.write(`founderOS: programul nu s-a putut aduce la zi de pe GitHub (${String(x.stderr || (x.error && x.error.message) || '').replace(/\s+/g, ' ').trim().slice(0, 200)}); bătaia rulează cu programul de acum (${acum || 'commit necunoscut'}).\n`);
  }
}

function pregateste(program) {
  peRamura();
  try { require(path.join(program, 'adaptoare', 'claude', 'clona.js')).pregateste(LOC); } catch { /* un program fără piesa aceasta */ }
}

function ruleaza(script, args, cwd) {
  const r = spawnSync(process.execPath, [script, ...args], { stdio: 'inherit', cwd, env: process.env, windowsHide: true });
  if (r.error) { process.stderr.write(`founderOS: ${r.error.message}\n`); return 1; }
  return r.status == null ? 1 : r.status;
}

const golesteIntrarea = () => { try { fs.readFileSync(0); } catch { /* fără intrare */ } };

function main() {
  const [fel, ...rest] = process.argv.slice(2);
  const cloud = inCloud(process.env);
  const hook = fel === 'hook' ? rest[0] : null;
  if (fel === 'hook' && !HOOKURI[hook]) { golesteIntrarea(); process.stderr.write(`founderOS: hook necunoscut „${hook}”\n`); return 0; }
  // paza uneltelor păzește doar rulările făcute de sesiunea din cloud; salvarea după o unealtă și cea de la sfârșitul
  // răspunsului sunt doar ale discuției din cloud (pe calculator salvează sfârșitul sesiunii)
  if (DOAR_IN_CLOUD.includes(hook) && !cloud) { golesteIntrarea(); return 0; }
  let program = gaseste();
  if (cloud && !PAZE.includes(hook)) {
    subLacat(() => {
      if (program && hook === 'start') aduProgramul(program);
      if (!program) program = gaseste() || cloneaza();
      if (program) pregateste(program);
    });
  }
  if (!program) {
    golesteIntrarea();
    process.stderr.write(`founderOS: programul nu e lângă loc (${LOC}): nici ../program, nici ../../program.\n`);
    // fără program, o trimitere nu se poate verifica: nu pleacă
    return hook === 'paza-email' ? 2 : hook ? 0 : 1;
  }
  if (hook) return ruleaza(path.join(program, 'adaptoare', 'claude', HOOKURI[hook][0]), HOOKURI[hook].slice(1), process.cwd());
  if (!/^[a-z][a-z0-9-]*$/.test(String(fel || '')) || !fs.existsSync(path.join(program, `${fel}.js`))) {
    process.stderr.write(`founderOS: comanda „${fel || ''}” nu e a programului. Folosire: node .claude/founderos.js <ceas|task|jurnal|…> [argumente]\n`);
    return 1;
  }
  return ruleaza(path.join(program, `${fel}.js`), rest, LOC);
}

// lansatorul rămas fără el însuși pe disc nu se înghite: codul de ieșire îl spune și când programul a mers
process.exitCode = ((cod) => (pierdut && cod === 0 ? 1 : cod))(main());
