#!/usr/bin/env node
'use strict';
// Migrarea unui OS v1 într-un loc v2 (§6, §16). Locul se creează dacă nu există.
// Folosire: node migreaza.js <os-v1> <loc-v2> --fel firma|personal --nume "Yobi" --om liviu --nume-om Liviu [--roluri a,b] [--pregatite a] [--trecere]
// --roluri: într-un loc personal, rolurile din v1 care se păstrează pe lângă asistent; fără ea, toate cele pornite.
// --pregatite: dintre ele, cele care intră cu fișa făcută, dar nepornite.
// Implicit e o repetiție: locul e marcat în loc.yaml și copia se poate reface oricând cu aceeași comandă.

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { locNou, aplicaSablon } = require('./loc-nou');
const { parseaza } = require('./nucleu/yaml');
const { migreaza } = require('./nucleu/migrare');
const { genereaza } = require('./adaptoare/claude/genereaza');
const { rolulCunoasterii, instaleazaConsolidarea } = require('./nucleu/memorie');

function argumente(argv) {
  const a = { poz: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--trecere') a.trecere = true;
    else if (argv[i].startsWith('--')) a[argv[i].slice(2)] = argv[++i];
    else a.poz.push(argv[i]);
  }
  return a;
}

const lista = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);

function main() {
  const a = argumente(process.argv.slice(2));
  const [sursa, loc] = a.poz.map((p) => p && path.resolve(p));
  if (!sursa || !loc || !fs.existsSync(path.join(sursa, '.git'))) throw new Error('Folosire: node migreaza.js <os-v1> <loc-v2> --fel … --nume … --om …');
  // La trecere, v1 trebuie să fie salvat întreg: se mută ce e comis, iar un fișier nou, încă necomis, ar rămâne pe dinafară.
  if (a.trecere) {
    const nesalvate = execFileSync('git', ['status', '--porcelain'], { cwd: sursa, encoding: 'utf8' }).split('\n').filter(Boolean);
    if (nesalvate.length) throw new Error(`${path.basename(sursa)} are ${nesalvate.length} modificări nesalvate în Git (de exemplu ${nesalvate[0].slice(3)}). Salvează-le în v1 și pornește trecerea din nou.`);
  }
  if (!fs.existsSync(path.join(loc, 'loc.yaml'))) locNou({ cale: loc, nume: a.nume, fel: a.fel || 'firma', om: a.om, numeOm: a['nume-om'] });
  else if (parseaza(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8')).fel !== 'firma') {
    // Locul personal nu se golește (ce e născut în v2 rămâne), dar un loc deja trecut nu se mai reface din v1:
    // refacerea ar aduce înapoi fișierele din v1 peste ce s-a lucrat de atunci (în v1, `tranzitie.js` oprea la fel).
    const date = parseaza(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8'));
    if (date.sursa_v1 && date.repetitie !== true) throw new Error(`${loc} nu e o repetiție; nu se reface peste el.`);
  } else {
    // Refacerea unei firme de repetiție, și la trecere: totul se ia de la capăt, ca munca de probă să nu rămână.
    // Istoricul Git al copiei rămâne, deci și refacerile trecute se văd.
    if (parseaza(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8')).repetitie !== true) throw new Error(`${loc} nu e o repetiție; nu se reface peste el.`);
    for (const f of fs.readdirSync(loc)) if (f !== '.git') fs.rmSync(path.join(loc, f), { recursive: true, force: true });
    aplicaSablon(loc, { nume: a.nume, fel: 'firma', om: a.om, numeOm: a['nume-om'] });
  }
  const r = migreaza({ sursa, loc, repetitie: !a.trecere, titular: a.om, roluri: a.roluri !== undefined ? lista(a.roluri) : null, pregatite: lista(a.pregatite) });
  // Consolidarea memoriei (§9) e rutina rolului care ține cunoașterea; un loc fără un asemenea rol rămâne fără ea.
  const rolC = rolulCunoasterii(loc, parseaza(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8')).fel);
  if (rolC && !fs.existsSync(path.join(loc, 'rutine', 'consolidare.md'))) instaleazaConsolidarea(loc, rolC);
  genereaza(loc);
  const git = (...x) => execFileSync('git', x, { cwd: loc, stdio: 'pipe' }).toString();
  git('add', '-A');
  const mesaj = `${a.trecere ? 'Migrarea' : 'Repetiție: copia'} din v1, ${path.basename(sursa)} la ${r.commit.slice(0, 12)}`;
  if (a.trecere) {
    // §16, punctul 7: istoricul v1 vine cu locul. Restructurarea e un singur commit, cu doi părinți:
    // ce era în loc și ultimul commit v1, deci `git log` duce până la începuturile OS-ului. Repo-ul v1 doar se citește.
    git('fetch', '-q', '--no-tags', sursa, r.commit);
    const parinti = ['-p', r.commit];
    try { parinti.unshift('-p', git('rev-parse', '-q', '--verify', 'HEAD').trim()); } catch { /* loc fără commit */ }
    const commit = execFileSync('git', ['commit-tree', git('write-tree').trim(), ...parinti, '-m', mesaj], { cwd: loc, stdio: 'pipe' }).toString().trim();
    git('update-ref', 'HEAD', commit);
  } else {
    try { git('commit', '-q', '-m', mesaj); } catch { /* nimic nou */ }
  }

  console.log(`${a.trecere ? 'Migrare' : 'Repetiție'}: ${path.basename(sursa)} → ${loc}`);
  console.log(`  copiate: ${r.copiate}; sărite (adaptoare v1, date locale, conectori, secrete): ${r.sarite}`);
  if (r.pastrate.length) console.log(`  păstrate din v2, neatinse: ${r.pastrate.length}\n${r.pastrate.map((x) => `    ${x}`).join('\n')}`);
  if (r.cuChei.length) console.log(`  necopiate, par să conțină o cheie: ${r.cuChei.length}\n${r.cuChei.map((x) => `    ${x}`).join('\n')}`);
  const grupe = {};
  for (const x of r.explicate) (grupe[x.motiv] = grupe[x.motiv] || []).push(x);
  console.log(`  legături care nu duc în loc, cu motivul lor: ${r.explicate.length}`);
  for (const [motiv, lista] of Object.entries(grupe)) console.log(`    ${motiv}: ${lista.length}`);
  console.log(`  legături rupte de migrare: ${r.rupte.length}`);
  for (const x of r.rupte.slice(0, 20)) console.log(`    ${x.fisier} → ${x.tinta}`);
  if (a.raport) fs.writeFileSync(a.raport, JSON.stringify(r, null, 1));
}

try { main(); } catch (e) { console.error(e.message); process.exit(1); }
