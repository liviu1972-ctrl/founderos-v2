#!/usr/bin/env node
'use strict';
// Comanda falsă în locul lui `claude`, pentru testele modelului ca funcție (`adaptoare/claude/model.js`): scrie ce a
// primit (argumentele, folderul, stdin, câteva variabile de mediu) în `FALS_JURNAL`, un rând JSON pe apel, și răspunde
// după `FALS_MOD`:
//   ok (implicit)  structured_output: din `FALS_OBIECTE`, `FALS_OBIECT` (JSON) sau un obiect minim după schema primită
//   limita        eroare a platformei cu limita abonamentului
//   eroare        altă eroare a platformei
//   schema        un răspuns fără structured_output
//   gunoi         ieșire care nu e JSON
//   lent          doarme 5 s înainte să răspundă
const fs = require('fs');

const argv = process.argv.slice(2);
const val = (n) => { const i = argv.indexOf(n); return i < 0 ? null : argv[i + 1]; };
const stdin = (() => { try { return fs.readFileSync(0, 'utf8'); } catch { return ''; } })();
if (process.env.FALS_JURNAL) {
  fs.appendFileSync(process.env.FALS_JURNAL, `${JSON.stringify({
    argv, cwd: process.cwd(), cwdGol: fs.readdirSync(process.cwd()).length === 0, stdin,
    env: { FOUNDEROS_SOMN: process.env.FOUNDEROS_SOMN || null, ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || null, CLAUDECODE: process.env.CLAUDECODE || null },
  })}\n`);
}

// Obiectul minim după schemă: fiecare cheie cerută, cu valoarea goală a tipului ei.
function minim(s) {
  if (!s || typeof s !== 'object') return null;
  if (s.type === 'object') return Object.fromEntries((s.required || []).map((k) => [k, minim((s.properties || {})[k])]));
  return { array: [], string: '', integer: 0, number: 0, boolean: false }[s.type] ?? null;
}

const mod = process.env.FALS_MOD || 'ok';
const raspunde = (o) => { process.stdout.write(JSON.stringify(o)); process.exit(0); };
const baza = { type: 'result', session_id: 'fals', total_cost_usd: 0.0123, modelUsage: { [`claude-${val('--model')}-fals`]: {} }, num_turns: 1 };
if (mod === 'lent') { const t = Date.now() + 5000; while (Date.now() < t) { /* așteaptă */ } }
if (mod === 'gunoi') { process.stdout.write('nu e JSON'); process.exit(1); }
if (mod === 'limita') raspunde({ ...baza, subtype: 'success', is_error: true, result: "You've hit your session limit · resets 3am" });
if (mod === 'eroare') raspunde({ ...baza, subtype: 'success', is_error: true, result: 'Invalid API key · Please run /login' });
if (mod === 'schema') raspunde({ ...baza, subtype: 'success', is_error: false, result: 'Nu pot.' });
let schema = null;
try { schema = JSON.parse(val('--json-schema')); } catch { /* fără schemă */ }
// FALS_OBIECTE: răspunsul după prima cheie cerută de schemă ({"candidati": {...}, "text": {...}}), ca un somn să aibă
// alt răspuns la extragere și alt răspuns la extrasul din profil
const harta = process.env.FALS_OBIECTE ? JSON.parse(process.env.FALS_OBIECTE) : {};
const cheie = ((schema && schema.required) || [])[0];
const obiect = harta[cheie] || (process.env.FALS_OBIECT ? JSON.parse(process.env.FALS_OBIECT) : minim(schema));
raspunde({ ...baza, subtype: 'success', is_error: false, result: JSON.stringify(obiect), structured_output: obiect });
