#!/usr/bin/env node
'use strict';
// Paza uneltelor (ceasul în cloud, §8a punctul 9; §18): un hook `PreToolUse` fără matcher, lângă paza pe destinatar
// (`paza-email.js`), în locurile cu ceasul în cloud pornit. În cloud, o activitate cu unelte ale contului o face sesiunea
// programării însăși, în modul „auto”, unde lista de unelte a rulării nu se poate da cu `dontAsk` (runda a patra de
// probe: un hook ca acesta a ținut lista, și prin subagenți). Cât e o asemenea rulare în lucru (lacătul locului are
// `prin: sesiune`), paza lasă doar:
//  - uneltele rulării, exact cele pe care `ceas.js agent` le dă lui `claude -p` (`actiuni.listaRularii`, aceeași funcție):
//    uneltele activității (doar `unelte_permise`; „dacă există” e retras din 10 dec.), citirea locului, notele zilei ale rolului, materialele cazului și
//    comenzile programului. O comandă se judecă pe text, cu aceeași strictețe ca o regulă `Bash(node "<program>/…":*)`:
//    o singură comandă, `node` urmat de scriptul programului sau de lansatorul locului (`.claude/founderos.js <comanda>`),
//    fără ; | && >, fără substituții și fără variabile;
//  - încheierea rulării (`ceas incheie "<rularea ei>"`);
//  - setul mic al platformei (PLATFORMA), fără de care sesiunea și subagenții ei nu pot lucra.
// După limita de timp, doar încheierea. Restul îl refuză pe loc, fără model, cu motivul pe românește. Hook-ul vede și
// uneltele subagenților, deci refuzul ține și prin ei. Fără o asemenea rulare (pe calculator, mereu) nu oprește nimic
// și nu citește nimic în afară de lacăt. Conectorii contului se potrivesc îngăduitor (§8a punctul 11): în cloud,
// `mcp__Gmail__x` e aceeași unealtă cu `mcp__claude_ai_Gmail__x` din listă.

const fs = require('fs');
const path = require('path');

// Uneltele platformei lăsate oricând într-o rulare (înainte de limită), cu rostul fiecăreia.
const PLATFORMA = {
  ToolSearch: 'încarcă descrierea uneltelor amânate; fără ea, uneltele conectorilor nu se pot chema',
  TodoWrite: 'lista de pași a sesiunii; nu iese din sesiune',
  Agent: 'pornește un subagent; uneltele lui trec tot prin paza aceasta',
  Task: 'numele vechi al lui Agent',
  SubagentHandback: 'întoarcerea raportului unui subagent; fără ea, subagentul rămâne mut',
  PushNotification: 'notificarea de la sfârșitul sesiunii',
};
const SHELL = ['Bash', 'PowerShell'];
const EDITARE = ['Edit', 'MultiEdit', 'Write', 'NotebookEdit'];
const unix = (p) => String(p).replace(/\\/g, '/');
const LACAT = path.join('.git', 'founderos-ceas.json');

// Locul care cuprinde folderul (el sau un părinte cu `loc.yaml`), fără să încarce programul.
function loculDin(dir) {
  for (let d = path.resolve(dir); ;) {
    if (fs.existsSync(path.join(d, 'loc.yaml'))) return d;
    const sus = path.dirname(d);
    if (sus === d) return null;
    d = sus;
  }
}

// Rularea în lucru făcută de sesiune, citită direct din lacăt (calea și forma lui sunt ale `nucleu/ceas.js`).
function rularea(loc) {
  try { const l = JSON.parse(fs.readFileSync(path.join(loc, LACAT), 'utf8')); return l && l.prin === 'sesiune' ? l : null; } catch { return null; }
}

// ---------- Comenzile, pe text ----------

// Jetoanele unei comenzi de shell, cu ghilimelele scoase (ca `jetoane` din v1, `hooks/lib/frane-comenzi.js`), sau
// { motiv } când comanda nu e una singură și simplă: în afara ghilimelelor, ; | & < > ( ) { } ` $ \ și rândurile noi;
// între ghilimele duble, substituțiile și variabilele ($, `).
function jetoane(cmd) {
  const t = String(cmd || '');
  const out = [];
  let cur = '';
  let are = false;
  let q = null;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q === "'") { if (ch === "'") q = null; else cur += ch; continue; }
    if (q === '"') {
      if (ch === '"') { q = null; continue; }
      if (ch === '$' || ch === '`') return { motiv: 'are o substituție sau o variabilă' };
      if (ch === '\\' && i + 1 < t.length && '$`"\\\n'.includes(t[i + 1])) { cur += t[++i]; continue; }
      cur += ch;
      continue;
    }
    if (ch === "'" || ch === '"') { q = ch; are = true; continue; }
    if (ch === ' ' || ch === '\t') { if (cur || are) out.push(cur); cur = ''; are = false; continue; }
    if (/[;|&<>(){}`$\\\r\n]/.test(ch)) return { motiv: ch === '$' ? 'are o variabilă sau o substituție' : /[\r\n]/.test(ch) ? 'are mai multe rânduri' : `are „${ch}” în afara ghilimelelor: e mai mult decât o singură comandă` };
    cur += ch;
  }
  if (q) return { motiv: 'are ghilimele neînchise' };
  if (cur || are) out.push(cur);
  return { jetoane: out };
}

const aceeasi = (a, b) => (process.platform === 'win32' ? unix(path.resolve(a)).toLowerCase() === unix(path.resolve(b)).toLowerCase() : path.resolve(a) === path.resolve(b));

// Comanda, adusă la scriptul programului: { script: calea absolută, args } sau { motiv }. Lansatorul locului
// (`.claude/founderos.js <comanda> …`) e totuna cu `<program>/<comanda>.js …`.
function comanda(text, { program, loc, cwd }) {
  const j = jetoane(text);
  if (j.motiv) return j;
  const [exe, scr, ...args] = j.jetoane;
  if (exe !== 'node' || !scr) return { motiv: 'nu e o comandă node a programului' };
  const abs = path.resolve(cwd || loc, scr);
  if (aceeasi(abs, path.join(loc, '.claude', 'founderos.js'))) {
    if (!/^[a-z][a-z0-9-]*$/.test(args[0] || '')) return { motiv: 'lansatorul fără comanda programului' };
    return { script: path.join(program, `${args[0]}.js`), args: args.slice(1) };
  }
  return { script: abs, args };
}

// Regula `Bash(node "<program>/consolidare.js" ce-e-nou:*)` → { script, prefix: ['ce-e-nou'] }; altfel null.
function regulaComenzii(r) {
  const m = /^(?:Bash|PowerShell)\(node "([^"]+)"((?: [^:]+)?):\*\)$/.exec(r);
  return m ? { script: path.resolve(m[1]), prefix: m[2].trim() ? m[2].trim().split(/\s+/) : [] } : null;
}

const potriveste = (c, reg) => aceeasi(c.script, reg.script) && reg.prefix.every((p, i) => c.args[i] === p);

// Încheierea rulării: `ceas incheie "<ref>"` (sau `<program>/ceas.js incheie …`).
// `refuri`: referința rulării cu `id` din loc.yaml și, ca la `ceas.js`, cu numele folderului (le primește pe amândouă).
const eIncheierea = (c, program, refuri) => !!c && !c.motiv && aceeasi(c.script, path.join(program, 'ceas.js')) && c.args[0] === 'incheie' && refuri.some((r) => String(c.args[1] || '').toLowerCase() === r.toLowerCase());

// `id` din loc.yaml, fără să încarce programul (ca `idLoc` din nucleu/ceas.js); fără el, numele folderului.
function idLocului(loc) {
  let id = '';
  try { id = (/^id:\s*["']?([^"'\s#]+)/m.exec(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8')) || [])[1] || ''; } catch { id = ''; }
  return id || path.basename(path.resolve(loc));
}

// ---------- Numele uneltelor ----------

// Conectorul contului, cu numele din cloud: `mcp__Gmail__x` → și `mcp__claude_ai_Gmail__x` (§8a punctul 11).
function numele(unealta) {
  const n = String(unealta || '');
  const m = /^mcp__(.+?)__(.+)$/.exec(n);
  if (!m || m[1].startsWith('claude_ai_')) return [n];
  return [n, `mcp__claude_ai_${m[1].replace(/[^A-Za-z0-9]/g, '_')}__${m[2]}`];
}

// Glob-ul unei reguli de cale (`operational/cazuri/*/<caz>/**`) → expresie, pe căi cu „/”.
function glob(g) {
  let s = '';
  for (let i = 0; i < g.length; i++) {
    if (g[i] === '*' && g[i + 1] === '*') { s += '.*'; i++; } else if (g[i] === '*') s += '[^/]*';
    else if (g[i] === '?') s += '[^/]';
    else s += g[i].replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${s}$`, process.platform === 'win32' ? 'i' : '');
}

// Calea unei reguli: `//c/…` sau `//root/…` e absolută; altfel față de loc.
function caleaRegulii(p, loc) {
  if (p.startsWith('//')) { const r = p.slice(2); return /^[a-z]\//i.test(r) && process.platform === 'win32' ? `${r[0]}:${r.slice(1)}` : `/${r}`; }
  return unix(path.join(loc, p));
}

function potrivesteCalea(regula, fisier, loc) {
  return glob(unix(caleaRegulii(regula, loc))).test(unix(path.resolve(loc, fisier)));
}

// Unealta e pe listă? `lista` sunt regulile (`Read`, `Edit(cale)`, `WebFetch(domain:x)`, `Bash(node "…":*)`, `mcp__…`).
function peLista(intrare, lista, { program, loc }) {
  const nume = String(intrare.tool_name || '');
  const input = intrare.tool_input || {};
  const nume2 = numele(nume);
  if (lista.some((r) => nume2.includes(r))) return true;
  if (SHELL.includes(nume)) {
    const c = comanda(input.command, { program, loc, cwd: intrare.cwd });
    if (c.motiv) return false;
    return lista.map(regulaComenzii).filter(Boolean).some((reg) => potriveste(c, reg));
  }
  if (EDITARE.includes(nume)) {
    if (lista.includes('Edit') || lista.includes('Write')) return true;
    const f = input.file_path || input.notebook_path;
    if (!f) return false;
    return lista.some((r) => { const m = /^(?:Edit|Write)\((.+)\)$/.exec(r); return !!m && potrivesteCalea(m[1], f, loc); });
  }
  if (nume === 'WebFetch') {
    let gazda = '';
    try { gazda = new URL(String(input.url || '')).hostname.toLowerCase(); } catch { return false; }
    return lista.some((r) => { const m = /^WebFetch\(domain:(.+)\)$/.exec(r); return !!m && (gazda === m[1].toLowerCase() || gazda.endsWith(`.${m[1].toLowerCase()}`)); });
  }
  return false;
}

// Hotărârea, fără efecte: { decizie: 'deny' | null, motiv }. `l` e lacătul, `permise`/`refuzate` lista rulării.
function decide(intrare, { l, permise, refuzate = [], program, loc, acum = new Date() }) {
  const nume = String(intrare.tool_name || '');
  const rulare = `${l.id}${l.stafeta ? `#${l.task}` : ''}`;
  const ref = `${idLocului(loc)}/${rulare}`;
  const lasa = (motiv) => ({ decizie: null, motiv });
  const incheie = `node .claude/founderos.js ceas incheie "${ref}" --rezultat <reusita|esuata|sarita|blocata|asteapta> --rezumat "<un rând>"`;
  const c = SHELL.includes(nume) ? comanda((intrare.tool_input || {}).command, { program, loc, cwd: intrare.cwd }) : null;
  if (c && eIncheierea(c, program, [ref, `${path.basename(path.resolve(loc))}/${rulare}`])) return lasa('încheierea rulării');
  const peste = l.limita && Date.parse(l.limita) <= acum.getTime();
  const nu = (motiv) => ({ decizie: 'deny', motiv: `founderOS: ${motiv} Nu încerca altă cale: notezi ce n-ai putut face și închei rularea: ${incheie}` });
  if (peste) return nu(`rularea „${ref}” a trecut de limita de timp (${new Date(l.limita).toISOString()}); acum merge doar încheierea ei, nu „${nume}”.`);
  if (Object.hasOwn(PLATFORMA, nume)) return lasa(PLATFORMA[nume]);
  if (peLista(intrare, refuzate, { program, loc })) return nu(`„${nume}” e la „refuză” în drepturile omului, deci nu e al rulării „${ref}”.`);
  if (peLista(intrare, permise, { program, loc })) return lasa('unealta rulării');
  if (c && c.motiv) return nu(`comanda nu e a rulării „${ref}”: ${c.motiv}. Comenzile programului merg doar ca o singură comandă: node .claude/founderos.js <comanda> … (sau node "${unix(program)}/<comanda>.js" …).`);
  if (c) return nu(`comanda nu e printre comenzile rulării „${ref}” (doar comenzile programului pentru task, caz, Jurnal, căutare, sertarele rolului și ce numește activitatea).`);
  return nu(`unealta „${nume}” nu e printre uneltele activității rulării „${ref}”.`);
}

function ruleaza(text, env = process.env, { acum = new Date() } = {}) {
  let intrare = {};
  try { intrare = JSON.parse(text || '{}'); } catch { intrare = {}; }
  const loc = loculDin(env.CLAUDE_PROJECT_DIR || intrare.cwd || process.cwd());
  const l = loc ? rularea(loc) : null;
  if (!l) return { cod: 0, iesire: '' };
  const iesire = (r) => (r.decizie ? JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: r.decizie, permissionDecisionReason: r.motiv } }) : '');
  try {
    const program = unix(path.resolve(__dirname, '..', '..'));
    const { permise, refuzate } = require('./actiuni').listaRularii(loc, l, program);
    return { cod: 0, iesire: iesire(decide(intrare, { l, permise, refuzate, program, loc, acum })) };
  } catch (e) {
    // o eroare a pazei nu lasă unealta să treacă într-o rulare fără om
    return { cod: 0, iesire: iesire({ decizie: 'deny', motiv: `founderOS: paza uneltelor n-a putut verifica „${intrare.tool_name}” (${e.message}); unealta nu trece.` }) };
  }
}

if (require.main === module) {
  let t = '';
  process.stdin.on('data', (d) => { t += d; });
  process.stdin.on('end', () => {
    const r = ruleaza(t);
    if (r.iesire) process.stdout.write(`${r.iesire}\n`);
    process.exit(r.cod);
  });
}

module.exports = { PLATFORMA, decide, ruleaza, jetoane, comanda, numele, peLista, rularea };
