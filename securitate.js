#!/usr/bin/env node
'use strict';
// Verificarea lunară de securitate (§11), fără model: secretele din repo, conectorii și conturile de serviciu, procesele
// cu declanșator automat și gazdele lor, uneltele pe care gazda nu le are, regulile „allow” care ar trece într-o rulare
// autonomă, cine a schimbat modelul, fișele și regulamentul. Raportează, nu oprește. Biblioteca: nucleu/securitate.js.
//
//   verifica [--luna AAAA-LL] [--caz <id>] [--json]   verificarea; cu --caz, scrisă în folderul cazului, cu rezumatul
//   instaleaza [--rol <id>]                           procesul „securitate” în Sistemul Operațional al locului (în locul personal, cu personal-asistent)
// Comun: --loc <cale> (implicit folderul curent). Codul de ieșire e 0 și când sunt găsiri: verificarea nu oprește nimic.

const path = require('path');
const S = require('./nucleu/securitate');
const R = require('./nucleu/raport');
const { dateLoc } = require('./nucleu/structura');
const { omulDeAici } = require('./nucleu/om');
const { ALE_PROGRAMULUI } = require('./adaptoare/claude/actiuni');

const PROGRAM = path.resolve(__dirname).replace(/\\/g, '/');
const AJUTOR = 'Folosire: node securitate.js verifica [--luna AAAA-LL] [--caz <id>] [--json] | instaleaza [--rol <id>]   [--loc <cale>]';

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
    const f = R.instaleazaProcesul(loc, 'securitate', rol);
    return `Procesul „securitate” e în loc (${f.length} fișiere), cu rolul ${f.rol}. Îl pornește ceasul, o dată pe lună.\n`;
  }
  if (cmd !== 'verifica') return null;
  const l = luna || (caz ? R.lunaCazului(caz) : null) || R.lunaDinainte(require('./nucleu/structura').ziLocala());
  const v = S.verifica(loc, { luna: l, om: omulDeAici(loc).om, programul: ALE_PROGRAMULUI, program: PROGRAM });
  if (json) return `${JSON.stringify({ ...v, gasiri: S.gasiri(v) }, null, 1)}\n`;
  const t = S.text(v, String(dateLoc(loc).nume || path.basename(loc)));
  if (!caz) return t;
  const rel = R.scrieInCaz(loc, caz, 'securitate.md', t);
  return `${S.rezumat(v)}. Verificarea: ${rel}\n`;
}

if (require.main === module) {
  try {
    const t = main(process.argv.slice(2));
    if (t === null) { console.log(AJUTOR); process.exitCode = 1; } else process.stdout.write(t);
  } catch (e) { console.error(e.message); process.exit(1); }
}

module.exports = { main };
