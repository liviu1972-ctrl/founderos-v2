#!/usr/bin/env node
'use strict';
// Sertarele unui rol (§9; docs/memoria-agentilor.md §6 „Dimineața”): fișa, „pe de rost”, cuprinsul temelor, notele
// zilei, cuprinsul bibliotecii și semnele, ce e „de reverificat” și, când treaba ține de ceva, contextul treburii și
// standardul, într-un singur text; la un proces, și activitățile procesului de care răspunde rolul.
// Contextul treburii (29 nov.): programul urcă singur de la elementul dat. Un task urcă la livrabil, proiect și strategia
// proiectului (în locul personal, „aria vieții”), sau la caz și proces; un livrabil, la proiect și strategie.
// Responsabilul discuției le deschide cu o singură comandă, după ce a fost ales din hărți.
// Folosire: node rol.js <id sau personaj> [--task <id> | --livrabil <proiect>/<id> | --proces <proces> | --proiect <proiect>] [--loc <cale>]
//           (implicit: folderul curent)

const path = require('path');
const { sertare } = require('./nucleu/memorie');
const { locPersonal } = require('./nucleu/structura');

const FOLOSIRE = 'Folosire: node rol.js <id sau personaj> [--task <id> | --livrabil <proiect>/<id> | --proces <proces> | --proiect <proiect>] [--loc <cale>]';

function main(argv) {
  const ia = (n) => { const i = argv.indexOf(n); return i < 0 ? null : argv.splice(i, 2)[1]; };
  const loc = path.resolve(ia('--loc') || process.cwd());
  const proces = ia('--proces');
  const proiect = ia('--proiect');
  const task = ia('--task');
  const livrabil = ia('--livrabil');
  const cine = argv.join(' ').trim();
  if (!cine) throw new Error(FOLOSIRE);
  if ([proces, proiect, task, livrabil].filter(Boolean).length > 1) throw new Error(`O treabă se dă cu un singur element: taskul, livrabilul, procesul sau proiectul. ${FOLOSIRE}`);
  if (livrabil && !/^[^/]+\/[^/]+$/.test(livrabil)) throw new Error(`Livrabilul se dă „<proiect>/<id>”. ${FOLOSIRE}`);
  const r = sertare(loc, cine, { proces, proiect, task, livrabil, personal: locPersonal(loc) });
  if (!r) throw new Error(`Nu găsesc rolul „${cine}”. Lista rolurilor e în roluri/harta.md.`);
  process.stdout.write(r.text);
}

try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(1); }
