#!/usr/bin/env node
'use strict';
// Numele conectorilor omului, pe client (propunerea B): în aplicație, Gmail e `mcp__<id>`, în `claude -p` e `mcp__claude_ai_Gmail`.
// Asistentul își citește uneltele într-o sesiune din aplicație și le dă aici; programul le recunoaște după ce știu să facă
// și scrie `conectori.yaml` în locul personal (doar nume, fără drepturi și fără chei), apoi reface regulile locurilor.
// Folosire: node conectori.js scrie <nume-unealta> <nume-unealta> ...

const fs = require('fs');
const path = require('path');
const { genereaza } = require('./adaptoare/claude/genereaza');
const { locPersonal, radacina } = require('./nucleu/locuri');

// Un server e recunoscut după uneltele lui, nu după nume.
const SEMNE = {
  gmail: (u) => u.has('search_threads') && (u.has('send_message') || u.has('create_draft')),
  calendar: (u) => u.has('list_events'),
  drive: (u) => u.has('read_file_content') || (u.has('search_files') && u.has('download_file_content')),
};

function recunoaste(nume) {
  const servere = new Map();
  for (const n of nume) {
    const m = String(n).trim().match(/^(mcp__.+?)__([a-z0-9_]+)$/i);
    if (!m) continue;
    if (!servere.has(m[1])) servere.set(m[1], new Set());
    servere.get(m[1]).add(m[2]);
  }
  const rezultat = { gmail: [], calendar: [], drive: [], whatsapp: [] };
  for (const [server, unelte] of servere) {
    if (/whatsapp/i.test(server)) { rezultat.whatsapp.push(server); continue; }
    for (const [fel, semn] of Object.entries(SEMNE)) if (semn(unelte)) rezultat[fel].push(server);
  }
  for (const k of Object.keys(rezultat)) rezultat[k].sort();
  return rezultat;
}

function text(rec, numeOm) {
  return `# Numele conectorilor lui ${numeOm}, așa cum le vede aplicația. Doar nume: fără drepturi și fără chei.
# Le scrie procedura asistentului („actualizează conectorii”); nu se completează de mână.
actualizat: "${new Date().toISOString()}"
gmail: [${rec.gmail.join(', ')}]
calendar: [${rec.calendar.join(', ')}]
drive: [${rec.drive.join(', ')}]
whatsapp: [${rec.whatsapp.join(', ')}]
`;
}

// Locurile v2 de pe acest calculator: locul personal și firmele.
function locuri(personal) {
  const firme = path.join(radacina(personal), 'firme');
  const lista = [personal];
  if (fs.existsSync(firme)) for (const f of fs.readdirSync(firme)) lista.push(path.join(firme, f));
  return lista.filter((l) => fs.existsSync(path.join(l, 'loc.yaml')));
}

function main(argv) {
  const [cmd, ...nume] = argv;
  if (cmd !== 'scrie' || !nume.length) throw new Error('Folosire: node conectori.js scrie <nume-unealta> ...');
  const cwd = process.cwd();
  const personal = fs.existsSync(path.join(cwd, 'loc.yaml')) ? locPersonal(cwd) : path.join(process.env.FOUNDEROS_RADACINA || 'C:/founderos', 'personal');
  if (!fs.existsSync(path.join(personal, 'loc.yaml'))) throw new Error(`Nu găsesc locul personal: ${personal}`);
  const rec = recunoaste(nume);
  if (!rec.gmail.length && !rec.calendar.length && !rec.drive.length) throw new Error('N-am recunoscut niciun conector în numele date; nu scriu nimic.');
  const numeOm = (fs.readFileSync(path.join(personal, 'loc.yaml'), 'utf8').match(/^nume:\s*"?([^"\n]+)"?/m) || [])[1] || 'omului';
  fs.writeFileSync(path.join(personal, 'conectori.yaml'), text(rec, numeOm));
  const refacute = locuri(personal);
  for (const l of refacute) genereaza(l);
  return { rec, refacute };
}

if (require.main === module) {
  try {
    const { rec, refacute } = main(process.argv.slice(2));
    console.log('Am scris conectori.yaml:');
    for (const [k, v] of Object.entries(rec)) console.log(`  ${k}: ${v.length ? v.join(', ') : '(niciunul)'}`);
    console.log(`Regulile sunt refăcute în ${refacute.length} locuri; se aplică din sesiunea următoare.`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}

module.exports = { recunoaste };
