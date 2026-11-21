'use strict';
// Pornirea ușilor la logarea în Windows (§10, „Ușa, piesă a unui conector propriu”). Din v1
// (`tools/lib/pornire-la-logare.js`, cu testele lui): o scurtătură în folderul Startup al utilizatorului (fără drepturi
// de administrator, fără servicii), scrisă de un script PowerShell fix, cu căile date prin mediu (fără ghilimele de
// scăpat în căi cu spații); refuzată când procesul rulează în aplicația Claude din Microsoft Store, unde scurtătura ar
// ajunge în folderul aplicației și Windows n-ar rula-o (`virtualizare.js`, incidentul din 26–27 oct. 2026).
// Ce s-a schimbat față de v1: ținta e Node însuși (`conector.js usa porneste --la-logare`), nu lansatorul `.cmd` al
// mecanismului, iar Node pornește ușile ascunse și iese, deci nu rămâne nicio fereastră; numele scurtăturii e al
// ușilor founderOS; așteptarea rețelei și repornirile le face ușa însăși (se reconectează singură).

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

// Doar ASCII: PowerShell 5.1 strică diacriticele din calea dată prin mediu („u?ile”, probat pe 21 nov.).
const NUME_SCURTATURA = 'founderOS usile.lnk';
const ARGUMENTE = 'usa porneste --la-logare';

// Scriptul PowerShell e fix; căile intră prin mediu, nu prin text.
const SCRIPT = [
  '$s = (New-Object -ComObject WScript.Shell).CreateShortcut($env:FOUNDEROS_LNK)',
  '$s.TargetPath = $env:FOUNDEROS_CIBLA',
  '$s.Arguments = $env:FOUNDEROS_ARG',
  '$s.WorkingDirectory = $env:FOUNDEROS_RAD',
  '$s.WindowStyle = 7',
  "$s.Description = 'Porneste usile founderOS la logare'",
  '$s.Save()',
].join('; ');

function dirStartup(env = process.env) {
  if (!env.APPDATA) throw new Error('lipsește APPDATA: pornirea la logare există doar pe Windows');
  return path.join(env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup');
}

// { scurtatura, exista, lansator (conector.js), node }
function stare(program, env = process.env, node = process.execPath) {
  const scurtatura = path.join(dirStartup(env), NUME_SCURTATURA);
  const lansator = path.join(program, 'conector.js');
  return { scurtatura, exista: fs.existsSync(scurtatura), lansator, lansatorExista: fs.existsSync(lansator), node };
}

// `dinAplicatie`: pachetul MSIX în care ajung scrierile acestui proces în AppData. De acolo, scurtătura ar ajunge în
// folderul aplicației Claude, iar Windows n-ar rula-o la logare: se refuză.
function instaleaza(program, { env = process.env, ruleaza = spawnSync, node = process.execPath, dinAplicatie = require('./virtualizare').pachetRedirectionat({ env }) } = {}) {
  if (dinAplicatie) throw new Error(require('./virtualizare').MESAJ_DIN_APLICATIE(dinAplicatie));
  const s = stare(program, env, node);
  if (!s.lansatorExista) throw new Error(`lipsește ${s.lansator}`);
  fs.mkdirSync(path.dirname(s.scurtatura), { recursive: true });
  const r = ruleaza('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', SCRIPT], {
    env: { ...env, FOUNDEROS_LNK: s.scurtatura, FOUNDEROS_CIBLA: node, FOUNDEROS_ARG: `"${s.lansator}" ${ARGUMENTE}`, FOUNDEROS_RAD: program },
    encoding: 'utf8',
    windowsHide: true,
  });
  if (r.error || r.status !== 0) throw new Error(`nu s-a putut crea scurtătura: ${String((r.error && r.error.message) || r.stderr || r.stdout || `cod ${r.status}`).trim().slice(0, 300)}`);
  if (!fs.existsSync(s.scurtatura)) throw new Error('scurtătura nu a apărut în folderul Startup');
  return { ...s, exista: true };
}

function scoate(program, { env = process.env } = {}) {
  const s = stare(program, env);
  if (s.exista) fs.rmSync(s.scurtatura);
  return { ...s, exista: false };
}

module.exports = { stare, instaleaza, scoate, dirStartup, NUME_SCURTATURA, ARGUMENTE, SCRIPT };
