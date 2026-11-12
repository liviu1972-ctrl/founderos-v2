'use strict';
// JSON-ul unei comenzi (task.js, caz.js, proiect.js, jurnal.js, contract.js), din trei locuri:
//  - din argument, între ghilimele simple. Forma care merge în Bash și în Windows PowerShell 5.1 e cu ghilimelele
//    interioare scrise \" ('{\"titlu\": \"X\"}'): PowerShell 5.1 le scoate pe cele simple („"”) când cheamă un program,
//    iar Bash le lasă pe cele cu \. Dacă textul nu e JSON, dar devine cu \" înlocuit prin ", se ia așa;
//  - dintr-un fișier: --json <fișier> (UTF-8), pentru texte lungi;
//  - de la intrarea standard: „-” (în Windows PowerShell 5.1, ce trece prin | pierde diacriticele; acolo, fișierul).
// Hotărârea arhitectului, 12 nov.: comenzile primesc JSON-ul și dintr-un fișier sau de la intrarea standard.

const fs = require('fs');

const FORMA = 'JSON-ul se dă între ghilimele simple, cu ghilimelele interioare scrise \\" (\'{\\"titlu\\": \\"X\\"}\'; merge în Bash și în PowerShell), dintr-un fișier (--json <fișier>) sau de la intrarea standard (-).';

function parseaza(text, unde) {
  const t = String(text).replace(/^﻿/, '');
  try { return JSON.parse(t); } catch (e) {
    if (t.includes('\\"')) { try { return JSON.parse(t.replace(/\\"/g, '"')); } catch { /* rămâne eroarea de mai jos */ } }
    throw Object.assign(new Error(`${unde} nu e JSON valid (${e.message}). ${FORMA}`), { cod: 'validare' });
  }
}

// Scoate din argv intrarea JSON (și `--json <fișier>`, `-`) și o întoarce; fără ea, {}. `pozitie`: unde stă JSON-ul
// când nu e ultimul argument (contract.js: „operatie <nume> '<json>'”).
function jsonDin(argv, { stdin = () => fs.readFileSync(0, 'utf8') } = {}) {
  const i = argv.indexOf('--json');
  if (i >= 0) {
    const cale = argv[i + 1];
    argv.splice(i, 2);
    if (!cale) throw Object.assign(new Error(`--json cere un fișier. ${FORMA}`), { cod: 'validare' });
    return parseaza(fs.readFileSync(cale, 'utf8'), `Fișierul ${cale}`);
  }
  const ultim = argv[argv.length - 1];
  if (ultim === '-') { argv.pop(); return parseaza(stdin(), 'Intrarea standard'); }
  if (argv.length && /^\s*\{/.test(ultim)) return parseaza(argv.pop(), 'Intrarea');
  // PowerShell 5.1 scoate ghilimelele interioare, iar JSON-ul se rupe la spații în mai multe argumente („{titlu:”,
  // „X,”…): se spune forma care merge, nu o eroare despre un câmp lipsă (proba din 12 nov.)
  if (argv.some((x) => /^\s*\{/.test(x))) throw Object.assign(new Error(`Intrarea JSON a ajuns ruptă în mai multe argumente (ghilimelele interioare s-au pierdut). ${FORMA}`), { cod: 'validare' });
  return {};
}

module.exports = { jsonDin, parseaza, FORMA };
