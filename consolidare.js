#!/usr/bin/env node
'use strict';
// Consolidarea memoriei unui loc: somnul agenților (docs/memoria-agentilor.md §6) și ce verifică programul în jurul lui.
// Somnul îl pornește noaptea ceasul (procesul `consolidare`, `prin: somn`); aici se rulează și de mână.
//
//   somn [--proba]              somnul acum, cu modelul adevărat (adaptoare/claude/model.js); --proba îl rulează pe o
//                               copie a locului, în temp: nu mută semnul, nu scrie nimic în loc și arată ce ar face
//   invatat [--de-la <data>]    rândurile „Ce am învățat ieri” din nota somnului (implicit somnul de azi-noapte), pentru
//                               mesajul de dimineață; cu --de-la, de la acea zi până azi
//   ce-e-nou                    fișierele de memorie schimbate de la ultima consolidare
//   verifica                    starea scurtată și legăturile din ce s-a scris, după ultimul commit
//   instaleaza [--rol <id>]     procesul de consolidare în loc: cu --rol, la acel rol; fără, unde lipsește sau e de forma
//                               veche, la rolul ales de program (asistentul, agentul Yobi, cel al cunoașterii, primul pornit)
// Comun: --loc <cale> (implicit folderul curent), --json.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { deLaConsolidare, verificaStare, ultimaConsolidare } = require('./nucleu/memorie');
const { verificaLegaturi } = require('./nucleu/migrare');
const { cale, felulLocului, locPersonal, radacina, ziLocala } = require('./nucleu/structura');

// Starea de dinainte e cea din ultimul commit; nota consolidării e ce s-a scris de atunci în `memorie/sesiuni/`.
// Legăturile se verifică, ca în v1 (`tools/legaturi.js`), doar în fișierele schimbate de la ultimul commit.
function verifica(loc) {
  // fără core.quotepath, Git scrie căile cu diacritice escapate în octal și fișierul n-ar mai fi găsit
  const git = (...a) => execFileSync('git', ['-c', 'core.quotepath=false', ...a], { cwd: loc, stdio: 'pipe' }).toString();
  const vechi = git('show', 'HEAD:memorie/stare.md');
  const nou = fs.readFileSync(path.join(loc, 'memorie', 'stare.md'), 'utf8');
  const schimbate = git('status', '--porcelain', '--untracked-files=all').split('\n').filter(Boolean)
    .map((l) => l.slice(3).replace(/^"|"$/g, '')).filter((f) => f.endsWith('.md') && fs.existsSync(path.join(loc, f)));
  const nota = schimbate.filter((f) => f.startsWith(`${cale.sesiuni()}/`)).map((f) => fs.readFileSync(path.join(loc, f), 'utf8')).join('\n');
  const rupte = verificaLegaturi(loc, schimbate).filter((x) => !/în afara locului/.test(x.motiv)).map((x) => `${x.fisier} → ${x.tinta}`);
  return { ...verificaStare(vechi, nou, nota), legaturiRupte: rupte, consolidat: ultimaConsolidare(loc) };
}

// ---------- Somnul, de mână ----------

const FARA = new Set(['.git', 'node_modules', '.founderos']);
const copiaza = (din, in_) => fs.cpSync(din, in_, { recursive: true, filter: (s) => !FARA.has(path.basename(s)) });

// Fișierele dintr-un folder, relative, fără ce nu se copiază.
function fisiere(dir, rel = '') {
  let out = [];
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    if (FARA.has(e.name)) continue;
    const r = rel ? `${rel}/${e.name}` : e.name;
    out = e.isDirectory() ? out.concat(fisiere(dir, r)) : out.concat(r);
  }
  return out;
}

// Ce s-a schimbat în copie față de original: { noi, schimbate, sterse }.
function diferente(original, copie) {
  const a = new Set(fisiere(original));
  const b = new Set(fisiere(copie));
  const egal = (r) => fs.readFileSync(path.join(original, r)).equals(fs.readFileSync(path.join(copie, r)));
  return { noi: [...b].filter((r) => !a.has(r)).sort(), schimbate: [...b].filter((r) => a.has(r) && !egal(r)).sort(), sterse: [...a].filter((r) => !b.has(r)).sort() };
}

// Somnul unui loc, cu modelul adevărat. Cu `proba`, pe o copie: locul (și, la o organizație, locul personal, unde merg
// preferințele omului) se copiază într-un folder temporar, cu aceeași așezare, somnul lucrează acolo, apoi copia se
// șterge; rămâne doar ce ar fi făcut. `cheama` se poate da (teste); altfel, adaptorul Claude.
async function somn(loc, { proba = false, cheama = null, azi = ziLocala() } = {}) {
  const S = require('./nucleu/somn');
  const personal = felulLocului(loc) === 'personal' ? loc : locPersonal(loc);
  let tinta = loc;
  let pers = fs.existsSync(path.join(personal, 'loc.yaml')) ? personal : null;
  let temp = null;
  if (proba) {
    temp = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-somn-proba-'));
    const rel = (x) => path.relative(radacina(loc), x);
    tinta = path.join(temp, rel(loc));
    copiaza(loc, tinta);
    if (pers && pers !== loc) { const p = path.join(temp, rel(pers)); copiaza(pers, p); pers = p; } else if (pers) pers = tinta;
  }
  const model = cheama || require('./adaptoare/claude/model').pentruSomn(tinta);
  const t0 = Date.now();
  try {
    const r = await S.ruleaza(tinta, { cheama: model, personal: pers, azi });
    const out = { loc, proba, ms: Date.now() - t0, ...r, apeluri: model.apeluri || [], cost: typeof model.cost === 'function' ? model.cost() : null, oprit: model.oprit || null };
    if (proba) {
      out.arVrea = diferente(loc, tinta);
      if (pers && pers !== tinta) out.arVreaPersonal = diferente(personal, pers);
      try { out.notaSomnului = fs.readFileSync(path.join(tinta, cale.notaSomnului(r.azi)), 'utf8'); } catch { out.notaSomnului = null; }
    }
    return out;
  } finally {
    if (temp) fs.rmSync(temp, { recursive: true, force: true });
  }
}

function textSomn(r) {
  if (r.nimic) return 'Nimic nou: modelul nu a pornit.';
  const l = [
    `${r.proba ? 'Proba somnului (pe o copie; locul nu s-a schimbat)' : 'Somnul'}, ${path.basename(r.loc)}, ${Math.round(r.ms / 1000)} s${Number.isFinite(r.cost) ? `, ${r.cost.toFixed(3)} $` : ''}:`,
    `- loturi: ${r.loturi.asezate} așezate, ${r.loturi.cazute} căzute, ${r.loturi.ramase} rămase pentru somnul următor`,
    `- adăugate ${r.adaugate}, întărite ${r.intarite}, înlocuite ${r.inlocuite}, urcate ${r.urcate}, coborâte ${r.coborate}, retrase ${r.retrase}, contopite ${r.contopite}, respinse ${r.respinse}, neașezate ${r.neasezate}`,
    ...r.apeluri.map((a) => `- apelul ${a.fel} (${a.model}${a.ms ? `, ${(a.ms / 1000).toFixed(1)} s` : ''}${Number.isFinite(a.cost) ? `, ${a.cost.toFixed(3)} $` : ''}, ${a.caractere} de caractere${a.eroare ? `, ${a.eroare}` : ''})`),
    ...(r.eroare ? [`- căzut: ${r.eroare}`] : []),
  ];
  if (r.proba) {
    const d = (x, unde) => [...x.noi.map((f) => `  + ${unde}${f}`), ...x.schimbate.map((f) => `  ~ ${unde}${f}`), ...x.sterse.map((f) => `  - ${unde}${f}`)];
    l.push('', 'Ce ar scrie:', ...d(r.arVrea, ''), ...(r.arVreaPersonal ? d(r.arVreaPersonal, 'personal/') : []));
    if (r.notaSomnului) l.push('', r.notaSomnului.trim());
  } else l.push(`- nota somnului: ${r.nota}`);
  return l.join('\n');
}

// „Ce am învățat ieri”: rândurile din nota somnului, cele spuse de om întâi.
function invatat(loc, { deLa = null } = {}) {
  const S = require('./nucleu/somn');
  const azi = ziLocala();
  return S.ceAmInvatat(loc, deLa ? { de: deLa, pana: azi } : {});
}

const textInvatat = (r) => (r.n ? r.randuri.map((x) => `- ${x.text} (${x.provenienta || 'dedus de model'}; ${x.unde})`).join('\n') : 'Somnul n-a notat nimic nou.');

// ---------- Comanda ----------

async function main(argv) {
  const ia = (n) => { const i = argv.indexOf(n); return i < 0 ? null : argv.splice(i, 2)[1]; };
  const are = (n) => { const i = argv.indexOf(n); if (i < 0) return false; argv.splice(i, 1); return true; };
  const loc = path.resolve(ia('--loc') || process.cwd());
  const rol = ia('--rol');
  const deLa = ia('--de-la');
  const json = are('--json');
  const proba = are('--proba');
  const [cmd] = argv;
  const arata = (r, text) => console.log(json || !text ? JSON.stringify(r, null, 1) : text);
  if (cmd === 'somn') {
    const r = await somn(loc, { proba });
    arata(r, textSomn(r));
    if (r.eroare && !['timp'].includes(r.oprit)) process.exitCode = 2;
    return;
  }
  if (cmd === 'invatat') {
    if (deLa && !/^\d{4}-\d{2}-\d{2}$/.test(deLa)) throw new Error('--de-la e o zi: AAAA-LL-ZZ');
    const r = invatat(loc, { deLa });
    return arata(r, textInvatat(r));
  }
  if (cmd === 'ce-e-nou') return arata(deLaConsolidare(loc));
  if (cmd === 'verifica') {
    const r = verifica(loc);
    arata(r);
    if (r.pierdute.length || !r.inLimita || r.legaturiRupte.length) process.exitCode = 2;
    return;
  }
  if (cmd === 'instaleaza') {
    const C = require('./nucleu/consolidare');
    return arata(rol ? C.instaleaza(loc, rol) : C.punePeLoc(loc));
  }
  throw new Error('Folosire: node consolidare.js somn [--proba] | invatat [--de-la <data>] | ce-e-nou | verifica | instaleaza [--rol <id>]   [--loc <cale>] [--json]');
}

if (require.main === module) main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });

module.exports = { somn, invatat, textSomn, textInvatat, diferente, verifica };
