#!/usr/bin/env node
'use strict';
// Sertarele unui rol (§9; docs/memoria-agentilor.md §6 „Dimineața”): fișa, „pe de rost”, cuprinsul temelor, notele
// zilei, cuprinsul bibliotecii și semnele, ce e „de reverificat” și, cu --proces sau --proiect, standardul procesului
// sau al proiectului, într-un singur text; la --proces, și activitățile procesului de care răspunde rolul.
// Responsabilul discuției le deschide cu o singură comandă, după ce a fost ales din hărți.
// Folosire: node rol.js <id sau personaj> [--proces <proces> | --proiect <proiect>] [--loc <cale>]   (implicit: folderul curent)

const path = require('path');
const { sertare } = require('./nucleu/memorie');
const { locPersonal } = require('./nucleu/structura');

const FOLOSIRE = 'Folosire: node rol.js <id sau personaj> [--proces <proces> | --proiect <proiect>] [--loc <cale>]';

function main(argv) {
  const ia = (n) => { const i = argv.indexOf(n); return i < 0 ? null : argv.splice(i, 2)[1]; };
  const loc = path.resolve(ia('--loc') || process.cwd());
  const proces = ia('--proces');
  const proiect = ia('--proiect');
  const cine = argv.join(' ').trim();
  if (!cine) throw new Error(FOLOSIRE);
  if (proces && proiect) throw new Error(`O treabă ține de un proces sau de un proiect, nu de amândouă. ${FOLOSIRE}`);
  const r = sertare(loc, cine, { proces, proiect, personal: locPersonal(loc) });
  if (!r) throw new Error(`Nu găsesc rolul „${cine}”. Lista rolurilor e în roluri/harta.md.`);
  process.stdout.write(r.text);
}

try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(1); }
