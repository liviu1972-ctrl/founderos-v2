#!/usr/bin/env node
'use strict';
// Interfața unei organizații (§13): serverul local al contractului și interfața instalată. Pachetele de interfață se
// fac și se publică în locul pachetelor, cu `pachet.js` (felul `interfata`); aici se pornesc și se instalează.
//
//   porneste [--loc <org>] [--port 3230] [--deschide] [--desprins]
//                       serverul pe 127.0.0.1, cu interfața organizației (cea din loc.yaml, altfel cea de bază);
//                       rămâne pornit cât e deschisă fereastra. Cu --deschide, deschide și browserul. Cu --desprins,
//                       serverul merge într-un proces al lui, comanda spune adresa și se încheie (pentru asistent)
//   opreste [--port 3230]
//                       oprește serverul pornit pe acest calculator pe portul dat
//   reporneste [--port 3230]
//                       îl oprește curat și pornește desprins același loc pe același port (după aducerea la zi)
//   stare              ce servere de interfață merg pe acest calculator
//   instaleaza <id> [--sursa <locul pachetelor>] [--loc <org>]
//                       interfața, din ultima versiune publicată, în `<org>/interfata/`, declarată în loc.yaml;
//                       `instaleaza zona-de-lucru` pornește Zona de lucru a programului, la /zona/ pe același server
//   scoate [--zona] [--loc <org>]
//                       organizația revine la interfața de bază; cu --zona, nu mai are Zona de lucru
//   comune              (la dezvoltare) aduce piesele comune ale suitei din interfața de bază în Zona de lucru a programului
//                       (rama, piesele, diagrama, logica, stilul, fontul, iconițele); un test prinde orice depărtare
//
// Locul e folderul curent sau `--loc <cale>`.

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const S = require('./nucleu/server-interfata');
const I = require('./nucleu/interfete');
const { radacina } = require('./nucleu/structura');

const VALORI = ['--loc', '--port', '--sursa'];
function argumente(argv) {
  const a = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (VALORI.includes(argv[i])) a[argv[i].slice(2)] = argv[++i];
    else if (argv[i].startsWith('--')) a[argv[i].slice(2)] = true;
    else a._.push(argv[i]);
  }
  if (a.port !== undefined) {
    a.port = Number(a.port);
    if (!Number.isInteger(a.port) || a.port < 1024 || a.port > 65535) throw new Error('--port e un număr între 1024 și 65535.');
  }
  return a;
}

// Starea serverelor pornite (pid-ul, portul și locul), în folderul dat de serverul contractului.
const DIR_STARE = () => S.dirStare();
const fisierStare = (port) => path.join(DIR_STARE(), `${port}.json`);

// Deschiderea browserului, din v1 (`tools/punte.js`, testele din `tests/punte-pornire.test.js`): pe Windows,
// PowerShell -Command lipește argumentele în textul comenzii și nu umple $args, deci adresa intră într-o singură
// comandă codată. Lansatorul rămâne legat până spune rezultatul; un PowerShell detașat poate ieși „cu succes” fără browser.
function comandaBrowser(url, platforma = process.platform) {
  if (platforma !== 'win32') return { comanda: platforma === 'darwin' ? 'open' : 'xdg-open', args: [url] };
  const script = `$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; Start-Process -FilePath '${url.replace(/'/g, "''")}'`;
  return { comanda: 'powershell.exe', args: ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')] };
}
function deschideBrowser(url, { lanseaza = spawn, timeoutMs = 10000 } = {}) {
  const c = comandaBrowser(url);
  return new Promise((rezolva, respinge) => {
    let copil;
    let ceas;
    let gata = false;
    const fin = (e) => { if (gata) return; gata = true; clearTimeout(ceas); if (e) respinge(e); else rezolva(); };
    const esec = (motiv) => new Error(`Browserul nu s-a putut deschide automat${motiv ? ` (${motiv})` : ''}.`);
    try { copil = lanseaza(c.comanda, c.args, { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] }); } catch { fin(esec()); return; }
    if (copil.stderr) copil.stderr.resume();
    copil.once('error', () => fin(esec()));
    copil.once('close', (cod) => fin(cod === 0 ? null : esec(`cod ${cod}`)));
    ceas = setTimeout(() => { fin(esec('timp depășit')); copil.kill(); }, timeoutMs);
  });
}

// Ce s-a întâmplat cu locul la pornire, înainte de prima pagină (pachetul 19).
const LA_PORNIRE = {
  sincronizat: 'Am adus locul la zi de pe GitHub înainte de pornire.',
  'la-zi': 'Locul era deja la zi cu GitHub.',
  offline: 'GitHub nu răspunde acum: pagina arată ce e pe acest calculator; recitirea încearcă din nou.',
};
async function porneste(a, { deschide = deschideBrowser, scrie = (t) => process.stdout.write(t) } = {}) {
  const loc = path.resolve(a.loc || process.cwd());
  const port = a.port ?? S.PORT; // 0: un port liber, dat de sistem (testele); raportul 20: „|| ” îl făcea 3230
  const tokenOprire = require('crypto').randomBytes(24).toString('hex');
  let curataDupa = () => {};
  // `deschide`: și pentru diagrama în fila ei, deschisă din pagină în browserul calculatorului
  // `laInvechit` (13 dec.): programul de pe disc e altul decât cel din memorie; serverul cere `reporneste` pe portul lui,
  // într-un proces desprins, care îl oprește curat și pornește unul nou, cu programul de acum
  const serv = S.creeazaServer({ loc, port, tokenOprire, deschide, laOprire: () => { curataDupa(); if (!a.faraIesire) process.exit(0); },
    laInvechit: a.laInvechit || (() => lanseazaRepornirea(serv.port)) });
  let url;
  try { url = await serv.porneste(); } catch (e) {
    if (e.code !== 'EADDRINUSE') throw e;
    if (await S.verificaInstanta({ loc, port })) {
      url = `http://127.0.0.1:${port}/`;
      if (a.deschide) await deschide(url);
      scrie(`Interfața acestui loc merge deja: ${url}${a.deschide ? '\nAm deschis-o în browser.' : ''}\n`);
      return { existent: true, url };
    }
    throw new Error(`Portul ${port} e ocupat de alt serviciu sau de interfața altui loc. Pornește cu alt port (--port ${port + 1}) sau oprește-l pe cel de acum (node interfata.js opreste --port ${port}).`);
  }
  // Zona de lucru, când e declarată, e pe același server, la /zona/ (§13); `--zona` deschide direct acolo
  const zona = serv.zona && !serv.zona.eroare ? `${url}zona/` : null;
  if (a.zona && !zona) { await serv.opreste(); throw new Error(`${path.basename(loc)} nu are Zona de lucru: node interfata.js instaleaza zona-de-lucru --loc "${loc}"`); }
  const deschisa = a.zona ? zona : url;
  fs.mkdirSync(DIR_STARE(), { recursive: true });
  fs.writeFileSync(fisierStare(serv.port), JSON.stringify({ pid: process.pid, port: serv.port, loc, la: new Date().toISOString(), oprire: tokenOprire }, null, 2));
  const curata = () => { try { const s = JSON.parse(fs.readFileSync(fisierStare(serv.port), 'utf8')); if (s.pid === process.pid) fs.rmSync(fisierStare(serv.port), { force: true }); } catch { /* deja plecat */ } };
  curataDupa = curata;
  scrie([
    `Interfața „${serv.interfata.nume}” (${serv.interfata.id} ${serv.interfata.versiune}) pentru ${path.basename(loc)}: ${url}`,
    ...(zona ? [`Zona de lucru („${serv.zona.nume}” ${serv.zona.versiune}), pentru cei care lucrează cazurile: ${zona}`] : []),
    ...(LA_PORNIRE[serv.laPornire && serv.laPornire.rezultat] ? [LA_PORNIRE[serv.laPornire.rezultat]] : []),
    `Omul de la calculator: ${serv.om}. Tot ce se scrie din interfață se scrie în numele omului de la calculator.`,
    'Serverul ascultă doar pe acest calculator (127.0.0.1). Rămâne pornit cât e deschisă fereastra; se oprește cu Ctrl+C sau cu: node interfata.js opreste',
    '',
  ].join('\n'));
  if (a.deschide) { try { await deschide(deschisa); } catch (e) { await serv.opreste(); curata(); throw e; } }
  const inchide = async () => { await serv.opreste(); curata(); process.exit(0); };
  process.once('SIGINT', inchide);
  process.once('SIGTERM', inchide);
  return { serv, url, curata };
}

// Pornirea desprinsă (`--desprins`): serverul merge într-un proces al lui, care nu ține de fereastra sau de sesiunea
// care l-a pornit. Pentru asistent, la onboarding (proba 49a: pornit în fundalul sesiunii, serverul era
// oprit odată cu ea, iar panoul rămânea fără date). Comanda așteaptă până răspunde, spune adresa și se încheie.
async function pornesteDesprins(a, { scrie = (t) => process.stdout.write(t), asteaptaMs = 10000 } = {}) {
  const loc = path.resolve(a.loc || process.cwd());
  const port = a.port ?? S.PORT;
  const url = `http://127.0.0.1:${port}/`;
  if (await S.verificaInstanta({ loc, port })) { scrie(`Interfața acestui loc merge deja: ${url}\n`); return { existent: true, url }; }
  const copil = spawn(process.execPath, [__filename, 'porneste', '--loc', loc, '--port', String(port)], { detached: true, stdio: 'ignore', windowsHide: true });
  copil.unref();
  const pana = Date.now() + asteaptaMs;
  while (Date.now() < pana) {
    await new Promise((r) => setTimeout(r, 250));
    if (await S.verificaInstanta({ loc, port })) {
      scrie(`Interfața lui ${path.basename(loc)} merge: ${url}\nRămâne pornită și după ce se închide această fereastră sau sesiune; se oprește cu: node interfata.js opreste${port === S.PORT ? '' : ` --port ${port}`}\n`);
      return { existent: false, url };
    }
  }
  throw new Error(`Interfața n-a pornit pe portul ${port}: e ocupat de alt serviciu sau de interfața altui loc. Pornește cu alt port (--port ${port + 1}) sau vezi ce merge: node interfata.js stare`);
}

// Repornirea (13 dec., §13, „Serverul, după aducerea la zi a programului”). Un server pornit rămâne zile întregi; după
// `git pull` în program ține programul vechi în memorie, dar dă pagina de pe disc, deci nouă (incidentul cu fluxul de
// valoare: pagina nouă cerea `campuri.flux`, serverul vechi nu-l știa). Oprirea curată (jetonul din fișierul de stare),
// așteptarea portului liber și pornirea desprinsă a aceluiași loc pe același port, cu programul de pe disc, fără
// variabilele sesiunii. Așteaptă cel mult `asteaptaMs` să răspundă; aruncă doar când nu are ce reporni.
async function repornesteLaPort(port, { lanseaza = spawn, asteaptaMs = 10000, pasMs = 150, eliberatMs = 10000 } = {}) {
  let s;
  try { s = JSON.parse(fs.readFileSync(fisierStare(port), 'utf8')); } catch { s = null; }
  if (!s || !s.loc) throw new Error(`Pe portul ${port} nu e niciun server de interfață pornit de pe acest calculator.`);
  await opreste({ port }, () => {});
  const liberLa = Date.now() + eliberatMs;
  while (!(await S.portLiber(port))) {
    if (Date.now() > liberLa) throw new Error(`Portul ${port} n-a rămas liber după oprire.`);
    await new Promise((r) => setTimeout(r, pasMs));
  }
  const copil = lanseaza(process.execPath, [__filename, 'porneste', '--loc', s.loc, '--port', String(port)], { detached: true, stdio: 'ignore', windowsHide: true, env: mediuServer() });
  if (copil && typeof copil.on === 'function') copil.on('error', () => {});
  if (copil && typeof copil.unref === 'function') copil.unref();
  const pana = Date.now() + asteaptaMs;
  let raspunde = false;
  while (!raspunde && Date.now() < pana) {
    await new Promise((r) => setTimeout(r, pasMs));
    raspunde = await S.verificaInstanta({ loc: s.loc, port });
  }
  return { loc: s.loc, port, url: `http://127.0.0.1:${port}/`, raspunde };
}
async function reporneste(a, scrie = (t) => process.stdout.write(t)) {
  const port = a.port || S.PORT;
  const r = await repornesteLaPort(port);
  scrie(r.raspunde ? `Am repornit interfața lui ${path.basename(r.loc)}: ${r.url}\n` : `Am oprit interfața lui ${path.basename(r.loc)} și am pornit-o din nou, dar nu răspunde încă pe portul ${port}; vezi: node interfata.js stare\n`);
  return r.raspunde ? 0 : 1;
}
// Serverul învechit își cere singur repornirea: `node interfata.js reporneste --port <p>`, într-un proces desprins (el
// îl oprește pe cel care l-a lansat), fără fereastră și fără variabilele sesiunii.
function lanseazaRepornirea(port, { lanseaza = spawn } = {}) {
  const copil = lanseaza(process.execPath, [__filename, 'reporneste', '--port', String(port)], { detached: true, stdio: 'ignore', windowsHide: true, env: mediuServer() });
  if (copil && typeof copil.on === 'function') copil.on('error', () => {});
  if (copil && typeof copil.unref === 'function') copil.unref();
  return copil;
}
// Sănătatea serverului de pe port, întreagă, sau null la orice îndoială (doar citire, cu limită de mărime și timp).
function citesteSanatatea(port) {
  return new Promise((rezolva) => {
    const req = http.get({ hostname: '127.0.0.1', port, path: '/server/sanatate', timeout: 1500, headers: { Host: `127.0.0.1:${port}` } }, (res) => {
      let text = '';
      res.on('data', (b) => { text += b; if (text.length > 4096) { req.destroy(); rezolva(null); } });
      res.on('end', () => { try { const j = JSON.parse(text); rezolva(j && typeof j === 'object' && !Array.isArray(j) ? j : null); } catch { rezolva(null); } });
    });
    req.on('timeout', () => { req.destroy(); rezolva(null); });
    req.on('error', () => rezolva(null));
  });
}

// Aplicația locului, asigurată la începutul unei sesiuni (Liviu, 22 nov.: „când deschid un chat nou, nu pornește
// interfața automat”; §13). Un server viu al acestui loc, pe orice port, rămâne cum e. Altfel se ia primul port de la
// 3230 la 3239 care nu e al altui loc și e liber, iar serverul pornește desprins, ca la `--desprins`, fără browser și
// fără variabilele sesiunii (trăiește mai mult decât ea). Așteaptă cel mult `asteaptaMs` să răspundă; dacă n-a răspuns
// încă (la pornire, serverul aduce întâi locul la zi), adresa se dă oricum. Nu aruncă: o eroare se întoarce ca stare.
// Din 13 dec., un server care „mergea” se repornește, ca la `reporneste`, când semnul programului de pe disc e cunoscut,
// serverul nu-l trimite deloc (e dinaintea acestei schimbări) sau trimite altul, nu lucrează o sesiune pornită din
// pagină (`lucreaza`) și apelantul n-a cerut `faraRepornire` (o sesiune pornită din pagină nu-și repornește serverul
// care o ține). `aveaPagina`: omul avea aplicația deschisă într-o filă, înainte de repornire. O repornire căzută lasă
// „mergea”, ca înainte.
//   { stare: 'mergea' | 'pornita' | 'repornita' | 'fara-port' | 'fara-interfata' | 'eroare', port?, url?, raspunde?, aveaPagina?, motiv? }
// Are omul aplicația deschisă într-o filă? Pagina recitește la 30 s (într-o filă din fundal, browserul o rărește spre
// un minut), deci o cerere cu cheia în ultimele `pragS` secunde înseamnă o filă deschisă. La orice îndoială: nu.
async function paginaDeschisa(port, pragS = 150) {
  const s = await citesteSanatatea(port);
  return !!(s && typeof s.pagina === 'number' && s.pagina <= pragS);
}

const PORTURI_SESIUNE =[S.PORT, S.PORT + 9];
const mediuServer = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDE|ANTHROPIC|NODE_TEST)/.test(k)));
async function asiguraInterfata(locDat, {
  lanseaza = spawn, asteaptaMs = 2000, pasMs = 150, porturi = PORTURI_SESIUNE,
  pornite = S.serverePornite, liber = S.portLiber, verifica = S.verificaInstanta,
  sanatate = citesteSanatatea, semnDisc = () => require('./nucleu/versiune').semn(), deschisa = paginaDeschisa,
  reporneste: repornire = (port) => repornesteLaPort(port, { lanseaza, asteaptaMs, pasMs }), faraRepornire = false,
} = {}) {
  try {
    const loc = fs.realpathSync(path.resolve(locDat));
    const adresa = (port) => `http://127.0.0.1:${port}/`;
    const acelasi = (x) => { try { return fs.realpathSync(x).toLowerCase() === loc.toLowerCase(); } catch { return false; } };
    // serverul locului merge: rămâne, afară de cazul în care ține un program mai vechi decât cel de pe disc (13 dec.)
    const mergea = async (port) => {
      const r = { stare: 'mergea', port, url: adresa(port) };
      if (faraRepornire) return r;
      try {
        const disc = semnDisc();
        if (!disc) return r;
        const s = await sanatate(port);
        if (!s || s.lucreaza === true) return r;
        if (Object.hasOwn(s, 'program') && s.program === disc) return r;
        const aveaPagina = !!(await deschisa(port));
        await repornire(port);
        return { stare: 'repornita', port, url: adresa(port), aveaPagina };
      } catch { return r; }
    };
    const merg = await pornite();
    const al = merg.find((s) => acelasi(s.loc));
    if (al) return mergea(Number(al.port));
    try { S.interfataDeServit(loc); } catch (e) { return { stare: 'fara-interfata', motiv: e.message }; }
    const aleAltora = new Set(merg.map((s) => Number(s.port)));
    let port = null;
    for (let p = porturi[0]; p <= porturi[1] && port === null; p++) {
      if (aleAltora.has(p)) continue;
      if (await liber(p)) port = p;
      // ocupat: poate chiar de acest loc, pornit cu starea în alt folder
      else if (await verifica({ loc, port: p })) return mergea(p);
    }
    if (port === null) return { stare: 'fara-port', motiv: `porturile ${porturi[0]}–${porturi[1]} sunt ocupate` };
    const copil = lanseaza(process.execPath, [__filename, 'porneste', '--loc', loc, '--port', String(port)], { detached: true, stdio: 'ignore', windowsHide: true, env: mediuServer() });
    if (copil && typeof copil.on === 'function') copil.on('error', () => {});
    if (copil && typeof copil.unref === 'function') copil.unref();
    const pana = Date.now() + asteaptaMs;
    let raspunde = false;
    while (!raspunde && Date.now() < pana) {
      await new Promise((r) => setTimeout(r, pasMs));
      raspunde = await verifica({ loc, port });
    }
    return { stare: 'pornita', port, url: adresa(port), raspunde };
  } catch (e) {
    return { stare: 'eroare', motiv: e.message };
  }
}

async function opreste(a, scrie = (t) => process.stdout.write(t)) {
  const port = a.port || S.PORT;
  let s;
  try { s = JSON.parse(fs.readFileSync(fisierStare(port), 'utf8')); } catch { throw new Error(`Pe portul ${port} nu e niciun server de interfață pornit de pe acest calculator.`); }
  if (!(await S.verificaInstanta({ loc: s.loc, port }))) { fs.rmSync(fisierStare(port), { force: true }); scrie(`Serverul de pe portul ${port} nu mai mergea.\n`); return 0; }
  // oprirea curată: serverul primește jetonul și se închide singur; doar dacă nu răspunde, procesul se oprește de afară
  const curat = await new Promise((rezolva) => {
    const req = http.request({ hostname: '127.0.0.1', port, path: '/server/opreste', method: 'POST', timeout: 3000, headers: { Host: `127.0.0.1:${port}`, 'x-oprire': String(s.oprire || '') } }, (res) => { res.resume(); res.on('end', () => rezolva(res.statusCode === 200)); });
    req.on('timeout', () => { req.destroy(); rezolva(false); });
    req.on('error', () => rezolva(false));
    req.end();
  });
  if (!curat) { try { process.kill(s.pid); } catch { /* deja oprit */ } }
  fs.rmSync(fisierStare(port), { force: true });
  scrie(`Am oprit interfața lui ${path.basename(s.loc)} (portul ${port})${curat ? '' : ', din afară: n-a răspuns la oprirea curată'}.\n`);
  return 0;
}

async function stare(scrie = (t) => process.stdout.write(t)) {
  const dir = DIR_STARE();
  const toate = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)) : [];
  let n = 0;
  for (const f of toate) {
    let s;
    try { s = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { continue; }
    if (await S.verificaInstanta({ loc: s.loc, port: s.port })) { n++; scrie(`merge  http://127.0.0.1:${s.port}/  ${s.loc}\n`); } else fs.rmSync(path.join(dir, f), { force: true });
  }
  if (!n) scrie('Niciun server de interfață nu merge pe acest calculator.\n');
  return 0;
}

async function main(argv = process.argv.slice(2)) {
  const a = argumente(argv);
  const [comanda, x] = a._;
  const loc = path.resolve(a.loc || process.cwd());
  if (comanda === 'porneste' && a.desprins) { await pornesteDesprins(a); return 0; }
  if (comanda === 'porneste') { await porneste(a); return null; }
  if (comanda === 'opreste') return opreste(a);
  if (comanda === 'reporneste') return reporneste(a);
  if (comanda === 'stare') return stare();
  if (comanda === 'instaleaza') {
    if (!x) throw new Error('Folosire: node interfata.js instaleaza <id> [--sursa <locul pachetelor>] [--loc <org>]');
    const sursa = path.resolve(a.sursa || path.join(radacina(loc), 'organizatii', 'pachete'));
    let dirPachet = fs.existsSync(path.join(x, 'pachet.yaml')) ? path.resolve(x) : path.join(sursa, 'interfete', x);
    // Zona de lucru vine cu programul (§13): fără una cu același nume în locul pachetelor, se ia cea a programului
    if (x === I.ZONA && !fs.existsSync(path.join(dirPachet, 'pachet.yaml'))) dirPachet = I.DIR_ZONA;
    if (!fs.existsSync(path.join(dirPachet, 'pachet.yaml'))) throw new Error(`Interfața „${x}” nu e în ${path.join(sursa, 'interfete')}.`);
    const p = I.instaleaza({ pachet: dirPachet, loc });
    if (p.aplicatie === 'sistem-de-lucru') console.log(`Zona de lucru „${p.nume}” ${p.versiune} e declarată în loc.yaml. Se deschide pe același server, la /zona/: node interfata.js porneste --loc "${loc}" --zona --deschide`);
    else console.log(`Interfața „${p.nume}” ${p.versiune} e instalată în ${path.join(loc, 'interfata')} și declarată în loc.yaml. O vezi cu: node interfata.js porneste --loc "${loc}" --deschide`);
    return 0;
  }
  if (comanda === 'scoate' && a.zona) {
    const fosta = I.scoateZona(loc);
    console.log(fosta ? `Zona de lucru „${fosta}” a plecat; procesele din baza se lucrează din chat.` : `${path.basename(loc)} nu avea Zona de lucru.`);
    return 0;
  }
  if (comanda === 'scoate') {
    const fosta = I.scoate(loc);
    console.log(fosta ? `Interfața „${fosta}” a plecat; ${path.basename(loc)} folosește din nou interfața de bază.` : `${path.basename(loc)} folosea deja interfața de bază.`);
    return 0;
  }
  if (comanda === 'comune') {
    const s = I.aduComunele();
    console.log(s.length ? `Am adus în Zona de lucru ${s.length === 1 ? 'o piesă comună' : `${s.length} piese comune`}: ${s.join(', ')}. Mărește versiunea Zonei și scrie în istoricul ei.` : 'Zona de lucru are deja piesele comune ale interfeței de bază.');
    return 0;
  }
  console.log(fs.readFileSync(__filename, 'utf8').split('\n').filter((r) => r.startsWith('//')).slice(0, 21).map((r) => r.slice(3)).join('\n'));
  return comanda ? 1 : 0;
}

if (require.main === module) {
  main().then((r) => { if (r !== null) process.exit(r); }).catch((e) => { console.error(`interfata: ${e.message}`); process.exit(1); });
}

module.exports = { main, argumente, porneste, pornesteDesprins, asiguraInterfata, paginaDeschisa, citesteSanatatea, opreste, reporneste, repornesteLaPort, lanseazaRepornirea, comandaBrowser, deschideBrowser, DIR_STARE };
