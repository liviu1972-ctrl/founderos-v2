#!/usr/bin/env node
'use strict';
// UserPromptSubmit: frâna la intrare a ceasului (§8), cea din v1 (`hooks/ceas-rutine.js`, pe viu din 16 oct.).
//  - mesajul nu e al ceasului → trece, fără să citească sau să scrie ceva;
//  - e al ceasului și nu e nimic de rulat → oprit ({decision: block}), cu motivul: modelul nu pornește, 0 tokeni (S21);
//  - e al ceasului și e ceva de rulat (o scadență sau un task de ștafetă) → trece neschimbat, iar sesiunea ceasului lucrează.
// La eroare, mesajul trece (fail-open): frâna doar economisește, iar ceasul își face singur verificarea.
// Modul de permisiuni (23 nov., raportul 69b) îl verifică frâna, din `permission_mode` al intrării, nu modelul: o
// programare care nu e în „Auto” ar aștepta un acord pe care nu-l dă nimeni (tura de noapte din v1, 3 oct.), deci
// bătaia se oprește aici, cu ce are omul de făcut. Fără câmp, bătaia trece. Modul primit (sau „lipsa”) se notează la
// fiecare bătaie, în `.git/founderos-batai.ndjson`. Modelul nu-și mai judecă singur modul: pe 23 nov., în „Auto”,
// rularea de la 08:11 s-a oprit fiindcă modelul n-a văzut în context că e în „Auto”.
const MOD_CEAS = 'auto';

const MARCAJ = 'Ești ceasul founderOS.';
// Marcajul de dinaintea rescrierii pe metodologie (11 nov. 2026). O programare rămasă cu textul vechi ar chema o
// comandă care nu mai există și ar consuma o sesiune la fiecare oră: se oprește aici, cu ce are omul de făcut.
const MARCAJ_VECHI = 'Ești ceasul rutinelor founderOS.';

// NFC, ș/ț cu virgulă, rândurile fără spații la capete; marcajul e la început sau pe un rând al unei programări din aplicație.
const normalizat = (t) => String(t).normalize('NFC').replace(/ş/g, 'ș').replace(/Ş/g, 'Ș').replace(/ţ/g, 'ț').replace(/Ţ/g, 'Ț').replace(/\r\n?/g, '\n');
function areMarcajul(text, marcaj) {
  const t = normalizat(text).trimStart();
  if (t.startsWith(marcaj)) return true;
  return /^<scheduled-task[\s>]/.test(t) && t.split('\n').some((r) => r.trim().startsWith(marcaj));
}
const esteCeasul = (text) => areMarcajul(text, MARCAJ);
const esteCeasulVechi = (text) => areMarcajul(text, MARCAJ_VECHI);

function iesi(obiect) {
  if (obiect) process.stdout.write(JSON.stringify(obiect));
  process.exit(0);
}

function main() {
  let intrare;
  try { intrare = JSON.parse(require('fs').readFileSync(0, 'utf8')); } catch { iesi(null); }
  if (intrare && esteCeasulVechi(intrare.prompt || '')) iesi({ decision: 'block', reason: 'Programarea ceasului are textul de dinaintea rescrierii pe metodologie. Înlocuiește-l în aplicație, la „Scheduled”, cu cel dat de `node ceas.js ceas --programare` din folderul programului. (Frâna a oprit bătaia fără model; 0 tokeni.)' });
  if (!intrare || !esteCeasul(intrare.prompt || '')) iesi(null);
  try {
    const path = require('path');
    const R = require('../../nucleu/ceas');
    const loc = path.resolve(process.env.CLAUDE_PROJECT_DIR || intrare.cwd || process.cwd());
    const mod = intrare.permission_mode == null || intrare.permission_mode === '' ? 'lipsa' : String(intrare.permission_mode);
    if (mod !== MOD_CEAS && mod !== 'lipsa') {
      const motiv = `programarea ceasului rulează în modul „${mod}”, nu în „Auto”`;
      R.noteazaBataia(loc, { comanda: 'frana', origine: 'frana', mod, rulari: 0, motiv });
      iesi({ decision: 'block', reason: `Ceasul nu pornește: ${motiv}, deci ar aștepta acorduri pe care nu le dă nimeni. Schimbă modul programării în „Auto”, în aplicația Claude, la „Scheduled”. (Frâna a oprit bătaia fără model; 0 tokeni.)` });
    }
    const r = R.scadente(loc, { sesiune: intrare.session_id || null, origine: 'frana', nota: { mod } });
    if (r.rulari.length) iesi(null);
    const proba = r.proba.length ? ` În probă (nu rulează): ${r.proba.map((x) => x.ref).join(', ')}.` : '';
    iesi({ decision: 'block', reason: `Nimic de rulat: ${r.motiv}.${proba} (Frâna ceasului a verificat fără model; 0 tokeni.)` });
  } catch (e) {
    iesi({ systemMessage: `Frâna ceasului nu a putut verifica ce e de rulat (${String(e && e.message).slice(0, 200)}); mesajul trece, iar ceasul verifică singur.` });
  }
}

if (require.main === module) main();

module.exports = { MARCAJ, MARCAJ_VECHI, esteCeasul, esteCeasulVechi };
