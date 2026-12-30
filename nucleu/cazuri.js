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
// 19 dec. (docs/arhitectura-cazul-fara-activitati.md): cazul fără ștafetă (al unui proces fără activități sau lucrat
// „în afara sistemului”) are doar taskuri puse de om și nu se închide singur; îl închide omul.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const antet = require('./antet');
const model = require('./model');
const taskuri = require('./taskuri');
const { subLacat } = require('./lacat');
const { ID, ID_CAZ, cale, anul, dateLoc, membri, felulLocului, ziLocala } = require('./structura');

// Ordinea cheilor pe disc (planul rescrierii, §3). O cheie pe care programul nu o cunoaște se păstrează, după ele.
// `sfarsit`, `trimis_in` și `din_caz` (diagrama, 17 nov.): sfârșitul la care a ajuns cazul și trimiterea la alt proces.
// `continua_in` (34a): procesul din alt sistem de lucru în care continuă cazul; acolo nu se deschide un caz din founderOS.
// `in_afara` (19 dec., arhitectura cazului fără activități, punctul 8): cazul unui proces ținut în alt sistem de lucru,
// lucrat totuși aici, „în afara sistemului”, cu răspunsul responsabilului procesului. `sfarsit_ales` (punctul 9): sfârșitul
// ales la o decizie, care așteaptă să se închidă celelalte taskuri deschise ale cazului. Amândouă opționale.
// `pornit_prin` (30 dec., §19, 163): declanșatorul ales de om la deschidere, unul din `declansatoare` ale procesului; se
// poate sări. `declansator` rămâne felul: om, timp sau email.
// `chemate` (30 dec., §19, 164): procesele chemate din cazul acesta, în ordine, fiecare cu cazul deschis acolo; cât unul e
// „asteapta”, cazul de aici stă deschis, fără task. `chemat_din`: cazul care l-a chemat pe acesta.
const ORDINE = ['tip', 'id', 'proces', 'titlu', 'stare', 'declansator', 'pornit_prin', 'deschis_de', 'deschis_la', 'inchis_la', 'rezultat', 'sfarsit', 'trimis_in', 'continua_in', 'din_caz', 'chemat_din', 'in_afara', 'sfarsit_ales', 'subprocese', 'chemate', 'taskuri'];
const STARI_CHEMARE = ['asteapta', 'venit', 'fara-rezultat'];
const RASPUNSURI_IN_AFARA = ['trecut', 'ramane'];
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
    ...(Array.isArray(d.chemate) ? { chemate: d.chemate.filter((x) => x && typeof x === 'object' && x.proces).map(chematDin) } : {}),
    ...(d.in_afara && typeof d.in_afara === 'object' ? { in_afara: inAfaraDin(d.in_afara) } : {}),
    ...(d.sfarsit_ales && typeof d.sfarsit_ales === 'object' ? { sfarsit_ales: { id: d.sfarsit_ales.id == null ? null : String(d.sfarsit_ales.id), rezultat: d.sfarsit_ales.rezultat == null ? null : String(d.sfarsit_ales.rezultat), trimite: d.sfarsit_ales.trimite == null ? null : String(d.sfarsit_ales.trimite) } } : {}),
  };
}

// Un proces chemat, cum e pe disc: `id` (chemarea din proces), `proces`, `activitate` și `dupa` (activitatea și taskul la a
// căror închidere s-a chemat), `caz` (cel deschis acolo), `task` (al omului de aici: urmărirea în alt sistem de lucru sau, la
// una fără rezultat, hotărârea) și `stare`.
function chematDin(x) {
  const s = (v) => (v == null || String(v).trim() === '' ? null : String(v));
  return { id: s(x.id) || String(x.proces), proces: String(x.proces), activitate: s(x.activitate), dupa: s(x.dupa), caz: s(x.caz), task: s(x.task), stare: STARI_CHEMARE.includes(x.stare) ? x.stare : 'asteapta' };
}

// `in_afara` cum e pe disc, în forma lui întreagă: un răspuns necunoscut e ca niciunul.
function inAfaraDin(x) {
  const s = (v) => (v == null || String(v).trim() === '' ? null : String(v));
  return { sistem: s(x.sistem), raspuns: RASPUNSURI_IN_AFARA.includes(x.raspuns) ? x.raspuns : null, adresa: s(x.adresa), la: s(x.la), de: s(x.de) };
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
  return C;
}

// ---------- Taskul unei activități ----------

const taskulCheii = (loc, k) => taskuri.toate(loc).find((x) => x.creare === k) || null;

// Cine răspunde de task (§8): la autonom, rolul; la manual și asistat, titularul rolului. La un rol cu mai mulți
// titulari (17 nov.), cel care a deschis cazul, dacă e titular al rolului; altfel primul.
function responsabilul(loc, C, a) {
  if (a.felDeLucru === 'autonom' && a.rol) return `rol:${a.rol}`;
  const m = /^(?:om|asistent):(.+)$/.exec(C.deschis_de);
  const titular = a.rol ? model.titularPentru(loc, a.rol, m ? m[1] : null) : null;
  if (titular) return `om:${titular}`;
  // Un task manual sau asistat e al unui om (§8: `om:<id>`), altfel nu-l ia nimeni: ceasul ia doar taskurile
  // autonome. Fără titular: omul care a deschis cazul (și omul unui asistent personal); deschis de un rol sau de
  // sistem: administratorul agenților, ca la ceas (`omulTaskului`). Abia fără niciunul, rolul.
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
    inainte && inainte.text ? inainte.text : inainte ? `Rezultatul taskului dinainte („${inainte.titlu}”, ${inainte.id}): ${inainte.explicatie || 'încheiat cu reușită, fără alt rezultat scris'}` : null,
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
// 19 dec. (arhitectura cazului fără activități, punctele 4 și 8): un proces fără activități primește cazuri fără niciun
// task: le pune omul. La un proces ținut în alt sistem de lucru, cazul se deschide aici doar la cererea limpede
// `inAfara: true` („în afara sistemului”), tot fără task, chiar dacă procesul are activități în model.
function deschide(loc, { proces, titlu, context = '', declansator = 'om', id = null, acum = new Date(), dinCaz = null, chemat = null, inAfara = false, prin = null } = {}, A) {
  const a = actor(A);
  const p = model.proces(loc, proces);
  // prin ce a pornit: unul din declanșatoarele scrise în proces; nespus, cazul se deschide ca până acum
  if (text(prin) && !p.declansatoare.some((x) => x.id === text(prin))) throw eroare('validare', p.declansatoare.length ? `Procesul „${p.titlu}” nu pornește prin „${text(prin)}”. Pornește prin: ${p.declansatoare.map((x) => x.id).join(', ')}.` : `Procesul „${p.titlu}” nu are declanșatoare de ales: deschide cazul fără „prin”.`);
  if (!DECLANSATOARE.includes(declansator)) throw eroare('validare', `Declanșatorul unui caz e ${DECLANSATOARE.join(', ')}.`);
  if (id != null && !(ID_CAZ.test(String(id)) && String(id).startsWith(`${p.id}-`))) throw eroare('validare', `Id de caz invalid pentru procesul „${p.id}”: ${id}`);
  return subLacat(lacatul(loc), () => {
    const vechi = id == null ? null : cauta(loc, String(id));
    if (vechi) {
      if (vechi.proces !== p.id) throw eroare('conflict', `Cazul ${vechi.id} e al procesului „${vechi.proces}”, nu „${p.id}”.`);
      const prima = vechi.in_afara ? null : p.activitati[0];
      let T = prima ? taskulCheii(loc, cheie(vechi.id, prima)) : null;
      if (!T && prima && vechi.stare === 'deschis' && !vechi.taskuri.length) T = taskulActivitatii(loc, vechi, p, model.activitate(loc, p.id, prima), null, a);
      if (T && vechi.stare === 'deschis') tineMinte(loc, vechi, T);
      return { caz: vechi, task: T };
    }
    // §7 (tranșa A, treapta „știe unde”): la alt sistem de lucru, cazurile noi se deschid acolo; cele vechi se termină aici.
    // Cu `inAfara`, omul îl lucrează totuși aici, iar responsabilul procesului află (punctul 8).
    const altSistem = p.sistemDeLucru !== model.BAZA;
    if (altSistem && !inAfara) {
      const s = model.sistemulProcesului(loc, p);
      throw eroare('validare', `Cazurile procesului „${p.titlu}” se lucrează în ${s.nume}${s.adresa ? `: ${s.adresa}` : ''}. Programul nu le deschide aici; deschide cazul acolo.`);
    }
    if (!altSistem && inAfara) throw eroare('validare', `Procesul „${p.titlu}” se lucrează aici, în founderOS: cazul lui nu e „în afara sistemului”.`);
    if (p.stare === 'pauza') throw eroare('validare', `Procesul „${p.id}” e pe pauză: nu primește cazuri noi.`);
    if (!text(titlu)) throw eroare('validare', 'Cazul are nevoie de un titlu.');
    const prima = inAfara || !p.activitati.length ? null : model.activitate(loc, p.id, p.activitati[0]);
    const la = moment(acum);
    const C = {
      tip: 'caz', id: id == null ? `${p.id}-${ziLocala(new Date(la)).replace(/-/g, '')}-${aleator(8)}` : String(id), proces: p.id, titlu: text(titlu), stare: 'deschis',
      declansator, ...(text(prin) ? { pornit_prin: text(prin) } : {}), deschis_de: a.de, deschis_la: la, inchis_la: null, rezultat: null, subprocese: [], taskuri: [], context: text(context),
    };
    // trimis dintr-un caz al altui proces (o ieșire sau sfârșitul cu „proces”, diagrama 17 nov.)
    if (dinCaz) C.din_caz = String(dinCaz);
    // chemat de un caz al altui proces, care îi așteaptă rezultatul (30 dec.)
    if (chemat) C.chemat_din = String(chemat);
    if (inAfara) C.in_afara = { sistem: p.sistemDeLucru, raspuns: null, adresa: null, la: null, de: null };
    if (!ID_CAZ.test(C.id)) throw eroare('validare', `Id-ul procesului „${p.id}” e prea lung pentru un id de caz.`);
    // întâi cazul, apoi taskul: o deschidere întreruptă între ele se reia cu același id și își primește taskul
    scrie(loc, C);
    // cazul fără ștafetă se naște fără task
    if (!prima) return { caz: C, task: null };
    const T = taskulActivitatii(loc, C, p, prima, null, a);
    tineMinte(loc, C, T);
    return { caz: C, task: T };
  });
}

// Cazul fără ștafetă (termen al programului; pe ecran, doar „caz”): niciunul din taskurile lui nu e al unei activități.
// Se vede din taskuri, nu se scrie nicăieri. `toate` sunt taskurile locului, când sunt deja citite.
const faraStafeta = (loc, C, toate = taskuri.toate(loc)) => !toate.some((x) => x.caz === C.id && x.activitate);

// Răspunsul responsabilului procesului la un caz lucrat în afara sistemului (punctul 8): „trecut” (l-a pus și în
// sistemul echipei, cu adresa, dacă vrea) sau „ramane” (rămâne lucrat aici); null anulează răspunsul. Doar un om.
// Cazul nu se închide: rămân în el taskurile omului (alegerea arhitectului, 16.8).
function raspundeInAfara(loc, id, { raspuns = null, adresa = null } = {}, A) {
  const a = actor(A);
  if (!/^om:/.test(String(a.de))) throw eroare('interzis', 'La un caz lucrat în afara sistemului răspunde un om, nu un asistent.');
  if (raspuns !== null && !RASPUNSURI_IN_AFARA.includes(raspuns)) throw eroare('validare', `Răspunsul e „trecut”, „ramane” sau nimic (null), nu „${raspuns}”.`);
  return subLacat(lacatul(loc), () => {
    const C = gaseste(loc, id);
    if (!C.in_afara) throw eroare('validare', `Cazul „${C.titlu}” nu e lucrat în afara sistemului.`);
    C.in_afara = raspuns === null
      ? { ...C.in_afara, raspuns: null, adresa: null, la: null, de: null }
      : { ...C.in_afara, raspuns, adresa: text(adresa) || null, la: moment(), de: a.de };
    return scrie(loc, C);
  });
}

// ---------- Ștafeta ----------

// Un subproces aplicat, cum îl ține cazul: „negociere” când procesul îi spune locul (`dupa`), „expertiza@primire”
// când nu i-l spune și locul e activitatea la care a fost cerut (hotărârea arhitectului, 12 nov.).
const aplicat = (x) => { const [id, la] = String(x).split('@'); return { id, la: la || null }; };
const idAplicat = (x) => aplicat(x).id;

// Ordinea activităților unui caz: cele principale, iar după locul fiecărui subproces aplicat (`dupa` din proces sau
// activitatea la care a fost cerut), activitățile lui. O activitate apare o singură dată (o cheie de task pe caz).
// Un subproces cu „apoi” (pachetul 22), la o activitate sau la un sfârșit (30 dec.), nu intră în șir: e un salt, făcut
// doar la închiderea care îl cere (`saltul`).
function sirul(p, aplicate) {
  const sir = [];
  const pune = (x) => { if (!sir.includes(x)) sir.push(x); };
  const locuri = aplicate.map(aplicat);
  for (const m of p.activitati) {
    pune(m);
    for (const s of p.subprocese) {
      if (!s.id || sare(s)) continue;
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

// Rezultatul cazului, din taskul de la capăt: o activitate `prin: scrie-omului` („Spune-mi pe Slack”) doar duce
// rezultatul la om, deci rezultatul e al ultimului task încheiat dinaintea ei (raportul 146b, 1).
function rezultatulTaskului(loc, C, T) {
  const fara = model.activitatiFaraRezultat(loc, C.proces);
  if (!T || !fara.has(T.activitate)) return T ? T.explicatie || null : null;
  const alt = taskuri.toate(loc).filter((x) => x.caz === C.id && x.stare === 'incheiata' && !fara.has(x.activitate))
    .sort((a, b) => String(a.creataLa).localeCompare(String(b.creataLa))).pop();
  return (alt && alt.explicatie) || T.explicatie || null;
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
// iar după ultima, „apoi”: o activitate principală sau, la un subproces care se încheie singur (30 dec., `apoi:
// sfarsit:<id>`), sfârșitul lui. Întoarce { activitate } sau { sfarsit }, ori null (ștafeta merge pe șir).
const sare = (s) => !!(s.apoi || s.sfarsit);
function saltul(p, T, cerute) {
  const capatul = (s) => (s.apoi ? { activitate: s.apoi } : { sfarsit: p.sfarsituri.find((x) => x.id === s.sfarsit) || { id: s.sfarsit, titlu: s.sfarsit, fel: 'fara-rezultat', proces: null } });
  const cuApoi = cerute.map(idAplicat).map((id) => p.subprocese.find((s) => s.id === id)).filter((s) => s && sare(s));
  if (cuApoi.length > 1) throw eroare('validare', `Se cere un singur subproces cu „apoi” odată, nu ${cuApoi.map((s) => s.id).join(', ')}.`);
  if (cuApoi.length) return cuApoi[0].activitati[0] ? { activitate: cuApoi[0].activitati[0] } : capatul(cuApoi[0]);
  const s = p.subprocese.find((x) => sare(x) && x.activitati.includes(T.activitate) && !p.activitati.includes(T.activitate));
  if (!s) return null;
  const urm = s.activitati[s.activitati.indexOf(T.activitate) + 1];
  return urm ? { activitate: urm } : capatul(s);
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

// Procesul chemat după activitatea taskului: cel cerut (`cheama`, id-ul chemării), altfel cel fără „cand”, chemat de fiecare
// dată. null: niciunul. La o chemare cerută greșit, eroare; task.js și contractul o verifică înainte de închidere.
function chematul(p, T, cheama = null) {
  const ales = text(cheama);
  if (!ales) return (T && p.activitati.includes(T.activitate) && p.chemate.find((c) => c.dupa === T.activitate && !c.cand && c.proces)) || null;
  const c = p.chemate.find((x) => x.id === ales);
  if (!c || !c.proces) throw eroare('validare', `Procesul „${p.id}” nu cheamă „${ales}”.${p.chemate.length ? ` Cheamă: ${p.chemate.map((x) => x.id).join(', ')}.` : ''}`);
  if (c.dupa ? c.dupa !== T.activitate : !p.activitati.includes(T.activitate)) throw eroare('validare', c.dupa ? `„${ales}” se cheamă după activitatea „${c.dupa}”, nu după „${T.activitate}”.` : `„${ales}” se cheamă după o activitate principală a procesului, nu după „${T.activitate}”.`);
  return c;
}
function verificaChemarea(loc, task, cheama) {
  if (!text(cheama)) return null;
  if (!task || !task.caz || !task.activitate) throw eroare('validare', 'Un proces se cheamă doar de la taskul unei activități dintr-un caz.');
  return chematul(model.proces(loc, gaseste(loc, task.caz).proces), task, cheama);
}

// Se cheamă după ce un task cu `caz` s-a închis cu „reusita”: creează taskul activității următoare sau, după ultima,
// închide cazul cu rezultatul taskului. `subprocese` sunt id-urile subproceselor care se aplică de aici înainte:
// activitatea închisă trebuie să fie `dupa` a fiecăruia. Chemată a doua oară pentru același task, întoarce același
// rezultat fără să creeze nimic. Un task care nu e al unei activități (pus de om în caz) sau care nu s-a închis cu
// „reusita” nu duce cazul mai departe.
// S49: când omul încheie taskul blocat al unui proces despre founderOS, observația scrisă de ceas pentru el se închide
// (urmarea „nimic”, cu taskul ca legătură). O închide doar un om, ca orice observație.
function inchideBlocajul(loc, task, a) {
  if (!/^om:/.test(String(a.de))) return;
  try {
    const T = taskuri.gaseste(loc, task.id);
    if (!['incheiata', 'anulata'].includes(T.stare)) return;
    const C = cauta(loc, T.caz);
    if (!C || model.proces(loc, C.proces).grup !== 'founderos') return;
    const jurnal = require('./jurnal');
    for (const o of jurnal.lista(loc)) {
      if (o.despre === `caz:${C.id}` && o.fel === 'blocaj' && o.stare !== 'inchisa' && /^rol:/.test(String(o.de))) jurnal.inchide(loc, o.id, { urmare: 'nimic', legatura: T.id }, a);
    }
  } catch { /* observația rămâne deschisă; se închide din Jurnal */ }
}

// ---------- Decizia și sfârșiturile (docs/diagrama-procesului.md, punctul 5; 17 nov.) ----------

// Ieșirea aleasă la închiderea taskului unei activități cu decizie. Programul nu evaluează condiții: cel care închide
// alege una din ieșirile scrise. Întoarce { iesire, tinta, decizie, activitate } sau null când activitatea n-are
// decizie (atunci o ieșire spusă e refuzată) ori încheierea nu e cu reușită. La o decizie fără ieșire aleasă: eroare,
// cu întrebarea și ieșirile ei. Se cheamă înainte de `taskuri.incheie`, ca o ieșire greșită să nu lase taskul închis.
function verificaIesirea(loc, task, iesire, rezultat = 'reusita') {
  const ales = text(iesire);
  const hot = hotarareaTaskului(loc, task);
  if (hot) {
    if (rezultat !== 'reusita') { if (ales) throw eroare('validare', '„iesire” se spune doar la o încheiere cu reușită: doar ea duce cazul mai departe.'); return null; }
    const e = hot.iesiri.find((x) => x.eticheta === ales);
    if (!e) throw eroare('validare', `${hot.intrebare} Alege ieșirea („iesire”): ${hot.iesiri.map((x) => `„${x.eticheta}”`).join(', ')}.`);
    return { iesire: e, hotarare: hot };
  }
  if (!task || !task.caz || !task.activitate) {
    if (ales) throw eroare('validare', 'Ieșirea unei decizii se alege doar la taskul unei activități dintr-un caz.');
    return null;
  }
  const C = cauta(loc, task.caz);
  let p = null;
  try { p = C ? model.proces(loc, C.proces) : null; } catch { p = null; }
  if (!p) {
    if (ales) throw eroare('validare', `Cazul ${task.caz} sau procesul lui nu se mai găsește: ieșirea nu are unde duce.`);
    return null;
  }
  let a = null;
  try { a = model.activitate(loc, p.id, task.activitate); } catch { a = null; }
  const d = a && a.decizie;
  if (!d || !d.iesiri.length) {
    if (ales) throw eroare('validare', `Activitatea „${a ? a.titlu : task.activitate}” nu are o decizie: nu are ieșiri de ales.`);
    return null;
  }
  if (rezultat !== 'reusita') {
    if (ales) throw eroare('validare', '„iesire” se spune doar la o încheiere cu reușită: doar ea duce cazul mai departe.');
    return null;
  }
  // 20 dec. (decizie după decizie): se alege o ieșire de la capăt, cu drumul ei („da › nu”); semnul se poate scrie și „>”
  const finale = model.iesiriFinale(d);
  const lista_ = finale.map((e) => `„${e.eticheta}”`).join(', ');
  const multe = finale.some((e) => e.drum.length > 1);
  if (!ales) throw eroare('validare', `„${a.titlu}” se încheie cu ${multe ? 'decizii, una după alta' : 'o decizie'}: ${model.deciziile(d).map((x) => x.intrebare).filter(Boolean).join(' ') || 'încotro merge cazul?'} Alege ieșirea („iesire”): ${lista_}.`);
  const drumDin = (s) => s.split(/\s*(?:›|>)\s*/).join(model.SEP_DRUM);
  const e = finale.find((x) => x.eticheta === drumDin(ales));
  if (!e) throw eroare('validare', `Decizia „${d.intrebare || a.titlu}” nu are ieșirea „${ales}”. Ieșirile ei: ${lista_}.`);
  const tinta = model.tintaIesirii(p, e);
  if (!tinta) throw eroare('validare', `Ieșirea „${e.eticheta}” nu duce nicăieri în model („duce: ${e.duce.scris || ''}”): cazul rămâne pe loc; spune-i cuiva care poate schimba procesul.`);
  if (tinta.fel === 'cheama' && !p.activitati.includes(task.activitate)) throw eroare('validare', 'Un proces se cheamă de pe o activitate principală, nu dintr-un subproces.');
  if (tinta.fel === 'subproces' && tinta.subproces.dupa && tinta.subproces.dupa !== task.activitate) throw eroare('validare', `Subprocesul „${tinta.subproces.id}” urmează după „${tinta.subproces.dupa}”, nu după „${task.activitate}”.`);
  return { iesire: e, tinta, decizie: d, activitate: a };
}

// Sfârșitul cu rezultat al procesului (`sfarsituri`, fel: rezultat), dacă e scris.
const sfarsitulRezultat = (p) => (p.sfarsituri || []).find((s) => s.fel === 'rezultat') || null;

// Id-ul cazului deschis prin trimitere: același pentru aceeași închidere, ca reluarea să-l găsească, nu să facă altul.
const idTrimis = (destinatie, C) => idLegat(destinatie, C.id, C.inchis_la);
function idLegat(destinatie, legatura, la) {
  const h = crypto.createHash('sha256').update(legatura).digest();
  return `${destinatie}-${ziLocala(new Date(la || Date.now())).replace(/-/g, '')}-${[...h.subarray(0, 8)].map((b) => ALFABET[b % ALFABET.length]).join('')}`;
}

// Trimiterea la alt proces: cazul C s-a încheiat aici; în procesul numit se deschide unul, dacă procesul își ține
// cazurile în baza. Altfel spune unde se lucrează (treapta „știe unde”). Întoarce { cazNou, mesaj }.
function trimiteLa(loc, C, destinatie, A) {
  let d;
  try { d = model.proces(loc, destinatie); } catch { return { cazNou: null, mesaj: `Procesul „${destinatie}” nu există: cazul nu s-a trimis nicăieri.` }; }
  if (d.sistemDeLucru !== model.BAZA) {
    const s = model.sistemulProcesului(loc, d);
    // cazul închis ține minte unde continuă (34a: rămânea doar mesajul de la închidere)
    subLacat(lacatul(loc), () => { const X = cauta(loc, C.id); if (X && X.continua_in !== d.id) scrie(loc, Object.assign(X, { continua_in: d.id })); });
    return { cazNou: null, mesaj: `Cazul continuă în procesul „${d.titlu}”, care se lucrează în ${s.nume}${s.adresa ? `: ${s.adresa}` : ''}. Deschide-l acolo.` };
  }
  try {
    const p = model.proces(loc, C.proces);
    const context = [`Vine din cazul „${C.titlu}” (${C.id}) al procesului „${p.titlu}”, încheiat cu: ${C.rezultat || 'rezultatul lui'}.`, C.context].filter(Boolean).join('\n\n');
    const r = deschide(loc, { proces: d.id, titlu: C.titlu, context, id: idTrimis(d.id, C), dinCaz: C.id }, A);
    subLacat(lacatul(loc), () => { const X = cauta(loc, C.id); if (X && X.trimis_in !== r.caz.id) scrie(loc, Object.assign(X, { trimis_in: r.caz.id })); });
    return { cazNou: r.caz, mesaj: null };
  } catch (e) {
    return { cazNou: null, mesaj: `Cazul nu s-a deschis în „${d.titlu}”: ${e.message}` };
  }
}

// Gestul mic de pe drumul ales la decizie, ca text de arătat: „De trimis către client: Mesaj de refuz”. null: nu e niciunul.
function deTrimis(loc, task, iesire) {
  if (!text(iesire)) return null;
  let ales = null;
  try { ales = verificaIesirea(loc, task, iesire); } catch { return null; }
  if (!ales || !ales.iesire || !ales.iesire.gesturi) return null;
  const p = model.proces(loc, gaseste(loc, task.caz).proces);
  // după „către”, numele nearticulat: „Clientul” → „client”; un nume din mai multe cuvinte rămâne cum e scris
  const cui = (id) => { const t = (p.dinAfara.find((x) => x.id === id) || { titlu: id || '?' }).titlu.replace(/^(\p{L}{3,})ul$/u, '$1'); return /^\p{Lu}\p{Ll}/u.test(t) ? t[0].toLowerCase() + t.slice(1) : t; };
  const randuri = ales.iesire.gesturi.map((t) => `către ${cui(t.cui)}${model.ceTrimite(loc, t) ? `: ${model.ceTrimite(loc, t)}` : ''}`);
  return randuri.length ? `De trimis ${randuri.join('; ')}` : null;
}

// Ștafeta și, după ea, trimiterea la alt proces (în afara blocării: deschiderea are blocarea ei).
// 19 dec.: la cazul fără ștafetă, când s-a închis ultimul lui task deschis, răspunsul are și `ultimulTask: true` și
// `cazul: { id, titlu }`, ca pagina și agentul să întrebe „A fost ultimul task. Închizi și cazul?”.
// 30 dec. (§19, 163): cu o ieșire care are un gest, și `deTrimis`: textul care i-l amintește celui care a închis taskul.
// Programul doar amintește: nu trimite nimic și nu cere nicio bifă.
// 30 dec. (§19, 164): la un proces chemat, `chemat`, cazul deschis acolo; la un caz chemat care s-a încheiat, mesajul spune
// că ștafeta continuă în cazul care l-a chemat.
function dupaInchidere(loc, task, optiuni = {}, A = { de: 'sistem' }) {
  const gest = deTrimis(loc, task, optiuni.iesire);
  const r = stafeta(loc, task, optiuni, A);
  if (r.ultimulTask) return r;
  if (gest) r.deTrimis = gest;
  return dupaStafeta(loc, r, A);
}

// Ce urmează după ștafetă, în afara blocării ei: deschiderea cazului într-un proces chemat, trimiterea la alt proces și
// întoarcerea în cazul care l-a chemat pe acesta, când s-a încheiat.
// forma de până acum ({ urmator, cazInchis }) rămâne; restul se adaugă doar când are ce spune
function dupaStafeta(loc, r, A) {
  const { trimite, caz, cheama, ...rest } = r;
  const plus = cheama && caz ? cheamaProcesul(loc, caz.id, cheama, A) : trimite && caz ? trimiteLa(loc, caz, trimite, A) : {};
  const inapoi = caz && caz.chemat_din && caz.stare !== 'deschis' ? intoarce(loc, caz.id, A, { trimis: !!trimite && !caz.sfarsit }) : null;
  const mesaj = [rest.mesaj, plus.mesaj, inapoi].filter(Boolean).join(' ');
  return { ...rest, ...(plus.task && !rest.urmator ? { urmator: plus.task } : {}), ...(plus.cazNou ? { cazNou: plus.cazNou } : {}), ...(plus.chemat ? { chemat: plus.chemat } : {}), ...(mesaj ? { mesaj } : {}) };
}

// ---------- Procesul chemat (30 dec., §19, 164) ----------

const asteptata = (C) => (C && C.chemate ? C.chemate.find((x) => x.stare === 'asteapta') : null) || null;
const cheiaChemarii = (C, x, ce) => `caz:${C.id}/${ce}:${x.id}~${x.dupa}`;
const titluProces = (loc, id) => { try { return model.proces(loc, id).titlu; } catch { return id; } };

// Omul de aici care urmărește sau hotărăște: cel care a închis taskul dinainte, dacă e om; altfel cel care ar avea
// activitatea de la care s-a chemat procesul.
function omulChemarii(loc, C, x, A) {
  if (/^om:/.test(String(A.de))) return A.de;
  let a = null;
  try { a = model.activitate(loc, C.proces, x.activitate); } catch { a = null; }
  return responsabilul(loc, C, { id: x.activitate, rol: a ? a.rol : null, felDeLucru: 'manual' });
}

// Deschide cazul în procesul chemat și îl leagă de cel de aici. Când nu se poate deschide aici (se lucrează în alt sistem, e
// pe pauză, nu mai există), un task al omului îl urmărește: „reușită” când a venit rezultatul, „nereușită” când nu.
// Reluată, găsește același caz sau același task.
function cheamaProcesul(loc, caz, dupa, A) {
  const C = gaseste(loc, caz);
  const x = (C.chemate || []).find((y) => y.dupa === dupa);
  if (!x || x.stare !== 'asteapta') return {};
  const p = model.proces(loc, C.proces);
  const titlu = titluProces(loc, x.proces);
  const T = taskuri.gaseste(loc, x.dupa);
  const context = [`Chemat din cazul „${C.titlu}” al procesului „${p.titlu}”, care îi așteaptă rezultatul.`, T.explicatie ? `Ce s-a încheiat acolo („${T.titlu}”): ${T.explicatie}` : null, C.context].filter(Boolean).join('\n\n');
  let motiv = null;
  let nou = x.caz ? cauta(loc, x.caz) : null;
  if (!nou) try {
    const d = model.proces(loc, x.proces);
    if (d.sistemDeLucru !== model.BAZA) {
      const s = model.sistemulProcesului(loc, d);
      motiv = `se lucrează în ${s.nume}${s.adresa ? `: ${s.adresa}` : ''}`;
    } else nou = deschide(loc, { proces: d.id, titlu: C.titlu, context, id: idLegat(d.id, `${C.id}/${x.id}/${x.dupa}`, T.actualizata), chemat: C.id }, A).caz;
  } catch (e) { motiv = `nu s-a putut deschide aici (${e.message.replace(/\.$/, '')})`; }
  return subLacat(lacatul(loc), () => {
    const X = gaseste(loc, caz);
    const y = X.chemate.find((z) => z.dupa === dupa);
    if (nou) {
      if (y.caz !== nou.id) { y.caz = nou.id; scrie(loc, X); }
      return { chemat: nou, mesaj: `S-a deschis cazul în „${titlu}”. Când se încheie, ștafeta continuă aici singură.` };
    }
    const k = cheiaChemarii(X, y, 'chemare');
    const U = taskulCheii(loc, k) || taskuri.creeaza(loc, {
      titlu: `Așteptăm „${titlu}”: ${X.titlu}`, responsabil: omulChemarii(loc, X, y, A), caz: X.id, creare: k,
      descriere: [`Procesul „${titlu}” ${motiv}. Pornește-l acolo pentru cazul „${X.titlu}”.`, 'Când vine rezultatul, închide taskul cu reușită și scrie rezultatul: cazul continuă de aici singur. Dacă se încheie fără rezultat, închide-l ca nereușit și hotărăști ce urmează.', T.explicatie ? `Ce s-a încheiat aici („${T.titlu}”): ${T.explicatie}` : null, C.context].filter(Boolean).join('\n\n'),
    }, A);
    y.task = U.id;
    if (!X.taskuri.includes(U.id)) X.taskuri.push(U.id);
    scrie(loc, X);
    return { task: U, mesaj: `Procesul „${titlu}” ${motiv}. Aici ai un task care îi așteaptă rezultatul.` };
  });
}

// Cazul chemat s-a încheiat cu rezultat: la sfârșitul cu rezultat al procesului lui sau, fără sfârșituri scrise, la capăt.
// Închis de om înainte de capăt, anulat sau trimis în alt proces, e fără rezultat, iar omul din cazul de aici hotărăște.
function cuRezultat(loc, C) {
  if (C.stare !== 'inchis') return false;
  let p = null;
  try { p = model.proces(loc, C.proces); } catch { return !!C.rezultat && !C.sfarsit; }
  if (C.sfarsit) return (p.sfarsituri.find((s) => s.id === C.sfarsit) || {}).fel === 'rezultat';
  if (C.in_afara || !p.activitati.length || faraStafeta(loc, C)) return true;
  return !!laCapat(loc, C, p);
}

// Întoarcerea în cazul care l-a chemat pe acesta. Repetabilă: a doua oară nu mai găsește nimic în așteptare. Cazul de acolo,
// închis sau anulat între timp, rămâne cum e. Întoarce mesajul de arătat celui care a încheiat cazul chemat, sau null.
function intoarce(loc, idCopil, A, { trimis = false } = {}) {
  const K = cauta(loc, idCopil);
  if (!K || !K.chemat_din || K.stare === 'deschis') return null;
  const r = subLacat(lacatul(loc), () => {
    const C = cauta(loc, K.chemat_din);
    const x = C && C.stare === 'deschis' ? (C.chemate || []).find((y) => y.caz === K.id && y.stare === 'asteapta') : null;
    if (!x) return null;
    const bine = !trimis && cuRezultat(loc, K);
    const titlu = titluProces(loc, x.proces);
    return bine
      ? { C, bine, ...continua(loc, C, x, { rezultat: K.rezultat, text: `Rezultatul din procesul „${titlu}” (cazul ${K.id}): ${K.rezultat || 'încheiat, fără alt rezultat scris'}` }, A) }
      : { C, bine, ...hotararea(loc, C, x, `Cazul din „${titlu}” ${K.stare === 'anulat' ? 'a fost anulat' : trimis ? 'a trecut în alt proces' : 's-a încheiat fără rezultat'}${K.rezultat ? `: ${K.rezultat}` : ''}.`, A) };
  });
  if (!r) return null;
  const { C, bine, ...st } = r;
  const plus = dupaStafeta(loc, st, A);
  const acolo = `cazul „${C.titlu}” din „${titluProces(loc, C.proces)}”`;
  return [bine ? `Rezultatul s-a întors în ${acolo}, care merge mai departe.` : `În ${acolo}, un om hotărăște ce urmează.`, plus.mesaj].filter(Boolean).join(' ');
}

// Ștafeta de după un proces chemat: la `apoi` (o activitate sau un sfârșit), altfel la activitatea de după cea de la care s-a
// chemat; după ultima, cazul se încheie cu rezultatul venit. Rulează sub blocare; starea chemării se scrie la urmă, ca o
// oprire la mijloc să se poată relua.
function continua(loc, C, x, { rezultat, text: scris }, A) {
  const p = model.proces(loc, C.proces);
  const c = p.chemate.find((y) => y.id === x.id) || { apoi: null, sfarsit: null };
  const gata = () => { if (x.stare === 'asteapta') x.stare = 'venit'; };
  if (c.sfarsit) { gata(); return laUnSfarsit(loc, C, { explicatie: rezultat }, p.sfarsituri.find((s) => s.id === c.sfarsit) || { id: c.sfarsit, titlu: c.sfarsit, proces: null }); }
  const sir = sirul(p, C.subprocese);
  const i = sir.indexOf(x.activitate);
  if (!c.apoi && i < 0) { gata(); scrie(loc, C); return ramaneDeschis(titluActivitate(loc, p, x.activitate), p); }
  const urmatoarea = c.apoi || sir[i + 1] || null;
  if (!urmatoarea) {
    gata();
    const sr = sfarsitulRezultat(p);
    if (deschiseInCaz(loc, C).length) { C.sfarsit_ales = { id: sr ? sr.id : null, rezultat: rezultat || null, trimite: (sr && sr.proces) || null }; scrie(loc, C); return { urmator: null, cazInchis: false }; }
    return laSfarsit(loc, C, { rezultat: rezultat || null, sfarsit: sr && sr.id, trimite: sr && sr.proces });
  }
  let urm;
  try { urm = model.activitate(loc, p.id, urmatoarea); } catch { gata(); scrie(loc, C); return ramaneDeschis(urmatoarea, p); }
  const U = taskulActivitatii(loc, C, p, urm, { text: scris }, A, `${cheie(C.id, urmatoarea)}~${x.dupa}`);
  gata();
  if (!C.taskuri.includes(U.id)) C.taskuri.push(U.id);
  scrie(loc, C);
  return { urmator: U, cazInchis: false };
}

// Procesul chemat s-a încheiat fără rezultat: omul de aici hotărăște, cu un task în cazul acesta.
function hotararea(loc, C, x, ce, A) {
  const titlu = titluProces(loc, x.proces);
  const k = cheiaChemarii(C, x, 'hotarare');
  const U = taskulCheii(loc, k) || taskuri.creeaza(loc, {
    titlu: `„${titlu}” fără rezultat, ce urmează: ${C.titlu}`, responsabil: omulCazului(loc, C, x, A), caz: C.id, creare: k,
    descriere: `${ce}\n\nHotărăști ce urmează în cazul „${C.titlu}”: mergem mai departe, îl cerem din nou sau închidem cazul.`,
  }, A);
  Object.assign(x, { stare: 'fara-rezultat', task: U.id });
  if (!C.taskuri.includes(U.id)) C.taskuri.push(U.id);
  scrie(loc, C);
  return { urmator: U, cazInchis: false };
}

// Cine hotărăște: omul care a închis taskul de la care s-a chemat procesul (el știe cazul), altfel ca la activitatea lui.
function omulCazului(loc, C, x, A) {
  let T = null;
  try { T = taskuri.gaseste(loc, x.dupa); } catch { T = null; }
  return T && /^om:/.test(String(T.responsabil)) ? T.responsabil : omulChemarii(loc, C, x, { de: C.deschis_de || A.de });
}

// Întrebarea și ieșirile taskului de hotărâre, în forma unei decizii; null la orice alt task. Le citește și contractul.
const MERGEM = 'Mergem mai departe';
const DIN_NOU = 'Îl cerem din nou';
function hotarareaTaskului(loc, task, C = null) {
  if (!task || !task.caz || !/^caz:[^/]+\/hotarare:/.test(String(task.creare || ''))) return null;
  const K = C || cauta(loc, task.caz);
  const x = K && (K.chemate || []).find((y) => y.task === task.id);
  if (!x) return null;
  let p = null;
  try { p = model.proces(loc, K.proces); } catch { return null; }
  const inchideri = p.sfarsituri.filter((s) => s.fel !== 'rezultat' && s.id).map((s) => ({ eticheta: `Închidem: ${s.titlu}`, sfarsit: s }));
  return { chemare: x, intrebare: `„${titluProces(loc, x.proces)}” s-a încheiat fără rezultat. Ce urmează?`, iesiri: [{ eticheta: MERGEM, fel: 'mai-departe' }, { eticheta: DIN_NOU, fel: 'cheama' }, ...(inchideri.length ? inchideri : [{ eticheta: 'Închidem cazul', sfarsit: null }])] };
}

// Închiderea unui task al chemării, cu reușită sau nu. Rulează sub blocare; null când taskul nu e al unei chemări.
function dupaTaskulChemarii(loc, T, iesire, A) {
  const m = /^caz:[^/]+\/(chemare|hotarare):/.exec(String(T.creare || ''));
  if (!m) return null;
  const nimic = { urmator: null, cazInchis: false };
  if (!['incheiata', 'anulata'].includes(T.stare)) return nimic;
  const C = cauta(loc, T.caz);
  const x = C && (C.chemate || []).find((y) => y.task === T.id);
  if (!x || C.stare !== 'deschis') return C && C.stare === 'inchis' ? { urmator: null, cazInchis: true, caz: C } : nimic;
  const bine = T.stare === 'incheiata' && T.rezultat === 'reusita';
  const titlu = titluProces(loc, x.proces);
  if (m[1] === 'chemare') {
    if (x.stare !== 'asteapta') return nimic;
    return bine
      ? continua(loc, C, x, { rezultat: T.explicatie, text: `Rezultatul din procesul „${titlu}”: ${T.explicatie || 'încheiat, fără alt rezultat scris'}` }, A)
      : hotararea(loc, C, x, `Procesul „${titlu}” s-a încheiat fără rezultat${T.explicatie ? `: ${T.explicatie}` : ''}.`, A);
  }
  if (!bine) return nimic;
  let ales;
  try { ales = verificaIesirea(loc, T, iesire); } catch (e) { if (text(iesire)) throw e; return nimic; }
  if (ales.iesire.fel === 'mai-departe') return continua(loc, C, x, { rezultat: T.explicatie, text: `Procesul „${titlu}” s-a încheiat fără rezultat; s-a hotărât să mergem mai departe${T.explicatie ? `: ${T.explicatie}` : ''}.` }, A);
  if (ales.iesire.fel === 'cheama') return cereProcesul(loc, C, { id: x.id, proces: x.proces }, x.activitate, T.id);
  return ales.iesire.sfarsit ? laUnSfarsit(loc, C, T, ales.iesire.sfarsit) : laSfarsit(loc, C, { rezultat: T.explicatie || `Închis: „${titlu}” fără rezultat` });
}

// Scrie chemarea în caz (sub blocare); cazul din procesul chemat se deschide după aceea, în afara ei. Reluată, o găsește.
function cereProcesul(loc, C, c, activitate, dupa) {
  const x = (C.chemate || []).find((y) => y.dupa === dupa);
  if (!x && C.stare === 'deschis') { C.chemate = [...(C.chemate || []), { id: c.id, proces: c.proces, activitate, dupa, caz: null, task: null, stare: 'asteapta' }]; scrie(loc, C); }
  // reluarea unei închideri de la care ștafeta a mers deja mai departe: taskul de după, dacă e
  if (x && x.stare !== 'asteapta') return { urmator: taskuri.toate(loc).find((t) => t.caz === C.id && String(t.creare || '').endsWith(`~${dupa}`)) || null, cazInchis: C.stare === 'inchis' };
  return C.stare === 'deschis' ? { urmator: null, cazInchis: false, cheama: dupa, caz: C } : { urmator: null, cazInchis: C.stare === 'inchis' };
}

// Cazul ajuns la un sfârșit numit: prin ieșirea unei decizii, după ultima activitate a unui subproces sau după un proces
// chemat cu `apoi: sfarsit:<id>`. Toate drumurile închid la fel, cu regula „sfârșitul ales așteaptă” (§19, 151).
function laUnSfarsit(loc, C, T, sf, spreProces = null) {
  const trimite = spreProces || (sf && sf.proces) || null;
  // reluarea aceleiași închideri: cazul e deja la sfârșit; trimiterea se reia și găsește cazul deschis atunci
  if (C.stare !== 'deschis') return { urmator: null, cazInchis: C.stare === 'inchis', trimite: C.stare === 'inchis' ? trimite : null, caz: C };
  let rez = sf ? sf.titlu : null;
  if (!sf) { try { rez = `Trimis în procesul „${model.proces(loc, trimite).titlu}”`; } catch { rez = `Trimis în procesul „${trimite}”`; } }
  const alese = { rezultat: T.explicatie ? `${rez}: ${T.explicatie}` : rez, sfarsit: sf ? sf.id : null, trimite };
  // 19 dec. (punctul 9): cu alte taskuri încă deschise, cazul ține minte sfârșitul ales și îl închide ultimul dintre ele
  if (deschiseInCaz(loc, C, T.id).length) {
    C.sfarsit_ales = { id: alese.sfarsit, rezultat: alese.rezultat, trimite: alese.trimite || null };
    scrie(loc, C);
    return { urmator: null, cazInchis: false, mesaj: `Cazul se închide cu „${rez}” când se închid și celelalte taskuri deschise ale lui.` };
  }
  return laSfarsit(loc, C, alese);
}

// Închide cazul la un sfârșit: cu rezultatul ieșirii (sfârșitul fără rezultat) sau al ultimei activități, și cu
// trimiterea, când sfârșitul o are. Întoarce ce întoarce ștafeta.
function laSfarsit(loc, C, { rezultat, sfarsit, trimite }) {
  delete C.sfarsit_ales;
  scrie(loc, Object.assign(C, { stare: 'inchis', inchis_la: moment(), rezultat: rezultat || null, ...(sfarsit ? { sfarsit } : {}) }));
  return { urmator: null, cazInchis: true, trimite: trimite || null, caz: C };
}

// 19 dec. (punctul 9): sfârșitul ales la o decizie, cât cazul mai avea alte taskuri deschise, îl închide ultimul dintre
// ele, cu sfârșitul, rezultatul și trimiterea alese atunci. null: nu e cazul.
function laSfarsitulAles(loc, C) {
  if (!C || C.stare !== 'deschis' || !C.sfarsit_ales || deschiseInCaz(loc, C).length) return null;
  const s = C.sfarsit_ales;
  return laSfarsit(loc, C, { rezultat: s.rezultat, sfarsit: s.id, trimite: s.trimite });
}

// Taskul închis sau anulat a fost ultimul deschis al unui caz fără ștafetă: cazul nu se închide singur (îl închide
// omul), iar răspunsul o spune. Altfel null.
function ultimulDinCaz(loc, C) {
  if (!C || C.stare !== 'deschis' || deschiseInCaz(loc, C).length || !faraStafeta(loc, C)) return null;
  return { urmator: null, cazInchis: false, ultimulTask: true, cazul: { id: C.id, titlu: C.titlu } };
}

// Titlul unei activități, pentru mesaje, și când fișierul ei nu se mai găsește.
function titluActivitate(loc, p, id) {
  try { return model.activitate(loc, p.id, id).titlu || id; } catch { return id; }
}
const ramaneDeschis = (titlu, p) => ({ urmator: null, cazInchis: false, mesaj: `Activitatea „${titlu}” nu mai e în procesul „${p.titlu}”: cazul rămâne deschis. Închide-l sau pune un task.` });

function stafeta(loc, task, { subprocese = [], iesire = null, cheama = null } = {}, A = { de: 'sistem' }) {
  const nimic = { urmator: null, cazInchis: false };
  if (!task || !task.caz) return nimic;
  const a = actor(A);
  inchideBlocajul(loc, task, a);
  return subLacat(lacatul(loc), () => {
    const T = taskuri.gaseste(loc, task.id);
    const alChemarii = dupaTaskulChemarii(loc, T, iesire, a);
    if (alChemarii) return alChemarii;
    // Un task liber în caz (pus de om sau de o rulare), în afara ștafetei: nu duce cazul mai departe, doar îl ține
    // deschis. Dacă era ultimul deschis al unui caz ajuns la capăt, îl închide, cu rezultatul ultimei activități din
    // ștafetă, nu cu al lui (§8, punctul 6; hotărârea arhitectului, 09).
    if (!deStafeta(T)) {
      if (!['incheiata', 'anulata'].includes(T.stare)) return nimic;
      const C0 = cauta(loc, T.caz);
      const ales = laSfarsitulAles(loc, C0);
      if (ales) return ales;
      // cât așteaptă un proces chemat, cazul nu e la capăt
      const capat = C0 && C0.stare === 'deschis' && !asteptata(C0) && !deschiseInCaz(loc, C0).length ? laCapat(loc, C0, model.proces(loc, C0.proces)) : null;
      if (!capat) return ultimulDinCaz(loc, C0) || nimic;
      const sr0 = sfarsitulRezultat(model.proces(loc, C0.proces));
      return laSfarsit(loc, C0, { rezultat: rezultatulTaskului(loc, C0, capat) || C0.rezultat || null, sfarsit: sr0 && sr0.id, trimite: sr0 && sr0.proces });
    }
    if (T.stare !== 'incheiata' || T.rezultat !== 'reusita') return (T.stare === 'incheiata' || T.stare === 'anulata') ? laSfarsitulAles(loc, cauta(loc, T.caz)) || nimic : nimic;
    const C = gaseste(loc, T.caz);
    const p = model.proces(loc, C.proces);
    // Decizia (17 nov.): cine închide alege ieșirea. Fără ieșire aleasă (o rulare a ceasului), cazul rămâne pe loc și
    // hotărăște omul, ca la un task nereușit; task.js și contractul o cer înainte de închidere.
    let ales = null;
    if (text(iesire)) ales = verificaIesirea(loc, T, iesire);
    else { try { verificaIesirea(loc, T, null); } catch { return nimic; } }
    if (ales && (ales.tinta.fel === 'sfarsit' || ales.tinta.fel === 'proces')) return laUnSfarsit(loc, C, T, ales.tinta.sfarsit || null, ales.tinta.proces || null);
    const cerute = verificaSubprocese(loc, T, [...lista(subprocese), ...(ales && ales.tinta.fel === 'subproces' ? [ales.tinta.subproces.id] : [])]);
    const aplicate = [...C.subprocese, ...cerute.filter((s) => !C.subprocese.map(idAplicat).includes(idAplicat(s)))];
    const sir = sirul(p, aplicate);
    const salt = saltul(p, T, cerute);
    const i = sir.indexOf(T.activitate);
    // 19 dec. (punctul 9): activitatea a fost scoasă din proces: taskul rămâne încheiat, cazul deschis, iar omul hotărăște
    if (i < 0 && !salt) return laSfarsitulAles(loc, C) || ramaneDeschis(titluActivitate(loc, p, T.activitate), p);
    const deschis = C.stare === 'deschis';
    if (deschis && aplicate.length !== C.subprocese.length) { C.subprocese = aplicate; scrie(loc, C); }
    if (salt && salt.sfarsit) return laUnSfarsit(loc, C, T, salt.sfarsit);
    // procesul chemat (30 dec.): cel de pe ieșirea aleasă, cel cerut de cine închide sau cel chemat de fiecare dată după
    // activitatea aceasta; un subproces cerut acum, care sare în altă parte, îi ia locul
    const c = ales && ales.tinta.fel === 'cheama' ? ales.tinta.chemat : salt ? null : chematul(p, T, cheama);
    if (c) return cereProcesul(loc, C, c, T.activitate, T.id);
    const urmatoarea = (salt && salt.activitate) || sir[i + 1] || null;
    if (urmatoarea) {
      // după un salt, și tot drumul de după el, taskul are cheia lui (al doilea drum printr-o activitate)
      const k = salt || inBucla(T) ? `${cheie(C.id, urmatoarea)}~${T.id}` : cheie(C.id, urmatoarea);
      const existent = taskulCheii(loc, k);
      if (existent || !deschis) {
        if (existent && deschis) tineMinte(loc, C, existent);
        return { urmator: existent, cazInchis: !existent && C.stare === 'inchis' };
      }
      // fișierul activității următoare lipsește: ca la o activitate scoasă, cazul rămâne deschis
      let urm;
      try { urm = model.activitate(loc, p.id, urmatoarea); } catch { return ramaneDeschis(urmatoarea, p); }
      const U = taskulActivitatii(loc, C, p, urm, T, a, k);
      tineMinte(loc, C, U);
      return { urmator: U, cazInchis: false };
    }
    // ultima activitate: cazul se închide doar dacă nu mai are niciun task deschis (§8, punctul 6); altfel îl închide
    // ultimul dintre ele
    // (diagrama, 17 nov.: la sfârșitul cu rezultat al procesului, cu trimiterea lui, când o are)
    const sr = sfarsitulRezultat(p);
    if (deschis && !deschiseInCaz(loc, C, T.id).length) return laSfarsit(loc, C, { rezultat: rezultatulTaskului(loc, C, T), sfarsit: sr && sr.id, trimite: sr && sr.proces });
    const reluat = !deschis && C.stare === 'inchis' && sr && C.sfarsit === sr.id;
    return { urmator: null, cazInchis: C.stare === 'inchis', trimite: reluat ? sr.proces : null, caz: C };
  });
}

// ---------- Închiderea și anularea de către om ----------

// Omul închide cazul înainte de capăt (după un task nereușit, de exemplu), cu rezultatul lui. Taskurile rămase
// deschise nu se ating: le vede în `caz.js arata`.
function inchide(loc, id, { rezultat } = {}, A) {
  actor(A);
  if (!text(rezultat)) throw eroare('validare', 'Spune cu ce rezultat se închide cazul.');
  const inchis = subLacat(lacatul(loc), () => {
    const C = gaseste(loc, id);
    if (C.stare === 'inchis') return C; // aceeași închidere, reluată
    if (C.stare !== 'deschis') throw eroare('validare', `Cazul ${id} e anulat.`);
    return scrie(loc, Object.assign(C, { stare: 'inchis', inchis_la: moment(), rezultat: text(rezultat) }));
  });
  if (inchis.chemat_din) intoarce(loc, inchis.id, A);
  return inchis;
}

// Anularea cere explicație; taskurile deschise ale cazului se anulează cu aceeași explicație. Reluată, anulează ce a
// mai rămas deschis.
function anuleaza(loc, id, { explicatie } = {}, A) {
  const a = actor(A);
  if (!text(explicatie)) throw eroare('validare', 'Spune de ce: anularea unui caz cere explicație.');
  const anulat = subLacat(lacatul(loc), () => {
    const C = gaseste(loc, id);
    if (C.stare === 'inchis') throw eroare('validare', `Cazul ${id} e deja închis.`);
    if (C.stare === 'deschis') scrie(loc, Object.assign(C, { stare: 'anulat', inchis_la: moment(), rezultat: text(explicatie) }));
    for (const T of taskuri.toate(loc).filter((x) => x.caz === id && TASK_DESCHIS.includes(x.stare))) {
      taskuri.incheie(loc, T.id, { versiune: T.versiune, rezultat: 'anulata', explicatie: text(explicatie) }, a);
    }
    return C;
  });
  if (anulat.chemat_din) intoarce(loc, anulat.id, a);
  return anulat;
}

module.exports = { deschide, dupaInchidere, tineMinteTaskul, verificaSubprocese, verificaIesirea, verificaChemarea, hotarareaTaskului, asteptata, inchide, anuleaza, raspundeInAfara, faraStafeta, toate, gaseste, ilizibile, cheie, deStafeta, ORDINE, STARI, RASPUNSURI_IN_AFARA };
