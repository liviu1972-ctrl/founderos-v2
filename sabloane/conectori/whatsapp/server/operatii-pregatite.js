// WhatsApp personal: contractul operațiilor pregătite (§10, „Operațiile pregătite, prin contract”; §19, 73). Programul
// le cere fără model, ca pe contractul de legătură (`server/legatura.js` al unui sistem de lucru): lista celor care
// așteaptă, cu blocul de prezentare al fiecăreia, executarea uneia și anularea. Omul o aprobă în chat (fereastra
// aplicației, la `execute_operation`), pe Pagina omului, la asistent, sau pe un card din Slack; operația e a
// conectorului, nu a feței care o arată.
//  - `lista({ env })`: operațiile care așteaptă, citite din folderul contului (nu pornește componenta);
//  - `executa({ id, amprenta }, { env })`: o singură dată, legată de blocul văzut de om prin amprentă; pleacă exact
//    blocul pregătit, fiindcă execuția nu trece prin model. A doua cerere întoarce „deja”, fără să mai trimită;
//  - `anuleaza({ id }, { env })`: o operație care așteaptă nu mai poate fi executată.
// `proba` e pentru `pachet.js verifica`: un mediu cu serviciul simulat și o operație pregătită în el.
// Fără dependențe npm.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const locuri = require('./locuri.js');
const ipc = require('./ipc.js');

const CONECTOR = 'whatsapp';
const ID = /^wa-[a-z0-9]{6,12}$/;
const eroare = (cod, mesaj) => Object.assign(new Error(mesaj), { cod });

// O cerere la componentă; oprită, serverul o pornește la cerere (ca o unealtă a sesiunii).
async function laComponenta(op, parametri, env) {
  try { return await ipc.cere(locuri.CONT, op, parametri, { env }); } catch (e) {
    if (e.cod !== 'OPRITA') throw e;
    const { apeleaza } = require('./server.js');
    const nume = { executa: 'execute_operation', anuleaza: 'cancel_operation', pregateste: 'prepare_operation' }[op];
    return apeleaza(nume, parametri, { env });
  }
}

const citeste = (id, env) => locuri.citesteJson(path.join(locuri.aleOmului(locuri.CONT, env).pregatite, `${id}.json`), null);

// { id, conector, amprenta, prezentare, creata, expira }, cele mai vechi întâi.
async function lista({ env = process.env } = {}) {
  const dir = locuri.aleOmului(locuri.CONT, env).pregatite;
  if (!fs.existsSync(dir)) return [];
  const acum = Date.now();
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => locuri.citesteJson(path.join(dir, f), null))
    .filter((o) => o && ID.test(String(o.id)) && o.stare === 'pregatita' && Date.parse(o.expira) > acum)
    .map((o) => ({ id: o.id, conector: CONECTOR, amprenta: o.amprenta, prezentare: o.prezentare, creata: o.creata || null, expira: o.expira }))
    .sort((a, b) => String(a.creata).localeCompare(String(b.creata)));
}

// { id, stare: 'executata', deja } sau aruncă (cod: inexistent | conflict | indisponibil).
async function executa({ id, amprenta } = {}, { env = process.env } = {}) {
  if (!ID.test(String(id || ''))) throw eroare('validare', 'Id-ul operației lipsește sau nu e al WhatsApp-ului.');
  const op = citeste(id, env);
  if (!op) throw eroare('inexistent', `Operația ${id} nu există.`);
  if (!amprenta || amprenta !== op.amprenta) throw eroare('conflict', 'Operația nu mai e cea văzută: s-a schimbat după ce a fost arătată. Nimic nu s-a trimis.');
  if (op.stare === 'executata') return { id, stare: 'executata', deja: true };
  if (op.stare !== 'pregatita') throw eroare('conflict', `Operația e ${op.stare === 'anulata' ? 'anulată' : op.stare === 'expirata' ? 'expirată' : op.stare}; nimic nu s-a trimis.`);
  try {
    const r = await laComponenta('executa', { aprobare: op.prezentare, id }, env);
    return { id, stare: 'executata', deja: Boolean(r && r.deja) };
  } catch (e) { throw eroare('indisponibil', e.message); }
}

async function anuleaza({ id } = {}, { env = process.env } = {}) {
  if (!ID.test(String(id || ''))) throw eroare('validare', 'Id-ul operației lipsește sau nu e al WhatsApp-ului.');
  const op = citeste(id, env);
  if (!op) throw eroare('inexistent', `Operația ${id} nu există.`);
  if (op.stare === 'anulata') return { id, stare: 'anulata', deja: true };
  if (op.stare !== 'pregatita') throw eroare('conflict', `Operația e ${op.stare}; nu se mai poate anula.`);
  // Cu componenta oprită, anularea se scrie direct în operație: componenta o citește de pe disc la orice execuție.
  try { await ipc.cere(locuri.CONT, 'anuleaza', { id }, { env }); } catch (e) {
    if (e.cod !== 'OPRITA') throw eroare('indisponibil', e.message);
    locuri.scrieJson(path.join(locuri.aleOmului(locuri.CONT, env).pregatite, `${id}.json`), { ...op, stare: 'anulata' });
  }
  return { id, stare: 'anulata' };
}

// Pentru verificarea pachetului: serviciul simulat într-un folder temporar și o operație pregătită acolo.
const proba = {
  mediu: (dir) => ({ ...process.env, FOUNDEROS_WHATSAPP_DIR: path.join(dir, 'profil'), FOUNDEROS_DEPENDENTE: path.join(dir, 'profil', '_lib'),
    FOUNDEROS_WHATSAPP_SIMULAT: path.join(__dirname, '..', 'teste', 'fixtures', 'whatsapp-simulat.json') }),
  pregateste: (env, text = 'Proba operațiilor pregătite') => laComponenta('pregateste', { operatie: 'trimite', catre: '40700000002@c.us', text }, env),
  opreste: (env) => ipc.cere(locuri.CONT, 'opreste', {}, { env }).catch(() => null),
};

module.exports = { CONECTOR, lista, executa, anuleaza, proba };
