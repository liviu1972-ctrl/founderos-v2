'use strict';
// Operațiile pe taskuri (§7): contractul din Puntea V4, întreg, în `taskuri/<an>/<id>.md`. Anul e cel din id, iar
// fișierul nu se mută niciodată: un task poate trece la alt caz, proiect sau livrabil fără să-și schimbe calea.
// Trei comportamente din v1, desprinse de vechea autorizare (donator: punte/sarcini.js):
// crearea repetabilă fără dubluri, verificarea versiunii înaintea unei modificări, istoricul acțiunilor.
// Un task e comun celor două sisteme: ține de un caz (cu activitatea lui), de un proiect (cu livrabilul lui) sau de
// nimic. Taskul născut dintr-un caz vine cu cheia `creare: caz:<caz>/<activitate>`; aceeași cheie, reluată, îl găsește.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { frontmatter } = require('./yaml');
const { subLacat } = require('./lacat');
const { ID, ID_CAZ, ID_TASK, cale, anulTaskului, ziLocala } = require('./structura');

const CONTRACT = 'task-v1';
// 1.17 (lucrul pregătit, raportul 105, §4.2): `propus`, doar într-un proiect propus pregătit de un agent. Nu e o stare
// deschisă: taskul propus nu intră în „Activitatea mea”, „Taskurile mele”, Pagina omului sau la ceas până pornește
// proiectul. Nicio cheie nouă pe task: doar starea.
const STARI = ['de_facut', 'in_lucru', 'asteapta', 'de_verificat', 'incheiata', 'anulata', 'propus'];
const PRIORITATI = ['normala', 'ridicata', 'urgenta'];
// Ordinea cheilor pe disc, ca în v1. Părinții (caz, activitate, proiect, livrabil) sunt toți opționali.
const CHEI = ['contract', 'id', 'tip', 'titlu', 'caz', 'activitate', 'proiect', 'livrabil', 'versiune', 'responsabil', 'participanti', 'solicitant', 'continua', 'continuaMotiv',
  'inceput', 'ziLucru', 'termen', 'durataMin', 'prioritate', 'fel', 'stare', 'motiv', 'verificator', 'rezultat', 'explicatie', 'criteriu', 'cerinte', 'cerere',
  'blocataDe', 'ordine', 'recurenta', 'liste', 'pasi', 'legaturi', 'contributii', 'verificari', 'predare', 'actiuni', 'comentarii', 'cos',
  'creataDe', 'creataLa', 'creataPrin', 'creare', 'mutat_in', 'actualizata', 'modificataDe', 'istoric', 'amprenta'];
// 19 dec. (arhitectura cazului fără activități, punctul 7): chei opționale, scrise pe disc doar când au valoare, ca
// taskurile de dinainte să rămână întocmai (amprenta și unirea lor nu se schimbă). `mutat_in: { loc, task }`: taskul
// personal mutat într-o organizație, cu taskul nou de acolo.
const OPTIONALE = ['mutat_in'];
const PARINTI = ['caz', 'activitate', 'proiect', 'livrabil'];
const LISTE = ['participanti', 'cerinte', 'liste', 'pasi', 'legaturi', 'contributii', 'verificari', 'actiuni', 'comentarii', 'istoric'];
const LISTE_DE_OBIECTE = ['liste', 'pasi', 'legaturi', 'contributii', 'verificari', 'actiuni', 'comentarii', 'istoric'];
const MODIFICABILE = ['titlu', 'descriere', ...PARINTI, 'responsabil', 'participanti', 'solicitant', 'continua', 'inceput', 'ziLucru', 'termen', 'durataMin',
  'prioritate', 'fel', 'stare', 'motiv', 'verificator', 'criteriu', 'cerinte', 'cerere', 'blocataDe', 'ordine', 'recurenta'];
const ACTOR = /^(om|rol|asistent):[a-z0-9][a-z0-9-]{0,63}$/;
const ISTORIC_MAX = 300;
// Din v1 (`punte/sarcini.js`): forma id-ului și a datei; formele id-urilor vin acum din `structura.js`. Un fișier cu alt
// nume din `taskuri/<an>/` (varianta lăsată de sincronizare, `t-….varianta-<om>-<zi>.md`) nu e un al doilea task.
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
// Același alfabet, din cheia creării: taskul unui caz are id-ul de aceeași formă ca unul liber (proba 08).
const dinCheie = (s, n) => [...crypto.createHash('sha256').update(s).digest().subarray(0, n)].map((b) => ALFABET[b % ALFABET.length]).join('');

function eroare(cod, mesaj, task) {
  const e = new Error(mesaj);
  e.cod = cod;
  if (task) e.task = task;
  return e;
}

// Părinții unui task: un caz (cu activitatea lui) sau un proiect (cu livrabilul lui), niciodată amândouă; pot lipsi toți.
const NUME_PARINTE = { caz: 'Caz invalid', activitate: 'Activitate invalidă', proiect: 'Proiect invalid', livrabil: 'Livrabil invalid' };
function verificaParinti(x) {
  for (const k of PARINTI) if (x[k] != null && !(k === 'caz' ? ID_CAZ : ID).test(String(x[k]))) throw eroare('validare', `${NUME_PARINTE[k]}: ${x[k]}`);
  if (x.activitate != null && x.caz == null) throw eroare('validare', 'O activitate ține de un caz: spune și „caz”.');
  if (x.livrabil != null && x.proiect == null) throw eroare('validare', 'Un livrabil ține de un proiect: spune și „proiect”.');
  if (x.caz != null && x.proiect != null) throw eroare('validare', 'Un task ține de un caz sau de un proiect, nu de amândouă.');
}
// Legăturile trimit la ceva ce există: cazul (în oricare an), activitatea în procesul cazului, proiectul și livrabilul
// în proiectul lui. Din v1 (`punte/sarcini.js`): „Lucrarea nu există sau nu e în proiectul ales.” (§7: legături valide.)
function legaturiExista(loc, x) {
  const are = (rel) => fs.existsSync(path.join(loc, rel));
  if (x.caz != null) {
    const dir = path.join(loc, cale.cazuri());
    const an = (fs.existsSync(dir) ? fs.readdirSync(dir) : []).find((y) => /^\d{4}$/.test(y) && are(cale.caz(x.caz, y)));
    if (!an) throw eroare('validare', `Cazul ${x.caz} nu există.`);
    if (x.activitate != null) {
      const proces = String(frontmatter(fs.readFileSync(path.join(loc, cale.caz(x.caz, an)), 'utf8')).date.proces || '');
      if (!ID.test(proces) || !are(cale.activitate(proces, x.activitate))) throw eroare('validare', `Activitatea „${x.activitate}” nu e în procesul cazului ${x.caz}.`);
    }
  }
  if (x.proiect != null) {
    if (!are(cale.proiect(x.proiect))) throw eroare('validare', `Proiectul „${x.proiect}” nu există.`);
    if (x.livrabil != null && !are(cale.livrabil(x.proiect, x.livrabil))) throw eroare('validare', `Livrabilul „${x.livrabil}” nu e în proiectul „${x.proiect}”.`);
  }
}

// S248 (19 dec., arhitectura cazului fără activități, punctul 4): un task pus de om într-un caz (fără activitate) se dă
// doar unui membru al organizației. Unui om din afară nu i se dă aici: e semnul că procesul trebuie scris, cu
// activitatea lui. Taskurile ștafetei (cu activitate) și locul personal nu se ating.
function membrulCazului(loc, { caz, activitate, responsabil }) {
  if (caz == null || activitate != null) return;
  const m = /^om:([a-z0-9][a-z0-9-]{0,63})$/.exec(String(responsabil || ''));
  if (!m) return;
  const S = require('./structura');
  if (S.felulLocului(loc) !== 'organizatie') return;
  const membri = S.membri(loc);
  if (!membri.length || membri.includes(m[1])) return;
  const nume = String(S.dateLoc(loc).nume || path.basename(path.resolve(loc)));
  throw eroare('validare', `„${m[1]}” nu e membru al organizației „${nume}”: taskul unui caz se dă doar unui membru. Dacă munca e a cuiva din afară, procesul trebuie scris, cu activitatea lui.`);
}

// 1.17: starea cu care se naște un task: `propus` într-un proiect propus pregătit de un agent (`pregatit` în antet),
// altfel `de_facut`, ca azi. Un proiect propus făcut din formular (fără `pregatit`) își naște taskurile `de_facut`.
function stareaLaNastere(loc, proiect) {
  if (proiect == null) return 'de_facut';
  try {
    const p = require('./model').proiect(loc, proiect);
    return p.stare === 'propus' && p.pregatit ? 'propus' : 'de_facut';
  } catch { return 'de_facut'; }
}
const PROPUS_PORNESTE = 'Un task propus pornește odată cu proiectul („Pornește proiectul”); până atunci i se schimbă doar titlul, omul, termenul și celelalte câmpuri.';

// Câmpurile simple ale creării, cu pazele lor (din v1): participanții, o listă de actori; durata, un număr întreg.
function campuriCreare(input) {
  if (input.participanti != null && !(Array.isArray(input.participanti) && input.participanti.every((x) => ACTOR.test(String(x))))) throw eroare('validare', 'Participanții sunt o listă de „om:<id>”, „rol:<id>” sau „asistent:<id>”.');
  if (input.durataMin != null && !(Number.isInteger(input.durataMin) && input.durataMin >= 0)) throw eroare('validare', '„durataMin” e un număr întreg de minute.');
  if (input.ordine != null && !Number.isFinite(input.ordine)) throw eroare('validare', '„ordine” e un număr.');
}

// Un pas nou: textul, lista (care trebuie să existe), executantul (un actor sau nimic: responsabilul) și ziua (din v1).
function pasNou(S, x) {
  const text = String(x.text == null ? '' : x.text).trim();
  if (!text) throw eroare('validare', 'Pasul are nevoie de text.');
  if (x.lista && !S.liste.some((l) => l.id === x.lista)) throw eroare('validare', 'Lista nu există.');
  if (x.executant != null && !ACTOR.test(String(x.executant))) throw eroare('validare', 'Executantul pasului e „om:<id>”, „rol:<id>” sau „asistent:<id>”; gol, e responsabilul.');
  if (x.zi != null && !esteData(x.zi)) throw eroare('validare', '„zi” e o dată de forma AAAA-LL-ZZ.');
  const lista = x.lista || (S.liste[0] && S.liste[0].id) || 'l1';
  return { id: `p${aleator(6)}`, lista, text, executant: x.executant || null, gata: false, bifatDe: null, bifatLa: null, zi: x.zi || null, promovat: null };
}

const aceiasiParinti = (a, b) => PARINTI.every((k) => (a[k] == null ? null : String(a[k])) === (b[k] == null ? null : String(b[k])));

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
  const date = {};
  for (const k of CHEI) if (k !== 'amprenta') date[k] = S[k] === undefined ? null : S[k];
  for (const k of OPTIONALE) if (date[k] === null) delete date[k];
  date.contract = CONTRACT;
  date.amprenta = amprenta(Object.fromEntries(Object.entries(date).filter(([k]) => k !== 'amprenta')), S.descriere || '');
  const linii = ['---'];
  for (const k of CHEI) {
    if (!(k in date)) continue;
    const v = date[k];
    if (LISTE_DE_OBIECTE.includes(k) && Array.isArray(v) && v.length) {
      linii.push(`${k}:`);
      for (const x of v) linii.push(`  - ${val(x)}`);
    } else linii.push(`${k}: ${val(v)}`);
  }
  linii.push('---', '', '## Descriere', '', S.descriere || '', '');
  return linii.join('\n');
}

const caleTask = (id) => cale.task(id);

function citeste(loc, rel) {
  const { date: d, corp } = frontmatter(fs.readFileSync(path.join(loc, rel), 'utf8'));
  if (d.contract !== CONTRACT || d.tip !== 'task') throw new Error(`${rel} nu e un task`);
  const m = /^\s*## Descriere\s*\n([\s\S]*)$/.exec(corp || '');
  const descriere = m ? m[1].trim() : String(corp || '').trim();
  // O cheie pe care contractul nu o cunoaște (pusă de mână) s-ar pierde la prima scriere: taskul se raportează ca
  // necitit, cu numele cheii, în loc să o piardă în tăcere.
  const straine = Object.keys(d).filter((k) => !CHEI.includes(k));
  if (straine.length) throw new Error(`${rel} are chei pe care taskurile nu le cunosc (${straine.join(', ')}); scoate-le sau mută-le în descriere`);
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

// Taskurile locului și, ca în v1, fișierele de task care nu se pot citi: se raportează, nu dispar în tăcere.
// Un fișier pus de mână în folderul altui an decât cel din id se raportează la fel: scrierea l-ar dubla.
function cuErori(loc) {
  const dir = path.join(loc, cale.taskuri());
  const taskuri = [];
  const erori = [];
  if (!fs.existsSync(dir)) return { taskuri, erori };
  for (const an of fs.readdirSync(dir, { withFileTypes: true }).filter((x) => x.isDirectory() && /^\d{4}$/.test(x.name)).map((x) => x.name).sort()) {
    for (const f of fs.readdirSync(path.join(dir, an)).filter((x) => x.endsWith('.md') && ID_TASK.test(x.slice(0, -3))).sort()) {
      const id = f.slice(0, -3);
      if (anulTaskului(id) !== an) { erori.push({ cale: `${cale.taskuri()}/${an}/${f}`, mesaj: `${f} stă în folderul anului ${an}, nu în al anului din id (${caleTask(id)})` }); continue; }
      const rel = caleTask(id);
      try { taskuri.push(citeste(loc, rel)); } catch (e) { erori.push({ cale: rel, mesaj: e.message }); }
    }
  }
  return { taskuri, erori };
}

const toate = (loc) => cuErori(loc).taskuri;
const ilizibile = (loc) => cuErori(loc).erori;

function gaseste(loc, id) {
  const S = toate(loc).find((x) => x.id === id);
  if (!S) throw eroare('lipsa', `Nu există taskul ${id}.`);
  return S;
}

function scrie(loc, S) {
  const rel = caleTask(S.id);
  const abs = path.join(loc, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  const temp = `${abs}.${process.pid}.tmp`;
  fs.writeFileSync(temp, compune(S));
  fs.renameSync(temp, abs);
  S.cale = rel;
  S.contract = CONTRACT;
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

const lacatul = (loc) => path.join(loc, '.git', 'founderos-taskuri.lock');

// Aplică o schimbare sub blocare, pe taskul recitit. Fără schimbare reală, versiunea nu crește.
function schimba(loc, id, A, { versiune }, aplica) {
  const a = actor(A);
  return subLacat(lacatul(loc), () => {
    const S = gaseste(loc, id);
    if (versiune !== undefined && versiune !== S.versiune) throw eroare('conflict', `Taskul s-a schimbat între timp (versiunea ${S.versiune}, nu ${versiune}). Citește-l din nou.`, S);
    const nou = clona(S);
    const evenimente = aplica(nou, a) || [];
    const fara = (x) => stabil({ ...x, istoric: null, cale: null, editataInAfara: null, actualizata: null, modificataDe: null });
    if (fara(S) === fara(nou)) return S;
    for (const [tip, ce] of evenimente) eveniment(nou, tip, ce, a);
    nou.versiune = S.versiune + 1;
    nou.actualizata = moment();
    nou.modificataDe = a.de;
    scrie(loc, nou);
    return nou;
  });
}

const cereVersiune = (input) => {
  if (!Number.isInteger(input.versiune)) throw eroare('validare', 'Lipsește versiunea citită a taskului.');
  return input;
};

// ---------- Operațiile ----------

// `cu` (doar din program, nu din contract): `{ liste, pasi }`, checklistul unui task mutat, cu bifele lui (punctul 7).
function creeaza(loc, input, A, cu = null) {
  const a = actor(A);
  if (!input.titlu || !String(input.titlu).trim()) throw eroare('validare', 'Taskul are nevoie de un titlu.');
  if (!ACTOR.test(String(input.responsabil))) throw eroare('validare', 'Responsabilul e „om:<id>”, „rol:<id>” sau „asistent:<id>”.');
  const parinti = Object.fromEntries(PARINTI.map((k) => [k, input[k] == null || input[k] === '' ? null : String(input[k])]));
  verificaParinti(parinti);
  campuriCreare(input);
  for (const k of DATE_CALENDAR) if (input[k] != null && !esteData(input[k])) throw eroare('validare', `„${k}” e o dată de forma AAAA-LL-ZZ.`);
  for (const k of ACTORI) if (k !== 'responsabil' && input[k] != null && !ACTOR.test(String(input[k]))) throw eroare('validare', `„${k}” e „om:<id>”, „rol:<id>” sau „asistent:<id>”.`);
  const creare = input.creare || null;
  return subLacat(lacatul(loc), () => {
    legaturiExista(loc, parinti);
    membrulCazului(loc, { ...parinti, responsabil: input.responsabil });
    if (creare) {
      // aceeași creare, reluată (sau același task al unui caz), întoarce taskul existent: același titlu, aceiași părinți;
      // altă cerere sub aceeași cheie e conflict, ca în v1, nu primește tăcut taskul vechi
      const existent = toate(loc).find((x) => x.creare === creare);
      if (existent) {
        if (existent.titlu === String(input.titlu).trim() && aceiasiParinti(existent, parinti)) return existent;
        throw eroare('conflict', 'Cheia creării e folosită deja de alt task.', existent);
      }
    }
    const acum = moment();
    const zi = ziLocala(new Date(acum)).replace(/-/g, '');
    // Taskul unui caz are id-ul derivat din cheia creării: două calculatoare care îl creează în aceeași zi scriu
    // același fișier, nu două.
    const id = `t-${zi}-${/^caz:/.test(String(creare || '')) ? dinCheie(String(creare), 8) : aleator(8)}`;
    const listaId = 'l1';
    const S = {
      contract: CONTRACT, id, tip: 'task', titlu: String(input.titlu).trim(), ...parinti, versiune: 1,
      responsabil: input.responsabil, participanti: input.participanti || [], solicitant: input.solicitant || null, continua: input.continua || null, continuaMotiv: null,
      inceput: input.inceput || null, ziLucru: input.ziLucru || null, termen: input.termen || null, durataMin: input.durataMin == null ? null : input.durataMin,
      prioritate: PRIORITATI.includes(input.prioritate) ? input.prioritate : 'normala', fel: input.fel || null, stare: stareaLaNastere(loc, parinti.proiect), motiv: null,
      verificator: input.verificator || null, rezultat: null, explicatie: null, criteriu: input.criteriu || null, cerinte: [], cerere: null,
      blocataDe: input.blocataDe || null, ordine: input.ordine == null ? null : input.ordine, recurenta: input.recurenta || null,
      liste: cu && Array.isArray(cu.liste) && cu.liste.length ? clona(cu.liste) : [{ id: listaId, titlu: '' }],
      pasi: cu && Array.isArray(cu.pasi) ? clona(cu.pasi).map((p) => ({ ...p, promovat: null }))
        : (input.pasi || []).map((p) => pasNou({ liste: [{ id: listaId }] }, typeof p === 'string' ? { text: p } : { ...p, lista: null })),
      legaturi: input.legaturi || [], contributii: [], verificari: [], predare: null, actiuni: [], comentarii: [], cos: null,
      creataDe: a.de, creataLa: acum, creataPrin: a.client ? { canal: 'chat', client: a.client, sesiune: a.sesiune, rol: a.rol } : null,
      creare,
      actualizata: acum, modificataDe: a.de, istoric: [], descriere: String(input.descriere || '').trim(),
    };
    eveniment(S, 'creare', parinti.caz ? `A creat taskul în cazul ${parinti.caz}.` : parinti.proiect ? `A creat taskul în proiectul ${parinti.proiect}.` : 'A creat taskul.', a);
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
    // Validările din v1: o dată reală, un actor, o prioritate cunoscută; părinții, în forma și în perechile lor.
    if ('titlu' in input && !String(input.titlu || '').trim()) throw eroare('validare', 'Taskul are nevoie de un titlu.');
    if (PARINTI.some((k) => k in input)) {
      const noi = { ...Object.fromEntries(PARINTI.map((k) => [k, S[k]])), ...Object.fromEntries(PARINTI.filter((k) => k in input).map((k) => [k, input[k] === '' ? null : input[k]])) };
      verificaParinti(noi);
      legaturiExista(loc, noi);
    }
    if (PARINTI.some((k) => k in input) || 'responsabil' in input) {
      const noi = Object.fromEntries(['caz', 'activitate', 'responsabil'].map((k) => [k, k in input ? (input[k] === '' ? null : input[k]) : S[k]]));
      membrulCazului(loc, noi);
    }
    if ('participanti' in input) campuriCreare({ participanti: input.participanti });
    if ('durataMin' in input || 'ordine' in input) campuriCreare({ durataMin: input.durataMin, ordine: input.ordine });
    // starea „asteapta” cere motiv și când doar motivul se golește (din v1)
    if (!('stare' in input) && S.stare === 'asteapta' && 'motiv' in input && !String(input.motiv || '').trim()) throw eroare('validare', 'Spune ce aștepți: motivul e obligatoriu.');
    if ('prioritate' in input && !PRIORITATI.includes(input.prioritate)) throw eroare('validare', `Prioritatea e ${PRIORITATI.join(', ')}.`);
    for (const k of DATE_CALENDAR) if (input[k] != null && !esteData(input[k])) throw eroare('validare', `„${k}” e o dată de forma AAAA-LL-ZZ.`);
    for (const k of ACTORI) if (k in input && !(input[k] == null && k !== 'responsabil') && !ACTOR.test(String(input[k]))) throw eroare('validare', `„${k}” e „om:<id>”, „rol:<id>” sau „asistent:<id>”.`);
    // 1.17: starea unui task propus se schimbă doar prin gesturile pe proiectul pregătit; „propus” nu se pune de mână
    if (S.stare === 'propus' || input.stare === 'propus') {
      if ('stare' in input && input.stare !== S.stare) throw eroare('validare', S.stare === 'propus' ? PROPUS_PORNESTE : 'Starea „propus” o pun doar gesturile pe proiectul pregătit.');
      if (S.stare === 'propus') {
        const rest = chei.filter((k) => k !== 'stare');
        return modificaCampuri(S, input, rest, ev);
      }
    }
    if ('stare' in input) {
      if (!STARI.includes(input.stare)) throw eroare('validare', `Stare necunoscută: ${input.stare}`);
      if (!STARI_DESCHISE.includes(input.stare)) throw eroare('validare', 'Încheierea și anularea se fac cu „incheie”, cu rezultat (reusita, nereusita, anulata).');
      if (input.stare === 'asteapta' && !String(('motiv' in input ? input.motiv : S.motiv) || '').trim()) throw eroare('validare', 'Spune ce aștepți: motivul e obligatoriu.');
    }
    // Un task închis nu se modifică: întâi se redeschide, trecându-l într-o stare deschisă.
    if (!STARI_DESCHISE.includes(S.stare)) {
      if (!('stare' in input)) throw eroare('validare', 'Taskul e închis. Redeschide-l întâi, cu o stare deschisă (de exemplu de_facut).');
      const era = S.stare === 'anulata' ? 'anulat' : S.rezultat === 'reusita' ? 'încheiat cu succes' : 'încheiat fără succes';
      Object.assign(S, { rezultat: null, explicatie: null });
      ev.push(['redeschidere', `A redeschis taskul (era ${era}).`]);
    }
    modificaCampuri(S, input, chei, ev);
    if ('stare' in input && input.stare !== 'asteapta' && !('motiv' in input)) S.motiv = null;
    return ev;
  });
}

// Câmpurile date, puse pe task, cu evenimentele lor în istoric. → ev
function modificaCampuri(S, input, chei, ev) {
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
  return ev;
}

function adaugaPas(loc, id, input, A) {
  cereVersiune(input);
  if (!input.text) throw eroare('validare', 'Pasul are nevoie de text.');
  return schimba(loc, id, A, input, (S) => {
    S.pasi.push(pasNou(S, input));
    if (!S.liste.length) S.liste.push({ id: 'l1', titlu: '' });
    return [['pas', `A adăugat pasul „${String(input.text).trim()}”.`]];
  });
}

// Corectarea sau scoaterea unui pas (din v1, operațiile „editeaza” și „sterge” ale pasului).
function schimbaPas(loc, id, input, A) {
  cereVersiune(input);
  return schimba(loc, id, A, input, (S) => {
    const i = S.pasi.findIndex((x) => x.id === input.pas);
    if (i < 0) throw eroare('lipsa', `Taskul n-are pasul ${input.pas}.`);
    const p = S.pasi[i];
    if (input.sterge === true) { S.pasi.splice(i, 1); return [['pas', `A scos pasul „${p.text}”.`]]; }
    const ev = [];
    if ('text' in input) {
      const text = String(input.text || '').trim();
      if (!text) throw eroare('validare', 'Pasul are nevoie de text.');
      if (text !== p.text) { ev.push(['pas', `A schimbat pasul „${p.text}” în „${text}”.`]); p.text = text; }
    }
    if ('executant' in input && input.executant != null && !ACTOR.test(String(input.executant))) throw eroare('validare', 'Executantul pasului e „om:<id>”, „rol:<id>” sau „asistent:<id>”; gol, e responsabilul.');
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
    if (!p) throw eroare('lipsa', `Taskul n-are pasul ${input.pas}.`);
    const gata = input.gata !== false;
    if (p.gata === gata) return [];
    Object.assign(p, gata ? { gata, bifatDe: a.de, bifatLa: moment() } : { gata, bifatDe: null, bifatLa: null });
    return [['pas', `A ${gata ? 'bifat' : 'debifat'} pasul „${p.text}”.`]];
  });
}

// Ce se adaugă (comentarii, contribuții) nu cere versiune: mai mulți pot lucra deodată pe același task.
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
    if (input.pas != null && !S.pasi.some((x) => x.id === input.pas)) throw eroare('validare', 'Pasul nu există.');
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
  // Din v1 (`incheieDoar`): nereușita și anularea se explică, iar un task deja închis nu se închide a doua oară altfel.
  if (input.rezultat !== 'reusita' && !explicatie) throw eroare('validare', 'Spune de ce: explicația e obligatorie la o încheiere fără succes și la anulare.');
  return schimba(loc, id, A, input, (S) => {
    const anulare = input.rezultat === 'anulata';
    if (S.stare === 'propus') throw eroare('validare', 'Un task propus pornește odată cu proiectul („Pornește proiectul”); până atunci nu se încheie. Se scoate din propunere pe pagina proiectului.', S);
    if (!STARI_DESCHISE.includes(S.stare)) {
      if (S.stare === (anulare ? 'anulata' : 'incheiata') && (anulare || S.rezultat === input.rezultat)) return []; // aceeași încheiere, reluată
      throw eroare('validare', 'Taskul e deja închis. Redeschide-l întâi, cu „modifica” și o stare deschisă.', S);
    }
    Object.assign(S, { stare: anulare ? 'anulata' : 'incheiata', rezultat: anulare ? null : input.rezultat, explicatie, motiv: null });
    return [['incheiere', anulare ? `A anulat taskul: ${explicatie}` : `A încheiat taskul: ${input.rezultat === 'reusita' ? 'reușită' : 'nereușită'}${explicatie ? `. ${explicatie}` : ''}.`]];
  });
}

// 1.17 (lucrul pregătit, raportul 105, §4.2): starea unui task dintr-un proiect pregătit, schimbată doar de gesturi:
// „Pornește proiectul” (propus → de_facut), „Scoate” (propus → anulata, cu explicația), „Pune la loc” (anulata scos din
// propunere → propus), „Mă răzgândesc” după pornire (de_facut neatins → propus). Altă trecere: `validare`. Sub blocarea
// taskurilor; versiunea crește, cu un eveniment în istoric.
const SCOS_DIN_PROPUNERE = 'Scos din propunere.';
const TRECERI_PROPUS = { 'propus>de_facut': 'A pornit odată cu proiectul.', 'propus>anulata': 'L-a scos din propunere.', 'anulata>propus': 'L-a pus la loc în propunere.', 'de_facut>propus': 'S-a răzgândit: taskul e iar propus, cu proiectul.' };
function stareaPropusa(loc, id, spre, A, explicatie = null, versiune = undefined) {
  return schimba(loc, id, A, { versiune }, (S) => {
    const ce = TRECERI_PROPUS[`${S.stare}>${spre}`];
    if (S.stare === spre) return [];
    if (!ce || (S.stare === 'anulata' && S.explicatie !== SCOS_DIN_PROPUNERE)) throw eroare('validare', `Taskul „${S.titlu}” nu trece din „${S.stare}” în „${spre}” printr-un gest pe proiectul pregătit.`, S);
    Object.assign(S, { stare: spre, rezultat: null, motiv: null, explicatie: spre === 'anulata' ? (explicatie || SCOS_DIN_PROPUNERE) : null });
    return [['stare', ce]];
  });
}

// 19 dec. (arhitectura cazului fără activități, punctul 7): taskul personal mutat într-o organizație se anulează cu
// „Mutat în <organizație>.” și ține minte unde (`mutat_in`). Doar un task deschis, fără caz; reluată cu același loc și
// task, nu scrie nimic. Cheia lui de creare (a unei propuneri) primește „~mutat”: propunerea se citește de acum din
// alegerile de pe taskul rulării, iar o păstrare nouă nu-l mai găsește pe el.
function marcheazaMutat(loc, id, { loc: unde, task, nume }, A) {
  return schimba(loc, id, A, {}, (S) => {
    if (S.mutat_in) {
      if (S.mutat_in.loc === unde && S.mutat_in.task === task) return [];
      throw eroare('validare', `Taskul „${S.titlu}” e mutat deja (în ${S.mutat_in.loc}).`, S);
    }
    if (!STARI_DESCHISE.includes(S.stare)) throw eroare('validare', `Taskul „${S.titlu}” e închis: se mută doar un task deschis.`, S);
    if (S.caz) throw eroare('validare', `Taskul „${S.titlu}” ține de un caz: nu se mută.`, S);
    Object.assign(S, { stare: 'anulata', rezultat: null, motiv: null, explicatie: `Mutat în ${nume}.`, mutat_in: { loc: unde, task }, creare: S.creare ? `${S.creare}~mutat` : null });
    return [['incheiere', `A mutat taskul în ${nume}: taskul ${task}.`]];
  });
}

// 19 dec. (punctul 6, „Mă răzgândesc” într-o organizație): taskul păstrat acolo nu se șterge, se anulează cu „Scos din
// propunere.”, doar cât n-a fost atins (versiunea 1). Cheia lui de creare primește „~scos-…”, ca o păstrare nouă să facă
// alt task. Reluată, nu scrie nimic.
function scoateDinPropunere(loc, id, A) {
  return schimba(loc, id, A, {}, (S) => {
    if (S.stare === 'anulata' && S.explicatie === SCOS_DIN_PROPUNERE) return [];
    if (S.versiune !== 1) throw eroare('validare', `S-a lucrat deja la „${S.titlu}”; rămâne cum e.`, S);
    Object.assign(S, { stare: 'anulata', rezultat: null, motiv: null, explicatie: SCOS_DIN_PROPUNERE, creare: S.creare ? `${S.creare}~scos-${aleator(4)}` : null });
    return [['incheiere', 'L-a scos din propunere: omul s-a răzgândit.']];
  });
}

// Cine primește împăcarea (13; proba 11: o primea cel care sincroniza al doilea): când toate variantele sunt note din
// caietele rolurilor cu același titular, titularul; altfel omul care sincronizează.
function omulImpacarii(loc, variante, om) {
  const roluri = variante.map((v) => (/^roluri\/([^/]+)\/caiet(?:\.md|\/)/.exec(String(v.cale).replace(/\\/g, '/')) || [])[1]);
  if (roluri.some((r) => !r)) return om;
  const titulari = [...new Set(roluri.map((r) => require('./model').titular(loc, r)))];
  return titulari.length === 1 && titulari[0] ? titulari[0] : om;
}

// Taskul lăsat de sincronizare când același fișier s-a schimbat în ambele părți (§9); nu ține de niciun caz sau proiect.
function taskImpacare(loc, variante, om) {
  if (!variante.length) return null;
  const chei = variante.map((v) => v.varianta).sort();
  return creeaza(loc, {
    titlu: variante.length === 1 ? `Împăcarea a două variante: ${variante[0].cale}` : `Împăcarea a două variante, în ${variante.length} fișiere`,
    responsabil: `om:${omulImpacarii(loc, variante, om)}`,
    descriere: 'La sincronizare, aceleași fișiere s-au schimbat și aici, și pe GitHub. Ambele variante sunt păstrate, una lângă alta; nimic nu s-a pierdut. Pentru fiecare: păstrează în fișier textul bun din amândouă, apoi șterge varianta.',
    pasi: variante.map((v) => `Împacă \`${v.cale}\` cu \`${v.varianta}\``),
    creare: `impacare-${sha(chei.join('\n')).slice(0, 16)}`,
  }, { de: 'sistem' });
}

// Omul înlocuit la o unire a văzut rândul `idInlocuire` (pachetul 22, `nucleu/inlocuiri.js`): un eveniment „vazuta” în
// istoric. Istoricul nu intră în comparația lui `schimba`, deci scrierea se face aici, sub aceeași blocare.
function amVazut(loc, id, idInlocuire, A) {
  const a = actor(A);
  return subLacat(lacatul(loc), () => {
    const S = gaseste(loc, id);
    const x = require('./inlocuiri').dinTask(S.istoric).find((e) => e.id === idInlocuire);
    if (!x) throw eroare('lipsa', `Taskul ${id} nu are rândul „${idInlocuire}”.`);
    if (x.pentru !== a.de && a.de !== 'sistem') throw eroare('interzis', `Rândul e pentru ${x.pentru}; doar el îl marchează ca văzut.`);
    if (x.vazuta) return S;
    const nou = clona(S);
    eveniment(nou, 'vazuta', `A văzut că schimbarea la „${x.camp}” a fost înlocuită.`, a);
    nou.istoric[nou.istoric.length - 1].inlocuire = idInlocuire;
    nou.versiune = S.versiune + 1;
    nou.actualizata = moment();
    nou.modificataDe = a.de;
    scrie(loc, nou);
    return nou;
  });
}

// Propunerile de task lăsate de om (hotărârea lui Liviu, 24 nov.): pe placa asistentului, o propunere a unei rulări se
// păstrează (un task nou, cu cheia de creare) sau se lasă: „Am făcut deja” (`facut`) ori „Nu e cazul” (`nu-e-cazul`).
// Lăsarea se scrie pe taskul rulării, ca eveniment „propus” în istoric, cu cheia propunerii și alegerea (null: anulată),
// ca „vazuta” de la `amVazut`: fără o cheie nouă pe disc, iar istoricul se unește singur între două calculatoare.
// 1.16 (lucrul pregătit, raportul 105, §4.1): și „Nu acum” (`nu-acum`, cu `pana`), motivul lui „Nu e cazul”, corectarea
// pe loc și bagheta (`schimbat`), păstrarea cu ce s-a schimbat față de propunere și „Mă răzgândesc”. Fiecare eveniment
// are `gest`; cheia `alegere` apare doar la gesturile care o schimbă. Evenimentele din 1.14 au mereu `alegere`, deci se
// citesc la fel.
const ALEGERI_PROPUS = ['facut', 'nu-e-cazul', 'nu-acum'];
const CAMPURI_PROPUS = ['titlu', 'ziLucru', 'durataMin'];
const MOTIV_MAX = 300;
const TITLU_PROPUS_MAX = 200;
const evenimentePropus = (istoric, propus) => (Array.isArray(istoric) ? istoric : []).filter((e) => e && e.tip === 'propus' && typeof e.propus === 'string' && (propus === undefined || e.propus === propus));
// Alegerea de acum a fiecărei propuneri lăsate: ultimul eveniment cu `alegere` pe cheia ei hotărăște; cele fără cheia
// `alegere` (corectarea, bagheta, păstrarea) n-o ating. → Map(cheie → { alegere, la, de, motiv, pana })
function propuseLasate(istoric) {
  const m = new Map();
  for (const e of evenimentePropus(istoric)) {
    if (!Object.prototype.hasOwnProperty.call(e, 'alegere')) continue;
    if (ALEGERI_PROPUS.includes(e.alegere)) m.set(e.propus, { alegere: e.alegere, la: String(e.la), de: String(e.de), motiv: e.motiv == null ? null : String(e.motiv), pana: e.pana == null ? null : String(e.pana) });
    else m.delete(e.propus);
  }
  return m;
}
// Ce s-a schimbat la o propunere (corectarea pe loc și bagheta): valorile de acum ale câmpurilor schimbate și prin ce
// s-a schimbat ultima oară. → { valori: { titlu?, ziLucru?, durataMin? }, prin: 'om' | 'bagheta' | null }
function propusSchimbat(istoric, propus) {
  const valori = {};
  let prin = null;
  for (const e of evenimentePropus(istoric, propus)) {
    if (!['corecteaza', 'bagheta'].includes(e.gest) || !e.schimbat || typeof e.schimbat !== 'object') continue;
    for (const [k, v] of Object.entries(e.schimbat)) if ([...CAMPURI_PROPUS, 'destinatie'].includes(k) && Array.isArray(v) && v.length === 2) valori[k] = v[1];
    // 19 dec.: destinația corectată de om nu e o schimbare a propunerii agentului (`propus0`), doar alegerea locului
    if (Object.keys(e.schimbat).some((k) => CAMPURI_PROPUS.includes(k))) prin = e.prin === 'bagheta' || e.gest === 'bagheta' ? 'bagheta' : 'om';
  }
  return { valori, prin };
}

// 19 dec. (punctul 6, „O singură păstrare”): unde a ajuns propunerea, din alegerile de pe taskul rulării: ultima
// păstrare („pastreaza”, cu `task` și `loc`; fără `loc`, cea din 1.16, în personal) sau mutare („muta”), dacă după ea
// nu e o răzgândire. → { are, unde }: `are`, dacă propunerea are măcar o păstrare scrisă (altfel cine citește caută,
// ca înainte, taskul cu cheia ei în locul personal); `unde`: null sau { loc, task, nume, caz, cazTitlu, proces,
// procesTitlu, proiect, proiectTitlu, livrabil, cazNou, dorit, mutat }.
function pastrareaPropunerii(istoric, propus) {
  let are = false;
  let unde = null;
  const s = (v) => (v == null || v === '' ? null : String(v));
  const detalii = (e) => ({
    loc: s(e.loc) || 'personal', task: String(e.task), nume: s(e.locNume), caz: s(e.caz), cazTitlu: s(e.cazTitlu), proces: s(e.proces), procesTitlu: s(e.procesTitlu),
    proiect: s(e.proiect), proiectTitlu: s(e.proiectTitlu), livrabil: s(e.livrabil), cazNou: e.cazNou === true,
    dorit: e.dorit && typeof e.dorit === 'object' && s(e.dorit.unde) ? { unde: s(e.dorit.unde), pentruCe: s(e.dorit.pentruCe) } : null,
  });
  for (const e of evenimentePropus(istoric, propus)) {
    if (e.gest === 'pastreaza' && e.task) { are = true; unde = { ...detalii(e), mutat: false }; } else if (e.gest === 'muta' && e.task) { are = true; unde = { ...detalii(e), dorit: null, mutat: true }; } else if (e.gest === 'razgandire') unde = null;
  }
  return { are, unde };
}
// Taskul păstrat al unei propuneri, în locul personal: din alegeri, sau, fără nicio păstrare scrisă, după cheia ei.
function pastratInPersonal(loc, istoric, propus) {
  const { are, unde } = pastrareaPropunerii(istoric, propus);
  if (!are) return pastratDin(loc, propus);
  return unde && unde.loc === 'personal' ? toate(loc).find((x) => x.id === unde.task) || null : null;
}

// Un eveniment „propus” pe taskul rulării, sub blocare: `fa(S)` întoarce null (nimic de scris) sau { ce, ...câmpurile
// evenimentului }; poate face și alte scrieri sub aceeași blocare (răzgândirea șterge taskul păstrat).
function evenimentPropus(loc, id, A, fa) {
  const a = actor(A);
  return subLacat(lacatul(loc), () => {
    const S = gaseste(loc, id);
    const ev = fa(S, a);
    if (!ev) return S;
    const { ce, ...rest } = ev;
    const nou = clona(S);
    eveniment(nou, 'propus', ce, a);
    Object.assign(nou.istoric[nou.istoric.length - 1], rest);
    nou.versiune = S.versiune + 1;
    nou.actualizata = moment();
    nou.modificataDe = a.de;
    scrie(loc, nou);
    return nou;
  });
}

const unRand = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const LUNI_SCURT = ['ian.', 'feb.', 'mar.', 'apr.', 'mai', 'iun.', 'iul.', 'aug.', 'sep.', 'oct.', 'nov.', 'dec.'];
const ziScurt = (z) => { const m = DATA.exec(String(z || '')) ? String(z).split('-') : null; return m ? `${Number(m[2])} ${LUNI_SCURT[Number(m[1]) - 1]}` : String(z); };

// Lasă (sau, cu `alegere` null, readuce) propunerea `propus` a taskului `id`; `titlu` e al propunerii, pentru istoric.
// Aceeași alegere, cu același motiv și aceeași zi, reluată, nu scrie nimic; alt motiv scrie un eveniment nou (motivul
// vine după gest, 1.16). `pana` doar la `nu-acum` (o dă cine cheamă; implicit, mâine), `motiv` doar la `nu-e-cazul`.
function lasaPropus(loc, id, { propus, alegere = null, titlu = '', motiv = null, pana = null }, A) {
  if (alegere !== null && !ALEGERI_PROPUS.includes(alegere)) throw eroare('validare', `Alegerea e ${ALEGERI_PROPUS.join(', ')}; fără ea, alegerea se anulează.`);
  const m = motiv == null || unRand(motiv) === '' ? null : unRand(motiv);
  if (m && m.length > MOTIV_MAX) throw eroare('validare', `„motiv” are cel mult ${MOTIV_MAX} de caractere.`);
  if (m && alegere !== 'nu-e-cazul') throw eroare('validare', '„motiv” se spune doar la „Nu e cazul”.');
  if (pana != null && alegere !== 'nu-acum') throw eroare('validare', '„pana” se spune doar la „Nu acum”.');
  if (alegere === 'nu-acum' && !esteData(pana)) throw eroare('validare', '„pana” e o dată de forma AAAA-LL-ZZ.');
  return evenimentPropus(loc, id, A, (S) => {
    const acum = propuseLasate(S.istoric).get(propus);
    if ((acum ? acum.alegere : null) === alegere && (acum ? acum.motiv : null) === m && (acum ? acum.pana : null) === (alegere === 'nu-acum' ? pana : null)) return null;
    const t = String(titlu || propus);
    const ce = alegere === 'facut' ? `A lăsat propunerea „${t}”: făcut deja.`
      : alegere === 'nu-e-cazul' ? `A lăsat propunerea „${t}”: nu e cazul${m ? ` („${m}”)` : ''}.`
        : alegere === 'nu-acum' ? `A amânat propunerea „${t}” până pe ${ziScurt(pana)}.`
          : `A anulat alegerea la propunerea „${t}”.`;
    return { ce, propus, gest: alegere || 'razgandire', alegere, ...(m ? { motiv: m } : {}), ...(alegere === 'nu-acum' ? { pana } : {}) };
  });
}

// Valorile unei propuneri, verificate: titlul (1–200), ziua (o dată reală sau null), durata (5–480 de minute sau null).
function verificaCampuriPropus(campuri, { cuDestinatie = false } = {}) {
  const c = campuri && typeof campuri === 'object' && !Array.isArray(campuri) ? campuri : {};
  const permise = cuDestinatie ? [...CAMPURI_PROPUS, 'destinatie'] : CAMPURI_PROPUS;
  for (const k of Object.keys(c)) if (!permise.includes(k)) throw eroare('validare', `Câmpul „${k}” nu se schimbă la o propunere (${permise.join(', ')}).`);
  const r = {};
  // 19 dec. (punctul 6): destinația, corectată ca titlul și ziua; null o scoate (rămâne cea din oficiu)
  if ('destinatie' in c) r.destinatie = c.destinatie == null ? null : require('./destinatii').forma(c.destinatie);
  if ('titlu' in c) {
    const t = unRand(c.titlu);
    if (!t) throw eroare('validare', 'Propunerea are nevoie de un titlu.');
    if (t.length > TITLU_PROPUS_MAX) throw eroare('validare', `Titlul are cel mult ${TITLU_PROPUS_MAX} de caractere.`);
    r.titlu = t;
  }
  if ('ziLucru' in c) {
    if (c.ziLucru != null && c.ziLucru !== '' && !esteData(c.ziLucru)) throw eroare('validare', '„ziLucru” e o dată de forma AAAA-LL-ZZ.');
    r.ziLucru = c.ziLucru || null;
  }
  if ('durataMin' in c) {
    if (c.durataMin != null && !(Number.isInteger(c.durataMin) && c.durataMin >= 5 && c.durataMin <= 480)) throw eroare('validare', '„durataMin” e un număr întreg de minute, între 5 și 480.');
    r.durataMin = c.durataMin == null ? null : c.durataMin;
  }
  return r;
}

// Taskul păstrat dintr-o propunere (cheia lui de creare e cheia propunerii), sau null.
const pastratDin = (loc, propus) => toate(loc).find((x) => x.creare === propus) || null;

// Corectarea pe loc sau bagheta (1.16): schimbă valorile de acum ale propunerii `propus`. `randul` sunt valorile scrise de
// agent în pagina rulării; ce s-a schimbat de atunci se recitește sub blocare. Fără schimbare reală, nu scrie nimic.
// O propunere păstrată sau lăsată („Am făcut deja”, „Nu e cazul”) nu mai e propusă: `validare`.
// 19 dec.: `campuri.destinatie` (doar corectarea omului, nu bagheta), cu `eticheta`, locul spus pentru om („Atelier
// Nord, caz nou în Comandă”), scrisă în alegere ca să se citească și fără organizație.
function schimbaPropus(loc, id, { propus, campuri, prin = 'om', rand = null, titlu = '', randul = {}, eticheta = null }, A) {
  const noi = verificaCampuriPropus(campuri, { cuDestinatie: prin === 'om' });
  if (!['om', 'bagheta'].includes(prin)) throw eroare('validare', '„prin” e om sau bagheta.');
  return evenimentPropus(loc, id, A, (S) => {
    const { are, unde } = pastrareaPropunerii(S.istoric, propus);
    const p = are ? unde : pastratDin(loc, propus);
    if (p) throw eroare('validare', `Propunerea „${titlu || propus}” e păstrată deja: e taskul ${are ? p.task : p.id}; schimbă taskul.`);
    const l = propuseLasate(S.istoric).get(propus);
    if (l && l.alegere !== 'nu-acum') throw eroare('validare', `Propunerea „${titlu || propus}” e lăsată (${l.alegere === 'facut' ? 'făcut deja' : 'nu e cazul'}); „Mă răzgândesc” o readuce.`);
    const acum = { ...Object.fromEntries(CAMPURI_PROPUS.map((k) => [k, randul[k] == null ? null : randul[k]])), destinatie: null, ...propusSchimbat(S.istoric, propus).valori };
    const schimbat = {};
    for (const [k, v] of Object.entries(noi)) if (stabil(acum[k]) !== stabil(v)) schimbat[k] = [acum[k] === undefined ? null : acum[k], v];
    if (!Object.keys(schimbat).length) return null;
    const t = String(titlu || propus);
    const r = prin === 'bagheta' && rand ? unRand(rand).slice(0, MOTIV_MAX) : null;
    return { ce: prin === 'bagheta' ? `A refăcut cu bagheta propunerea „${t}”${r ? ` („${r}”)` : ''}.` : `A corectat propunerea „${t}”.`, propus, gest: prin === 'bagheta' ? 'bagheta' : 'corecteaza', prin, ...(r ? { rand: r } : {}), schimbat, ...(schimbat.destinatie && eticheta ? { eticheta: String(eticheta) } : {}) };
  });
}

// „Păstrează” (1.16): taskul se face din valorile de acum ale propunerii (cu cheia de creare a propunerii, deci o
// păstrare reluată nu face al doilea task), apoi pe taskul rulării se scrie evenimentul, cu ce s-a schimbat față de ce
// scrisese agentul. `valori`: valorile de acum; `propus0`: ale agentului. → { rulare, creat }
// 19 dec. (punctul 6): `alegere` sunt câmpurile alegerii scrise pe taskul rulării, despre unde a ajuns taskul
// (`loc`, `locNume`, `caz`, `cazTitlu`, `proces`, `procesTitlu`, `proiect`, `proiectTitlu`, `livrabil`, `cazNou`,
// `dorit`); `creat`, dat, e taskul făcut deja în altă parte (într-o organizație): atunci aici nu se face nimic, doar
// alegerea. Fără `creat`, taskul se face în acest loc, ca în 1.16.
function pastreazaPropus(loc, id, { propus, valori, propus0, responsabil, ziLucru, titlu = '', alegere = {}, creat: dat = null }, A) {
  const S0 = gaseste(loc, id);
  const l = propuseLasate(S0.istoric).get(propus);
  if (l && l.alegere !== 'nu-acum') throw eroare('validare', `Propunerea „${titlu || propus}” e lăsată (${l.alegere === 'facut' ? 'făcut deja' : 'nu e cazul'}); „Mă răzgândesc” o readuce.`);
  const creat = dat || creeaza(loc, { titlu: valori.titlu, responsabil, creare: propus, ziLucru: valori.ziLucru || ziLucru || null, ...(valori.durataMin ? { durataMin: valori.durataMin } : {}) }, A);
  const rulare = noteazaPastrarea(loc, id, { propus, valori, propus0, titlu, task: creat.id, alegere }, A);
  return { rulare, creat };
}
// Alegerea „pastreaza” pe taskul rulării, cu ce s-a schimbat față de ce scrisese agentul și unde a ajuns taskul.
// Aceeași păstrare, reluată (evenimentul e deja scris după ultima răzgândire), nu scrie nimic.
function noteazaPastrarea(loc, id, { propus, valori, propus0, titlu = '', task, alegere = {} }, A) {
  return evenimentPropus(loc, id, A, (S) => {
    const ev = evenimentePropus(S.istoric, propus);
    const ultimaRazgandire = ev.map((e) => e.gest).lastIndexOf('razgandire');
    if (ev.slice(ultimaRazgandire + 1).some((e) => e.gest === 'pastreaza' && e.task === task)) return null;
    const schimbat = {};
    for (const k of CAMPURI_PROPUS) if (propus0 && (propus0[k] == null ? null : propus0[k]) !== (valori[k] == null ? null : valori[k])) schimbat[k] = [propus0[k] == null ? null : propus0[k], valori[k] == null ? null : valori[k]];
    const alese = Object.fromEntries(Object.entries(alegere || {}).filter(([, v]) => v != null && v !== false && v !== ''));
    const unde = alese.loc && alese.loc !== 'personal' ? ` în ${alese.locNume || alese.loc}` : '';
    return { ce: `A păstrat propunerea „${titlu || propus}”${unde}: taskul ${task}.`, propus, gest: 'pastreaza', task, ...alese, ...(Object.keys(schimbat).length ? { schimbat } : {}) };
  });
}
// 19 dec. (punctul 7): taskul venit dintr-o propunere s-a mutat într-o organizație: alegerea „muta”, pe taskul rulării,
// ca asistentul să învețe unde a ajuns. Reluată cu același task, nu scrie nimic.
function noteazaMutarea(loc, id, { propus, titlu = '', task, alegere = {} }, A) {
  return evenimentPropus(loc, id, A, (S) => {
    if (evenimentePropus(S.istoric, propus).some((e) => e.gest === 'muta' && e.task === task)) return null;
    const alese = Object.fromEntries(Object.entries(alegere || {}).filter(([, v]) => v != null && v !== false && v !== ''));
    return { ce: `A mutat taskul propunerii „${titlu || propus}” în ${alese.locNume || alese.loc}: taskul ${task}.`, propus, gest: 'muta', task, ...alese };
  });
}

// „Mă răzgândesc” (1.16): o propunere lăsată (oricare alegere) revine; una păstrată revine doar cât taskul ei n-a fost
// atins de nimeni (versiunea 1), iar taskul se șterge (fișierul; Git îl ține). Altfel `validare`, cu mesajul pentru om.
// Fără nimic de întors, nu scrie nimic. → { rulare, sters } (sters: id-ul taskului șters, sau null)
// 19 dec. (punctul 6): o păstrare într-o organizație o anulează întâi `in-organizatie.anuleazaPastrarea`; aici, cu
// `anulat` ({ loc, task }), se scrie doar alegerea.
function razgandestePropus(loc, id, { propus, titlu = '', anulat = null }, A) {
  let sters = null;
  const rulare = evenimentPropus(loc, id, A, (S) => {
    const t = String(titlu || propus);
    if (anulat) return { ce: `S-a răzgândit la propunerea „${t}”: taskul ${anulat.task} din ${anulat.nume || anulat.loc} s-a anulat.`, propus, gest: 'razgandire', alegere: null, anulat: anulat.task, loc: anulat.loc };
    const p = pastratInPersonal(loc, S.istoric, propus);
    if (p) {
      if (p.versiune !== 1) throw eroare('validare', `S-a lucrat deja la „${p.titlu}”; rămâne cum e.`);
      fs.rmSync(path.join(loc, caleTask(p.id)), { force: true });
      sters = p.id;
      return { ce: `S-a răzgândit la propunerea „${t}”: taskul ${p.id} s-a șters.`, propus, gest: 'razgandire', alegere: null, sters: p.id };
    }
    if (!propuseLasate(S.istoric).get(propus)) return null;
    return { ce: `A anulat alegerea la propunerea „${t}”.`, propus, gest: 'razgandire', alegere: null };
  });
  return { rulare, sters };
}

module.exports = { STARI, STARI_DESCHISE, stareaPropusa, SCOS_DIN_PROPUNERE, citeste, toate, ilizibile, gaseste, creeaza, modifica, adaugaPas, schimbaPas, bifeaza, comenteaza, contribuie, incheie, taskImpacare, amVazut, ALEGERI_PROPUS, CAMPURI_PROPUS, propuseLasate, propusSchimbat, evenimentePropus, lasaPropus, schimbaPropus, pastreazaPropus, razgandestePropus, verificaCampuriPropus, compune, caleTask,
  pastrareaPropunerii, pastratInPersonal, noteazaPastrarea, noteazaMutarea, marcheazaMutat, scoateDinPropunere, OPTIONALE,
  CHEI, PARINTI, LISTE_DE_OBIECTE, ID_TASK, stabil, val, esteData };
