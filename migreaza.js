#!/usr/bin/env node
'use strict';
// Migrarea unui OS v1 într-un loc (§6, §16). Locul se creează dacă nu există.
// Folosire: node migreaza.js <os-v1> <loc> --fel organizatie|personal --nume "Yobi" --om liviu --nume-om Liviu [--proiecte a,b] [--roluri a,b] [--pregatite a] [--trecere]
//           node migreaza.js <os-v1> --lista-proiecte
// --lista-proiecte: nu migrează nimic; tipărește domeniile din v1, din care omul alege proiectele.
// --proiecte: domeniile din v1 care vin ca proiecte; fără ea, toate.
// --roluri: într-un loc personal, rolurile din v1 care se păstrează pe lângă asistent; fără ea, toate cele pornite.
// --pregatite: dintre ele, cele care intră cu fișa făcută, dar nepornite.
// Implicit e o repetiție: locul e marcat în loc.yaml și copia se poate reface oricând cu aceeași comandă.

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { locNou, aplicaSablon } = require('./loc-nou');
const { migreaza, listaProiecte } = require('./nucleu/migrare');
const { cale, dateLoc, felulLocului, membri } = require('./nucleu/structura');
const { genereaza } = require('./adaptoare/claude/genereaza');
const { rolulCunoasterii, instaleazaConsolidarea } = require('./nucleu/memorie');

const FARA_VALOARE = ['trecere', 'lista-proiecte'];

function argumente(argv) {
  const a = { poz: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--') && FARA_VALOARE.includes(argv[i].slice(2))) a[argv[i].slice(2)] = true;
    else if (argv[i].startsWith('--')) a[argv[i].slice(2)] = argv[++i];
    else a.poz.push(argv[i]);
  }
  return a;
}

const lista = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
const cate = (n, unu, multe) => (n === 1 ? `1 ${unu}` : `${n} ${n % 100 >= 1 && n % 100 <= 19 ? '' : 'de '}${multe}`);

// Domeniile din v1, câte unul pe rând, cu ce ar aduce fiecare ca proiect.
function tiparesteProiecte(sursa) {
  const domenii = listaProiecte(sursa);
  if (!domenii.length) { console.log(`${path.basename(sursa)} nu are niciun domeniu în v1.`); return; }
  console.log(`Domeniile din ${path.basename(sursa)} (v1). Cele alese vin ca proiecte: --proiecte ${domenii.slice(0, 2).map((d) => d.id).join(',')}`);
  for (const d of domenii) {
    console.log(`\n${d.id} · ${d.titlu}`);
    if (d.descriere) console.log(`  ${d.descriere}`);
    console.log(`  livrabile: ${d.livrabile.deschise} deschise, ${d.livrabile.inchise} închise · taskuri: ${d.taskuri.deschise} deschise, ${d.taskuri.inchise} închise · ultima schimbare: ${d.ultimaSchimbare || 'necunoscută'}`);
  }
}

function main() {
  const a = argumente(process.argv.slice(2));
  const [sursa, loc] = a.poz.map((p) => p && path.resolve(p));
  const folosire = 'Folosire: node migreaza.js <os-v1> <loc> --fel … --nume … --om … [--proiecte a,b]   sau   node migreaza.js <os-v1> --lista-proiecte';
  if (!sursa || !fs.existsSync(path.join(sursa, '.git'))) throw new Error(folosire);
  if (a['lista-proiecte']) { tiparesteProiecte(sursa); return; }
  if (!loc) throw new Error(folosire);
  // La trecere, v1 trebuie să fie salvat întreg: se mută ce e comis, iar un fișier nou, încă necomis, ar rămâne pe dinafară.
  if (a.trecere) {
    const nesalvate = execFileSync('git', ['status', '--porcelain'], { cwd: sursa, encoding: 'utf8' }).split('\n').filter(Boolean);
    if (nesalvate.length) throw new Error(`${path.basename(sursa)} are ${nesalvate.length} modificări nesalvate în Git (de exemplu ${nesalvate[0].slice(3)}). Salvează-le în v1 și pornește trecerea din nou.`);
  }
  if (!fs.existsSync(path.join(loc, 'loc.yaml'))) locNou({ cale: loc, nume: a.nume, fel: a.fel || 'organizatie', om: a.om, numeOm: a['nume-om'] });
  else if (felulLocului(loc) === 'personal') {
    // Locul personal nu se golește (ce e născut aici rămâne), dar un loc deja trecut nu se mai reface din v1:
    // refacerea ar aduce înapoi fișierele din v1 peste ce s-a lucrat de atunci (în v1, `tranzitie.js` oprea la fel).
    const date = dateLoc(loc);
    if (date.sursa_v1 && date.repetitie !== true) throw new Error(`${loc} nu e o repetiție; nu se reface peste el.`);
  } else {
    // Refacerea unei organizații de repetiție, și la trecere: totul se ia de la capăt, ca munca de probă să nu rămână.
    // Istoricul Git al copiei rămâne, deci și refacerile trecute se văd.
    const vechi = dateLoc(loc);
    if (vechi.repetitie !== true) throw new Error(`${loc} nu e o repetiție; nu se reface peste el.`);
    // Fără --nume și --om, rămân cele ale repetiției (altfel în loc.yaml ar ajunge „undefined”). `.claude` rămâne:
    // ce a aprobat omul din aplicație (`settings.local.json`) nu se șterge (§7); restul îl rescrie adaptorul.
    const om = a.om || membri(loc)[0];
    for (const f of fs.readdirSync(loc)) if (f !== '.git' && f !== '.claude') fs.rmSync(path.join(loc, f), { recursive: true, force: true });
    aplicaSablon(loc, { nume: a.nume || vechi.nume, fel: 'organizatie', om, numeOm: a['nume-om'] });
  }
  const r = migreaza({ sursa, loc, repetitie: !a.trecere, titular: a.om, roluri: a.roluri !== undefined ? lista(a.roluri) : null, pregatite: lista(a.pregatite),
    proiecte: a.proiecte !== undefined ? lista(a.proiecte) : null });
  // Consolidarea memoriei (§9) e procesul rolului care ține cunoașterea; un loc fără un asemenea rol rămâne fără ea.
  const rolC = rolulCunoasterii(loc, felulLocului(loc));
  if (rolC && !fs.existsSync(path.join(loc, cale.proces('consolidare')))) instaleazaConsolidarea(loc, rolC);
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
  console.log(`  copiate: ${r.copiate}; sărite (adaptoare v1, date locale, conectori, secrete, domenii nealese): ${r.sarite}`);
  console.log(`  proiecte: ${r.proiecte.length}${r.proiecte.length ? ` (${r.proiecte.join(', ')})` : ''}, cu ${cate(r.numar.livrabile, 'livrabil', 'livrabile')} și ${cate(r.numar.taskuri, 'task', 'taskuri')}`);
  if (r.proiecteLasate.length) console.log(`  domenii din v1 lăsate acolo, nealese: ${r.proiecteLasate.join(', ')}`);
  if (r.procese.length) {
    console.log(`  procese cu o activitate autonomă, din ce se repeta în v1: ${r.procese.length}. Niciunul nu pornește singur: vin în probă sau pe pauză, cu \`unelte_permise\` de completat.`);
    for (const p of r.procese) console.log(`    ${p.id} (${p.stare})${p.lipsuri.length ? `: ${p.lipsuri.join('; ')}` : ''}`);
  }
  if (r.pastrate.length) console.log(`  păstrate din loc, neatinse: ${r.pastrate.length}\n${r.pastrate.map((x) => `    ${x}`).join('\n')}`);
  if (r.cuChei.length) console.log(`  necopiate, par să conțină o cheie: ${r.cuChei.length}\n${r.cuChei.map((x) => `    ${x}`).join('\n')}`);
  if (r.neconvertite.length) console.log(`  neaduse, nu s-au putut trece în forma nouă: ${r.neconvertite.length}\n${r.neconvertite.map((x) => `    ${x.fisier}: ${x.motiv}`).join('\n')}`);
  const grupe = {};
  for (const x of r.explicate) (grupe[x.motiv] = grupe[x.motiv] || []).push(x);
  console.log(`  legături care nu duc în loc, cu motivul lor: ${r.explicate.length}`);
  for (const [motiv, lista_] of Object.entries(grupe)) console.log(`    ${motiv}: ${lista_.length}`);
  console.log(`  legături rupte de migrare: ${r.rupte.length}`);
  for (const x of r.rupte.slice(0, 20)) console.log(`    ${x.fisier} → ${x.tinta}`);
  if (a.raport) fs.writeFileSync(a.raport, JSON.stringify(r, null, 1));
}

try { main(); } catch (e) { console.error(e.message); process.exit(1); }
