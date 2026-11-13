'use strict';
// Mersul unui caz (§8; arhitectura, §6). Nu e un motor de procese: e ștafeta din v1 (hotărârea din 1 nov.), pusă pe
// activități. Un caz e execuția unui proces, în `operational/cazuri/<an>/<id>.md`; anul e cel în care s-a deschis.
//  - deschiderea scrie cazul și creează taskul primei activități, cu pașii ei drept checklist;
//  - când taskul unei activități se închide cu „reusita”, se creează taskul activității următoare, cu rezultatul celui
//    dinainte; după ultima, cazul se închide cu rezultatul ultimului task;
//  - un subproces e o condiție scrisă în cuvinte: cine închide taskul dinaintea lui spune dacă se aplică. Programul nu
//    evaluează condiții; ține minte în caz ce subprocese s-au aplicat.
// Totul e repetabil: taskul unei activități are cheia `caz:<caz>/<activitate>`, iar aceeași deschidere sau aceeași
// ștafetă, reluată, îl găsește pe cel existent. Un task închis altfel decât cu „reusita” nu duce cazul mai departe:
// cazul rămâne deschis, iar omul hotărăște (îl închide cu un rezultat sau îl anulează).

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const antet = require('./antet');
const model = require('./model');
const taskuri = require('./taskuri');
const { subLacat } = require('./lacat');
const { ID, ID_CAZ, cale, anul, dateLoc, membri, felulLocului, ziLocala } = require('./structura');

// Ordinea cheilor pe disc (planul rescrierii, §3). O cheie pe care programul nu o cunoaște se păstrează, după ele.
const ORDINE = ['tip', 'id', 'proces', 'titlu', 'stare', 'declansator', 'deschis_de', 'deschis_la', 'inchis_la', 'rezultat', 'subprocese', 'taskuri'];
const STARI = ['deschis', 'inchis', 'anulat'];
const DECLANSATOARE = ['om', 'timp', 'email'];
const ACTOR = /^(om|rol|asistent):[a-z0-9][a-z0-9-]{0,63}$/;
const TASK_DESCHIS = ['de_facut', 'in_lucru', 'asteapta', 'de_verificat'];
const ALFABET = 'abcdefghijkmnpqrstuvwxyz23456789';

const aleator = (n) => [...crypto.randomBytes(n)].map((b) => ALFABET[b % ALFABET.length]).join('');
const moment = (d = new Date()) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
const eroare = (cod, mesaj) => Object.assign(new Error(mesaj), { cod });
const text = (v) => String(v == null ? '' : v).trim();
const lista = (v) => (Array.isArray(v) ? v : []).filter((x) => x != null).map(String);
const cheie = (caz, activitate) => `caz:${caz}/${activitate}`;
const lacatul = (loc) => path.join(loc, '.git', 'founderos-cazuri.lock');

// Cine scrie: ca la taskuri. Cazul deschis de ceas e al sistemului.
function actor(A = {}) {
  if (A.de !== 'sistem' && !ACTOR.test(String(A.de))) throw eroare('validare', `Cine scrie trebuie să fie „om:<id>”, „rol:<id>” sau „sistem”, nu „${A.de}”.`);
  return A;
}

// Ziua de peste n zile, în ora calculatorului: termenele sunt ale oamenilor.
function ziDupa(d, n) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

// ---------- Cititul și scrisul ----------

function citeste(loc, rel, id, an) {
  const { date: d, corp } = antet.citeste(loc, rel);
  if (d.tip !== 'caz') throw new Error(`${rel} nu e un caz (tip: caz)`);
  if (String(d.id) !== id) throw new Error(`${rel}: id-ul din antet („${d.id}”) nu e numele fișierului`);
  if (!d.proces || !ID.test(String(d.proces))) throw new Error(`${rel}: lipsește procesul cazului`);
  if (!STARI.includes(d.stare)) throw new Error(`${rel}: stare „${d.stare}”: ${STARI.join(', ')}`);
  if (anul(d.deschis_la) !== an) throw new Error(`${rel} stă în folderul anului ${an}, nu în al anului în care s-a deschis cazul (${d.deschis_la})`);
  return {
    ...d, id, proces: String(d.proces), titlu: text(d.titlu) || id, declansator: DECLANSATOARE.includes(d.declansator) ? d.declansator : 'om',
    deschis_de: text(d.deschis_de) || 'sistem', inchis_la: d.inchis_la || null, rezultat: d.rezultat == null ? null : String(d.rezultat),
    subprocese: lista(d.subprocese), taskuri: lista(d.taskuri), context: corp, cale: rel,
  };
}

// Cazurile locului și fișierele de caz care nu se pot citi: se raportează, nu dispar în tăcere. Varianta lăsată de
// sincronizare (`<id>.varianta-<om>-<zi>.md`) nu are forma unui id de caz, deci nu e un al doilea caz.
function cuErori(loc) {
  const dir = path.join(loc, cale.cazuri());
  const cazuri = [];
  const erori = [];
  if (!fs.existsSync(dir)) return { cazuri, erori };
  for (const an of fs.readdirSync(dir, { withFileTypes: true }).filter((x) => x.isDirectory() && /^\d{4}$/.test(x.name)).map((x) => x.name).sort()) {
    for (const f of fs.readdirSync(path.join(dir, an), { withFileTypes: true }).filter((x) => x.isFile() && x.name.endsWith('.md') && ID_CAZ.test(x.name.slice(0, -3))).map((x) => x.name).sort()) {
      const id = f.slice(0, -3);
      const rel = cale.caz(id, an);
      try { cazuri.push(citeste(loc, rel, id, an)); } catch (e) { erori.push({ id, cale: rel, mesaj: e.message }); }
    }
  }
  return { cazuri, erori };
}

const toate = (loc) => cuErori(loc).cazuri;
const ilizibile = (loc) => cuErori(loc).erori.map(({ cale: c, mesaj }) => ({ cale: c, mesaj }));

function cauta(loc, id) {
  const { cazuri, erori } = cuErori(loc);
  const C = cazuri.find((x) => x.id === id);
  if (C) return C;
  const stricat = erori.find((x) => x.id === id);
  if (stricat) throw eroare('validare', `Cazul ${id} nu se poate citi: ${stricat.mesaj}`);
  return null;
}

function gaseste(loc, id) {
  const C = cauta(loc, id);
  if (!C) throw eroare('lipsa', `Nu există cazul ${id}.`);
  return C;
}

function scrie(loc, C) {
  const { context, cale: _, ...date } = C;
  C.cale = antet.scrie(loc, cale.caz(C.id, anul(C.deschis_la)), date, context, { ordine: ORDINE });
  if (C.stare !== 'deschis') try { randCeasLaZi(loc, C); } catch { /* starea nu oprește închiderea */ }
  return C;
}

// Rândul cazului din secțiunea ceasului a `memorie/stare.md` („Rulările ceasului”), adus la zi când cazul se închide
// sau se anulează după rulare, de om sau de ștafetă (13; raportul 09: rămânea „deschis”). Celelalte rânduri nu se ating.
function randCeasLaZi(loc, C) {
  const f = path.join(loc, cale.stare());
  if (!fs.existsSync(f)) return;
  const text = fs.readFileSync(f, 'utf8');
  const stare = { inchis: 'închis', anulat: 'anulat' }[C.stare] || C.stare;
  let inSectiune = false;
  let schimbat = false;
  const linii = text.split('\n').map((l) => {
    if (/^## /.test(l)) inSectiune = l.trim() === '## Rulările ceasului';
    if (!inSectiune || !l.startsWith(`- \`${C.id}\``)) return l;
    const nou = l.replace(/: cazul e [^;]+;/, `: cazul e ${stare};`);
    schimbat = schimbat || nou !== l;
    return nou;
  });
  if (schimbat) fs.writeFileSync(f, linii.join('\n'));
}

// ---------- Taskul unei activități ----------

const taskulCheii = (loc, k) => taskuri.toate(loc).find((x) => x.creare === k) || null;

// Cine răspunde de task (§8): la autonom, rolul; la manual și asistat, titularul rolului.
function responsabilul(loc, C, a) {
  if (a.felDeLucru === 'autonom' && a.rol) return `rol:${a.rol}`;
  const titular = a.rol ? model.titular(loc, a.rol) : null;
  if (titular) return `om:${titular}`;
  // Un task manual sau asistat e al unui om (§8: `om:<id>`), altfel nu-l ia nimeni: ceasul ia doar taskurile
  // autonome. Fără titular: omul care a deschis cazul (și omul unui asistent personal); deschis de un rol sau de
  // sistem: administratorul agenților, ca la ceas (`omulTaskului`). Abia fără niciunul, rolul.
  const m = /^(?:om|asistent):(.+)$/.exec(C.deschis_de);
  if (m) return `om:${m[1]}`;
  const admin = String(dateLoc(loc).admin_agenti || '');
  if (ID.test(admin)) return `om:${admin}`;
  // în locul personal, fără administrator al agenților, omul locului (ca gazda la ceas, §8; 13)
  if (felulLocului(loc) === 'personal' && ID.test(String(membri(loc)[0] || ''))) return `om:${membri(loc)[0]}`;
  if (a.rol) return `rol:${a.rol}`;
  throw eroare('validare', `Activitatea „${a.id}” nu are rol, iar cazul l-a deschis sistemul: nu se știe cui îi revine taskul.`);
}

// Creează taskul activității `a` în cazul C sau îl găsește pe cel existent, după cheia `caz:<caz>/<activitate>`.
// `inainte` e taskul activității de dinainte, al cărui rezultat îl primește.
function taskulActivitatii(loc, C, p, a, inainte, A, k = cheie(C.id, a.id)) {
  const existent = taskulCheii(loc, k);
  if (existent) return existent;
  const descriere = [
    `Activitatea „${a.titlu}” din procesul „${p.titlu}”, în cazul „${C.titlu}” (${C.id}).`,
    a.intrare ? `Intrare: ${a.intrare}` : null,
    a.rezultat ? `Rezultat așteptat: ${a.rezultat}` : null,
    `Procedura: ${a.cale}`,
    inainte ? `Rezultatul taskului dinainte („${inainte.titlu}”, ${inainte.id}): ${inainte.explicatie || 'încheiat cu reușită, fără alt rezultat scris'}` : null,
  ].filter(Boolean).join('\n\n');
  return taskuri.creeaza(loc, {
    titlu: `${a.titlu}: ${C.titlu}`, responsabil: responsabilul(loc, C, a), caz: C.id, activitate: a.id, pasi: a.pasi,
    termen: a.termenZile == null ? null : ziDupa(new Date(), a.termenZile), descriere, creare: k,
  }, A);
}

function tineMinte(loc, C, T) {
  if (C.taskuri.includes(T.id)) return;
  C.taskuri.push(T.id);
  scrie(loc, C);
}

// Un task pus în caz în afara ștafetei (de om, de o interfață sau de o rulare) intră și el în `taskuri:` al cazului (09).
function tineMinteTaskul(loc, T) {
  if (!T || !T.caz) return;
  subLacat(lacatul(loc), () => { const C = cauta(loc, T.caz); if (C) tineMinte(loc, C, T); });
}

// ---------- Deschiderea ----------

// Deschide un caz al procesului și creează taskul primei activități. Fără `id`, cazul primește unul nou; cu `id`
// (ceasul: `<proces>-<AAAA-LL-ZZ>` la timp, `<proces>-<AAAA-LL-ZZ>t<HH>` la email), aceeași deschidere, reluată,
// întoarce cazul existent și taskul primei lui activități, pe care îl creează dacă prima încercare n-a apucat.
function deschide(loc, { proces, titlu, context = '', declansator = 'om', id = null, acum = new Date() } = {}, A) {
  const a = actor(A);
  const p = model.proces(loc, proces);
  if (!DECLANSATOARE.includes(declansator)) throw eroare('validare', `Declanșatorul unui caz e ${DECLANSATOARE.join(', ')}.`);
  if (id != null && !(ID_CAZ.test(String(id)) && String(id).startsWith(`${p.id}-`))) throw eroare('validare', `Id de caz invalid pentru procesul „${p.id}”: ${id}`);
  return subLacat(lacatul(loc), () => {
    const vechi = id == null ? null : cauta(loc, String(id));
    if (vechi) {
      if (vechi.proces !== p.id) throw eroare('conflict', `Cazul ${vechi.id} e al procesului „${vechi.proces}”, nu „${p.id}”.`);
      const prima = p.activitati[0];
      let T = prima ? taskulCheii(loc, cheie(vechi.id, prima)) : null;
      if (!T && prima && vechi.stare === 'deschis' && !vechi.taskuri.length) T = taskulActivitatii(loc, vechi, p, model.activitate(loc, p.id, prima), null, a);
      if (T && vechi.stare === 'deschis') tineMinte(loc, vechi, T);
      return { caz: vechi, task: T };
    }
    if (!p.activitati.length) throw eroare('validare', `Procesul „${p.id}” nu are activități: nu poate avea cazuri.`);
    if (p.stare === 'pauza') throw eroare('validare', `Procesul „${p.id}” e pe pauză: nu primește cazuri noi.`);
    if (!text(titlu)) throw eroare('validare', 'Cazul are nevoie de un titlu.');
    const prima = model.activitate(loc, p.id, p.activitati[0]);
    const la = moment(acum);
    const C = {
      tip: 'caz', id: id == null ? `${p.id}-${ziLocala(new Date(la)).replace(/-/g, '')}-${aleator(8)}` : String(id), proces: p.id, titlu: text(titlu), stare: 'deschis',
      declansator, deschis_de: a.de, deschis_la: la, inchis_la: null, rezultat: null, subprocese: [], taskuri: [], context: text(context),
    };
    if (!ID_CAZ.test(C.id)) throw eroare('validare', `Id-ul procesului „${p.id}” e prea lung pentru un id de caz.`);
    // întâi cazul, apoi taskul: o deschidere întreruptă între ele se reia cu același id și își primește taskul
    scrie(loc, C);
    const T = taskulActivitatii(loc, C, p, prima, null, a);
    tineMinte(loc, C, T);
    return { caz: C, task: T };
  });
}

// ---------- Ștafeta ----------

// Un subproces aplicat, cum îl ține cazul: „negociere” când procesul îi spune locul (`dupa`), „expertiza@primire”
// când nu i-l spune și locul e activitatea la care a fost cerut (hotărârea arhitectului, 12 nov.).
const aplicat = (x) => { const [id, la] = String(x).split('@'); return { id, la: la || null }; };
const idAplicat = (x) => aplicat(x).id;

// Ordinea activităților unui caz: cele principale, iar după locul fiecărui subproces aplicat (`dupa` din proces sau
// activitatea la care a fost cerut), activitățile lui. O activitate apare o singură dată (o cheie de task pe caz).
// Un subproces cu „apoi” (pachetul 22) nu intră în șir: e un salt, făcut doar la închiderea care îl cere (`saltul`).
function sirul(p, aplicate) {
  const sir = [];
  const pune = (x) => { if (!sir.includes(x)) sir.push(x); };
  const locuri = aplicate.map(aplicat);
  for (const m of p.activitati) {
    pune(m);
    for (const s of p.subprocese) {
      if (!s.id || s.apoi) continue;
      const a = locuri.find((x) => x.id === s.id);
      if (a && (s.dupa || a.la) === m) s.activitati.forEach(pune);
    }
  }
  return sir;
}

// Cazul a ajuns la capăt: taskul ultimei activități din șir e încheiat cu reușită. Întoarce taskul acela (rezultatul
// lui e rezultatul cazului, §8) sau null.
function laCapat(loc, C, p) {
  const sir = sirul(p, C.subprocese);
  const ultima = sir[sir.length - 1];
  const T = ultima ? ultimulTask(loc, C.id, ultima) : null;
  return T && T.stare === 'incheiata' && T.rezultat === 'reusita' ? T : null;
}

// Pachetul 22: după un salt „apoi”, o activitate se poate face a doua oară în același caz. Taskul de la al doilea drum
// are cheia `caz:<caz>/<activitate>~<taskul dinainte>`: aceeași închidere, reluată, găsește același task.
const deStafeta = (T) => !!T && !!T.caz && !!T.activitate && (T.creare === cheie(T.caz, T.activitate) || String(T.creare || '').startsWith(`${cheie(T.caz, T.activitate)}~`));
const inBucla = (T) => String(T.creare || '').includes('~');
function ultimulTask(loc, caz, activitate) {
  const k = cheie(caz, activitate);
  return taskuri.toate(loc).filter((x) => x.creare === k || String(x.creare || '').startsWith(`${k}~`))
    .sort((a, b) => String(a.creataLa).localeCompare(String(b.creataLa))).pop() || null;
}

// Saltul unui subproces cu „apoi”: cerut acum, prima lui activitate; din interiorul lui, activitatea următoare a lui,
// iar după ultima, „apoi”. Altfel null (ștafeta merge pe șir).
function saltul(p, T, cerute) {
  const cuApoi = cerute.map(idAplicat).map((id) => p.subprocese.find((s) => s.id === id)).filter((s) => s && s.apoi);
  if (cuApoi.length > 1) throw eroare('validare', `Se cere un singur subproces cu „apoi” odată, nu ${cuApoi.map((s) => s.id).join(', ')}.`);
  if (cuApoi.length) return cuApoi[0].activitati[0] || cuApoi[0].apoi;
  const s = p.subprocese.find((x) => x.apoi && x.activitati.includes(T.activitate) && !p.activitati.includes(T.activitate));
  if (!s) return null;
  return s.activitati[s.activitati.indexOf(T.activitate) + 1] || s.apoi;
}

// Taskurile încă deschise ale cazului, oricine le-ar fi pus (și omul, în afara ștafetei).
const deschiseInCaz = (loc, C, faraId = null) => taskuri.toate(loc).filter((x) => x.caz === C.id && x.id !== faraId && !x.cos && TASK_DESCHIS.includes(x.stare));

// Paza de dinaintea închiderii unui task de caz: subprocesele cerute trebuie să existe și să urmeze după activitatea
// lui. Se cheamă înainte de `taskuri.incheie`, ca un subproces greșit să nu lase taskul închis și cazul pe loc.
function verificaSubprocese(loc, task, subprocese = []) {
  const cerute = [...new Set(lista(subprocese))];
  if (!cerute.length) return cerute;
  if (!task || !task.caz || !task.activitate) throw eroare('validare', 'Subprocesele se cer doar la taskul unei activități dintr-un caz.');
  const p = model.proces(loc, gaseste(loc, task.caz).proces);
  // întoarce subprocesele cum le ține cazul: cu locul lor, când procesul nu-l spune
  return cerute.map((s) => {
    const sub = p.subprocese.find((x) => x.id === s);
    if (!sub) throw eroare('validare', `Procesul „${p.id}” nu are subprocesul „${s}”.`);
    if (sub.dupa && sub.dupa !== task.activitate) throw eroare('validare', `Subprocesul „${s}” urmează după activitatea „${sub.dupa}”, nu după „${task.activitate}”.`);
    if (!sub.dupa && !p.activitati.includes(task.activitate)) throw eroare('validare', `Subprocesul „${s}” se cere după o activitate principală a procesului, nu după „${task.activitate}”.`);
    return sub.dupa ? s : `${s}@${task.activitate}`;
  });
}

// Se cheamă după ce un task cu `caz` s-a închis cu „reusita”: creează taskul activității următoare sau, după ultima,
// închide cazul cu rezultatul taskului. `subprocese` sunt id-urile subproceselor care se aplică de aici înainte:
// activitatea închisă trebuie să fie `dupa` a fiecăruia. Chemată a doua oară pentru același task, întoarce același
// rezultat fără să creeze nimic. Un task care nu e al unei activități (pus de om în caz) sau care nu s-a închis cu
// „reusita” nu duce cazul mai departe.
function dupaInchidere(loc, task, { subprocese = [] } = {}, A = { de: 'sistem' }) {
  const nimic = { urmator: null, cazInchis: false };
  if (!task || !task.caz) return nimic;
  const a = actor(A);
  return subLacat(lacatul(loc), () => {
    const T = taskuri.gaseste(loc, task.id);
    // Un task liber în caz (pus de om sau de o rulare), în afara ștafetei: nu duce cazul mai departe, doar îl ține
    // deschis. Dacă era ultimul deschis al unui caz ajuns la capăt, îl închide, cu rezultatul ultimei activități din
    // ștafetă, nu cu al lui (§8, punctul 6; hotărârea arhitectului, 09).
    if (!deStafeta(T)) {
      if (!['incheiata', 'anulata'].includes(T.stare)) return nimic;
      const C0 = cauta(loc, T.caz);
      const capat = C0 && C0.stare === 'deschis' && !deschiseInCaz(loc, C0).length ? laCapat(loc, C0, model.proces(loc, C0.proces)) : null;
      if (!capat) return nimic;
      scrie(loc, Object.assign(C0, { stare: 'inchis', inchis_la: moment(), rezultat: capat.explicatie || C0.rezultat || null }));
      return { urmator: null, cazInchis: true };
    }
    if (T.stare !== 'incheiata' || T.rezultat !== 'reusita') return nimic;
    const C = gaseste(loc, T.caz);
    const p = model.proces(loc, C.proces);
    const cerute = verificaSubprocese(loc, T, subprocese);
    const aplicate = [...C.subprocese, ...cerute.filter((s) => !C.subprocese.map(idAplicat).includes(idAplicat(s)))];
    const sir = sirul(p, aplicate);
    const salt = saltul(p, T, cerute);
    const i = sir.indexOf(T.activitate);
    if (i < 0 && !salt) throw eroare('validare', `Activitatea „${T.activitate}” nu mai e în ordinea procesului „${p.id}”: cazul ${C.id} rămâne deschis și îl hotărăște omul (caz.js inchide sau anuleaza).`);
    const deschis = C.stare === 'deschis';
    if (deschis && aplicate.length !== C.subprocese.length) { C.subprocese = aplicate; scrie(loc, C); }
    const urmatoarea = salt || sir[i + 1] || null;
    if (urmatoarea) {
      // după un salt, și tot drumul de după el, taskul are cheia lui (al doilea drum printr-o activitate)
      const k = salt || inBucla(T) ? `${cheie(C.id, urmatoarea)}~${T.id}` : cheie(C.id, urmatoarea);
      const existent = taskulCheii(loc, k);
      if (existent || !deschis) {
        if (existent && deschis) tineMinte(loc, C, existent);
        return { urmator: existent, cazInchis: !existent && C.stare === 'inchis' };
      }
      const U = taskulActivitatii(loc, C, p, model.activitate(loc, p.id, urmatoarea), T, a, k);
      tineMinte(loc, C, U);
      return { urmator: U, cazInchis: false };
    }
    // ultima activitate: cazul se închide doar dacă nu mai are niciun task deschis (§8, punctul 6); altfel îl închide
    // ultimul dintre ele
    if (deschis && !deschiseInCaz(loc, C, T.id).length) scrie(loc, Object.assign(C, { stare: 'inchis', inchis_la: moment(), rezultat: T.explicatie || null }));
    return { urmator: null, cazInchis: C.stare === 'inchis' };
  });
}

// ---------- Închiderea și anularea de către om ----------

// Omul închide cazul înainte de capăt (după un task nereușit, de exemplu), cu rezultatul lui. Taskurile rămase
// deschise nu se ating: le vede în `caz.js arata`.
function inchide(loc, id, { rezultat } = {}, A) {
  actor(A);
  if (!text(rezultat)) throw eroare('validare', 'Spune cu ce rezultat se închide cazul.');
  return subLacat(lacatul(loc), () => {
    const C = gaseste(loc, id);
    if (C.stare === 'inchis') return C; // aceeași închidere, reluată
    if (C.stare !== 'deschis') throw eroare('validare', `Cazul ${id} e anulat.`);
    return scrie(loc, Object.assign(C, { stare: 'inchis', inchis_la: moment(), rezultat: text(rezultat) }));
  });
}

// Anularea cere explicație; taskurile deschise ale cazului se anulează cu aceeași explicație. Reluată, anulează ce a
// mai rămas deschis.
function anuleaza(loc, id, { explicatie } = {}, A) {
  const a = actor(A);
  if (!text(explicatie)) throw eroare('validare', 'Spune de ce: anularea unui caz cere explicație.');
  return subLacat(lacatul(loc), () => {
    const C = gaseste(loc, id);
    if (C.stare === 'inchis') throw eroare('validare', `Cazul ${id} e deja închis.`);
    if (C.stare === 'deschis') scrie(loc, Object.assign(C, { stare: 'anulat', inchis_la: moment(), rezultat: text(explicatie) }));
    for (const T of taskuri.toate(loc).filter((x) => x.caz === id && TASK_DESCHIS.includes(x.stare))) {
      taskuri.incheie(loc, T.id, { versiune: T.versiune, rezultat: 'anulata', explicatie: text(explicatie) }, a);
    }
    return C;
  });
}

module.exports = { deschide, dupaInchidere, tineMinteTaskul, verificaSubprocese, inchide, anuleaza, toate, gaseste, ilizibile, cheie, deStafeta, ORDINE, STARI };
