'use strict';
// Contractul dintre program și orice interfață (§13; arhitectura pe metodologie, §8): instantaneul unui loc, în forma
// din `contract/founderos.d.ts`, și lista fixă de operații prin care o interfață scrie. Interfața nu scrie fișiere:
// operațiile de aici cheamă aceleași funcții din `nucleu/` pe care le cheamă sesiunea din chat prin `task.js`,
// `caz.js`, `proiect.js` și `jurnal.js`.
// Din contractul Punții v1 (`punte/contract/`) vin regulile, nu ierarhia: cheile fără diacritice, textele de afișat
// gata scrise, versiunea contractului, verificarea versiunii elementului la scriere, erorile cu cod și, la conflict,
// starea de acum a elementului. Ierarhia v1 (fișe, instruiri, recrutări, aspect) nu se preia: aici e un singur fel
// de element, pentru toate nivelurile metodologiei, legat de părintele lui printr-o trimitere.

const fs = require('fs');
const path = require('path');
const antet = require('./antet');
const model = require('./model');
const taskuri = require('./taskuri');
const proiecte = require('./proiecte');
const jurnal = require('./jurnal');
const inlocuiri = require('./inlocuiri');
const setari = require('./setari');
const { citesteRoluri } = require('./harta');
const agentul = require('./agentul');
const memoriaAgentului = require('./memoria-agentului');
const obiecte = require('./obiecte');
const { nivelul } = require('./nivel');
const { omulDeAici } = require('./om');
const { ID, cale, dateLoc, citesteYaml, felulLocului, locPersonal } = require('./structura');
const forma = require('../contract/verifica');

// Cazurile se cer abia când e nevoie de ele, ca în `task.js`.
const cazuri = () => require('./cazuri');

const VERSIUNE = forma.VERSIUNE;
const ACTOR = /^(om|rol|asistent):[a-z0-9][a-z0-9-]{0,63}$/;
const TASK_DESCHIS = forma.STARI_TASK_DESCHISE;
const RANG = { urgenta: 0, ridicata: 1, normala: 2 };
const ZI = 86400000;
const ZILE_INCHISE = 30;
// Procesul somnului locului (al programului, `grup: founderos`): rulările lui nu sunt ale niciunui agent.
const SOMN = require('./consolidare').ID;
// Numele din contract ale câmpurilor care pe disc se scriu altfel.
const PE_DISC = { conditiiFinalizare: 'conditii_finalizare', criteriiAcceptare: 'criterii_acceptare', deCe: 'de_ce' };

const k = (tip, id) => `${tip}:${id}`;
const eHarta = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const sir = (v) => (v === null || v === undefined || String(v).trim() === '' ? null : String(v));
const lista = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]).filter((x) => x != null && x !== '').map(String);
const actorSau = (v) => (ACTOR.test(String(v)) ? String(v) : null);
const moment = (d = new Date()) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
const eroare = (cod, mesaj, camp) => Object.assign(new Error(mesaj), { cod, camp });
const faraDiacritice = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Titlul unei observații: începutul textului ei, pe un rând.
function inceputul(text, max = 80) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}
// Titlul unei observații: subiectul, dacă e scris pentru oameni; unul scris ca nume de fișier (litere mici legate cu
// cratimă), începutul textului; fără text, subiectul cu spații.
const CA_FISIER = /^[a-z0-9]+(?:-[a-z0-9]+)+$/;
function titluObservatie(o) {
  const s = String(o.subiect || '').trim();
  if (s && !CA_FISIER.test(s)) return s;
  const t = inceputul(o.text);
  if (t) return t;
  const x = (s || o.id).replace(/-/g, ' ');
  return x.charAt(0).toUpperCase() + x.slice(1);
}

// Când s-a scris ultima dată un fișier cu antet (un livrabil închis nu are altă dată a închiderii).
function ultimaScriere(loc, rel) {
  try { const { date } = antet.citeste(loc, rel); return sir(date.modificat_la) || sir(date.creat_la); } catch { return null; }
}

function membrii(loc) {
  const m = citesteYaml(path.join(loc, 'membri.yaml')).membri;
  return (Array.isArray(m) ? m : []).filter((x) => eHarta(x) && x.id != null).map((x) => ({ id: String(x.id), nume: sir(x.nume) || String(x.id), nivel: sir(x.nivel) || 'standard' }));
}

// ---------- Elementele ----------

// Toate elementele locului, în ordinea de afișat (frații apar în ordinea în care se arată), cu momentul închiderii
// celor închise și, la cerere, cu ce nu s-a putut citi. Un părinte care nu există nu se inventează: elementul urcă la
// organizație (procesul, proiectul) sau rămâne fără părinte (cazul, taskul), iar lipsa apare la erori.
// 1.2: fișierele din folderul cazului (`operational/cazuri/<an>/<id>/`), cu textul celor mici; restul doar numit.
const TEXT_CAZ = /\.(md|txt|csv|json|ya?ml)$/i;
const TEXT_MAX = 64 * 1024;
function fisiereCaz(loc, rel) {
  if (!rel) return [];
  const dir = path.join(loc, rel.replace(/\.md$/, ''));
  const out = [];
  const umbla = (d) => {
    let intrari = [];
    try { intrari = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of intrari.sort((a, b) => a.name.localeCompare(b.name))) {
      const abs = path.join(d, e.name);
      if (e.isDirectory()) { umbla(abs); continue; }
      const marime = fs.statSync(abs).size;
      let text = null;
      if (TEXT_CAZ.test(e.name) && marime <= TEXT_MAX) { try { text = fs.readFileSync(abs, 'utf8'); } catch { text = null; } }
      out.push({ cale: path.relative(loc, abs).split(path.sep).join('/'), nume: e.name, marime, text });
    }
  };
  umbla(dir);
  return out;
}

// 1.2: rulările autonome ale agenților, din `memorie/rulari/`, cele mai noi întâi, cu rolul activității rulate.
function rularile(loc, elemente, { tot, prag }) {
  let randuri = [];
  try { randuri = require('./ceas').randuri(loc); } catch { return []; }
  const pe = new Map(elemente.map((e) => [e.cheie, e]));
  const rolul = (proces, activitate) => {
    // somnul e al locului, niciodată al unui rol (24 nov.): rulările lui nu stau la niciun agent și nu intră în costul
    // lui, nici într-un loc vechi, cu rolul rămas pe activitate
    const p = pe.get(k('proces', proces));
    if (proces === SOMN && p && p.campuri.grup === 'founderos') return null;
    const a = activitate ? pe.get(k('activitate', `${proces}/${activitate}`))
      : elemente.find((e) => e.tip === 'activitate' && e.id.startsWith(`${proces}/`) && e.campuri.felDeLucru === 'autonom');
    return a ? a.campuri.rol : null;
  };
  return randuri.filter((x) => tot || Date.parse(x.inceput) >= prag).reverse().map((x) => {
    const [proces, activitate = null] = x.id.split('/');
    const t = /(t-\d{8}-[a-z0-9]{8})\.md$/.exec(String(x.task || ''));
    return { la: moment(new Date(x.inceput)), proces, activitate, rol: rolul(proces, activitate), rezultat: x.rezultat, task: t ? k('task', t[1]) : null, cost: Number.isFinite(x.cost) ? x.cost : null, rezumat: x.rezumat || null };
  });
}

function citesteTot(loc, cuErori, doarModel = false, acum = new Date()) {
  const E = [];
  const pe = new Map();
  const inchise = new Map();
  const erori = [];
  // 1.3: rândurile de înlocuire (pachetul 22), cu textul gata scris pentru cel înlocuit
  const numeOm = new Map(membrii(loc).map((m) => [`om:${m.id}`, m.nume]));
  const cuText = (l) => (l || []).map((x) => ({ ...x, text: inlocuiri.text(x, (r) => numeOm.get(r) || String(r).replace(/^[a-z]+:/, '')) }));
  const dinAntet = (rel) => { try { return cuText(inlocuiri.dinAntet(antet.citeste(loc, rel).date.inlocuiri)); } catch { return []; } };
  const pune = (tip, id, titlu, parinte, rest = {}, inchisLa) => {
    const e = { tip, cheie: k(tip, id), id, titlu: String(titlu), parinte, stare: null, responsabil: null, divizie: null, versiune: null, cale: null, campuri: {}, ...rest };
    if (pe.has(e.cheie)) return e.cheie; // același id scris de două ori în model: primul rămâne
    E.push(e);
    pe.set(e.cheie, e);
    if (inchisLa !== undefined) inchise.set(e.cheie, inchisLa);
    return e.cheie;
  };
  const daca = (tip, id) => (id != null && pe.has(k(tip, id)) ? k(tip, id) : null);
  const responsabiliDeRol = [];

  const dl = dateLoc(loc);
  const idLoc = sir(dl.id) || path.basename(path.resolve(loc));
  // 1.19: promisiunea de valoare și golurile organizației se pun după obiecte, mai jos
  // 1.21: la organizație, responsabilul scris în `loc.yaml` (sau null; cel socotit e în `memorieOrganizatie`)
  const org = pune('organizatie', idLoc, sir(dl.nume) || idLoc, null, { responsabil: actorSau(model.responsabilOrganizatie(loc)), campuri: { fel: felulLocului(loc), limba: sir(dl.limba) || 'ro', promisiune: null, goluri: [] } });

  for (const d of model.divizii(loc)) {
    pune('divizie', d.id, d.titlu, org, { responsabil: actorSau(d.responsabil) || (ID.test(String(d.responsabil)) ? `om:${d.responsabil}` : null), cale: d.cale });
  }
  const divizia = (id) => (daca('divizie', id) ? id : null);

  // --- Sistemul Operațional ---
  // 1.21: responsabilul scris al macroprocesului și al procesului (`om:<id>` sau `rol:<id>`), sau null: de el urcă cel
  // mai apropiat responsabil (§7); pagina omului în organizație spune de ce răspunde fiecare
  // 1.23 (13 dec., fluxul de valoare): `flux`, ordinea scrisă a proceselor, cu obiectele predate și nepotrivirile,
  // socotite de program (`flux.js`); se pune mai jos, după activități și obiecte; null fără listă
  for (const m of model.macroprocese(loc)) pune('macroproces', m.id, m.titlu, org, { responsabil: actorSau(m.responsabil), cale: m.cale, campuri: { cod: m.cod, scop: m.scop, flux: null } });
  const procese = model.procese(loc);
  const sisteme = model.sistemeDeLucru(loc);
  // Cazurile și taskurile, citite o dată, înaintea proceselor (1.26: golurile din cazuri și numărul cazurilor procesului).
  // `doarModel` (propunerea, „cum a fost”): doar procesele și rolurile, fără execuție și fără creștere
  let toateCazurile = [];
  let cazuriStricate = [];
  if (!doarModel) {
    try {
      toateCazurile = cazuri().toate(loc);
      if (cuErori && typeof cazuri().ilizibile === 'function') cazuriStricate = cazuri().ilizibile(loc);
    } catch (e) { erori.push({ cale: cale.cazuri(), mesaj: e.message }); }
  }
  // 1.17: taskurile, citite o dată: și pentru „Mă răzgândesc” al unui proiect pregătit, pornit
  const toateTaskurile = doarModel ? [] : taskuri.toate(loc);
  const executie = doarModel ? false : { cazuri: toateCazurile, taskuri: toateTaskurile, acum };
  // 1.26: cazurile care au măcar un task al unei activități; celelalte sunt fără ștafetă
  const cuStafeta = new Set(toateTaskurile.filter((t) => t.caz && t.activitate).map((t) => t.caz));
  for (const p of procese) {
    const d = p.declansator;
    const s = model.sistemulProcesului(loc, p, sisteme);
    // un proces despre founderOS nu stă sub un macroproces al organizației, ci la organizație, cu grupul lui (1.4)
    pune('proces', p.id, p.titlu, (p.grup !== 'founderos' && daca('macroproces', p.macroproces)) || org, {
      stare: p.stare, responsabil: actorSau(p.responsabil), divizie: divizia(p.divizie), cale: p.cale,
      campuri: {
        rezultat: p.rezultat,
        // 1.8: `cand`, ora ca fereastră, pe limba omului („în fiecare dimineață, între 7 și 9”; §19, 66)
        declansator: { fel: d.fel, text: model.declansatorText(d), cand: agentul.cand(d), cadenta: d.cadenta, fereastra: d.fereastra, ore: d.ore || null, ziua: model.ziua(d.ziua), deLa: d.de_la, subiectContine: d.subiect_contine, verificaLa: d.verifica_la, casuta: d.casuta },
        gazda: p.gazda,
        // 1.4: unde se lucrează cazurile; numărul celor deschise se știe doar în baza (la alt sistem îl citește legătura, tranșa B)
        sistemDeLucru: { id: s.id, nume: s.nume, adresa: s.adresa }, grup: model.GRUPURI.includes(p.grup) ? p.grup : null,
        cazuriDeschise: s.id === model.BAZA ? 0 : null,
        // 1.26: cazurile procesului din founderOS, din toate (și cele închise demult), deschise și închise
        cazuri: { deschise: toateCazurile.filter((C) => C.proces === p.id && C.stare === 'deschis').length, inchise: toateCazurile.filter((C) => C.proces === p.id && C.stare === 'inchis').length },
        // 1.5 (diagrama): se completează mai jos, după ce se știu toate procesele și activitățile
        dinAfara: p.dinAfara.filter((x) => x.id).map((x) => ({ id: x.id, titlu: x.titlu })), sfarsituri: [], faze: [], goluri: [],
        // 1.29 (granița cu cei din afară): prin ce poate porni, fiecare cu cel care pornește (un rol sau cineva din afară)
        declansatoare: p.declansatoare.filter((x) => x.id).map((x) => ({ id: x.id, titlu: x.titlu, cine: x.cine, dinAfara: !!x.cine && p.dinAfara.some((y) => y.id === x.cine) })),
        // 1.30 (procesul chemat, cu întoarcere): se completează mai jos, după ce se știu toate procesele
        proceseChemate: [],
        // 1.27: ordinea benzilor rolurilor pe diagramă (id-uri de roluri), scrisă la prima schimbare cu mouse-ul; poate fi goală
        benzi: p.benzi,
        // 1.8: la un proces cu declanșator automat, rezultatul ultimului caz și, în locul personal, ziua rulării
        // următoare; se completează mai jos, după cazuri și taskuri
        ultimulRezultat: null, urmatoareaRulare: null,
      },
    });
  }
  // 1.19: obiectele organizației, citite o dată; o trimitere a unei activități se arată cu numele lor
  const L = obiecte.obiecte(loc);
  const inStare = (r) => { const x = obiecte.rezolva(L, r); return { obiect: x.obiect || x.scris, cheie: x.obiect ? k('obiect', x.obiect) : null, stare: x.stare || x.stareScrisa, text: x.text }; };
  // 1.29: ce pleacă la cineva din afară, de la o activitate sau de pe ieșirea unei decizii; `ce` e textul de arătat
  const trimiterea = (t) => (t ? { cui: t.cui, ce: t.ce || (t.obiect ? inStare(t).text : null), obiect: t.obiect ? inStare(t) : null } : null);
  // Activitățile principale, în ordinea procesului; un subproces vine după activitatea lui `dupa`, cu activitățile lui.
  const cuActivitati = [];
  for (const p of procese) {
    const pk = k('proces', p.id);
    const dv = divizia(p.divizie);
    const act = model.activitati(loc, p);
    cuActivitati.push({ p, activ: act });
    const afara = new Set(p.dinAfara.map((x) => x.id));
    // 1.5: decizia, cu fiecare ieșire spunând unde duce (cheia subprocesului sau a procesului, id-ul sfârșitului)
    const decizia = (d) => (!d ? null : {
      // 1.19: criteriul după care se alege (metodologia 1.4, §3), sau null
      intrebare: d.intrebare, ia: d.ia, iaDinAfara: !!d.ia && afara.has(d.ia), criteriu: d.criteriu,
      iesiri: d.iesiri.map((e) => ({
        eticheta: e.eticheta || '', duce: e.duce.fel,
        subproces: e.duce.fel === 'subproces' ? daca('subproces', `${p.id}/${e.duce.id}`) || (p.subprocese.some((s) => s.id === e.duce.id) ? k('subproces', `${p.id}/${e.duce.id}`) : null) : null,
        sfarsit: e.duce.fel === 'sfarsit' && p.sfarsituri.some((s) => s.id === e.duce.id) ? e.duce.id : null,
        proces: e.duce.fel === 'proces' ? daca('proces', e.duce.id) : null,
        // 1.28 (decizie după decizie): ieșirea care duce la altă decizie o are în ea, întreagă
        decizie: e.duce.fel === 'decizie' ? decizia(e.decizie) : null,
        // 1.30: ieșirea care cheamă un proces, cu id-ul din `proceseChemate`
        cheama: e.duce.fel === 'cheama' && p.chemate.some((c) => c.id === e.duce.id) ? e.duce.id : null,
        // 1.29: gestul mic al ieșirii, ce se trimite și cui
        trimite: trimiterea(e.trimite),
      })),
    });
    // somnul locului n-are rol (24 nov.): nici într-un loc vechi, cu rolul rămas pe activitate până la aducerea la zi
    const alSomnului = p.id === SOMN && p.grup === 'founderos';
    const activitatea = (a, parinte) => pune('activitate', `${p.id}/${a.id}`, a.titlu, parinte, {
      responsabil: !alSomnului && a.rol && ID.test(a.rol) ? `rol:${a.rol}` : null, divizie: dv, cale: a.cale,
      campuri: {
        rol: alSomnului ? null : a.rol, felDeLucru: a.felDeLucru, intrare: a.intrare, rezultat: a.rezultat, pasi: a.pasi, procedura: a.procedura, unelte: a.unelte, citesteDinAfara: a.citesteDinAfara, termenZile: a.termenZile,
        asteapta: a.asteapta, decizie: decizia(a.decizie), pasiProcedurii: a.pasiProcedurii,
        // 1.19 (metodologia 1.4, §3a): obiectele pe care le primește și le predă, în stările lor, și criteriul de predare
        intrari: a.intrari.map(inStare), rezultate: a.rezultate.map(inStare), criteriuPredare: a.criteriuPredare,
        // 1.29: ce primește cineva din afară de la ea
        trimite: trimiterea(a.trimite),
      },
    });
    const subprocesul = (s) => {
      if (daca('subproces', `${p.id}/${s.id}`)) return;
      // titlul e cel scris în proces (`titlu`, 17 nov.); fără el, id-ul, ca până acum
      const sk = pune('subproces', `${p.id}/${s.id}`, s.titlu || s.id, pk, { divizie: dv, campuri: { cand: s.cand, dupa: daca('activitate', `${p.id}/${s.dupa}`), apoi: s.apoi ? daca('activitate', `${p.id}/${s.apoi}`) : null, sfarsit: s.sfarsit && p.sfarsituri.some((x) => x.id === s.sfarsit) ? s.sfarsit : null, rezultat: s.rezultat, eticheta: s.eticheta } });
      // 1.5: responsabilul subprocesului e un rol; se pune după ce se citesc rolurile, dacă rolul e al locului
      if (s.responsabil && ID.test(s.responsabil)) responsabiliDeRol.push([sk, s.responsabil]);
      for (const a of act.filter((x) => x.subproces === s.id)) activitatea(a, sk);
    };
    const sub = p.subprocese.filter((s) => s.id && ID.test(s.id));
    for (const a of act.filter((x) => !x.subproces)) {
      activitatea(a, pk);
      // 1.5: un subproces la care duce decizia activității stă tot după ea (ieșirea îi ține locul lui `dupa`)
      const dinDecizie = model.iesiriFinale(a.decizie).filter((e) => e.duce.fel === 'subproces').map((e) => e.duce.id);
      sub.filter((s) => s.dupa === a.id || (!s.dupa && dinDecizie.includes(s.id))).forEach(subprocesul);
    }
    sub.forEach(subprocesul);
    // 1.5: sfârșiturile, fazele și golurile procesului
    const c = pe.get(pk).campuri;
    c.sfarsituri = p.sfarsituri.filter((s) => s.id).map((s) => ({ id: s.id, titlu: s.titlu, fel: model.FELURI_SFARSIT.includes(s.fel) ? s.fel : 'fara-rezultat', proces: s.proces ? daca('proces', s.proces) : null }));
    c.proceseChemate = p.chemate.filter((x) => x.id && x.proces).map((x) => {
      const q = procese.find((y) => y.id === x.proces);
      const s = q && q.sistemDeLucru !== model.BAZA ? model.sistemulProcesului(loc, q, sisteme) : null;
      return {
        id: x.id, proces: daca('proces', x.proces), titlu: q ? q.titlu : x.proces, responsabil: q ? actorSau(q.responsabil) : null, sistem: s ? { id: s.id, nume: s.nume, adresa: s.adresa } : null,
        dupa: x.dupa ? daca('activitate', `${p.id}/${x.dupa}`) : null, cand: x.cand, eticheta: x.eticheta,
        apoi: x.apoi ? daca('activitate', `${p.id}/${x.apoi}`) : null, sfarsit: x.sfarsit && p.sfarsituri.some((y) => y.id === x.sfarsit) ? x.sfarsit : null, trimite: trimiterea(x.trimite),
      };
    });
    c.faze = p.faze.filter((f) => f.id).map((f) => ({ id: f.id, titlu: f.titlu, activitati: f.activitati.map((a) => daca('activitate', `${p.id}/${a}`)).filter(Boolean) }));
    c.goluri = model.goluri(loc, p, act, executie).map((g) => ({ grav: g.grav, element: g.element, parte: g.parte, intrebare: g.intrebare }));
  }
  // 1.19 (metodologia 1.4, §3a): obiectele, la organizație, cu responsabilul socotit (al procesului care îl face, altfel
  // al organizației) și activitățile care le fac și le primesc; apoi promisiunea de valoare și golurile organizației
  const F = obiecte.folosiri(loc, L);
  const laActivitate = (x) => ({ activitate: k('activitate', `${x.proces}/${x.activitate}`), stare: x.stare });
  for (const o of L) {
    const f = F.get(o.id);
    let r = null;
    try { r = obiecte.responsabil(loc, o.id).om; } catch { r = null; }
    pune('obiect', o.id, o.titlu, org, {
      responsabil: r ? `om:${r}` : null, cale: o.cale,
      campuri: { alteNume: o.alteNume, text: o.text, stari: o.stari.filter((s) => s.id).map((s) => ({ id: s.id, titlu: s.titlu || s.id, criteriu: s.criteriu })), unde: o.unde, repere: o.repere, fac: f.fac.map(laActivitate), primesc: f.primesc.map(laActivitate) },
    });
  }
  {
    const c = pe.get(org).campuri;
    // un fișier care nu se poate citi îl spune verificarea modelului, la `erori`
    const p = obiecte.promisiune(loc);
    // de promisiune răspunde responsabilul organizației (metodologia 1.4, §3): cel scris în ea, altfel cel socotit
    const rOrg = () => { try { const om = require('./responsabil').cine(loc, 'organizatie').seOcupa.om; return om ? `om:${om}` : null; } catch { return null; } };
    c.promisiune = p ? { promisiunea: p.promisiunea, responsabil: actorSau(p.responsabil) || rOrg(), revizuire: p.revizuire, profiluri: p.profiluri, text: p.text, cale: p.cale } : null;
    c.goluri = obiecte.goluriOrganizatie(loc, { L, fol: F }).map((g) => ({ grav: g.grav, element: g.element, parte: g.parte, intrebare: g.intrebare }));
  }
  // 1.23: fluxul fiecărui macroproces cu listă (`procese:`), socotit de program; interfața nu deduce nimic
  for (const [id, f] of require('./flux').fluxurile(loc, { toate: cuActivitati, L })) {
    const mk = daca('macroproces', id);
    if (!mk) continue;
    const pk = (x) => k('proces', x);
    pe.get(mk).campuri.flux = {
      procese: f.procese.map(pk), deoparte: f.deoparte.map(pk),
      predari: f.predari.map((x) => ({ de: pk(x.de), la: pk(x.la), obiect: x.obiect, titlu: String(x.titlu) })),
      nepotriviri: f.nepotriviri.map((n) => ({ proces: n.proces ? pk(n.proces) : null, fel: n.fel, text: n.text })),
    };
  }
  const continuare = (id) => {
    const p = sir(id) ? procese.find((x) => x.id === String(id)) : null;
    if (!sir(id)) return null;
    const s = p ? model.sistemulProcesului(loc, p, sisteme) : null;
    return { proces: daca('proces', id), titlu: p ? p.titlu : String(id), sistem: s ? s.nume : null, adresa: s ? s.adresa : null };
  };
  // 1.30: procesele chemate de un caz; la cel încheiat fără rezultat, cât hotărârea e deschisă, întrebarea și ieșirile ei
  const chematele = (C) => (C.chemate || []).map((x) => {
    const T = x.task ? toateTaskurile.find((t) => t.id === x.task) : null;
    const h = T && !['incheiata', 'anulata'].includes(T.stare) ? cazuri().hotarareaTaskului(loc, T, C) : null;
    const u = continuare(x.proces);
    return { id: x.id, proces: x.proces, titlu: u.titlu, caz: x.caz, stare: x.stare, task: T ? k('task', T.id) : null, continua: x.caz ? null : u, hotarare: h ? { intrebare: h.intrebare, iesiri: h.iesiri.map((e) => e.eticheta) } : null };
  });
  // cele mai noi întâi
  for (const C of [...toateCazurile].sort((a, b) => String(b.deschis_la).localeCompare(String(a.deschis_la)) || a.id.localeCompare(b.id))) {
    const pk = daca('proces', C.proces);
    pune('caz', C.id, C.titlu, pk, {
      stare: C.stare, divizie: pk ? pe.get(pk).divizie : null, cale: C.cale,
      campuri: {
        // 1.29: `pornitPrin`, declanșatorul ales la deschidere (id-ul lui din proces), sau null
        proces: C.proces, declansator: C.declansator, pornitPrin: sir(C.pornit_prin), deschisDe: String(C.deschis_de), deschisLa: String(C.deschis_la), inchisLa: sir(C.inchis_la), rezultat: sir(C.rezultat),
        subprocese: lista(C.subprocese), taskuri: [], context: String(C.context || ''), fisiere: fisiereCaz(loc, C.cale),
        // 1.5: sfârșitul la care a ajuns cazul, cazul în care a fost trimis și cel din care vine
        sfarsit: sir(C.sfarsit), trimisIn: sir(C.trimis_in), dinCaz: sir(C.din_caz),
        // 1.30: procesele chemate de el, cu starea fiecăruia, și cazul care l-a chemat pe acesta
        chemate: chematele(C), chematDin: sir(C.chemat_din),
        // 1.6 (34a): procesul din alt sistem de lucru în care continuă cazul închis, cu unde se lucrează acum
        continuaIn: continuare(C.continua_in),
        // 1.26: lucrat în afara sistemului echipei (cu numele sistemului, gata de arătat) și răspunsul responsabilului
        // procesului; sfârșitul ales la o decizie, care așteaptă celelalte taskuri; fără ștafetă (niciun task al unei activități)
        inAfara: C.in_afara ? { ...C.in_afara, sistem: String(C.in_afara.sistem || ''), nume: (sisteme[C.in_afara.sistem] || {}).nume || String(C.in_afara.sistem || '') } : null,
        sfarsitAles: C.sfarsit_ales ? { id: C.sfarsit_ales.id, rezultat: C.sfarsit_ales.rezultat, trimite: C.sfarsit_ales.trimite } : null,
        faraStafeta: !cuStafeta.has(C.id),
      },
    }, C.stare === 'deschis' ? undefined : sir(C.inchis_la));
    if (pk && C.stare === 'deschis' && pe.get(pk).campuri.cazuriDeschise !== null) pe.get(pk).campuri.cazuriDeschise++;
  }

  // --- Sistemul de Creștere ---
  // 1.15: starea și responsabilul strategiei, ca la proiect; elementele ei din metodologia 1.3, §7, în câmpuri
  for (const s of doarModel ? [] : model.strategii(loc)) {
    pune('strategie', s.id, s.titlu, org, {
      stare: s.stare, responsabil: actorSau(s.responsabil), versiune: s.versiune, cale: s.cale,
      campuri: { descriere: s.descriere, directia: s.directia, deCe: s.deCe, obiectiv: s.obiectiv, masura: s.masura, tinta: s.tinta, orizont: s.orizont, revizuire: s.revizuire },
    });
  }
  const pregatite = () => require('./pregatite');
  const inchiderePropuse = new Map();
  for (const p of doarModel ? [] : model.proiecte(loc)) {
    const dv = divizia(p.divizie);
    const livrabile = model.livrabile(loc, p.id);
    // 1.17 (lucrul pregătit, raportul 105, §4.2): termenul promis; cine l-a pregătit, din ce și vorbele omului; „Nu
    // acum” (`revine`), „Nu e cazul” (`lasat`), dacă „Mă răzgândesc” mai merge și alegerile omului, în forma comună
    const titluri = new Map([[k('proiect', p.id), p.titlu], ...livrabile.map((l) => [k('livrabil', `${p.id}/${l.id}`), l.titlu])]);
    const tp = p.pregatit ? toateTaskurile.filter((t) => t.proiect === p.id) : [];
    for (const t of tp) titluri.set(k('task', t.id), t.titlu);
    const pk = pune('proiect', p.id, p.titlu, daca('strategie', p.strategie) || org, {
      stare: p.stare, responsabil: actorSau(p.responsabil), divizie: dv, versiune: p.versiune, cale: p.cale,
      campuri: {
        obiectiv: p.obiectiv, inceput: p.inceput, conditiiFinalizare: p.conditii, inchisLa: p.inchisLa, decizie: p.decizie, inlocuiri: dinAntet(p.cale),
        termen: p.termen, pregatit: p.pregatit ? { de: p.pregatit.de, la: p.pregatit.la || '', din: p.pregatit.din } : null, din: p.pregatit ? p.din : null,
        revine: p.revine, lasat: p.lasat ? { alegere: p.lasat.alegere, la: p.lasat.la || '', motiv: p.lasat.motiv, pana: null } : null,
        razgandire: require('./proiecte').poateRazgandi(p, livrabile, tp), alegeri: p.pregatit ? pregatite().alegeri('proiect-pregatit', { alegeri: p.alegeri, titluri }) : [],
      },
    }, model.STARI_PROIECT_DESCHISE.includes(p.stare) ? undefined : p.inchisLa);
    // 1.17: o parte propusă e deschisă cât proiectul e deschis; într-un proiect închis, se închide odată cu el
    const inchisaLa = (stare, deschise, altfel) => (stare === 'propus' ? (model.STARI_PROIECT_DESCHISE.includes(p.stare) ? undefined : p.inchisLa) : deschise.includes(stare) ? undefined : altfel());
    // etapele proiectului, în ordinea lui; apoi cele numite doar de un livrabil (un proiect fără lista etapelor le primește pe toate)
    // 1.4: etapa are titlul ei, când e scris (`{ id, titlu }`); altfel id-ul
    for (const e of [...p.etape, ...livrabile.map((l) => l.etapa)].filter((e) => e && ID.test(e))) pune('etapa', `${p.id}/${e}`, (p.titluriEtape || {})[e] || e, pk, { divizie: dv });
    // livrabilele unei etape: întâi termenul cel mai apropiat
    const inOrdine = (a, b) => String(a.termen || '9999').localeCompare(String(b.termen || '9999')) || a.id.localeCompare(b.id);
    for (const l of [...livrabile].sort(inOrdine)) {
      pune('livrabil', `${p.id}/${l.id}`, l.titlu, daca('etapa', `${p.id}/${l.etapa}`) || pk, {
        stare: l.stare, responsabil: actorSau(l.responsabil), divizie: dv, versiune: l.versiune, cale: l.cale,
        campuri: { termen: l.termen, criteriiAcceptare: l.criterii, pasi: l.pasi, text: l.text, inlocuiri: dinAntet(l.cale) },
      }, inchisaLa(l.stare, model.STARI_LIVRABIL_DESCHISE, () => ultimaScriere(loc, l.cale)));
    }
    inchiderePropuse.set(p.id, model.STARI_PROIECT_DESCHISE.includes(p.stare) ? undefined : p.inchisLa);
  }

  // --- Taskurile, comune celor două sisteme: în caz, în livrabil (ori direct în proiect) sau fără părinte ---
  // În ordinea în care au apărut; două taskuri ale unui caz născute în aceeași secundă stau ca în lista cazului.
  const inCaz = new Map(toateCazurile.flatMap((C) => lista(C.taskuri).map((id, i) => [id, i])));
  const loc_ = (S) => (inCaz.has(S.id) ? inCaz.get(S.id) : Infinity);
  for (const S of toateTaskurile.sort((a, b) => String(a.creataLa).localeCompare(String(b.creataLa)) || loc_(a) - loc_(b) || a.id.localeCompare(b.id))) {
    // 1.26: `mutat_in` (pe disc doar la un task mutat) se dă ca `mutatIn`, null altfel
    const { id, tip, titlu, stare, responsabil, versiune, cale: rel, mutat_in: mutatIn = null, ...rest0 } = S;
    const rest = { ...rest0, mutatIn: mutatIn ? { loc: String(mutatIn.loc), task: String(mutatIn.task) } : null };
    const parinte = daca('caz', S.caz) || (S.proiect ? daca('livrabil', `${S.proiect}/${S.livrabil}`) || daca('proiect', S.proiect) : null);
    pune(tip, id, titlu, parinte, {
      stare, responsabil: actorSau(responsabil), divizie: parinte ? pe.get(parinte).divizie : null, versiune, cale: rel,
      // felul de lucru nu e un câmp al taskului: se vede din responsabil (§8)
      campuri: { ...rest, felDeLucru: /^rol:/.test(String(responsabil)) ? 'autonom' : 'om', inlocuiri: cuText(inlocuiri.dinTask(S.istoric)) },
      // un task din coș (adus din v1) intră doar când se cere tot
    // 1.17: un task propus e deschis cât proiectul lui e deschis
    }, S.cos ? '1970-01-01T00:00:00Z' : stare === 'propus' ? inchiderePropuse.get(S.proiect) : TASK_DESCHIS.includes(stare) ? undefined : sir(S.actualizata));
  }

  // --- Jurnalul Operațional: cele mai noi întâi ---
  // 1.13 (memoria organizației §4, §9): cine se ocupă de o observație deschisă (cel mai apropiat responsabil, socotit
  // din `despre`, cu oamenii lui), o dată pe `despre`
  const seOcupa = new Map();
  const seOcupaDe = (despre) => {
    const k0 = despre || '';
    if (!seOcupa.has(k0)) { try { seOcupa.set(k0, require('./responsabil').cine(loc, despre).seOcupa.oameni.map((x) => `om:${x}`)); } catch { seOcupa.set(k0, []); } }
    return seOcupa.get(k0);
  };
  for (const o of (doarModel ? [] : jurnal.lista(loc)).sort((a, b) => String(b.la).localeCompare(String(a.la)) || b.id.localeCompare(a.id))) {
    // titlul e subiectul, când a fost dat (raportul 30a: se arăta începutul textului); altfel începutul textului. Un
    // subiect scris ca nume de fișier („activitatea-mea-arata-…”, Liviu, 26 nov.) nu e titlu: se ia textul
    pune('observatie', o.id, titluObservatie(o), null, {
      stare: o.stare, versiune: o.versiune, cale: o.cale,
      campuri: {
        subiect: o.subiect || null, de: o.de, despre: o.despre, fel: o.fel, urmare: o.urmare, legatura: o.legatura, la: o.la, analizataDe: o.analizataDe, analizataLa: o.analizataLa, inchisaDe: o.inchisaDe, inchisaLa: o.inchisaLa, text: o.text, inlocuiri: dinAntet(o.cale), lamurire: o.lamurire,
        // 1.13: vorbele diferite cu oamenii lor, alegerile, recomandarea cu motivul, alegerea de la închidere, sesiunea
        // de Jurnal în care s-a hotărât (1.18: `sesiuneJurnal`, în locul lui `sedinta`) și cine se ocupă (doar la cele deschise)
        vorbe: o.vorbe.map((v) => ({ om: `om:${v.om}`, nume: numeOm.get(`om:${v.om}`) || v.om, text: v.text })), alegeri: o.alegeri, recomandare: o.recomandare, motiv: o.motiv, alegere: o.alegere,
        sesiuneJurnal: o.sesiuneJurnal, seOcupa: o.stare === 'inchisa' ? [] : seOcupaDe(o.despre),
        // 1.20: pregătirea sesiunii de Jurnal, a asistentului de sistem (ce a găsit, ce s-ar întâmpla la fiecare ieșire, ce propune)
        pregatire: o.pregatire ? { de: o.pregatire.de, la: o.pregatire.la, gasit: o.pregatire.gasit, ce: o.pregatire.ce, propune: o.pregatire.propune, motiv: o.pregatire.motiv, task: o.pregatire.task, proiect: o.pregatire.proiect } : null,
        // 1.22: numele asistentului care a scris-o („Tudor”), și pe calculatorul celorlalți membri
        semnatura: o.semnatura || null,
      },
    }, o.stare === 'inchisa' ? o.inchisaLa : undefined);
  }

  // 1.8: rulările de oricând și sesiunile din pagină, pentru costul agenților și ultimul rezultat al proceselor automate
  const toateRularile = doarModel ? [] : rularile(loc, E, { tot: true });
  let apasari = [];
  if (!doarModel) { try { apasari = require('./sesiune-interfata').apasari(loc); } catch { apasari = []; } }
  const personal = felulLocului(loc) === 'personal';

  // --- Rolurile: cele pornite, apoi cele pregătite ---
  let roluri = [];
  try { roluri = citesteRoluri(loc); } catch (e) { erori.push({ cale: 'roluri', mesaj: `fișele rolurilor nu se pot citi (${e.message})` }); }
  // 1.12 (memoria agenților, §9): ce e la fel pentru toți agenții locului (mișcările somnului, starea lui, copia), o dată
  let stareMemorie = null;
  const memoria = (r) => {
    if (doarModel || r.faraAgent) return null;
    try {
      if (!stareMemorie) stareMemorie = memoriaAgentului.stareaLocului(loc, { acum, rulari: toateRularile });
      return memoriaAgentului.rezumat(loc, r.dir, { treapta: r.treapta, personal: personal ? loc : null, stare: stareMemorie, acum });
    } catch (e) { erori.push({ cale: cale.dirRol(r.dir), mesaj: `memoria asistentului nu se poate citi (${e.message})` }); return null; }
  };
  for (const r of [...roluri.filter((x) => !x.pregatit), ...roluri.filter((x) => x.pregatit)]) {
    const d = antet.citeste(loc, cale.fisa(r.dir)).date;
    pune('rol', r.dir, r.faraAgent ? r.functie || r.nume : r.nume, org, {
      stare: r.pregatit ? 'pregatit' : 'pornit', responsabil: ID.test(r.titular) ? `om:${r.titular}` : null, cale: cale.fisa(r.dir),
      campuri: {
        personaj: sir(r.personaj),
        // 1.31 (30 dec.; §19, 167): celelalte nume la care vine asistentul (`raspunde_la`)
        raspundeLa: r.faraAgent ? [] : r.raspundeLa,
        // genul personajului (22 nov., §13): `gen:` din fișă, `feminin` sau `masculin`; fără el, null (pagina îl ghicește)
        gen: ['feminin', 'masculin'].find((g) => g === String(d.gen || '').trim().toLowerCase()) || null,
        // fața agentului (22 nov., §7, §13): `poza.png` (.jpg, .jpeg, .webp) din folderul rolului, ca adresă a serverului,
        // cu ștampila fișierului; null fără fișier sau peste 2 MB. `poza:` din fișă e altceva: adresa pentru Slack.
        imagine: imagineaRolului(loc, r.dir),
        functie: sir(r.functie), seOcupaDe: sir(r.seOcupaDe), titular: sir(r.titular),
        // 1.4 (17 nov.): toți titularii, în ordinea din fișă (`titular` e primul), și pachetul din care vine rolul
        titulari: r.titulari.filter((x) => ID.test(x)), pachet: sir(r.pachet), areAgent: !r.faraAgent,
        // 1.22 (10 dec., fără versiune nouă, ca la 1.11): gazda agentului, scrisă în fișă (`gazda: <id om>`), sau null
        // (organizația; în locul personal, mereu null): pe calculatorul ei rulează ce cere calculator din activitățile
        // agentului; restul rulează pe ceasul organizației (§8). Ca la ceas (`model.gazdaActivitatii`), o gazdă egală cu
        // administratorul agenților e organizația, deci null (raportul 151b, 8).
        gazda: r.faraAgent ? null : (() => { const g = model.gazdaActivitatii(loc, { rol: r.dir }, { gazda: null }); return g.din === 'rol' && ID.test(g.gazda) ? g.gazda : null; })(),
        mandat: { faceSingur: lista(d.face_singur), intreabaOmul: lista(d.intreaba_omul), nuFace: lista(d.nu_face) },
        text: String(antet.citeste(loc, cale.fisa(r.dir)).corp || ''),
        // 1.8 (pagina agentului, §13; §19, 66): uneltele cerute de fișă, onboardingul (și, la asistentul din locul
        // personal, pașii lui, cât îi țin fișierele), caietul și costul lunii în curs
        // 1.21 (hotărârea lui Liviu, 1 dec.: „la fiecare agent modelul”): pe ce model rulează singur, și de unde vine
        // alegerea; null la un rol fără agent
        modelRulare: r.faraAgent ? null : modelulAgentului(loc, r.dir, d),
        unelte: lista(d.unelte), onboarding: ['de-facut', 'incheiat'].includes(sir(d.onboarding)) ? sir(d.onboarding) : null,
        onboardingPasi: personal && r.dir === 'personal-asistent' ? agentul.mersulOnboardingului(loc) : null,
        caiet: agentul.caietul(loc, r.dir, { an: acum.getFullYear() }),
        cost: doarModel ? null : agentul.costul(r.dir, { rulari: toateRularile, apasari, acum }),
        // 1.12: rezumatul memoriei agentului (numerele pe părți, treapta și marginile ei, ultimul somn, copia); memoria
        // întreagă se citește la cerere (`GET /server/memorie`). Null la un rol fără agent și într-o propunere de model.
        memorie: memoria(r),
      },
    });
  }

  for (const [sk, rol] of responsabiliDeRol) if (pe.has(k('rol', rol))) pe.get(sk).responsabil = k('rol', rol);

  // 1.8: ce face singur un agent (§8): la fiecare proces cu declanșator automat, rezultatul ultimului caz; în locul
  // personal și ziua rulării următoare, din calendarul ceasului
  if (!doarModel) {
    let calendarul = [];
    if (personal) { try { calendarul = require('./ceas').calendar(loc, { acum }); } catch { calendarul = []; } }
    // 19 dec. (punctul 6): în locul personal, și destinația din oficiu a fiecărei propuneri
    let oficiu = null;
    if (personal) { try { oficiu = require('./destinatii').oficiul(loc); } catch { oficiu = null; } }
    for (const p of E.filter((e) => e.tip === 'proces' && ['timp', 'email'].includes(e.campuri.declansator.fel))) {
      p.campuri.ultimulRezultat = agentul.ultimulRezultat(E, p.id, toateRularile, { acum, faraRezultat: model.activitatiFaraRezultat(loc, p.id), oficiu });
      const urm = calendarul.find((x) => x.id === p.id && x.la > acum);
      p.campuri.urmatoareaRulare = urm ? urm.zi : null;
    }
  }

  if (cuErori) {
    // fișierele care nu se pot citi și ce ar face programul să greșească: se spun, nu dispar în tăcere
    for (const x of [...cazuriStricate, ...taskuri.ilizibile(loc), ...jurnal.ilizibile(loc)]) erori.push({ cale: String(x.cale), mesaj: String(x.mesaj) });
    for (const t of model.verifica(loc)) {
      const i = t.indexOf(': ');
      erori.push(i > 0 ? { cale: t.slice(0, i), mesaj: t.slice(i + 2) } : { cale: '', mesaj: t });
    }
  }
  return { E, pe, inchise, erori };
}

// Elementele care intră: cele deschise, cele închise în ultimele `inchise` zile și părinții lor, oricât de vechi
// (un părinte numit e mereu în instantaneu). Cu `tot`, toate. Un element închis fără dată cunoscută rămâne.
function construieste(loc, { tot = false, inchise = ZILE_INCHISE, acum = new Date(), erori: cuErori = true, doarModel = false } = {}) {
  if (!tot && !(Number.isFinite(inchise) && inchise >= 0)) throw eroare('validare', '„inchise” e un număr de zile, de la 0 în sus.', 'inchise');
  const { E, pe, inchise: inchiseLa, erori } = citesteTot(loc, cuErori, doarModel, acum);
  let elemente = E;
  if (!tot) {
    const prag = acum.getTime() - inchise * ZI;
    const tinute = new Set();
    for (const e of E) {
      if (inchiseLa.has(e.cheie) && Date.parse(inchiseLa.get(e.cheie)) < prag) continue;
      for (let x = e; x && !tinute.has(x.cheie); x = pe.get(x.parinte)) tinute.add(x.cheie);
    }
    elemente = E.filter((e) => tinute.has(e.cheie));
  }
  // taskurile unui caz: cele din instantaneu, în ordinea în care au apărut
  for (const t of elemente) if (t.tip === 'task' && t.parinte && pe.get(t.parinte).tip === 'caz') pe.get(t.parinte).campuri.taskuri.push(t.cheie);
  // `toate`: și elementele închise demult (nivelul locului se socotește din tot ce există)
  return { elemente, erori, toate: E };
}

// ---------- Oamenii și actorii ----------

// Omul de la calculator, cu numele din `membri.yaml` când e membru al locului.
function omul(loc, dat) {
  const { om, numeOm } = omulDeAici(loc);
  const id = dat || om;
  const m = membrii(loc).find((x) => x.id === id);
  return { id, nume: m ? m.nume : dat ? String(dat) : numeOm };
}

// Fișa asistentului personal al omului de la calculator (§7): cu ce nume semnează în fișierele unei organizații.
function fisaPersonala(loc, functie) {
  try { return antet.citeste(locPersonal(loc), cale.fisa(`personal-${functie}`)).date; } catch { return {}; }
}

// Fața agentului (22 nov., §7, §13): adresa de la care pagina ia poza rolului, pe serverul acestui loc
// (`GET /server/poza/<rol>`), cu ștampila fișierului, ca browserul s-o împrospăteze când se schimbă; null fără poză.
function imagineaRolului(loc, rol) {
  const p = agentul.pozaRolului(loc, rol);
  return p ? `/server/poza/${rol}?v=${p.ms}` : null;
}

// 1.21 (hotărârea lui Liviu, 1 dec.: „la fiecare agent modelul”): modelul pe care rulează singur agentul unui rol, cu
// aceeași funcție ca ceasul (`ceas.modelulRularii`, fără modelul unui proces anume), numele lui pentru om și de unde
// vine alegerea: `fisa` (`model:` în fișa agentului), `organizatie` (`model` sau `modele.ieftin` din loc.yaml) sau
// `program` („cel ieftin” al programului). Un proces își poate alege totuși modelul lui; pagina spune asta la cerere.
const NUME_MODEL = [[/opus/i, 'Opus'], [/sonnet/i, 'Sonnet'], [/haiku/i, 'Haiku'], [/fable/i, 'Fable']];
const numeleModelului = (m) => (NUME_MODEL.find(([re]) => re.test(m)) || [null, m])[1];
function modelulAgentului(loc, rol, fisa) {
  let model;
  try { model = require('./ceas').modelulRularii(loc, { rol }); } catch { return null; }
  const e = (v) => typeof v === 'string' && v.trim() === model;
  const dl = dateLoc(loc);
  const din = e(fisa && fisa.model) ? 'fisa' : e(dl.model) || e(dl.modele && dl.modele.ieftin) ? 'organizatie' : 'program';
  return { model, nume: numeleModelului(model), din };
}

// 1.4 (17 nov.): agentul personal al omului de la calculator, al omului, nu al organizației (§7): asistentul din locul
// lui personal, cu personajul din fișă. Pe ce e al omului (un task fără rol, o observație, „Activitatea mea”) îl
// pornește sesiunea din pagină, cu `rol: personal-asistent`. Fără fișă (omul n-are loc personal sau asistent), null.
function agentPersonal(loc) {
  const f = fisaPersonala(loc, 'asistent');
  if (!f || !sir(f.personaj) || f.stare === 'pregatit') return null;
  // 1.21 (§19, 63): fața lui, aceeași în locul personal și în orice organizație; serverul organizației o ia din locul
  // personal (`GET /server/poza/personal-asistent`); fără poză, null
  const poza = agentul.pozaRolului(locPersonal(loc), 'personal-asistent');
  return { rol: 'personal-asistent', personaj: sir(f.personaj), functie: sir(f.functie) || 'Asistent personal', imagine: poza ? `/server/poza/personal-asistent?v=${poza.ms}` : null };
}

// 1.24 (14 dec., coach-ul; arhitectura coach-ului, punctul 9): toți agenții personali porniți ai omului, din locul lui
// personal, în forma lui `agentPersonal`: asistentul întâi (cel de mai sus), apoi ceilalți `personal-*` cu agent și cu
// personaj, în ordinea id-urilor. O interfață pornește cu oricare sesiunea din pagină („Discut cu <agent>”); placa și
// onboardingul rămân ale asistentului. Fără loc personal, listă goală.
function agentiPersonali(loc) {
  const ap = agentPersonal(loc);
  const personal = locPersonal(loc);
  let roluri = [];
  try { roluri = citesteRoluri(personal); } catch { /* fără loc personal */ }
  const altii = roluri.filter((r) => /^personal-[a-z0-9-]+$/.test(r.id) && r.id === r.dir && r.id !== 'personal-asistent' && !r.pregatit && !r.faraAgent && r.nume && r.nume !== r.dir)
    .map((r) => {
      const poza = agentul.pozaRolului(personal, r.dir);
      return { rol: r.id, personaj: sir(r.nume), functie: sir(r.functie) || 'Asistent al omului', imagine: poza ? `/server/poza/${r.dir}?v=${poza.ms}` : null };
    });
  return [...(ap ? [ap] : []), ...altii];
}

// 1.7: aplicația în care lucrează omul (§7, `membri.yaml`): `zona-de-lucru` doar când rândul lui o spune; altfel
// (membru founderOS, om care nu e în listă, loc personal) `founderos`.
function aplicatiaOmului(loc, id) {
  const m = citesteYaml(path.join(loc, 'membri.yaml')).membri;
  const r = (Array.isArray(m) ? m : []).find((x) => eHarta(x) && String(x.id) === id);
  return r && sir(r.aplicatie) === 'zona-de-lucru' ? 'zona-de-lucru' : 'founderos';
}

// `om` din instantaneu, fără să se citească tot locul (36a: `/server/despre` construia un instantaneu întreg doar
// pentru el, iar prima încărcare a paginii plătea locul de două ori). `eu`: { id, nume } sau id-ul (altfel, cel aflat).
// 1.4: vederea primei pagini; 1.5: a paginii unui proces (ale omului, din locul lui personal); 1.7: aplicația lui,
// din `membri.yaml` (`aplicatie: zona-de-lucru`, §7; fără rând, founderos).
function omulInstantaneului(loc, eu) {
  const o = eu && typeof eu === 'object' ? eu : omul(loc, eu);
  const s = setari.citeste(loc);
  return { ...o, primaPagina: s.prima_pagina, vedereProces: s.vedere_proces, agentPersonal: agentPersonal(loc), agentiPersonali: agentiPersonali(loc), aplicatie: aplicatiaOmului(loc, o.id) };
}

// Numele de afișat ale celor care pot apărea ca responsabil sau ca autor: oamenii locului, rolurile lui și
// asistenții personali ai oamenilor. Un responsabil care nu mai e om sau rol al locului rămâne, cu id-ul drept nume.
function actorii(loc, elemente, eu) {
  const A = new Map();
  const pune = (a) => { if (!A.has(a.ref)) A.set(a.ref, a); };
  const oameni = membrii(loc);
  for (const m of oameni) pune({ ref: `om:${m.id}`, tip: 'om', id: m.id, nume: m.nume, titlu: null, al: null });
  for (const r of elemente.filter((e) => e.tip === 'rol')) pune({ ref: `rol:${r.id}`, tip: 'rol', id: r.id, nume: r.titlu, titlu: r.campuri.functie, al: null });
  const f = fisaPersonala(loc, 'asistent');
  const alMeu = sir(f.semneaza) || sir(f.personaj);
  // 1.22 (proba 122): asistentul altui membru nu are fișa pe acest calculator; numele lui vine din ce a semnat el
  // (`semnatura` pe observațiile scrise de el), cea mai nouă întâi
  const semnate = new Map();
  for (const e of elemente) if (e.tip === 'observatie' && /^asistent:/.test(String(e.campuri.de)) && e.campuri.semnatura && !semnate.has(e.campuri.de)) semnate.set(e.campuri.de, e.campuri.semnatura);
  for (const m of oameni) pune({ ref: `asistent:${m.id}`, tip: 'asistent', id: m.id, nume: (m.id === eu.id && alMeu) || semnate.get(`asistent:${m.id}`) || `Asistentul personal · ${m.nume}`, titlu: 'Asistent personal', al: m.id });
  for (const e of elemente) {
    if (!e.responsabil || A.has(e.responsabil)) continue;
    const [tip, id] = e.responsabil.split(':');
    // un rol personal (`rol:personal-coach`) se numește cu personajul din fișa lui, nu cu numele tehnic (§7)
    const personal = tip === 'rol' && /^personal-/.test(id) ? fisaPersonala(loc, id.slice('personal-'.length)) : null;
    pune({ ref: e.responsabil, tip, id, nume: (personal && (sir(personal.semneaza) || sir(personal.personaj))) || (personal ? `Rol personal (${id.slice('personal-'.length)})` : id), titlu: tip === 'asistent' ? 'Asistent personal' : null, al: tip === 'asistent' ? id : null });
  }
  return [...A.values()];
}

// ---------- Instantaneul ----------

// Ordinea „taskurilor mele”: întâi termenul cel mai apropiat, apoi prioritatea, apoi vechimea.
const dupaTermen = (a, b) => String(a.campuri.termen || '9999').localeCompare(String(b.campuri.termen || '9999'))
  || (RANG[a.campuri.prioritate] ?? 2) - (RANG[b.campuri.prioritate] ?? 2)
  || String(a.campuri.creataLa).localeCompare(String(b.campuri.creataLa));

// „Activitatea mea” (1.4, §13): doar ce ține de conducere, pentru omul `om`, în ordinea în care cer o hotărâre:
// observațiile de analizat (cele noi întâi), livrabilele de acceptat în proiectele lui, taskurile lui din afara
// cazurilor (născute din observații, din livrabile, libere) și cele ale proceselor despre founderOS (hotărârea
// arhitectului, 17 nov.), livrabilele lui deschise, proiectele lui. Nimic din cazurile cu ștafetă ale organizației (§8);
// 1.26: taskurile lui din cazurile fără ștafetă, da.
// Observațiile (hotărârea lui Liviu, 17 nov.): adminul le vede pe toate; alt membru, doar pe cele despre procesele
// și activitățile rolurilor al căror titular e (o observație despre un caz e despre procesul lui) și pe cele despre
// proiectele și livrabilele de care răspunde (un livrabil e și al responsabilului de proiect).
// 1.17: un proiect pregătit amânat („Nu acum”) nu intră până în ziua lui (`revine`, după ziua de azi a lui `acum`).
function activitateaMea(elemente, om, admin = true, acum = new Date()) {
  const eu = `om:${om}`;
  const pe = new Map(elemente.map((e) => [e.cheie, e]));
  const proiectul = (l) => { let x = pe.get(l.parinte); while (x && x.tip !== 'proiect') x = pe.get(x.parinte); return x; };
  const alGrupului = (t) => { const c = t.campuri.caz ? pe.get(k('caz', t.campuri.caz)) : null; const p = c ? pe.get(c.parinte) : null; return !!(p && p.campuri.grup === 'founderos'); };
  // 1.26 (19 dec.): și taskurile omului din cazurile fără ștafetă; cele cu ștafetă rămân ale Zonei de lucru (17 nov.)
  const faraStafeta = (t) => { const c = t.campuri.caz ? pe.get(k('caz', t.campuri.caz)) : null; return !!(c && c.campuri.faraStafeta === true); };
  const rolurileMele = new Set(elemente.filter((e) => e.tip === 'rol' && (e.campuri.titulari || [e.campuri.titular]).includes(om)).map((e) => e.id));
  const aleRolurilor = (o) => {
    let d = o.campuri.despre ? pe.get(o.campuri.despre) : null;
    if (d && d.tip === 'caz') d = pe.get(d.parinte);
    if (!d) return false;
    if (d.tip === 'activitate') return rolurileMele.has(d.campuri.rol);
    if (d.tip === 'proces') return elemente.some((a) => a.tip === 'activitate' && a.id.split('/')[0] === d.id && rolurileMele.has(a.campuri.rol));
    // proiectele și livrabilele de care răspunde (al livrabilului sau al proiectului lui)
    if (d.tip === 'proiect') return d.responsabil === eu;
    if (d.tip === 'livrabil') return d.responsabil === eu || (proiectul(d) || {}).responsabil === eu;
    return false;
  };
  const obs = elemente.filter((e) => e.tip === 'observatie' && e.stare !== 'inchisa' && (admin || aleRolurilor(e)))
    .sort((a, b) => (a.stare === 'noua' ? 0 : 1) - (b.stare === 'noua' ? 0 : 1) || String(b.campuri.la).localeCompare(String(a.campuri.la)));
  const livrabile = elemente.filter((e) => e.tip === 'livrabil');
  const deAcceptat = livrabile.filter((l) => l.stare === 'de_acceptat' && (proiectul(l) || {}).responsabil === eu);
  const taskuri = elemente.filter((e) => e.tip === 'task' && e.responsabil === eu && TASK_DESCHIS.includes(e.stare) && !e.campuri.cos && (!e.campuri.caz || alGrupului(e) || faraStafeta(e))).sort(dupaTermen);
  const aleMele = livrabile.filter((l) => l.responsabil === eu && ['de_facut', 'in_lucru', 'de_acceptat'].includes(l.stare) && !deAcceptat.includes(l))
    .sort((a, b) => String(a.campuri.termen || '9999').localeCompare(String(b.campuri.termen || '9999')));
  const azi = require('./structura').ziLocala(acum);
  const proiecte = elemente.filter((e) => e.tip === 'proiect' && e.responsabil === eu && ['propus', 'activ'].includes(e.stare) && !(e.stare === 'propus' && e.campuri.revine && e.campuri.revine > azi));
  return [...obs, ...deAcceptat, ...taskuri, ...aleMele, ...proiecte].map((e) => e.cheie);
}

// 1.26 (19 dec., arhitectura cazului fără activități, punctul 8): cazurile deschise lucrate în afara sistemului, fără
// răspuns, ale căror procese sunt în grija omului `om` (responsabilul procesului: `om:` sau titularii rolului; fără el,
// urcarea obișnuită, `nucleu/responsabil.js`). Cele mai vechi întâi.
function inAfaraLui(loc, elemente, om) {
  const cazuri_ = elemente.filter((e) => e.tip === 'caz' && e.stare === 'deschis' && e.campuri.inAfara && e.campuri.inAfara.raspuns === null);
  if (!cazuri_.length) return [];
  const R = require('./responsabil');
  const ai = new Map();
  const alMeu = (proces) => {
    if (!ai.has(proces)) { try { ai.set(proces, R.cine(loc, `proces:${proces}`).seOcupa.oameni.includes(om)); } catch { ai.set(proces, false); } }
    return ai.get(proces);
  };
  return cazuri_.filter((e) => alMeu(e.campuri.proces)).sort((a, b) => String(a.campuri.deschisLa).localeCompare(String(b.campuri.deschisLa))).map((e) => e.cheie);
}

// Adminul locului: `nivel: admin` în membri.yaml; un loc fără membri (cel personal) e al omului lui.
function eAdmin(loc, om) {
  const m = membrii(loc);
  return !m.length || (m.find((x) => x.id === om) || {}).nivel === 'admin';
}

// optiuni: { tot, inchise (zile), acum, om (id-ul omului de la calculator, altfel cel aflat de program) }
function instantaneu(loc, optiuni = {}) {
  const acum = optiuni.acum || new Date();
  const { elemente, erori, toate: tot } = construieste(loc, { tot: optiuni.tot, inchise: optiuni.inchise, acum });
  const eu = omul(loc, optiuni.om);
  const org = elemente[0];
  const chei = (f) => elemente.filter(f).map((e) => e.cheie);
  return {
    contract: VERSIUNE,
    la: moment(acum),
    // 1.8: nivelul de implementare, socotit din ce există (§13, §22), nescris nicăieri
    loc: { id: org.id, nume: org.titlu, fel: org.campuri.fel, limba: org.campuri.limba, repetitie: dateLoc(loc).repetitie === true, proba: dateLoc(loc).proba === true, nivel: nivelul(tot, org.campuri.fel) },
    // 1.4: vederea primei pagini, aleasă de om și ținută în locul lui personal (§5, §13)
    // 1.5: și vederea paginii unui proces („lista” sau „diagrama”), tot a omului
    om: omulInstantaneului(loc, eu),
    elemente,
    actori: actorii(loc, elemente, eu),
    // Fiecare vedere: cheile rădăcinilor ei, în ordinea de afișat; de la ele se coboară prin `parinte`.
    vederi: {
      operational: chei((e) => e.tip === 'macroproces' || (e.tip === 'proces' && e.parinte === org.cheie) || (e.tip === 'caz' && e.parinte === null)),
      crestere: chei((e) => e.tip === 'strategie' || (e.tip === 'proiect' && e.parinte === org.cheie)),
      jurnal: chei((e) => e.tip === 'observatie'),
      roluri: chei((e) => e.tip === 'rol'),
      taskurileMele: elemente.filter((e) => e.tip === 'task' && e.responsabil === `om:${eu.id}` && TASK_DESCHIS.includes(e.stare) && !e.campuri.cos).sort(dupaTermen).map((e) => e.cheie),
      activitateaMea: activitateaMea(elemente, eu.id, eAdmin(loc, eu.id), acum),
      // 1.26: grupa „Lucrate în afara <sistem>” din „Activitatea mea”: cazurile deschise lucrate în afara sistemului, fără
      // răspuns, ale proceselor de care răspunde omul. Programul nu face niciun task pentru asta.
      inAfara: inAfaraLui(loc, elemente, eu.id),
    },
    rulari: rularile(loc, elemente, { tot: optiuni.tot, prag: acum.getTime() - (Number.isFinite(optiuni.inchise) ? optiuni.inchise : ZILE_INCHISE) * ZI }),
    // 1.4: ce s-a schimbat în Sistemul Operațional, din Git, în aceleași zile ca elementele închise
    schimbari: require('./raport').istoricOperational(loc, { zile: optiuni.tot ? 3650 : Number.isFinite(optiuni.inchise) ? Math.max(optiuni.inchise, 1) : ZILE_INCHISE, acum }),
    // 1.8: verificarea instalării nivelului (§22), în locul personal; 1.20: într-o organizație, a nivelului 2, pentru omul
    // de la calculator (fondatorul vede toți pașii, colegul doar pe ai lui); fără ea, null. `optiuni.instalarea`: cine
    // cheamă poate da verificarea ținută minte (serverul paginii o reface cel mult o dată la 5 minute, 2 dec.)
    instalare: (optiuni.instalarea || instalarea)(loc, org.campuri.fel === 'personal' ? 1 : 2),
    // 1.11: operațiile pregătite ale conectorilor omului, care așteaptă acordul lui; doar în locul personal
    operatiiPregatite: org.campuri.fel === 'personal' ? require('./operatii-pregatite').listaSincron(loc) : null,
    // 1.13 (memoria organizației §12): rezumatul memoriei organizației, într-o organizație; în locul personal, null
    memorieOrganizatie: org.campuri.fel === 'personal' ? null : memoriaOrg(loc, acum, erori),
    // 1.13 (§1, principiul 8; §3, §6): câte rânduri are omul de la calculator de închis cu un cuvânt și de aflat, aici;
    // în locul personal, câte lucruri țin de organizațiile lui, nehotărâte
    dimineata: dimineataPeScurt(loc, eu, acum),
    erori,
  };
}

// 1.13: rezumatul memoriei organizației; o memorie care nu se poate citi nu oprește instantaneul, se spune la erori.
function memoriaOrg(loc, acum, erori) {
  try { return require('./memoria-organizatiei').rezumat(loc, { acum }); } catch (e) { erori.push({ cale: 'memorie', mesaj: `memoria organizației nu se poate citi (${e.message})` }); return null; }
}

// 1.13: rândurile de dimineață ale omului de la calculator, numărate (cele de azi rând cu rând, cele din zilele trecute
// într-un rând adunat). Într-o organizație, doar ale ei; în locul personal, doar „Țin de”. Un om care nu e membru: null.
const DE_AFLAT = ['observatie-inchisa', 'de-anuntat'];
function dimineataPeScurt(loc, eu, acum) {
  const zi = require('./structura').ziLocala(acum);
  try {
    if (felulLocului(loc) === 'personal') return { deInchis: null, deAflat: null, adunate: null, tinDe: require('./tin-de').lista(loc, { deLa: zi }).nehotarate };
    const m = membrii(loc).find((x) => x.id === eu.id);
    if (!m) return null;
    const r = require('./dimineata').randuriOrganizatie(loc, { id: m.id, nume: m.nume }, { zi });
    const nou = (x) => String(x.din || '') >= zi;
    return { deInchis: r.filter((x) => nou(x) && !DE_AFLAT.includes(x.fel)).length, deAflat: r.filter((x) => nou(x) && DE_AFLAT.includes(x.fel)).length, adunate: r.filter((x) => !nou(x)).length, tinDe: null };
  } catch { return null; }
}

// 1.13: rândurile de dimineață, la cerere (`GET /server/dimineata`), în forma lui `consolidare.js dimineata --json`, fără
// comenzile de chat. Într-o organizație, doar rândurile ei, fără „Țin de”; în locul personal, „Țin de” și rândurile din
// organizațiile omului de pe calculator.
function dimineataOmului(loc, { om, acum = new Date() } = {}) {
  const D = require('./dimineata');
  const zi = require('./structura').ziLocala(acum);
  const fara = (r) => { const { comenzi: _c, ...x } = r; return x; };
  let d;
  try { d = D.dimineata(loc, { om, zi }); } catch (e) {
    if (e.cod !== 'validare') throw e;
    return { contract: VERSIUNE, om: { id: String(om || ''), nume: String(om || '') }, zi, deInchis: [], deAflat: [], adunate: [], tinDe: null, n: { deInchis: 0, deAflat: 0, adunate: 0, tinDe: 0 } };
  }
  const personal = felulLocului(loc) === 'personal';
  const aici = path.basename(path.resolve(loc));
  const alAici = (x) => personal || x.organizatie === aici;
  const deInchis = d.deInchis.filter(alAici).map((g) => ({ ...g, randuri: g.randuri.map(fara) }));
  const deAflat = d.deAflat.filter(alAici).map(fara);
  const adunate = d.adunate.filter(alAici).map((a) => ({ ...a, randuri: a.randuri.map(fara) }));
  const tinDe = personal ? d.tinDe : null;
  return {
    contract: VERSIUNE, om: d.om, zi: d.zi, deInchis, deAflat, adunate, tinDe,
    n: { deInchis: deInchis.reduce((s, g) => s + g.randuri.length, 0), deAflat: deAflat.length, adunate: adunate.reduce((s, a) => s + a.n, 0), tinDe: tinDe ? tinDe.nehotarate : 0 },
  };
}

// 1.13: memoria întreagă a organizației, la cerere (`GET /server/memoria-organizatiei`). Doar citire.
function memoriaOrganizatiei(loc, { acum = new Date() } = {}) {
  return { contract: VERSIUNE, ...require('./memoria-organizatiei').memoria(loc, { acum }) };
}

// 1.11: o operație pregătită se execută sau se anulează doar în locul personal și doar de omul de la calculator: contează
// apăsarea omului al cărui calculator execută, ca în chat (§11). Un agent nu le aprobă prin contract.
function operatiaOmului(loc, A) {
  if (dateLoc(loc).fel !== 'personal') throw eroare('interzis', 'Operațiile pregătite sunt ale omului: se aprobă din locul lui personal.', 'operatie');
  if (A.de !== `om:${omulDeAici(loc).om}`) throw eroare('interzis', 'O operație pregătită o aprobă doar omul de la acest calculator, nu un asistent sau alt om.', 'de');
  return require('./operatii-pregatite');
}

// 1.8: pașii nivelului 1 (§22, „Verificarea”), din `nucleu/instalare.js`, aceeași funcție pe care o citesc
// `instaleaza.js stare` și asistentul. Doar arată: nu oprește nimic. O verificare care nu merge nu oprește pagina.
const STARI_PAS = ['facut', 'de_facut'];
function instalarea(loc, nivel = 1) {
  let I;
  try { I = require('./instalare'); } catch { return null; }
  if (typeof I.verificare !== 'function') return null;
  // nivelul 2 pleacă de la omul din locul personal de pe calculator: fără el (o organizație de probă), nimic de arătat
  if (nivel === 2 && !fs.existsSync(path.join(locPersonal(loc), 'loc.yaml'))) return null;
  try {
    const v = I.verificare(loc, { nivel });
    if (!v || !Array.isArray(v.pasi)) return null;
    return {
      nivel: Number.isInteger(v.nivel) ? v.nivel : 1, complet: v.complet === true,
      pasi: v.pasi.filter((p) => p && sir(p.id) && sir(p.titlu)).map((p) => ({
        id: String(p.id), titlu: String(p.titlu), stare: STARI_PAS.includes(p.stare) ? p.stare : 'de_facut', cum: sir(p.cum), optional: p.optional === true, urma: sir(p.urma),
      })),
      // 1.20: la nivelul 2, al cui e: fondatorul (toți pașii) sau colegul (doar ai lui)
      rol: ['fondator', 'coleg'].includes(v.rol) ? v.rol : null,
    };
  } catch { return null; }
}

// 1.20 (nivelul 2, sesiunea de Jurnal; macheta 4A): sesiunea de Jurnal deschisă a organizației și cele încheiate, cele
// mai noi întâi, cu titlul fiecărei observații și ieșirea ei în numele aplicației. Doar citire; doar într-o organizație.
const IESIRE_DIN_URMARE = { nimic: 'lamurire', task: 'task', proiect: 'proiect', ajustare: 'model' };
function sesiuniJurnal(loc, { max = 12 } = {}) {
  if (felulLocului(loc) !== 'organizatie') throw Object.assign(new Error('Sesiunea de Jurnal e a unei organizații.'), { cod: 'inexistent' });
  const SJ = require('./sesiune-jurnal');
  const titlu = (id) => { try { const o = jurnal.gaseste(loc, id); return titluObservatie(o); } catch { return id; } };
  const forma_ = (s) => ({
    id: s.id, titlu: s.titlu, zona: s.zona, tinutaDe: s.tinutaDe, auFost: s.auFost, data: s.data, stare: s.stare === 'incheiata' ? 'incheiata' : 'deschisa',
    observatii: s.observatii.map((x) => ({ id: x.id, titlu: titlu(x.id), iesire: x.urmare ? IESIRE_DIN_URMARE[x.urmare] || null : null, urmare: x.urmare || null, legatura: x.legatura || null, alegere: x.alegere || null, hotarare: String(x.hotarare || '') })),
    note: s.note || null, la: s.la, incheiataLa: s.incheiataLa || null,
  });
  const toate = SJ.sesiuni(loc).filter((s) => s.zona === 'organizatie');
  const deschisa = SJ.deschisa(loc, 'organizatie');
  // 1.21: cine ține sesiunea de Jurnal a organizației (hotărăște, schimbă, încheie): responsabilul organizației
  // (metodologia 1.4, §9); ceilalți membri o văd și pun observații de discutat
  const tin = SJ.cineTin(loc, 'organizatie').map((x) => `om:${x}`);
  return { contract: VERSIUNE, deschisa: deschisa ? forma_(deschisa) : null, trecute: toate.filter((s) => s.stare === 'incheiata').reverse().slice(0, max).map(forma_), tin };
}

// ---------- Operațiile ----------

const peDisc = (i) => Object.fromEntries(Object.entries(i).map(([c, v]) => [PE_DISC[c] || c, v]));

// Id-ul din contract al unui livrabil e compus: <proiect>/<livrabil>.
function livrabilul(id) {
  const m = /^([^/]+)\/([^/]+)$/.exec(String(id));
  if (!m || !ID.test(m[1]) || !ID.test(m[2])) throw eroare('validare', 'Id-ul unui livrabil sau al unei etape e „<proiect>/<id>”.', 'id');
  return [m[1], m[2]];
}

// La o creare refuzată fiindcă elementul există deja, răspunsul îl arată pe cel existent.
function existaDeja(cheie, fn) {
  try { return fn(); } catch (e) {
    if (e.cod === 'conflict') { try { Object.assign(e, { cheie: cheie(), camp: 'id' }); } catch { /* fără cheie, conflictul rămâne cum e */ } }
    throw e;
  }
}

// Fiecare operație întoarce cheia elementului ei și, unde e cazul, ce mai are răspunsul (chei sau valori).
const FACE = {
  'task.creeaza': (loc, i, A) => { const T = taskuri.creeaza(loc, i, A); cazuri().tineMinteTaskul(loc, T); return { element: k('task', T.id) }; },
  // 1.26 (punctul 7): mutarea unui task personal într-o organizație; doar în locul personal. Scrierea în organizație
  // (comisă și trimisă acolo) e a lui `in-organizatie.js`; aici se comite doar locul personal.
  'task.muta': (loc, { id, destinatie }, A) => {
    if (felulLocului(loc) !== 'personal') throw eroare('validare', 'Un task se mută într-o organizație doar din locul personal.', 'id');
    const { vechi } = require('./in-organizatie').muta(loc, id, destinatie, A);
    return { element: k('task', vechi.id) };
  },
  'task.modifica': (loc, { id, ...i }, A) => { const T = taskuri.modifica(loc, id, i, A); if ('caz' in i) cazuri().tineMinteTaskul(loc, T); return { element: k('task', T.id) }; },
  'task.pas': (loc, { id, ...i }, A) => {
    if (!i.pas && !sir(i.text)) throw eroare('validare', 'Pasul are nevoie de text.', 'text');
    return { element: k('task', (i.pas ? taskuri.schimbaPas : taskuri.adaugaPas)(loc, id, i, A).id) };
  },
  'task.bifeaza': (loc, { id, ...i }, A) => ({ element: k('task', taskuri.bifeaza(loc, id, i, A).id) }),
  'task.comenteaza': (loc, { id, ...i }, A) => ({ element: k('task', taskuri.comenteaza(loc, id, i, A).id) }),
  'task.contribuie': (loc, { id, ...i }, A) => ({ element: k('task', taskuri.contribuie(loc, id, i, A).id) }),
  // Ca `task.js incheie`: taskul unui caz, încheiat cu reușită, duce ștafeta mai departe. O încheiere reluată trece
  // din nou pe aici și o duce la capăt.
  'task.incheie': (loc, { id, subprocese, iesire, cheama, ...i }, A) => {
    const cerute = subprocese || [];
    // Subprocesele cerute se verifică înainte de încheiere: altfel taskul s-ar închide, iar ștafeta s-ar opri la eroare.
    if (cerute.length) {
      if (i.rezultat !== 'reusita') throw eroare('validare', '„subprocese” se spune doar la o încheiere cu reușită: doar ea duce cazul mai departe.', 'subprocese');
      const T0 = taskuri.gaseste(loc, id);
      if (!T0.caz || !T0.activitate) throw eroare('validare', 'Doar taskul unei activități dintr-un caz poate cere subprocese.', 'subprocese');
      // aceeași pază ca la task.js (subprocesul fără „dupa” se poate cere după orice activitate principală)
      try { cazuri().verificaSubprocese(loc, T0, cerute); } catch (e) { throw eroare('validare', e.message, 'subprocese'); }
    }
    // 1.5 (diagrama, 17 nov.): la o activitate cu decizie, ieșirea aleasă de cine închide; verificată tot înainte
    const T1 = taskuri.gaseste(loc, id);
    // 1.30: `cheama`, un proces chemat cu „cand”; hotărârea de după unul fără rezultat are și ea ieșiri de ales
    if (sir(cheama)) {
      if (i.rezultat !== 'reusita') throw eroare('validare', '„cheama” se spune doar la o încheiere cu reușită: doar ea duce cazul mai departe.', 'cheama');
      try { cazuri().verificaChemarea(loc, T1, cheama); } catch (e) { throw eroare(e.cod || 'validare', e.message, 'cheama'); }
    }
    if (T1.caz && (T1.activitate || cazuri().hotarareaTaskului(loc, T1))) { try { cazuri().verificaIesirea(loc, T1, iesire, i.rezultat); } catch (e) { throw eroare(e.cod || 'validare', e.message, 'iesire'); } }
    else if (iesire) throw eroare('validare', 'Ieșirea unei decizii se alege doar la taskul unei activități dintr-un caz.', 'iesire');
    const T = taskuri.incheie(loc, id, i, A);
    if (!T.caz) return { element: k('task', T.id), urmator: null, cazInchis: false, cazNou: null, chemat: null, mesaj: null, ultimulTask: false, caz: null, deTrimis: null };
    // 1.29: `deTrimis`, gestul de pe ieșirea aleasă, de amintit omului
    // 1.30: `chemat`, cazul deschis în procesul chemat; la o urmărire închisă ca nereușită, `urmator` e hotărârea omului
    const { urmator, cazInchis, cazNou, chemat, mesaj, ultimulTask, cazul, deTrimis } = cazuri().dupaInchidere(loc, T, { subprocese: cerute, iesire, cheama }, A);
    // 1.26: la cazul fără ștafetă, ultimul task închis: `ultimulTask` și cazul, ca pagina să întrebe „Închizi și cazul?”
    return { element: k('task', T.id), urmator: urmator ? k('task', urmator.id) : null, cazInchis: cazInchis === true, cazNou: cazNou ? k('caz', cazNou.id) : null, chemat: chemat ? k('caz', chemat.id) : null, mesaj: mesaj || null, ultimulTask: ultimulTask === true, caz: ultimulTask && cazul ? k('caz', cazul.id) : null, deTrimis: deTrimis || null };
  },
  'caz.deschide': (loc, i, A) => {
    // 1.26: un proces fără activități primește cazul fără task; `inAfara`, la un proces ținut în alt sistem de lucru
    const r = cazuri().deschide(loc, { proces: i.proces, titlu: i.titlu, context: i.context || '', inAfara: i.inAfara === true, prin: i.prin || null }, A);
    return { element: k('caz', r.caz.id), task: r.task ? k('task', r.task.id) : null };
  },
  'caz.inchide': (loc, i, A) => ({ element: k('caz', cazuri().inchide(loc, i.id, { rezultat: i.rezultat }, A).id) }),
  'caz.anuleaza': (loc, i, A) => ({ element: k('caz', cazuri().anuleaza(loc, i.id, { explicatie: i.explicatie }, A).id) }),
  // 1.26: răspunsul responsabilului procesului la un caz lucrat în afara sistemului; doar un om
  'caz.inAfara': (loc, i, A) => {
    if (!/^om:/.test(String(A.de))) throw eroare('interzis', 'La un caz lucrat în afara sistemului răspunde un om, nu un asistent.', 'de');
    return { element: k('caz', cazuri().raspundeInAfara(loc, i.id, { raspuns: i.raspuns == null ? null : i.raspuns, adresa: i.adresa }, A).id) };
  },
  'proiect.creeaza': (loc, i, A) => existaDeja(() => k('proiect', proiecte.cereId(i.id, i.titlu)), () => ({ element: k('proiect', proiecte.creeazaProiect(loc, peDisc(i), A).id) })),
  'proiect.modifica': (loc, { id, ...i }, A) => ({ element: k('proiect', proiecte.schimbaProiect(loc, id, peDisc(i), A).id) }),
  'livrabil.creeaza': (loc, { proiect, ...i }, A) => existaDeja(() => k('livrabil', `${proiect}/${proiecte.cereId(i.id, i.titlu)}`), () => {
    const l = proiecte.creeazaLivrabil(loc, proiect, peDisc(i), A);
    return { element: k('livrabil', `${l.proiect}/${l.id}`) };
  }),
  'livrabil.modifica': (loc, { id, ...i }, A) => {
    const [proiect, livrabil] = livrabilul(id);
    const l = proiecte.schimbaLivrabil(loc, proiect, livrabil, peDisc(i), A);
    return { element: k('livrabil', `${l.proiect}/${l.id}`) };
  },
  'observatie.adauga': (loc, i, A) => ({ element: k('observatie', jurnal.adauga(loc, i, A).id) }),
  'observatie.analizeaza': (loc, i, A) => ({ element: k('observatie', jurnal.analizeaza(loc, i.id, A, i.versiune).id) }),
  'observatie.inchide': (loc, i, A) => ({ element: k('observatie', jurnal.inchide(loc, i.id, { urmare: i.urmare, legatura: i.legatura, lamurire: i.lamurire, versiune: i.versiune }, A).id) }),
  // 1.3: nu cere versiune; rândul se doar marchează, iar un rând văzut deja rămâne cum e
  'inlocuire.vazuta': (loc, i, A) => { inlocuiri.marcheaza(loc, i.cheie, i.id, A); return { element: i.cheie }; },
  // 1.4: strategia și etapa (Sistemul de Creștere întreg, din aplicație)
  // 1.15: și elementele strategiei din metodologia 1.3, §7
  'strategie.creeaza': (loc, i, A) => existaDeja(() => k('strategie', proiecte.cereId(i.id, i.titlu)), () => ({ element: k('strategie', proiecte.creeazaStrategie(loc, peDisc(i), A).id) })),
  'strategie.modifica': (loc, { id, ...i }, A) => ({ element: k('strategie', proiecte.schimbaStrategie(loc, id, peDisc(i), A).id) }),
  'etapa.adauga': (loc, { proiect, ...i }, A) => { const r = proiecte.adaugaEtapa(loc, proiect, i, A); return { element: k('etapa', `${r.proiect}/${r.etapa}`) }; },
  'etapa.modifica': (loc, { id, ...i }, A) => {
    const [proiect, etapa] = livrabilul(id);
    const r = proiecte.schimbaEtapa(loc, proiect, etapa, i, A);
    return { element: k('etapa', `${r.proiect}/${r.etapa}`) };
  },
  // 1.11: fără element; operația e a conectorului, care o execută o singură dată, fără model
  'operatie.executa': (loc, i, A) => ({ element: null, operatie: operatiaOmului(loc, A).sincron(loc, 'executa', i) }),
  'operatie.anuleaza': (loc, i, A) => ({ element: null, operatie: operatiaOmului(loc, A).sincron(loc, 'anuleaza', i) }),
  // 1.13 (memoria organizației §4, §9): o observație cu alegeri (două vorbe diferite) se închide cu una din ele, ca
  // `jurnal.js inchide <id> '{"alegere": …}'`; somnul o aplică noaptea
  'observatie.alege': (loc, i, A) => ({ element: k('observatie', jurnal.inchide(loc, i.id, { alegere: i.alegere, versiune: i.versiune }, A).id) }),
  // 1.13 (§6, §7, §9): un rând de dimineață se închide cu un cuvânt, ca `consolidare.js raspunde <cheie> "<alegere>"`,
  // în organizația lui, cu scrierea comisă și trimisă pe drumul programului
  'dimineata.raspunde': (loc, i, A) => ({ element: null, raspuns: require('./dimineata').raspunde(loc, i.cheie, i.alegere, { om: omulScrierii(A) }) }),
  // 1.13 (§3): „Țin de <organizație>”, doar în locul personal, doar de omul lui, ca `consolidare.js du|inchide`
  'tinde.du': (loc, i, A) => ({ element: null, tinDe: tinDe(loc, A).du(loc, alegereaTinDe(i)) }),
  'tinde.inchide': (loc, i, A) => ({ element: null, tinDe: tinDe(loc, A).inchide(loc, alegereaTinDe(i)) }),
  // 1.14 (hotărârea lui Liviu, 24 nov.): o propunere de task a unei rulări, lăsată fără task („Am făcut deja”, „Nu e
  // cazul”) sau, fără alegere, readusă; se scrie pe taskul rulării, în istoricul lui
  // 1.16 (lucrul pregătit, raportul 105): și „Nu acum” (`pana`), motivul lui „Nu e cazul”; păstrarea, schimbarea (pe loc
  // sau cu bagheta) și răzgândirea. Toate trec prin lista din `nucleu/pregatite.js`: un gest fără obiect la felul
  // lucrului e `validare`; păstrarea, lăsarea și răzgândirea le scrie doar omul (sau asistentul lui).
  'propus.lasa': (loc, i, A) => pregatite().lasa(loc, i, A),
  // După proba pe viu (raportul 180, alegerea arhitectului 16.12): un caz nou îl deschide omul, din pagină, nu asistentul
  // din chat (agentul rolului personal sau o sesiune Claude Code). Cazul ales și proiectul rămân, pentru pagină.
  'propus.pastreaza': (loc, i, A) => {
    if (i.destinatie && typeof i.destinatie === 'object' && i.destinatie.cazNou != null && (/^(asistent|rol):/.test(String(A.de)) || A.client === 'claude')) {
      throw eroare('interzis', 'Un caz nou îl deschide omul, din pagină.', 'destinatie');
    }
    return pregatite().pastreaza(loc, i, A);
  },
  'propus.schimba': (loc, i, A) => pregatite().schimba(loc, i, A),
  'propus.razgandeste': (loc, i, A) => pregatite().razgandeste(loc, i, A),
  // 1.21 (§7; metodologia 1.4, §9): o observație pusă „de discutat”, pentru sesiunea de Jurnal; o pune orice om al
  // locului (un agent primește `interzis`), iar hotărăște apoi cine ține sesiunea
  'observatie.deDiscutat': (loc, i, A) => {
    if (!/^om:/.test(String(A.de))) throw eroare('interzis', 'O observație o pune de discutat un om, nu un asistent.', 'de');
    return { element: k('observatie', jurnal.deDiscutat(loc, i.id, A, i.versiune).id) };
  },
  // 1.20: încheierea sesiunii de Jurnal; 1.21: doar de cine o ține (responsabilul organizației); urma nu se mai rescrie
  'sesiuneJurnal.incheie': (loc, i, A) => {
    if (!/^om:/.test(String(A.de))) throw eroare('interzis', 'Sesiunea de Jurnal o încheie un om, nu un asistent.', 'de');
    const SJ = require('./sesiune-jurnal');
    const s = SJ.incheie(loc, i.id, { note: i.note, auFost: i.auFost }, A);
    return { element: null, sesiuneJurnal: sesiuniJurnal(loc).trecute.find((x) => x.id === s.id) || null };
  },
};
const pregatite = () => require('./pregatite');

// 1.13: omul în numele căruia se închide un rând de dimineață: omul care scrie sau omul asistentului lui. Un agent al
// unui rol nu închide rândurile cuiva.
function omulScrierii(A) {
  const m = /^(?:om|asistent):([a-z0-9][a-z0-9-]{0,63})$/.exec(String(A.de || ''));
  if (!m) throw eroare('interzis', 'Un rând de dimineață îl închide omul lui (sau asistentul lui, la vorba lui), nu un asistent al unui rol.', 'de');
  return m[1];
}
// 1.13: „Țin de” e al omului: doar în locul lui personal și doar de el (ca operațiile pregătite, 1.11).
function tinDe(loc, A) {
  if (dateLoc(loc).fel !== 'personal') throw eroare('interzis', '„Țin de” stă în locul personal al omului: se alege de acolo.', 'operatie');
  const om = omulDeAici(loc).om;
  if (A.de !== `om:${om}` && A.de !== `asistent:${om}`) throw eroare('interzis', 'Ce ține de o organizație duce sau închide doar omul locului personal.', 'de');
  return require('./tin-de');
}
function alegereaTinDe(i) {
  const nume = [].concat(i.nume == null ? [] : i.nume).map(String).filter(Boolean);
  if (!nume.length && i.toate !== true) throw eroare('validare', 'Spune ce: „nume” (unul sau o listă de n-…) sau „toate”: true.', 'nume');
  return { nume, toate: i.toate === true, organizatie: i.organizatie || null, din: i.din || null };
}

// Tipurile care au operații de scriere. Restul e modelul, pe care îl schimbă oamenii, din chat.
const SCRISE = [...new Set(Object.keys(forma.OPERATII).map((n) => n.split('.')[0]))];

const toate = (loc) => construieste(loc, { tot: true, erori: false }).elemente;

// Câmpul la care se referă o eroare venită din `nucleu/`, când se poate afla din mesaj: cel numit între ghilimele
// sau primul câmp al operației pomenit în text (valorile dintre ghilimele nu se iau drept nume de câmp). E un indiciu
// pentru interfață, nu o garanție; erorile găsite aici, înainte de `nucleu/`, își spun câmpul exact.
function campul(nume, mesaj, cod) {
  const op = forma.OPERATII[nume];
  if (!op) return null;
  const campuri = [...Object.keys(op.cere), ...Object.keys(op.poate)];
  const citat = campuri.find((c) => mesaj.includes(`„${PE_DISC[c] || c}”`));
  if (citat) return citat;
  const m = faraDiacritice(mesaj.replace(/„[^”]*”/g, ' '));
  const radacina = (c) => (c.length <= 3 ? c : faraDiacritice(c).replace(/[aeiou]$/, ''));
  const pomenite = campuri.filter((c) => c !== 'id').map((c) => [c, m.search(new RegExp(`(^|[^a-z])${radacina(c)}`))]).filter(([, i]) => i >= 0).sort((a, b) => a[1] - b[1]);
  if (pomenite.length) return pomenite[0][0];
  return cod === 'inexistent' && campuri.includes('id') ? 'id' : null;
}

// Eroarea, în forma contractului. Codurile din `nucleu/` se păstrează (`lipsa` e `inexistent`); o blocare ocupată, un
// fișier care nu se poate scrie sau orice altă piedică a programului e `indisponibil`. La conflict vine și elementul
// așa cum e acum, ca interfața să-și păstreze ciorna și să arate diferența.
function eroarea(loc, nume, e) {
  const cod = e.cod === 'lipsa' ? 'inexistent' : forma.CODURI.includes(e.cod) ? e.cod : 'indisponibil';
  let actual = null;
  const cheie = e.task ? k('task', e.task.id) : e.cheie;
  if (cod === 'conflict' && cheie) { try { actual = toate(loc).find((x) => x.cheie === cheie) || null; } catch { /* rămâne fără starea de acum */ } }
  return { eroare: { cod, mesaj: String(e.message), camp: e.camp !== undefined ? e.camp : campul(nume, String(e.message), cod), actual } };
}

// O interfață nu știe de Git (§13): după o scriere reușită, operația comite fișierele pe care le-a scris ea, nu tot
// locul (pachetul 17: luase lucrul nesalvat al altei sesiuni); sincronizarea cu GitHub rămâne a hook-urilor. Un loc
// fără Git sau un commit care nu merge nu strică scrierea, care e deja pe disc: se salvează la următoarea salvare.
const nesalvateInainte = (loc) => { try { return fs.existsSync(path.join(loc, '.git')) ? require('./sincronizare').nesalvate(loc) : null; } catch { return null; } };
function salveazaLocul(loc, nume, A, inainte) {
  if (!inainte) return;
  try {
    const S = require('./sincronizare');
    S.salveazaCai(loc, `Interfața: ${nume}, ${A.semnatura || A.de}`, S.scrisDe(inainte, S.nesalvate(loc)));
  } catch { /* rămâne pentru salvarea următoare */ }
}

// Execută o operație din lista fixă. A = { de, client, sesiune, rol, semnatura }, ca la taskuri.
// Întoarce răspunsul operației ({ element, atinse, sterse, … }) sau { eroare: { cod, mesaj, camp, actual } }; nu aruncă.
// `atinse` sunt celelalte elemente a căror formă s-a schimbat (taskul următor, cazul care a înaintat, o etapă nouă),
// iar `sterse` cheile celor care nu mai există: se află comparând locul dinainte cu cel de după.
function executa(loc, nume, intrare = {}, A = {}) {
  try {
    if (!forma.OPERATII[nume]) {
      const tip = String(nume).split('.')[0];
      if (forma.TIPURI.includes(tip) && !SCRISE.includes(tip)) throw eroare('interzis', `„${nume}”: modelul organizației (macroprocese, procese, activități, divizii, roluri) nu se scrie prin contract; îl schimbă oamenii, cu asistentul, din chat sau din aplicație.`, 'operatie');
      throw eroare('validare', `„${nume}” nu e o operație a contractului. Lista: ${Object.keys(forma.OPERATII).join(', ')}.`, 'operatie');
    }
    if (A.de !== 'sistem' && !ACTOR.test(String(A.de))) throw eroare('validare', `Cine scrie („de”) e „om:<id>”, „rol:<id>” sau „asistent:<id>”, nu „${A.de}”.`, 'de');
    const gresit = forma.verificaIntrare(nume, intrare);
    if (gresit) throw eroare(gresit.cod, gresit.mesaj, gresit.camp);
    const inainte = new Map(toate(loc).map((e) => [e.cheie, JSON.stringify(e)]));
    const fisiereInainte = nesalvateInainte(loc);
    const { element, ...inPlus } = FACE[nume](loc, { ...intrare }, A);
    const dupa = toate(loc);
    const pe = new Map(dupa.map((e) => [e.cheie, e]));
    const r = {
      element: pe.get(element) || null,
      atinse: dupa.filter((e) => e.cheie !== element && inainte.get(e.cheie) !== JSON.stringify(e)),
      sterse: [...inainte.keys()].filter((c) => !pe.has(c)),
    };
    // un element din răspuns vine ca cheie și se înlocuiește cu elementul; un text (1.5: `mesaj`) rămâne text
    const felul = forma.OPERATII[nume].inPlus || {};
    for (const [camp, v] of Object.entries(inPlus)) r[camp] = typeof v === 'string' && felul[camp] === 'e' ? pe.get(v) || null : v;
    salveazaLocul(loc, nume, A, fisiereInainte);
    return r;
  } catch (e) {
    return eroarea(loc, nume, e);
  }
}

// 1.6 (diagrama, partea a doua): propunerile omului de la calculator și cele atașate observațiilor deschise, și procesul
// la o dată din trecut. Doar citire; păstrarea și renunțarea sunt ale serverului (`/server/propunere/…`), fiindcă
// scriu modelul, care nu se scrie prin operațiile contractului.
function propunerile(loc, { om, vie } = {}) {
  return { contract: VERSIUNE, propuneri: require('./propuneri').lista(loc, { eu: om || omulDeAici(loc).om, vie }) };
}
function procesLa(loc, id, la) {
  return { contract: VERSIUNE, ...require('./propuneri').procesLa(loc, id, la) };
}

// 1.12 (memoria agenților, §9): memoria întreagă a agentului unui rol, la cerere, când omul deschide pagina memoriei;
// cu `istoric`, doar istoricul caietului, cu căutarea în el. Doar citire. Un rol fără agent sau necunoscut: `inexistent`.
const CAUTA_MAX = 200;
function memoriaRolului(loc, rol, { istoric = false, cauta = '', acum = new Date() } = {}) {
  const r = ID.test(String(rol || '')) ? citesteRoluri(loc).find((x) => x.dir === rol) : null;
  if (!r || r.faraAgent) throw Object.assign(new Error(`Rolul „${rol}” nu are asistent în acest loc.`), { cod: 'inexistent', camp: 'rol' });
  if (String(cauta).length > CAUTA_MAX) throw Object.assign(new Error(`„cauta” are cel mult ${CAUTA_MAX} de caractere.`), { cod: 'validare', camp: 'cauta' });
  const personal = felulLocului(loc) === 'personal' ? loc : null;
  if (istoric) return { contract: VERSIUNE, rol: r.dir, istoric: memoriaAgentului.istoricul(loc, r.dir, { cauta, personal }) };
  return { contract: VERSIUNE, rol: r.dir, ...memoriaAgentului.memoria(loc, r.dir, { treapta: r.treapta, personal, acum }) };
}

// Lista operațiilor, pentru o interfață sau pentru om: numele, un rând de descriere și câmpurile intrării.
const operatii = () => Object.entries(forma.OPERATII).map(([nume, o]) => ({ nume, descriere: o.descriere, cere: Object.keys(o.cere), poate: Object.keys(o.poate) }));

// Cine scrie, din JSON-ul unei comenzi: „de” (implicit, omul de la calculator), cu „sesiune”, „rol” și „client”;
// restul e intrarea operației. Un rol personal scrie în organizație cu referința `asistent:<om>` și semnează cu
// numele din fișa lui, ca în `task.js`.
function cine(loc, json = {}) {
  const { de, sesiune, rol, client, ...intrare } = json;
  const { om } = omulDeAici(loc);
  // „sistem” e programul însuși (ceasul): o interfață nu scrie în numele lui; ajunge la validare ca actor necunoscut.
  const ref = de === undefined || de === null ? `om:${om}` : String(de) === 'sistem' ? 'sistem (nu e al unei interfețe)' : String(de);
  const m = /^(?:rol:personal-([a-z0-9-]+)|asistent:([a-z0-9-]+))$/.exec(ref);
  let A = { de: ref };
  if (m) {
    const functie = m[1] || 'asistent';
    // Fișa e în locul personal al omului de la acest calculator: semnătura ei e doar a asistentului lui, nu a
    // asistentului altui om (`asistent:madalina` scris de pe calculatorul lui Liviu).
    const alMeu = !m[2] || m[2] === om;
    const f = alMeu ? fisaPersonala(loc, functie) : {};
    A = { de: functie === 'asistent' ? `asistent:${m[2] || om}` : ref, semnatura: sir(f.semneaza) || sir(f.personaj) };
  }
  return { A: { ...A, client: sir(client) || (process.env.CLAUDECODE ? 'claude' : 'chat'), sesiune: sir(sesiune), rol: sir(rol) }, intrare };
}

module.exports = { VERSIUNE, ZILE_INCHISE, instantaneu, executa, operatii, cine, eroarea, activitateaMea, eAdmin, construieste, omul, omulInstantaneului, membrii, propunerile, procesLa, memoriaRolului, memoriaOrganizatiei, dimineataOmului, dimineataPeScurt, titluObservatie, sesiuniJurnal, instalarea };
