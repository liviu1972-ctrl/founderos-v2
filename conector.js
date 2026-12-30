#!/usr/bin/env node
'use strict';
// Conectorii omului de la acest calculator (§10). Pachetele lor se fac și se publică în locul pachetelor, cu
// `pachet.js` (felul `conector`); aici se instalează la om, se văd și se pornesc.
//
//   stare [--json]          conectorii cunoscuți (ai programului și ai omului), conectați sau nu, cu versiunea mai nouă
//                           a unuia instalat, și, într-un loc, capacitățile cerute de rolurile lui care lipsesc, cu pașii
//   instaleaza <id> [--sursa <locul pachetelor>] [--organizatie <loc>] [--fara-inregistrare] [--fara-dependente]
//                           conectorul, din ultima versiune publicată (locul pachetelor, o livrare într-o organizație
//                           de pe calculator sau programul: cea mai nouă), în locul personal (`conectori/<id>/`); unul
//                           propriu se înregistrează ca server MCP de utilizator; unul al organizației se declară
//                           acolo ca un cont de serviciu; unul cu `dependente_la_om: lock` primește biblioteca în
//                           profilul omului (`npm ci --ignore-scripts`, spus înainte)
//   scoate <id> [--organizatie <loc>] [--fara-inregistrare]
//                           conectorul instalat pleacă din locul personal și din aplicație; cu --organizatie,
//                           și declarația contului de serviciu din loc.yaml al organizației
//   biblioteca <id> [--json]
//                           bibliotecile npm fixate ale conectorului (instalat sau cunoscut) și versiunile stabile
//                           publicate după ele; doar citește registrul npm (comanda numită `verifica-biblioteci`)
//   porneste <folder>     lansatorul serverului unui conector propriu: îi dă doar cheile lui, din `.env` al locului
//                           personal; îl pornește aplicația, nu omul
//   usa porneste [<id>] [--la-logare] | opreste [<id>] | stare [--json]
//                           ușa unui conector propriu (`usa:` în pachet.yaml, §10): procesul care stă pornit și ascultă un
//                           serviciu (Slack); fără id, toate ușile instalate; pornește ascunsă, cu jurnalul în profilul omului
//   usa la-logare instaleaza | scoate | stare
//                           scurtătura din folderul Startup care pornește ușile la logarea în Windows, fără fereastră
//   usa ruleaza <folder>    procesul ușii (îl pornește `usa porneste`, nu omul)
//
// Locul e folderul curent sau `--loc <cale>`; locul personal e cel de lângă el (§5).

const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const C = require('./nucleu/conectori');
const U = require('./nucleu/usa');
const { locPersonal, radacina } = require('./nucleu/structura');
const { citesteRoluri, numeInText } = require('./nucleu/harta');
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
  // ușa (§10, S86): dacă merge și de când
  // autorizarea la serviciu (Gmail secundar, 7 dec.): legat, cu adresa, sau de reconectat, fără nicio cheie
  const legatura = (p) => { try { const A = require(path.join(p.dir, p.autorizare)); const s = A.stare({}); return { ...s, rand: A.randStare ? A.randStare(s) : (s.legat ? `legat: ${s.cont || ''}` : 'nelegat') }; } catch (e) { return { legat: false, rand: `starea nu se citește: ${e.message}` }; } };
  // asocierea WhatsApp-ului (7 dec.): programul de instalare sare peste ea când e făcută
  const asociere = (p) => (p.id === 'whatsapp' && p.instalat ? { asociere: require('./nucleu/starea-legaturilor').asociereaWhatsapp(), biblioteca: C.areBiblioteca(p) } : {});
  const randuri = pachete.map((p) => ({ id: p.id, nume: p.nume, forma: p.forma, capacitati: p.capacitati, conectat: C.conectat(p, config), stare: C.stareConector(p, config) || 'lipsa', instalare: path.join(p.dir, 'instalare.md'), ...(p.usa && p.instalat ? { usa: U.stare(p) } : {}), ...(p.autorizare && p.instalat ? { autorizare: legatura(p) } : {}), ...asociere(p) }));
  // versiunea mai nouă a unui conector instalat, din oricare sursă de pe calculator (13 dec.)
  for (const n of C.versiuniNoi(personal)) { const r = randuri.find((y) => y.id === n.id); if (r) r.versiune_noua = { ...n, comanda: C.comandaLaZi(n, PROGRAM) }; }
  const esteLoc = fs.existsSync(path.join(loc, 'loc.yaml'));
  const cunoscute = C.cunoscute(personal);
  // un conector al organizației declarat la alt om: la cine stă, nu pașii de instalare (13 dec.)
  const conturi = esteLoc ? (require('./nucleu/yaml').parseaza(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8')) || {}).conturi_de_serviciu || [] : [];
  // „agentul Yobi”, niciodată „Yobi” singur (proba 122)
  const lipsa = esteLoc ? C.capacitatiLipsa(citesteRoluri(loc).filter((r) => !r.pregatit).map((r) => ({ ...r, nume: numeInText(r) })), cunoscute, config, { conturi, om: omulDeAici(loc).om }) : [];
  if (json) { console.log(JSON.stringify({ conectori: randuri, lipsa }, null, 1)); return 0; }
  for (const r of randuri) {
    // din contul Claude (8 dec.): și „de reconectat” („Needs authentication”) și „nu se știe” (nicio sursă încă)
    console.log(`${{ legat: 'conectat', de_reconectat: 'de reconectat (aplicația Claude: Setări → Conectori, „Connect”)', nu_stiu: 'nu se știe' }[r.stare] || 'lipsește'}  ${r.id} (${r.nume}, ${r.forma}): ${r.capacitati.join(', ')}`);
    if (r.versiune_noua) console.log(`          versiune mai nouă: ${r.versiune_noua.noua}; ai ${r.versiune_noua.are}${r.versiune_noua.fel === 'livrare' ? ` (livrată în organizația „${C.numeleOrganizatiei(r.versiune_noua.organizatie)}”)` : ''}. Se aduce la zi cu: ${r.versiune_noua.comanda}`);
    if (r.usa) console.log(`          ${U.randStare(r.usa)}`);
    if (r.autorizare) console.log(`          ${r.autorizare.rand}`);
    if (r.biblioteca === false) console.log('          biblioteca lipsește de pe acest calculator: rulezi din nou instalarea conectorului');
    if (r.asociere) console.log(`          ${r.asociere.asociat ? `asociat${r.asociere.asociat_la ? ` din ${r.asociere.asociat_la.slice(0, 10)}` : ''}` : 'neasociat: „Asociază” în Legăturile aplicației'}`);
  }
  if (esteLoc) {
    if (!lipsa.length) console.log('\nRolurile locului au toate capacitățile cerute.');
    for (const x of lipsa) {
      console.log(`\nLipsește „${x.capacitate}”, cerută de ${x.roluri.join(', ')}.`);
      if (!x.pachete.length) { console.log('  Niciun conector cunoscut nu o acoperă: se face unul în locul pachetelor („vreau un conector nou”).'); continue; }
      for (const k of x.laAltOm || []) console.log(`  ${(cunoscute.find((y) => y.id === k.id) || { nume: k.id }).nume}: e al organizației, cu cheia la ${k.la} (cont de serviciu); nu se instalează aici, iar ce îl cere se face la ${k.la}.`);
      for (const id of x.pachete.filter((i) => !(x.laAltOm || []).some((k) => k.id === i))) {
        const p = cunoscute.find((y) => y.id === id);
        console.log(`  ${p.nume}: ${fs.readFileSync(path.join(p.dir, 'instalare.md'), 'utf8').split('\n').filter((r) => /^\d+\.\s/.test(r)).join(' ')}`);
      }
    }
  }
  return 0;
}

// Ușile (§10): pornirea, oprirea, starea și pornirea la logare. Comenzile asincrone întorc o promisiune.
function usa(a, personal) {
  const [, ce, x] = a._;
  if (ce === 'ruleaza') {
    U.ruleaza(path.resolve(x || '')).catch((e) => { console.error(e.message); process.exit(1); });
    return null;
  }
  if (ce === 'la-logare') {
    const L = require('./nucleu/pornire-la-logare');
    const s = x === 'instaleaza' ? L.instaleaza(PROGRAM) : x === 'scoate' ? L.scoate(PROGRAM) : L.stare(PROGRAM);
    console.log(s.exista ? `Ușile pornesc la logarea în Windows, fără fereastră (${s.scurtatura}).` : 'Ușile nu pornesc la logare; le pornește `node conector.js usa la-logare instaleaza`, rulat în Terminal.');
    return 0;
  }
  const toate = U.cuUsa(personal);
  const alese = x ? toate.filter((p) => p.id === x) : toate;
  if (x && !alese.length) throw new Error(`Conectorul „${x}” nu e instalat la acest om sau nu are ușă.`);
  if (ce === 'stare') {
    const s = alese.map((p) => U.stare(p));
    if (a.json) console.log(JSON.stringify(s, null, 1));
    else if (!s.length) console.log('Niciun conector instalat nu are ușă.');
    else for (const y of s) console.log(`${y.nume}: ${U.randStare(y)}.`);
    return 0;
  }
  if (ce === 'porneste' || ce === 'opreste') {
    (async () => {
      for (const p of alese) {
        const s = ce === 'porneste' ? await U.porneste(p.dir) : await U.opreste(p.dir);
        if (!a['la-logare'] || !s.merge) console.log(`${p.nume}: ${s.deja ? (s.merge ? 'ușa mergea deja; ' : 'ușa era deja oprită; ') : ''}${U.randStare(s)}.${s.nepornita ? ` Jurnalul ei: ${U.caiUsa(p.id).jurnal}.` : ''}`);
      }
      if (!alese.length && !a['la-logare']) console.log('Niciun conector instalat nu are ușă.');
      process.exit(0);
    })().catch((e) => { console.error(e.message); process.exit(1); });
    return null;
  }
  throw new Error('Folosire: node conector.js usa porneste [<id>] | opreste [<id>] | stare | la-logare instaleaza|scoate|stare');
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
  if (comanda === 'usa') return usa(a, personal);
  if (comanda === 'instaleaza') {
    if (!x) throw new Error('Folosire: node conector.js instaleaza <id> [--sursa <locul pachetelor>]');
    const rad = radacina(fs.existsSync(path.join(loc, 'loc.yaml')) ? loc : path.join(loc, 'x'));
    const sursa = path.resolve(a.sursa || path.join(rad, 'organizatii', 'pachete'));
    // trei surse (13 dec.): locul pachetelor, livrările din organizațiile de pe calculator, programul
    const dirPachet = fs.existsSync(path.join(x, 'pachet.yaml')) ? path.resolve(x) : C.sursaDe(x, sursa, rad);
    if (!dirPachet) throw new Error(`Conectorul „${x}” nu e nici în ${path.join(sursa, 'conectori')}, nici livrat într-o organizație de pe acest calculator (${path.join(rad, 'organizatii', '<organizatie>', 'conectori')}), nici printre cei care vin cu programul (${C.INCLUSI}).`);
    const livrat = fs.existsSync(path.join(dirPachet, C.LIVRARE)) ? C.numeleOrganizatiei(path.dirname(path.dirname(dirPachet))) : null;
    const p = C.instaleaza({ pachet: dirPachet, personal, organizatie: a.organizatie ? path.resolve(a.organizatie) : null, om: omulDeAici(personal).om });
    console.log(`Conectorul „${p.id}” ${p.versiune} e instalat în ${path.join(personal, 'conectori', p.id)}${livrat ? `, din livrarea în organizația „${livrat}”` : ''}.`);
    if (p.forma === 'propriu') {
      const neclasificate = (p.unelte || []).filter((u) => !Object.values(p.actiuni).flat().includes(u));
      console.log(`Uneltele serverului: ${(p.unelte || []).join(', ')}${neclasificate.length ? `; neclasificate, deci la „întreabă”: ${neclasificate.join(', ')}` : ''}.`);
      if (!a['fara-inregistrare']) {
        try { claude('mcp', 'remove', '--scope', 'user', p.server); } catch { /* nu era înregistrat */ }
        claude('mcp', 'add', '--scope', 'user', p.server, '--', ...C.comandaServer(PROGRAM, p.dir));
        console.log(`Serverul „${p.server}” e înregistrat la nivel de utilizator: merge în orice loc, din sesiunea următoare.`);
      }
      if (p.chei.length) console.log(`Cheile lui stau în ${path.join(personal, '.env')} (în afara Git): ${p.chei.map((k) => `${k}=…`).join(', ')}. Le scrie omul, nu sesiunea.`);
      if (p.autorizare) console.log(`Legarea contului o face omul, o dată: node "${path.join(p.dir, p.autorizare)}" conecteaza (se deschide pagina serviciului în browser).`);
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
  if (comanda === 'biblioteca') {
    if (!x) throw new Error('Folosire: node conector.js biblioteca <id> [--json]');
    const instalat = path.join(personal, 'conectori', x);
    const dir = fs.existsSync(path.join(instalat, 'pachet.yaml')) ? instalat : C.sursaDe(x, path.join(radacina(personal), 'organizatii', 'pachete'));
    if (!dir) throw new Error(`Conectorul „${x}” nu e nici instalat, nici cunoscut.`);
    C.biblioteci(C.citeste(dir)).then((lista) => {
      if (a.json) console.log(JSON.stringify(lista, null, 1));
      else if (!lista.length) console.log(`Conectorul „${x}” n-are biblioteci npm.`);
      else for (const b of lista) console.log(`${b.nume}: fixată ${b.fixata}; ${b.mai_noi.length ? `publicate după ea: ${b.mai_noi.map((v) => `${v.versiune} (${v.data})`).join(', ')}` : 'nimic publicat după ea'}.`);
    }).catch((e) => { console.error(`Registrul npm nu s-a putut citi: ${e.message}`); process.exitCode = 1; });
    return null;
  }
  if (comanda === 'scoate') {
    if (!x) throw new Error('Folosire: node conector.js scoate <id> [--organizatie <loc>]');
    if (a.organizatie && C.retrageContul(path.resolve(a.organizatie), x)) console.log(`Contul de serviciu „${x}” e scos din ${path.join(path.resolve(a.organizatie), 'loc.yaml')}.`);
    const dir = path.join(personal, 'conectori', x);
    if (!fs.existsSync(path.join(dir, 'pachet.yaml'))) throw new Error(`Conectorul „${x}” nu e instalat la acest om.`);
    const p = C.citeste(dir);
    // S84: un conector cu ușă se scoate fără să lase o ușă pornită fără pachet
    if (p.usa && U.stare(p).merge) spawnSync(process.execPath, [__filename, 'usa', 'opreste', p.id, '--loc', personal], { stdio: 'inherit', windowsHide: true });
    if (p.forma === 'propriu' && !a['fara-inregistrare']) { try { claude('mcp', 'remove', '--scope', 'user', p.server); } catch { /* nu era înregistrat */ } }
    fs.rmSync(dir, { recursive: true, force: true });
    console.log(`Conectorul „${x}” a plecat din locul personal${p.forma === 'propriu' ? ' și din aplicație' : ''}. Cheile din .env rămân: le șterge omul, dacă vrea.`);
    return 0;
  }
  throw new Error('Folosire: node conector.js stare|instaleaza|scoate|porneste … (vezi capul fișierului)');
}

try { const r = main(); if (r !== null) process.exit(r); } catch (e) { console.error(e.message); process.exit(1); }
