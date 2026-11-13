'use strict';
// Schimbările înlocuite la unire (pachetul 22). Când doi oameni au schimbat, pe calculatoare diferite, același câmp al
// unui task, proiect, livrabil sau al unei observații, la sincronizare rămâne varianta mai nouă (§9), fără oprire și
// fără task de împăcare. Celui a cărui schimbare a pierdut i se scrie în element un rând: ce câmp, ce valoare avea el
// și cine l-a înlocuit. Rândul apare la „Te așteaptă” în pagina lui și la pornirea sesiunii lui, până îl vede.
//
// Pe disc: la task, rândul e evenimentul „suprapunere” din istoric, cu `inlocuire` (id-ul), `camp`, `valoare`,
// `pentru` și `inlocuitDe`; „l-a văzut” e un eveniment „vazuta” cu același `inlocuire` (istoricul doar se adaugă, deci
// se unește fără pierderi). La proiect, livrabil și observație, rândurile stau în antet, în lista `inlocuiri`, iar
// „l-a văzut” e `vazuta: <moment>` pe rândul lui.

const crypto = require('crypto');
const path = require('path');
const antet = require('./antet');
const { subLacat } = require('./lacat');

const ID_OM = /^[a-z0-9][a-z0-9-]{0,63}$/;
const ID_INLOCUIRE = /^i[0-9a-f]{8}$/;
const TIPURI = ['task', 'proiect', 'livrabil', 'observatie'];
const moment = (d = new Date()) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
const refOm = (om) => (ID_OM.test(String(om || '')) ? `om:${om}` : null);
const sir = (v) => (v === null || v === undefined || String(v).trim() === '' ? null : String(v));

// Câmpurile rândului, pentru omul `pentru` (id), înlocuit de `inlocuitDe` (id); un om necunoscut rămâne null.
function rand({ camp, valoare, pentru, inlocuitDe }) {
  return { inlocuire: `i${crypto.randomBytes(4).toString('hex')}`, camp: String(camp), valoare: String(valoare), pentru: refOm(pentru), inlocuitDe: refOm(inlocuitDe) };
}

// Rândurile unui task, din istoric: { id, la, camp, valoare, pentru, inlocuitDe, vazuta }.
function dinTask(istoric) {
  const l = Array.isArray(istoric) ? istoric : [];
  const vazute = new Map(l.filter((e) => e && e.tip === 'vazuta' && e.inlocuire).map((e) => [e.inlocuire, e.la]));
  return l.filter((e) => e && e.tip === 'suprapunere' && ID_INLOCUIRE.test(String(e.inlocuire)))
    .map((e) => ({ id: e.inlocuire, la: String(e.la), camp: String(e.camp || ''), valoare: String(e.valoare || ''), pentru: sir(e.pentru), inlocuitDe: sir(e.inlocuitDe), vazuta: vazute.get(e.inlocuire) || null }));
}

// Rândurile din antetul unui proiect, livrabil sau al unei observații.
function dinAntet(lista) {
  return (Array.isArray(lista) ? lista : []).filter((e) => e && typeof e === 'object' && ID_INLOCUIRE.test(String(e.id)))
    .map((e) => ({ id: e.id, la: String(e.la || ''), camp: String(e.camp || ''), valoare: String(e.valoare || ''), pentru: sir(e.pentru), inlocuitDe: sir(e.inlocuitDe), vazuta: sir(e.vazuta) }));
}

// Textul pentru omul înlocuit, gata de afișat. `nume(ref)` dă numele unui actor.
const text = (x, nume = (r) => String(r || '').replace(/^[a-z]+:/, '')) =>
  `Schimbarea ta la „${x.camp}” a fost înlocuită de ${x.inlocuitDe ? nume(x.inlocuitDe) : 'un coleg'}. Valoarea ta era: ${x.valoare || '(gol)'}`;

// Rândurile nevăzute ale omului `om` (id), din elementele unui instantaneu (contractul 1.3).
const nevazute = (elemente, om) => elemente.filter((e) => TIPURI.includes(e.tip))
  .flatMap((e) => (e.campuri.inlocuiri || []).filter((x) => x.pentru === `om:${om}` && !x.vazuta).map((x) => ({ element: e, inlocuire: x })));

// Omul `A.de` a văzut rândul `id` din elementul `cheie` (`task:<id>`, `proiect:<id>`, `livrabil:<proiect>/<id>`,
// `observatie:<id>`). Doar cel înlocuit îl marchează; un rând văzut deja rămâne cum e.
function marcheaza(loc, cheie, id, A) {
  const m = /^([a-z]+):(.+)$/.exec(String(cheie));
  const eroare = (cod, mesaj) => Object.assign(new Error(mesaj), { cod });
  if (!m || !TIPURI.includes(m[1])) throw eroare('validare', `„${cheie}” nu e cheia unui task, proiect, livrabil sau a unei observații.`);
  if (!ID_INLOCUIRE.test(String(id))) throw eroare('validare', `„${id}” nu e id-ul unui rând de înlocuire.`);
  const [, tip, idEl] = m;
  if (tip === 'task') return require('./taskuri').amVazut(loc, idEl, id, A);
  const { cale } = require('./structura');
  let rel;
  let lacat;
  if (tip === 'observatie') { rel = cale.observatie(idEl); lacat = 'founderos-jurnal.lock'; }
  else if (tip === 'proiect') { rel = cale.proiect(idEl); lacat = 'founderos-proiecte.lock'; }
  else { const [p, l] = idEl.split('/'); rel = p && l ? cale.livrabil(p, l) : null; lacat = 'founderos-proiecte.lock'; }
  if (!rel || !require('fs').existsSync(path.join(loc, rel))) throw eroare('lipsa', `Nu există ${cheie}.`);
  return subLacat(path.join(loc, '.git', lacat), () => {
    const { date, corp } = antet.citeste(loc, rel);
    const lista = Array.isArray(date.inlocuiri) ? date.inlocuiri : [];
    const x = lista.find((e) => e && e.id === id);
    if (!x) throw eroare('lipsa', `${cheie} nu are rândul „${id}”.`);
    if (x.pentru !== A.de && A.de !== 'sistem') throw eroare('interzis', `Rândul e pentru ${x.pentru}; doar el îl marchează ca văzut.`);
    if (x.vazuta) return { cheie, id };
    x.vazuta = moment();
    date.versiune = (Number.isInteger(date.versiune) ? date.versiune : 1) + 1;
    antet.scrie(loc, rel, date, corp, { ordine: Object.keys(date) });
    return { cheie, id };
  });
}

// Rândurile nevăzute ale omului `om` într-un loc, citite din fișiere (fără instantaneu, pentru pornirea sesiunii):
// [{ cheie, titlu, inlocuire }]. Un fișier care nu se poate citi se sare.
function aleOmului(loc, om) {
  const eu = `om:${om}`;
  const out = [];
  const adauga = (cheie, titlu, lista) => { for (const x of lista) if (x.pentru === eu && !x.vazuta) out.push({ cheie, titlu, inlocuire: x }); };
  const taskuri = require('./taskuri');
  const model = require('./model');
  for (const T of taskuri.toate(loc)) adauga(`task:${T.id}`, T.titlu, dinTask(T.istoric));
  const dinFisier = (rel) => { try { return dinAntet(antet.citeste(loc, rel).date.inlocuiri); } catch { return []; } };
  for (const p of model.proiecte(loc)) {
    adauga(`proiect:${p.id}`, p.titlu, dinFisier(p.cale));
    for (const l of model.livrabile(loc, p.id)) adauga(`livrabil:${p.id}/${l.id}`, l.titlu, dinFisier(l.cale));
  }
  for (const o of require('./jurnal').lista(loc)) adauga(`observatie:${o.id}`, String(o.text || o.id).split('\n')[0].slice(0, 80), dinFisier(o.cale));
  return out;
}

module.exports = { rand, dinTask, dinAntet, text, nevazute, aleOmului, marcheaza, ID_INLOCUIRE };
