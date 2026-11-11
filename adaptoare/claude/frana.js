#!/usr/bin/env node
'use strict';
// UserPromptSubmit: frâna la intrare a ceasului rutinelor (§8), cea din v1 (`hooks/ceas-rutine.js`, pe viu din 16 oct.).
//  - mesajul nu e al ceasului → trece, fără să citească sau să scrie ceva;
//  - e al ceasului și nu e nimic de rulat → oprit ({decision: block}), cu motivul: modelul nu pornește, 0 tokeni (S21);
//  - e al ceasului și e ceva scadent → trece neschimbat, iar sesiunea ceasului lucrează.
// La eroare, mesajul trece (fail-open): frâna doar economisește, iar ceasul își face singur verificarea.

const MARCAJ = 'Ești ceasul rutinelor founderOS.';

// NFC, ș/ț cu virgulă, rândurile fără spații la capete; marcajul e la început sau pe un rând al unei sarcini programate.
const normalizat = (t) => String(t).normalize('NFC').replace(/ş/g, 'ș').replace(/Ş/g, 'Ș').replace(/ţ/g, 'ț').replace(/Ţ/g, 'Ț').replace(/\r\n?/g, '\n');
function esteCeasul(text) {
  const t = normalizat(text).trimStart();
  if (t.startsWith(MARCAJ)) return true;
  return /^<scheduled-task[\s>]/.test(t) && t.split('\n').some((r) => r.trim().startsWith(MARCAJ));
}

function iesi(obiect) {
  if (obiect) process.stdout.write(JSON.stringify(obiect));
  process.exit(0);
}

function main() {
  let intrare;
  try { intrare = JSON.parse(require('fs').readFileSync(0, 'utf8')); } catch { iesi(null); }
  if (!intrare || !esteCeasul(intrare.prompt || '')) iesi(null);
  try {
    const path = require('path');
    const R = require('../../nucleu/rutine');
    const loc = path.resolve(process.env.CLAUDE_PROJECT_DIR || intrare.cwd || process.cwd());
    const r = R.scadente(loc, { sesiune: intrare.session_id || null, origine: 'frana' });
    if (r.rutine.length) iesi(null);
    const proba = r.proba.length ? ` În probă (nu rulează): ${r.proba.map((x) => x.ref).join(', ')}.` : '';
    iesi({ decision: 'block', reason: `Nimic de rulat: ${r.motiv}.${proba} (Frâna ceasului a verificat fără model; 0 tokeni.)` });
  } catch (e) {
    iesi({ systemMessage: `Frâna ceasului rutinelor nu a putut verifica ce e scadent (${String(e && e.message).slice(0, 200)}); mesajul trece, iar ceasul verifică singur.` });
  }
}

if (require.main === module) main();

module.exports = { MARCAJ, esteCeasul };
