'use strict';
// Versiunea programului founderOS (hotărârea lui Liviu, 26 nov.: „2.0.276”, afișată discret jos în meniu). Primele două
// cifre le schimbă Liviu, la un pas mare, în `package.json` (`version`, din care se iau doar major și minor); ultima
// e numărul de commituri din istoria programului, numărat de Git, deci nimic de ținut de mână. Două instalări se
// compară dintr-o privire: „2.0.268” e cu 8 schimbări în urma lui „2.0.276”. Programul se instalează prin clonă
// (§22), deci istoria e acolo; fără Git, versiunea rămâne doar „2.0”.
//
//   versiune(dir?)  → { versiune: "2.0.276", baza: "2.0", numar: 276 | null, commit: "8851b65" | null, data: "2026-11-26" | null }
//   text(dir?)      → „founderOS 2.0.276”

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');

function baza(dir) {
  try {
    const v = String(JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version || '');
    const m = /^(\d+)\.(\d+)/.exec(v);
    if (m) return `${m[1]}.${m[2]}`;
  } catch { /* fără package.json */ }
  return '2.0';
}

function versiune(dir = PROGRAM) {
  const b = baza(dir);
  const git = (args) => {
    const r = spawnSync('git', args, { cwd: dir, encoding: 'utf8', windowsHide: true, timeout: 10000 });
    return r.status === 0 ? String(r.stdout).trim() : null;
  };
  const n = Number.parseInt(git(['rev-list', '--count', 'HEAD']) || '', 10);
  const ultim = git(['log', '-1', '--format=%h %cs']);
  const [commit, data] = ultim ? ultim.split(' ') : [null, null];
  const numar = Number.isInteger(n) && n > 0 ? n : null;
  return { versiune: numar ? `${b}.${numar}` : b, baza: b, numar, commit: commit || null, data: /^\d{4}-\d{2}-\d{2}$/.test(data || '') ? data : null };
}

const text = (dir = PROGRAM) => `founderOS ${versiune(dir).versiune}`;

module.exports = { versiune, text, PROGRAM };
