'use strict';
// Operațiile pe sarcini (§7): contractul sarcinii din Puntea V4, întreg, în `proiecte/<proiect>/sarcini/<id>.md`.
// Trei comportamente din v1, desprinse de vechea autorizare (donator: punte/sarcini.js):
// crearea repetabilă fără dubluri, verificarea versiunii înaintea unei modificări, istoricul acțiunilor.
// Pentru rutine se adaugă `rutina` și `rulare`; aceeași rulare, reluată, găsește aceeași sarcină.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { frontmatter } = require('./yaml');
const { subLacat } = require('./lacat');

const CONTRACTE = ['sarcina-v1', 'sarcina-v2', 'sarcina-v3'];
const STARI = ['de_facut', 'in_lucru', 'asteapta', 'de_verificat', 'incheiata', 'anulata'];
const PRIORITATI = ['normala', 'ridicata', 'urgenta'];
// Ordinea cheilor pe disc, ca în v1; `rutina` și `rulare` se scriu doar când există.
const CHEI_V1 = ['contract', 'id', 'tip', 'titlu', 'proiect', 'lucrare', 'versiune', 'responsabil', 'participanti', 'inceput', 'ziLucru', 'termen',
  'durataMin', 'prioritate', 'fel', 'stare', 'motiv', 'verificator', 'rezultat', 'explicatie', 'criteriu', 'cerere', 'liste', 'pasi',
  'creataDe', 'creataLa', 'creare', 'actualizata', 'modificataDe', 'istoric', 'amprenta'];
const CHEI = ['contract', 'id', 'tip', 'titlu', 'proiect', 'lucrare', 'versiune', 'responsabil', 'participanti', 'solicitant', 'continua', 'continuaMotiv',
  'inceput', 'ziLucru', 'termen', 'durataMin', 'prioritate', 'fel', 'stare', 'motiv', 'verificator', 'rezultat', 'explicatie', 'criteriu', 'cerinte', 'cerere',
  'blocataDe', 'ordine', 'recurenta', 'etapa', 'liste', 'pasi', 'legaturi', 'contributii', 'verificari', 'predare', 'actiuni', 'comentarii', 'cos',
  'creataDe', 'creataLa', 'creataPrin', 'creare', 'rutina', 'rulare', 'actualizata', 'modificataDe', 'istoric', 'amprenta'];
const CHEI_V3 = ['blocataDe', 'ordine', 'recurenta', 'etapa', 'rutina', 'rulare'];
const CHEI_V2 = CHEI.filter((k) => !CHEI_V3.includes(k));
const contractul = (S) => (CHEI_V3.some((k) => S[k] !== null && S[k] !== undefined) ? 'sarcina-v3' : 'sarcina-v2');
const cheileContractului = (c) => (c === 'sarcina-v1' ? CHEI_V1 : c === 'sarcina-v2' ? CHEI_V2 : CHEI);
const LISTE = ['participanti', 'cerinte', 'liste', 'pasi', 'legaturi', 'contributii', 'verificari', 'actiuni', 'comentarii', 'istoric'];
const LISTE_DE_OBIECTE = ['liste', 'pasi', 'legaturi', 'contributii', 'verificari', 'actiuni', 'comentarii', 'istoric'];
const MODIFICABILE = ['titlu', 'descriere', 'proiect', 'lucrare', 'responsabil', 'participanti', 'solicitant', 'continua', 'inceput', 'ziLucru', 'termen', 'durataMin',
  'prioritate', 'fel', 'stare', 'motiv', 'verificator', 'criteriu', 'cerinte', 'cerere', 'blocataDe', 'ordine', 'recurenta', 'etapa'];
const ACTOR = /^(om|rol|asistent):[a-z0-9][a-z0-9-]{0,63}$/;
const ISTORIC_MAX = 300;
// Din v1 (`punte/sarcini.js`): forma id-ului, a proiectului și a datei. Un fișier cu alt nume din `sarcini/`
// (varianta lăsată de sincronizare, `s-….varianta-<om>-<zi>.md`) nu e o a doua sarcină.
const ID_SARCINA = /^s-\d{8}-[a-z0-9]{8}$/;
const ID_PROIECT = /^[a-z0-9][a-z0-9-]{0,63}$/;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const STARI_DESCHISE = ['de_facut', 'in_lucru', 'asteapta', 'de_verificat'];
const DATE_CALENDAR = ['inceput', 'ziLucru', 'termen'];
const ACTORI = ['responsabil', 'solicitant', 'continua', 'verificator'];

function esteData(v) {
  if (typeof v !== 'string' || !DATA.test(v)) return false;
  const d = new Date(`${v}T12:00:00Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

const moment = (d = new Date()) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
const clona = (v) => JSON.parse(JSON.stringify(v));
function stabil(v) {
  if (Array.isArray(v)) return `[${v.map(stabil).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stabil(v[k])}`).join(',')}}`;
  return JSON.stringify(v === undefined ? null : v);
}
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
// Amprenta, ca în v1: arată dacă fișierul a fost editat de mână, în afara acestor operații.
const amprenta = (date, descriere) => sha(stabil({ data: date, descriere })).slice(0, 16);
const ALFABET = 'abcdefghijkmnpqrstuvwxyz23456789';
const aleator = (n) => [...crypto.randomBytes(n)].map((b) => ALFABET[b % ALFABET.length]).join('');

function eroare(cod, mesaj, sarcina) {
  const e = new Error(mesaj);
  e.cod = cod;
  if (sarcina) e.sarcina = sarcina;
  return e;
}

// ---------- Formatul pe disc ----------

function val(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean' || typeof v === 'number') return String(v);
  if (Array.isArray(v)) return `[${v.map(val).join(', ')}]`;
  if (typeof v === 'object') {
    const chei = Object.keys(v).filter((k) => v[k] !== undefined);
    return chei.length ? `{ ${chei.map((k) => `${k}: ${val(v[k])}`).join(', ')} }` : '{}';
  }
  const s = String(v);
  return /^[a-z][a-z0-9-]*$/.test(s) && !/^(true|false|null)$/.test(s) ? s : JSON.stringify(s);
}

function compune(S) {
  const contract = contractul(S);
  const chei = cheileContractului(contract).filter((k) => !((k === 'rutina' || k === 'rulare') && S[k] == null));
  const date = {};
  for (const k of chei) if (k !== 'amprenta') date[k] = S[k] === undefined ? null : S[k];
  date.contract = contract;
  date.amprenta = amprenta(Object.fromEntries(Object.entries(date).filter(([k]) => k !== 'amprenta')), S.descriere || '');
  const linii = ['---'];
  for (const k of chei) {
    const v = date[k];
    if (LISTE_DE_OBIECTE.includes(k) && Array.isArray(v) && v.length) {
      linii.push(`${k}:`);
      for (const x of v) linii.push(`  - ${val(x)}`);
    } else linii.push(`${k}: ${val(v)}`);
  }
  linii.push('---', '', '## Descriere', '', S.descriere || '', '');
  return linii.join('\n');
}

const caleSarcina = (proiect, id) => `proiecte/${proiect}/sarcini/${id}.md`;

function citeste(loc, rel) {
  const { date: d, corp } = frontmatter(fs.readFileSync(path.join(loc, rel), 'utf8'));
  if (!CONTRACTE.includes(d.contract) || d.tip !== 'sarcina') throw new Error(`${rel} nu e o sarcină`);
  const m = /^\s*## Descriere\s*\n([\s\S]*)$/.exec(corp || '');
  const descriere = m ? m[1].trim() : String(corp || '').trim();
  // O cheie pe care contractul nu o cunoaște (pusă de mână) s-ar pierde la prima scriere: sarcina se raportează ca
  // necitită, cu numele cheii, în loc să o piardă în tăcere.
  const straine = Object.keys(d).filter((k) => !CHEI.includes(k));
  if (straine.length) throw new Error(`${rel} are chei pe care sarcinile nu le cunosc (${straine.join(', ')}); scoate-le sau mută-le în descriere`);
  const scrise = {};
  for (const k of Object.keys(d)) if (k !== 'amprenta') scrise[k] = d[k];
  const S = {};
  for (const k of CHEI) if (k !== 'amprenta') S[k] = d[k] === undefined ? null : clona(d[k]);
  for (const k of LISTE) if (!Array.isArray(S[k])) S[k] = [];
  if (!S.prioritate) S.prioritate = 'normala';
  S.descriere = descriere;
  S.cale = rel;
  S.editataInAfara = String(d.amprenta) !== amprenta(scrise, descriere);
  return S;
}

// Sarcinile locului și, ca în v1, fișierele de sarcină care nu se pot citi: se raportează, nu dispar în tăcere.
function cuErori(loc) {
  const dir = path.join(loc, 'proiecte');
  const sarcini = [];
  const erori = [];
  if (!fs.existsSync(dir)) return { sarcini, erori };
  for (const p of fs.readdirSync(dir, { withFileTypes: true }).filter((x) => x.isDirectory())) {
    const ds = path.join(dir, p.name, 'sarcini');
    if (!fs.existsSync(ds)) continue;
    for (const f of fs.readdirSync(ds).filter((x) => x.endsWith('.md') && ID_SARCINA.test(x.slice(0, -3))).sort()) {
      const rel = caleSarcina(p.name, f.slice(0, -3));
      try { sarcini.push(citeste(loc, rel)); } catch (e) { erori.push({ cale: rel, mesaj: e.message }); }
    }
  }
  return { sarcini, erori };
}

const toate = (loc) => cuErori(loc).sarcini;
const ilizibile = (loc) => cuErori(loc).erori;

function gaseste(loc, id) {
  const S = toate(loc).find((x) => x.id === id);
  if (!S) throw eroare('lipsa', `Nu există sarcina ${id}.`);
  return S;
}

function scrie(loc, S, vecheCale) {
  const rel = caleSarcina(S.proiect, S.id);
  const abs = path.join(loc, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  const temp = `${abs}.${process.pid}.tmp`;
  fs.writeFileSync(temp, compune(S));
  fs.renameSync(temp, abs);
  if (vecheCale && vecheCale !== rel) fs.rmSync(path.join(loc, vecheCale), { force: true });
  S.cale = rel;
  S.contract = contractul(S);
  S.editataInAfara = false;
}

// ---------- Actorul și istoricul ----------

// A = { de: 'om:liviu' | 'rol:ssm' | 'asistent:liviu' | 'sistem', client, sesiune, rol, semnatura }
// `semnatura` e numele pentru textele citite de om („Janice (asistenta lui Liviu)”); `de` rămâne referința tehnică.
function actor(A = {}) {
  if (A.de !== 'sistem' && !ACTOR.test(String(A.de))) throw eroare('validare', `Cine scrie trebuie să fie „om:<id>”, „rol:<id>” sau „sistem”, nu „${A.de}”.`);
  return { de: A.de, client: A.client || null, sesiune: A.sesiune || null, rol: A.rol || null, semnatura: A.semnatura || null };
}

function eveniment(S, tip, ce, A) {
  const e = { la: moment(), de: A.de, tip, ce, client: A.client };
  if (A.sesiune) e.sesiune = A.sesiune;
  if (A.rol) e.rol = A.rol;
  S.istoric.push(e);
  if (S.istoric.length > ISTORIC_MAX) S.istoric.splice(0, S.istoric.length - ISTORIC_MAX);
}

const lacatul = (loc) => path.join(loc, '.git', 'founderos-sarcini.lock');

// Aplică o schimbare sub blocare, pe sarcina recitită. Fără schimbare reală, versiunea nu crește.
function schimba(loc, id, A, { versiune }, aplica) {
  const a = actor(A);
  return subLacat(lacatul(loc), () => {
    const S = gaseste(loc, id);
    if (versiune !== undefined && versiune !== S.versiune) throw eroare('conflict', `Sarcina s-a schimbat între timp (versiunea ${S.versiune}, nu ${versiune}). Citește-o din nou.`, S);
    const nou = clona(S);
    const evenimente = aplica(nou, a) || [];
    const fara = (x) => stabil({ ...x, istoric: null, cale: null, editataInAfara: null, actualizata: null, modificataDe: null });
    if (fara(S) === fara(nou)) return S;
    for (const [tip, ce] of evenimente) eveniment(nou, tip, ce, a);
    nou.versiune = S.versiune + 1;
    nou.actualizata = moment();
    nou.modificataDe = a.de;
    scrie(loc, nou, S.cale);
    return nou;
  });
}

const cereVersiune = (input) => {
  if (!Number.isInteger(input.versiune)) throw eroare('validare', 'Lipsește versiunea citită a sarcinii.');
  return input;
};

// ---------- Operațiile ----------

const cheieRulare = (rulare) => `rulare-${sha(String(rulare)).slice(0, 16)}`;

function creeaza(loc, input, A) {
  const a = actor(A);
  if (!input.titlu || !String(input.titlu).trim()) throw eroare('validare', 'Sarcina are nevoie de un titlu.');
  if (!ACTOR.test(String(input.responsabil))) throw eroare('validare', 'Responsabilul e „om:<id>”, „rol:<id>” sau „asistent:<id>”.');
  const proiect = input.proiect || 'general';
  if (!ID_PROIECT.test(proiect)) throw eroare('validare', `Proiect invalid: ${proiect}`);
  for (const k of DATE_CALENDAR) if (input[k] != null && !esteData(input[k])) throw eroare('validare', `„${k}” e o dată de forma AAAA-LL-ZZ.`);
  for (const k of ACTORI) if (k !== 'responsabil' && input[k] != null && !ACTOR.test(String(input[k]))) throw eroare('validare', `„${k}” e „om:<id>”, „rol:<id>” sau „asistent:<id>”.`);
  const rulare = input.rulare || null;
  const creare = input.creare || (rulare ? cheieRulare(rulare) : null);
  return subLacat(lacatul(loc), () => {
    if (creare) {
      // aceeași creare, reluată (sau aceeași rulare a unei rutine), întoarce sarcina existentă;
      // altă cerere sub aceeași cheie e conflict, ca în v1, nu primește tăcut sarcina veche
      const existenta = toate(loc).find((x) => x.creare === creare);
      if (existenta) {
        if (existenta.titlu === String(input.titlu).trim() && existenta.proiect === proiect) return existenta;
        throw eroare('conflict', 'Cheia creării e folosită deja de altă sarcină.', existenta);
      }
    }
    const acum = moment();
    const zi = acum.slice(0, 10).replace(/-/g, '');
    const id = `s-${zi}-${rulare ? sha(String(rulare)).slice(0, 8) : aleator(8)}`;
    const listaId = 'l1';
    const S = {
      contract: 'sarcina-v2', id, tip: 'sarcina', titlu: String(input.titlu).trim(), proiect, lucrare: input.lucrare || null, versiune: 1,
      responsabil: input.responsabil, participanti: input.participanti || [], solicitant: input.solicitant || null, continua: input.continua || null, continuaMotiv: null,
      inceput: null, ziLucru: input.ziLucru || null, termen: input.termen || null, durataMin: null,
      prioritate: PRIORITATI.includes(input.prioritate) ? input.prioritate : 'normala', fel: input.fel || null, stare: 'de_facut', motiv: null,
      verificator: input.verificator || null, rezultat: null, explicatie: null, criteriu: input.criteriu || null, cerinte: [], cerere: null,
      blocataDe: null, ordine: null, recurenta: null, etapa: null,
      liste: [{ id: listaId, titlu: '' }],
      pasi: (input.pasi || []).map((p) => {
        const x = typeof p === 'string' ? { text: p } : p;
        return { id: `p${aleator(6)}`, lista: listaId, text: String(x.text).trim(), executant: x.executant || null, gata: false, bifatDe: null, bifatLa: null, zi: x.zi || null, promovat: null };
      }),
      legaturi: input.legaturi || [], contributii: [], verificari: [], predare: null, actiuni: [], comentarii: [], cos: null,
      creataDe: a.de, creataLa: acum, creataPrin: a.client ? { canal: 'chat', client: a.client, sesiune: a.sesiune, rol: a.rol } : null,
      creare, rutina: input.rutina || null, rulare,
      actualizata: acum, modificataDe: a.de, istoric: [], descriere: String(input.descriere || '').trim(),
    };
    eveniment(S, 'creare', `A creat sarcina în proiectul ${proiect}.`, a);
    scrie(loc, S);
    return S;
  });
}

function modifica(loc, id, input, A) {
  cereVersiune(input);
  return schimba(loc, id, A, input, (S) => {
    const ev = [];
    const chei = Object.keys(input).filter((k) => k !== 'versiune');
    for (const k of chei) if (!MODIFICABILE.includes(k)) throw eroare('validare', `Câmpul „${k}” nu se schimbă așa.`);
    // Validările din v1: o dată reală, un actor, un proiect care rămâne în loc, o prioritate cunoscută.
    if ('titlu' in input && !String(input.titlu || '').trim()) throw eroare('validare', 'Sarcina are nevoie de un titlu.');
    if ('proiect' in input && !ID_PROIECT.test(String(input.proiect))) throw eroare('validare', `Proiect invalid: ${input.proiect}`);
    if ('prioritate' in input && !PRIORITATI.includes(input.prioritate)) throw eroare('validare', `Prioritatea e ${PRIORITATI.join(', ')}.`);
    for (const k of DATE_CALENDAR) if (input[k] != null && !esteData(input[k])) throw eroare('validare', `„${k}” e o dată de forma AAAA-LL-ZZ.`);
    for (const k of ACTORI) if (k in input && !(input[k] == null && k !== 'responsabil') && !ACTOR.test(String(input[k]))) throw eroare('validare', `„${k}” e „om:<id>”, „rol:<id>” sau „asistent:<id>”.`);
    if ('stare' in input) {
      if (!STARI.includes(input.stare)) throw eroare('validare', `Stare necunoscută: ${input.stare}`);
      if (!STARI_DESCHISE.includes(input.stare)) throw eroare('validare', 'Încheierea și anularea se fac cu „incheie”, cu rezultat (reusita, nereusita, anulata).');
      if (input.stare === 'asteapta' && !String(('motiv' in input ? input.motiv : S.motiv) || '').trim()) throw eroare('validare', 'Spune ce aștepți: motivul e obligatoriu.');
    }
    // O sarcină închisă nu se modifică: întâi se redeschide, trecând-o într-o stare deschisă.
    if (!STARI_DESCHISE.includes(S.stare)) {
      if (!('stare' in input)) throw eroare('validare', 'Sarcina e închisă. Redeschide-o întâi, cu o stare deschisă (de exemplu de_facut).');
      const era = S.stare === 'anulata' ? 'anulată' : S.rezultat === 'reusita' ? 'încheiată cu succes' : 'încheiată fără succes';
      Object.assign(S, { rezultat: null, explicatie: null });
      ev.push(['redeschidere', `A redeschis sarcina (era ${era}).`]);
    }
    const scurt = (v) => (v == null || v === '' ? 'nimic' : typeof v === 'string' && v.length <= 60 ? v : null);
    for (const k of chei) {
      if (stabil(S[k]) === stabil(input[k])) continue;
      const vechi = scurt(S[k]);
      const nou = scurt(input[k]);
      ev.push(k === 'stare' ? ['stare', `Starea: ${S.stare} → ${input.stare}${input.stare === 'asteapta' ? ` (${String('motiv' in input ? input.motiv : S.motiv).trim()})` : ''}.`]
        : k === 'responsabil' ? ['responsabil', `Responsabilul: ${S.responsabil} → ${input.responsabil}.`]
          : ['campuri', vechi && nou ? `A schimbat „${k}”: ${vechi} → ${nou}.` : `A schimbat „${k}”.`]);
      S[k] = k === 'titlu' ? String(input[k]).trim() : input[k];
    }
    if ('stare' in input && input.stare !== 'asteapta' && !('motiv' in input)) S.motiv = null;
    return ev;
  });
}

function adaugaPas(loc, id, input, A) {
  cereVersiune(input);
  if (!input.text) throw eroare('validare', 'Pasul are nevoie de text.');
  return schimba(loc, id, A, input, (S) => {
    S.pasi.push({ id: `p${aleator(6)}`, lista: input.lista || (S.liste[0] && S.liste[0].id) || 'l1', text: String(input.text).trim(), executant: input.executant || null, gata: false, bifatDe: null, bifatLa: null, zi: input.zi || null, promovat: null });
    if (!S.liste.length) S.liste.push({ id: 'l1', titlu: '' });
    return [['pas', `A adăugat pasul „${String(input.text).trim()}”.`]];
  });
}

// Corectarea sau scoaterea unui pas (din v1, operațiile „editeaza” și „sterge” ale pasului).
function schimbaPas(loc, id, input, A) {
  cereVersiune(input);
  return schimba(loc, id, A, input, (S) => {
    const i = S.pasi.findIndex((x) => x.id === input.pas);
    if (i < 0) throw eroare('lipsa', `Sarcina n-are pasul ${input.pas}.`);
    const p = S.pasi[i];
    if (input.sterge === true) { S.pasi.splice(i, 1); return [['pas', `A scos pasul „${p.text}”.`]]; }
    const ev = [];
    if ('text' in input) {
      const text = String(input.text || '').trim();
      if (!text) throw eroare('validare', 'Pasul are nevoie de text.');
      if (text !== p.text) { ev.push(['pas', `A schimbat pasul „${p.text}” în „${text}”.`]); p.text = text; }
    }
    if ('executant' in input && (input.executant || null) !== p.executant) { p.executant = input.executant || null; ev.push(['pas', `A schimbat executantul pasului „${p.text}”.`]); }
    if ('zi' in input && (input.zi || null) !== p.zi) {
      if (input.zi != null && !esteData(input.zi)) throw eroare('validare', '„zi” e o dată de forma AAAA-LL-ZZ.');
      p.zi = input.zi || null; ev.push(['pas', `A schimbat ziua pasului „${p.text}”.`]);
    }
    return ev;
  });
}

function bifeaza(loc, id, input, A) {
  cereVersiune(input);
  return schimba(loc, id, A, input, (S, a) => {
    const p = S.pasi.find((x) => x.id === input.pas);
    if (!p) throw eroare('lipsa', `Sarcina n-are pasul ${input.pas}.`);
    const gata = input.gata !== false;
    if (p.gata === gata) return [];
    Object.assign(p, gata ? { gata, bifatDe: a.de, bifatLa: moment() } : { gata, bifatDe: null, bifatLa: null });
    return [['pas', `A ${gata ? 'bifat' : 'debifat'} pasul „${p.text}”.`]];
  });
}

// Ce se adaugă (comentarii, contribuții) nu cere versiune: mai mulți pot lucra deodată pe aceeași sarcină.
function comenteaza(loc, id, input, A) {
  if (!input.text) throw eroare('validare', 'Comentariul are nevoie de text.');
  return schimba(loc, id, A, {}, (S, a) => {
    S.comentarii.push({ id: `k${aleator(9)}`, la: moment(), de: a.de, text: String(input.text).trim(), mentiuni: input.mentiuni || [] });
    return [['comentariu', 'A comentat.']];
  });
}

function contribuie(loc, id, input, A) {
  if (!input.rezumat) throw eroare('validare', 'Contribuția are nevoie de un rezumat.');
  return schimba(loc, id, A, {}, (S, a) => {
    const stare = ['gata', 'partiala', 'blocata'].includes(input.stare) ? input.stare : 'gata';
    // Reluarea aceleiași contribuții (aceeași sesiune, același actor și rezumat) nu o scrie a doua oară (din v1).
    if (a.sesiune && S.contributii.some((c) => c.executie && c.executie.sesiune === a.sesiune && c.actor === a.de && c.rezumat === String(input.rezumat).trim())) return [];
    S.contributii.push({ id: `c${aleator(9)}`, la: moment(), actor: a.de, executie: { client: a.client || 'chat', sesiune: a.sesiune, agent: input.agent || null },
      dovada: 'declarata', rezumat: String(input.rezumat).trim(), stare, pas: input.pas || null, materiale: input.materiale || [],
      amprentaCerere: sha(stabil({ titlu: S.titlu, descriere: S.descriere || '', criteriu: S.criteriu || null })).slice(0, 12) });
    return [['contributie', `${a.semnatura || a.de} (${stare}): ${String(input.rezumat).trim()}`]];
  });
}

function incheie(loc, id, input, A) {
  cereVersiune(input);
  if (!['reusita', 'nereusita', 'anulata'].includes(input.rezultat)) throw eroare('validare', 'Rezultatul e „reusita”, „nereusita” sau „anulata”.');
  const explicatie = String(input.explicatie || '').trim() || null;
  // Din v1 (`incheieDoar`): nereușita și anularea se explică, iar o sarcină deja închisă nu se închide a doua oară altfel.
  if (input.rezultat !== 'reusita' && !explicatie) throw eroare('validare', 'Spune de ce: explicația e obligatorie la o încheiere fără succes și la anulare.');
  return schimba(loc, id, A, input, (S) => {
    const anulare = input.rezultat === 'anulata';
    if (!STARI_DESCHISE.includes(S.stare)) {
      if (S.stare === (anulare ? 'anulata' : 'incheiata') && (anulare || S.rezultat === input.rezultat)) return []; // aceeași încheiere, reluată
      throw eroare('validare', 'Sarcina e deja închisă. Redeschide-o întâi, cu „modifica” și o stare deschisă.', S);
    }
    Object.assign(S, { stare: anulare ? 'anulata' : 'incheiata', rezultat: anulare ? null : input.rezultat, explicatie, motiv: null });
    return [['incheiere', anulare ? `A anulat sarcina: ${explicatie}` : `A încheiat sarcina: ${input.rezultat === 'reusita' ? 'reușită' : 'nereușită'}${explicatie ? `. ${explicatie}` : ''}.`]];
  });
}

// Sarcina lăsată de sincronizare când același fișier s-a schimbat în ambele părți (§9).
function sarcinaImpacare(loc, variante, om) {
  if (!variante.length) return null;
  const chei = variante.map((v) => v.varianta).sort();
  return creeaza(loc, {
    titlu: variante.length === 1 ? `Împăcarea a două variante: ${variante[0].cale}` : `Împăcarea a două variante, în ${variante.length} fișiere`,
    proiect: 'general',
    responsabil: `om:${om}`,
    descriere: 'La sincronizare, aceleași fișiere s-au schimbat și aici, și pe GitHub. Ambele variante sunt păstrate, una lângă alta; nimic nu s-a pierdut. Pentru fiecare: păstrează în fișier textul bun din amândouă, apoi șterge varianta.',
    pasi: variante.map((v) => `Împacă \`${v.cale}\` cu \`${v.varianta}\``),
    creare: `impacare-${sha(chei.join('\n')).slice(0, 16)}`,
  }, { de: 'sistem' });
}

module.exports = { citeste, toate, ilizibile, gaseste, creeaza, modifica, adaugaPas, schimbaPas, bifeaza, comenteaza, contribuie, incheie, sarcinaImpacare, compune, caleSarcina,
  CHEI, CHEI_V3, LISTE_DE_OBIECTE, ID_SARCINA, stabil, val };
