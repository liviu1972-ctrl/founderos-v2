#!/usr/bin/env node
'use strict';
// Consolidarea memoriei unui loc (§9, S8), partea fără model: ce s-a strâns de la ultima consolidare,
// verificarea stării scurtate și a legăturilor din ce s-a scris, și așezarea procesului de consolidare într-un loc
// (`operational/procese/consolidare/`, cu rolul care ține cunoașterea).
// Folosire: node consolidare.js ce-e-nou | verifica | instaleaza --rol <id>   [--loc <cale>]   (implicit: folderul curent)

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { deLaConsolidare, verificaStare, ultimaConsolidare, instaleazaConsolidarea } = require('./nucleu/memorie');
const { verificaLegaturi } = require('./nucleu/migrare');
const { cale } = require('./nucleu/structura');

// Starea de dinainte e cea din ultimul commit; nota consolidării e ce s-a scris de atunci în `memorie/sesiuni/`.
// Legăturile se verifică, ca în v1 (`tools/legaturi.js`), doar în fișierele schimbate de la ultimul commit.
function verifica(loc) {
  // fără core.quotepath, Git scrie căile cu diacritice escapate în octal și fișierul n-ar mai fi găsit
  const git = (...a) => execFileSync('git', ['-c', 'core.quotepath=false', ...a], { cwd: loc, stdio: 'pipe' }).toString();
  const vechi = git('show', 'HEAD:memorie/stare.md');
  const nou = fs.readFileSync(path.join(loc, 'memorie', 'stare.md'), 'utf8');
  const schimbate = git('status', '--porcelain', '--untracked-files=all').split('\n').filter(Boolean)
    .map((l) => l.slice(3).replace(/^"|"$/g, '')).filter((f) => f.endsWith('.md') && fs.existsSync(path.join(loc, f)));
  const nota = schimbate.filter((f) => f.startsWith(`${cale.sesiuni()}/`)).map((f) => fs.readFileSync(path.join(loc, f), 'utf8')).join('\n');
  const rupte = verificaLegaturi(loc, schimbate).filter((x) => !/în afara locului/.test(x.motiv)).map((x) => `${x.fisier} → ${x.tinta}`);
  return { ...verificaStare(vechi, nou, nota), legaturiRupte: rupte, consolidat: ultimaConsolidare(loc) };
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
  if (cmd === 'verifica' && (r.pierdute.length || !r.inLimita || r.legaturiRupte.length)) process.exitCode = 2;
}

try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(1); }
