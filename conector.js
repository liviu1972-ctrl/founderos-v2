#!/usr/bin/env node
'use strict';
// Conectorii omului de la acest calculator (§10). Pachetele lor se fac și se publică în locul pachetelor, cu
// `pachet.js` (felul `conector`); aici se instalează la om, se văd și se pornesc.
//
//   stare [--json]          conectorii cunoscuți (ai programului și ai omului), conectați sau nu, și, într-un loc,
//                           capacitățile cerute de rolurile lui care lipsesc, cu pașii de conectare
//   instaleaza <id> [--sursa <locul pachetelor>] [--organizatie <loc>] [--fara-inregistrare] [--fara-dependente]
//                           conectorul, din ultima versiune publicată, în locul personal (`conectori/<id>/`); unul
//                           propriu se înregistrează ca server MCP de utilizator; unul al organizației se declară
//                           acolo ca un cont de serviciu; unul cu `dependente_la_om: lock` primește biblioteca în
//                           profilul omului (`npm ci --ignore-scripts`, spus înainte)
//   scoate <id> [--organizatie <loc>] [--fara-inregistrare]
//                           conectorul instalat pleacă din locul personal și din aplicație; cu --organizatie,
//                           și declarația contului de serviciu din loc.yaml al organizației
//   porneste <folder>       lansatorul serverului unui conector propriu: îi dă doar cheile lui, din `.env` al locului
//                           personal; îl pornește aplicația, nu omul
//
// Locul e folderul curent sau `--loc <cale>`; locul personal e cel de lângă el (§5).

const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const C = require('./nucleu/conectori');
const { locPersonal, radacina } = require('./nucleu/structura');
const { citesteRoluri } = require('./nucleu/harta');
const { omulDeAici } = require('./nucleu/om');

const PROGRAM = path.resolve(__dirname);
const VALORI = ['--loc', '--sursa', '--organizatie'];

function argumente(argv) {
  const a = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (VALORI.includes(argv[i])) a[argv[i].slice(2)] = argv[++i];
    else if (argv[i].startsWith('--')) a[argv[i].slice(2)] = true;
    else a._.push(argv[i]);
  }
  return a;
}

function gasesteClaude() {
  const os = require('os');
  const c = [process.env.FOUNDEROS_CLAUDE, path.join(os.homedir(), '.local', 'bin', 'claude.exe'), path.join(os.homedir(), '.local', 'bin', 'claude'),
    path.join(process.env.APPDATA || '', 'npm', 'claude.cmd')].filter(Boolean);
  return c.find((x) => fs.existsSync(x)) || 'claude';
}

const claude = (...args) => {
  const r = spawnSync(gasesteClaude(), args, { encoding: 'utf8', windowsHide: true, timeout: 60000 });
  if (r.error || r.status !== 0) throw new Error(`claude ${args.slice(0, 2).join(' ')} n-a mers: ${String(r.error ? r.error.message : r.stderr || r.stdout).trim().slice(0, 300)}`);
};

function stare(loc, personal, json) {
  const config = C.configClaude();
  const pachete = C.toate(personal);
  const randuri = pachete.map((p) => ({ id: p.id, nume: p.nume, forma: p.forma, capacitati: p.capacitati, conectat: C.conectat(p, config), instalare: path.join(p.dir, 'instalare.md') }));
  const esteLoc = fs.existsSync(path.join(loc, 'loc.yaml'));
  const cunoscute = C.cunoscute(personal);
  const lipsa = esteLoc ? C.capacitatiLipsa(citesteRoluri(loc).filter((r) => !r.pregatit), cunoscute, config) : [];
  if (json) { console.log(JSON.stringify({ conectori: randuri, lipsa }, null, 1)); return 0; }
  for (const r of randuri) console.log(`${r.conectat ? 'conectat' : 'lipsește'}  ${r.id} (${r.nume}, ${r.forma}): ${r.capacitati.join(', ')}`);
  if (esteLoc) {
    if (!lipsa.length) console.log('\nRolurile locului au toate capacitățile cerute.');
    for (const x of lipsa) {
      console.log(`\nLipsește „${x.capacitate}”, cerută de ${x.roluri.join(', ')}.`);
      if (!x.pachete.length) { console.log('  Niciun conector cunoscut nu o acoperă: se face unul în locul pachetelor („vreau un conector nou”).'); continue; }
      for (const id of x.pachete) {
        const p = cunoscute.find((y) => y.id === id);
        console.log(`  ${p.nume}: ${fs.readFileSync(path.join(p.dir, 'instalare.md'), 'utf8').split('\n').filter((r) => /^\d+\.\s/.test(r)).join(' ')}`);
      }
    }
  }
  return 0;
}

function main() {
  const a = argumente(process.argv.slice(2));
  const [comanda, x] = a._;
  const loc = path.resolve(a.loc || process.cwd());
  const personal = fs.existsSync(path.join(loc, 'loc.yaml')) ? locPersonal(loc) : path.join(loc, 'personal');

  if (comanda === 'porneste') {
    const dir = path.resolve(x || '');
    const server = path.join(dir, 'server', 'server.js');
    if (!fs.existsSync(server)) throw new Error(`${dir} nu e un conector propriu instalat (lipsește server/server.js).`);
    const copil = spawn(process.execPath, [server], { stdio: 'inherit', env: C.mediuServer(dir), windowsHide: true });
    copil.on('exit', (cod) => process.exit(cod == null ? 1 : cod));
    return null;
  }
  if (comanda === 'stare') return stare(loc, personal, a.json);
  if (comanda === 'instaleaza') {
    if (!x) throw new Error('Folosire: node conector.js instaleaza <id> [--sursa <locul pachetelor>]');
    const sursa = path.resolve(a.sursa || path.join(radacina(fs.existsSync(path.join(loc, 'loc.yaml')) ? loc : path.join(loc, 'x')), 'organizatii', 'pachete'));
    const dirPachet = fs.existsSync(path.join(x, 'pachet.yaml')) ? path.resolve(x) : C.sursaDe(x, sursa);
    if (!dirPachet) throw new Error(`Conectorul „${x}” nu e nici în ${path.join(sursa, 'conectori')}, nici printre cei care vin cu programul (${C.INCLUSI}).`);
    const p = C.instaleaza({ pachet: dirPachet, personal, organizatie: a.organizatie ? path.resolve(a.organizatie) : null, om: omulDeAici(personal).om });
    console.log(`Conectorul „${p.id}” ${p.versiune} e instalat în ${path.join(personal, 'conectori', p.id)}.`);
    if (p.forma === 'propriu') {
      const neclasificate = (p.unelte || []).filter((u) => !Object.values(p.actiuni).flat().includes(u));
      console.log(`Uneltele serverului: ${(p.unelte || []).join(', ')}${neclasificate.length ? `; neclasificate, deci la „întreabă”: ${neclasificate.join(', ')}` : ''}.`);
      if (!a['fara-inregistrare']) {
        try { claude('mcp', 'remove', '--scope', 'user', p.server); } catch { /* nu era înregistrat */ }
        claude('mcp', 'add', '--scope', 'user', p.server, '--', ...C.comandaServer(PROGRAM, p.dir));
        console.log(`Serverul „${p.server}” e înregistrat la nivel de utilizator: merge în orice loc, din sesiunea următoare.`);
      }
      if (p.chei.length) console.log(`Cheile lui stau în ${path.join(personal, '.env')} (în afara Git): ${p.chei.map((k) => `${k}=…`).join(', ')}. Le scrie omul, nu sesiunea.`);
      // excepția de la §18 (pachetul 18): biblioteca la om, spus înainte, apoi `npm ci --ignore-scripts`
      if (p.dependente && !a['fara-dependente']) {
        console.log(C.ceFaceDependente(p, C.dirDependente(p.id)));
        console.log(`Biblioteca e instalată în ${C.instaleazaDependente(p)}.`);
      } else if (p.dependente) console.log(`Biblioteca nu e instalată (--fara-dependente): fără ea, serverul pornește, dar nu se poate conecta.`);
    }
    if (p.al === 'organizatie') console.log(`E al organizației: declarat ca un cont de serviciu în ${path.join(a.organizatie, 'loc.yaml')} (§10).`);
    console.log(`Pașii omului: ${path.join(p.dir, 'instalare.md')}. Regulile lui de acord intră în fiecare loc la sesiunea următoare.`);
    return 0;
  }
  if (comanda === 'scoate') {
    if (!x) throw new Error('Folosire: node conector.js scoate <id> [--organizatie <loc>]');
    if (a.organizatie && C.retrageContul(path.resolve(a.organizatie), x)) console.log(`Contul de serviciu „${x}” e scos din ${path.join(path.resolve(a.organizatie), 'loc.yaml')}.`);
    const dir = path.join(personal, 'conectori', x);
    if (!fs.existsSync(path.join(dir, 'pachet.yaml'))) throw new Error(`Conectorul „${x}” nu e instalat la acest om.`);
    const p = C.citeste(dir);
    if (p.forma === 'propriu' && !a['fara-inregistrare']) { try { claude('mcp', 'remove', '--scope', 'user', p.server); } catch { /* nu era înregistrat */ } }
    fs.rmSync(dir, { recursive: true, force: true });
    console.log(`Conectorul „${x}” a plecat din locul personal${p.forma === 'propriu' ? ' și din aplicație' : ''}. Cheile din .env rămân: le șterge omul, dacă vrea.`);
    return 0;
  }
  throw new Error('Folosire: node conector.js stare|instaleaza|scoate|porneste … (vezi capul fișierului)');
}

try { const r = main(); if (r !== null) process.exit(r); } catch (e) { console.error(e.message); process.exit(1); }
