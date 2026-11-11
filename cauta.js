#!/usr/bin/env node
'use strict';
// Regăsirea în memoria unui loc (§9, S7): „ce am hotărât despre X?”. Caută în fișiere, fără diacritice,
// în ordinea: regulament, decizii, lecții, caiete, standarde, model, Jurnalul Operațional, cunoaștere, stare,
// notele sesiunilor, conversații. Taskurile și cazurile nu se caută aici: se citesc cu `task.js` și `caz.js`.
// O decizie înlocuită sau retrasă iese după cele valabile, cu eticheta ei.
// Zonele, pentru --zona: regula, decizie, lectie, caiet, standard, model, jurnal, cunoastere, stare, sesiune, conversatie.
// Folosire: node cauta.js "<întrebarea>" [--loc <cale>] [--max <n>] [--zona <zona>]   (implicit: folderul curent)

const path = require('path');
const { cauta } = require('./nucleu/memorie');

const eticheta = (r) => (!r.stare ? r.zona : r.stare.fel === 'retrasa' ? `${r.zona}, retrasă` : `${r.zona}, înlocuită${r.stare.de ? ` de ${r.stare.de}` : ''}`);

function main(argv) {
  const ia = (n) => { const i = argv.indexOf(n); return i < 0 ? null : argv.splice(i, 2)[1]; };
  const loc = path.resolve(ia('--loc') || process.cwd());
  const max = Number(ia('--max')) || 30;
  const zona = ia('--zona');
  const intrebare = argv.join(' ').trim();
  if (!intrebare) throw new Error('Folosire: node cauta.js "<întrebarea>" [--loc <cale>] [--max <n>] [--zona <zona>]');
  const { termeni, rezultate, ramase } = cauta(loc, intrebare, { max, zona });
  if (!rezultate.length) return console.log(`Nimic în memorie pentru: ${termeni.join(', ') || '(niciun cuvânt de căutat)'}. Căutat în regulament, decizii, lecții, caiete, standarde, model, Jurnalul Operațional, cunoaștere, stare, notele sesiunilor și conversații.`);
  for (const r of rezultate) {
    // o notă care are doar o parte din cuvintele întrebării se spune ca atare (în v1, parțialele erau marcate)
    console.log(`[${eticheta(r)}] ${r.fisier}${r.data ? ` (${r.data})` : ''}${r.cuvinte < r.din ? ` (${r.cuvinte} din ${r.din} cuvinte)` : ''}`);
    for (const x of r.randuri) console.log(`  ${x.rand}: ${x.text}`);
  }
  const rest = Object.entries(ramase);
  if (rest.length) console.log(`Au mai rămas: ${rest.map(([z, n]) => `${z} ${n}`).join(', ')}. Le vezi cu --zona <zona>.`);
}

try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(1); }
