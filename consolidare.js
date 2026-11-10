#!/usr/bin/env node
'use strict';
// Consolidarea memoriei unui loc (§9, S8), partea fără model: ce s-a strâns de la ultima consolidare,
// verificarea stării scurtate și așezarea rutinei într-un loc.
// Folosire: node consolidare.js ce-e-nou | verifica | instaleaza --rol <id>   [--loc <cale>]   (implicit: folderul curent)

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { deLaConsolidare, verificaStare, ultimaConsolidare, instaleazaConsolidarea } = require('./nucleu/memorie');

// Starea de dinainte e cea din ultimul commit; jurnalul consolidării e ce s-a scris de atunci în `memorie/jurnal/`.
function verifica(loc) {
  const git = (...a) => execFileSync('git', a, { cwd: loc, stdio: 'pipe' }).toString();
  const vechi = git('show', 'HEAD:memorie/stare.md');
  const nou = fs.readFileSync(path.join(loc, 'memorie', 'stare.md'), 'utf8');
  const jurnal = git('status', '--porcelain', '--untracked-files=all', '--', 'memorie/jurnal').split('\n').filter(Boolean)
    .map((l) => path.join(loc, l.slice(3).replace(/^"|"$/g, ''))).filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  return { ...verificaStare(vechi, nou, jurnal), consolidat: ultimaConsolidare(loc) };
}

function main(argv) {
  const ia = (n) => { const i = argv.indexOf(n); return i < 0 ? null : argv.splice(i, 2)[1]; };
  const loc = path.resolve(ia('--loc') || process.cwd());
  const rol = ia('--rol');
  const [cmd] = argv;
  let r;
  if (cmd === 'ce-e-nou') r = deLaConsolidare(loc);
  else if (cmd === 'verifica') r = verifica(loc);
  else if (cmd === 'instaleaza') r = instaleazaConsolidarea(loc, rol);
  else throw new Error('Folosire: node consolidare.js ce-e-nou | verifica | instaleaza --rol <id>   [--loc <cale>]');
  console.log(JSON.stringify(r, null, 1));
  if (cmd === 'verifica' && (r.pierdute.length || !r.inLimita)) process.exitCode = 2;
}

try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(1); }
