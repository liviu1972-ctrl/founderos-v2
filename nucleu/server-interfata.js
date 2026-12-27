'use strict';
// Serverul local al contractului (§13): singurul drum dintre o interfață și un loc. Ascultă doar pe 127.0.0.1 și dă
// instantaneul, lista operațiilor, execuția lor și fișierele interfeței instalate în organizație. Nu ține date, nu
// are reguli, nu iese în rețea și nu are secrete; scrie doar prin `nucleu/contract.js`, mereu ca omul de la calculator.
//
// Paza e cea a Punții din v1 (`punte/server.js`, testele din `tests/punte-serviciu.test.js`): gazda, originea și
// cererile din alt site se refuză; pagina primește o cheie la fiecare pornire și o trimite la fiecare cerere (`x-cheie`);
// CSP doar „self”, deci nici în browser pagina nu iese în rețea; `no-store`; corpul cererii are o limită; `sanatate`
// spune, fără căi, ce loc servește, ca a doua pornire să-l recunoască.
//
//   GET  /contract/instantaneu[?inchise=<zile>|?tot=1]
//   GET  /contract/operatii
//   POST /contract/operatie/<nume>         corpul: intrarea operației (fără `de`: scrie omul de la calculator)
//   GET  /contract/sesiuni-jurnal          1.20: sesiunea de Jurnal deschisă a organizației și cele încheiate (doar citire)
//   GET  /server/despre                    omul de la calculator, locul, interfața, Zona de lucru, comanda de chat, versiunea programului
//   GET  /server/versiuni                  7 dec. (§22): jurnalul versiunilor, contractul pe scurt, ecranul; din 12 dec., și pașii mari; doar citire
//   GET  /server/profil                    1.9: modelul panoului de onboarding (nucleu/profil.js), doar în locul personal
//   GET  /server/memorie?rol=<id>[&istoric=1&cauta=<cuvinte>]   1.12: memoria agentului unui rol (doar citire), la
//                                          cerere; cu `istoric=1`, istoricul caietului, cu căutare
//   GET  /server/memoria-organizatiei      1.13: memoria întreagă a organizației (doar citire), la cerere
//   GET  /server/dimineata                 1.13: rândurile de dimineață ale omului de la calculator (și „Țin de”, în personal)
//   GET  /server/afisare, POST /server/afisare   1.10: afișarea (tema, mărimea, rândurile), pe calculator (nucleu/afisare.js)
//   GET  /server/afisare.css, /server/afisare.js  1.10: foaia și scriptul afișării, puse de server în fiecare index.html
//   GET  /server/poza/<rol>                fața agentului: `roluri/<rol>/poza.png` (.jpg, .jpeg, .webp) al locului, cel
//                                          mult 2 MB; fără cheie doar din pagina acestui server (un <img>), 22 nov.
//   POST /server/setari                    { prima_pagina, vedere_proces, ateliere, recitire, versiune_vazuta, deschidere }:
//                                          setările omului, în personal\setari.yaml (§5, 1.4, 1.5); `recitire` și
//                                          `deschidere` (7 dec.) vin în /server/despre
//   POST /server/sesiune, GET /server/sesiune/<id>   sesiunea rolului pe un element, cu textul omului (pachetul 17)
//   GET  /contract/propuneri, GET /contract/proces-la?proces=<id>&la=<zi>   1.6: propunerile; procesul de la o dată
//   POST /server/propunere                 { text, proces?, propunere?, loc?, din?, imagine? }: agentul schimbă o propunere
//   POST /server/propunere/<id>/(pastreaza|renunta|trimite)   „Păstrează” (admin), „Renunță”, „Trimite ca observație”
//   POST /server/propunere/gest            { proces, propunere?, fel: muta|redenumeste|adauga|sterge, activitate?, rol?,
//                                          titlu?, unde?: { sub, dupa }, intoarcere?, benzi? }: un gest cu mouse-ul (2.42.0)
//   POST /server/propunere/<id>/inapoi     „Înapoi un pas”: ultimul gest se dă înapoi
//   POST /server/bagheta                   o propunere de text: „mai clar”, „pașii din text”, „gata când” (v1); din 1.16,
//                                          și refacerea unui lucru pregătit: { cerere: refa, fel, cheie, rand }
//   GET  /contract/gesturi                 1.16: lista felurilor de lucru pregătit, cu gesturile (nucleu/pregatite.js)
//   GET  /server/subiect, POST /server/subiect { fel, cheie }, POST /server/subiect/scoate   1.16: subiectul pentru
//                                          chat („Discut în chat”), în .git, dat o dată primului mesaj (nucleu/subiect.js)
//   POST /server/sincronizare[?tot=1]      aduce și trimite, fără să salveze lucrul altor sesiuni; cu `tot=1` (butonul
//                                          „Reîmprospătează”), instantaneul următor reface și verificarea instalării
//   GET  /server/destinatari               destinatarii omului pe reguli (cu `pentru` și canalele fiecăruia, fără
//                                          adrese) și trimiterile fără acord din 30 de zile, doar în locul personal, în
//                                          afara contractului (22 nov., §11)
//   GET  /server/legaturi                  legăturile omului (ușile, WhatsApp, conectorii din cont, ceasul) și salvarea
//                                          locului, doar citire, în afara contractului (7 dec.; nucleu/starea-legaturilor.js)
//   POST /server/legaturi/porneste         { id }: pornește o ușă a omului, ca `conector.js usa porneste <id>`
//   POST /server/legaturi/reconecteaza     { id }: pornește reconectarea unui conector propriu (Gmail secundar: pagina
//                                          serviciului în browser; WhatsApp: Chrome cu codul), una odată (7 dec.)
//   GET  /server/activitate                activitatea mea peste toate locurile omului, doar citire (pachetul 19);
//                                          din 1.8, cu rândurile Paginii omului, nivelul și adresa fiecărui loc
//   GET  /server/destinatii                ce poate primi fiecare organizație a omului de pe acest calculator (cazuri
//                                          fără ștafetă, procese, proiecte cu livrabile); doar în locul personal, doar
//                                          citire, în afara contractului (19 dec.; nucleu/destinatii.js)
//   POST /server/task-organizatie          { loc, titlu, proiect?, ziLucru?, durataMin? }: taskul scris într-o
//                                          organizație, prin `task.creeaza` (nivelul 1); din 19 dec., și fără proiect
//   POST /server/opreste                   oprirea curată, cu jetonul din fișierul de stare (nu cu cheia paginii)
//   GET  /server/sanatate                  din 13 dec., și `program` (semnul programului de la pornire) și `lucreaza`
//   GET  /, /<fișier>                      pagina interfeței (aplicația founderOS); pe un server învechit (programul de
//                                          pe disc e altul, 13 dec.), `index.html` e pagina de așteptare, 503, cât repornește
//   GET  /zona/, /zona/<fișier>            pagina Zonei de lucru, când e declarată în loc.yaml (§13)

const fs = require('fs');
const path = require('path');
const http = require('http');
const net = require('net');
const os = require('os');
const crypto = require('crypto');
const C = require('./contract');
const I = require('./interfete');
const { omulDeAici } = require('./om');
const { ID } = require('./structura');
const { creeazaSesiuni, creeazaBagheta, textPropunere, areAgent } = require('./sesiune-interfata');
const Pr = require('./propuneri');
const { sincronizeaza } = require('./sincronizare');
const { activitateaCuPorturi, locurileOmului } = require('./activitate');
const A = require('./afisare');

const SERVICIU = 'founderos-interfata';
const PORT = 3230;
const CORP_MAX = 1024 * 1024;
// O imagine adusă pentru diagramă (cel mult 8 MB), în base64, încape în corpul unei cereri de propunere.
const IMAGINE_MAX = 12 * 1024 * 1024;
const FISIER_MAX = 16 * 1024 * 1024;
const CAMPURI_AUTOR = ['de', 'sesiune', 'rol', 'client'];
// Codul HTTP al fiecărui cod de eroare al contractului; corpul rămâne forma contractului.
// o filă separată a diagramei e „deschisă” cât a dat semn în ultimele secunde (dă unul la 2 secunde)
const SEPARAT_VIE_MS = 7000;
const HTTP = { validare: 400, interzis: 403, inexistent: 404, conflict: 409, indisponibil: 503 };
const POLITICA = "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";

// Amprenta locului, fără cale: a doua pornire află dacă locul ei e deja servit pe port (v1, `identitateOS`).
function amprenta(loc) {
  const r = fs.realpathSync(loc);
  return crypto.createHash('sha256').update(`${SERVICIU}\0${process.platform === 'win32' ? r.toLowerCase() : r}`).digest('hex');
}

const eroare = (cod, mesaj, camp = null) => ({ eroare: { cod, mesaj, camp, actual: null } });
// Comanda cu care omul deschide sesiunea în loc: merge și în PowerShell, și în Bash.
const comandaChat = (loc) => `cd "${loc}"; claude`;

// Interfața pe care o servește locul; aruncă, cu motivul, când nu are ce servi. Aceeași verificare la pornirea
// serverului și înainte de pornirea lui la începutul sesiunii (`interfata.js`, `asiguraInterfata`).
function interfataDeServit(loc) {
  if (!fs.existsSync(path.join(loc, 'loc.yaml'))) throw new Error(`${loc} nu e un loc founderOS (lipsește loc.yaml).`);
  const interfata = I.aLocului(loc);
  if (interfata.eroare) throw new Error(interfata.eroare);
  if (!require('../contract/verifica').compatibil(interfata.contract)) throw new Error(`Interfața „${interfata.id}” cere contractul ${interfata.contract}, iar programul are ${C.VERSIUNE}: nu se deschide (contract/README.md, regula 3).`);
  return interfata;
}

// Pagina de așteptare (13 dec.): serverul ține programul vechi în memorie, iar cel de pe disc e altul; în locul paginii
// (care ar fi cea nouă, peste un server vechi), un text scurt care se reîncarcă singur, fără script.
const ASTEPTARE = '<!DOCTYPE html>\n<html lang="ro"><head><meta charset="utf-8"><meta http-equiv="refresh" content="2"><title>founderOS</title></head>'
  + '<body style="font-family:system-ui,sans-serif;margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f7f7f5;color:#222">'
  + '<p style="font-size:1.25rem;max-width:32rem;padding:0 1.5rem;line-height:1.5">Programul a fost adus la zi. Aplicația repornește, durează câteva secunde.</p></body></html>\n';
// După ce a chemat repornirea, serverul dă pagina de așteptare cel mult atât; dacă tot n-a plecat (repornirea a căzut),
// dă din nou pagina, ca înainte, ca omul să nu rămână într-un cerc de reîncărcări.
const ASTEPTARE_MS = 30000;

function creeazaServer({ loc, port = PORT, om = null, tokenOprire = null, claudeExe = null, laOprire = null, deschide = null, laInvechit = null, semn = null, ceasMs = 60000 }) {
  loc = fs.realpathSync(loc);
  // Serverul, după aducerea la zi a programului (13 dec., §13): semnul programului de pe disc la pornire și acum
  // (`nucleu/versiune.js`, `semn`). „Învechit”: amândouă cunoscute și diferite.
  const semnAcum = semn || (() => require('./versiune').semn());
  const semnPornire = semnAcum();
  const interfata = interfataDeServit(loc);
  const pagina = path.join(interfata.dir, 'pagina');
  // Zona de lucru (§13), la /zona/, doar unde e declarată; una care nu se potrivește nu oprește aplicația founderOS
  let zona = I.aZonei(loc);
  if (zona && !zona.eroare && !require('../contract/verifica').compatibil(zona.contract)) zona = { ...zona, eroare: `Zona de lucru „${zona.id}” cere contractul ${zona.contract}, iar programul are ${C.VERSIUNE}.` };
  const paginaZonei = zona && !zona.eroare ? path.join(zona.dir, 'pagina') : null;
  // ziua ultimei schimbări a unei interfețe venite cu programul (panoul versiunii, 7 dec.); a unei interfețe din locul
  // pachetelor nu se știe de aici
  const V = require('./versiune');
  const ziuaPachetului = (x) => (x && x.dinProgram ? V.ziua(undefined, path.relative(V.PROGRAM, path.join(x.dir, 'pachet.yaml')).split(path.sep).join('/')) : null);
  const ziuaEcranului = () => ({ aplicatie: ziuaPachetului(interfata), zona: paginaZonei ? ziuaPachetului(zona) : null });
  const eu = om || omulDeAici(loc).om;
  const autor = { de: `om:${eu}`, client: `interfata:${interfata.id}` };
  const cheie = crypto.randomBytes(32).toString('hex');
  const id = amprenta(loc);
  // diagramele deschise în fila lor (vezi /server/diagrama-separata): doar în memorie, cât merge serverul
  const separate = new Map();

  const gazde = () => new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
  const origini = () => new Set([`http://127.0.0.1:${port}`, `http://localhost:${port}`]);
  const trimite = (res, cod, date, tip = 'application/json; charset=utf-8') => {
    res.writeHead(cod, { 'Content-Type': tip, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': POLITICA, 'Referrer-Policy': 'no-referrer' });
    res.end(typeof date === 'string' || Buffer.isBuffer(date) ? date : JSON.stringify(date));
  };
  const corp = (req, max = CORP_MAX) => new Promise((rezolva, respinge) => {
    const bucati = [];
    let n = 0;
    req.on('data', (b) => { n += b.length; if (n > max) { respinge(Object.assign(new Error('Cererea e prea mare.'), { http: 413 })); req.destroy(); return; } bucati.push(b); });
    req.on('end', () => { try { rezolva(bucati.length ? JSON.parse(Buffer.concat(bucati).toString('utf8')) : {}); } catch { respinge(Object.assign(new Error('Corpul cererii nu e JSON.'), { http: 400 })); } });
    req.on('error', respinge);
  });
  let paginaLa = 0; // ultima cerere cu cheia paginii
  const cheiaE = (primita) => { const a = Buffer.from(String(primita || '')); const b = Buffer.from(cheie); return a.length === b.length && crypto.timingSafeEqual(a, b); };

  // Pagina interfeței: `index.html` primește cheia ca meta (fără script în linie), restul se dă cum e. Sub /zona/,
  // pagina Zonei de lucru, cu aceeași cheie (aceeași pază, același om de la calculator).
  function fisier(res, pathname) {
    const laZona = pathname === '/zona' || pathname.startsWith('/zona/');
    if (laZona && !paginaZonei) return trimite(res, 404, eroare('inexistent', zona && zona.eroare ? zona.eroare : 'Organizația nu are Zona de lucru (interfata.js instaleaza zona-de-lucru).'));
    if (pathname === '/zona') { res.writeHead(302, { Location: '/zona/', 'Cache-Control': 'no-store' }); res.end(); return undefined; }
    const radacinaPaginii = laZona ? paginaZonei : pagina;
    const cerut = laZona ? pathname.slice('/zona'.length) : pathname;
    let rel;
    try { rel = decodeURIComponent(cerut === '/' ? '/index.html' : cerut).slice(1); } catch { return trimite(res, 400, eroare('validare', 'Adresă greșită.')); }
    // 13 dec.: pe un server învechit, fără sesiune în lucru, pagina de așteptare, iar repornirea pornește acum
    if (rel === 'index.html' && verificaInvechit() && deAsteptare()) return trimite(res, 503, ASTEPTARE, 'text/html; charset=utf-8');
    const ext = path.extname(rel).toLowerCase();
    const abs = path.resolve(radacinaPaginii, rel);
    if (rel.includes('..') || rel.includes('\0') || !abs.startsWith(radacinaPaginii + path.sep) || !I.TIPURI[ext]) return trimite(res, 404, eroare('inexistent', 'Nu există.'));
    let info;
    try { info = fs.statSync(abs); } catch { return trimite(res, 404, eroare('inexistent', 'Nu există.')); }
    if (!info.isFile() || info.size > FISIER_MAX) return trimite(res, 404, eroare('inexistent', 'Nu există.'));
    const date = fs.readFileSync(abs);
    // 1.10: și afișarea (foaia și scriptul servite), înaintea foilor interfeței, ca nicio interfață să n-o poată uita
    if (rel === 'index.html') return trimite(res, 200, date.toString('utf8').replace(/<head>/i, `<head>${A.IN_PAGINA(cheie)}`), I.TIPURI[ext]);
    return trimite(res, 200, date, I.TIPURI[ext]);
  }

  async function ruta(req, res) {
    const url = new URL(req.url, `http://127.0.0.1:${port}`);
    if (!gazde().has(String(req.headers.host || ''))) return trimite(res, 403, eroare('interzis', 'Gazdă nepermisă.'));
    if (req.headers.origin && !origini().has(req.headers.origin)) return trimite(res, 403, eroare('interzis', 'Origine nepermisă.'));
    if (req.headers['sec-fetch-site'] === 'cross-site') return trimite(res, 403, eroare('interzis', 'Cerere din alt site refuzată.'));
    const p = url.pathname;
    // `pagina`: de câte secunde a cerut ultima oară ceva o pagină deschisă (cu cheia; pagina recitește la 30 s), sau
    // null; din ea află pornirea sesiunii dacă omul are aplicația deschisă într-o filă (23 nov.)
    // 13 dec.: și `program`, semnul programului cu care a pornit serverul (sau null), și `lucreaza`, cât o sesiune pornită
    // din pagină e în lucru; din ele, chatul nou află dacă serverul e dinaintea aducerii la zi și dacă îl poate reporni
    if (req.method === 'GET' && p === '/server/sanatate') return trimite(res, 200, { serviciu: SERVICIU, versiune: 1, loc: id, contract: C.VERSIUNE, pagina: paginaLa ? Math.round((Date.now() - paginaLa) / 1000) : null, program: semnPornire || null, lucreaza: sesiuni.ocupata() });
    // 1.10: foaia și scriptul afișării, puse în fiecare pagină; se încarcă din <head>, deci fără cheie (n-au nimic
    // secret: doar alegerile de afișare de pe calculator). Gazda, originea și cererile din alt site s-au păzit mai sus.
    if (req.method === 'GET' && p === '/server/afisare.css') return trimite(res, 200, A.css(), 'text/css; charset=utf-8');
    if (req.method === 'GET' && p === '/server/afisare.js') return trimite(res, 200, A.script(A.citeste()), 'text/javascript; charset=utf-8');
    // Fața agentului (22 nov., §7, §13): o cere un <img>, care nu poate trimite cheia. Deci cheia sau o cerere a
    // browserului din pagina acestui server (`Sec-Fetch-Site: same-origin`; o pagină de pe alt port e „same-site” și se
    // refuză), cu `Cross-Origin-Resource-Policy: same-origin`. Doar `roluri/<rol>/poza.*` al locului (agentul.pozaRolului).
    const laPoza = /^\/server\/poza\/([^/]*)$/.exec(p);
    if (laPoza) {
      if (req.method !== 'GET') return trimite(res, 405, eroare('validare', 'Poza se citește, nu se scrie.'));
      if (req.headers['sec-fetch-site'] !== 'same-origin' && !cheiaE(req.headers['x-cheie'])) return trimite(res, 403, eroare('interzis', 'Poza se ia doar din pagina acestui server.'));
      // 1.21: fața unui rol personal (asistentul omului, care vine cu el în organizație) se ia din locul lui personal
      const gasita = !ID.test(laPoza[1]) ? null : require('./agentul').pozaRolului(loc, laPoza[1])
        || (/^personal-/.test(laPoza[1]) ? require('./agentul').pozaRolului(require('./structura').locPersonal(loc), laPoza[1]) : null);
      let date = null;
      try { date = gasita ? fs.readFileSync(gasita.abs) : null; } catch { date = null; }
      if (!date || date.length > require('./agentul').POZA_MAX) return trimite(res, 404, eroare('inexistent', 'Rolul n-are poză.'));
      res.writeHead(200, { 'Content-Type': gasita.tip, 'Content-Length': date.length, 'Cache-Control': 'private, max-age=604800', 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin', 'Content-Security-Policy': POLITICA, 'Referrer-Policy': 'no-referrer' });
      res.end(date);
      return undefined;
    }
    // iconița filei: n-o are nicio interfață; browserul o cere oricum, iar un 404 lasă o eroare în consolă (raportul 118)
    if (req.method === 'GET' && p === '/favicon.ico') { res.writeHead(204, { 'Cache-Control': 'private, max-age=604800' }); res.end(); return undefined; }
    if (!p.startsWith('/contract/') && !p.startsWith('/server/')) {
      if (req.method !== 'GET') return trimite(res, 405, eroare('validare', 'Pagina se citește, nu se scrie.'));
      return fisier(res, p);
    }
    // Oprirea curată (pachetul 17): `interfata.js opreste` trimite jetonul scris la pornire în fișierul de stare al
    // omului; serverul se închide singur și procesul iese cu 0 (pe Windows, un `kill` ieșea cu 1).
    if (req.method === 'POST' && p === '/server/opreste') {
      const dat = Buffer.from(String(req.headers['x-oprire'] || ''));
      const bun = tokenOprire ? Buffer.from(tokenOprire) : null;
      if (!bun || dat.length !== bun.length || !crypto.timingSafeEqual(dat, bun)) return trimite(res, 403, eroare('interzis', 'Oprirea cere jetonul de pe acest calculator.'));
      trimite(res, 200, { oprit: true });
      setImmediate(() => { opresteCeasul(); server.close(() => { if (laOprire) laOprire(); }); if (server.closeAllConnections) server.closeAllConnections(); });
      return undefined;
    }
    // `camp: 'cheie'` (13 dec.): pagina deosebește cheia veche (serverul a fost repornit) de celelalte refuzuri și se reîncarcă
    if (!cheiaE(req.headers['x-cheie'])) return trimite(res, 403, eroare('interzis', 'Cheia paginii lipsește sau e greșită: reîncarcă pagina.', 'cheie'));
    paginaLa = Date.now();

    if (req.method === 'GET' && p === '/contract/instantaneu') {
      const inchise = url.searchParams.has('inchise') ? Number(url.searchParams.get('inchise')) : undefined;
      if (inchise !== undefined && !(Number.isFinite(inchise) && inchise >= 0)) return trimite(res, 400, eroare('validare', '„inchise” cere un număr de zile, de la 0 în sus.', 'inchise'));
      return trimite(res, 200, C.instantaneu(loc, { tot: url.searchParams.get('tot') === '1', inchise, om: eu, instalarea: instalareaTinuta }));
    }
    if (req.method === 'GET' && p === '/contract/operatii') return trimite(res, 200, C.operatii());
    // 1.16 (lucrul pregătit, raportul 105): lista felurilor și a gesturilor, o dată la încărcarea paginii
    if (req.method === 'GET' && p === '/contract/gesturi') return trimite(res, 200, { contract: C.VERSIUNE, feluri: require('./pregatite').publica() });
    // 1.6 (diagrama, partea a doua): propunerile omului și cele atașate observațiilor; procesul la o dată din trecut
    if (req.method === 'GET' && p === '/contract/propuneri') return trimite(res, 200, C.propunerile(loc, { om: eu, vie: sesiuni.vie }));
    if (req.method === 'GET' && p === '/contract/proces-la') {
      try { return trimite(res, 200, C.procesLa(loc, url.searchParams.get('proces'), url.searchParams.get('la'))); } catch (e) { return trimite(res, HTTP[e.cod] || 400, eroare(e.cod || 'validare', e.message, e.camp || null)); }
    }
    // 1.20: sesiunile de Jurnal ale organizației (cea deschisă și cele încheiate), pentru pagina sesiunii; doar citire
    if (req.method === 'GET' && p === '/contract/sesiuni-jurnal') {
      try { return trimite(res, 200, C.sesiuniJurnal(loc)); } catch (e) { return trimite(res, HTTP[e.cod] || 503, eroare(HTTP[e.cod] ? e.cod : 'indisponibil', e.cod ? e.message : `Sesiunile de Jurnal nu s-au putut citi: ${e.message}`, e.camp || null)); }
    }
    // numele operației: `tip.verb`; din 1.20, tipul poate avea două cuvinte (`sesiuneJurnal.incheie`); din 1.21, și
    // verbul (`observatie.deDiscutat`)
    const op = /^\/contract\/operatie\/([a-z][a-zA-Z]*\.[a-z][a-zA-Z]*)$/.exec(p);
    if (req.method === 'POST' && op) {
      const intrare = await corp(req);
      if (intrare === null || typeof intrare !== 'object' || Array.isArray(intrare)) return trimite(res, 400, eroare('validare', 'Intrarea unei operații e un obiect JSON.'));
      const autorDat = CAMPURI_AUTOR.find((k) => k in intrare);
      if (autorDat) return trimite(res, 400, eroare('validare', `Interfața scrie ca omul de la calculator; „${autorDat}” nu se trimite.`, autorDat));
      const r = C.executa(loc, op[1], intrare, autor);
      if (!r.eroare) { trimiteCurand(); uitaInstalarea(); }
      return trimite(res, r.eroare ? HTTP[r.eroare.cod] || 400 : 200, r);
    }
    if (req.method === 'GET' && p === '/server/despre') {
      // doar omul, fără tot locul: pagina cere instantaneul imediat după (36a, prima încărcare)
      const om = C.omulInstantaneului(loc, eu);
      return trimite(res, 200, {
        om, loc: { id: path.basename(loc), cale: loc }, interfata: { id: interfata.id, nume: interfata.nume, versiune: interfata.versiune, dinProgram: interfata.dinProgram }, contract: C.VERSIUNE, comandaChat: comandaChat(loc),
        // §13: Zona de lucru, când e pornită pentru organizație; aplicația founderOS trimite acolo la procesele din baza
        zona: paginaZonei ? { id: zona.id, nume: zona.nume, versiune: zona.versiune, adresa: '/zona/' } : null,
        // versiunea programului (26 nov.), discret jos în meniu: „founderOS 2.0.276”; din 7 dec., cu noutățile necitite de
        // om (după `versiune_vazuta` din setările lui) și ultimele două, pentru panoul versiunii
        // din 12 dec. (§22, „Pașii mari”), și pasul mare de acum, cu numele lui și dacă omul abia a trecut la el (`nou`)
        program: (() => { const vz = require('./setari').citeste(loc).versiune_vazuta; return { ...V.versiune(), ...V.noutati(undefined, vz), pas: V.pasulDeAcum(undefined, vz) }; })(),
        versiuni: { contractZi: V.ziua(undefined, 'contract/founderos.d.ts'), ecranZi: ziuaEcranului() },
        // cât de des recitește pagina locul cât omul lucrează în ea (2 dec., `personal\setari.yaml`)
        recitire: require('./setari').citeste(loc).recitire,
        // unde se deschide aplicația la chatul nou (7 dec.): `claude` (lângă chat) sau `browser`
        deschidere: require('./setari').citeste(loc).deschidere,
      });
    }
    // Jurnalul versiunilor și contractul pe scurt (7 dec., §22), la cerere, pentru paginile lor; doar citire. Versiunea
    // citită o scrie pagina prin `POST /server/setari` (`versiune_vazuta`), când omul deschide jurnalul.
    if (req.method === 'GET' && p === '/server/versiuni') {
      try {
        const vazuta = require('./setari').citeste(loc).versiune_vazuta;
        // pașii mari (12 dec.): toți, cu ce cere pagina fiecăruia; `pas`, cel de acum, ca la /server/despre
        return trimite(res, 200, { program: V.versiune(), jurnal: V.jurnal(), vazuta, pasi: V.pasi(), pas: V.pasulDeAcum(undefined, vazuta),
          contract: { versiune: C.VERSIUNE, zi: V.ziua(undefined, 'contract/founderos.d.ts'), ...V.contractPeScurt() } });
      } catch (e) { return trimite(res, 503, eroare('indisponibil', `Jurnalul versiunilor nu s-a putut citi: ${e.message}`)); }
    }
    // 1.9: panoul de onboarding („Ce a învățat <asistentul> despre tine”), doar în locul personal; doar citire
    if (req.method === 'GET' && p === '/server/profil') {
      if (require('./structura').felulLocului(loc) !== 'personal') return trimite(res, 404, eroare('inexistent', 'Panoul de onboarding e al locului personal.'));
      try { return trimite(res, 200, require('./profil').panou(loc)); } catch (e) { return trimite(res, 503, eroare('indisponibil', `Profilul nu s-a putut citi: ${e.message}`)); }
    }
    // 1.12: memoria agentului unui rol (memoria-agentilor.md §9), la cerere, pentru pagina memoriei; cu `istoric=1`,
    // istoricul caietului, cu `cauta`. Doar citire; în orice loc.
    if (req.method === 'GET' && p === '/server/memorie') {
      try {
        return trimite(res, 200, C.memoriaRolului(loc, url.searchParams.get('rol') || '', { istoric: url.searchParams.get('istoric') === '1', cauta: url.searchParams.get('cauta') || '' }));
      } catch (e) { return trimite(res, HTTP[e.cod] || 503, eroare(HTTP[e.cod] ? e.cod : 'indisponibil', e.cod ? e.message : `Memoria nu s-a putut citi: ${e.message}`, e.camp || null)); }
    }
    // 1.13: memoria organizației (memoria-organizatiei.md §12), la cerere, pentru pagina ei; doar citire, doar într-o
    // organizație. Rândurile de dimineață ale omului de la calculator (§1, principiul 8; §3, §6, §7, §9): într-o
    // organizație, ale ei; în locul personal, și „Țin de”.
    if (req.method === 'GET' && p === '/server/memoria-organizatiei') {
      try { return trimite(res, 200, C.memoriaOrganizatiei(loc)); } catch (e) { return trimite(res, HTTP[e.cod] || 503, eroare(HTTP[e.cod] ? e.cod : 'indisponibil', e.cod ? e.message : `Memoria organizației nu s-a putut citi: ${e.message}`, e.camp || null)); }
    }
    if (req.method === 'GET' && p === '/server/dimineata') {
      try { return trimite(res, 200, C.dimineataOmului(loc, { om: eu })); } catch (e) { return trimite(res, HTTP[e.cod] || 503, eroare(HTTP[e.cod] ? e.cod : 'indisponibil', e.cod ? e.message : `Rândurile de dimineață nu s-au putut citi: ${e.message}`, e.camp || null)); }
    }
    // Destinatarii omului (22 nov., §11, §13), în afara contractului, ca `atelier` în `GET /server/activitate`: lista lui
    // pe reguli și ce a plecat fără acord în ultimele 30 de zile (jurnalul pazei). Doar în locul personal; doar citire.
    if (req.method === 'GET' && p === '/server/destinatari') {
      if (require('./structura').felulLocului(loc) !== 'personal') return trimite(res, 404, eroare('inexistent', 'Destinatarii sunt ai locului personal.'));
      const D = require('./destinatari');
      try { return trimite(res, 200, { ...D.peReguli(D.citeste(loc), { canale: true }), trimise: D.trimiterile(process.env, { zile: 30 }) }); } catch (e) { return trimite(res, 503, eroare('indisponibil', `Destinatarii nu s-au putut citi: ${e.message}`)); }
    }
    // Legăturile (7 dec., §10, §13), în afara contractului, ca destinatarii: ale omului și ale calculatorului, nu ale
    // locului (ușile, WhatsApp, conectorii din cont, ceasul), plus salvarea locului (nucleu/starea-legaturilor.js). Doar citire;
    // „Pornește ușa” repornește o ușă a omului, ca `conector.js usa porneste <id>`.
    if (req.method === 'GET' && p === '/server/legaturi') {
      try { return trimite(res, 200, require('./starea-legaturilor').stare(loc, { sincronizare: sincronizarea, om: eu })); } catch (e) { return trimite(res, 503, eroare('indisponibil', `Legăturile nu s-au putut citi: ${e.message}`)); }
    }
    // „Oprește ceasul din cloud” nu mai e în aplicație (hotărârea lui Liviu, 10 dec.; §19, 129): oprirea se cere în
    // chat, iar `ceas.js ceas --cloud nu` o trimite pe GitHub pe loc. Ruta veche nu mai există (404, ca orice rută).
    if (req.method === 'POST' && p === '/server/legaturi/porneste') {
      const c = await corp(req);
      if (!c || typeof c !== 'object' || Array.isArray(c) || typeof c.id !== 'string' || !ID.test(c.id)) return trimite(res, 400, eroare('validare', '„id” e id-ul unei uși a omului.', 'id'));
      const U = require('./usa');
      let p0 = null;
      try { p0 = U.cuUsa(require('./structura').locPersonal(loc)).find((x) => x.id === c.id) || null; } catch { p0 = null; }
      if (!p0) return trimite(res, 404, eroare('inexistent', `Ușa „${c.id}” nu e instalată la tine.`, 'id'));
      try {
        const s = await U.porneste(p0.dir);
        return trimite(res, s.merge ? 200 : 503, s.merge ? { usa: s } : eroare('indisponibil', `Ușa n-a pornit${s.oprita && s.oprita.motiv ? `: ${s.oprita.motiv}` : ''}. Jurnalul ei: ${U.caiUsa(p0.id).jurnal}`));
      } catch (e) { return trimite(res, 503, eroare('indisponibil', `Ușa n-a pornit: ${e.message}`)); }
    }
    // „Reconectează” (7 dec., Gmail secundar) și „Asociază” (7 dec., WhatsApp): pornește comanda de reconectare a unui
    // conector propriu instalat la om (`reconectare` din pachet sau `conecteaza` al autorizării), pe acest calculator,
    // fără fereastră de consolă; ea deschide pagina serviciului sau Chrome cu codul și așteaptă omul (cel mult 10
    // minute). Una singură odată pe conector: al doilea clic primește `deja`. Răspunsul vine pe loc; rândul se face
    // verde la recitire.
    if (req.method === 'POST' && p === '/server/legaturi/reconecteaza') {
      const c = await corp(req);
      if (!c || typeof c !== 'object' || Array.isArray(c) || typeof c.id !== 'string' || !ID.test(c.id)) return trimite(res, 400, eroare('validare', '„id” e id-ul unui conector al omului.', 'id'));
      const Cn = require('./conectori');
      let p0 = null;
      try { p0 = Cn.instalatiLa(require('./structura').locPersonal(loc)).find((x) => x.id === c.id && (x.reconectare || x.autorizare)) || null; } catch { p0 = null; }
      if (!p0) return trimite(res, 404, eroare('inexistent', `Conectorul „${c.id}” nu e instalat la tine sau nu se reconectează așa.`, 'id'));
      try {
        const r = require('./starea-legaturilor').reconecteaza(p0, { env: process.env });
        return trimite(res, 200, { ...r, conector: p0.id });
      } catch (e) { return trimite(res, 503, eroare('indisponibil', `Reconectarea n-a pornit: ${e.message}`)); }
    }
    // 1.10: afișarea (tema, mărimea textului, rândurile), pe calculator, aceeași în toate locurile și interfețele lui;
    // citirea și scrierea, cu aceleași apărări ca operațiile (cheia, originea)
    if (req.method === 'GET' && p === '/server/afisare') return trimite(res, 200, A.stare());
    if (req.method === 'POST' && p === '/server/afisare') {
      const c = await corp(req);
      try { A.scrie(c); return trimite(res, 200, A.stare()); } catch (e) { return trimite(res, HTTP[e.cod] || 400, eroare(e.cod || 'validare', e.message, e.camp || null)); }
    }
    // Setările omului (§5, contractul 1.4): prima pagină, ținută în locul lui personal, nu în browser.
    if (req.method === 'POST' && p === '/server/setari') {
      const c = await corp(req);
      if (!c || typeof c !== 'object' || Array.isArray(c)) return trimite(res, 400, eroare('validare', 'Cererea e un obiect JSON.'));
      const strain = Object.keys(c).find((k) => !Object.hasOwn(require('./setari').SETARI, k));
      if (strain) return trimite(res, 400, eroare('validare', `Setare necunoscută: „${strain}”.`, strain));
      try { return trimite(res, 200, require('./setari').scrie(loc, c)); } catch (e) { return trimite(res, HTTP[e.cod] || 400, eroare(e.cod || 'validare', e.message, e.camp || null)); }
    }
    // Sesiunea rolului pe un element (pachetul 17): pornește în fundal; pagina îi cere starea până e gata.
    if (req.method === 'POST' && p === '/server/sesiune') {
      const c = await corp(req);
      if (!c || typeof c !== 'object' || Array.isArray(c)) return trimite(res, 400, eroare('validare', 'Cererea e un obiect JSON.'));
      if (typeof c.element !== 'string' || !/^[a-z]+:[^\s]+$/.test(c.element)) return trimite(res, 400, eroare('validare', '„element” e cheia unui element din instantaneu (`task:t-…`).', 'element'));
      if (c.rol !== undefined && c.rol !== null && !ID.test(String(c.rol))) return trimite(res, 400, eroare('validare', '„rol” e id-ul unui rol al locului.', 'rol'));
      if (c.text !== undefined && c.text !== null && (typeof c.text !== 'string' || c.text.length > 8000)) return trimite(res, 400, eroare('validare', '„text” e textul omului, cel mult 8000 de caractere.', 'text'));
      try {
        const inst = C.instantaneu(loc, { tot: true, om: eu });
        const l = sesiuni.porneste({ element: c.element, rol: c.rol || null, text: c.text || '', inst });
        return trimite(res, 202, { ...l, comanda: comandaChat(loc) });
      } catch (e) { return trimite(res, HTTP[e.cod] || 400, eroare(e.cod || 'validare', e.message, e.camp || null)); }
    }
    // Propunerea (diagrama, partea a doua; nucleu/propuneri.js): omul spune ce vrea lângă diagramă, cu locul arătat sau cu o
    // imagine; agentul schimbă copia procesului. Pagina urmărește lucrarea la /server/sesiune/<id>, ca la sesiunea rolului.
    if (req.method === 'POST' && p === '/server/propunere') {
      const c = await corp(req, IMAGINE_MAX);
      if (!c || typeof c !== 'object' || Array.isArray(c)) return trimite(res, 400, eroare('validare', 'Cererea e un obiect JSON.'));
      try { return trimite(res, 202, pornestePropunerea(c)); } catch (e) { return trimite(res, HTTP[e.cod] || 400, eroare(e.cod || 'validare', e.message, e.camp || null)); }
    }
    // 2.42.0: un gest cu mouse-ul pe diagramă (nucleu/gesturi-diagrama.js), pe propunerea omului sau pe una nouă; și „Înapoi un pas”
    if (req.method === 'POST' && (p === '/server/propunere/gest' || /^\/server\/propunere\/p-\d{8}-[a-f0-9]{6}\/inapoi$/.test(p))) {
      const c = await corp(req);
      if (!c || typeof c !== 'object' || Array.isArray(c)) return trimite(res, 400, eroare('validare', 'Cererea e un obiect JSON.'));
      try {
        const G = require('./gesturi-diagrama');
        const id = p.endsWith('/inapoi') ? p.split('/')[3] : c.propunere ? String(c.propunere) : null;
        if (id && sesiuni.vie((Pr.aleOmului(loc, eu).find((x) => x.id === id) || {}).lucrare)) return trimite(res, 409, eroare('conflict', 'Asistentul lucrează încă la propunere. Așteaptă să termine.'));
        const r = p.endsWith('/inapoi') ? G.inapoi(loc, { om: eu, propunere: id })
          : G.aplica(loc, { om: eu, proces: c.proces, propunere: id, benzi: Array.isArray(c.benzi) ? c.benzi.slice(0, 60) : null, fel: c.fel, activitate: c.activitate, rol: c.rol, titlu: c.titlu, unde: c.unde, intoarcere: c.intoarcere });
        trimiteCurand();
        return trimite(res, 200, r);
      } catch (e) { return trimite(res, HTTP[e.cod] || 400, eroare(e.cod || 'validare', e.message, e.camp || null)); }
    }
    const hot = /^\/server\/propunere\/(p-\d{8}-[a-f0-9]{6})\/(pastreaza|renunta|trimite)$/.exec(p);
    if (req.method === 'POST' && hot) {
      const c = await corp(req);
      if (!c || typeof c !== 'object' || Array.isArray(c)) return trimite(res, 400, eroare('validare', 'Cererea e un obiect JSON.'));
      const observatie = typeof c.observatie === 'string' && /^observatie:[0-9a-z-]+$/.test(c.observatie) ? c.observatie : null;
      try {
        if (!observatie && hot[2] !== 'trimite' && sesiuni.vie((Pr.aleOmului(loc, eu).find((x) => x.id === hot[1]) || {}).lucrare)) return trimite(res, 409, eroare('conflict', 'Asistentul lucrează încă la propunere. Așteaptă să termine.'));
        const r = hot[2] === 'pastreaza' ? Pr.pastreaza(loc, { om: eu, id: hot[1], observatie })
          : hot[2] === 'renunta' ? Pr.renunta(loc, { om: eu, id: hot[1], observatie })
            : Pr.trimite(loc, { om: eu, id: hot[1], text: typeof c.text === 'string' ? c.text.slice(0, 2000) : '' });
        trimiteCurand();
        return trimite(res, 200, r);
      } catch (e) { return trimite(res, HTTP[e.cod] || 400, eroare(e.cod || 'validare', e.message, e.camp || null)); }
    }
    const lucrare = /^\/server\/sesiune\/([a-f0-9]{12})$/.exec(p);
    if (req.method === 'GET' && lucrare) {
      const l = sesiuni.stare(lucrare[1]);
      if (!l) return trimite(res, 404, eroare('inexistent', 'Sesiunea nu mai e pe acest server.'));
      return trimite(res, 200, { ...l, comanda: comandaChat(loc), continua: l.sesiune ? `cd "${loc}"; claude --resume ${l.sesiune}` : null });
    }
    // 1.16 (raportul 105, §4.3): subiectul pentru chat („Discut în chat”), al calculatorului, în .git; pagina trimite doar
    // felul și cheia, textul îl compune programul (nucleu/subiect.js). Unul singur; ✕ îl scoate.
    if (p === '/server/subiect' || p === '/server/subiect/scoate') {
      const Sb = require('./subiect');
      try {
        if (req.method === 'GET' && p === '/server/subiect') return trimite(res, 200, { subiect: Sb.citeste(loc) });
        if (req.method !== 'POST') return trimite(res, 404, eroare('inexistent', 'Nu există.'));
        const c = await corp(req);
        if (!c || typeof c !== 'object' || Array.isArray(c)) return trimite(res, 400, eroare('validare', 'Cererea e un obiect JSON.'));
        if (p === '/server/subiect/scoate') return trimite(res, 200, { subiect: Sb.scoate(loc) });
        const strain = Object.keys(c).find((x) => !['fel', 'cheie'].includes(x));
        if (strain) return trimite(res, 400, eroare('validare', `Câmp necunoscut: „${strain}”.`, strain));
        return trimite(res, 200, { subiect: Sb.scrie(loc, { fel: c.fel, cheie: c.cheie, om: eu }) });
      } catch (e) {
        if (e.http) throw e;
        return trimite(res, HTTP[e.cod] || 503, eroare(HTTP[e.cod] ? e.cod : 'indisponibil', e.cod ? e.message : `Subiectul nu s-a putut scrie: ${e.message}`, e.camp || null));
      }
    }
    // Bagheta (pachetul 17, din v1): o propunere de text; nu scrie nimic în loc, în afara rândului cu costul.
    // 1.16: și refacerea unui lucru pregătit (`{ cerere: 'refa', fel, cheie, rand }`); scrie abia `propus.schimba`.
    if (req.method === 'POST' && p === '/server/bagheta') {
      try { return trimite(res, 200, await bagheta.ruleaza(await corp(req))); } catch (e) {
        if (e.http) throw e;
        return trimite(res, HTTP[e.cod] || 400, eroare(e.cod || 'validare', e.message, e.camp || null));
      }
    }
    // Diagrama în fila ei („Deschide separat”, 18 nov.): fila se deschide în browserul calculatorului, nu în cel în care
    // stă aplicația, ca omul s-o mute pe alt ecran; fiind browsere diferite, cele două file își vorbesc prin server.
    // Starea e doar în memorie: cine e deschisă (un semn la 2 secunde), locul arătat acolo, „s-a schimbat ceva”.
    if (p.startsWith('/server/diagrama-separata')) {
      const acum = Date.now();
      const stareaEi = (k) => { if (!separate.has(k)) separate.set(k, { vazut: 0, arata: null, nr: 0, schimbat: 0 }); return separate.get(k); };
      const cheieBuna = (k) => typeof k === 'string' && /^(founderos|zona):(proces|caz):[a-z0-9-]{1,120}$/.test(k);
      if (req.method === 'GET' && p === '/server/diagrama-separata') {
        const k = url.searchParams.get('cheie');
        if (!cheieBuna(k)) return trimite(res, 400, eroare('validare', '„cheie” e aplicația, felul și id-ul diagramei.', 'cheie'));
        const s = stareaEi(k);
        return trimite(res, 200, { deschisa: acum - s.vazut < SEPARAT_VIE_MS, arata: s.arata });
      }
      if (req.method !== 'POST') return trimite(res, 404, eroare('inexistent', 'Nu există.'));
      const c = await corp(req);
      if (!c || typeof c !== 'object' || Array.isArray(c) || !cheieBuna(c.cheie)) return trimite(res, 400, eroare('validare', '„cheie” e aplicația, felul și id-ul diagramei.', 'cheie'));
      const s = stareaEi(c.cheie);
      if (p === '/server/diagrama-separata/deschide') {
        if (typeof c.adresa !== 'string' || !/^\/(zona\/)?#\/diagrama\/[a-z0-9/-]{1,160}$/.test(c.adresa)) return trimite(res, 400, eroare('validare', '„adresa” e adresa diagramei din aplicație.', 'adresa'));
        if (!deschide) return trimite(res, 503, eroare('indisponibil', 'Serverul nu poate deschide browserul calculatorului.'));
        try { await deschide(`http://127.0.0.1:${port}${c.adresa}`); } catch (e) { return trimite(res, 503, eroare('indisponibil', e.message)); }
        return trimite(res, 200, { deschisa: true });
      }
      // fila separată: „sunt deschisă”, cu locul arătat acolo, când omul a apăsat pe ceva; `inchisa` la plecare
      if (p === '/server/diagrama-separata/semn') {
        s.vazut = c.inchisa ? 0 : acum;
        if (c.arata && typeof c.arata === 'object' && typeof c.arata.text === 'string') {
          s.nr += 1;
          s.arata = { nr: s.nr, text: c.arata.text.slice(0, 300), muchie: typeof c.arata.muchie === 'string' ? c.arata.muchie.slice(0, 200) : null };
        }
        return trimite(res, 200, { schimbat: s.schimbat });
      }
      // pagina procesului: propunerea s-a schimbat (scrisă, păstrată, lăsată); fila separată se desenează din nou
      if (p === '/server/diagrama-separata/schimbat') { s.schimbat += 1; if (c.faraLoc) s.arata = null; return trimite(res, 200, { schimbat: s.schimbat }); }
      return trimite(res, 404, eroare('inexistent', 'Nu există.'));
    }
    // Recitirea (pachetul 17): aduce ce au trimis colegii și trimite ce s-a scris aici, fără să salveze lucrul altor
    // sesiuni (`cuSalvare: false`); cel mult o dată la 15 secunde.
    if (req.method === 'POST' && p === '/server/sincronizare') {
      if (url.searchParams.get('tot') === '1') uitaInstalarea();
      return trimite(res, 200, sincronizeazaAcum());
    }
    // Activitatea mea peste toate locurile omului de pe acest calculator (pachetul 19), doar citire.
    if (req.method === 'GET' && p === '/server/activitate') {
      return trimite(res, 200, await activitateaCuPorturi(loc, eu, { portAici: req.socket.localPort, pornite: await serverePornite(), liber: portLiber }));
    }
    // 19 dec. (arhitectura cazului fără activități, punctul 6): ce poate primi fiecare organizație a omului de pe acest
    // calculator (cazurile deschise fără ștafetă, procesele care primesc un caz nou, proiectele active cu livrabilele
    // lor), pentru alegerea locului unui task propus sau mutat. Doar în locul personal, doar citire.
    if (req.method === 'GET' && p === '/server/destinatii') {
      if (require('./structura').felulLocului(loc) !== 'personal') return trimite(res, 404, eroare('inexistent', 'Destinațiile se citesc doar din locul personal.'));
      return trimite(res, 200, require('./destinatii').citeste(loc));
    }
    // Nivelul 1 (§7, taskul personal; §13, „Task nou”): un task se scrie într-o organizație, prin operația ei
    // (`task.creeaza`), cu omul de la calculator ca responsabil. Doar într-o organizație de pe acest calculator în care
    // omul e membru; restul se scrie în locul paginii. 19 dec. (punctul 6): și fără proiect, ca task liber.
    if (req.method === 'POST' && p === '/server/task-organizatie') {
      const c = await corp(req);
      if (!c || typeof c !== 'object' || Array.isArray(c)) return trimite(res, 400, eroare('validare', 'Cererea e un obiect JSON.'));
      const strain = Object.keys(c).find((x) => !['loc', 'titlu', 'proiect', 'ziLucru', 'durataMin'].includes(x));
      if (strain) return trimite(res, 400, eroare('validare', `Câmp necunoscut: „${strain}”.`, strain));
      if (c.proiect != null && (typeof c.proiect !== 'string' || !ID.test(c.proiect))) return trimite(res, 400, eroare('validare', '„proiect” e id-ul unui proiect al organizației.', 'proiect'));
      const org = typeof c.loc === 'string' ? locurileOmului(loc, eu).ale.find((x) => path.basename(x) === c.loc && x !== fs.realpathSync(loc)) : null;
      if (!org || require('./structura').felulLocului(org) !== 'organizatie') return trimite(res, 400, eroare('validare', 'Organizația nu e una de pe acest calculator în care ești membru.', 'loc'));
      const r = C.executa(org, 'task.creeaza', { titlu: c.titlu, ...(c.proiect != null ? { proiect: c.proiect } : {}), ...(c.ziLucru != null ? { ziLucru: c.ziLucru } : {}), ...(c.durataMin != null ? { durataMin: c.durataMin } : {}), responsabil: `om:${eu}`, solicitant: `om:${eu}` }, { de: `om:${eu}`, client: `interfata:${interfata.id}` });
      // ce s-a comis pleacă la colegii organizației la sincronizarea ei, fără să salveze lucrul altor sesiuni
      if (!r.eroare) setTimeout(() => { try { sincronizeaza(org, { om: eu, cuSalvare: false }); } catch { /* la sincronizarea următoare */ } }, 100).unref();
      return trimite(res, r.eroare ? HTTP[r.eroare.cod] || 400 : 200, r);
    }
    return trimite(res, 404, eroare('inexistent', 'Nu există.'));
  }

  const sesiuni = creeazaSesiuni({ loc, om: { id: eu, nume: (() => { try { return C.omul(loc, eu).nume; } catch { return eu; } })() }, exe: claudeExe });
  const bagheta = creeazaBagheta({ loc, om: { id: eu }, exe: claudeExe });

  // Serverul, după aducerea la zi a programului (13 dec., §13; perechea din v1: `punte/versiune-ui.js`, amprenta surselor
  // verificată la pornire, o dată pe minut și la paginile cerute). Învechit și fără sesiune pornită din pagină în lucru:
  // cheamă o singură dată `laInvechit` (la `interfata.js porneste`: `reporneste`, desprins). Cu o sesiune în lucru, nu
  // face nimic acum: încearcă la bătaia următoare sau la pagina cerută. Fără nicio întrebare pentru om.
  let invechitChematLa = 0;
  const invechit = () => { const acum = semnAcum(); return !!(semnPornire && acum && acum !== semnPornire); };
  function verificaInvechit() {
    if (!invechit() || sesiuni.ocupata()) return false;
    if (laInvechit && !invechitChematLa) {
      invechitChematLa = Date.now();
      try { laInvechit(); } catch { /* serverul rămâne cum e; pagina se dă din nou după ASTEPTARE_MS */ }
    }
    return true;
  }
  // Pagina de așteptare are rost doar cât vine un server nou: cu repornirea chemată și de cel mult ASTEPTARE_MS.
  const deAsteptare = () => !!(laInvechit && invechitChematLa && Date.now() - invechitChematLa < ASTEPTARE_MS);
  let ceas = null;
  const opresteCeasul = () => { if (ceas) clearInterval(ceas); ceas = null; };

  // Agentul care lucrează pe propunere: al rolului care face procesul (primul rol cu agent dintre activitățile lui, ca
  // butonul „Schimbă cu agentul”); la un proces nou sau fără rol cu agent, agentul personal al omului; altfel fără agent.
  function rolulProcesului(inst, procesId) {
    const r = procesId ? inst.elemente.filter((e) => e.tip === 'activitate' && e.id.split('/')[0] === procesId).map((e) => e.campuri.rol).find((x) => x && areAgent(loc, x)) : null;
    if (r) return r;
    const ap = inst.om.agentPersonal;
    return ap && areAgent(loc, ap.rol) ? ap.rol : null;
  }
  // Rândul în cuvinte al propunerii: primul rând al agentului; unul lung, doar prima propoziție (proba 34a: paragraful
  // întreg ajungea în observație și în mesajul commitului)
  const primulRand = (t) => {
    const r = (String(t || '').split(/\r?\n/).map((x) => x.replace(/^[#>*\-\s]+|\*\*/g, '').trim()).find(Boolean) || '');
    const p = /^(.{40,240}?[.!?])(\s|$)/.exec(r);
    return (r.length > 160 && p ? p[1] : r).slice(0, 300);
  };
  const amprentele = (procesId) => (procesId ? Object.fromEntries(Object.entries(Pr.fisiereProces(loc, procesId)).map(([k, v]) => [k, crypto.createHash('sha1').update(v).digest('hex')])) : {});

  // c: { text, proces?, propunere? (continuă una), loc? (ce a arătat omul pe diagramă), din?, imagine?: { tip, date (base64) } }
  function pornestePropunerea(c) {
    const text = typeof c.text === 'string' ? c.text.trim() : '';
    if (text.length > Pr.TEXT_MAX) throw Object.assign(new Error(`„text” are cel mult ${Pr.TEXT_MAX} caractere.`), { cod: 'validare', camp: 'text' });
    if (!text && !c.imagine) throw Object.assign(new Error('Spune ce vrei să schimbi.'), { cod: 'validare', camp: 'text' });
    const locAles = typeof c.loc === 'string' && c.loc.trim() ? c.loc.trim().slice(0, 500) : null;
    if (sesiuni.ocupata()) throw Object.assign(new Error('O sesiune pornită din interfață lucrează deja. Așteaptă să termine.'), { cod: 'conflict' });
    let m;
    if (c.propunere) {
      m = Pr.citeste(loc, eu, String(c.propunere));
      if (sesiuni.vie(m.lucrare)) throw Object.assign(new Error('Asistentul lucrează deja la propunere.'), { cod: 'conflict' });
    } else {
      const dejaDeschisa = c.proces ? Pr.aleOmului(loc, eu).find((x) => x.proces === c.proces) : null;
      m = dejaDeschisa || Pr.creeaza(loc, { om: eu, proces: c.proces || null, din: typeof c.din === 'string' ? c.din : null });
    }
    if (c.imagine) Pr.puneImaginea(m, c.imagine || {});
    const inst = C.instantaneu(loc, { inchise: 0, om: eu });
    const procesId = m.proces || Pr.proceseleDin(m)[0] || null;
    const proces = procesId ? (Pr.forma(loc, m, { eu, admin: false }).elemente.find((e) => e.tip === 'proces') || null) : null;
    const rol = rolulProcesului(inst, procesId);
    const continua = !!m.sesiune;
    const textAgent = textPropunere({ om: { id: eu, nume: inst.om.nume }, proces, dir: m.dir, text: text || 'Citește imaginea și scrie procesul din ea.', locAles, imagine: c.imagine && m.imagine ? path.join(m.dir, m.imagine) : null, continua, program: path.resolve(__dirname, '..') });
    const inainte = amprentele(procesId);
    const l = sesiuni.pornestePropunere({
      element: procesId ? `proces:${procesId}` : `propunere:${m.id}`, rol, text: textAgent, dir: m.dir, sesiune: m.sesiune || null,
      costSesiune: m.sesiune && Number.isFinite(m.cost_sesiune) ? m.cost_sesiune : null,
      laGata: (x) => {
        if (!fs.existsSync(path.join(m.dir, 'propunere.json'))) return; // s-a renunțat între timp
        const mm = Pr.citeste(loc, eu, m.id);
        // agentul a scris totuși în modelul din loc? Se spune omului; nu se repară în tăcere
        const dupa = amprentele(procesId);
        const atins = Object.keys({ ...inainte, ...dupa }).filter((k) => inainte[k] !== dupa[k]);
        const avert = atins.length ? `\n\nAtenție: asistentul a scris și în modelul din loc (${atins.join(', ')}), nu doar în propunere. Verifică în chat.` : '';
        // costul cumulat al sesiunii, pentru reluarea următoare (`sesiune-interfata.js`, `costulPasului`); fără cost
        // spus acum rămâne cel de dinainte, iar pasul următor îl plătește o dată pe acesta
        const costSesiune = Number.isFinite(x.costSesiune) ? x.costSesiune : Number.isFinite(mm.cost_sesiune) ? mm.cost_sesiune : null;
        Pr.actualizeaza(mm, { stare: 'gata', lucrare: null, sesiune: x.sesiune || mm.sesiune, cost_sesiune: costSesiune, proces: mm.proces || Pr.proceseleDin(mm)[0] || null, rezumat: primulRand(x.text),
          conversatie: [...(mm.conversatie || []), { de: 'agent', text: `${x.text}${avert}`, la: new Date().toISOString(), cost: x.cost }] });
      },
      laEroare: (x) => { if (fs.existsSync(path.join(m.dir, 'propunere.json'))) Pr.actualizeaza(Pr.citeste(loc, eu, m.id), { stare: 'eroare', lucrare: null, mesaj: x.mesaj }); },
    });
    Pr.actualizeaza(m, { stare: 'lucreaza', lucrare: l.id, mesaj: null, conversatie: [...(m.conversatie || []), { de: 'om', text: text || '(a adus o imagine)', la: new Date().toISOString(), loc: locAles }] });
    return { propunere: m.id, lucrare: l.id, rol };
  }
  // Verificarea instalării din instantaneu (pașii nivelului 1 și 2) pornește zeci de procese git și se schimbă rar: se
  // reface cel mult o dată la 5 minute, după o scriere din pagină și la butonul „Reîmprospătează” (2 dec., hotărârea
  // lui Liviu; ferestrele care clipeau pe Windows la fiecare recitire).
  const INSTALARE_MS = 5 * 60 * 1000;
  const instalareTinuta = new Map(); // nivel → { la, v }
  const uitaInstalarea = () => instalareTinuta.clear();
  function instalareaTinuta(l, nivel) {
    const t = instalareTinuta.get(nivel);
    if (t && Date.now() - t.la < INSTALARE_MS) return t.v;
    const v = C.instalarea(l, nivel);
    instalareTinuta.set(nivel, { la: Date.now(), v });
    return v;
  }
  let ultimaSincronizare = 0;
  let ultimRezultat = { rezultat: 'nesincronizat' };
  let sincronizarea = { rezultat: null, motiv: null, la: null, reusita: null };
  function sincronizeazaAcum(fortat = false) {
    if (!fortat && Date.now() - ultimaSincronizare < 15000) return ultimRezultat;
    ultimaSincronizare = Date.now();
    try { const r = sincronizeaza(loc, { om: eu, cuSalvare: false }); ultimRezultat = { rezultat: r.rezultat, variante: r.variante || [], motiv: r.motiv || null }; } catch (e) { ultimRezultat = { rezultat: 'eroare', motiv: e.message }; }
    // pentru legături (7 dec.): când a fost ultima și ultima reușită; „ocupat” (altă sincronizare în lucru) nu spune nimic
    if (ultimRezultat.rezultat !== 'ocupat') {
      const la = new Date().toISOString();
      sincronizarea = { rezultat: ultimRezultat.rezultat, motiv: ultimRezultat.motiv || null, la, reusita: ['oprit', 'offline', 'eroare'].includes(ultimRezultat.rezultat) ? sincronizarea.reusita : la };
    }
    return ultimRezultat;
  }
  // După o scriere reușită, ce s-a comis pleacă la colegi peste câteva secunde (v1, „trimiterea adunată”).
  let deTrimis = null;
  const trimiteCurand = () => { clearTimeout(deTrimis); deTrimis = setTimeout(() => sincronizeazaAcum(true), 3000); if (deTrimis.unref) deTrimis.unref(); };

  const server = http.createServer((req, res) => {
    ruta(req, res).catch((e) => { if (!res.headersSent) trimite(res, e.http || 500, eroare(e.http === 413 || e.http === 400 ? 'validare' : 'indisponibil', e.message)); });
  });
  return {
    server, loc, interfata, zona, om: eu, cheie,
    // La pornire, locul se aduce la zi înainte să se arate ceva (pachetul 19): cât serverul unui om a fost oprit,
    // clona lui a rămas în urmă. Fără salvarea lucrului altora, ca la recitire.
    laPornire: null,
    porneste() {
      this.laPornire = sincronizeazaAcum(true);
      ultimaSincronizare = 0; // prima recitire a paginii nu așteaptă pauza de 15 s

      return new Promise((rezolva, respinge) => {
        server.once('error', respinge);
        server.listen(port, '127.0.0.1', () => {
          port = server.address().port;
          // ceasul aducerii la zi (13 dec.): o dată pe minut, fără să țină procesul pornit
          opresteCeasul();
          ceas = setInterval(() => { try { verificaInvechit(); } catch { /* la bătaia următoare */ } }, ceasMs);
          if (ceas.unref) ceas.unref();
          rezolva(`http://127.0.0.1:${port}/`);
        });
      });
    },
    opreste() { opresteCeasul(); return new Promise((rezolva) => server.close(() => rezolva())); },
    // pentru teste și pentru cine vrea să întrebe: semnul de la pornire și dacă serverul e învechit acum
    get program() { return semnPornire || null; },
    get invechit() { return invechit(); },
    get port() { return port; },
  };
}

// Serverul de pe port e al acestui loc? (v1, `verificaInstanta`): doar citirea sănătății, cu limită de mărime și timp.
function verificaInstanta({ loc, port }) {
  return new Promise((rezolva) => {
    let gata = false;
    const fin = (v) => { if (!gata) { gata = true; rezolva(v); } };
    const req = http.get({ hostname: '127.0.0.1', port, path: '/server/sanatate', timeout: 1500, headers: { Host: `127.0.0.1:${port}` } }, (res) => {
      let text = '';
      res.on('data', (b) => { text += b; if (text.length > 4096) { req.destroy(); fin(false); } });
      res.on('end', () => { try { const j = JSON.parse(text); fin(j.serviciu === SERVICIU && j.loc === amprenta(loc)); } catch { fin(false); } });
    });
    req.on('timeout', () => { req.destroy(); fin(false); });
    req.on('error', () => fin(false));
  });
}

// Starea serverelor pornite: pid-ul, portul și locul, pe calculatorul omului, în afara locurilor (fără nicio cheie).
const dirStare = () => (process.env.FOUNDEROS_STARE ? path.resolve(process.env.FOUNDEROS_STARE)
  : process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'founderOS', 'interfata') : path.join(os.tmpdir(), 'founderos-interfata'));

// Serverele de interfață pornite pe acest calculator, din fișierele de stare: doar cele care răspund ca locul lor.
async function serverePornite() {
  const dir = dirStare();
  const r = [];
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => /^\d+\.json$/.test(x)) : []) {
    let s;
    try { s = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { continue; }
    if (s && s.loc && s.port && await verificaInstanta({ loc: s.loc, port: s.port })) r.push({ port: Number(s.port), loc: s.loc });
  }
  return r;
}

// Un port e liber dacă un server de probă se poate lega de el pe 127.0.0.1 (și se închide pe loc).
function portLiber(port) {
  return new Promise((rezolva) => {
    const t = net.createServer();
    t.once('error', () => rezolva(false));
    t.listen(port, '127.0.0.1', () => t.close(() => rezolva(true)));
  });
}

module.exports = { creeazaServer, interfataDeServit, verificaInstanta, amprenta, comandaChat, serverePornite, portLiber, dirStare, SERVICIU, PORT, POLITICA, ASTEPTARE };
