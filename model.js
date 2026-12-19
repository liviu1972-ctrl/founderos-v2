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
                                     promisiunea lipsă, și unde ordinea fluxului (procese: din macroproces) nu se
                                     potrivește cu obiectele proceselor (nu schimbă codul de ieșire)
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
scriu cu proiect.js. Forma obiectelor și a promisiunii e în cunoastere/formate.md. Ordinea fluxului se scrie în
fișierul macroprocesului: procese: [atragere, ofertare, comanda], procesele lui, în ordinea în care trece clientul.`;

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
      // 13 dec.: și nepotrivirile dintre ordinea scrisă a fluxului și obiectele proceselor (`nucleu/flux.js`)
      // 19 dec.: și ce spun cazurile despre procese (procesul de scris din cazuri, cazurile lucrate în afara sistemului,
      // cele rămase pe o activitate scoasă)
      const deLamurit = [...require('./nucleu/obiecte').deLamurit(loc), ...require('./nucleu/flux').deLamurit(loc), ...m.goluriDinCazuri(loc)];
      const dl = deLamurit.map((g) => `De lămurit (${g.element}): ${g.intrebare}\n`).join('');
      // ceasul în cloud (§8a punctul 7): unde va rula fiecare activitate autonomă; în text doar când locul are ceasul
      // în cloud pornit, ca la un loc fără el să nu se schimbe nimic
      const ceas = require('./nucleu/ceas');
      const unde = ceas.undeRuleazaActivitatile(loc);
      // Într-o organizație (10 dec.; §8, „Gazda și conturile”): ce cere calculator rulează pe calculatorul gazdei
      // activității (administratorul agenților, dacă nu e scrisă alta), și în contul comun, și în contul organizației
      // (`cont_agenti`); cu contul organizației, se spune și el.
      const datele = require('./nucleu/structura').dateLoc(loc);
      const admin = String(datele.admin_agenti || '') || 'administratorul agenților';
      const contOrg = ceas.contulAgentilor(loc);
      // „în cloud” doar cu ceasul în cloud pornit: fără el, ceasul organizației bate pe calculatorul administratorului,
      // și cu `cont_agenti` scris (raportul 151b, 4)
      const cuCloud = ceas.ceasInCloud(loc);
      const ud = (contOrg ? `Contul organizației: ${contOrg}: în el se fac programările din cloud, iar pașii care rulează acolo își trimit emailurile din el; un pas care cere calculator folosește contul Claude al calculatorului care îl rulează. De el răspunde ${admin}.\n` : '')
        // ce cere calculator la altă gazdă decât administratorul se spune și fără ceasul în cloud: rulează pe alt calculator
        + (cuCloud ? unde : unde.filter((x) => x.gazda)).map((x) => `Unde rulează: ${x.cale}: ${ceas.undeRuleazaText(loc, x)}\n`).join('');
      // un pas cu calculator care are și unelte de cont, pe un calculator al cărui cont nu ține ceasul (151b, 1): se spune
      const amestecate = ceas.conturiAmestecate(loc);
      const am = amestecate.map((x) => `De lămurit (activitate:${x.proces}/${x.activitate}): cere calculator și are și unelte ale contului (${x.unelte.join(', ')}), deci rulează toată pe calculatorul lui ${x.om} și le folosește din contul Claude al lui ${x.om}, nu din cel care ține ceasul organizației (${x.cont}). Desparte-o în doi pași: cel de pe calculator face doar lucrul local, iar cel cu uneltele contului rulează pe ceasul organizației.\n`).join('');
      return { text: `${probleme.length ? `${probleme.join('\n')}\n` : 'Nicio problemă.\n'}${av}${dl}${am}${ud}`, cod: probleme.length ? 1 : 0, probleme, avertismente, deLamurit, unde, amestecate };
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
