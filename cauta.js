#!/usr/bin/env node
'use strict';
// Regăsirea în memoria unui loc (§9, S7): „ce am hotărât despre X?”. Caută în fișiere, fără diacritice,
// în ordinea: regulament, decizii, caiete, standarde, cunoaștere, stare, jurnal, conversații.
// Folosire: node cauta.js "<întrebarea>" [--loc <cale>] [--max <n>]   (implicit: folderul curent)

const path = require('path');
const { cauta } = require('./nucleu/memorie');

function main(argv) {
  const ia = (n) => { const i = argv.indexOf(n); return i < 0 ? null : argv.splice(i, 2)[1]; };
  const loc = path.resolve(ia('--loc') || process.cwd());
  const max = Number(ia('--max')) || 25;
  const intrebare = argv.join(' ').trim();
  if (!intrebare) throw new Error('Folosire: node cauta.js "<întrebarea>" [--loc <cale>]');
  const { termeni, rezultate } = cauta(loc, intrebare, { max });
  if (!rezultate.length) return console.log(`Nimic în memorie pentru: ${termeni.join(', ') || '(niciun cuvânt de căutat)'}. Căutat în regulament, decizii, caiete, standarde, cunoaștere, stare, jurnal și conversații.`);
  for (const r of rezultate) {
    console.log(`[${r.zona}] ${r.fisier}${r.data ? ` (${r.data})` : ''}`);
    for (const x of r.randuri) console.log(`  ${x.rand}: ${x.text}`);
  }
}

try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(1); }
