'use strict';
// Legăturile (§10, §13; cerute de Liviu pe 7 dec., după ușa Slack moartă în noaptea de 4 spre 5 dec., la 0:29, văzută
// abia după două zile): ce ține founderOS legat de lumea omului, pe acest calculator, citit de pe disc, fără model și
// fără rețea. Aplicația le arată discret, sub om, în subsolul lateral (macheta o, varianta A): gri cât merg toate,
// portocaliu cu ce s-a oprit; la clic, panoul „Legăturile”. (Nu e `nucleu/legaturi.js`: acela ține legăturile dintre
// fișierele Markdown, din v1.)
//
//  - ușile (Slack): din semnul lor de viață la un minut (`nucleu/usa.js`), cu repornirile de azi ale ceasului;
//  - WhatsApp: din `stare.json` al componentei (asociat sau nu, ultima sincronizare) și din `asociere.json` (asocierea
//    pornită din butonul „Asociază”: în curs sau cu rezultatul ei);
//  - un conector propriu cu autorizare (Gmail secundar): legat, cu adresa, sau de reconectat, din funcția lui `stare`;
//  - conectorii din contul Claude (Gmail, Calendarul, Drive): doar că sunt legați în cont. Un conector expirat se vede
//    abia când îl folosește o sesiune, deci rândul lor e cel mai slab și nu se face niciodată portocaliu;
//  - loginul Claude Code (11 dec.): cu ce pornește rolul fără om de față, din `claude auth status`
//    (`nucleu/login-claude.js`), doar unde pornește așa ceva pe acest calculator;
//  - ceasul: ultima bătaie a programării, din `.git/founderos-batai.ndjson` al locului personal;
//  - salvarea locului: ultima sincronizare a serverului (o dă serverul, din memorie).
// Textele pe limba omului le face pagina (`interfete/baza/pagina/logica.js`, `legaturi`); aici sunt doar date.

const fs = require('fs');
const path = require('path');
const C = require('./conectori');
const U = require('./usa');
const { locPersonal, dateLoc, locurile, membri, felulLocului } = require('./structura');

const PROGRAM = path.resolve(__dirname, '..');
// Ceasul bate din oră în oră; fără bătaie de atâta timp, cu aplicația deschisă, nu mai bate.
const CEAS_TACUT_MS = 3 * 60 * 60 * 1000;

// Ultimul rând al unui fișier ndjson care îndeplinește condiția; citește doar coada lui (fișierul crește cu fiecare bătaie).
function ultimulRand(f, conditie, coadaOcteti = 64 * 1024) {
  let text;
  try {
    const fd = fs.openSync(f, 'r');
    try {
      const n = fs.fstatSync(fd).size;
      const de = Math.max(0, n - coadaOcteti);
      const b = Buffer.alloc(n - de);
      fs.readSync(fd, b, 0, b.length, de);
      text = b.toString('utf8');
    } finally { fs.closeSync(fd); }
  } catch { return null; }
  const r = text.split('\n');
  for (let i = r.length - 1; i >= 0; i -= 1) {
    try { const o = JSON.parse(r[i]); if (o && conditie(o)) return o; } catch { /* rând tăiat sau stricat */ }
  }
  return null;
}

function usa(p, { env, acum }) {
  const s = U.stare(p, { env, acum });
  const azi = U.repornirileDeAzi(p.id, { env, acum: new Date(acum) });
  return {
    id: p.id, nume: p.nume, fel: 'usa', bine: s.merge, deCand: s.deCand, niciodata: s.niciodata,
    motiv: s.oprita ? s.oprita.motiv : null, deOm: !s.merge && !s.niciodata && !U.cazuta(s),
    reporniri: azi.n ? { n: azi.n, la: azi.la, cazutaLa: azi.cazutaLa, max: U.REPORNIRI_PE_ZI } : null,
    comanda: U.comandaPornire(p.id),
  };
}

const citesteJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const pidViu = (pid) => { if (!Number.isInteger(pid) || pid <= 0) return false; try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
// Ca în conectorul WhatsApp (`locuri.asociereInCurs`): fereastra 10 minute, verificarea sesiunii 5; mai vechi, procesul a căzut.
const ASOCIERE_MAX_MS = 20 * 60 * 1000;

// Doar dacă WhatsApp-ul e asociat pe acest calculator, din `stare.json` al componentei. O cere programul de instalare
// (7 dec.: WhatsApp-ul pus la nivelul 1, la „da”), prin `conector.js stare --json`, ca să sară peste asociere.
function asociereaWhatsapp(env = process.env) {
  const s = citesteJson(path.join(U.dirDate('whatsapp', env), 'cont', 'stare.json'));
  return { asociat: !!(s && s.asociat), asociat_la: s && s.asociat_la ? s.asociat_la : null };
}

// `asociere`: ultima asociere pornită (WhatsApp 1.2.7, `asociere.json`): în curs, cu ora, sau încheiată, cu rezultatul.
function whatsapp(p, personal, { env, acum }) {
  const dir = path.join(U.dirDate('whatsapp', env), 'cont');
  const s = citesteJson(path.join(dir, 'stare.json'));
  const sinc = s && s.sincronizare ? s.sincronizare : null;
  const a = citesteJson(path.join(dir, 'asociere.json'));
  let asociere = null;
  if (a && a.inceput) {
    const inCurs = a.stare === 'in_curs' && acum - Date.parse(a.inceput) < ASOCIERE_MAX_MS && pidViu(a.pid);
    asociere = {
      stare: inCurs ? 'in_curs' : a.stare === 'in_curs' ? 'cazuta' : String(a.stare || ''), inceput: a.inceput, sfarsit: a.sfarsit || null,
      mesaj: a.stare === 'eroare' && a.mesaj ? String(a.mesaj).slice(0, 300) : null,
    };
  }
  return {
    id: p.id, nume: p.nume, fel: 'whatsapp', bine: !!(s && s.asociat), asociatLa: s && s.asociat_la ? s.asociat_la : null,
    niciodata: !s || !s.asociat_la, deCand: s && !s.asociat ? s.actualizat || null : null,
    sincronizare: sinc ? { stare: sinc.stare || null, la: sinc.sfarsit || sinc.inceput || null } : null,
    // butonul „Asociază”: doar cu un pachet care își declară reconectarea (1.2.7); altfel, comanda de copiat
    reconectare: !!p.reconectare, asociere,
    comanda: `node "${path.join(p.dir, 'server', 'whatsapp.js')}" asociaza`,
  };
}

// ---------- Reconectarea, pornită din Legături (7 dec.; §10, §13) ----------
// Comanda pe care o pornește butonul: cea declarată în pachet (`reconectare`, WhatsApp: `whatsapp.js asociaza`) sau, la
// un conector cu `autorizare` fără câmp (Gmail secundar), `conecteaza`, cu contul legat înainte.
function comandaReconectarii(p, { env = process.env } = {}) {
  if (p.reconectare) return { fisier: path.join(p.dir, p.reconectare.fisier), args: [p.reconectare.comanda] };
  if (p.autorizare) {
    const f = path.join(p.dir, p.autorizare);
    let cont = null;
    try { cont = require(f).stare({ env }).cont; } catch { cont = null; }
    return { fisier: f, args: ['conecteaza', ...(cont ? ['--cont', cont] : [])] };
  }
  return null;
}

// Pe calculatorul omului, detașată, fără fereastră de consolă (ea deschide fereastra ei: pagina serviciului sau Chrome cu
// codul); ieșirea comenzii declarate, în `reconectare.log` din datele conectorului. Una singură odată pe conector, cât trăiește procesul:
// un al doilea clic primește `deja` (azi Gmail-ul ar fi deschis a doua pagină Google). → { pornit, deja, la } sau null.
const pornite = new Map();
function reconecteaza(p, { env = process.env, acum = Date.now(), spawn = require('child_process').spawn } = {}) {
  const c = comandaReconectarii(p, { env });
  if (!c) return null;
  const e = pornite.get(p.id);
  if (e) return { pornit: false, deja: true, la: e.la };
  // ieșirea doar pentru comanda declarată: `conecteaza` al autorizării scrie adresa paginii Google (cu clientul), deci
  // rămâne nescrisă, ca până acum (S146)
  let fd = 'ignore';
  if (p.reconectare) {
    const dir = U.dirDate(p.id, env);
    fs.mkdirSync(dir, { recursive: true });
    fd = fs.openSync(path.join(dir, 'reconectare.log'), 'w');
  }
  let copil;
  try { copil = spawn(process.execPath, [c.fisier, ...c.args], { detached: true, stdio: ['ignore', fd, fd], windowsHide: true, env }); } finally { if (fd !== 'ignore') fs.closeSync(fd); }
  const la = new Date(acum).toISOString();
  pornite.set(p.id, { la });
  const gata = () => pornite.delete(p.id);
  copil.on('exit', gata);
  copil.on('error', gata);
  copil.unref();
  return { pornit: true, deja: false, la };
}

// Un conector propriu cu autorizare la un serviciu (Gmail secundar, 7 dec.): starea o citește funcția lui `stare`, din
// fișierele lui din profilul omului (tokenul nu iese de acolo); „Reconectează” pornește `conecteaza` pe calculator.
// `acord`: legat, dar serviciul așteaptă acordul omului pentru o unealtă (Google, la citire, cerut într-o rulare fără
// om); rândul e portocaliu, fără buton: acordul se dă dintr-o sesiune.
function autorizare(p, { env }) {
  const f = path.join(p.dir, p.autorizare);
  const s = require(f).stare({ env });
  const acord = s.legat && s.acordCerut ? { unealta: s.acordCerut.unealta, la: s.acordCerut.la || null } : null;
  return {
    id: p.id, nume: p.nume, fel: 'autorizare', bine: !!s.legat && !acord, acord, cont: s.cont || null, niciodata: !!s.niciodata,
    deCand: s.legat ? s.legatLa || null : (s.eroare && s.eroare.la) || null, ultima: s.ultimaReusita || null,
    motiv: s.eroare && s.eroare.text ? String(s.eroare.text).slice(0, 300) : null,
    comanda: `node "${f}" conecteaza${s.cont ? ` --cont ${s.cont}` : ''}`,
  };
}

// ---------- Ceasul în cloud (9 dec.; §8, „Ceasul în cloud”; arhitectura, §8a punctul 14) ----------
// Ceasul din cloud lasă un rând pe zi în `memorie/ceas-cloud.md` al locului (`- <data și ora ISO>`), la prima bătaie a
// zilei; fișierul e în Git, deci calculatorul îl vede după sincronizare. Fără rând de 26 de ore, ceasul din cloud a
// tăcut. Fără fișier nu se știe de când e pus comutatorul: „încă n-a bătut”, nu „a tăcut”.
const CLOUD_TACUT_MS = 26 * 60 * 60 * 1000;
const CEAS_CLOUD = path.join('memorie', 'ceas-cloud.md');

// Ultima bătaie a ceasului din cloud într-un loc (ISO) sau null. O ia din nucleu (`ceas.ultimaBataieCloud`) când există;
// altfel citește coada fișierului.
function ultimaBataieCloud(loc) {
  try {
    const f = require('./ceas').ultimaBataieCloud;
    if (typeof f === 'function') {
      const r = f(loc);
      const v = r && typeof r === 'object' && !(r instanceof Date) ? r.la : r;
      const ms = v instanceof Date ? v.getTime() : Date.parse(v);
      return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
    }
  } catch { /* fără funcția nucleului: fișierul */ }
  let text = '';
  try {
    const fd = fs.openSync(path.join(loc, CEAS_CLOUD), 'r');
    try {
      const n = fs.fstatSync(fd).size;
      const de = Math.max(0, n - 4096);
      const b = Buffer.alloc(n - de);
      fs.readSync(fd, b, 0, b.length, de);
      text = b.toString('utf8');
    } finally { fs.closeSync(fd); }
  } catch { return null; }
  let max = NaN;
  for (const r of text.split('\n')) {
    const m = /^\s*-\s+(\S+)/.exec(r);
    const ms = m ? Date.parse(m[1]) : NaN;
    if (Number.isFinite(ms) && !(ms <= max)) max = ms;
  }
  return Number.isFinite(max) ? new Date(max).toISOString() : null;
}

// Ce așteaptă calculatorul într-un loc cu ceasul în cloud: procesele scadente a căror activitate cere calculator și,
// din 10 dec., taskurile de ștafetă (activitățile următoare ale unui caz deschis) care cer calculator. Același calcul
// ca al ceasului din cloud (`undeNuRuleaza`, judecat ca în cloud; la ștafetă, `stafeta` a ceasului, cu omul ceasului
// din cloud), fără nimic scris: ceasul sare asemenea rulări fără task nou și fără rând. Doar când locul are activități
// care cer calculator; `stari` citește istoricul Git al proceselor fără `creat_la`, deci rezultatul se ține 5 minute.
// Un rând de ștafetă are și `stafeta: true`, `task`, `caz` și `cazTitlu`.
// `doarAltaGazda` (un loc fără ceasul în cloud; raportul 151b, 6): doar pașii care așteaptă calculatorul altei gazde
// decât administratorul agenților („așteaptă calculatorul lui ana, …”); restul îi ia calculatorul administratorului.
const ASTEAPTA_MS = 5 * 60 * 1000;
const asteaptaTinut = new Map();
function asteaptaCalculatorul(loc, { acum = Date.now(), doarAltaGazda = false } = {}) {
  const k = `${path.resolve(loc)}${doarAltaGazda ? '\nalta' : ''}`;
  const t = asteaptaTinut.get(k);
  if (t && acum - t.la >= 0 && acum - t.la < ASTEAPTA_MS) return t.v;
  const Ce = require('./ceas');
  const model = require('./model');
  const out = [];
  try {
    if (Ce.undeRuleazaActivitatile(loc).some((x) => x.unde === 'calculator')) {
      for (const s of Ce.stari(loc, { acum: new Date(acum) })) {
        if (!s.restant || s.pauza || s.stare === 'pauza') continue;
        let a = null;
        try { const p = model.proces(loc, s.id); a = p.activitati[0] ? model.activitate(loc, p.id, p.activitati[0]) : null; } catch { a = null; }
        const motiv = a ? Ce.undeNuRuleaza(loc, a, { FOUNDEROS_CALCULATOR: 'cloud' }) : null;
        if (motiv) out.push({ proces: s.id, activitate: a.id, titlu: a.titlu || s.titlu, rol: a.rol || null, motiv });
      }
      const env = { FOUNDEROS_CALCULATOR: 'cloud' };
      const st = Ce.stafeta(loc, { om: Ce.omulCeasului(loc, env), acum: new Date(acum), pol: Ce.politica(loc), lista: Ce.randuri(loc), env });
      let caz = null;
      for (const y of st.amanate) {
        if (!/^așteaptă calculatorul[ :]/.test(String(y.motiv))) continue;
        let a = null;
        try { a = model.activitate(loc, y.id, y.activitate); } catch { a = null; }
        if (!caz) { try { caz = new Map(require('./cazuri').toate(loc).map((C) => [C.id, C.titlu])); } catch { caz = new Map(); } }
        out.push({ proces: y.id, activitate: y.activitate, titlu: (a && a.titlu) || y.titlu, rol: y.rol || null, motiv: y.motiv, stafeta: true, task: y.task, caz: y.caz, cazTitlu: caz.get(y.caz) || null });
      }
    }
  } catch { /* un loc stricat nu ascunde legăturile */ }
  const v = doarAltaGazda ? out.filter((y) => /^așteaptă calculatorul lui /.test(String(y.motiv))) : out;
  asteaptaTinut.set(k, { la: acum, v });
  return v;
}

// Un loc al omului, pentru rândul „Ceasul”: unde bate (calculator, cloud sau amândouă) și ultima bătaie din cloud.
// `om`: omul de la acest calculator. `cere` sunt doar pașii cu calculator pe care îi ia calculatorul lui (gazda lor e el;
// fără gazdă scrisă, administratorul agenților): pașii altei gazde nu-i cer acestui calculator nimic (raportul 151b, 5),
// dar se văd la `asteapta`, cu numele ei. Fără ceasul în cloud, într-o organizație, `asteapta` are doar pașii altei
// gazde (151b, 6): pe ai administratorului îi ia calculatorul lui, ca înainte.
function loculCeasului(l, { aici, acum, om = '' }) {
  const d = dateLoc(l);
  const personal = felulLocului(l) === 'personal';
  const x = { id: path.basename(l), nume: personal ? null : String(d.nume || path.basename(l)), personal, aici: path.resolve(l).toLowerCase() === path.resolve(aici).toLowerCase(), cloud: false };
  let cloud = false;
  try { cloud = require('./ceas').ceasInCloud(l); } catch { cloud = false; }
  if (!cloud && personal) return x;
  let pasi = [];
  try { pasi = require('./ceas').undeRuleazaActivitatile(l).filter((a) => a.unde === 'calculator'); } catch { pasi = []; }
  if (!cloud) {
    const alta = !personal && pasi.some((a) => a.gazda) ? asteaptaCalculatorul(l, { acum, doarAltaGazda: true }) : [];
    return alta.length ? { ...x, asteapta: alta } : x;
  }
  const admin = String(d.admin_agenti || '');
  const alMeu = (a) => personal || !om || (a.gazda ? a.gazda === om : admin === om);
  const cere = [...new Set(pasi.filter(alMeu).flatMap((a) => a.cere))];
  const ultimaCloud = ultimaBataieCloud(l);
  return { ...x, cloud: true, cere, ultimaCloud, tacut: !!ultimaCloud && acum - Date.parse(ultimaCloud) > CLOUD_TACUT_MS, asteapta: pasi.length ? asteaptaCalculatorul(l, { acum }) : [] };
}

// Ceasul omului: pe calculator, ca înainte (bătaia frânei din locul personal); din 9 dec., și locurile omului de sub
// rădăcină (`locuri`), fiecare cu comutatorul lui. Cât niciun loc nu are ceasul în cloud, totul e ca înainte. Cu măcar
// unul, calculatorul contează doar dacă mai are ceva de bătut (un loc fără cloud sau o activitate care cere calculator);
// un ceas din cloud tăcut face rândul portocaliu.
function ceas(personal, { env, acum, loc = personal, om = null }) {
  let ales = '';
  try { ales = String(dateLoc(personal).calculator_ceas || ''); } catch { ales = ''; }
  const aici = require('./ceas').calculatorul(env);
  const u = ultimulRand(path.join(personal, '.git', 'founderos-batai.ndjson'), (o) => o.origine === 'frana');
  const ultima = u && u.ts ? u.ts : null;
  const mod = u && u.mod && u.mod !== 'auto' && u.mod !== 'lipsa' ? u.mod : null;
  const tacut = !ultima || acum - Date.parse(ultima) > CEAS_TACUT_MS;
  // pe alt calculator: nu e treaba acestuia; fără niciun calculator ales, ceasul nu bate nicăieri
  const bineCalc = !!ales && (ales !== aici || (!tacut && !mod));
  let locuri = [];
  let omAici = om;
  if (!omAici) { try { omAici = require('./om').omulDeAici(personal).om; } catch { omAici = ''; } }
  try { locuri = locurile(personal).filter((l) => !om || felulLocului(l) === 'personal' || membri(l).includes(om)).map((l) => loculCeasului(l, { aici: loc, acum, om: omAici })); } catch { locuri = []; }
  const cuCloud = locuri.some((l) => l.cloud);
  const calcCerut = !cuCloud || locuri.some((l) => !l.cloud || l.cere.length);
  const bine = (bineCalc || !calcCerut) && !locuri.some((l) => l.tacut);
  return { id: 'ceas', fel: 'ceas', bine, ales: ales || null, aici: !!ales && ales === aici, ultima, mod, comanda: `node "${path.join(PROGRAM, 'ceas.js')}" ceas --aici`, locuri, calcCerut };
}

// ---------- Loginul Claude Code (11 dec.; §13, „Loginul Claude Code”; §19, 139) ----------
// Ce pornește singur pe acest calculator (rutinele ceasului, prin `ceas.js agent`; răspunsurile ușilor) rulează prin
// `claude -p`, cu loginul liniei de comandă, nu cu al aplicației Claude, pe care îl folosește programarea ceasului.
// Rândul vine din ultima citire a lui `claude auth status` (`nucleu/login-claude.js`); `expira_curand` se socotește aici,
// din `expira`, fără comandă nouă.
// `pentru`: ce pornește aici cu acest login: ceasul (bate aici și are de lucru pe calculator) și ușile, pe nume.
function loginClaude(o, { acum, pentru }) {
  const K = require('./login-claude');
  const s = K.stare(o, acum);
  return {
    id: 'claude-code', fel: 'login', bine: s === 'conectat' || s === 'nu_stiu', stare: s,
    expira: o && o.conectat ? o.expira : null, verificat: o ? o.la : null, comanda: 'claude auth login', pentru,
  };
}
// Rândul contează doar când pe acest calculator pornește rolul fără om de față: ceasul bate aici și are de pornit ceva
// pe calculator, sau e instalată o ușă.
const conteazaLoginul = (c, canale) => !!(c && c.aici && c.calcCerut) || canale.some((x) => x.fel === 'usa');

// `sincronizare`: { rezultat, motiv, la, reusita } de la server (ultima sincronizare și ultima reușită), sau null.
function salvarea(sincronizare) {
  const r = sincronizare && sincronizare.rezultat;
  return {
    id: 'salvarea', fel: 'salvarea', bine: !['oprit', 'offline', 'eroare'].includes(r), rezultat: r || null,
    motiv: sincronizare && sincronizare.motiv ? String(sincronizare.motiv).slice(0, 300) : null,
    la: sincronizare && sincronizare.la ? sincronizare.la : null, reusita: sincronizare && sincronizare.reusita ? sincronizare.reusita : null,
  };
}

// → { canale: [...], programul: [claude-code?, ceas, salvarea], rele: număr }
// `om`: omul de la calculator; locurile ceasului sunt doar ale lui (personalul și organizațiile în care e membru).
// `login`: citirea loginului Claude Code (testele); altfel, fișierul lui, cu reîmprospătarea pornită în fundal.
function stare(loc, { env = process.env, acum = Date.now(), sincronizare = null, config = null, om = null, login } = {}) {
  let personal = null;
  try { personal = locPersonal(loc); } catch { personal = null; }
  if (personal && !fs.existsSync(personal)) personal = null;
  const canale = [];
  if (personal) {
    const cfg = config || C.configClaude();
    for (const p of C.toate(personal)) {
      try {
        if (p.forma === 'propriu' && p.usa && p.instalat) canale.push(usa(p, { env, acum }));
        else if (p.forma === 'propriu' && p.id === 'whatsapp') canale.push(whatsapp(p, personal, { env, acum }));
        else if (p.forma === 'propriu' && p.autorizare && p.instalat) canale.push(autorizare(p, { env }));
        else if (p.forma === 'cont') {
          // din contul Claude (8 dec.): legat, de reconectat („Needs authentication”) sau „nu se poate verifica”, fără
          // nicio sursă; unul care nu e în cont nu se arată
          const s = C.stareConector(p, cfg);
          const k = cfg.conectoriCont;
          if (s) canale.push({ id: p.id, nume: p.nume, fel: 'cont', stare: s, bine: s !== 'de_reconectat', ...(k && k.la && s !== 'nu_stiu' ? { verificat: k.la } : {}) });
        }
      } catch { /* un conector stricat nu ascunde restul */ }
    }
  }
  const ordine = { usa: 0, whatsapp: 1, autorizare: 2, cont: 3 };
  canale.sort((a, b) => ordine[a.fel] - ordine[b.fel]);
  const c = personal ? ceas(personal, { env, acum, loc, om }) : null;
  let l = null;
  if (conteazaLoginul(c, canale)) {
    let o = login;
    if (o === undefined) {
      const K = require('./login-claude');
      try { o = K.citeste(env); } catch { o = null; }
      K.reimprospateazaInFundal({ env, acum });
    }
    l = loginClaude(o, { acum, pentru: { ceas: !!(c && c.aici && c.calcCerut), usi: canale.filter((x) => x.fel === 'usa').map((x) => x.nume) } });
  }
  const programul = [...(l ? [l] : []), ...(c ? [c] : []), salvarea(sincronizare)];
  return { canale, programul, rele: [...canale, ...programul].filter((x) => !x.bine).length };
}

const EXPIRA_CURAND_MS = require('./login-claude').EXPIRA_CURAND_MS;

module.exports = { stare, asociereaWhatsapp, ultimulRand, comandaReconectarii, reconecteaza, CEAS_TACUT_MS, CLOUD_TACUT_MS, EXPIRA_CURAND_MS, ultimaBataieCloud, asteaptaCalculatorul };
