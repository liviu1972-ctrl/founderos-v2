'use strict';
// Afișarea (contractul 1.10): trei alegeri ale omului, aceleași în toate interfețele de pe calculator (interfața de
// bază, Zona de lucru și orice interfață venită dintr-un pachet): tema, mărimea textului și rândurile. Aici stau, într-un
// singur loc, treptele, numele lor, procentele, înmulțitorii și pragul ecranului; de aici le iau serverul (citirea și
// scrierea), foaia și scriptul servite în fiecare pagină (`/server/afisare.css`, `/server/afisare.js`), contractul și
// testele. Un număr schimbat aici se schimbă peste tot.
//
// Alegerile sunt ale calculatorului, nu ale omului și nu ale unui loc: un fișier în folderul de stare al programului
// (`dirStare()`, același pentru toate locurile și pentru amândouă aplicațiile), nu în Git și nu în browser (fiecare loc
// are alt port, deci altă origine). Cât omul n-a ales, programul alege după ecran; fiecare alegere se ține separat.
//
// Din v1 (Puntea V4, `docs/tehnic/punte-v4-stil.md`): mărimea schimbă litera rădăcinii și totul e în `rem`, rândurile
// înmulțesc doar spațiile, alegerile se pun pe <html> înaintea primei desenări. Aici, în plus: pornirea după ecran, tema
// „ca aparatul” rezolvată de script în `zi` sau `noapte`, ținerea pe calculator în locul browserului.

const fs = require('fs');
const path = require('path');

const TEME = ['aparat', 'zi', 'noapte'];
// litera rădăcinii, ca parte din litera browserului (16 px = 1 rem la „normală”)
const MARIMI = { mica: 0.88, normala: 1, mare: 1.125, 'foarte-mare': 1.25 };
// înmulțitorul spațiilor (`--k-rand`): padding, gap, margini, înălțimile minime ale plăcilor
const RANDURI = { dens: 0.5, compact: 0.75, aerisit: 1 };
const NUME = {
  tema: { aparat: 'Ca aparatul', zi: 'Zi', noapte: 'Noapte' },
  marime: { mica: 'Mică', normala: 'Normală', mare: 'Mare', 'foarte-mare': 'Foarte mare' },
  randuri: { dens: 'Dens', compact: 'Compact', aerisit: 'Aerisit' },
};
// Pornirea, cât omul n-a ales: după lățimea ecranului în pixeli CSS (`screen.width`). Un laptop cu 1920 de pixeli la
// 125% are 1536: sub prag, deci literă mică și rânduri compacte; un monitor mare, peste.
const PRAG_ECRAN = 1700;
const PORNIRE = { sub: { marime: 'mica', randuri: 'compact' }, peste: { marime: 'normala', randuri: 'aerisit' }, tema: 'aparat' };
const ALEGERI = { tema: TEME, marime: Object.keys(MARIMI), randuri: Object.keys(RANDURI) };
// Pragurile de lățime care urmează litera: un bloc @media nu urmează litera rădăcinii, deci scriptul pune pe <html>
// `data-ingust` cu pragurile (în pixeli la litera normală) peste care fereastra nu trece, socotită ca lățimea ei
// împărțită la mărime. O foaie scrie `:where(:root[data-ingust~="900"]) .x { … }` în loc de @media (max-width: 900px).
const PRAGURI_LATIME = [480, 640, 768, 900, 1024, 1280];
// La fel pe înălțime: `data-scund` cu pragurile peste care fereastra nu trece în înălțime, socotită la litera normală.
// Sub 860, plăcile și capetele de deasupra conținutului stau pe un rând și sunt joase, ca lista să urce (raportul
// 53a): un laptop de 1920×1080 la 125% (728 de pixeli în fereastră, 827 la „mică”) sau la 150% (584) o primește; un
// monitor de 1920×1080 la 100% (944 în fereastră) rămâne cu așezarea înaltă la „normală”. O foaie scrie
// `:where(:root[data-scund~="860"]) .x { … }`; un ecran înalt nu are atributul, deci nu vede nimic din regulile lui.
const PRAGURI_INALTIME = [860];
const FISIER = 'afisare.json';

// Pragurile sub care stă o măsură a ferestrei (lățimea sau înălțimea, în pixeli CSS), socotită la litera normală:
// măsura împărțită la litera rădăcinii, înmulțită cu 16. Întoarce pragurile, despărțite de un spațiu („” = niciunul).
// Scriptul servit are întocmai funcția aceasta (sursa ei e pusă în el), deci testul ei e testul paginii.
function sub(masura, litera, praguri) {
  var m = Number(masura) * 16 / (Number(litera) > 0 ? Number(litera) : 16);
  return praguri.filter(function (p) { return m <= p; }).join(' ');
}

// Ce alege programul pe un ecran lat de `latime` pixeli CSS.
function pornire(latime) {
  const p = Number(latime) > 0 && Number(latime) < PRAG_ECRAN ? PORNIRE.sub : PORNIRE.peste;
  return { tema: PORNIRE.tema, marime: p.marime, randuri: p.randuri };
}

// Doar alegerile cunoscute, cu valori cunoscute; restul nu există (citirea e îngăduitoare).
function curata(o) {
  const r = {};
  if (!o || typeof o !== 'object' || Array.isArray(o)) return r;
  for (const k of Object.keys(ALEGERI)) if (typeof o[k] === 'string' && ALEGERI[k].includes(o[k])) r[k] = o[k];
  return r;
}

const dirImplicit = () => require('./server-interfata').dirStare();
const fisier = (dir) => path.join(dir || dirImplicit(), FISIER);

// Alegerile omului de pe acest calculator: { tema?, marime?, randuri? }. Un fișier lipsă sau stricat: nimic ales.
function citeste(dir) {
  try { return curata(JSON.parse(fs.readFileSync(fisier(dir), 'utf8'))); } catch { return {}; }
}

// O schimbare: { tema?, marime?, randuri? }; o valoare null întoarce alegerea aceea la program („ca la început”, pentru
// toate trei). O cheie sau o valoare necunoscută se refuză (`validare`), nu se ignoră. Scrierea e atomică: un fișier
// alăturat, apoi mutat peste.
function scrie(schimbare, dir) {
  const eroare = (mesaj, camp) => Object.assign(new Error(mesaj), { cod: 'validare', camp });
  if (!schimbare || typeof schimbare !== 'object' || Array.isArray(schimbare)) throw eroare('Schimbarea e un obiect JSON.', null);
  for (const [k, v] of Object.entries(schimbare)) {
    if (!ALEGERI[k]) throw eroare(`Alegere necunoscută: „${k}”.`, k);
    if (v !== null && !ALEGERI[k].includes(v)) throw eroare(`„${k}” e una dintre: ${ALEGERI[k].join(', ')} (sau null, ca la început).`, k);
  }
  const alese = citeste(dir);
  for (const [k, v] of Object.entries(schimbare)) { if (v === null) delete alese[k]; else alese[k] = v; }
  const f = fisier(dir);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(alese, null, 2)}\n`);
  fs.renameSync(tmp, f);
  return alese;
}

// Răspunsul citirii din contract (`GET /server/afisare`, 1.10): alegerile omului (null = alege programul), treptele cu
// numele lor și regula pornirii. Ce a ales programul pe ecranul de acum știe doar pagina (lățimea ecranului).
function stare(dir) {
  const a = citeste(dir);
  return {
    contract: require('../contract/verifica').VERSIUNE,
    alese: { tema: a.tema || null, marime: a.marime || null, randuri: a.randuri || null },
    trepte: Object.fromEntries(Object.keys(ALEGERI).map((k) => [k, ALEGERI[k].map((id) => ({ id, nume: NUME[k][id] }))])),
    pornire: { prag: PRAG_ECRAN, sub: { ...PORNIRE.sub }, peste: { ...PORNIRE.peste }, tema: PORNIRE.tema },
  };
}

// Numărul în CSS, fără zerouri de prisos: 0.88 → „.88”, 1 → „1”.
const nr = (x) => String(Number(x.toFixed(4))).replace(/^0\./, '.');

// Foaia servită (`/server/afisare.css`): litera rădăcinii pe fiecare mărime, `--k-rand` pe fiecare treaptă a rândurilor,
// `color-scheme` pe temă. Vine înaintea foilor interfeței.
function css() {
  return [
    '/* founderOS, afișarea (contractul 1.10): pusă de server în fiecare pagină, înaintea foilor interfeței. */',
    ':root { --k-rand: 1; }',
    ...Object.entries(MARIMI).map(([k, v]) => `:root[data-marime="${k}"] { font-size: ${nr(v * 100)}%; }`),
    ...Object.entries(RANDURI).map(([k, v]) => `:root[data-randuri="${k}"] { --k-rand: ${nr(v)}; }`),
    ':root[data-tema="zi"] { color-scheme: light; }',
    ':root[data-tema="noapte"] { color-scheme: dark; }',
    '',
  ].join('\n');
}

// Scriptul servit (`/server/afisare.js`): blocant, mic, fără dependențe, cu alegerile salvate în el. Pune pe <html>
// tema rezolvată (`zi` sau `noapte`), mărimea și rândurile înainte de primul desen; urmărește tema aparatului; dă
// interfeței `window.Afisare`: `stare()`, `alege(fel, valoare)` (null = ca la început), `inapoi()` (toate, ca la
// început), `laSchimbare(fn)`. Fiecare schimbare se vede pe loc și se scrie pe calculator (`POST /server/afisare`).
function script(alese) {
  const V = { trepte: ALEGERI, nume: NUME, prag: PRAG_ECRAN, pornire: PORNIRE, praguri: PRAGURI_LATIME, praguriInaltime: PRAGURI_INALTIME };
  return `/* founderOS, afișarea (contractul 1.10): pusă de server în fiecare pagină. Nu se schimbă de mână. */
(function () {
  'use strict';
  var V = ${JSON.stringify(V)};
  var alese = ${JSON.stringify(curata(alese))};
  var html = document.documentElement;
  var intunecat = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  var ascultatori = [];
  function programul() {
    var p = (window.screen && screen.width > 0 && screen.width < V.prag) ? V.pornire.sub : V.pornire.peste;
    return { tema: V.pornire.tema, marime: p.marime, randuri: p.randuri };
  }
  function stare() {
    var p = programul();
    var r = {};
    ['tema', 'marime', 'randuri'].forEach(function (k) {
      var v = alese[k] || p[k];
      r[k] = { valoare: v, nume: V.nume[k][v], deOm: !!alese[k], program: p[k], numeProgram: V.nume[k][p[k]], trepte: V.trepte[k].map(function (id) { return { id: id, nume: V.nume[k][id] }; }) };
    });
    r.tema.acum = r.tema.valoare === 'aparat' ? (intunecat && intunecat.matches ? 'noapte' : 'zi') : r.tema.valoare;
    return r;
  }
  ${sub.toString()}
  // lățimea și înălțimea ferestrei la litera normală: pragurile foilor (data-ingust, data-scund) urmează și ele mărimea
  function masuri() {
    var litera = parseFloat(window.getComputedStyle(html).fontSize) || 16;
    var ingust = sub(window.innerWidth, litera, V.praguri);
    var scund = sub(window.innerHeight, litera, V.praguriInaltime);
    if (html.getAttribute('data-ingust') !== ingust) html.setAttribute('data-ingust', ingust);
    if (html.getAttribute('data-scund') !== scund) html.setAttribute('data-scund', scund);
  }
  function aplica() {
    var s = stare();
    html.setAttribute('data-tema', s.tema.acum);
    html.setAttribute('data-marime', s.marime.valoare);
    html.setAttribute('data-randuri', s.randuri.valoare);
    masuri();
    ascultatori.forEach(function (f) { try { f(s); } catch (e) { /* o interfață nu oprește celelalte */ } });
  }
  window.addEventListener('resize', masuri);
  function trimite(schimbare) {
    var cheie = (document.querySelector('meta[name="founderos-cheie"]') || {}).content || '';
    return fetch('/server/afisare', { method: 'POST', headers: { 'x-cheie': cheie, 'Content-Type': 'application/json' }, body: JSON.stringify(schimbare) })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j && j.eroare) throw new Error(j.eroare.mesaj); return stare(); });
  }
  function alege(fel, valoare) {
    if (!V.trepte[fel] || (valoare !== null && V.trepte[fel].indexOf(valoare) < 0)) return Promise.reject(new Error('Alegere necunoscută.'));
    var schimbare = {};
    schimbare[fel] = valoare;
    if (valoare === null) delete alese[fel]; else alese[fel] = valoare;
    aplica();
    return trimite(schimbare);
  }
  function inapoi() {
    alese = {};
    aplica();
    return trimite({ tema: null, marime: null, randuri: null });
  }
  aplica();
  if (intunecat) {
    var laTema = function () { if (!alese.tema || alese.tema === 'aparat') aplica(); };
    if (intunecat.addEventListener) intunecat.addEventListener('change', laTema); else if (intunecat.addListener) intunecat.addListener(laTema);
  }
  window.Afisare = { stare: stare, alege: alege, inapoi: inapoi, laSchimbare: function (f) { ascultatori.push(f); } };
}());
`;
}

// Ce pune serverul în <head>-ul oricărui index.html pe care îl servește, imediat după <head>: cheia paginii, foaia și
// scriptul afișării, înaintea foilor interfeței (fără script în linie: politica serverului e `script-src 'self'`).
const IN_PAGINA = (cheie) => `<meta name="founderos-cheie" content="${cheie}"><link rel="stylesheet" href="/server/afisare.css"><script src="/server/afisare.js"></script>`;

// ---------- Regula pentru autorii de interfețe (contract/README.md, „Afișarea (1.10)”) ----------
// În foile și în codul unei interfețe: nicio măsură în pixeli în afara liniilor de 1–2 px, a umbrelor și a pragurilor
// de lățime, și niciun `prefers-color-scheme` (culorile de noapte stau sub :root[data-tema="noapte"]). O măsură care
// stă în geometria unui desen (un SVG cu viewBox, diagrama procesului) rămâne în pixeli doar cu semnul `px:` într-un
// comentariu pe același rând (`/* px: în svg */`, `// px: geometria diagramei`). Întoarce rânduri „rând N: …”.
const LINIE = /^(border(?!.*radius)|outline|column-rule|text-decoration-thickness|stroke)/;
const UMBRA = /^(box-shadow|text-shadow|filter|backdrop-filter|--umbra|--inel)/;
const SEMN = /(\/\*|\/\/)\s*px:/;
// în cod, și pixelii lipiți de o valoare calculată: `${x}px`, x + 'px'
const PX_IN_COD = /(?:\d|\}|['"`])px\b/;
function abateri(text, ext) {
  const P = [];
  const randuri = String(text).split(/\r?\n/);
  randuri.forEach((r, i) => {
    if (/prefers-color-scheme/.test(r) && !SEMN.test(r)) P.push(`rând ${i + 1}: prefers-color-scheme (culorile de noapte stau sub :root[data-tema="noapte"])`);
    if (!(ext === '.css' ? /\dpx\b/ : PX_IN_COD).test(r) || SEMN.test(r)) return;
    // fără comentariile de pe rând; pragurile de lățime (@media, @container, matchMedia) sunt îngăduite
    const fara = r.replace(/\/\*.*?\*\//g, '').replace(/(^|[^:])\/\/.*$/, '$1');
    const rest = fara.replace(/\((?:min|max)-(?:width|height):\s*[\d.]+px\)/g, '');
    if (ext === '.css') {
      for (const d of rest.split(/[;{}]/)) {
        if (!/\dpx\b/.test(d)) continue;
        const k = d.indexOf(':');
        const prop = k < 0 ? '' : d.slice(0, k).trim().toLowerCase();
        if (UMBRA.test(prop)) continue;
        const mari = [...d.matchAll(/(-?[\d.]+)px\b/g)].map((m) => Math.abs(Number(m[1]))).filter((x) => x > 2);
        if (LINIE.test(prop) && !mari.length) continue;
        P.push(`rând ${i + 1}: ${d.trim().slice(0, 90)}`);
      }
    } else if (PX_IN_COD.test(rest)) P.push(`rând ${i + 1}: ${rest.trim().slice(0, 90)}`);
  });
  return P;
}

module.exports = { TEME, MARIMI, RANDURI, NUME, PRAG_ECRAN, PORNIRE, ALEGERI, PRAGURI_LATIME, PRAGURI_INALTIME, FISIER, sub, pornire, curata, citeste, scrie, stare, css, script, IN_PAGINA, abateri };
