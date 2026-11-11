#!/usr/bin/env node
'use strict';
// Sertarele unui rol (§9): fișa, caietul întreg și, cu --proiect, standardul proiectului, într-un singur text.
// Responsabilul discuției le deschide cu o singură comandă, după ce a fost ales din hartă.
// Folosire: node rol.js <id sau personaj> [--proiect <proiect>] [--loc <cale>]   (implicit: folderul curent)

const path = require('path');
const { sertare } = require('./nucleu/memorie');
const { locPersonal } = require('./nucleu/locuri');

function main(argv) {
  const ia = (n) => { const i = argv.indexOf(n); return i < 0 ? null : argv.splice(i, 2)[1]; };
  const loc = path.resolve(ia('--loc') || process.cwd());
  const proiect = ia('--proiect');
  const cine = argv.join(' ').trim();
  if (!cine) throw new Error('Folosire: node rol.js <id sau personaj> [--proiect <proiect>] [--loc <cale>]');
  const r = sertare(loc, cine, { proiect, personal: locPersonal(loc) });
  if (!r) throw new Error(`Nu găsesc rolul „${cine}”. Lista rolurilor e în roluri/harta.md.`);
  process.stdout.write(r.text);
}

try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(1); }
