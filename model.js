#!/usr/bin/env node
'use strict';
// Modelul organizației, din linia de comandă: harta, verificarea și listele de procese și de proiecte. Doar citire.
// Folosire: node model.js <comanda> [--loc <cale>]   (implicit: folderul curent)

const path = require('path');
const m = require('./nucleu/model');

const AJUTOR = `Modelul organizației founderOS: Sistemul Operațional și Sistemul de Creștere. Doar citire.

  harta                              harta organizației, ca text: procesele active pe macroprocese, proiectele pe strategii
  verifica                           ce ar face programul să greșească (activitate lipsă, rol fără fișă, declanșator necitit, id greșit);
                                     câte un rând pe problemă; iese cu cod 1 dacă există vreuna; apoi, „De lămurit”: obiectele
                                     numite și nescrise, stările necunoscute, predările între roluri fără criteriu, dublurile,
                                     promisiunea lipsă (nu schimbă codul de ieșire)
  verifica --propunere <folder>      la fel, pe copia procesului dintr-o propunere făcută din aplicație (doar procesele ei)
  procese                            procesele, ca JSON
  obiecte                            obiectele organizației (operational/obiecte/), ca JSON, cu responsabilul socotit și
                                     activitățile care le fac (fac) și le primesc (primesc)
  obiect <id>                        un obiect, la fel
  promisiune                         promisiunea de valoare (promisiune.md), ca JSON; null când lipsește
  proiecte                           proiectele, ca JSON (un proiect cu livrabilele lui: proiect.js arata <id>)
  responsabil [<element>]            cine răspunde de element, cu urcare (metodologia, §9), și cine vede de deasupra, ca JSON;
                                     <element>: proces:<id>, activitate:<proces>/<id>, subproces:<proces>/<id>, caz:<id>,
                                     macroproces:<id>, strategie:<id>, proiect:<id>, livrabil:<proiect>/<id>, rol:<id>, obiect:<id>;
                                     fără el, organizația

Modelul îl schimbă oamenii, în fișierele din operational/ și crestere/ (și promisiune.md); proiectele și livrabilele se
scriu cu proiect.js. Forma obiectelor și a promisiunii e în cunoastere/formate.md.`;

// { text } se tipărește ca atare; orice altceva, ca JSON. `cod` e codul de ieșire.
function main(argv) {
  const loc = require('./nucleu/structura').loculComenzii(argv);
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
      // metodologia 1.4: golurile din obiecte, predări și promisiune, „de lămurit”: se spun, nu schimbă codul de ieșire
      // și gazda (10 dec., §8): un proces ale cărui activități autonome țin de roluri cu gazde diferite, fără om scris pe el
      const deLamurit = [...require('./nucleu/obiecte').deLamurit(loc), ...m.gazdeDeLamurit(loc)];
      const dl = deLamurit.map((g) => `De lămurit (${g.element}): ${g.intrebare}\n`).join('');
      // ceasul în cloud (§8a punctul 7): unde va rula fiecare activitate autonomă; în text doar când locul are ceasul
      // în cloud pornit, ca la un loc fără el să nu se schimbe nimic
      const ceas = require('./nucleu/ceas');
      const unde = ceas.undeRuleazaActivitatile(loc);
      // Într-o organizație (10 dec.; §8, „Gazda și conturile”): ce cere calculator rulează pe calculatorul administratorului
      // agenților, și în contul comun, și în contul organizației (`cont_agenti`); cu contul organizației, se spune și el.
      const datele = require('./nucleu/structura').dateLoc(loc);
      const admin = String(datele.admin_agenti || '') || 'administratorul agenților';
      const contOrg = ceas.contulAgentilor(loc);
      // același rând ca ceasul: și `gazda: <om>`, întreg pe calculatorul lui (raportul 146b, 9)
      const cuCloud = ceas.ceasInCloud(loc) || !!contOrg;
      const ud = (contOrg ? `Contul organizației: ${contOrg}: programările din cloud se fac în el și emailurile rolurilor pleacă de acolo; de el răspunde ${admin}.\n` : '')
        // gazda altui om (pe proces sau pe agent, 10 dec.) se spune și fără ceasul în cloud: rulează pe alt calculator
        + (cuCloud ? unde : unde.filter((x) => x.gazda)).map((x) => `Unde rulează: ${x.cale}: ${ceas.undeRuleazaText(loc, x)}\n`).join('');
      return { text: `${probleme.length ? `${probleme.join('\n')}\n` : 'Nicio problemă.\n'}${av}${dl}${ud}`, cod: probleme.length ? 1 : 0, probleme, avertismente, deLamurit, unde };
    }
    case 'procese': return { json: m.procese(loc), cod: 0 };
    // metodologia 1.4, §3a: obiectele, cu responsabilul socotit și activitățile care le fac și le primesc
    case 'obiecte': {
      const o = require('./nucleu/obiecte');
      const F = o.folosiri(loc);
      return { json: o.obiecte(loc).map((x) => ({ ...x, responsabil: o.responsabil(loc, x.id).om, ...F.get(x.id) })), cod: 0 };
    }
    case 'obiect': {
      const o = require('./nucleu/obiecte');
      const x = o.obiect(loc, argv[1]);
      return { json: { ...x, responsabil: o.responsabil(loc, x.id).om, ...o.folosiri(loc).get(x.id) }, cod: 0 };
    }
    // metodologia 1.4, §3: promisiunea de valoare a organizației, sau null
    case 'promisiune': return { json: require('./nucleu/obiecte').promisiune(loc), cod: 0 };
    case 'proiecte': return { json: m.proiecte(loc), cod: 0 };
    case 'responsabil': {
      const r = require('./nucleu/responsabil');
      if (argv[1] && !r.element(argv[1])) throw Object.assign(new Error(`„${argv[1]}” nu e un element: proces:<id>, activitate:<proces>/<id>, subproces:<proces>/<id>, caz:<id>, macroproces:<id>, strategie:<id>, proiect:<id>, livrabil:<proiect>/<id>, rol:<id>, obiect:<id> sau organizatie.`), { cod: 'validare' });
      return { json: r.cine(loc, argv[1]), cod: 0 };
    }
    default: return null;
  }
}

if (require.main === module) {
  try {
    const r = main(process.argv.slice(2));
    if (r === null) { console.log(AJUTOR); process.exit(process.argv[2] && process.argv[2] !== 'ajutor' ? 1 : 0); }
    // `json: null` (promisiunea lipsă) se scrie ca JSON
    process.stdout.write(r.json !== undefined ? `${JSON.stringify(r.json, null, 2)}\n` : r.text);
    process.exitCode = r.cod;
  } catch (e) {
    console.log(JSON.stringify({ eroare: e.cod || 'eroare', mesaj: e.message }, null, 2));
    process.exit(1);
  }
}

module.exports = { main };
