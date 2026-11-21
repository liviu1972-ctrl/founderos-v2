'use strict';
// Redirecționarea scrierilor în AppData (Windows). Din v1, întreg (`tools/lib/virtualizare.js`, incidentul din 26–27 oct.
// 2026). Aplicația desktop Claude din Microsoft Store e un pachet MSIX: ce scriu procesele ei (sesiunile Claude Code și
// tot ce pornesc ele) în %LOCALAPPDATA% și %APPDATA% ajunge într-un folder al pachetului
// (`%LOCALAPPDATA%\Packages\<pachet>\LocalCache\Local|Roaming\…`). Procesele din afara aplicației (Terminalul, Windows
// la logare) nu văd acele scrieri. Proba din 26 oct. 2026: o scurtătură pusă în Startup dintr-o sesiune nu pornește la
// logare. De aceea ce trebuie să stea în AppData (Startup) se scrie doar din afara aplicației. Fără dependențe.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const cache = new Map();

// Numele pachetului în care ajung scrierile acestui proces în %APPDATA%, sau null (alt sistem, nicio redirecționare).
// Proba: un fișier gol scris în %APPDATA%, căutat apoi în folderele pachetelor și șters.
function pachetRedirectionat({ env = process.env, platforma = process.platform } = {}) {
  if (platforma !== 'win32' || !env.APPDATA || !env.LOCALAPPDATA) return null;
  const cheie = `${env.APPDATA}|${env.LOCALAPPDATA}`;
  if (cache.has(cheie)) return cache.get(cheie);
  const id = `founderos-proba-${process.pid}-${crypto.randomBytes(4).toString('hex')}.tmp`;
  const f = path.join(env.APPDATA, id);
  let gasit = null;
  try {
    fs.writeFileSync(f, '');
    const pachete = path.join(env.LOCALAPPDATA, 'Packages');
    for (const p of fs.readdirSync(pachete)) {
      if (fs.existsSync(path.join(pachete, p, 'LocalCache', 'Roaming', id))) { gasit = p; break; }
    }
  } catch { /* fără folderul pachetelor sau fără drept de scriere: nicio redirecționare cunoscută */ }
  try { fs.rmSync(f, { force: true }); } catch { /* nimic */ }
  cache.set(cheie, gasit);
  return gasit;
}

// Copiile unei căi relative la `LocalCache` (de exemplu `Local\founderOS\whatsapp`) din folderele pachetelor.
function copiiInPachete(rel, env = process.env) {
  if (!env.LOCALAPPDATA) return [];
  const pachete = path.join(env.LOCALAPPDATA, 'Packages');
  try {
    return fs.readdirSync(pachete).map((p) => path.join(pachete, p, 'LocalCache', rel)).filter((c) => fs.existsSync(c));
  } catch { return []; }
}

const MESAJ_DIN_APLICATIE = (pachet) => `procesul rulează în aplicația Claude din Microsoft Store (${pachet}): ce scrie în AppData ajunge într-un folder al aplicației, pe care Windows și Terminalul nu-l văd. Rulează comanda în Terminalul tău (PowerShell).`;

module.exports = { pachetRedirectionat, copiiInPachete, MESAJ_DIN_APLICATIE };
