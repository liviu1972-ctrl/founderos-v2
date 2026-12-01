#!/usr/bin/env node
'use strict';
// Modelul organizației, din linia de comandă: harta, verificarea și listele de procese și de proiecte. Doar citire.
// Folosire: node model.js <comanda> [--loc <cale>]   (implicit: folderul curent)

const path = require('path');
const m = require('./nucleu/model');

const AJUTOR = `Modelul organizației founderOS: Sistemul Operațional și Sistemul de Creștere. Doar citire.

  harta                              harta organizației, ca text: procesele active pe macroprocese, proiectele pe strategii
  verifica                           ce ar face programul să greșească (activitate lipsă, rol fără fișă, declanșator necitit, id greșit);
                                     câte un rând pe problemă; iese cu cod 1 dacă există vreuna
  verifica --propunere <folder>      la fel, pe copia procesului dintr-o propunere făcută din aplicație (doar procesele ei)
  procese                            procesele, ca JSON
  proiecte                           proiectele, ca JSON (un proiect cu livrabilele lui: proiect.js arata <id>)
  responsabil [<element>]            cine răspunde de element, cu urcare (metodologia, §9), și cine vede de deasupra, ca JSON;
                                     <element>: proces:<id>, activitate:<proces>/<id>, subproces:<proces>/<id>, caz:<id>,
                                     macroproces:<id>, strategie:<id>, proiect:<id>, livrabil:<proiect>/<id>, rol:<id>;
                                     fără el, organizația

Modelul îl schimbă oamenii, în fișierele din operational/ și crestere/; proiectele și livrabilele se scriu cu proiect.js.`;

// { text } se tipărește ca atare; orice altceva, ca JSON. `cod` e codul de ieșire.
function main(argv) {
  const iLoc = argv.indexOf('--loc');
  const loc = path.resolve(iLoc >= 0 ? argv.splice(iLoc, 2)[1] : process.cwd());
  const iProp = argv.indexOf('--propunere');
  const propunere = iProp >= 0 ? argv.splice(iProp, 2)[1] : null;
  switch (argv[0]) {
    case 'harta': return { text: m.hartaOrganizatiei(loc) || 'Locul nu are încă procese sau proiecte.\n', cod: 0 };
    case 'verifica': {
      // diagrama, partea a doua: copia procesului dintr-o propunere, citită peste loc, doar procesele ei
      if (propunere) {
        const probleme = require('./nucleu/propuneri').verificaDir(loc, propunere);
        return { text: probleme.length ? `${probleme.join('\n')}\n` : 'Nicio problemă.\n', cod: probleme.length ? 1 : 0, probleme };
      }
      // Pe calculatorul gazdei se spune și ce unelte din unelte_permise nu are (§8, schimbarea gazdei).
      const gazda = require('./nucleu/gazda');
      const { omulDeAici } = require('./nucleu/om');
      const { ALE_PROGRAMULUI } = require('./adaptoare/claude/actiuni');
      const probleme = [...m.verifica(loc), ...gazda.unelteLipsa(loc, { om: omulDeAici(loc).om, program: ALE_PROGRAMULUI }).map(gazda.text)];
      // §7, tranșa A: ce nu rulează la un proces din alt sistem de lucru se spune, fără să fie eroare
      const avertismente = m.avertismente(loc);
      const av = avertismente.length ? `${avertismente.map((x) => `Avertisment: ${x}`).join('\n')}\n` : '';
      return { text: `${probleme.length ? `${probleme.join('\n')}\n` : 'Nicio problemă.\n'}${av}`, cod: probleme.length ? 1 : 0, probleme, avertismente };
    }
    case 'procese': return { json: m.procese(loc), cod: 0 };
    case 'proiecte': return { json: m.proiecte(loc), cod: 0 };
    case 'responsabil': {
      const r = require('./nucleu/responsabil');
      if (argv[1] && !r.element(argv[1])) throw Object.assign(new Error(`„${argv[1]}” nu e un element: proces:<id>, activitate:<proces>/<id>, subproces:<proces>/<id>, caz:<id>, macroproces:<id>, strategie:<id>, proiect:<id>, livrabil:<proiect>/<id>, rol:<id> sau organizatie.`), { cod: 'validare' });
      return { json: r.cine(loc, argv[1]), cod: 0 };
    }
    default: return null;
  }
}

if (require.main === module) {
  try {
    const r = main(process.argv.slice(2));
    if (r === null) { console.log(AJUTOR); process.exit(process.argv[2] && process.argv[2] !== 'ajutor' ? 1 : 0); }
    process.stdout.write(r.json ? `${JSON.stringify(r.json, null, 2)}\n` : r.text);
    process.exitCode = r.cod;
  } catch (e) {
    console.log(JSON.stringify({ eroare: e.cod || 'eroare', mesaj: e.message }, null, 2));
    process.exit(1);
  }
}

module.exports = { main };
