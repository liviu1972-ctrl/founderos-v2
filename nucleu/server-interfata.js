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
//   GET  /server/despre                    omul de la calculator, locul, interfața, comanda de chat
//   POST /server/sesiune                   rezervat: o sesiune a rolului pe un element (pachetul 15); acum 501
//   GET  /server/sanatate
//   GET  /, /<fișier>                      pagina interfeței

const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const C = require('./contract');
const I = require('./interfete');
const { omulDeAici } = require('./om');
const { ID } = require('./structura');

const SERVICIU = 'founderos-interfata';
const PORT = 3230;
const CORP_MAX = 1024 * 1024;
const FISIER_MAX = 16 * 1024 * 1024;
const CAMPURI_AUTOR = ['de', 'sesiune', 'rol', 'client'];
// Codul HTTP al fiecărui cod de eroare al contractului; corpul rămâne forma contractului.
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

function creeazaServer({ loc, port = PORT, om = null }) {
  loc = fs.realpathSync(loc);
  if (!fs.existsSync(path.join(loc, 'loc.yaml'))) throw new Error(`${loc} nu e un loc founderOS (lipsește loc.yaml).`);
  const interfata = I.aLocului(loc);
  if (interfata.eroare) throw new Error(interfata.eroare);
  if (interfata.contract !== C.VERSIUNE) throw new Error(`Interfața „${interfata.id}” cere contractul ${interfata.contract}, iar programul are ${C.VERSIUNE}: nu se deschide (contract/README.md, regula 3).`);
  const pagina = path.join(interfata.dir, 'pagina');
  const eu = om || omulDeAici(loc).om;
  const autor = { de: `om:${eu}`, client: `interfata:${interfata.id}` };
  const cheie = crypto.randomBytes(32).toString('hex');
  const id = amprenta(loc);

  const gazde = () => new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
  const origini = () => new Set([`http://127.0.0.1:${port}`, `http://localhost:${port}`]);
  const trimite = (res, cod, date, tip = 'application/json; charset=utf-8') => {
    res.writeHead(cod, { 'Content-Type': tip, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': POLITICA, 'Referrer-Policy': 'no-referrer' });
    res.end(typeof date === 'string' || Buffer.isBuffer(date) ? date : JSON.stringify(date));
  };
  const corp = (req) => new Promise((rezolva, respinge) => {
    const bucati = [];
    let n = 0;
    req.on('data', (b) => { n += b.length; if (n > CORP_MAX) { respinge(Object.assign(new Error('Cererea e prea mare.'), { http: 413 })); req.destroy(); return; } bucati.push(b); });
    req.on('end', () => { try { rezolva(bucati.length ? JSON.parse(Buffer.concat(bucati).toString('utf8')) : {}); } catch { respinge(Object.assign(new Error('Corpul cererii nu e JSON.'), { http: 400 })); } });
    req.on('error', respinge);
  });
  const cheiaE = (primita) => { const a = Buffer.from(String(primita || '')); const b = Buffer.from(cheie); return a.length === b.length && crypto.timingSafeEqual(a, b); };

  // Pagina interfeței: `index.html` primește cheia ca meta (fără script în linie), restul se dă cum e.
  function fisier(res, pathname) {
    let rel;
    try { rel = decodeURIComponent(pathname === '/' ? '/index.html' : pathname).slice(1); } catch { return trimite(res, 400, eroare('validare', 'Adresă greșită.')); }
    const ext = path.extname(rel).toLowerCase();
    const abs = path.resolve(pagina, rel);
    if (rel.includes('..') || rel.includes('\0') || !abs.startsWith(pagina + path.sep) || !I.TIPURI[ext]) return trimite(res, 404, eroare('inexistent', 'Nu există.'));
    let info;
    try { info = fs.statSync(abs); } catch { return trimite(res, 404, eroare('inexistent', 'Nu există.')); }
    if (!info.isFile() || info.size > FISIER_MAX) return trimite(res, 404, eroare('inexistent', 'Nu există.'));
    const date = fs.readFileSync(abs);
    if (rel === 'index.html') return trimite(res, 200, date.toString('utf8').replace(/<head>/i, `<head><meta name="founderos-cheie" content="${cheie}">`), I.TIPURI[ext]);
    return trimite(res, 200, date, I.TIPURI[ext]);
  }

  async function ruta(req, res) {
    const url = new URL(req.url, `http://127.0.0.1:${port}`);
    if (!gazde().has(String(req.headers.host || ''))) return trimite(res, 403, eroare('interzis', 'Gazdă nepermisă.'));
    if (req.headers.origin && !origini().has(req.headers.origin)) return trimite(res, 403, eroare('interzis', 'Origine nepermisă.'));
    if (req.headers['sec-fetch-site'] === 'cross-site') return trimite(res, 403, eroare('interzis', 'Cerere din alt site refuzată.'));
    const p = url.pathname;
    if (req.method === 'GET' && p === '/server/sanatate') return trimite(res, 200, { serviciu: SERVICIU, versiune: 1, loc: id, contract: C.VERSIUNE });
    if (!p.startsWith('/contract/') && !p.startsWith('/server/')) {
      if (req.method !== 'GET') return trimite(res, 405, eroare('validare', 'Pagina se citește, nu se scrie.'));
      return fisier(res, p);
    }
    if (!cheiaE(req.headers['x-cheie'])) return trimite(res, 403, eroare('interzis', 'Cheia paginii lipsește sau e greșită: reîncarcă pagina.'));

    if (req.method === 'GET' && p === '/contract/instantaneu') {
      const inchise = url.searchParams.has('inchise') ? Number(url.searchParams.get('inchise')) : undefined;
      if (inchise !== undefined && !(Number.isFinite(inchise) && inchise >= 0)) return trimite(res, 400, eroare('validare', '„inchise” cere un număr de zile, de la 0 în sus.', 'inchise'));
      return trimite(res, 200, C.instantaneu(loc, { tot: url.searchParams.get('tot') === '1', inchise, om: eu }));
    }
    if (req.method === 'GET' && p === '/contract/operatii') return trimite(res, 200, C.operatii());
    const op = /^\/contract\/operatie\/([a-z]+\.[a-z]+)$/.exec(p);
    if (req.method === 'POST' && op) {
      const intrare = await corp(req);
      if (intrare === null || typeof intrare !== 'object' || Array.isArray(intrare)) return trimite(res, 400, eroare('validare', 'Intrarea unei operații e un obiect JSON.'));
      const autorDat = CAMPURI_AUTOR.find((k) => k in intrare);
      if (autorDat) return trimite(res, 400, eroare('validare', `Interfața scrie ca omul de la calculator; „${autorDat}” nu se trimite.`, autorDat));
      const r = C.executa(loc, op[1], intrare, autor);
      return trimite(res, r.eroare ? HTTP[r.eroare.cod] || 400 : 200, r);
    }
    if (req.method === 'GET' && p === '/server/despre') {
      const om = C.instantaneu(loc, { inchise: 0, om: eu }).om;
      return trimite(res, 200, { om, loc: { id: path.basename(loc), cale: loc }, interfata: { id: interfata.id, nume: interfata.nume, versiune: interfata.versiune, dinProgram: interfata.dinProgram }, contract: C.VERSIUNE, comandaChat: comandaChat(loc) });
    }
    // Locul baghetei (pachetul 15): o sesiune a rolului pornită pe un element, cu textul omului. Forma cererii se
    // verifică de acum; răspunsul e „neconstruit”, cu comanda prin care omul lucrează în chat până atunci.
    if (req.method === 'POST' && p === '/server/sesiune') {
      const c = await corp(req);
      if (!c || typeof c !== 'object' || Array.isArray(c)) return trimite(res, 400, eroare('validare', 'Cererea e un obiect JSON.'));
      if (typeof c.element !== 'string' || !/^[a-z]+:[^\s]+$/.test(c.element)) return trimite(res, 400, eroare('validare', '„element” e cheia unui element din instantaneu (`task:t-…`).', 'element'));
      if (c.rol !== undefined && c.rol !== null && !ID.test(String(c.rol))) return trimite(res, 400, eroare('validare', '„rol” e id-ul unui rol al locului.', 'rol'));
      if (c.text !== undefined && c.text !== null && (typeof c.text !== 'string' || c.text.length > 8000)) return trimite(res, 400, eroare('validare', '„text” e textul omului, cel mult 8000 de caractere.', 'text'));
      return trimite(res, 501, { neconstruit: true, mesaj: 'Pornirea unei sesiuni din interfață nu e construită încă. Deschide sesiunea în loc cu comanda de mai jos și spune la ce lucrezi.', comanda: comandaChat(loc), element: c.element });
    }
    return trimite(res, 404, eroare('inexistent', 'Nu există.'));
  }

  const server = http.createServer((req, res) => {
    ruta(req, res).catch((e) => { if (!res.headersSent) trimite(res, e.http || 500, eroare(e.http === 413 || e.http === 400 ? 'validare' : 'indisponibil', e.message)); });
  });
  return {
    server, loc, interfata, om: eu, cheie,
    porneste() {
      return new Promise((rezolva, respinge) => {
        server.once('error', respinge);
        server.listen(port, '127.0.0.1', () => { port = server.address().port; rezolva(`http://127.0.0.1:${port}/`); });
      });
    },
    opreste() { return new Promise((rezolva) => server.close(() => rezolva())); },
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

module.exports = { creeazaServer, verificaInstanta, amprenta, comandaChat, SERVICIU, PORT, POLITICA };
