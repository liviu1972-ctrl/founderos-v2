#!/usr/bin/env node
'use strict';
// Caracterele invizibile dintr-un fișier sau dintr-un text: le arată la vedere, cu locul lor. Doar citește: originalul
// nu se atinge. Din v1 (`tools/invizibile.js`), cu aceeași funcție (`nucleu/invizibile.js`).
// Folosire:
//   node invizibile.js <fișier>… [--json]
//   node invizibile.js --text "<textul>" [--json]     un text lipit (de exemplu un email citit prin conector)
// Fiecare caracter găsit apare ca ⟦U+200B⟧ în rândul lui (puncte de cod, nu text decodat).
// Coduri de ieșire: 0 curat, 1 s-au găsit caractere invizibile, 2 eroare (fișier ilizibil, argumente).

const path = require('path');
const inv = require('./nucleu/invizibile');

function main(argv, scrie = (s) => process.stdout.write(`${s}\n`), eroare = (s) => process.stderr.write(`${s}\n`)) {
  const json = argv.includes('--json');
  const args = argv.filter((a) => a !== '--json');
  const iText = args.indexOf('--text');
  const surse = [];
  if (iText >= 0) {
    if (args[iText + 1] === undefined) { eroare('invizibile: lipsește textul după --text'); return 2; }
    surse.push({ nume: 'textul dat', text: args[iText + 1] });
    args.splice(iText, 2);
  }
  for (const f of args) {
    const s = inv.scaneazaFisier(path.resolve(f));
    surse.push(s ? { nume: f, text: s.text, gasite: s.gasite } : { nume: f, eroare: true });
  }
  if (!surse.length) {
    eroare('invizibile: lipsește fișierul sau textul. Folosire: node invizibile.js <fișier>… | --text "<text>" [--json]');
    return 2;
  }
  let cod = 0;
  const iesire = [];
  for (const s of surse) {
    if (s.eroare) { eroare(`invizibile: ${s.nume}: nu se poate citi`); cod = 2; continue; }
    const gasite = s.gasite || inv.gaseste(s.text);
    iesire.push({ sursa: s.nume, gasite: gasite.map((g) => ({ rand: g.rand, col: g.col, cod: g.cod, categorie: g.categorie })) });
    if (!gasite.length) {
      if (!json) scrie(`${s.nume}: curat (niciun caracter invizibil).`);
      continue;
    }
    if (cod === 0) cod = 1;
    if (!json) {
      // după marcare, rândurile își păstrează numerotarea (marcajele nu conțin rând nou)
      const marcat = inv.marcheaza(s.text, gasite).split('\n');
      scrie(`${s.nume}: ${inv.rezumat(gasite, 20)}`);
      for (const r of [...new Set(gasite.map((g) => g.rand))]) scrie(`  ${r}: ${marcat[r - 1]}`);
    }
  }
  if (json) scrie(JSON.stringify(iesire, null, 2));
  return cod;
}

if (require.main === module) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { process.stderr.write(`invizibile: ${e.message}\n`); process.exitCode = 2; }
}

module.exports = { main };
