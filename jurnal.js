#!/usr/bin/env node
'use strict';
// Jurnalul Operațional al unui loc, din linia de comandă: observațiile din execuție și ce a ieșit din ele.
// Folosire: node jurnal.js <comanda> [<id>] ['<json>'] [--loc <cale>]   (implicit: folderul curent)

const path = require('path');
const j = require('./nucleu/jurnal');
const { omulDeAici } = require('./nucleu/om');

// Un rol personal scrie în organizație cu referința tehnică `asistent:<om>`, ca la taskuri.
function cine(de, om) {
  const m = /^(?:rol:personal-asistent|asistent:([a-z0-9-]+))$/.exec(de);
  return m ? `asistent:${m[1] || om}` : de;
}

const AJUTOR = `Jurnalul Operațional al locului founderOS. Răspunsul e JSON.

  adauga '<json>'                    { text, fel?: problema|blocaj|neconformitate|oportunitate, despre?, subiect? }
  lista                              observațiile noi și analizate (cu --toate, și cele închise)
  analizeaza <id>                    observația a fost citită și cântărită: din „noua” devine „analizata”
  inchide <id> '<json>'              { urmare: ajustare|task|proiect|strategie|nimic, legatura? }

Aici se scrie ce s-a văzut în execuție și ar cere o schimbare: o problemă, un blocaj, o neconformitate, o oportunitate.
Procesele, activitățile și proiectele le schimbă oamenii; observația e felul în care un rol le spune ce a văzut.
„despre” e „proces:<id>”, „activitate:<proces>/<id>”, „caz:<id>”, „proiect:<id>” sau „livrabil:<proiect>/<id>”.
„subiect” dă numele observației (<zi>-<subiect>); fără el, se ia din primele cuvinte ale textului.
„urmare” spune ce a ieșit din observație; „legatura” e id-ul taskului sau al proiectului născut din ea.

Cine scrie: "de" în JSON („om:<id>” sau „rol:<id>”, și pentru rolurile personale: „rol:personal-asistent”); implicit, omul de la calculator.`;

function main(argv) {
  const iLoc = argv.indexOf('--loc');
  const loc = path.resolve(iLoc >= 0 ? argv.splice(iLoc, 2)[1] : process.cwd());
  const toateFlag = argv.includes('--toate');
  const [cmd, ...rest] = argv.filter((a) => a !== '--toate');
  const json = rest.length && /^\s*\{/.test(rest[rest.length - 1]) ? JSON.parse(rest.pop()) : {};
  const id = rest[0];
  const { om } = omulDeAici(loc);
  const A = { de: cine(json.de || `om:${om}`, om) };
  for (const k of ['de', 'sesiune', 'rol']) delete json[k];

  switch (cmd) {
    case 'adauga': return j.adauga(loc, json, A);
    case 'lista': {
      const lista = j.lista(loc, toateFlag ? {} : { stare: j.STARI_DESCHISE });
      // un fișier din jurnal care nu se poate citi se spune, nu se sare în tăcere
      const stricate = j.ilizibile(loc);
      return stricate.length ? { observatii: lista, ilizibile: stricate } : lista;
    }
    case 'analizeaza': return j.analizeaza(loc, id, A);
    case 'inchide': return j.inchide(loc, id, json, A);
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
