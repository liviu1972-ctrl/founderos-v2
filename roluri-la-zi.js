#!/usr/bin/env node
'use strict';
// Aduce la zi rolurile unui loc venite din pachete cu aducere la zi, cu procesele lor (§7). E separată de aducerea la zi a programului.
// Se face singură la pornirea fiecărei sesiuni; comanda e pentru când vrei s-o faci pe loc.
// Folosire: node roluri-la-zi.js [<loc>]   (implicit: folderul curent)

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { aduceLaZiRolurile } = require('./nucleu/pachet-rol');
const { genereaza } = require('./adaptoare/claude/genereaza');

try {
  const loc = path.resolve(process.argv[2] || process.cwd());
  if (!fs.existsSync(path.join(loc, 'loc.yaml'))) throw new Error(`${loc} nu e un loc founderOS (lipsește loc.yaml).`);
  const rapoarte = aduceLaZiRolurile(loc);
  genereaza(loc);
  if (!rapoarte.length) { console.log('Rolurile din pachete sunt la zi.'); process.exit(0); }
  for (const r of rapoarte) {
    if (r.eroare) { console.log(`Rolul „${r.id}” nu s-a putut aduce la zi: ${r.eroare}`); continue; }
    console.log(`Rolul „${r.id}” adus la zi: ${r.dinVersiunea} → ${r.versiune} (noi: ${r.noi.length}; aduse la zi: ${r.aduseLaZi.length}; scoase: ${r.scoase.length}; lăsate ale locului: ${r.pastrate.length})`);
  }
  if (fs.existsSync(path.join(loc, '.git'))) {
    const git = (...x) => execFileSync('git', x, { cwd: loc, stdio: 'pipe', windowsHide: true }).toString();
    git('add', '-A');
    try { git('commit', '-q', '-m', 'Rolurile din pachete, aduse la zi'); } catch { /* nimic nou */ }
  }
} catch (e) { console.error(e.message); process.exit(1); }
