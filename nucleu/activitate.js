'use strict';
// „Activitatea mea” peste toate locurile omului (pachetul 19), doar citire: ce îi revine omului de la calculator în
// fiecare loc de pe acest calculator (locul personal și organizațiile de sub aceeași rădăcină) în care e membru.
// Din v1 (`punte/activitate.js`, Puntea V4, „activitatea mea peste OS-uri”), redus la ce are v2 în instantaneu:
//   de_facut     taskurile deschise de care răspunde („taskurile mele” ale fiecărui loc);
//   te_asteapta  taskurile deschise ale altora în care are ceva de făcut: verificator, participant, cel care continuă
//                sau un pas din checklist al lui (aceeași regulă ca „te așteaptă” din interfața de bază);
//   delegate     taskurile deschise cerute de el, cu alt responsabil.
// Un loc se citește doar dacă omul e în `membri.yaml` al lui (v1, `cineSunt`). Se citesc doar taskurile, prin
// instantaneu; nu se întorc căi, iar un loc care nu se poate citi se spune cu un motiv general (v1: mesajul unei
// erori poate conține căi). Scrierea rămâne în locul taskului, din interfața lui.

const fs = require('fs');
const path = require('path');
const C = require('./contract');
const { locurile, membri, dateLoc, locPersonal } = require('./structura');

const DESCHIS = ['de_facut', 'in_lucru', 'asteapta', 'de_verificat'];
const MAX_PE_LOC = 200;
const MOTIV_EROARE = 'datele nu se pot citi acum';
const PROGRAM = path.resolve(__dirname, '..', 'interfata.js');

const scurt = (t) => ({ cheie: t.cheie, id: t.id, titlu: t.titlu, stare: t.stare, termen: t.campuri.termen || null, prioritate: t.campuri.prioritate || null, responsabil: t.responsabil });

// ---------- Pagina omului (nivelul 1, §13): „Activitatea mea”, adunată din toate locurile omului ----------
// Din fiecare organizație, exact ce arată „Activitatea mea” a ei (`vederi.activitateaMea`): observațiile de care se
// ocupă, taskurile născute din observații și din livrabile, livrabilele lui și cele de acceptat, proiectele lui,
// schimbările de model cerute. Din locul personal, taskurile lui, de la ziua lor (`ziLucru`). Fiecare rând spune de
// unde vine („din Jurnal”, „din proiectul „…””) și pagina lui din aplicația locului (`#/…`). Nimic nu se copiază.
const STARE_RAND = { noua: 'de analizat', analizata: 'de analizat', de_acceptat: 'de acceptat', in_lucru: 'în lucru', de_facut: 'de făcut', propus: 'propus', activ: 'activ', asteapta: 'așteaptă', de_verificat: 'de verificat' };
const PAGINA = { observatie: (e) => `#/observatie/${e.id}`, task: (e) => `#/task/${e.id}`, proiect: (e) => `#/proiect/${e.id}`, livrabil: (e) => `#/livrabil/${e.id}` };

// De unde vine un rând al locului personal (Liviu, 26 nov.: „să scrie de unde vine taskul: email…, WhatsApp, grupul”),
// după „personal”: taskul păstrat dintr-o rulare a asistentului ia începutul notei propunerii („email de la Ana”,
// „grupul Blocul”; cele din procesul de seară de dinainte de 26 nov. numeau doar grupul, deci „WhatsApp, <grup>”);
// cel scris de asistent, „de la <personaj>”; propunerea de schimbare, „de la <cine a scris-o>”. null: nimic de spus.
// `sursa(loc, inst)` întoarce funcția pe element; citirile de pe disc (taskul rulării, pagina cazului) se țin minte.
function sursa(loc, inst) {
  const actori = new Map((inst.actori || []).map((a) => [a.ref, a.nume]));
  const personaj = (ref) => { const x = actori.get(ref); return x ? String(x).split(/\s*[(,]/)[0].trim() : null; };
  const pagini = new Map();
  const propuneri = (runId) => {
    if (pagini.has(runId)) return pagini.get(runId);
    let r = { proces: null, propuse: [] };
    try {
      const t = require('./taskuri').gaseste(loc, runId);
      const c = require('./cazuri').gaseste(loc, t.caz);
      const pagina = fs.readFileSync(path.join(loc, c.cale.replace(/\.md$/, ''), `${c.proces}.md`), 'utf8');
      r = { proces: c.proces, propuse: require('./agentul').propuse(null, pagina) };
    } catch { /* fără pagină: nimic de spus */ }
    pagini.set(runId, r);
    return r;
  };
  return (e) => {
    if (e.tip === 'observatie') return e.campuri.de ? (personaj(e.campuri.de) ? `de la ${personaj(e.campuri.de)}` : null) : null;
    if (e.tip !== 'task') return null;
    const m = /^propus:(t-[a-z0-9-]+)\/(\d+)$/.exec(String(e.campuri.creare || ''));
    if (m) {
      const p = propuneri(m[1]);
      const x = p.propuse[Number(m[2]) - 1];
      const unde = x && x.nota ? x.nota.split(/\s+·\s+/)[0].trim() : null;
      if (!unde) return null;
      if (/^(grupul|whatsapp)\b/i.test(unde)) return `WhatsApp, ${unde.replace(/^whatsapp[,:]?\s*/i, '')}`;
      if (/^e-?mail\b/i.test(unde)) return unde;
      return p.proces === 'seara' ? `WhatsApp, ${unde}` : unde;
    }
    if (/^asistent:/.test(String(e.campuri.creataDe || ''))) {
      const ap = (inst.om && inst.om.agentPersonal) || null;
      return ap && ap.personaj ? `de la ${ap.personaj}` : null;
    }
    return null;
  };
}

// 19 dec. (punctul 6): sursa rândului unui task de organizație născut din propunerea asistentului omului (cheia de
// creare `propus:<task>/<n>`): citită din locul personal al omului, de pe acest calculator; nimic nu se scrie în
// organizație. Celelalte rânduri ale organizației n-au sursă.
function sursaDinPersonal(loc, inst) {
  let personal = null;
  try { personal = locPersonal(loc); } catch { personal = null; }
  if (!personal || !fs.existsSync(path.join(personal, 'loc.yaml'))) return () => null;
  const din = sursa(personal, inst);
  return (e) => (e.tip === 'task' && /^propus:/.test(String(e.campuri.creare || '')) ? din(e) : null);
}
// Locul dorit al unui task personal păstrat dintr-o propunere când organizația nu era pe acest calculator: din alegerea
// „pastreaza” de pe taskul rulării (`dorit`). → { nume, id, pentruCe } sau null.
function tineDeDin(loc) {
  const T = require('./taskuri');
  const rulari = new Map();
  let stiute = null;
  return (e) => {
    const m = /^propus:(t-[a-z0-9-]+)\/(\d+)$/.exec(String(e.campuri.creare || ''));
    if (!m) return null;
    if (!rulari.has(m[1])) { try { rulari.set(m[1], T.gaseste(loc, m[1]).istoric); } catch { rulari.set(m[1], []); } }
    const { unde } = T.pastrareaPropunerii(rulari.get(m[1]), e.campuri.creare);
    if (!unde || !unde.dorit || unde.task !== e.id) return null;
    if (!stiute) { try { stiute = require('./destinatii').stiute(loc); } catch { stiute = []; } }
    const o = require('./destinatii').dupaNume(unde.dorit.unde, stiute);
    return { nume: unde.dorit.unde, id: o ? o.id : null, pentruCe: unde.dorit.pentruCe || null };
  };
}

function randurile(inst, om, azi, deUndeVine = () => null, tineDe = () => null) {
  const pe = new Map(inst.elemente.map((e) => [e.cheie, e]));
  const personal = inst.loc.fel === 'personal';
  const proiectul = (e) => { let x = e; while (x && x.tip !== 'proiect') x = pe.get(x.parinte); return x || null; };
  // un task închide o observație cu „un task”: observația îl ține în `legatura`
  const dinObservatie = new Set(inst.elemente.filter((o) => o.tip === 'observatie' && o.campuri.urmare === 'task' && o.campuri.legatura).map((o) => o.campuri.legatura));
  const deUnde = (e) => {
    // în locul personal, Jurnalul e al propunerilor de schimbare ale asistentului: rândul e „personal”, cu cine a scris-o
    if (e.tip === 'observatie') return personal ? 'personal' : 'din Jurnal';
    if (e.tip === 'proiect') return 'din Sistemul de Creștere';
    const p = proiectul(e);
    if (e.tip === 'livrabil') return p ? `din proiectul „${p.titlu}”` : 'din Sistemul de Creștere';
    if (dinObservatie.has(e.id)) return personal ? 'personal' : 'din Jurnal';
    if (p) return `din proiectul „${p.titlu}”`;
    if (e.campuri.caz) {
      const c = pe.get(`caz:${e.campuri.caz}`); const pr = c ? pe.get(c.parinte) : null;
      // 1.26: taskul unui caz fără ștafetă spune și cazul, ca omul să știe la ce lucrează
      if (c && c.campuri.faraStafeta === true) return pr ? `din cazul „${c.titlu}” · ${pr.titlu}` : `din cazul „${c.titlu}”`;
      return pr ? `din procesul „${pr.titlu}”` : 'dintr-un caz';
    }
    return personal ? 'personal' : 'task';
  };
  // 19 dec. (punctul 6): într-o organizație, rândul taskului născut din propunerea asistentului omului are și el
  // `sursa`, citită din locul lui personal (`deUndeVine`); în locul personal, taskul păstrat aici fiindcă organizația
  // dorită nu era pe calculator are `tineDe` ({ nume, id, pentruCe }).
  const rand = (e) => {
    const s = personal ? null : deUndeVine(e);
    const tine = personal && e.tip === 'task' ? tineDe(e) : null;
    return {
      cheie: e.cheie, tip: e.tip, id: e.id, titlu: e.titlu, stare: e.stare, eticheta: STARE_RAND[e.stare] || null, din: deUnde(e), pagina: PAGINA[e.tip](e),
      ...(personal ? { sursa: (dinObservatie.has(e.id) ? 'din propunerile de schimbare' : deUndeVine(e)) || null } : s ? { sursa: s } : {}),
      ...(tine ? { tineDe: tine } : {}),
      versiune: e.versiune, termen: e.campuri.termen || null, ziLucru: e.campuri.ziLucru || null, durataMin: Number.isInteger(e.campuri.durataMin) ? e.campuri.durataMin : null,
    };
  };
  const chei = (inst.vederi.activitateaMea || []).filter((k) => pe.has(k) && PAGINA[pe.get(k).tip]);
  const toate = chei.map((k) => pe.get(k));
  // taskurile de la o zi viitoare apar de la ziua lor; în locul personal se numără cele de mâine
  const deAzi = toate.filter((e) => e.tip !== 'task' || !e.campuri.ziLucru || e.campuri.ziLucru <= azi);
  const maine = new Date(`${azi}T12:00:00Z`); maine.setUTCDate(maine.getUTCDate() + 1);
  const ziMaine = maine.toISOString().slice(0, 10);
  return {
    randuri: deAzi.map(rand),
    maine: toate.filter((e) => e.tip === 'task' && e.campuri.ziLucru === ziMaine).length,
  };
}
const ziLocala = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dupaTermen = (a, b) => String(a.termen || '9999').localeCompare(String(b.termen || '9999'));

function teAsteapta(t, eu) {
  const c = t.campuri;
  if (c.verificator === eu) return t.stare === 'de_verificat' ? 'de verificat de tine' : 'tu verifici';
  if (c.continua === eu) return 'continui tu';
  if ((c.participanti || []).includes(eu)) return 'participi';
  if ((c.pasi || []).some((p) => !p.gata && p.executant === eu)) return 'ai un pas';
  return null;
}

// 1.26: rândurile grupei „Lucrate în afara <sistem>” (vederea `inAfara` a instantaneului): cazul, procesul, sistemul
// (id și nume, pentru titlul grupei), cine l-a deschis și când. Programul nu face niciun task pentru ele.
function inAfaraRanduri(inst) {
  const pe = new Map(inst.elemente.map((e) => [e.cheie, e]));
  const actori = Object.fromEntries(inst.actori.map((a) => [a.ref, a.nume]));
  return ((inst.vederi && inst.vederi.inAfara) || []).filter((k) => pe.has(k)).map((k) => {
    const c = pe.get(k); const pr = pe.get(c.parinte);
    return {
      cheie: c.cheie, id: c.id, titlu: c.titlu, proces: c.campuri.proces, procesTitlu: pr ? pr.titlu : c.campuri.proces,
      sistem: c.campuri.inAfara.sistem, sistemNume: c.campuri.inAfara.nume,
      deschisDe: actori[c.campuri.deschisDe] || String(c.campuri.deschisDe || '').replace(/^[a-z]+:/, ''), deschisLa: c.campuri.deschisLa,
    };
  });
}

// Un loc: ce îi revine omului în el. Fără verificarea instalării: rândurile n-o folosesc, iar ea pornea zeci de procese
// git la fiecare citire, în fiecare loc al omului (2 dec.: 59 de procese la trei locuri).
function inLoc(loc, om, acum = new Date()) {
  const inst = C.instantaneu(loc, { inchise: 0, om, acum, instalarea: () => null });
  const eu = `om:${om}`;
  const actori = Object.fromEntries(inst.actori.map((a) => [a.ref, a.nume]));
  const nume = (ref) => actori[ref] || String(ref || '').replace(/^[a-z]+:/, '');
  const deschise = inst.elemente.filter((e) => e.tip === 'task' && DESCHIS.includes(e.stare) && !e.campuri.cos);
  const deFacut = deschise.filter((t) => t.responsabil === eu).map(scurt);
  const asteapta = deschise.filter((t) => t.responsabil !== eu).map((t) => [t, teAsteapta(t, eu)]).filter(([, de]) => de)
    .map(([t, de]) => ({ ...scurt(t), de, cine: nume(t.responsabil) }));
  const delegate = deschise.filter((t) => t.responsabil !== eu && t.campuri.solicitant === eu && !teAsteapta(t, eu)).map((t) => ({ ...scurt(t), cine: nume(t.responsabil) }));
  return {
    de_facut: deFacut.sort(dupaTermen).slice(0, MAX_PE_LOC),
    te_asteapta: asteapta.sort(dupaTermen).slice(0, MAX_PE_LOC),
    delegate: delegate.sort(dupaTermen).slice(0, MAX_PE_LOC),
    // 1.26: grupa „Lucrate în afara <sistem>”, a responsabilului procesului: cazurile fără răspuns, cele mai vechi întâi
    in_afara: inAfaraRanduri(inst),
    nume: inst.loc.nume, fel: inst.loc.fel, proba: inst.loc.proba,
    // atelierul (`atelier: true` în loc.yaml, §13): locul în care se face ceva pentru founderOS, cum e locul pachetelor.
    // Rândurile lui vin în „Activitatea mea”, dar Pagina omului nu îl numără la „Organizațiile mele” (Liviu, 22 nov.:
    // după onboarding, fără nicio organizație făcută, vedea „Pachetele founderOS” acolo).
    atelier: dateLoc(loc).atelier === true,
    // nivelul 1: rândurile Paginii omului și nivelul locului, arătat discret lângă organizație
    ...randurile(inst, om, ziLocala(acum), inst.loc.fel === 'personal' ? sursa(loc, inst) : sursaDinPersonal(loc, inst), inst.loc.fel === 'personal' ? tineDeDin(loc) : undefined), nivel: inst.loc.nivel,
  };
}

// Locurile omului de pe acest calculator, în ordinea din pagină: întâi cel servit, apoi celelalte în care e membru.
function locurileOmului(curent, om) {
  const aici = fs.realpathSync(curent);
  const toate = locurile(aici).map((l) => { try { return fs.realpathSync(l); } catch { return l; } });
  const ordonate = [aici, ...toate.filter((l) => l.toLowerCase() !== aici.toLowerCase())];
  return { aici, ale: ordonate.filter((loc) => membri(loc).includes(om)) };
}

const comandaPentru = (loc, port) => `node "${PROGRAM}" porneste --loc "${loc}" --port ${port} --deschide`;

// Toate locurile omului de pe acest calculator; `curent` e locul servit (primul în listă). `port(loc)` dă portul din
// comanda de deschidere a altui loc; fără el (apelurile fără server), porturile se numără de la 3231.
// `adresa(loc)`: adresa aplicației altui loc, când serverul ei merge deja (Pagina omului o deschide dintr-un clic);
// altfel null, și rămâne comanda.
function activitatea(curent, om, { port = null, adresa = () => null, acum = new Date() } = {}) {
  const { aici, ale } = locurileOmului(curent, om);
  const r = [];
  for (const loc of ale) {
    const id = path.basename(loc);
    // ce scrie omul în alt loc, scrie din interfața acelui loc, pe alt port
    const comanda = loc === aici ? null : comandaPentru(loc, port ? port(loc) : 3231 + r.length);
    const unde = { id, curent: loc === aici, comanda, adresa: loc === aici ? null : adresa(loc) };
    try { r.push({ ...unde, ...inLoc(loc, om, acum) }); } catch { r.push({ ...unde, eroare: MOTIV_EROARE }); }
  }
  // alegerea omului pentru ateliere (`personal\setari.yaml`): pagina le numără la organizații doar când sunt „aratate”
  return { om, locuri: r, ateliere: require('./setari').citeste(aici).ateliere };
}

// Porturile din comenzi (raportul 20: se propuneau fără să se știe dacă sunt libere; pe al doilea calculator, portul
// propus pentru locul personal era chiar al paginii deschise). Un loc a cărui interfață merge deja primește portul ei:
// pornirea o recunoaște și doar deschide browserul. Celelalte primesc, de la 3231 în sus, primul port pe care nu-l ține
// nici pagina de acum, nici alt server pornit, și pe care `liber` îl găsește liber pe calculator.
async function activitateaCuPorturi(curent, om, { portAici = null, pornite = [], liber = async () => true } = {}) {
  const { aici, ale } = locurileOmului(curent, om);
  const real = (x) => { try { return fs.realpathSync(x).toLowerCase(); } catch { return path.resolve(String(x)).toLowerCase(); } };
  const ocupate = new Set([portAici, ...pornite.map((s) => s.port)].filter((x) => x != null).map(Number));
  const porturi = new Map();
  const merg = new Set();
  let p = 3231;
  for (const loc of ale) {
    if (loc === aici) continue;
    const merge = pornite.find((s) => real(s.loc) === real(loc));
    if (merge) { porturi.set(loc, Number(merge.port)); merg.add(loc); continue; }
    while (ocupate.has(p) || !(await liber(p))) p++;
    porturi.set(loc, p);
    ocupate.add(p);
  }
  return activitatea(curent, om, { port: (loc) => porturi.get(loc), adresa: (loc) => (merg.has(loc) ? `http://127.0.0.1:${porturi.get(loc)}/` : null) });
}

module.exports = { activitatea, activitateaCuPorturi, inLoc, randurile, locurileOmului, inAfaraRanduri };
