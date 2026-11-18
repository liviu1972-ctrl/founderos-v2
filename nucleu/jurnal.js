'use strict';
// Jurnalul Operațional (planul rescrierii, §3): observațiile din execuție, câte un fișier în
// `jurnal-operational/<an>/<AAAA-LL-ZZ>-<subiect>.md`. Aici scrie și agentul, când vede ceva de schimbat în model:
// el lucrează în execuție, iar procesele, activitățile și proiectele le schimbă oamenii (arhitectura, §4, regula 5).
// O observație trece prin trei stări: nouă, analizată, închisă; la închidere se spune ce a ieșit din ea (o ajustare,
// un task, un proiect, o informație pentru strategie sau nimic). Actorul, erorile cu cod și scrierea sub blocare
// sunt cele de la taskuri.

const fs = require('fs');
const path = require('path');
const antet = require('./antet');
const { ID, ID_TASK, ID_CAZ, cale } = require('./structura');
const { subLacat } = require('./lacat');
const { slug } = require('./om');

const FELURI = ['problema', 'blocaj', 'neconformitate', 'oportunitate'];
const STARI = ['noua', 'analizata', 'inchisa'];
const STARI_DESCHISE = ['noua', 'analizata'];
const URMARI = ['ajustare', 'task', 'proiect', 'strategie', 'nimic'];
const ORDINE = ['tip', 'id', 'versiune', 'subiect', 'de', 'despre', 'fel', 'stare', 'urmare', 'legatura', 'la', 'analizata_de', 'analizata_la', 'inchisa_de', 'inchisa_la'];
const ACTOR = /^(om|rol|asistent):[a-z0-9][a-z0-9-]{0,63}$/;
const ID_OBSERVATIE = /^\d{4}-\d{2}-\d{2}-[a-z0-9][a-z0-9-]{0,63}$/;
// Despre ce e observația: se verifică forma, nu existența (procesul poate fi tocmai cel care lipsește).
const id = ID.source.slice(1, -1);
const DESPRE = new RegExp(`^(?:proces:${id}|activitate:${id}/${id}|caz:${ID_CAZ.source.slice(1, -1)}|proiect:${id}|livrabil:${id}/${id})$`);

const eroare = (cod, mesaj) => Object.assign(new Error(mesaj), { cod });
const moment = (d = new Date()) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
// Ziua din id e a calculatorului (ora locală): „observația de azi” e cea scrisă azi, pentru omul de aici.
const azi = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const gol = (v) => v === null || v === undefined || String(v).trim() === '';
const text = (v) => (gol(v) ? null : String(v).trim());

function actor(A = {}) {
  if (A.de !== 'sistem' && !ACTOR.test(String(A.de))) throw eroare('validare', `Cine scrie trebuie să fie „om:<id>”, „rol:<id>”, „asistent:<id>” sau „sistem”, nu „${A.de}”.`);
  return { de: A.de };
}

// Observația o scrie oricine; o analizează și o închid oamenii (§7: „Oamenii o analizează și o închid”).
function unOm(A) {
  const a = actor(A);
  if (!/^om:/.test(a.de)) throw eroare('validare', `O observație o analizează și o închide un om („om:<id>”), nu „${a.de}”.`);
  return a;
}

const lacatul = (loc) => path.join(loc, '.git', 'founderos-jurnal.lock');
const exista = (loc, rel) => fs.existsSync(path.join(loc, rel));

function citeste(loc, rel) {
  const { date: d, corp } = antet.citeste(loc, rel);
  if (d.tip !== 'observatie') throw new Error(`${rel} nu e o observație`);
  return {
    id: path.basename(rel, '.md'), subiect: text(d.subiect), de: text(d.de), despre: text(d.despre), fel: text(d.fel) || 'problema', stare: text(d.stare) || 'noua',
    urmare: text(d.urmare), legatura: text(d.legatura), la: text(d.la), analizataDe: text(d.analizata_de), analizataLa: text(d.analizata_la),
    inchisaDe: text(d.inchisa_de), inchisaLa: text(d.inchisa_la), versiune: Number.isInteger(d.versiune) && d.versiune > 0 ? d.versiune : 1,
    // contractul 1.4: lămurirea scrisă la închidere stă în corp, sub „## Lămurirea”; textul observației e restul
    text: TITLU_LAMURIRE.test(corp) ? require('./model').faraSectiune(corp, 'Lămurirea') : corp,
    lamurire: TITLU_LAMURIRE.test(corp) ? require('./model').sectiune(corp, 'Lămurirea') || null : null, cale: rel,
  };
}
const TITLU_LAMURIRE = /^##[ \t]+Lămurirea[ \t]*$/m;

// Observațiile locului, de la cea mai veche, și fișierele care nu se pot citi: se raportează, nu dispar în tăcere.
// Varianta lăsată de sincronizare (`<id>.varianta-<om>-<zi>.md`) nu e o a doua observație.
function cuErori(loc) {
  const observatii = [];
  const erori = [];
  const dir = path.join(loc, cale.jurnal());
  if (!fs.existsSync(dir)) return { observatii, erori };
  for (const an of fs.readdirSync(dir, { withFileTypes: true }).filter((x) => x.isDirectory() && /^\d{4}$/.test(x.name)).map((x) => x.name).sort()) {
    for (const f of fs.readdirSync(path.join(dir, an)).filter((x) => x.endsWith('.md') && !x.includes('.varianta-')).sort()) {
      const rel = `${cale.jurnal()}/${an}/${f}`;
      try { observatii.push(citeste(loc, rel)); } catch (e) { erori.push({ cale: rel, mesaj: e.message }); }
    }
  }
  return { observatii, erori };
}

// lista(loc) → toate; lista(loc, { stare: 'noua' }) sau { stare: ['noua', 'analizata'] } → doar cele în starea cerută.
function lista(loc, { stare } = {}) {
  const stari = stare == null ? null : [].concat(stare);
  if (stari) for (const s of stari) if (!STARI.includes(s)) throw eroare('validare', `Starea unei observații e una dintre: ${STARI.join(', ')}; nu „${s}”.`);
  return cuErori(loc).observatii.filter((o) => !stari || stari.includes(o.stare));
}

const ilizibile = (loc) => cuErori(loc).erori;

function gaseste(loc, idObs) {
  const rel = ID_OBSERVATIE.test(String(idObs)) ? cale.observatie(idObs) : null;
  if (!rel || !exista(loc, rel)) throw eroare('lipsa', `Nu există observația „${idObs}”.`);
  return citeste(loc, rel);
}

// Subiectul nespus se ia din primele cuvinte ale textului.
const subiectDin = (t) => t.split(/\s+/).slice(0, 5).join(' ');

// input: { text, fel? (implicit problema), despre?, subiect? }
// Id-ul: <AAAA-LL-ZZ>-<subiectul, fără diacritice>; al doilea cu același subiect în aceeași zi primește „-2”.
function adauga(loc, input = {}, A) {
  const a = actor(A);
  const t = text(input.text);
  if (!t) throw eroare('validare', 'Observația are nevoie de „text”: ce s-a văzut.');
  const fel = gol(input.fel) ? 'problema' : input.fel;
  if (!FELURI.includes(fel)) throw eroare('validare', `Felul observației e unul dintre: ${FELURI.join(', ')}; nu „${fel}”.`);
  const despre = text(input.despre);
  if (despre && !DESPRE.test(despre)) throw eroare('validare', `„despre” e „proces:<id>”, „activitate:<proces>/<id>”, „caz:<id>”, „proiect:<id>” sau „livrabil:<proiect>/<id>”; nu „${despre}”.`);
  const subiect = slug(text(input.subiect) || subiectDin(t)).slice(0, 48).replace(/-+$/, '');
  if (!subiect) throw eroare('validare', 'Din text nu iese un subiect pentru numele fișierului; dă-l la „subiect”.');
  return subLacat(lacatul(loc), () => {
    const zi = azi();
    let idObs = `${zi}-${subiect}`;
    for (let n = 2; exista(loc, cale.observatie(idObs)); n++) idObs = `${zi}-${subiect}-${n}`;
    // subiectul dat se ține (raportul 30a): e titlul observației în aplicații; nedat, titlul e începutul textului
    const d = { tip: 'observatie', id: idObs, versiune: 1, subiect: text(input.subiect) || undefined, de: a.de, despre, fel, stare: 'noua', urmare: null, legatura: null, la: moment() };
    antet.scrie(loc, cale.observatie(idObs), d, t, { ordine: ORDINE });
    return gaseste(loc, idObs);
  });
}

// Schimbă antetul unei observații sub blocare; textul ei rămâne cum a fost scris.
// Versiunea trimisă trebuie să fie cea de acum (§13); fără ea (din chat), nu se verifică.
function schimba(loc, idObs, aplica, versiune, corpul = (c) => c) {
  return subLacat(lacatul(loc), () => {
    const o = gaseste(loc, idObs);
    if (versiune !== undefined && versiune !== o.versiune) throw Object.assign(eroare('conflict', `Observația s-a schimbat între timp (versiunea ${o.versiune}, nu ${versiune}). Citește-o din nou.`), { cheie: `observatie:${o.id}`, camp: 'versiune' });
    const { date, corp } = antet.citeste(loc, o.cale);
    const d = aplica(o, { ...date });
    if (!d) return o;
    d.versiune = o.versiune + 1;
    antet.scrie(loc, o.cale, d, corpul(corp), { ordine: ORDINE });
    return gaseste(loc, idObs);
  });
}

// O observație nouă devine analizată: cineva a citit-o și a cântărit-o. Analizată deja, rămâne cum e.
function analizeaza(loc, idObs, A, versiune) {
  const a = unOm(A);
  return schimba(loc, idObs, (o, d) => {
    if (o.stare === 'inchisa') throw eroare('validare', `Observația „${o.id}” e închisă.`);
    if (o.stare === 'analizata') return null;
    return { ...d, stare: 'analizata', analizata_de: a.de, analizata_la: moment() };
  }, versiune);
}

// input: { urmare: ajustare | task | proiect | strategie | nimic, legatura?: id-ul taskului sau al proiectului născut din ea,
//          lamurire?: textul lămuririi (1.4: prima din cele patru ieșiri din aplicație, scrisă ca urmarea „nimic”, §7) }
function inchide(loc, idObs, input = {}, A) {
  const a = unOm(A);
  if (!URMARI.includes(input.urmare)) throw eroare('validare', `Închiderea cere „urmare”: ${URMARI.join(', ')}.`);
  const lamurire = text(input.lamurire);
  const corpul = lamurire ? (c) => `${String(c || '').replace(/\s*$/, '')}\n\n## Lămurirea\n\n${lamurire}\n` : undefined;
  const legatura = text(input.legatura);
  if (legatura && !ID_TASK.test(legatura) && !ID.test(legatura)) throw eroare('validare', `„legatura” e id-ul unui task sau al unui proiect; nu „${legatura}”.`);
  if (legatura && input.urmare === 'task' && !ID_TASK.test(legatura)) throw eroare('validare', `La urmarea „task”, „legatura” e id-ul taskului (t-AAAALLZZ-xxxxxxxx); nu „${legatura}”.`);
  return schimba(loc, idObs, (o, d) => {
    if (o.stare === 'inchisa') throw eroare('validare', `Observația „${o.id}” e deja închisă (urmare: ${o.urmare || 'nespusă'}).`);
    return { ...d, stare: 'inchisa', urmare: input.urmare, legatura, inchisa_de: a.de, inchisa_la: moment() };
  }, input.versiune, corpul);
}

module.exports = { adauga, lista, analizeaza, inchide, gaseste, ilizibile, FELURI, STARI, STARI_DESCHISE, URMARI, ID_OBSERVATIE };
