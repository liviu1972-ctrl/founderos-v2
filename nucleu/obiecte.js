'use strict';
// Obiectele organizației și promisiunea de valoare (metodologia 1.4, §3 și §3a; docs/niveluri/nivelul-2-plan.md,
// „Formatul obiectelor și al promisiunii”). Doar citire și verificare, fără model; doar adăugiri: un proces scris
// înainte rămâne valid.
//
// - Obiectul: `operational/obiecte/<id>.md`, cu antet `id`, `titlu`, `alte_nume` (listă), `stari` (listă de
//   `{ id, titlu, criteriu }`), `unde` (text) și `repere` (listă de căi din loc); corpul spune ce înseamnă. Responsabilul
//   nu se scrie: e al procesului care îl face (primul, în ordinea proceselor), altfel al organizației (`responsabil.js`).
// - La activitate, `intrare` și `rezultat` pot numi obiecte: `{ obiect, stare }`, sau o listă de asemenea forme și de
//   texte; `criteriu_predare`, lângă `rezultat`, spune când îl poate prelua rolul următor. Textul liber rămâne.
// - Promisiunea de valoare: `promisiune.md`, în rădăcina unui loc de organizație, cu antet `promisiunea`, `responsabil`,
//   `revizuire` și `profiluri` (listă de `{ cui, nevoia, produsul, unicitatea, beneficiul }`); corpul e liber.
//
// Ce lipsește (un obiect numit și nescris, o stare necunoscută, o predare fără criteriu, un obiect pe care nu-l face
// nimeni, două obiecte cu același nume, organizația fără promisiune) e „de lămurit”: nu oprește nimic. Ce e scris greșit
// (un id, o stare fără id, o formă fără obiect) apare la `model.js verifica`, ca restul modelului.

const fs = require('fs');
const path = require('path');
const { frontmatter } = require('./yaml');
const { ID, cale, dateLoc, felulLocului } = require('./structura');

// Modelul se cere abia la folosire: `model.js` cere și el acest fișier.
const model = () => require('./model');

const eHarta = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const text = (v) => (v === null || v === undefined || eHarta(v) || Array.isArray(v) || String(v).trim() === '' ? null : String(v).trim());
const lista = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]).map(text).filter(Boolean);
const harti = (v) => (Array.isArray(v) ? v : []).filter(eHarta);
const REVIZUIRI = ['lunar', 'trimestrial', 'semestrial', 'anual'];
const FEL_PROMISIUNE = ['cui', 'nevoia', 'produsul', 'unicitatea', 'beneficiul'];

// „Ofertă trimisă” → „oferta-trimisa”: forma de id a unui nume, ca o trimitere scrisă cu numele să găsească obiectul.
function slug(s) {
  return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64);
}

// ---------- Intrarea și rezultatul unei activități ----------

// `intrare` sau `rezultat`, cum e scris: un text, `{ obiect, stare }` sau o listă de amândouă.
// → { obiecte: [{ obiect, stare }], text, faraObiect }: obiectele și starea cum sunt scrise, textul liber (părțile
// legate cu „; ”) și câte forme n-au `obiect` (le spune verificarea).
function trimiteri(v) {
  const obiecte = [];
  const texte = [];
  let faraObiect = 0;
  for (const x of Array.isArray(v) ? v : v == null ? [] : [v]) {
    if (eHarta(x)) {
      const o = text(x.obiect);
      if (o) obiecte.push({ obiect: o, stare: text(x.stare) });
      else faraObiect++;
    } else if (text(x)) texte.push(text(x));
  }
  return { obiecte, text: texte.length ? texte.join('; ') : null, faraObiect };
}

// Criteriul de predare: lângă `rezultat` (`criteriu_predare`) sau, citit îngăduitor, în forma rezultatului.
function criteriuPredare(d) {
  const scris = text(d.criteriu_predare);
  if (scris) return scris;
  const r = (Array.isArray(d.rezultat) ? d.rezultat : [d.rezultat]).find((x) => eHarta(x) && text(x.criteriu_predare));
  return r ? text(r.criteriu_predare) : null;
}

// Câmpurile pe care le adaugă activității (`model.js`, `formaActivitate`).
function campuriActivitate(d) {
  const i = trimiteri(d.intrare);
  const r = trimiteri(d.rezultat);
  return { intrare: i.text, rezultat: r.text, intrari: i.obiecte, rezultate: r.obiecte, criteriuPredare: criteriuPredare(d) };
}

// ---------- Obiectele ----------

// O stare scrisă ca text („ciornă”) e citită îngăduitor: id-ul din nume.
function stari(v) {
  return (Array.isArray(v) ? v : []).map((x) => {
    if (eHarta(x)) return { id: text(x.id) || (text(x.titlu) ? slug(x.titlu) : null), titlu: text(x.titlu) || text(x.id), criteriu: text(x.criteriu) };
    return text(x) ? { id: slug(x), titlu: text(x), criteriu: null } : null;
  }).filter(Boolean);
}

const forma = (id, d, corp) => ({
  id, titlu: text(d.titlu) || id, alteNume: [...new Set(lista(d.alte_nume))], stari: stari(d.stari), unde: text(d.unde), repere: lista(d.repere),
  text: String(corp || '').trim(), cale: cale.obiect(id),
});

// Ținut minte după cale, cât fișierul are aceeași dată și mărime (ca fișa rolului în `model.js`): textul unei activități
// care numește obiecte le caută la fiecare citire.
const TINUTE = new Map();
function citesteUnul(loc, id, erori) {
  const rel = cale.obiect(id);
  const f = path.join(loc, rel);
  try {
    const st = fs.statSync(f);
    const t = TINUTE.get(f);
    if (t && t.mtimeMs === st.mtimeMs && t.size === st.size) return t.el;
    const { date, corp } = frontmatter(fs.readFileSync(f, 'utf8'));
    const el = forma(id, eHarta(date) ? date : {}, corp);
    TINUTE.set(f, { mtimeMs: st.mtimeMs, size: st.size, el });
    return el;
  } catch (e) {
    TINUTE.delete(f);
    if (erori) erori.push(`${rel}: nu se poate citi (${e.message})`);
    return null;
  }
}

// Fișierele obiectelor, fără variantele lăsate de sincronizare.
function numele(loc) {
  try {
    return fs.readdirSync(path.join(loc, cale.obiecte()), { withFileTypes: true })
      .filter((f) => f.isFile() && f.name.endsWith('.md') && !f.name.includes('.varianta-')).map((f) => f.name.slice(0, -3)).sort();
  } catch { return []; }
}

// Obiectele locului, în ordinea id-urilor. Unul care nu se poate citi lipsește și ajunge la `erori`.
const obiecte = (loc, erori) => numele(loc).map((id) => citesteUnul(loc, id, erori)).filter(Boolean);

function obiect(loc, id) {
  if (!ID.test(String(id)) || !numele(loc).includes(String(id))) throw Object.assign(new Error(`Nu există obiectul „${id}”.`), { cod: 'lipsa' });
  const erori = [];
  const o = citesteUnul(loc, id, erori);
  if (!o) throw Object.assign(new Error(erori[0]), { cod: 'validare' });
  return o;
}

// Obiectul numit de o trimitere: după id, apoi după numele lui și celelalte nume, în forma de id. null: nu e scris.
function gaseste(L, scris) {
  const s = slug(scris);
  return L.find((o) => o.id === scris) || L.find((o) => o.id === s) || L.find((o) => [o.titlu, ...o.alteNume].some((n) => slug(n) === s)) || null;
}
const stareaLui = (o, scris) => { const s = slug(scris); return o.stari.find((x) => x.id === scris || x.id === s || slug(x.titlu) === s) || null; };

// O trimitere a unei activități, citită față de obiecte: { obiect: id | null, scris, stare: id | null, stareScrisa, text }.
// Textul e gata de arătat: „Ofertă (ciornă)”; un obiect nescris se arată cum e scris.
function rezolva(L, r) {
  const o = gaseste(L, r.obiect);
  const s = o && r.stare ? stareaLui(o, r.stare) : null;
  const titlu = o ? o.titlu : r.obiect;
  const stare = s ? s.titlu : r.stare;
  return { obiect: o ? o.id : null, scris: r.obiect, stare: s ? s.id : null, stareScrisa: r.stare, text: stare ? `${titlu} (${stare})` : titlu };
}

// Activitatea, cu `intrare` și `rezultat` ca text de arătat și când numesc obiecte (taskul, harta, contractul le citesc
// ca text): întâi obiectele, apoi textul liber.
function cuTexte(loc, a) {
  if (!a || (!a.intrari.length && !a.rezultate.length)) return a;
  const L = obiecte(loc);
  const pune = (refs, liber) => [...refs.map((r) => rezolva(L, r).text), liber].filter(Boolean).join('; ') || null;
  a.intrare = pune(a.intrari, a.intrare);
  a.rezultat = pune(a.rezultate, a.rezultat);
  return a;
}

// Cine face și cine primește fiecare obiect scris, în ordinea proceselor și a activităților lor:
// Map(<id> → { fac: [{ proces, activitate, stare }], primesc: [...] }).
function folosiri(loc, L = obiecte(loc)) {
  const out = new Map(L.map((o) => [o.id, { fac: [], primesc: [] }]));
  if (!L.length) return out;
  for (const p of model().procese(loc)) {
    for (const a of model().activitati(loc, p)) {
      for (const [camp, unde] of [['rezultate', 'fac'], ['intrari', 'primesc']]) {
        for (const r of a[camp]) {
          const x = rezolva(L, r);
          const loc_ = x.obiect && out.get(x.obiect)[unde];
          if (loc_ && !loc_.some((y) => y.proces === p.id && y.activitate === a.id && y.stare === x.stare)) loc_.push({ proces: p.id, activitate: a.id, stare: x.stare });
        }
      }
    }
  }
  return out;
}

// Procesul de al cărui responsabil e obiectul: primul care îl face. null când nu-l face nicio activitate.
function procesulObiectului(loc, id) {
  const f = folosiri(loc).get(id);
  return f && f.fac.length ? f.fac[0].proces : null;
}

// Responsabilul obiectului, socotit (`responsabil.js`): al procesului care îl face, altfel al organizației.
const responsabil = (loc, id) => require('./responsabil').cine(loc, `obiect:${id}`).seOcupa;

// ---------- Promisiunea de valoare ----------

const exista = (loc) => fs.existsSync(path.join(loc, cale.promisiune()));

// Promisiunea organizației, sau null (locul personal nu are; o organizație fără `promisiune.md`, nici ea). Un fișier
// care nu se poate citi dă null și ajunge la `erori`.
function promisiune(loc, erori) {
  if (felulLocului(loc) === 'personal' || !exista(loc)) return null;
  try {
    const { date, corp } = frontmatter(fs.readFileSync(path.join(loc, cale.promisiune()), 'utf8'));
    const d = eHarta(date) ? date : {};
    return {
      promisiunea: text(d.promisiunea), responsabil: text(d.responsabil), revizuire: text(d.revizuire),
      profiluri: harti(d.profiluri).map((x) => Object.fromEntries(FEL_PROMISIUNE.map((k) => [k, text(x[k])]))),
      text: String(corp || '').trim(), cale: cale.promisiune(),
    };
  } catch (e) {
    if (erori) erori.push(`${cale.promisiune()}: nu se poate citi (${e.message})`);
    return null;
  }
}

// ---------- Golurile: „de lămurit”, fără să oprească nimic ----------

// Numele rolului pentru om: funcția din fișă, altfel id-ul.
function numeRol(loc, rol) {
  try { return text(frontmatter(fs.readFileSync(path.join(loc, cale.fisa(rol)), 'utf8')).date.functie) || rol; } catch { return rol; }
}

const gol = (element, parte, intrebare) => ({ grav: 'lamurit', element, parte, intrebare });

// Golurile unui proces, din obiectele activităților lui: un obiect numit și nescris, o stare pe care obiectul n-o are, un
// rezultat predat altui rol (activitatea următoare, în aceeași listă, e a altui rol) fără criteriu de predare. Ca la
// `model.goluri`: elementul (cheia din contract), partea (`obiect` sau null) și o singură întrebare.
function goluriProces(loc, p, activ) {
  const G = [];
  const vazute = new Set();
  const pune = (element, parte, intrebare) => { if (!vazute.has(element + intrebare)) { vazute.add(element + intrebare); G.push(gol(element, parte, intrebare)); } };
  const A = new Map(activ.map((a) => [a.id, a]));
  // 30 dec.: și obiectul primit de cineva din afară, de la activitate sau de pe ieșirea deciziei ei
  const trimise = (a) => [a.trimite, ...model().deciziile(a.decizie).flatMap((d) => d.iesiri.map((e) => e.trimite))].filter((t) => t && t.obiect);
  const L = activ.some((a) => (a.intrari || []).length || (a.rezultate || []).length || trimise(a).length) ? obiecte(loc) : [];
  const afara = new Set(p.dinAfara.map((x) => x.id));
  const facute = new Set();
  for (const ids of [p.activitati, ...p.subprocese.map((s) => s.activitati)]) {
    ids.forEach((id, i) => {
      const a = A.get(id);
      if (!a || facute.has(id)) return;
      facute.add(id);
      const ka = `activitate:${p.id}/${a.id}`;
      for (const r of [...(a.intrari || []), ...(a.rezultate || []), ...trimise(a)]) {
        const o = gaseste(L, r.obiect);
        if (!o) pune(ka, 'obiect', `Ce înseamnă „${r.obiect}”, la „${a.titlu}”? Nu e încă printre obiectele organizației.`);
        else if (r.stare && !stareaLui(o, r.stare)) pune(ka, 'obiect', `Ce înseamnă „${o.titlu}” în starea „${r.stare}”? Nu e printre stările lui.`);
      }
      const urm = A.get(ids[i + 1]);
      if (a.rol && urm && urm.rol && urm.rol !== a.rol && !afara.has(a.rol) && !afara.has(urm.rol) && !a.criteriuPredare) {
        pune(ka, null, `Când e gata ce predă „${a.titlu}”, ca „${numeRol(loc, urm.rol)}” să-l poată prelua?`);
      }
    });
  }
  return G;
}

// Cheia organizației în contract: `organizatie:<id din loc.yaml, altfel numele folderului>`.
const cheiaOrganizatiei = (loc) => `organizatie:${text(dateLoc(loc).id) || path.basename(path.resolve(loc))}`;

// Golurile organizației: un obiect pe care nu-l face nicio activitate; două obiecte cu un nume comun (titlul, id-ul
// sau unul din `alte_nume`); organizația fără promisiune de valoare (un singur rând, la organizație).
function goluriOrganizatie(loc, { L = obiecte(loc), fol = null } = {}) {
  const F = fol || folosiri(loc, L);
  const G = [];
  for (const o of L) if (!(F.get(o.id) || { fac: [] }).fac.length) G.push(gol(`obiect:${o.id}`, 'obiect', `Ce activitate face „${o.titlu}”? Nu e încă rezultatul niciunei activități.`));
  const nume = (o) => [o.id, o.titlu, ...o.alteNume].map((n) => [slug(n), n]).filter(([s]) => s);
  for (let i = 0; i < L.length; i++) {
    for (let j = i + 1; j < L.length; j++) {
      const ale = new Set(nume(L[j]).map(([s]) => s));
      const comun = nume(L[i]).find(([s]) => ale.has(s));
      if (comun) G.push(gol(`obiect:${L[i].id}`, 'obiect', `„${L[i].titlu}” și „${L[j].titlu}” sunt același lucru? Amândouă se numesc „${comun[1]}”.`));
    }
  }
  if (felulLocului(loc) === 'organizatie') {
    let p = null;
    try { p = promisiune(loc); } catch { p = null; }
    if (!p || !p.promisiunea) {
      const nm = text(dateLoc(loc).nume) || 'organizația voastră';
      G.push(gol(cheiaOrganizatiei(loc), null, `Ce rezultat obține clientul de la „${nm}”? Organizația nu are încă promisiunea de valoare.`));
    }
  }
  return G;
}

// Golurile din obiecte ale întregului loc: ale fiecărui proces, apoi ale organizației (pentru `model.js verifica`).
function deLamurit(loc) {
  const L = obiecte(loc);
  const out = [];
  for (const p of model().procese(loc)) out.push(...goluriProces(loc, p, model().activitati(loc, p)));
  return [...out, ...goluriOrganizatie(loc, { L })];
}

// ---------- Verificarea formei ----------

// Ce e scris greșit în obiecte, în formele lor din activități și în promisiune. Mesajele: „<cale>: <ce e greșit>”.
function verifica(loc) {
  const P = [];
  const necitite = (rel, txt) => {
    const av = [];
    try { frontmatter(txt, { avertismente: av }); } catch { return; }
    for (const x of av) P.push(`${rel}, rândul ${x.rand}: ${x.motiv} („${x.text}”)`);
  };
  for (const id of numele(loc)) {
    const rel = cale.obiect(id);
    let txt;
    try { txt = fs.readFileSync(path.join(loc, rel), 'utf8'); } catch (e) { P.push(`${rel}: nu se poate citi (${e.message})`); continue; }
    let d;
    try { d = frontmatter(txt).date; } catch (e) { P.push(`${rel}: nu se poate citi (${e.message})`); continue; }
    d = eHarta(d) ? d : {};
    if (!ID.test(id)) P.push(`${rel}: numele fișierului („${id}”) nu e un id: litere mici, cifre și cratimă`);
    if (d.id !== undefined && d.id !== null && String(d.id) !== id) P.push(`${rel}: id-ul din antet („${d.id}”) nu e numele fișierului („${id}”)`);
    if (d.stari !== undefined && d.stari !== null && !Array.isArray(d.stari)) P.push(`${rel}: stari e o listă de forma „- { id, titlu, criteriu }”`);
    const vazute = new Set();
    for (const s of stari(d.stari)) {
      if (!s.id && !s.titlu) P.push(`${rel}: o stare n-are nici id, nici titlu`);
      else if (!s.id || !ID.test(s.id)) P.push(`${rel}: starea „${s.titlu || s.id || ''}” nu are un id: litere mici, cifre și cratimă`);
      else if (vazute.has(s.id)) P.push(`${rel}: starea „${s.id}” e scrisă de mai multe ori`);
      if (s.id) vazute.add(s.id);
    }
    necitite(rel, txt);
  }
  // formele din activități: o hartă fără `obiect` nu spune nimic, deci se spune
  for (const p of model().procese(loc)) {
    for (const a of model().activitati(loc, p)) {
      let d;
      try { d = frontmatter(fs.readFileSync(path.join(loc, a.cale), 'utf8')).date || {}; } catch { continue; }
      for (const camp of ['intrare', 'rezultat']) {
        if (trimiteri(d[camp]).faraObiect) P.push(`${a.cale}: ${camp} are o formă fără „obiect” (de forma { obiect, stare })`);
      }
    }
  }
  if (exista(loc)) {
    const rel = cale.promisiune();
    if (felulLocului(loc) === 'personal') P.push(`${rel}: locul personal nu are promisiune de valoare; ea e a unei organizații`);
    else {
      let txt = '';
      try { txt = fs.readFileSync(path.join(loc, rel), 'utf8'); } catch (e) { P.push(`${rel}: nu se poate citi (${e.message})`); }
      const d = (() => { try { const x = frontmatter(txt).date; return eHarta(x) ? x : {}; } catch { return {}; } })();
      if (text(d.revizuire) && !REVIZUIRI.includes(text(d.revizuire))) P.push(`${rel}: revizuire „${text(d.revizuire)}”: ${REVIZUIRI.join(', ')}`);
      if (text(d.responsabil) && !/^(om|rol):[a-z0-9][a-z0-9-]{0,63}$/.test(text(d.responsabil))) P.push(`${rel}: responsabil „${text(d.responsabil)}”: om:<id> sau rol:<id>`);
      if (d.profiluri !== undefined && d.profiluri !== null && (!Array.isArray(d.profiluri) || d.profiluri.some((x) => !eHarta(x)))) P.push(`${rel}: profiluri e o listă de forma „- { cui, nevoia, produsul, unicitatea, beneficiul }”`);
      if (txt) necitite(rel, txt);
    }
  }
  return P;
}

// ---------- Harta ----------

// Rândul obiectelor din `harta.md`: doar numărul și numele, în cel mult `max` caractere; '' fără obiecte.
function randHarta(loc, max = 300) {
  const L = obiecte(loc);
  if (!L.length) return '';
  const cap = `Obiectele organizației (${L.length}): `;
  const puse = [];
  let lung = cap.length;
  for (const o of L) {
    const t = String(o.titlu).replace(/\s+/g, ' ').trim();
    if (puse.length && lung + t.length + 2 > max - 20) break;
    puse.push(t);
    lung += t.length + 2;
  }
  const rest = L.length - puse.length;
  return `${cap}${puse.join(', ')}${rest ? ` și încă ${rest}` : ''}.`;
}

module.exports = {
  slug, trimiteri, criteriuPredare, campuriActivitate, cuTexte, obiecte, obiect, gaseste, stareaLui, rezolva, folosiri, procesulObiectului, responsabil,
  promisiune, goluriProces, goluriOrganizatie, deLamurit, cheiaOrganizatiei, verifica, randHarta, REVIZUIRI, FEL_PROMISIUNE,
};
