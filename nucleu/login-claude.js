'use strict';
// Loginul Claude Code de pe acest calculator (11 dec.; §13, „Loginul Claude Code”; §19, 139). Rolul pornit fără om de
// față (`ceas.js agent`, ușa Slack) rulează prin `claude -p`, cu loginul liniei de comandă; programarea ceasului rulează
// în aplicația Claude, cu loginul ei. Pe 11 dec., în locul lui Liviu, loginul liniei de comandă expirase, rularea de la
// 18:26 a căzut, iar Legăturile spuneau „Legăturile merg”: rândul „Ceasul” vedea doar bătaia programării.
//
// Sursa e `claude auth status --json` (nu cere model, deci nu costă nimic; v1, `mecanism/ai.js`, `verificaLogin`). Cu
// login căzut comanda iese cu codul 1 și tot scrie JSON (`loggedIn: false`), deci JSON-ul se citește la orice cod. Ieșirea
// reală (Claude Code 2.1.323): `{ loggedIn, authMethod, loginExpiresAt, email, subscriptionType, … }`; `loginExpiresAt`
// poate lipsi la versiunile mai vechi. Rezultatul se ține într-un fișier al programului, în profilul omului
// (`%USERPROFILE%\.founderos\v2\login-claude.json`; `FOUNDEROS_LOGIN_CLAUDE` îl mută), după tiparul lui
// `conectori-cont.js`: nimeni nu așteaptă comanda; cine citește fișierul pornește reîmprospătarea în fundal, detașată,
// la 10 minute cât loginul merge și la un minut cât a căzut (omul vede rândul refăcut imediat după `claude auth login`).
// Fișierul nu ține emailul și nimic altceva din ieșire.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const FISIER = 'login-claude.json';
const MINUT = 60 * 1000;
const RITM_CONECTAT = 10 * MINUT;
const RITM_CAZUT = MINUT;
const TIMP_COMANDA = 20 * 1000;
// Sub atât până la `loginExpiresAt`, rândul anunță din timp că loginul expiră.
const EXPIRA_CURAND_MS = 3 * 24 * 60 * MINUT;

// Unde stă fișierul: ca la `conectori-cont.js` (mutat explicit; lângă configurația Claude mutată; în folderul de stare
// mutat; altfel în profilul omului). Sub `node --test`, fără niciuna, nu e niciun fișier.
function fisier(env = process.env) {
  if (env.FOUNDEROS_LOGIN_CLAUDE) return path.resolve(env.FOUNDEROS_LOGIN_CLAUDE);
  if (env.FOUNDEROS_CLAUDE_CONFIG) return path.join(path.dirname(path.resolve(env.FOUNDEROS_CLAUDE_CONFIG)), FISIER);
  if (env.FOUNDEROS_STARE) return path.join(path.resolve(env.FOUNDEROS_STARE), FISIER);
  if (env.NODE_TEST_CONTEXT) return null;
  return path.join(os.homedir(), '.founderos', 'v2', FISIER);
}

// ---------- Ieșirea comenzii ----------

// → { conectat, expira, metoda } sau null, când ieșirea nu e JSON-ul comenzii (fără `loggedIn` boolean).
function parseaza(text) {
  let j;
  try { j = JSON.parse(String(text || '').trim()); } catch { return null; }
  if (!j || typeof j !== 'object' || Array.isArray(j) || typeof j.loggedIn !== 'boolean') return null;
  const ms = typeof j.loginExpiresAt === 'string' || typeof j.loginExpiresAt === 'number' ? new Date(j.loginExpiresAt).getTime() : NaN;
  return {
    conectat: j.loggedIn,
    expira: j.loggedIn && Number.isFinite(ms) ? new Date(ms).toISOString() : null,
    metoda: typeof j.authMethod === 'string' ? j.authMethod : null,
  };
}

// ---------- Fișierul ----------

function citesteBrut(f) {
  try { const o = JSON.parse(fs.readFileSync(f, 'utf8')); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; }
}
function scrieBrut(f, o) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(o, null, 1) + '\n');
  fs.renameSync(tmp, f);
}

// → { la, incercat_la, conectat, expira, metoda } sau null: fără fișier, sau fără nicio citire reușită încă.
function citeste(env = process.env) {
  const f = fisier(env);
  if (!f) return null;
  const o = citesteBrut(f);
  if (typeof o.conectat !== 'boolean' || typeof o.la !== 'string') return null;
  return {
    la: o.la, incercat_la: typeof o.incercat_la === 'string' ? o.incercat_la : null, conectat: o.conectat,
    expira: typeof o.expira === 'string' && Number.isFinite(Date.parse(o.expira)) ? o.expira : null,
    metoda: typeof o.metoda === 'string' ? o.metoda : null,
  };
}

function scrie(r, { env = process.env, acum = Date.now() } = {}) {
  const f = fisier(env);
  if (!f) return null;
  const vechi = citesteBrut(f);
  const o = { la: new Date(acum).toISOString(), incercat_la: typeof vechi.incercat_la === 'string' ? vechi.incercat_la : null, conectat: r.conectat, expira: r.expira, metoda: r.metoda };
  scrieBrut(f, o);
  return o;
}

// Starea, din ultima citire, fără comandă nouă: „conectat”, „expira_curand” (conectat, dar `expira` e la mai puțin de
// `EXPIRA_CURAND_MS`), „cazut” sau „nu_stiu” (nicio citire reușită încă).
function stare(o, acum = Date.now()) {
  if (!o || typeof o.conectat !== 'boolean') return 'nu_stiu';
  if (!o.conectat) return 'cazut';
  const e = o.expira ? Date.parse(o.expira) : NaN;
  return Number.isFinite(e) && e - acum < EXPIRA_CURAND_MS ? 'expira_curand' : 'conectat';
}

// ---------- Reîmprospătarea ----------

// Comanda: `FOUNDEROS_CLAUDE_AUTH` (testele, proba: o comandă falsă), altfel Claude Code, găsit ca la orice apel al
// programului. Sub `node --test`, doar cea falsă: niciun test nu cheamă Claude Code de adevărat.
function comanda(env = process.env) {
  const M = require('../adaptoare/claude/model');
  if (env.FOUNDEROS_CLAUDE_AUTH) return M.comanda(env.FOUNDEROS_CLAUDE_AUTH);
  if (env.NODE_TEST_CONTEXT) return null;
  return M.comanda(M.gasesteClaude(env));
}

const ultima = (o) => Math.max(Date.parse(o.la) || 0, Date.parse(o.incercat_la) || 0);
// Ritmul: la 10 minute cât ultima citire spune „conectat”, la un minut altfel (căzut sau necitit încă).
const ritm = (o) => (o.conectat === true ? RITM_CONECTAT : RITM_CAZUT);
const deReimprospatat = (env = process.env, acum = Date.now()) => {
  const f = fisier(env);
  if (!f) return false;
  const o = citesteBrut(f);
  return acum - ultima(o) >= ritm(o);
};

function pornesteDetasat(env) {
  const p = spawn(process.execPath, [__filename, 'reimprospateaza'], { env, detached: true, stdio: 'ignore', windowsHide: true });
  p.on('error', () => {});
  p.unref();
}

// Cheamă Legăturile, doar când rândul apare: dacă e vremea, notează încercarea și pornește comanda în fundal. Nu
// așteaptă nimic. → true dacă a pornit-o.
function reimprospateazaInFundal({ env = process.env, acum = Date.now(), porneste = pornesteDetasat } = {}) {
  try {
    const f = fisier(env);
    if (!f || !comanda(env) || !deReimprospatat(env, acum)) return false;
    scrieBrut(f, { ...citesteBrut(f), incercat_la: new Date(acum).toISOString() });
    porneste(env);
    return true;
  } catch { return false; }
}

// Comanda, rulată de procesul din fundal. O comandă care nu răspunde cu JSON (nu pornește, trece de 20 de secunde, scrie
// altceva) lasă fișierul cum era. → citirea scrisă sau null.
// Comanda falsă (testele, proba) are un minut, ca la `conectori-cont.js`: în suita întreagă, cu sute de procese deodată,
// pornirea Node-ului ei a trecut de 20 de secunde, iar procesul din fundal era oprit fără să scrie nimic.
function reimprospateaza({ env = process.env, acum = Date.now(), timp = env.FOUNDEROS_CLAUDE_AUTH ? 3 * TIMP_COMANDA : TIMP_COMANDA } = {}) {
  const c = comanda(env);
  if (!c || !fisier(env)) return null;
  const [exe, ...inainte] = c;
  const r = spawnSync(exe, [...inainte, 'auth', 'status', '--json'], { encoding: 'utf8', windowsHide: true, timeout: timp, killSignal: 'SIGKILL',
    env: require('../adaptoare/claude/model').mediuCurat(env) });
  if (r.error) return null;
  const o = parseaza(r.stdout);
  if (!o) return null;
  scrie(o, { env, acum });
  return o;
}

if (require.main === module && process.argv[2] === 'reimprospateaza') {
  try { reimprospateaza(); } catch { /* data viitoare */ }
}

module.exports = { FISIER, RITM_CONECTAT, RITM_CAZUT, TIMP_COMANDA, EXPIRA_CURAND_MS, fisier, parseaza, citeste, scrie, stare, comanda, deReimprospatat, reimprospateazaInFundal, reimprospateaza };
