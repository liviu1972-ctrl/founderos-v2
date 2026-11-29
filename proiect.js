#!/usr/bin/env node
'use strict';
// Proiectele și livrabilele unui loc (Sistemul de Creștere), din linia de comandă: așa lucrează modelul cu ele din chat.
// Folosire: node proiect.js <comanda> [<id>] ['<json>'] [--loc <cale>]   (implicit: folderul curent)

const path = require('path');
const { jsonDin, FORMA } = require('./nucleu/intrare');
const p = require('./nucleu/proiecte');
const model = require('./nucleu/model');
const { omulDeAici } = require('./nucleu/om');

// Un rol personal scrie în organizație cu referința tehnică `asistent:<om>`, ca la taskuri.
function cine(de, om) {
  const m = /^(?:rol:personal-asistent|asistent:([a-z0-9-]+))$/.exec(de);
  return m ? `asistent:${m[1] || om}` : de;
}

const AJUTOR = `Proiectele locului founderOS (Sistemul de Creștere). Răspunsul e JSON.

  lista                              proiectele propuse și active, cu livrabilele deschise numărate (cu --toate, și cele închise)
  arata <id>                         un proiect întreg, cu livrabilele lui
  creeaza '<json>'                   { titlu, responsabil, id?, strategie?, divizie?, stare?: propus|activ, inceput?, conditii_finalizare?, etape?: [id], obiectiv? }
  modifica <id> '<json>'             { <câmp>: <valoare>, ... }   de ex. stare, responsabil, etape, obiectiv
  livrabil <proiect> '<json>'        livrabil nou: { titlu, id?, etapa?, responsabil?, termen?, criterii_acceptare?, pasi?: [text], text? }
  livrabil <proiect> <id> '<json>'   schimbă un livrabil: { <câmp>: <valoare>, ... }   de ex. stare, termen, responsabil, pasi
  strategii                          strategiile (în locul personal, ariile vieții), cu elementele lor
  strategie '<json>'                 strategie nouă: { titlu, id?, descriere?, directia?, de_ce?, obiectiv?, masura?, tinta?, orizont?, revizuire?, stare?, responsabil? }
  strategie <id> '<json>'            schimbă o strategie: { <câmp>: <valoare>, ... }; un text gol scoate câmpul

Fără „id”, id-ul iese din titlu („Implementarea CRM” devine implementarea-crm). Un id folosit deja e refuzat.
Stările proiectului: propus, activ, incheiat, oprit. Închiderea (incheiat sau oprit) cere „decizie”: textul hotărârii de
finalizare sau de oprire. Un proiect închis nu primește livrabile noi; se redeschide cu modifica și starea activ.
Stările livrabilului: de_facut, in_lucru, de_acceptat, acceptat, anulat. „etapa” e una dintre „etape” ale proiectului.
„responsabil” e „om:<id>” sau „rol:<id>”; datele sunt de forma AAAA-LL-ZZ. Fără responsabil, livrabilul e al responsabilului de proiect.
Strategia (metodologia 1.3, §7): direcția (ce face și ce nu face), „de ce” (presupunerile), obiectivul cu măsura, ținta și
orizontul (o dată), revizuirea (lunar, trimestrial, semestrial, anual) și starea (activa, pauza, incheiata).

${FORMA}
Cine scrie: "de" în JSON („om:<id>” sau „rol:<id>”, și pentru rolurile personale: „rol:personal-asistent”); implicit, omul de la calculator.`;

function main(argv) {
  const iLoc = argv.indexOf('--loc');
  const loc = path.resolve(iLoc >= 0 ? argv.splice(iLoc, 2)[1] : process.cwd());
  const toateFlag = argv.includes('--toate');
  const [cmd, ...rest] = argv.filter((a) => a !== '--toate');
  const json = jsonDin(rest);
  const [id, alDoilea] = rest;
  const { om } = omulDeAici(loc);
  const A = { de: cine(json.de || `om:${om}`, om) };
  for (const k of ['de', 'sesiune', 'rol']) delete json[k];

  switch (cmd) {
    case 'lista':
      return model.proiecte(loc)
        .filter((x) => toateFlag || model.STARI_PROIECT_DESCHISE.includes(x.stare))
        .map((x) => ({
          id: x.id, titlu: x.titlu, strategie: x.strategie, stare: x.stare, responsabil: x.responsabil,
          livrabileDeschise: model.livrabile(loc, x.id).filter((l) => model.STARI_LIVRABIL_DESCHISE.includes(l.stare)).length,
        }));
    case 'arata': return { ...model.proiect(loc, id), livrabile: model.livrabile(loc, id) };
    case 'creeaza': return p.creeazaProiect(loc, json, A);
    case 'modifica': return p.schimbaProiect(loc, id, json, A);
    case 'livrabil': return alDoilea ? p.schimbaLivrabil(loc, id, alDoilea, json, A) : p.creeazaLivrabil(loc, id, json, A);
    case 'strategii': return model.strategii(loc);
    // 29 nov.: elementele strategiei, din chat; fără id (primul argument e JSON-ul), strategie nouă
    case 'strategie': return id ? p.schimbaStrategie(loc, id, json, A) : p.creeazaStrategie(loc, json, A);
    default: return null;
  }
}

if (require.main === module) {
  try {
    const r = main(process.argv.slice(2));
    if (r === null) { console.log(AJUTOR); process.exit(process.argv[2] && process.argv[2] !== 'ajutor' ? 1 : 0); }
    console.log(JSON.stringify(r, null, 2));
  } catch (e) {
    console.log(JSON.stringify({ eroare: e.cod || 'eroare', mesaj: e.message }, null, 2));
    process.exit(1);
  }
}

module.exports = { main };
