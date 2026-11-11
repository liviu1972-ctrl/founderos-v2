#!/usr/bin/env node
'use strict';
// Sarcinile unui loc, din linia de comandă: așa lucrează modelul cu ele din chat.
// Folosire: node sarcini.js <comanda> [<id>] ['<json>'] [--loc <cale>]   (implicit: folderul curent)

const fs = require('fs');
const path = require('path');
const s = require('./nucleu/sarcini');
const { omulDeAici } = require('./nucleu/om');
const { locPersonal } = require('./nucleu/locuri');
const { frontmatter } = require('./nucleu/yaml');

// Un rol personal (§7) scrie în sarcina firmei cu referința tehnică `asistent:<om>` și semnează cu `semneaza` din fișă.
function cine(loc, de, om) {
  const m = /^(?:rol:personal-([a-z0-9-]+)|asistent:([a-z0-9-]+))$/.exec(de);
  if (!m) return { de };
  const functie = m[1] || 'asistent';
  const fisa = path.join(locPersonal(loc), 'roluri', `personal-${functie}`, 'fisa.md');
  const date = fs.existsSync(fisa) ? frontmatter(fs.readFileSync(fisa, 'utf8')).date : {};
  return { de: functie === 'asistent' ? `asistent:${m[2] || om}` : de, semnatura: date.semneaza || date.personaj || null };
}

const AJUTOR = `Sarcinile locului founderOS. Răspunsul e JSON.

  lista                              sarcinile deschise (cu --toate, și cele închise)
  arata <id>                         o sarcină întreagă
  creeaza '<json>'                   { titlu, responsabil, proiect?, descriere?, pasi?: [text], termen?, solicitant?, creare? }
  modifica <id> '<json>'             { versiune, <câmp>: <valoare>, ... }   de ex. stare, termen, responsabil
  pas <id> '<json>'                  { versiune, text, executant? }   pas nou; cu „pas” (id-ul lui): { versiune, pas, text? } îl corectează, { versiune, pas, sterge: true } îl scoate
  bifeaza <id> '<json>'              { versiune, pas, gata?: true }
  comenteaza <id> '<json>'           { text, mentiuni?: ["om:x"] }
  contribuie <id> '<json>'           { rezumat, stare?: gata|partiala|blocata, pas? }
  incheie <id> '<json>'              { versiune, rezultat: reusita|nereusita|anulata, explicatie }   explicația e obligatorie, în afară de reușită

O sarcină închisă se redeschide cu modifica și o stare deschisă (de_facut, in_lucru). Starea „asteapta” cere și „motiv”.

Cine scrie: "de" în JSON („om:<id>” sau „rol:<id>”, și pentru rolurile personale: „rol:personal-asistent”); implicit, omul de la calculator.
„versiune” e cea citită: dacă sarcina s-a schimbat între timp, comanda refuză și arată sarcina actuală.
„creare” e o cheie a cererii: aceeași cheie, reluată, întoarce aceeași sarcină, nu una nouă.`;

function main(argv) {
  const iLoc = argv.indexOf('--loc');
  const loc = path.resolve(iLoc >= 0 ? argv.splice(iLoc, 2)[1] : process.cwd());
  const toateFlag = argv.includes('--toate');
  const [cmd, ...rest] = argv.filter((a) => a !== '--toate');
  const json = rest.length && /^\s*\{/.test(rest[rest.length - 1]) ? JSON.parse(rest.pop()) : {};
  const id = rest[0];
  const { om } = omulDeAici(loc);
  const A = { ...cine(loc, json.de || `om:${om}`, om), client: process.env.CLAUDECODE ? 'claude' : 'chat', sesiune: json.sesiune || null, rol: json.rol || null };
  for (const k of ['de', 'sesiune', 'rol']) delete json[k];

  switch (cmd) {
    case 'lista': {
      const lista = s.toate(loc)
        .filter((x) => toateFlag || !['incheiata', 'anulata'].includes(x.stare))
        .filter((x) => !x.cos)
        .map((x) => ({ id: x.id, titlu: x.titlu, proiect: x.proiect, stare: x.stare, responsabil: x.responsabil, termen: x.termen, versiune: x.versiune }));
      // un fișier de sarcină care nu se poate citi se spune, nu se sare în tăcere
      const stricate = s.ilizibile(loc);
      return stricate.length ? { sarcini: lista, ilizibile: stricate } : lista;
    }
    case 'arata': return s.gaseste(loc, id);
    case 'creeaza': return s.creeaza(loc, json, A);
    case 'modifica': return s.modifica(loc, id, json, A);
    case 'pas': return json.pas ? s.schimbaPas(loc, id, json, A) : s.adaugaPas(loc, id, json, A);
    case 'bifeaza': return s.bifeaza(loc, id, json, A);
    case 'comenteaza': return s.comenteaza(loc, id, json, A);
    case 'contribuie': return s.contribuie(loc, id, json, A);
    case 'incheie': return s.incheie(loc, id, json, A);
    default: return null;
  }
}

if (require.main === module) {
  try {
    const r = main(process.argv.slice(2));
    if (r === null) { console.log(AJUTOR); process.exit(process.argv[2] && process.argv[2] !== 'ajutor' ? 1 : 0); }
    console.log(JSON.stringify(r, null, 2));
  } catch (e) {
    console.log(JSON.stringify({ eroare: e.cod || 'eroare', mesaj: e.message, ...(e.sarcina ? { sarcina: e.sarcina } : {}) }, null, 2));
    process.exit(1);
  }
}

module.exports = { main };
