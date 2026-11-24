#!/usr/bin/env node
'use strict';
// Regăsirea în memoria unui loc (§9, S7): „ce am hotărât despre X?”. Caută în fișiere, fără diacritice,
// în ordinea: regulament, decizii, lecții, caiete, standarde, model, Jurnalul Operațional, cunoașterea locului (cu notele
// zilei), ce știu rolurile despre loc, meseria rolurilor, cuprinsurile bibliotecilor, stare, notele sesiunilor,
// conversații. Taskurile și cazurile nu se caută aici: se citesc cu `task.js` și `caz.js`.
// O decizie înlocuită sau retrasă iese după cele valabile, cu eticheta ei. Altundeva, ce e retras (o pagină, o notă) nu
// se arată, ci se numără; `--toate` le arată, cu semnul lor. O pagină cu termenul de verificare trecut e „veche”.
// O notă găsită își arată data, sursa și proveniența.
// Zonele, pentru --zona: regula, decizie, lectie, caiet, standard, model, jurnal, cunoastere, despre-loc, meserie,
// biblioteca, stare, sesiune, conversatie.
// Folosire: node cauta.js "<întrebarea>" [--loc <cale>] [--max <n>] [--zona <zona>] [--toate]   (implicit: folderul curent)

const path = require('path');
const { cauta } = require('./nucleu/memorie');

const FOLOSIRE = 'Folosire: node cauta.js "<întrebarea>" [--loc <cale>] [--max <n>] [--zona <zona>] [--toate]';

function eticheta(r) {
  const semne = [r.zona];
  if (r.stare && r.stare.fel === 'retrasa') semne.push(r.zona === 'decizie' ? 'retrasă' : 'retras');
  else if (r.stare) semne.push(`înlocuită${r.stare.de ? ` de ${r.stare.de}` : ''}`);
  if (r.veche) semne.push('veche: verificarea a trecut de termen');
  return semne.join(', ');
}

function rand(x) {
  if (!x.nota) return `  ${x.rand}: ${x.text}`;
  const semne = [x.nota.retrasa && 'retrasă', x.nota.deReverificat && 'de reverificat'].filter(Boolean);
  return `  ${x.rand}: ${x.nota.data} · ${x.nota.sursa} · ${x.nota.provenienta}: ${x.text}${semne.length ? ` (${semne.join(', ')})` : ''}`;
}

const retraseText = (n) => (n === 1 ? 'una retrasă' : `${n} retrase`);

function main(argv) {
  const ia = (n) => { const i = argv.indexOf(n); return i < 0 ? null : argv.splice(i, 2)[1]; };
  const steag = (n) => { const i = argv.indexOf(n); if (i < 0) return false; argv.splice(i, 1); return true; };
  const loc = path.resolve(ia('--loc') || process.cwd());
  const max = Number(ia('--max')) || 30;
  const zona = ia('--zona');
  const toate = steag('--toate');
  const intrebare = argv.join(' ').trim();
  if (!intrebare) throw new Error(FOLOSIRE);
  const { termeni, rezultate, ramase, retrase } = cauta(loc, intrebare, { max, zona, toate });
  if (!rezultate.length) {
    const doar = retrase ? ` Doar ${retraseText(retrase)}; le vezi cu --toate.` : '';
    return console.log(`Nimic în memorie pentru: ${termeni.join(', ') || '(niciun cuvânt de căutat)'}.${doar} Căutat în regulament, decizii, lecții, caiete, standarde, model, Jurnalul Operațional, cunoașterea locului, ce știu rolurile, cuprinsurile bibliotecilor, stare, notele sesiunilor și conversații.`);
  }
  for (const r of rezultate) {
    // o notă care are doar o parte din cuvintele întrebării se spune ca atare (în v1, parțialele erau marcate)
    console.log(`[${eticheta(r)}] ${r.fisier}${r.data ? ` (${r.data})` : ''}${r.cuvinte < r.din ? ` (${r.cuvinte} din ${r.din} cuvinte)` : ''}`);
    for (const x of r.randuri) console.log(rand(x));
  }
  const rest = Object.entries(ramase);
  if (rest.length) console.log(`Au mai rămas: ${rest.map(([z, n]) => `${z} ${n}`).join(', ')}. Le vezi cu --zona <zona>.`);
  if (retrase) console.log(`Și ${retraseText(retrase)}; le vezi cu --toate.`);
}

try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(1); }
