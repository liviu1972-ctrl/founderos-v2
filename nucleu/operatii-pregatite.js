'use strict';
// Operațiile pregătite ale omului (§10, „Operațiile pregătite, prin contract”; §11, „Acordul omului, pe orice față”;
// §13, contractul 1.11). Un conector propriu care pregătește operații cu efect în afară (WhatsApp azi, apoi Instagram)
// le dă programului, fără model, prin funcțiile lui din `server/operatii-pregatite.js`: `lista`, `executa` (o singură
// dată, legată de blocul văzut prin amprentă) și `anuleaza`. Același tipar ca `server/legatura.js` al unui sistem de
// lucru. Programul doar le adună și le cheamă: lista intră în instantaneul locului personal, iar executarea și anularea
// sunt operații ale contractului, ca Pagina omului și ușa Slack să le aprobe la fel ca fereastra aplicației.
// Fiindcă executarea nu trece prin model, un text străin citit de agent nu poate schimba ce pleacă.
//
// Funcțiile conectorului sunt asincrone (vorbesc cu procesul lui); contractul e sincron, deci le cheamă printr-un proces
// Node scurt (`node operatii-pregatite.js <personal> <ce> <json>`), cu mediul serverului conectorului (doar cheile lui).

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const C = require('./conectori');

const FISIER = path.join('server', 'operatii-pregatite.js');
const ID_CONECTOR = /^[a-z0-9][a-z0-9-]{0,63}$/;
const eroare = (cod, mesaj, camp = null) => Object.assign(new Error(mesaj), { cod, camp });

// Conectorii instalați la om care au contractul (`personal/conectori/<id>/server/operatii-pregatite.js`).
const conectoriCu = (personal) => C.instalatiLa(personal).filter((p) => p.forma === 'propriu' && fs.existsSync(path.join(p.dir, FISIER)));

function modul(personal, conector) {
  if (!ID_CONECTOR.test(String(conector || ''))) throw eroare('validare', '„conector” e id-ul unui conector instalat.', 'conector');
  const p = conectoriCu(personal).find((x) => x.id === conector);
  if (!p) throw eroare('inexistent', `Conectorul „${conector}” nu e instalat la acest om sau nu are operații pregătite.`, 'conector');
  return { p, m: require(path.join(p.dir, FISIER)), env: { ...C.mediuServer(p.dir), ...mediuProba(p.id) } };
}
// Probele mută datele conectorului (`FOUNDEROS_<ID>_DIR`) și îi dau serviciul simulat (`FOUNDEROS_<ID>_SIMULAT`).
function mediuProba(id) {
  const k = id.toUpperCase().replace(/-/g, '_');
  return Object.fromEntries([`FOUNDEROS_${k}_DIR`, `FOUNDEROS_${k}_SIMULAT`].filter((x) => process.env[x]).map((x) => [x, process.env[x]]));
}

// Forma din contract a unei operații: { conector, id, amprenta, prezentare, creata, expira }.
const forma = (conector, o) => ({ conector, id: String(o.id), amprenta: String(o.amprenta), prezentare: String(o.prezentare), creata: o.creata ? String(o.creata) : null, expira: o.expira ? String(o.expira) : null });

async function lista(personal) {
  const r = [];
  for (const p of conectoriCu(personal)) {
    try {
      const { m, env } = modul(personal, p.id);
      for (const o of await m.lista({ env })) if (o && o.id && o.amprenta && typeof o.prezentare === 'string') r.push(forma(p.id, o));
    } catch { /* un conector care nu răspunde nu ascunde operațiile celorlalți */ }
  }
  return r.sort((a, b) => String(a.creata).localeCompare(String(b.creata)));
}

async function executa(personal, { conector, id, amprenta }) {
  const { m, env } = modul(personal, conector);
  if (typeof id !== 'string' || !id) throw eroare('validare', 'Lipsește „id”.', 'id');
  if (typeof amprenta !== 'string' || !amprenta) throw eroare('validare', 'Lipsește „amprenta”: blocul văzut de om.', 'amprenta');
  const r = await m.executa({ id, amprenta }, { env });
  return { conector, id, stare: 'executata', deja: Boolean(r && r.deja) };
}

async function anuleaza(personal, { conector, id }) {
  const { m, env } = modul(personal, conector);
  if (typeof id !== 'string' || !id) throw eroare('validare', 'Lipsește „id”.', 'id');
  const r = await m.anuleaza({ id }, { env });
  return { conector, id, stare: 'anulata', deja: Boolean(r && r.deja) };
}

// ---------- Sincron, pentru contract ----------

const CODURI = ['validare', 'conflict', 'interzis', 'inexistent', 'indisponibil'];
function sincron(personal, ce, intrare = {}, { timeoutMs = 150000 } = {}) {
  const r = spawnSync(process.execPath, [__filename, personal, ce, JSON.stringify(intrare)], { encoding: 'utf8', timeout: timeoutMs, windowsHide: true, env: process.env });
  let j = null;
  try { j = JSON.parse(String(r.stdout || '').trim().split('\n').pop()); } catch { j = null; }
  if (!j) throw eroare('indisponibil', `Conectorul nu a răspuns${r.error ? ` (${r.error.message})` : ''}.`);
  if (!j.ok) throw eroare(CODURI.includes(j.cod) ? j.cod : 'indisponibil', j.mesaj, j.camp || null);
  return j.rezultat;
}
// Pentru instantaneu: o listă care nu se poate citi nu oprește pagina.
function listaSincron(personal) {
  if (!conectoriCu(personal).length) return [];
  try { return sincron(personal, 'lista', {}, { timeoutMs: 30000 }); } catch { return []; }
}

// ---------- Încercarea, pentru `pachet.js verifica` ----------
// Funcțiile unui pachet de conector, pe serviciul lui simulat (`proba.mediu(dir)` și `proba.pregateste(env, text)`, din
// același fișier), într-un folder temporar: lista, executarea legată de amprentă și o singură dată, anularea.
// Întoarce problemele, ca texte; goală înseamnă că trece.
async function incearca(dirPachet) {
  const P = [];
  let m;
  try { m = require(path.join(path.resolve(dirPachet), FISIER)); } catch (e) { return [`nu se încarcă: ${e.message}`]; }
  for (const f of ['lista', 'executa', 'anuleaza']) if (typeof m[f] !== 'function') P.push(`lipsește funcția „${f}”`);
  if (!m.proba || typeof m.proba.mediu !== 'function' || typeof m.proba.pregateste !== 'function') P.push('lipsește `proba` ({ mediu(dir), pregateste(env) }): serviciul simulat pe care se încearcă');
  if (P.length) return P;
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'founderos-operatii-'));
  const env = m.proba.mediu(dir);
  const pb = (x) => P.push(x);
  try {
    if (!Array.isArray(await m.lista({ env }))) pb('`lista` nu întoarce o listă');
    // texte diferite: două operații la fel au aceeași amprentă
    const a = await m.proba.pregateste(env, 'Proba operațiilor pregătite, prima');
    const b = await m.proba.pregateste(env, 'Proba operațiilor pregătite, a doua');
    if (a.amprenta === b.amprenta) pb('două operații cu texte diferite au aceeași amprentă');
    let l = await m.lista({ env });
    for (const o of [a, b]) {
      const x = l.find((y) => y.id === o.id);
      if (!x) { pb(`operația pregătită ${o.id} nu e în listă`); continue; }
      if (typeof x.prezentare !== 'string' || !x.prezentare.trim()) pb('o operație din listă nu are blocul de prezentare');
      if (typeof x.amprenta !== 'string' || !x.amprenta) pb('o operație din listă nu are amprenta');
    }
    const refuzat = async (fn, ce) => { try { await fn(); pb(ce); } catch { /* bine: refuzat */ } };
    await refuzat(() => m.executa({ id: a.id, amprenta: b.amprenta }, { env }), '`executa` cu amprenta altei operații a trecut: execuția trebuie legată de blocul văzut');
    const r1 = await m.executa({ id: a.id, amprenta: a.amprenta }, { env });
    let r2;
    try { r2 = await m.executa({ id: a.id, amprenta: a.amprenta }, { env }); } catch { r2 = { refuzat: true }; }
    if (!r2.refuzat && !(r2 && r2.deja)) pb('a doua executare a aceleiași operații nu spune „deja”: trebuie să meargă o singură dată');
    if (r1 && r1.deja) pb('prima executare spune „deja”');
    await m.anuleaza({ id: b.id }, { env });
    await refuzat(() => m.executa({ id: b.id, amprenta: b.amprenta }, { env }), '`executa` a trecut pe o operație anulată');
    l = await m.lista({ env });
    if (l.some((x) => x.id === a.id || x.id === b.id)) pb('lista are încă operații executate sau anulate');
  } catch (e) { pb(`încercarea s-a oprit: ${e.message}`); } finally {
    try { if (m.proba.opreste) await m.proba.opreste(env); } catch { /* nimic */ }
    await new Promise((r) => setTimeout(r, 300));
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 }); } catch { /* rămâne în temp */ }
  }
  return P;
}

if (require.main === module && process.argv[2] === '--proba') {
  incearca(process.argv[3]).then((P) => { process.stdout.write(`\n${JSON.stringify({ ok: true, rezultat: P })}\n`); process.exit(0); },
    (e) => { process.stdout.write(`\n${JSON.stringify({ ok: true, rezultat: [String(e.message || e)] })}\n`); process.exit(0); });
} else if (require.main === module) {
  const [personal, ce, json] = process.argv.slice(2);
  const fn = { lista: () => lista(personal), executa: (i) => executa(personal, i), anuleaza: (i) => anuleaza(personal, i) }[ce];
  Promise.resolve().then(() => { if (!fn) throw eroare('validare', `„${ce}” nu e lista, executa sau anuleaza.`); return fn(JSON.parse(json || '{}')); })
    .then((rezultat) => { process.stdout.write(`\n${JSON.stringify({ ok: true, rezultat })}\n`); process.exit(0); })
    .catch((e) => { process.stdout.write(`\n${JSON.stringify({ ok: false, cod: e.cod || 'indisponibil', mesaj: String(e.message || e), camp: e.camp || null })}\n`); process.exit(0); });
}

// Încercarea dintr-un proces separat (verificarea e sincronă și nu lasă nimic pornit în procesul ei).
function incercaSincron(dirPachet) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, [__filename, '--proba', path.resolve(dirPachet)], { encoding: 'utf8', timeout: 180000, windowsHide: true, env });
  try { return JSON.parse(String(r.stdout || '').trim().split('\n').pop()).rezultat; } catch { return [`încercarea nu a răspuns${r.error ? ` (${r.error.message})` : ''}: ${String(r.stderr || '').trim().slice(0, 300)}`]; }
}

module.exports = { conectoriCu, lista, executa, anuleaza, sincron, listaSincron, forma, incearca, incercaSincron, FISIER };
