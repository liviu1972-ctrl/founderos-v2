#!/usr/bin/env node
'use strict';
// Instalează într-un loc un rol prefabricat, cu procesele lui, sau îl aduce la zi din pachetul lui (§7).
// Folosire: node rol-din-pachet.js <pachet> <loc> [--titular liviu] [--personaj "Tuvok"] [--voce "…"] [--pornit] [--fara-aducere-la-zi]
// Rolul vine pregătit, nepornit, cu onboardingul de făcut; --pornit îl pornește de la instalare.
// --fara-aducere-la-zi: rolul rămâne cum a fost instalat; altfel își primește singur versiunile noi ale pachetului.
// A doua rulare cu un pachet mai nou aduce la zi partea pachetului; caietul și ce a schimbat locul rămân, iar la
// procesele aduse rămân alegerile locului (stare, gazdă, macroproces, divizie). Un proces cu declanșator automat vine în probă.

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { instaleazaRol } = require('./nucleu/pachet-rol');
const { genereaza } = require('./adaptoare/claude/genereaza');

function main() {
  const a = { poz: [] };
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--pornit') a.pornit = true;
    else if (argv[i] === '--fara-aducere-la-zi') a.fara = true;
    else if (argv[i] === '--cu-aducere-la-zi') a.cu = true;
    else if (argv[i].startsWith('--')) a[argv[i].slice(2)] = argv[++i];
    else a.poz.push(argv[i]);
  }
  const [pachet, loc] = a.poz.map((p) => p && path.resolve(p));
  if (!pachet || !loc) throw new Error('Folosire: node rol-din-pachet.js <pachet> <loc> [--titular …] [--personaj …] [--pornit]');
  const r = instaleazaRol({ pachet, loc, titular: a.titular, personaj: a.personaj, voce: a.voce, pornit: !!a.pornit, aducereLaZi: a.fara ? false : a.cu ? true : null });
  genereaza(loc);
  if (fs.existsSync(path.join(loc, '.git'))) {
    const git = (...x) => execFileSync('git', x, { cwd: loc, stdio: 'pipe' }).toString();
    git('add', '-A');
    try { git('commit', '-q', '-m', `Rolul „${r.id}” din pachet, versiunea ${r.versiune}`); } catch { /* nimic nou */ }
  }
  console.log(r.dinVersiunea ? `Rolul „${r.id}” adus la zi: ${r.dinVersiunea} → ${r.versiune}` : `Rolul „${r.id}” instalat, versiunea ${r.versiune}`);
  console.log(`  fișiere noi: ${r.noi.length}; aduse la zi: ${r.aduseLaZi.length}; scoase: ${r.scoase.length}`);
  if (r.pastrate.length) console.log(`  schimbate de loc și lăsate neatinse: ${r.pastrate.length}\n${r.pastrate.map((x) => `    ${x}`).join('\n')}`);
}

try { main(); } catch (e) { console.error(e.message); process.exit(1); }
