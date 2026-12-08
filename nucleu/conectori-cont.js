'use strict';
// Conectorii din contul Claude al omului (Calendar, Gmail, Drive), văzuți din sursa sprijinită de Claude Code (§7, §10,
// §13; hotărârea lui Liviu, 8 dec.). Înainte, programul citea doar câmpul intern `claudeAiMcpEverConnected` din
// `~/.claude.json`, nescris în documentația Claude Code: la un om câmpul lipsea, iar asistentul îi spunea la fiecare
// chat nou că lipsesc calendarul, Gmail-ul și Drive-ul, deși mergeau; la Liviu era învechit (conectori scoși din cont).
//
// Sursa e `claude mcp list` (rânduri „claude.ai Gmail: <adresă> - √ Connected” sau „- ! Needs authentication”), cu
// rezultatul ținut într-un fișier al programului, în profilul omului (`%USERPROFILE%\.founderos\v2\conectori-cont.json`;
// `FOUNDEROS_CONECTORI_CONT` îl mută). Comanda durează câteva secunde, deci nimeni n-o așteaptă: cine citește fișierul
// și îl găsește mai vechi de o oră pornește reîmprospătarea în fundal, detașată și fără fereastră, și merge mai departe
// cu ce era. Fișierul se reîmprospătează și din primul mesaj al oricărei sesiuni pornite de program (`mcp_servers`).

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const FISIER = 'conectori-cont.json';
const ORA = 60 * 60 * 1000;
const TIMP_COMANDA = 60 * 1000;
const STARI = ['legat', 'de_reconectat'];

// Unde stă fișierul: mutat explicit (`FOUNDEROS_CONECTORI_CONT`); lângă configurația Claude mutată (probele, testele:
// e oglinda ei); în folderul de stare mutat (`FOUNDEROS_STARE`, omul de probă); altfel în profilul omului. Sub
// `node --test`, fără niciuna, nu e niciun fișier: un test nu citește și nu scrie profilul adevărat (§18).
function fisier(env = process.env) {
  if (env.FOUNDEROS_CONECTORI_CONT) return path.resolve(env.FOUNDEROS_CONECTORI_CONT);
  if (env.FOUNDEROS_CLAUDE_CONFIG) return path.join(path.dirname(path.resolve(env.FOUNDEROS_CLAUDE_CONFIG)), FISIER);
  if (env.FOUNDEROS_STARE) return path.join(path.resolve(env.FOUNDEROS_STARE), FISIER);
  if (env.NODE_TEST_CONTEXT) return null;
  return path.join(os.homedir(), '.founderos', 'v2', FISIER);
}

// ---------- Ieșirea comenzii ----------

// Un rând al unui conector din cont: „claude.ai <Nume>: <adresă> - <stare>”. Numele se oprește la primul „: ”
// (adresa are și ea „:”), starea e după ultimul „ - ”. Semnul din fața stării (√, ✓, !, ✗) diferă de la o consolă la
// alta, deci se citesc doar cuvintele.
const RAND = /^\s*(claude\.ai\s.+?):\s.*\s-\s(.+?)\s*$/;
// Ieșirea e a comenzii, nu altceva (o comandă falsă, o eroare tipărită cu codul 0): măcar un rând de server sau
// spusa că nu e niciunul.
const ARATA_A_LISTA = /^\s*[^:\s][^:]*:\s.*\s-\s\S|no mcp servers configured/im;

// → { „claude.ai Gmail”: 'legat' | 'de_reconectat' }. „Needs authentication” cere reconectarea în aplicația Claude;
// orice altă stare („Connected”, „Failed to connect”, o cădere de moment) înseamnă că e legat în cont. Rândurile
// serverelor de utilizator (fără „claude.ai”) nu sunt ale contului: pe ele le dă `mcpServers` din configurație.
function parseaza(text) {
  const r = {};
  for (const rand of String(text || '').split(/\r?\n/)) {
    const m = RAND.exec(rand);
    if (!m) continue;
    r[m[1].replace(/\s+/g, ' ')] = /needs\s+auth/i.test(m[2]) ? 'de_reconectat' : 'legat';
  }
  return r;
}

// → { „claude.ai Gmail”: stare } din `mcp_servers` al primului mesaj al unei sesiuni („connected”, „pending”, „failed”,
// „needs-auth”), sau null dacă lista n-are niciun conector din cont (o sesiune pornită fără ei nu spune nimic despre
// cont). „pending” și „failed” sunt de moment: rămâne ce se știa, altfel e legat (e în cont, deci în listă).
function dinServere(servere, inainte = {}) {
  const ale = (Array.isArray(servere) ? servere : []).filter((s) => s && typeof s.name === 'string' && /^claude\.ai\s/.test(s.name));
  if (!ale.length) return null;
  return Object.fromEntries(ale.map((s) => [s.name, s.status === 'needs-auth' ? 'de_reconectat'
    : s.status === 'connected' ? 'legat' : (STARI.includes(inainte[s.name]) ? inainte[s.name] : 'legat')]));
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

// → { la, sursa, conectori: { nume: stare } } sau null: fără fișier, sau fără nicio citire reușită încă.
function citeste(env = process.env) {
  const f = fisier(env);
  if (!f) return null;
  const o = citesteBrut(f);
  if (!o.conectori || typeof o.conectori !== 'object' || Array.isArray(o.conectori)) return null;
  const conectori = Object.fromEntries(Object.entries(o.conectori).filter(([, v]) => STARI.includes(v)));
  return { la: typeof o.la === 'string' ? o.la : null, sursa: typeof o.sursa === 'string' ? o.sursa : null, conectori };
}

function scrie(conectori, sursa, { env = process.env, acum = Date.now() } = {}) {
  const f = fisier(env);
  if (!f) return null;
  const o = { ...citesteBrut(f), la: new Date(acum).toISOString(), sursa, conectori };
  scrieBrut(f, o);
  return o;
}

// Din primul mesaj al unei sesiuni pornite de program: lista e a contului întreg, deci înlocuiește fișierul.
function dinSesiune(servere, { env = process.env, acum = Date.now() } = {}) {
  try {
    const vechi = citeste(env);
    const c = dinServere(servere, vechi ? vechi.conectori : {});
    return c ? scrie(c, 'sesiune', { env, acum }) : null;
  } catch { return null; }
}

// ---------- Reîmprospătarea ----------

// Comanda: `FOUNDEROS_CLAUDE_MCP` (testele: o comandă falsă), altfel Claude Code, găsit ca la orice apel al
// programului. Sub `node --test`, doar cea falsă: niciun test nu cheamă Claude Code de adevărat.
function comanda(env = process.env) {
  const M = require('../adaptoare/claude/model');
  if (env.FOUNDEROS_CLAUDE_MCP) return M.comanda(env.FOUNDEROS_CLAUDE_MCP);
  if (env.NODE_TEST_CONTEXT) return null;
  return M.comanda(M.gasesteClaude(env));
}

// Cea mai nouă citire sau încercare, în milisecunde (0: niciuna).
function ultima(o) {
  return Math.max(Date.parse(o.la) || 0, Date.parse(o.incercat_la) || 0);
}
const deReimprospatat = (env = process.env, acum = Date.now()) => {
  const f = fisier(env);
  return !!f && acum - ultima(citesteBrut(f)) >= ORA;
};

// Pornirea detașată, fără fereastră de consolă și fără să fie așteptată.
function pornesteDetasat(env) {
  const p = spawn(process.execPath, [__filename, 'reimprospateaza'], { env, detached: true, stdio: 'ignore', windowsHide: true });
  p.on('error', () => {});
  p.unref();
}

// Cheamă cine citește fișierul (pornirea sesiunii, Legăturile, `conector.js stare`): dacă e mai vechi de o oră,
// notează încercarea (două sesiuni deodată nu pornesc două comenzi) și pornește comanda în fundal. Nu așteaptă nimic.
// → true dacă a pornit-o.
function reimprospateazaInFundal({ env = process.env, acum = Date.now(), porneste = pornesteDetasat } = {}) {
  try {
    const f = fisier(env);
    if (!f || !comanda(env) || !deReimprospatat(env, acum)) return false;
    scrieBrut(f, { ...citesteBrut(f), incercat_la: new Date(acum).toISOString() });
    porneste(env);
    return true;
  } catch { return false; }
}

// Comanda, rulată de procesul din fundal: `claude mcp list`, citit și scris în fișier. O comandă care nu merge sau nu
// dă o listă lasă fișierul cum era. → conectorii scriși sau null.
function reimprospateaza({ env = process.env, acum = Date.now() } = {}) {
  const c = comanda(env);
  if (!c || !fisier(env)) return null;
  const [exe, ...inainte] = c;
  const r = spawnSync(exe, [...inainte, 'mcp', 'list'], { encoding: 'utf8', windowsHide: true, timeout: TIMP_COMANDA,
    env: require('../adaptoare/claude/model').mediuCurat(env) });
  if (r.error || r.status !== 0 || !ARATA_A_LISTA.test(String(r.stdout || ''))) return null;
  const conectori = parseaza(r.stdout);
  scrie(conectori, 'claude mcp list', { env, acum });
  return conectori;
}

if (require.main === module && process.argv[2] === 'reimprospateaza') {
  try { reimprospateaza(); } catch { /* data viitoare */ }
}

module.exports = { FISIER, ORA, fisier, parseaza, dinServere, citeste, scrie, dinSesiune, comanda, deReimprospatat, reimprospateazaInFundal, reimprospateaza };
