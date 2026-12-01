#!/usr/bin/env node
'use strict';
// Contractul pentru interfețe, din linia de comandă: instantaneul unui loc și operațiile prin care scrie o interfață.
// Forma datelor e în contract/founderos.d.ts; regulile, în contract/README.md. Biblioteca: nucleu/contract.js.
// Folosire: node contract.js <comanda> [<operatie>] ['<json>'] [--loc <cale>]   (implicit: folderul curent)

const path = require('path');
const c = require('./nucleu/contract');
const { jsonDin, FORMA } = require('./nucleu/intrare');

const AJUTOR = `Contractul founderOS pentru interfețe (versiunea ${c.VERSIUNE}). Răspunsul e JSON.

  instantaneu                        locul întreg, ca arbore de elemente: tot ce citește o interfață
                                     intră elementele deschise și cele închise în ultimele ${c.ZILE_INCHISE} de zile;
                                     cu --inchise <zile>, alt număr de zile; cu --tot, toate
  operatii                           lista operațiilor, cu câte un rând de descriere și câmpurile intrării
  operatie <nume> '<json>'           execută o operație din listă, de exemplu: operatie task.bifeaza '{\\"id\\": \\"t-…\\", \\"versiune\\": 3, \\"pas\\": \\"p…\\"}'
  versiune                           versiunea contractului
  gesturi [--tabel]                  1.16: lista felurilor de lucru pregătit, cu gesturile lor; cu --tabel, tabelul
                                     din specificație (Markdown)

O interfață nu scrie fișiere: scrie doar prin operațiile din listă, aceleași pe care le folosește sesiunea din chat
(task.js, caz.js, proiect.js, jurnal.js). Modelul organizației (macroprocese, procese, activități, roluri) nu are
operații de scriere: îl schimbă oamenii, din chat.

Răspunsul unei operații: { element, atinse, sterse } (elementul cerut, celelalte elemente schimbate, cheile celor dispărute)
sau { eroare: { cod, mesaj, camp, actual } }, cu codul validare, conflict, interzis, inexistent sau indisponibil.
La conflict (versiunea trimisă nu mai e cea de acum), „actual” e elementul așa cum e acum.

${FORMA}
Cine scrie: "de" în JSON („om:<id>” sau „rol:<id>”, și pentru rolurile personale: „rol:personal-asistent”); implicit, omul de la calculator.`;

const eroare = (mesaj, camp) => ({ eroare: { cod: 'validare', mesaj, camp, actual: null } });

function main(argv) {
  const iLoc = argv.indexOf('--loc');
  const loc = path.resolve(iLoc >= 0 ? argv.splice(iLoc, 2)[1] : process.cwd());
  const iInchise = argv.indexOf('--inchise');
  const inchise = iInchise >= 0 ? Number(argv.splice(iInchise, 2)[1]) : undefined;
  const tot = argv.includes('--tot');
  const tabel = argv.includes('--tabel');
  const [cmd, ...rest] = argv.filter((a) => a !== '--tot' && a !== '--tabel');

  switch (cmd) {
    case 'versiune': return { contract: c.VERSIUNE };
    // 1.16: lista lucrului pregătit (nucleu/pregatite.js); cu --tabel, textul tabelului, nu JSON
    case 'gesturi': return tabel ? { text: require('./nucleu/pregatite').tabel() } : { contract: c.VERSIUNE, feluri: require('./nucleu/pregatite').publica() };
    case 'operatii': return c.operatii();
    case 'instantaneu':
      if (iInchise >= 0 && !(Number.isFinite(inchise) && inchise >= 0)) return eroare('„--inchise” cere un număr de zile, de la 0 în sus.', 'inchise');
      return c.instantaneu(loc, { tot, inchise });
    case 'operatie': {
      const [nume] = rest;
      if (!nume) return eroare('Spune operația: operatie <nume> \'<json>\'. Lista: contract.js operatii.', 'operatie');
      let json;
      try { json = jsonDin(rest.slice(1)); } catch (e) { return eroare(e.message, null); }
      if (json === null || typeof json !== 'object' || Array.isArray(json)) return eroare('Intrarea unei operații e un obiect JSON.', null);
      const { A, intrare } = c.cine(loc, json);
      return c.executa(loc, nume, intrare, A);
    }
    default: return null;
  }
}

if (require.main === module) {
  let r;
  try { r = main(process.argv.slice(2)); } catch (e) { r = c.eroarea(process.cwd(), '', e); }
  if (r === null) { console.log(AJUTOR); process.exit(process.argv[2] && process.argv[2] !== 'ajutor' ? 1 : 0); }
  if (r && Object.keys(r).length === 1 && typeof r.text === 'string') { console.log(r.text); process.exit(0); }
  console.log(JSON.stringify(r, null, 2));
  process.exitCode = r && r.eroare ? 1 : 0;
}

module.exports = { main };
