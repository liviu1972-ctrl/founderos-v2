#!/usr/bin/env node
'use strict';
// Raportul lunar al unui loc (§6, §11), fără model: ce s-a schimbat în model (cine, ce, când), cazurile și proiectele
// lunii, rulările autonome și observațiile deschise. Biblioteca: nucleu/raport.js.
//
//   lunar [--luna AAAA-LL] [--caz <id>] [--json]   raportul; cu --caz, scris în folderul cazului (luna: cea dinaintea
//                                                  scadenței cazului), cu rezumatul pe un rând
//   instaleaza [--rol <id>]                        procesul „raport-lunar” în Sistemul Operațional al locului (în locul personal, cu personal-asistent)
// Comun: --loc <cale> (implicit folderul curent).

const path = require('path');
const R = require('./nucleu/raport');
const { dateLoc } = require('./nucleu/structura');

const AJUTOR = 'Folosire: node raport.js lunar [--luna AAAA-LL] [--caz <id>] [--json] | instaleaza [--rol <id>]   [--loc <cale>]';

function main(argv) {
  const ia = (n) => { const i = argv.indexOf(n); return i < 0 ? null : argv.splice(i, 2)[1]; };
  const are = (n) => { const i = argv.indexOf(n); if (i < 0) return false; argv.splice(i, 1); return true; };
  const loc = path.resolve(ia('--loc') || process.cwd());
  const luna = ia('--luna');
  const caz = ia('--caz');
  const rol = ia('--rol');
  const json = are('--json');
  const [cmd] = argv;
  if (cmd === 'instaleaza') {
    const f = R.instaleazaProcesul(loc, 'raport-lunar', rol);
    return `Procesul „raport-lunar” e în loc (${f.length} fișiere), cu rolul ${f.rol}. Îl pornește ceasul, o dată pe lună.\n`;
  }
  if (cmd !== 'lunar') return null;
  const l = luna || (caz ? R.lunaCazului(caz) : null) || R.lunaDinainte(require('./nucleu/structura').ziLocala());
  const r = R.raport(loc, { luna: l });
  if (json) return `${JSON.stringify(r, null, 1)}\n`;
  const t = R.text(r, String(dateLoc(loc).nume || path.basename(loc)));
  if (!caz) return t;
  const rel = R.scrieInCaz(loc, caz, 'raport-lunar.md', t);
  return `${R.rezumat(r)}. Raportul: ${rel}\n`;
}

if (require.main === module) {
  try {
    const t = main(process.argv.slice(2));
    if (t === null) { console.log(AJUTOR); process.exitCode = 1; } else process.stdout.write(t);
  } catch (e) { console.error(e.message); process.exit(1); }
}

module.exports = { main };
