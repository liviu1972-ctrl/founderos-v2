'use strict';
// Destinațiile somnului (docs/memoria-agentilor.md §5; docs/memoria-organizatiei.md §5), în afara părților caietului,
// pe care le scrie `caiet.js`, și a paginilor de cunoaștere și a hotărârilor (`cunoastere.js`, `decizii.js`):
// preferințele omului (un fișier pe preferință), „Aflat în lucru” din profil, taskul (doar cu om și termen),
// observația din Jurnalul Operațional (prin `jurnal.js`), nota discuției, semnele (prin `semne.js`, al cărților) și
// rândurile vechi puse în istoricul caietului. Plus tranzacția lotului: ce s-a scris se desface dacă lotul cade la
// mijloc. Nimic de aici nu scrie în `fisa.md`, `reguli.md`, `standard.md` sau `organizatia.md`; programul nu face
// taskuri din fire (memoria organizației §1, principiul 8), deci „Fire active” nu mai e o destinație.

const fs = require('fs');
const path = require('path');
const { cale } = require('./structura');
const note = require('./note');
const C = require('./caiet');
const { slug } = require('./om');

function scrieAtomic(abs, text) {
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  const tmp = `${abs}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, abs);
}
const citeste = (abs) => { try { return fs.readFileSync(abs, 'utf8'); } catch { return null; } };

// ---------- Tranzacția lotului ----------

function fisiereSub(abs) {
  let st;
  try { st = fs.statSync(abs); } catch { return []; }
  if (st.isFile()) return [abs];
  if (!st.isDirectory()) return [];
  return fs.readdirSync(abs).flatMap((n) => fisiereSub(path.join(abs, n)));
}

// Ține copia fișierelor pe care le poate atinge un lot: caietul agenților, semnele, starea, nota somnului și semnul,
// profilul omului, Jurnalul Operațional (o constatare se adaugă la o observație deschisă) și, într-o organizație,
// cunoașterea locului și hotărârile; din taskuri și din notele discuțiilor, doar lista (somnul acolo doar adaugă).
// `anuleaza()` pune totul la loc: un lot căzut nu lasă jumătăți și nu mută semnul.
function tranzactie(loc, { agenti = [], personal = null, azi, organizatie = false } = {}) {
  const intregi = [...new Set([
    ...agenti.flatMap((a) => [cale.caiet(a), cale.dirCaiet(a), `${cale.biblioteca(a)}/semne.md`]).map((r) => path.join(loc, r)),
    path.join(loc, cale.stare()), path.join(loc, cale.semnSomn()), path.join(loc, cale.notaSomnului(azi)), path.join(loc, cale.jurnal()),
    // notele zilei ale locului (și în locul personal, raportul 93)
    path.join(loc, cale.cunoastere(), 'notele-zilei.md'),
    ...(organizatie ? [cale.cunoastere(), cale.decizii()].map((r) => path.join(loc, r)) : []),
    // în locul personal: lista „Țin de” și semnele pe conversațiile omului din organizațiile lui
    ...(personal ? [path.join(personal, cale.profil()), path.join(personal, cale.tinDe()), path.join(personal, path.dirname(cale.semnSomnOrganizatiei('x')))] : []),
  ])];
  const doarNoi = [cale.taskuri(), cale.sesiuni()].map((r) => path.join(loc, r));
  const copie = new Map();
  for (const d of intregi) for (const f of fisiereSub(d)) copie.set(f, fs.readFileSync(f));
  const existente = new Set(doarNoi.flatMap(fisiereSub));
  return {
    anuleaza() {
      for (const d of intregi) for (const f of fisiereSub(d)) if (!copie.has(f)) fs.rmSync(f, { force: true });
      for (const [f, b] of copie) {
        let acum = null;
        try { acum = fs.readFileSync(f); } catch { /* șters */ }
        if (!acum || !acum.equals(b)) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); }
      }
      for (const d of doarNoi) for (const f of fisiereSub(d)) if (!existente.has(f)) fs.rmSync(f, { force: true });
    },
  };
}

// ---------- Note în fișiere care nu sunt părți ale caietului ----------

function citesteFisier(abs) {
  const text = citeste(abs);
  const t = text == null ? '' : text;
  const randuri = text == null ? [] : t.split(/\r?\n/);
  const n = [];
  randuri.forEach((r, i) => { const x = note.citesteRand(r); if (x && x.nume) n.push({ ...x, rand: i }); });
  return { abs, exista: text != null, text: t, eol: t.includes('\r\n') ? '\r\n' : '\n', randuri, note: n };
}

function scrieRanduri(doc, randuri) {
  const r = [...randuri];
  while (r.length && r[r.length - 1] === '') r.pop();
  scrieAtomic(doc.abs, `${r.join(doc.eol)}${doc.eol}`);
}

// Rescrie pe loc nota cu același nume sau o adaugă la capătul secțiunii `sectiune` (titlu `## …`), făcută dacă lipsește.
function scrieNotaInFisier(abs, nota, { sectiune = null, cap = null } = {}) {
  const rand = note.scrieRand(nota);
  const doc = citesteFisier(abs);
  const randuri = doc.exista ? [...doc.randuri] : [...(cap || [])];
  const vechea = doc.note.find((n) => n.nume === nota.nume);
  if (vechea) { randuri[vechea.rand] = rand; scrieRanduri(doc, randuri); return rand; }
  let unde = randuri.length;
  if (sectiune) {
    const i = randuri.findIndex((r) => r.trim() === `## ${sectiune}`);
    if (i < 0) {
      while (randuri.length && randuri[randuri.length - 1] === '') randuri.pop();
      randuri.push('', `## ${sectiune}`, '');
      unde = randuri.length;
    } else {
      let j = i + 1;
      while (j < randuri.length && !/^#{1,2}\s/.test(randuri[j])) j += 1;
      while (j > i + 1 && randuri[j - 1] === '') j -= 1;
      unde = j;
      if (unde === i + 1) { randuri.splice(unde, 0, ''); unde += 1; }
    }
  } else {
    while (randuri.length && randuri[randuri.length - 1] === '') randuri.pop();
    unde = randuri.length;
  }
  randuri.splice(unde, 0, rand);
  scrieRanduri(doc, randuri);
  return rand;
}

function scoateNotaDinFisier(abs, nume) {
  const doc = citesteFisier(abs);
  const n = doc.note.find((x) => x.nume === nume);
  if (!n) return null;
  scrieRanduri(doc, doc.randuri.filter((_, i) => i !== n.rand));
  const { rand: _r, ...nota } = n;
  return nota;
}

// ---------- Preferințele omului: `cunoastere/profil/preferinte/<fișier>.md`, o notă pe fișier ----------

const campAntet = (text, k) => {
  const cap = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text || '');
  const m = cap && new RegExp(`^${k}:[ \\t]*["']?([^"'\\r\\n]+)`, 'm').exec(cap[1]);
  return m ? m[1].trim() : null;
};

// Preferințele cu nota lor: { fisier, abs, titlu, nota, inlocuita } (cele fără notă în formă se sar: le-a scris
// altcineva, într-o formă veche, și rămân cum sunt).
function preferinte(personal) {
  const dir = path.join(personal, cale.preferinte());
  let nume = [];
  try { nume = fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort(); } catch { return []; }
  return nume.map((f) => {
    const abs = path.join(dir, f);
    const doc = citesteFisier(abs);
    return { fisier: f, abs, titlu: campAntet(doc.text, 'titlu'), nota: doc.note[0] || null, inlocuita: Boolean(campAntet(doc.text, 'inlocuita_de') || campAntet(doc.text, 'retrasa')) };
  }).filter((p) => p.nota);
}

const titluCurat = (t) => note.scurt(String(t).replace(/"([^"]*)"/g, '„$1”').replace(/"/g, '”'), 120);

function scriePreferinta(personal, nota, titlu) {
  const dir = path.join(personal, cale.preferinte());
  const baza = slug(titlu || nota.text).slice(0, 60).replace(/-+$/, '') || 'preferinta';
  let f = `${baza}.md`;
  for (let k = 2; fs.existsSync(path.join(dir, f)); k += 1) f = `${baza}-${k}.md`;
  scrieAtomic(path.join(dir, f), `---\ntitlu: "${titluCurat(titlu || nota.text)}"\n---\n\n${note.scrieRand(nota)}\n`);
  return f;
}

// Preferința veche rămâne arhiva ei: primește `inlocuita_de: <fișierul nou>` în antet (cum citește `memorie.js`).
function marcheazaInlocuita(personal, fisier, deFisier) {
  const abs = path.join(personal, cale.preferinte(), fisier);
  const text = citeste(abs);
  if (text == null || campAntet(text, 'inlocuita_de')) return;
  const nou = /^---\r?\n/.test(text) ? text.replace(/^---(\r?\n)/, `---$1inlocuita_de: ${deFisier}$1`) : `---\ninlocuita_de: ${deFisier}\n---\n\n${text}`;
  scrieAtomic(abs, nou);
}

// ---------- Profilul: „Aflat în lucru” din fișierul potrivit ----------

const SECTIUNE_PROFIL = 'Aflat în lucru';
const caleProfil = (personal, fisier) => path.join(personal, cale.profil(), `${fisier}.md`);

function noteProfil(personal, fisiere) {
  return fisiere.flatMap((f) => citesteFisier(caleProfil(personal, f)).note.map(({ rand: _r, ...nota }) => ({ fisier: f, nota })));
}

const scrieInProfil = (personal, fisier, nota) => scrieNotaInFisier(caleProfil(personal, fisier), nota, { sectiune: SECTIUNE_PROFIL, cap: [`# ${fisier}`] });

// ---------- Taskul și observația ----------

const areTaskuri = (loc) => fs.existsSync(path.join(loc, cale.taskuri()));
const areJurnal = (loc) => fs.existsSync(path.join(loc, cale.jurnal()));

// Taskul cu cheia creării `somn:<numele notei>`: același candidat, reluat, găsește taskul existent. `responsabil` e
// cel spus de om („om:<id>” sau „rol:<id>”), iar termenul e cel spus de el: altfel somnul nu face task.
function adaugaTask(loc, { nume, text, responsabil, termen, descriere }) {
  const T = require('./taskuri');
  const t = T.creeaza(loc, { titlu: note.textScris(text), responsabil, termen, creare: `somn:${nume}`, descriere }, { de: 'sistem' });
  return t.id;
}

// Observația din Jurnalul Operațional, de la `de` (agentul, `rol:<id>`, sau `sistem`, la lotul organizației), despre
// elementul dat (`despre`, în forma din `jurnal.DESPRE`; altfel organizația); aceeași observație (același text, de la
// același autor) nu se scrie a doua oară.
function adaugaObservatie(loc, { text, de, despre, fel }) {
  const J = require('./jurnal');
  const t = note.textScris(text);
  const existenta = J.lista(loc).find((o) => o.de === de && note.fara(o.text) === note.fara(t));
  if (existenta) return { id: existenta.id, noua: false };
  const o = J.adauga(loc, { text: t, fel: fel || 'oportunitate', despre: J.DESPRE.test(String(despre || '')) ? despre : null }, { de });
  return { id: o.id, noua: true };
}

// ---------- Nota discuției (memoria organizației §5, §11) ----------

// Nota unei discuții fără notă, scrisă de somn în `memorie/sesiuni/<data>-<subiect>.md`, cu `conversatia:` în antet,
// ca să nu mai fie socotită fără notă. → { cale, noua }
function scrieNotaDiscutiei(loc, { data, titlu, randuri, conversatia, om = null, numeOm = null, discutia = null }) {
  const antet = require('./antet');
  const { conversatiiCuNota } = require('./sursa-somnului');
  const dir = cale.sesiuni();
  if (conversatiiCuNota(loc).has(conversatia)) return { cale: null, noua: false };
  const t = note.textScris(titlu).slice(0, 150);
  const baza = slug(t).slice(0, 60).replace(/-+$/, '') || 'discutia';
  let rel = `${dir}/${data}-${baza}.md`;
  for (let n = 2; fs.existsSync(path.join(loc, rel)); n++) rel = `${dir}/${data}-${baza}-${n}.md`;
  const corp = [
    `# ${t}`, '',
    `Nota discuției${discutia ? ` „${discutia}”` : ''}${numeOm ? `, cu ${numeOm}` : ''}, scrisă de somn: discuția nu avea notă.`, '',
    ...randuri.map((r) => `- ${note.textScris(r)}`),
  ].join('\n');
  antet.scrie(loc, rel, { conversatia, data, om: om ? `om:${om}` : undefined, scrisa_de: 'somn' }, corp, { ordine: ['conversatia', 'data', 'om', 'scrisa_de'] });
  return { cale: rel, noua: true };
}

// ---------- Semnele: singurul loc legat de cărți (`semne.js`, P7) ----------

// Pune semnul sau îl întărește, prin funcția cărților; dacă ea lipsește, întoarce null (semnul rămâne neașezat).
function puneSemn(loc, agent, { carte, titlu, text, zi }) {
  let S;
  try { S = require('./semne'); } catch { return null; }
  if (!S || typeof S.puneSemn !== 'function') return null;
  return S.puneSemn(loc, agent, { carte, titlu, text, zi });
}

// ---------- Istoricul caietului: rânduri vechi care nu sunt note ----------

function adaugaInIstoric(loc, agent, an, randuri) {
  if (!randuri.length) return;
  const abs = path.join(loc, C.caleParte(agent, `istoric/${an}`));
  const doc = citesteFisier(abs);
  const r = doc.exista ? [...doc.randuri] : [`# Istoricul caietului, ${an}`, '', 'Notele ieșite din caiet: înlocuite, coborâte, retrase. Nu se încarcă; se caută.'];
  while (r.length && r[r.length - 1] === '') r.pop();
  r.push('', ...randuri);
  scrieRanduri(doc, r);
}

module.exports = {
  tranzactie, citesteFisier, scrieNotaInFisier, scoateNotaDinFisier,
  preferinte, scriePreferinta, marcheazaInlocuita, noteProfil, scrieInProfil, caleProfil, SECTIUNE_PROFIL,
  areTaskuri, areJurnal, adaugaTask, adaugaObservatie, scrieNotaDiscutiei, puneSemn, adaugaInIstoric,
};
