'use strict';
// Somnul (docs/memoria-agentilor.md §6 „Noaptea”): programul care face din conversații memoria agenților. Neutru de
// platformă: modelul vine injectat, ca o funcție fără unelte, `cheama({ fel, clasa, instructiuni, text, schema })`, și
// întoarce un obiect; tot ce se scrie scrie programul. Pașii, pe loturi (un lot e al unui agent):
//   1. ce e nou (`sursa-somnului.js`); fără nimic nou și fără nicio parte peste margine, modelul nu pornește;
//   2. pachetul lotului, cu notele pe care le are deja agentul și notele zilei;
//   3. extragerea (`somn-apeluri.js`): candidații;
//   4. verificarea și așezarea, în program: adaugă, întărește, înlocuiește, urcă, coboară, retrage;
//   5. o temă peste pagină: întâi contopirea (un apel pe temă), apoi coborârea până încape; o contopire o poate propune
//      și extragerea, ca înlocuire a mai multor note cu una;
//   6. nota somnului (`memorie/somn/<data>.md`): fiecare mișcare, cu discuția și vorbele omului;
//   7. semnul, mutat lot cu lot, doar după ce așezarea lotului a reușit. Un lot căzut se desface întreg.
// La sfârșit: extrasul din profil (când profilul s-a schimbat) și cuprinsul temelor.
//
//   areCeva(loc, opt)                              adevărat dacă somnul are de lucru
//   ruleaza(loc, { cheama, personal, azi, maxLoturi = 4, om, numeOm, agenti })   → rezumatul
//   ceAmInvatat(loc, { de, pana })                 → { n, randuri } pentru „Ce am învățat ieri”
//   drumulNotei(loc, nume)                         → mișcările unei note, din toate notele somnului

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { cale, felulLocului, ziLocala, dateLoc, citesteYaml } = require('./structura');
const note = require('./note');
const C = require('./caiet');
const T = require('./trepte');
const S = require('./sursa-somnului');
const A = require('./somn-apeluri');
const D = require('./somn-asezare');
const K = require('./cunoastere');
const H = require('./decizii');
const TD = require('./tin-de');
const { slug } = require('./om');

// Lotul organizației (memoria organizației §5): discuțiile fără agent, cu notele zilei ale locului. În nota somnului
// secțiunea lui se numește așa.
const ORGANIZATIA = 'organizatie';
const ASISTENT_PERSONAL = 'personal-asistent';
const PAGINA_IMPLICITA = 'diverse';

const CITIT = 'din conținut citit';
const RANG = { om: 3, sursa: 2, dedus: 1 };
const rang = (p) => RANG[note.cheiaProvenientei(p)] || 0;
const cheie = (p) => note.cheiaProvenientei(p);
const dinCitit = (n) => (n.alte || []).some((x) => note.fara(x) === note.fara(CITIT));
const TEMA_IMPLICITA = 'diverse';
const DATA = /\d{4}-\d{2}-\d{2}/;
// Ce nu intră în memorie oricât ar insista modelul: chei, tokenuri, numere de card sau de cont, parole scrise.
const SECRETE = [/\b(?:sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|xox[abprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16})\b/, /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}\b/, /\b(?:\d[ -]?){13,19}\b/, /\b(?:parol[aăe]|password|pin)\s*[:=]\s*\S+/i];
const areSecret = (t) => SECRETE.some((r) => r.test(String(t)));

// ---------- Agenții locului ----------

function roluriLoc(loc) {
  try { return require('./harta').citesteRoluri(loc).filter((r) => !r.faraAgent); } catch { return []; }
}

// Rândurile notelor zilei: elementele de listă din `caiet.md`; restul (titlul, textul de sus) e antetul și rămâne.
function randuriZilei(loc, agent) {
  const doc = C.citesteParte(loc, agent, 'zilei');
  const r = [];
  doc.randuri.forEach((rand, i) => {
    if (!/^\s*[-*]\s+\S/.test(rand)) return;
    r.push({ id: `z-${r.length + 1}`, i, rand, nota: note.citesteRand(rand, { coada: false }) });
  });
  return { doc, randuri: r };
}

// Ce parte a caietului unui agent a trecut de margine (notele zilei: orice rând rămas e peste marginea lor, fiindcă
// somnul le golește).
function peste(loc, agent, treapta) {
  const m = T.margini(treapta);
  const motive = [];
  if (randuriZilei(loc, agent).randuri.length) motive.push('notele zilei de așezat');
  const pdr = C.citesteParte(loc, agent, 'pe-de-rost');
  if (pdr.note.length > m.peDeRost) motive.push(`pe de rost are ${pdr.note.length} rânduri, peste ${m.peDeRost}`);
  const teme = C.teme(loc, agent);
  if (teme.length > m.teme) motive.push(`${teme.length} teme, peste ${m.teme}`);
  for (const t of teme) { const p = C.citesteParte(loc, agent, t); if (p.caractere > m.paginaTemei) motive.push(`tema „${t}” are ${p.caractere} de caractere`); }
  return motive;
}

// ---------- 1. Are ceva de lucru? ----------

function areCeva(loc, { semn, numeOm = null } = {}) {
  const p = S.pachet(loc, { semn, numeOm });
  if (p.loturi.length || p.doarSemn.length) return true;
  if (areOrganizatia(loc)) return true;
  const roluri = roluriLoc(loc);
  if (roluri.some((r) => peste(loc, r.id, r.treapta).length > 0)) return true;
  const toate = miscarile(loc);
  return roluri.some((r) => rescrise(loc, r.id, toate).length > 0);
}

// ---------- Nota somnului: scrierea și citirea ----------

const MISCARE = /^- \*\*([^*]+)\*\* `(n-[a-z0-9]{4,16})` ([^:]*): (.*)$/;
const DETALII = /^ {2}- (spus de om|verificat în sursă|dedus de model)(.*)$/;
const AGENT = /^## ([a-z0-9][a-z0-9-]{0,63})(?: · .*)?$/;
// „ține de”: un fapt despre o organizație a omului, pus în lista „Țin de <organizație>” a locului personal; nu e o
// notă învățată, deci nu intră în „Ce am învățat ieri”.
const CONTOR = { adaugă: 'adaugate', întărește: 'intarite', înlocuiește: 'inlocuite', urcă: 'urcate', coboară: 'coborate', retrage: 'retrase', contopește: 'contopite', 'ține de': 'tinDe' };

function jurnalNou(agent, eticheta) {
  const numar = { adaugate: 0, intarite: 0, inlocuite: 0, urcate: 0, coborate: 0, retrase: 0, contopite: 0, respinse: 0, neasezate: 0, tinDe: 0 };
  const randuri = [];
  const miscari = [];
  return {
    agent, eticheta, randuri, numar, miscari,
    miscare(verb, nume, unde, text, { prov = null, conv = null, vorbe = null } = {}) {
      randuri.push(`- **${verb}** \`${nume}\` ${unde}: ${note.textScris(text)}`);
      const d = [prov ? note.provenienta(prov) : null, conv ? `discuția \`${conv}\`` : null, vorbe ? `vorbele: ${note.textScris(vorbe)}` : null].filter(Boolean);
      if (d.length && prov) randuri.push(`  - ${d.join(' · ')}`);
      if (CONTOR[verb]) numar[CONTOR[verb]] += 1;
      miscari.push({ miscare: verb, nume, unde, text });
    },
    respins(text, motiv, conv = null) {
      randuri.push(`- **respins**: „${note.scurt(text, 120)}” · ${motiv}${conv ? ` · discuția \`${conv}\`` : ''}`);
      numar.respinse += 1;
    },
    neasezat(text, motiv) {
      randuri.push(`- **neașezat**: „${note.scurt(text, 120)}” · ${motiv}`);
      numar.neasezate += 1;
    },
    // Un om de anunțat dimineața (memoria organizației §4): vorba lui a pierdut în fața celui care răspunde de lucru.
    // Rândul îl citește `deAnuntat`; mesajul îl face dimineața.
    deAnuntat(om, text) { randuri.push(`- **de anunțat** \`om:${om}\`: ${note.textScris(text)}`); },
    rand(t) { randuri.push(`- ${t}`); },
  };
}

// Oamenii de anunțat, din notele somnului dintre două zile (implicit azi): [{ data, om, text }].
const DE_ANUNTAT = /^- \*\*de anunțat\*\* `om:([a-z0-9][a-z0-9-]{0,63})`: (.*)$/;
function deAnuntat(loc, { de = null, pana = null } = {}) {
  const zi = ziLocala();
  const dir = path.join(loc, cale.somn());
  let fis = [];
  try { fis = fs.readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.md$/.test(f)).sort(); } catch { return []; }
  const d0 = de || pana || zi;
  const d1 = pana || de || zi;
  const out = [];
  for (const f of fis.filter((x) => x.slice(0, 10) >= d0 && x.slice(0, 10) <= d1)) {
    for (const r of fs.readFileSync(path.join(dir, f), 'utf8').split(/\r?\n/)) { const m = DE_ANUNTAT.exec(r); if (m) out.push({ data: f.slice(0, 10), om: m[1], text: m[2] }); }
  }
  return out;
}

function scrieInNotaSomnului(loc, azi, bucati) {
  const abs = path.join(loc, cale.notaSomnului(azi));
  let vechi = null;
  try { vechi = fs.readFileSync(abs, 'utf8'); } catch { /* nouă */ }
  const cap = vechi == null ? `# Somnul din ${azi}\n\nCe a așezat somnul, pe asistenți și loturi: fiecare mișcare a unei note, cu discuția și vorbele omului. Scrisă de program.\n` : vechi.replace(/\s*$/, '\n');
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  const tmp = `${abs}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${cap}\n${bucati.join('\n')}\n`);
  fs.renameSync(tmp, abs);
}

function scrieJurnal(loc, azi, j, antet = []) {
  if (!j.randuri.length && !antet.length) return;
  scrieInNotaSomnului(loc, azi, [`## ${j.agent} · ${j.eticheta}`, '', ...antet, ...(antet.length ? [''] : []), ...(j.randuri.length ? j.randuri : ['- nimic de ținut minte'])]);
}

// Notele somnului citite deja, după cale, mărime și dată: o notă a unei nopți trecute nu se mai schimbă, deci nu se
// recitește la fiecare somn.
const CITITE = new Map();
function miscarileNotei(abs, data) {
  let st;
  try { st = fs.statSync(abs); } catch { return []; }
  const k = CITITE.get(abs);
  if (k && k.marime === st.size && k.ms === st.mtimeMs) return k.out;
  const out = [];
  let agent = null;
  let ultima = null;
  for (const r of fs.readFileSync(abs, 'utf8').split(/\r?\n/)) {
    if (r.startsWith('## ')) { const a = AGENT.exec(r); agent = a ? a[1] : null; ultima = null; continue; }
    const m = MISCARE.exec(r);
    if (m && agent) { ultima = { data, agent, miscare: m[1], nume: m[2], unde: m[3].trim(), text: m[4], provenienta: null, discutia: null, vorbe: null }; out.push(ultima); continue; }
    const d = DETALII.exec(r);
    if (d && ultima) {
      ultima.provenienta = d[1];
      const c = /discuția `([^`]+)`/.exec(d[2]);
      if (c) ultima.discutia = c[1];
      const v = /vorbele: (.*)$/.exec(d[2]);
      if (v) ultima.vorbe = v[1];
      continue;
    }
    ultima = null;
  }
  CITITE.set(abs, { marime: st.size, ms: st.mtimeMs, out });
  return out;
}

// Toate mișcările din notele somnului, în ordine: { data, agent, miscare, nume, unde, text, provenienta, discutia, vorbe }.
function miscarile(loc, { de = null, pana = null } = {}) {
  const dir = path.join(loc, cale.somn());
  let fis = [];
  try { fis = fs.readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.md$/.test(f)).sort(); } catch { return []; }
  return fis.filter((f) => !((de && f.slice(0, 10) < de) || (pana && f.slice(0, 10) > pana)))
    .flatMap((f) => miscarileNotei(path.join(dir, f), f.slice(0, 10)).map((m) => ({ ...m })));
}

// Ce s-a învățat între două zile (implicit azi: somnul de azi-noapte): rândurile pentru „Ce am învățat ieri”, cele spuse
// de om întâi, și numărul lor.
function ceAmInvatat(loc, { de = null, pana = null } = {}) {
  const zi = ziLocala();
  const randuri = miscarile(loc, { de: de || pana || zi, pana: pana || de || zi })
    .filter((m) => m.miscare === 'adaugă' || m.miscare === 'înlocuiește')
    .sort((a, b) => rang(b.provenienta) - rang(a.provenienta) || Number(/pe de rost/.test(b.unde)) - Number(/pe de rost/.test(a.unde)));
  return { n: randuri.length, randuri: randuri.map(({ agent, miscare, nume, unde, text, provenienta, discutia, data }) => ({ data, agent, miscare, nume, unde, text, provenienta, discutia })) };
}

// Drumul unei note: toate mișcările ei, în ordine, cu discuția și vorbele omului.
const drumulNotei = (loc, nume) => miscarile(loc).filter((m) => m.nume === nume);

// ---------- Somnul ----------

// Ziua locală a conversației: `inceput` e un moment UTC („…T23:21Z”), deci după miezul nopții ar da ziua de ieri
// (proba din 24 nov., raportul 80); fără moment, ziua din antet sau din numele fișierului, care e deja locală.
function ziuaConv(c) {
  const inc = String((c.antet && c.antet.inceput) || '');
  const t = /T\d{2}:\d{2}/.test(inc) ? new Date(inc) : null;
  if (t && !Number.isNaN(t.getTime())) return ziLocala(t);
  return (inc.slice(0, 10).match(DATA) || String(c.cale || '').match(DATA) || [null])[0];
}

// Într-o organizație, somnul nu scrie nimic despre oameni (memoria organizației §3, §5): preferințele și faptele despre
// un om le culege somnul lui, în locul lui personal. Locul personal dat (`personal`) nu se atinge aici.
function context(loc, { cheama, personal: _personal, azi, om, numeOm }) {
  const personalLoc = felulLocului(loc) === 'personal';
  const organizatie = !personalLoc;
  const pers = personalLoc ? loc : null;
  const membri = pers ? (citesteYaml(path.join(pers, 'membri.yaml')).membri || []) : [];
  const omul = om || (pers ? (membri[0] || {}).id || dateLoc(pers).admin_agenti || null : null);
  // numele omului, pentru capul lotului („Omul: …”): cel dat sau cel din `membri.yaml` al locului lui personal
  const numeleOmului = personalLoc ? (numeOm || ((membri.find((x) => x && String(x.id) === String(omul)) || {}).nume) || null) : null;
  const roluri = roluriLoc(loc);
  const conversatii = new Map();
  const toate = miscarile(loc);
  // oamenii organizației, cu numele lor: fiecare conversație își numește omul, iar sursa unei note îl poartă
  const oameni = organizatie ? S.membrii(loc).filter((x) => x && x.id).map((x) => ({ id: String(x.id), nume: x.nume ? String(x.nume) : String(x.id) })) : [];
  const treaptaLot = T.ceaMaiMare(roluri.map((r) => r.treapta));
  const ctx = {
    loc, cheama, azi, an: azi.slice(0, 4), personal: pers, personalLoc, organizatie, om: omul ? String(omul) : null, numeOm, numeleOmului: numeleOmului ? String(numeleOmului) : null, toate,
    oameni, singur: oameni.length === 1,
    rol: (id) => (id == null ? { id: ORGANIZATIA, nume: 'organizația', functie: '', treapta: treaptaLot } : roluri.find((r) => r.id === id) || { id, nume: id, functie: '', treapta: T.IMPLICITA }),
    roluri,
    primulSomn: !fs.existsSync(path.join(loc, cale.semnSomn())) && toate.length === 0,
    conversatii,
    // ce conversație a pus sau a întărit fiecare notă, și tema ei: din notele somnului de până acum
    convDe: new Map(),
    temaDe: new Map(),
    // temele pentru care s-a chemat deja contopirea în această rulare
    contopite: new Set(),
    // notele puse în această rulare
    noi: new Set(),
    // rolurile în caietul cărora a scris lotul organizației (meseria din notele zilei ale locului)
    atinsiZilei: new Set(),
  };
  for (const m of toate) {
    if (m.discutia && ['adaugă', 'întărește', 'aceeași', 'înlocuiește'].includes(m.miscare)) {
      if (!ctx.convDe.has(m.nume)) ctx.convDe.set(m.nume, new Set());
      ctx.convDe.get(m.nume).add(m.discutia);
    }
    const t = /tema „([a-z0-9-]+)”/.exec(m.unde);
    if (t) ctx.temaDe.set(m.nume, t[1]);
  }
  ctx.conversatia = (rel) => {
    if (!rel) return null;
    if (conversatii.has(rel)) return conversatii.get(rel);
    const bun = /^memorie\/conversatii\/[^\\:]+\.md$/.test(rel) && !rel.split('/').includes('..');
    let c = null;
    if (bun) { try { c = { cale: rel, ...S.desparte(fs.readFileSync(path.join(loc, rel), 'utf8'), { numeOm: personalLoc ? numeOm : null, membri: S.membrii(loc) }) }; } catch { c = null; } }
    conversatii.set(rel, c);
    return c;
  };
  // în locul personal: organizațiile omului de pe acest calculator, ale căror discuții le citește somnul lui și
  // despre care un fapt aflat aici merge în „Țin de <organizație>” (memoria organizației §3)
  ctx.organizatiileOmului = personalLoc && ctx.om ? S.organizatiileOmului(loc, { om: ctx.om, numeOm: ctx.numeleOmului }) : [];
  ctx.leaga = (nume, conv) => { if (!conv) return; if (!ctx.convDe.has(nume)) ctx.convDe.set(nume, new Set()); ctx.convDe.get(nume).add(conv); };
  // ce ține de om se scrie doar în locul lui personal, de somnul lui
  ctx.alOmului = () => personalLoc;
  // omul unei conversații din organizație: { id, nume }, sau null
  ctx.omulConv = (conv) => {
    if (!organizatie || !conv || !conv.antet || !conv.antet.om) return null;
    const id = String(conv.antet.om);
    return oameni.find((x) => x.id === id) || { id, nume: id };
  };
  // omul din sursa unei note („Luciana Pop, discuția …”): { id, nume }, sau null
  ctx.omulNotei = (n) => {
    if (!organizatie || !n) return null;
    const s = String(n.sursa || '');
    return oameni.find((x) => s.startsWith(`${x.nume}, `) || s === x.nume) || null;
  };
  return ctx;
}

// Notele vii ale unui agent, după nume: caietul (pe de rost, temele) și, cu locul personal, preferințele și „Aflat în
// lucru” din profil. → Map nume → { unde: { fel: 'caiet', parte } | { fel: 'pref', fisier } | { fel: 'profil', fisier }, nota }
function inventar(ctx, agent) {
  const inv = new Map();
  for (const parte of ['pe-de-rost', ...C.teme(ctx.loc, agent)]) {
    for (const n of C.citesteParte(ctx.loc, agent, parte).note) if (n.nume && !inv.has(n.nume)) { const { rand: _r, ...x } = n; inv.set(n.nume, { unde: { fel: 'caiet', parte }, nota: x }); }
  }
  if (ctx.personal) {
    for (const p of D.preferinte(ctx.personal)) if (!p.inlocuita && !inv.has(p.nota.nume)) { const { rand: _r, ...x } = p.nota; inv.set(p.nota.nume, { unde: { fel: 'pref', fisier: p.fisier, titlu: p.titlu }, nota: x }); }
    for (const p of D.noteProfil(ctx.personal, A.FISIERE_PROFIL)) if (!inv.has(p.nota.nume)) inv.set(p.nota.nume, { unde: { fel: 'profil', fisier: p.fisier }, nota: p.nota });
  }
  return inv;
}

function inIstoric(ctx, agent) {
  const s = new Set();
  for (const a of C.aniIstoric(ctx.loc, agent)) for (const n of C.citesteParte(ctx.loc, agent, `istoric/${a}`).note) if (n.nume) s.add(n.nume);
  return s;
}

const undeText = (u) => (u.fel === 'caiet' ? (u.parte === 'pe-de-rost' ? 'în pe de rost' : /^istoric\//.test(u.parte) ? `în istoric ${u.parte.slice(8)}` : `în tema „${u.parte}”`)
  : u.fel === 'pref' ? `în preferințe (${u.fisier})` : `în profil (${u.fisier}.md, ${D.SECTIUNE_PROFIL})`);

function rescrie(ctx, agent, u, nota) {
  if (u.fel === 'caiet') C.scrieNota(ctx.loc, agent, u.parte, nota);
  else if (u.fel === 'pref') D.scrieNotaInFisier(path.join(ctx.personal, cale.preferinte(), u.fisier), nota);
  else D.scrieInProfil(ctx.personal, u.fisier, nota);
}

// Mută nota în istoric (din caiet, din profil) sau marchează preferința înlocuită; întoarce unde a ajuns.
function scoateLaIstoric(ctx, agent, u, nume, { deNume = null, deFisier = null } = {}) {
  const ist = `istoric/${ctx.an}`;
  if (u.fel === 'caiet') {
    // înlocuirea ia și „de reverificat”: nota nu mai e în față
    const n = C.citesteParte(ctx.loc, agent, u.parte).note.find((x) => x.nume === nume);
    if (n && n.deReverificat) { const { rand: _r, ...x } = n; C.scrieNota(ctx.loc, agent, u.parte, { ...x, deReverificat: false }); }
    C.mutaNota(ctx.loc, agent, nume, u.parte, ist);
    return `în istoric ${ctx.an}`;
  }
  if (u.fel === 'pref') { D.marcheazaInlocuita(ctx.personal, u.fisier, deFisier || deNume); return `în preferințe (${u.fisier}, înlocuită)`; }
  const n = D.scoateNotaDinFisier(D.caleProfil(ctx.personal, u.fisier), nume);
  if (n) C.scrieNota(ctx.loc, agent, ist, n);
  return `în istoric ${ctx.an}`;
}

// Cea mai de mult neîntărită întâi; ce a spus omul coboară ultimul (D §6 pasul 4).
const vechime = (a, b) => String(a.ultima || a.data).localeCompare(String(b.ultima || b.data)) || String(a.data).localeCompare(String(b.data));
// Notele puse în această rulare (o notă generală abia făcută are data cazurilor ei) coboară doar dacă nu mai e altceva.
const deCoborat = (lista, noi = new Set()) => {
  const om = (n) => cheie(n.provenienta) === 'om';
  const vechi = lista.filter((n) => !noi.has(n.nume));
  return [...vechi.filter((n) => !om(n)).sort(vechime), ...vechi.filter(om).sort(vechime), ...lista.filter((n) => noi.has(n.nume)).sort(vechime)];
};

// Locul din pe de rost: cât e plin, coboară în tema ei nota cea mai de mult neîntărită, întâi dintre cele care nu
// sunt spuse de om, iar când e plin doar cu vorbele omului, dintre ele.
function facLocInPeDeRost(ctx, agent, j) {
  const m = T.margini(ctx.rol(agent).treapta);
  for (;;) {
    const pdr = C.citesteParte(ctx.loc, agent, 'pe-de-rost');
    if (pdr.note.length < m.peDeRost) return;
    coboaraDinPeDeRost(ctx, agent, deCoborat(pdr.note, ctx.noi)[0], j);
  }
}

// Tema în care coboară o notă din pe de rost: a ei; dacă nu se știe sau caietul nu mai are loc de o temă nouă,
// `diverse`; altfel istoricul.
function temaDeCoborare(ctx, agent, nume) {
  const m = T.margini(ctx.rol(agent).treapta);
  const teme = C.teme(ctx.loc, agent);
  const loc = (t) => teme.includes(t) || teme.length < m.teme;
  const a = ctx.temaDe.get(nume);
  if (a && loc(a)) return a;
  return loc(TEMA_IMPLICITA) ? TEMA_IMPLICITA : null;
}

function coboaraDinPeDeRost(ctx, agent, n, j) {
  const tema = temaDeCoborare(ctx, agent, n.nume);
  C.mutaNota(ctx.loc, agent, n.nume, 'pe-de-rost', tema || `istoric/${ctx.an}`);
  j.miscare('coboară', n.nume, tema ? `din pe de rost în tema „${tema}”` : `din pe de rost în istoric ${ctx.an}`, n.text);
}

function urca(ctx, agent, n, din, j, motiv) {
  facLocInPeDeRost(ctx, agent, j);
  C.mutaNota(ctx.loc, agent, n.nume, din, 'pe-de-rost');
  ctx.temaDe.set(n.nume, din);
  j.miscare('urcă', n.nume, `din tema „${din}” în pe de rost (${motiv})`, n.text);
  return true;
}

// ---------- 4. Verificarea și așezarea unui candidat ----------

// De ce nu se scrie un candidat din conținut citit, pe limba omului: refuzul e același, motivul spune adevărul (un
// termen citit într-un document nu e o „purtare”; raportul 80).
function motivCitit(c) {
  if (c.indreptare || ['preferinta', 'regula'].includes(c.fel)) return 'din conținut citit nu se scrie o purtare (o preferință, o regulă, o îndreptare): doar un fapt despre om sau de meserie';
  if (c.fel === 'de-rezolvat') return 'citit într-un email sau document, nu devine task singur: ce e de rezolvat hotărăște omul';
  if (c.fel === 'observatie') return 'citit într-un email sau document, nu devine o observație despre un proces: o scrie asistentul ziua, cu omul';
  if (c.fel === 'hotarare') return 'citit într-un email sau document, nu e hotărârea unui om';
  if (c.fel === 'semn') return 'un semn se pune din ce a deschis asistentul într-o carte, nu din conținut citit';
  return 'din conținut citit se scrie doar un fapt despre om sau de meserie';
}

// Ce poate ieși din conținut citit: un fapt (despre om, de meserie, despre organizație) și nota discuției.
const DIN_CITIT = ['despre-om', 'meserie', 'fapt', 'nota-discutiei'];

// Cine face un lucru, spus de om: „om:<id>”, „rol:<id>”, „asistent:<id>” sau id-ul unui membru ori al unui rol al locului.
function cineFace(ctx, cine) {
  const s = String(cine || '').trim();
  if (!s) return null;
  const m = /^(om|rol|asistent):([a-z0-9][a-z0-9-]{0,63})$/.exec(s);
  if (m) return m[1] === 'rol' && !fs.existsSync(path.join(ctx.loc, cale.fisa(m[2]))) ? null : s;
  if (S.membrii(ctx.loc).some((x) => x && String(x.id) === s)) return `om:${s}`;
  if (/^[a-z0-9][a-z0-9-]{0,63}$/.test(s) && fs.existsSync(path.join(ctx.loc, cale.fisa(s)))) return `rol:${s}`;
  return null;
}

// Ce numește modelul la „aceeasi_cu” pentru o notă a zilei care e deja scrisă: `reguli.md` (cu ceva în el) sau id-ul
// unei hotărâri valabile.
function dejaScris(ctx, aceeasi) {
  const s = String(aceeasi || '').trim();
  if (!s) return false;
  if (s === cale.reguli()) return fs.existsSync(path.join(ctx.loc, cale.reguli()));
  const id = s.replace(/\.md$/, '');
  return H.ID_HOTARARE.test(id) && H.valabile(ctx.loc).some((h) => h.id === id);
}

// Rolul unei note a zilei a locului care e meserie: cel numit de model (`rol:<id>`), altfel al discuției ei; doar unul
// care are agent în loc.
function rolulNotei(ctx, despre, conv) {
  const e = (id) => (id && ctx.roluri.some((r) => r.id === id) ? id : null);
  const m = /^rol:(.+)$/.exec(String(despre || ''));
  return e(m && m[1]) || e(conv && conv.antet && conv.antet.responsabil_id) || e(conv && conv.antet && conv.antet.agent) || null;
}

function aseazaCandidat(ctx, agent, c, z, j) {
  const conv = ctx.conversatia(c.conversatia);
  const convRel = conv ? conv.cale : null;
  let data = (conv && ziuaConv(conv)) || ctx.azi;
  let text = c.text;
  // o notă a zilei a organizației adusă de om din locul lui personal („Țin de”, memoria organizației §3): omul e cel din
  // sursa ei, iar proveniența rămâne cum a găsit-o somnul lui, în discuția lui
  const adusDe = ctx.organizatie && z && z.nota && TD.eAdus(z.nota.sursa) ? ctx.omulNotei(z.nota) : null;
  const omConv = ctx.omulConv(conv) || adusDe;
  let sursa = c.sursa || (conv ? `${conv.fel === 'om' ? 'discuția' : conv.fel === 'subagent' ? 'munca delegată' : 'rularea'} „${conv.titlu || 'fără titlu'}”${conv.organizatie ? `, în ${conv.organizatie.nume}` : ''}` : 'somnul');
  let prov = cheie(c.provenienta);
  let vechi = false;
  if (z && z.nota) { ({ data, sursa, text } = z.nota); prov = cheie(z.nota.provenienta); vechi = ctx.primulSomn; }
  else if (z) { const d = (z.rand.match(DATA) || [])[0]; data = d && note.eData(d) ? d : ctx.azi; sursa = agent ? 'caiet.md vechi' : 'notele zilei ale locului'; }
  // într-o organizație, sursa notei numește omul („spus de Luciana”, memoria organizației §4), și la o notă a zilei
  // așezată cu discuția ei: altfel omul se pierde, iar vorba lui o poate înlocui oricine (proba 92)
  if (omConv && !String(sursa).startsWith(`${omConv.nume}, `)) sursa = `${omConv.nume}, ${sursa}`;
  const scris = note.textScris(text);
  if (!scris) { j.respins(text, 'fără text', convRel); return false; }
  if (scris.length > note.MAX_TEXT) { j.respins(text, `are ${scris.length} de caractere, peste ${note.MAX_TEXT}: o notă e un singur lucru; nu se taie`, convRel); return false; }
  if (areSecret(scris) || (c.randuri || []).some(areSecret)) { j.respins('[text cu un secret, nescris aici]', 'pare să conțină un secret (cheie, cont, parolă)', convRel); return false; }

  // o notă a zilei care spune doar ce e deja în regulament sau într-o hotărâre valabilă (raportul 93): se lasă deoparte,
  // nu ajunge pe o pagină; nota somnului o spune
  if (z && ctx.organizatie && dejaScris(ctx, c.aceeasi)) {
    j.rand(`nota zilei „${note.scurt(scris, 120)}” spune ce e deja ${c.aceeasi === cale.reguli() ? 'în `reguli.md`' : `în hotărârea \`${String(c.aceeasi).replace(/\.md$/, '')}\``}: lăsată deoparte, nescrisă a doua oară`);
    return true;
  }
  // conținutul citit dă doar fapte: niciodată preferință, regulă sau îndreptare; nu e vorba omului și nu urcă
  const citit = c.temei === 'citit';
  if (citit && (!DIN_CITIT.includes(c.fel) || c.indreptare)) { j.respins(text, motivCitit(c), convRel); return false; }
  if (citit && prov === 'om') prov = 'sursa';
  // din discuțiile omului dintr-o organizație, somnul lui ia doar ce ține de om (memoria organizației §3)
  if (conv && conv.organizatie && !['preferinta', 'despre-om'].includes(c.fel)) { j.neasezat(text, `discuția e în ${conv.organizatie.nume}: de aici somnul omului ia doar ce ține de om; restul îl culege somnul organizației`); return false; }
  // felurile doar ale organizației, într-un loc personal (afară de faptul despre o organizație a omului, care merge în
  // „Țin de”); despre oameni, într-o organizație (le culege somnul omului)
  if (!ctx.organizatie && A.DOAR_ORGANIZATIE.includes(c.fel) && !(c.fel === 'fapt' && ctx.personalLoc)) { j.neasezat(text, `„${c.fel}” e doar al unei organizații: în locul personal, ce s-a aflat e al omului`); return false; }
  if (ctx.organizatie && ['preferinta', 'despre-om'].includes(c.fel)) { j.neasezat(text, 'ține de om: îl culege somnul omului, în locul lui personal, nu somnul organizației'); return false; }

  // „spus de om” ține doar cu vorbele omului găsite în mesajele lui din acea conversație
  let vorbe = null;
  if (prov === 'om' && !vechi && !adusDe) {
    let motiv = null;
    if (!conv) motiv = 'conversația nu e numită sau nu există';
    else if (!c.vorbe) motiv = 'fără vorbele omului';
    else { const v = S.verificaVorbele(c.vorbe, conv.mesaje); if (v.ok) vorbe = c.vorbe; else motiv = v.motiv; }
    if (motiv) { prov = 'dedus'; j.rand(`„${note.scurt(text, 80)}”: coborât la „dedus de model” (${motiv})`); }
  }
  let fel = c.fel;
  const detalii = { prov: note.PROVENIENTE[prov], conv: convRel, vorbe };
  const nume0 = note.nume(data, scris);
  // O regulă o spune doar cine răspunde de ea (memoria organizației §4): spusă de altcineva, într-o organizație, e o
  // observație; spusă de responsabil, rămâne cum e (în caietul agentului, pe de rost), iar fără agent e o hotărâre.
  // În lotul unui agent, o regulă fără element (sau despre rolul lui) e meseria lui: „Meseria unui rol o poate îndrepta
  // oricine lucrează cu agentul” (§4), deci merge în caiet, ca îndreptare; la o contrazicere răspunde titularul.
  const despreScris = c.despre ? require('./responsabil').element(c.despre) : null;
  // un fapt de meserie pus de sesiune în notele zilei ale locului merge în caietul rolului din discuția lui, nu pe o
  // pagină a locului (raportul 93)
  if (!agent && z && ctx.organizatie && (fel === 'meserie' || (fel === 'regula' && /^rol:/.test(despreScris || '')))) {
    const rol = rolulNotei(ctx, despreScris, conv);
    if (rol) { ctx.atinsiZilei.add(rol); return aseazaCandidat(ctx, rol, { ...c, despre: null }, z, j); }
  }
  const meseriaAgentului = Boolean(agent) && (!despreScris || despreScris === `rol:${agent}`);
  if (fel === 'regula' && prov === 'om' && ctx.organizatie && omConv && !meseriaAgentului) {
    const despre = despreScris || 'organizatie';
    const raspunde = ctx.singur || require('./responsabil').raspunde(ctx.loc, despre, omConv.id);
    if (!raspunde) return regulaAltuia(ctx, agent, { c, despre, omConv, scris, text, vorbe, nume0, detalii, j });
    if (!agent) fel = 'hotarare';
  }
  if (fel === 'regula' && prov !== 'om') fel = 'meserie';
  const indreptare = prov === 'om' && !vechi && !citit && (c.indreptare || c.fel === 'regula');
  const m = T.margini(ctx.rol(agent).treapta);
  const info = { c, conv, convRel, data, sursa, prov, vorbe, citit, scris, text, nume0, detalii, omConv, z, j };

  // ---- ce e doar al organizației: faptul, hotărârea, nota discuției; în locul personal, faptul ține de o organizație ----
  if (fel === 'fapt' && ctx.personalLoc) return aseazaTinDe(ctx, info);
  if (fel === 'fapt') return aseazaFapt(ctx, agent, info);
  if (fel === 'hotarare') return aseazaHotarare(ctx, agent, info);
  if (fel === 'nota-discutiei') return aseazaNotaDiscutiei(ctx, info);

  // ---- semnul și ce e de rezolvat nu sunt note ale caietului ----
  if (fel === 'semn' && !agent) { j.neasezat(text, 'un semn e al unui asistent, iar discuția nu are asistent'); return false; }
  if (fel === 'semn') {
    const [carte, ...rest] = String(c.carte || '').split('#');
    const titlu = rest.join('#').trim();
    const nume = note.nume('2000-01-01', `semn ${carte}#${titlu}`);
    if (!carte || !titlu) { j.respins(text, 'semnul nu numește cartea și locul din ea (<carte>#<titlu>)', convRel); return false; }
    if (convRel && ctx.convDe.has(nume) && ctx.convDe.get(nume).has(convRel)) { j.miscare('aceeași', nume, `în semne (${carte}#${titlu}), fără întărire: aceeași discuție`, text, detalii); return true; }
    let r;
    try { r = D.puneSemn(ctx.loc, agent, { carte: carte.trim(), titlu, text: scris, zi: data }); } catch (e) { j.respins(text, e.message, convRel); return false; }
    if (!r) { j.neasezat(text, 'semnele nu au încă funcția cărților (`semne.js`)'); return false; }
    ctx.leaga(nume, convRel);
    j.miscare(r.nou ? 'adaugă' : 'întărește', nume, `în semne (${carte.trim()}#${titlu})`, text, detalii);
    return true;
  }
  // Un task doar când omul a spus limpede cine și până când (memoria organizației §1, principiul 8); altfel nimic:
  // firul rămâne în nota discuției. Programul nu face taskuri din fire și nu mai scrie „Fire active”.
  if (fel === 'de-rezolvat') {
    const resp = cineFace(ctx, c.cine);
    const motiv = prov !== 'om' ? 'nu l-a spus omul, cu vorbele lui' : !note.eData(c.termen) ? 'omul n-a spus până când' : !resp ? 'omul n-a spus cine îl face' : !D.areTaskuri(ctx.loc) ? 'locul nu ține taskuri' : null;
    if (motiv) { j.rand(`fără task: „${note.scurt(scris, 80)}” (${motiv}); firul rămâne în nota discuției`); return true; }
    let id;
    try { id = D.adaugaTask(ctx.loc, { nume: nume0, text: scris, responsabil: resp, termen: c.termen, descriere: `Spus de ${omConv ? omConv.nume : 'om'}${convRel ? ` în \`${convRel}\`` : ''}; scris de somn.` }); } catch (e) { j.neasezat(text, `taskul nu s-a putut face: ${e.message}`); return false; }
    ctx.leaga(nume0, convRel);
    j.miscare('adaugă', nume0, `în taskul ${id} (${resp.replace(':', ' ')}, până la ${c.termen})`, scris, detalii);
    return true;
  }
  if (fel === 'observatie' && D.areJurnal(ctx.loc)) {
    const J = require('./jurnal');
    const de = agent ? `rol:${agent}` : 'sistem';
    const despre = J.DESPRE.test(String(c.despre || '')) ? c.despre : null;
    // aceeași constatare, scrisă deja (somnul rulat de două ori): nimic nou
    const existenta = J.lista(ctx.loc).find((o) => o.de === de && note.fara(o.text) === note.fara(scris));
    if (existenta) { j.miscare('aceeași', nume0, `în Jurnalul Operațional (${existenta.id})`, scris, detalii); return true; }
    let r;
    try { r = observatiaSomnului(ctx, { cheie: c.tema || null, text: scris, fel: c.felObservatie || 'oportunitate', despre, aceeasi: c.aceeasi }, { de }, j); } catch (e) { j.neasezat(text, `observația nu s-a putut scrie: ${e.message}`); return false; }
    if (r.oprita) return true;
    j.miscare(r.adaugata ? 'aceeași' : 'adaugă', nume0, `în Jurnalul Operațional (${r.observatie.id}${r.adaugata ? ', adăugată la cea deschisă' : ''})`, scris, detalii);
    return true;
  }
  if ((fel === 'preferinta' || fel === 'despre-om') && !ctx.alOmului(conv)) {
    j.neasezat(text, 'ține de om, iar locul lui personal nu e aici');
    return false;
  }
  if (!agent) { j.neasezat(text, fel === 'observatie' ? 'locul nu are Jurnal Operațional, iar discuția nu are asistent' : 'discuția nu are asistent, deci nici caiet: meseria se scrie în caietul unui rol'); return false; }

  // ---- notele: aceeași, înlocuiește, nouă ----
  const inv = inventar(ctx, agent);
  const ist = inIstoric(ctx, agent);
  let tinta = null;
  if (c.aceeasi) { tinta = inv.get(c.aceeasi) || null; if (!tinta) j.rand(`„e aceeași cu ${c.aceeasi}” nu s-a luat în seamă: asistentul nu are nota`); }
  if (!tinta && inv.has(nume0)) tinta = inv.get(nume0);
  if (!tinta && ist.has(nume0)) { j.miscare('aceeași', nume0, 'în istoric, deja ieșită din caiet', scris, detalii); return true; }
  if (tinta) {
    const n = tinta.nota;
    if (!convRel || (ctx.convDe.get(n.nume) || new Set()).has(convRel)) {
      j.miscare('aceeași', n.nume, `${undeText(tinta.unde)}, fără întărire: ${convRel ? 'aceeași discuție' : 'fără discuție'}`, n.text, detalii);
      return true;
    }
    // întărită dintr-o discuție nouă, nota nu mai e „de reverificat” (D §6 pasul 4)
    const nou = { ...n, intariri: (n.intariri || 1) + 1, ultima: [n.ultima, data].sort().pop(), deReverificat: false };
    if (rang(note.PROVENIENTE[prov]) > rang(n.provenienta) && !citit) nou.provenienta = note.PROVENIENTE[prov];
    rescrie(ctx, agent, tinta.unde, nou);
    ctx.leaga(n.nume, convRel);
    j.miscare('întărește', n.nume, `${undeText(tinta.unde)} (×${nou.intariri}${n.deReverificat ? ', nu mai e de reverificat' : ''})`, n.text, detalii);
    if (tinta.unde.fel === 'caiet' && tinta.unde.parte !== 'pe-de-rost') {
      if (indreptare && cheie(nou.provenienta) === 'om') urca(ctx, agent, nou, tinta.unde.parte, j, 'îndreptarea omului');
      else if (cheie(nou.provenienta) === 'sursa' && nou.intariri >= 3 && !dinCitit(nou)) urca(ctx, agent, nou, tinta.unde.parte, j, `verificată, a ${nou.intariri}-a întărire`);
    }
    return true;
  }
  // înlocuiește: o notă (omul s-a răzgândit) sau mai multe (contopirea propusă la extragere)
  const vechile = [];
  for (const x of c.inlocuieste || []) {
    const v = inv.get(x);
    if (v) vechile.push(v);
    else j.rand(`„înlocuiește ${x}” nu s-a luat în seamă: asistentul nu are nota${ist.has(x) ? ' (e deja în istoric)' : ''}`);
  }
  const contopire = vechile.length >= 2;
  if (contopire) {
    let motiv = null;
    if (vechile.some((v) => cheie(v.nota.provenienta) === 'om')) motiv = 'ce a spus omul nu se contopește';
    else if (vechile.some((v) => v.unde.fel !== 'caiet')) motiv = 'se strâng doar note ale caietului';
    else if (scris.length >= vechile.reduce((s, v) => s + v.nota.text.length, 0)) motiv = 'nota generală nu e mai scurtă decât cazurile ei la un loc';
    if (motiv) { j.respins(text, motiv, convRel); return false; }
  } else if (vechile.length && cheie(vechile[0].nota.provenienta) === 'om' && prov !== 'om') { j.respins(text, `o deducție nu înlocuiește ce a spus omul (${vechile[0].nota.nume})`, convRel); return false; }
  let vechea = vechile.length === 1 ? vechile[0] : null;
  // un om își înlocuiește doar vorbele lui (memoria organizației §4)
  let dupa = null;
  if (vechea && prov === 'om' && cheie(vechea.nota.provenienta) === 'om') {
    const k = cantareste(ctx, { c, vechea: vechea.nota, omNou: omConv, vorbe, scris, despre: `rol:${agent}`, subiect: c.tema || ctx.temaDe.get(vechea.nota.nume) || vechea.unde.parte, agent, j });
    if (k.hot === 'ramane') return true;
    if (k.hot === 'amandoua') { vechile.length = 0; vechea = null; dupa = k.dupa; }
  }

  const ocupate = new Set([...inv.keys(), ...ist]);
  const nota = note.cuNume({
    data, sursa: note.scurt(sursa, note.MAX_SURSA), provenienta: note.PROVENIENTE[prov], text: scris,
    panaLa: note.eData(c.termen) ? c.termen : null, inlocuieste: vechile.map((v) => v.nota.nume),
    carti: [...new Set([...(c.carte && /^[^#`·]+#[^`]+$/.test(c.carte) && !/ · /.test(c.carte) ? [c.carte] : []), ...(contopire ? vechile.flatMap((v) => v.nota.carti || []) : [])])],
    alte: citit || (contopire && vechile.some((v) => dinCitit(v.nota))) ? [CITIT] : [],
  }, ocupate);
  const pb = note.probleme(nota);
  if (pb.length) { j.respins(text, pb.join('; '), convRel); return false; }

  let unde;
  if (fel === 'preferinta') {
    const fisier = D.scriePreferinta(ctx.personal, nota, c.titlu);
    unde = { fel: 'pref', fisier };
  } else if (fel === 'despre-om') {
    unde = { fel: 'profil', fisier: c.fisier || 'profil' };
    D.scrieInProfil(ctx.personal, unde.fisier, nota);
  } else {
    const tema = slug(String(c.tema || '')).slice(0, 40).replace(/-+$/, '') || (fel === 'regula' ? TEMA_IMPLICITA : '');
    if (!tema || !C.eTema(tema)) { j.respins(text, 'fără temă', convRel); return false; }
    const teme = C.teme(ctx.loc, agent);
    const temaNoua = !teme.includes(tema);
    if (temaNoua && teme.length >= m.teme) { j.respins(text, `tema „${tema}” ar fi nouă, iar caietul are deja ${teme.length} teme (cel mult ${m.teme})`, convRel); return false; }
    const inPdr = indreptare || (vechea && vechea.unde.fel === 'caiet' && vechea.unde.parte === 'pe-de-rost' && prov === 'om');
    unde = { fel: 'caiet', parte: tema };
    if (inPdr) { facLocInPeDeRost(ctx, agent, j); unde = { fel: 'caiet', parte: 'pe-de-rost' }; }
    C.scrieNota(ctx.loc, agent, unde.parte, nota);
    ctx.temaDe.set(nota.nume, tema);
    if (unde.parte === 'pe-de-rost') unde.tema = tema;
  }
  ctx.leaga(nota.nume, convRel);
  ctx.noi.add(nota.nume);
  const undeScris = unde.tema ? `în pe de rost (tema „${unde.tema}”, ${vechea ? 'omul s-a răzgândit' : 'îndreptarea omului'})` : undeText(unde);
  if (contopire) {
    j.miscare('contopește', nota.nume, `${undeScris} (din ${vechile.map((v) => v.nota.nume).join(', ')})`, scris, detalii);
    for (const v of vechile) {
      const spre = scoateLaIstoric(ctx, agent, v.unde, v.nota.nume, { deNume: nota.nume });
      j.miscare('contopită', v.nota.nume, `${spre} (în ${nota.nume})`, v.nota.text);
    }
  } else if (vechea) {
    j.miscare('înlocuiește', nota.nume, `${undeScris} (în locul lui ${vechea.nota.nume})`, scris, detalii);
    const spre = scoateLaIstoric(ctx, agent, vechea.unde, vechea.nota.nume, { deNume: nota.nume, deFisier: unde.fisier });
    j.miscare('înlocuită', vechea.nota.nume, `${spre} (de ${nota.nume})`, vechea.nota.text);
  } else j.miscare('adaugă', nota.nume, undeScris, scris, detalii);
  if (dupa) dupa(nota.nume);
  if (vechi && prov === 'om') j.rand(`\`${nota.nume}\` e de dinaintea primului somn: își păstrează proveniența, dar nu urcă singură`);
  return true;
}

// ---------- Memoria organizației: contrazicerea, regula altuia ----------

const AMANDOUA = 'amândouă, fiecare la cazul ei';
const prenume = (nume) => String(nume || '').split(/\s+/)[0];
// Alegerea care ține vorba unui om, în forma pe care o caută și închiderea aplicată.
const alegereaOmului = (o) => `rămâne ce a spus ${prenume(o.nume)}`;

// Vorbele omului, fără ghilimelele de la capete.
const faraGhilimele = (v) => String(v || '').trim().replace(/^[„"]|[”"]$/g, '').trim();

// Vorbele omului pentru o notă: cele din nota somnului (mișcarea care a pus-o), altfel textul ei.
function vorbeleNotei(ctx, n) {
  const m = ctx.toate.filter((x) => x.nume === n.nume && x.vorbe).pop();
  return m ? faraGhilimele(m.vorbe) : n.text;
}

// Sprijinul unei recomandări (§4: „doar pe ce e în memorie”): numele unei note care există, id-ul unei hotărâri sau
// `reguli.md`. Somnul nu are unelte, deci altceva nu poate sprijini nimic.
function sprijinit(ctx, sprijin) {
  const s = String(sprijin || '').trim();
  if (!s) return false;
  if (s === 'reguli.md') return fs.existsSync(path.join(ctx.loc, cale.reguli()));
  if (/^n-[a-z0-9]{4,16}$/.test(s)) return Boolean(gasesteNota(ctx, s));
  return H.lista(ctx.loc).some((h) => h.id === s.replace(/\.md$/, ''));
}

// Două vorbe ale unor oameni diferiți despre același lucru (§4), în ordinea de acolo: se împacă → amândouă; unul
// răspunde de lucru → rămâne vorba lui, iar celălalt e de anunțat; altfel amândouă și o observație pentru
// responsabilul cel mai apropiat, adunată pe subiect. Într-o organizație cu un singur om nu e nicio contrazicere.
// → { hot: 'inlocuieste' | 'ramane' | 'amandoua', dupa: (numeleNoteiNoi) => void }
function cantareste(ctx, { c, vechea, omNou, vorbe, scris, despre, subiect, agent, j }) {
  const omVechi = ctx.omulNotei(vechea);
  if (!ctx.organizatie || ctx.singur || !omNou || !omVechi || omVechi.id === omNou.id) return { hot: 'inlocuieste' };
  const R = require('./responsabil');
  if (c.impacare) {
    j.rand(`ce au spus ${omVechi.nume} (\`${vechea.nume}\`) și ${omNou.nume} se împacă: rămân amândouă, fiecare cu cazul ei (${note.scurt(c.impacare, 160)})`);
    return { hot: 'amandoua' };
  }
  const el = R.element(despre) || 'organizatie';
  const rNou = R.raspunde(ctx.loc, el, omNou.id);
  const rVechi = R.raspunde(ctx.loc, el, omVechi.id);
  if (rNou && !rVechi) {
    j.deAnuntat(omVechi.id, `${omNou.nume}, care răspunde de lucrul acesta, a spus altceva decât tine: „${note.scurt(vorbe ? faraGhilimele(vorbe) : scris, 160)}”. Vorba ta („${note.scurt(vechea.text, 120)}”) a trecut în istoric.`);
    return { hot: 'inlocuieste' };
  }
  if (rVechi && !rNou) {
    // fără „el”/„lui”: omul poate fi femeie sau bărbat (proba 92: „Rămâne vorba lui”, despre Luciana)
    j.rand(`ce a spus ${omNou.nume} („${note.scurt(scris, 100)}”) nu înlocuiește ce a spus ${omVechi.nume} (\`${vechea.nume}\`): ${omVechi.nume} răspunde de lucrul acesta`);
    j.deAnuntat(omNou.id, `${omVechi.nume} răspunde de lucrul acesta și a spus altceva: „${note.scurt(vechea.text, 160)}”. Rămâne ce a spus ${prenume(omVechi.nume)}; a ta nu s-a scris.`);
    return { hot: 'ramane' };
  }
  const dupa = (numeNou) => {
    if (!D.areJurnal(ctx.loc)) { j.rand(`vorbe diferite despre „${subiect}” (\`${vechea.nume}\`, \`${numeNou}\`): locul nu are Jurnal Operațional, rămân amândouă`); return; }
    const alegeri = [alegereaOmului(omVechi), alegereaOmului(omNou), AMANDOUA];
    let recomandare;
    let motiv;
    if (c.recomandare && sprijinit(ctx, c.sprijin)) {
      recomandare = { veche: alegeri[0], noua: alegeri[1], amandoua: alegeri[2] }[c.recomandare];
      motiv = note.scurt(`${c.motiv || 'așa spune memoria'} (${c.sprijin})`, 240);
    } else if (c.recomandare) j.rand(`recomandarea pentru „${subiect}” n-are sprijin în memorie (${c.sprijin || 'nespus'}): observația vine fără ea`);
    const J = require('./jurnal');
    const cui = agent ? `, lui ${ctx.rol(agent).nume}` : '';
    const t = `${omVechi.nume} și ${omNou.nume} au spus lucruri diferite despre „${subiect}”${cui}. Notele: \`${vechea.nume}\` (om:${omVechi.id}) · \`${numeNou}\` (om:${omNou.id}). Rămân amândouă până alege responsabilul.`;
    try {
      // titlul: întrebarea pe limba omului, dată de model („La broșuri: 5 zile sau 7?”; raportul 93); se adună tot pe
      // subiectul programului
      const intrebare = c.intrebare && c.intrebare.length <= 100 && !/[\r\n]/.test(c.intrebare) ? c.intrebare : null;
      const r = J.aduna(ctx.loc, {
        cheie: `vorbe diferite despre ${subiect}`, subiect: intrebare || `vorbe diferite despre ${subiect}`, text: t, fel: 'problema', despre: el === 'organizatie' ? null : el,
        vorbe: [{ om: omVechi.id, text: vorbeleNotei(ctx, vechea) }, { om: omNou.id, text: vorbe ? faraGhilimele(vorbe) : scris }],
        alegeri, ...(recomandare ? { recomandare, motiv } : {}),
      }, { de: agent ? `rol:${agent}` : 'sistem' });
      j.rand(`vorbe diferite despre „${subiect}”: rămân amândouă (\`${vechea.nume}\`, \`${numeNou}\`); observația ${r.observatie.id}${r.adaugata ? ', adăugată la cea deschisă' : ''}`);
    } catch (e) { j.rand(`vorbe diferite despre „${subiect}”: observația nu s-a putut scrie (${e.message}); rămân amândouă`); }
  };
  return { hot: 'amandoua', dupa };
}

// O observație scrisă de somn se adună pe subiect, ca o contrazicere (raportul 93; principiul 8): pe un subiect cu o
// observație deschisă (numită de model la „aceeasi_cu” sau cu același subiect și element) se adaugă la ea; pe unul
// închis în ultimele 30 de zile nu se scrie alta, iar nota somnului o spune. `input`: { cheie, subiect?, text, fel,
// despre, vorbe?, aceeasi? } → { observatie, adaugata } sau { oprita: observația închisă }
const ZILE_INCHISA_DE_CURAND = 30;
function observatiaSomnului(ctx, input, A, j) {
  const J = require('./jurnal');
  const { aceeasi, ...rest } = input;
  const acum = new Date(`${ctx.azi}T12:00:00`);
  const oprita = (o) => {
    j.rand(`„${note.scurt(input.text, 100)}” nu e o observație nouă: ${o.id}, pe același subiect, s-a închis pe ${ziLocala(new Date(o.inchisaLa))}${o.alegere ? ` cu „${o.alegere}”` : o.urmare ? ` (${o.urmare})` : ''}`);
    return { oprita: o };
  };
  if (aceeasi && J.ID_OBSERVATIE.test(aceeasi)) {
    let o = null;
    try { o = J.gaseste(ctx.loc, aceeasi); } catch { o = null; }
    if (o && o.stare !== 'inchisa') return { observatie: J.adaugaLa(ctx.loc, o.id, { text: rest.text, ...(rest.vorbe ? { vorbe: rest.vorbe } : {}) }, A), adaugata: true };
    if (o && o.inchisaLa && Date.parse(o.inchisaLa) >= acum.getTime() - ZILE_INCHISA_DE_CURAND * 864e5) return oprita(o);
  }
  if (!J.deschisaPe(ctx.loc, rest)) {
    const inchisa = J.inchisaDeCurandPe(ctx.loc, rest, { zile: ZILE_INCHISA_DE_CURAND, acum });
    if (inchisa) return oprita(inchisa);
  }
  return J.aduna(ctx.loc, rest, A);
}

// O regulă spusă de cine nu răspunde de ea (§4): o observație despre elementul ei (regulamentul: organizația), pentru
// responsabilul lui; nimic în caiet sau în hotărâri.
function regulaAltuia(ctx, agent, { c, despre, omConv, scris, text, vorbe, nume0, detalii, j }) {
  const resp = require('./responsabil').responsabil(ctx.loc, despre);
  if (!D.areJurnal(ctx.loc)) { j.neasezat(text, `regula spusă de ${omConv.nume}, care nu răspunde de ea, iar locul nu are Jurnal Operațional`); return false; }
  const spus = vorbe ? faraGhilimele(vorbe) : scris;
  // responsabilul, cu numele lui din `membri.yaml` (proba 92: „răspunde ilinca: regula o scrie el”)
  const numeResp = resp.om ? ((ctx.oameni || []).find((x) => x.id === resp.om) || {}).nume || resp.om : 'responsabilul organizației';
  const t = `${omConv.nume} a spus o regulă: „${note.scurt(spus, 200)}”. De ${despre === 'organizatie' ? 'regulament' : despre} răspunde ${numeResp}: regula se scrie doar cu vorba responsabilului, dacă e de scris.`;
  let o;
  try {
    o = observatiaSomnului(ctx, { subiect: `regula spusă de ${prenume(omConv.nume)}: ${scris.split(/\s+/).slice(0, 4).join(' ')}`, text: t, fel: 'oportunitate', despre: despre === 'organizatie' ? null : despre, vorbe: [{ om: omConv.id, text: spus }] }, { de: agent ? `rol:${agent}` : 'sistem' }, j);
  } catch (e) { j.neasezat(text, `observația nu s-a putut scrie: ${e.message}`); return false; }
  if (o.oprita) return true;
  j.miscare(o.adaugata ? 'aceeași' : 'adaugă', nume0, `în Jurnalul Operațional (${o.observatie.id}, regula spusă de cine nu răspunde de ea)`, scris, detalii);
  return true;
}

// ---------- Memoria organizației: faptul, hotărârea, nota discuției ----------

const undePagina = (p) => `pe pagina „${p}”`;
const inIstoricCunoastere = (ctx) => { const s = new Set(); for (const a of C.aniIstoric(ctx.loc, K.RADACINA)) for (const n of C.citesteParte(ctx.loc, K.RADACINA, `istoric/${a}`).note) if (n.nume) s.add(n.nume); return s; };
// Cheia de întărire a unei note din notele zilei ale locului, fără conversație: ziua și sursa ei.
const cheieZilei = (z) => (z && z.nota ? `notele zilei: ${z.nota.data}, ${z.nota.sursa}` : null);

// Proprietarul unei pagini noi (§7): rolul din discuție, altfel responsabilul organizației.
function proprietarNou(ctx, agent, conv) {
  const r = agent || (conv && conv.antet && conv.antet.responsabil_id) || null;
  if (r && fs.existsSync(path.join(ctx.loc, cale.fisa(r)))) return `rol:${r}`;
  const om = require('./responsabil').responsabil(ctx.loc, 'organizatie').om;
  return om ? `om:${om}` : null;
}

// Cine răspunde de faptele unei pagini: proprietarul ei (`rol:` sau `om:`), altfel organizația.
function despreaPaginii(ctx, pagina) {
  const a = K.antet(ctx.loc, pagina);
  const p = a && a.proprietar ? String(a.proprietar) : '';
  return /^rol:[a-z0-9][a-z0-9-]{0,63}$/.test(p) ? p : 'organizatie';
}

function retrageFapt(ctx, pagina, n, motiv, j) {
  const { rand: _r, ...x } = n;
  const nou = { ...x, alte: [...(x.alte || []).filter((a) => !/^retras/.test(note.fara(a))), `retras ${ctx.azi}`] };
  C.scrieNota(ctx.loc, K.RADACINA, `istoric/${ctx.an}`, nou);
  C.scoateNote(ctx.loc, K.RADACINA, pagina, n.nume);
  j.miscare('retrage', n.nume, `de pe pagina „${pagina}” în istoricul cunoașterii ${ctx.an} (${motiv})`, n.text);
}

function aseazaFapt(ctx, agent, { c, conv, convRel, data, sursa, prov, vorbe, citit, scris, text, nume0, detalii, omConv, z, j }) {
  const R = K.RADACINA;
  const inv = K.inventar(ctx.loc);
  const ist = inIstoricCunoastere(ctx);
  const disc = convRel || cheieZilei(z);
  // retragerea: un fapt la care s-a renunțat, fără altul în loc
  if (c.retrage && c.retrage.length) {
    let una = false;
    for (const x of c.retrage) {
      const v = inv.get(x);
      if (!v) { j.rand(`„retrage ${x}” nu s-a luat în seamă: nu e o notă din paginile cunoașterii`); continue; }
      if (cheie(v.nota.provenienta) === 'om' && prov !== 'om') { j.respins(text, `o deducție nu retrage ce a spus omul (${x})`, convRel); continue; }
      retrageFapt(ctx, v.pagina, v.nota, note.scurt(scris, 120), j);
      una = true;
    }
    return una;
  }
  let tinta = null;
  if (c.aceeasi) { tinta = inv.get(c.aceeasi) || null; if (!tinta) j.rand(`„e aceeași cu ${c.aceeasi}” nu s-a luat în seamă: nu e o notă din paginile cunoașterii`); }
  if (!tinta && inv.has(nume0)) tinta = inv.get(nume0);
  if (!tinta && ist.has(nume0)) { j.miscare('aceeași', nume0, 'în istoricul cunoașterii, deja ieșită de pe pagini', scris, detalii); return true; }
  if (tinta) {
    const n = tinta.nota;
    if (!disc || (ctx.convDe.get(n.nume) || new Set()).has(disc)) {
      j.miscare('aceeași', n.nume, `${undePagina(tinta.pagina)}, fără întărire: ${disc ? 'aceeași discuție' : 'fără discuție'}`, n.text, detalii);
      return true;
    }
    const nou = { ...n, intariri: (n.intariri || 1) + 1, ultima: [n.ultima, data].sort().pop(), deReverificat: false };
    if (rang(note.PROVENIENTE[prov]) > rang(n.provenienta) && !citit) nou.provenienta = note.PROVENIENTE[prov];
    C.scrieNota(ctx.loc, R, tinta.pagina, nou);
    ctx.leaga(n.nume, disc);
    // o verificare în sursă (nu doar o citire) reînnoiește termenul paginii (§7)
    const reinnoit = prov === 'sursa' && !citit && K.reinnoieste(ctx.loc, tinta.pagina, data);
    j.miscare('întărește', n.nume, `${undePagina(tinta.pagina)} (×${nou.intariri}${n.deReverificat ? ', nu mai e de reverificat' : ''}${reinnoit ? `, pagina verificată la ${data}` : ''})`, n.text, { ...detalii, conv: disc });
    return true;
  }
  const vechile = [];
  for (const x of c.inlocuieste || []) { const v = inv.get(x); if (v) vechile.push(v); else j.rand(`„înlocuiește ${x}” nu s-a luat în seamă: nu e o notă din paginile cunoașterii${ist.has(x) ? ' (e deja în istoric)' : ''}`); }
  if (vechile.length > 1) { j.respins(text, 'pe paginile cunoașterii faptele nu se contopesc: câte unul pe rând', convRel); return false; }
  let vechea = vechile[0] || null;
  let dupa = null;
  let deReverificat = null;
  if (vechea && cheie(vechea.nota.provenienta) === 'om' && prov !== 'om') {
    // ce a spus omul nu-l înlocuiește o deducție; o verificare în sursă care nu se mai potrivește îl face „de reverificat” (§7)
    if (prov !== 'sursa' || citit) { j.respins(text, `o deducție nu înlocuiește ce a spus omul (${vechea.nota.nume})`, convRel); return false; }
    deReverificat = vechea;
    vechea = null;
  }
  if (vechea && prov === 'om' && cheie(vechea.nota.provenienta) === 'om') {
    const k = cantareste(ctx, { c, vechea: vechea.nota, omNou: omConv, vorbe, scris, despre: c.despre && require('./responsabil').element(c.despre) ? c.despre : despreaPaginii(ctx, vechea.pagina), subiect: vechea.pagina, agent, j });
    if (k.hot === 'ramane') return true;
    if (k.hot === 'amandoua') { dupa = k.dupa; vechea = null; }
  }
  const pagina = (vechea || deReverificat || vechile[0] || {}).pagina || slug(String(c.tema || '')).slice(0, 40).replace(/-+$/, '') || PAGINA_IMPLICITA;
  if (!K.eSubiect(pagina)) { j.respins(text, `„${pagina}” nu poate fi subiectul unei pagini (rezervat sau cu alte litere)`, convRel); return false; }
  const nota = note.cuNume({
    data, sursa: note.scurt(sursa, note.MAX_SURSA), provenienta: note.PROVENIENTE[prov], text: scris,
    panaLa: note.eData(c.termen) ? c.termen : null, inlocuieste: vechea ? [vechea.nota.nume] : [], alte: citit ? [CITIT] : [],
  }, new Set([...inv.keys(), ...ist]));
  const pb = note.probleme(nota);
  if (pb.length) { j.respins(text, pb.join('; '), convRel); return false; }
  // titlul paginii cum îl spune un om, cu diacritice, dat de model odată cu subiectul (raportul 93)
  const noua = K.facePagina(ctx.loc, pagina, { titlu: K.titluBun(pagina, c.titlu), proprietar: proprietarNou(ctx, agent, conv), azi: ctx.azi });
  if (noua) j.rand(`pagina nouă „${pagina}” (\`${K.RADACINA.caleParte(pagina)}\`), „${K.antet(ctx.loc, pagina).titlu}”, cu proprietarul ${K.antet(ctx.loc, pagina).proprietar || 'nescris'} și verificare trimestrială`);
  else if (c.titlu && K.puneTitlu(ctx.loc, pagina, c.titlu)) j.rand(`pagina „${pagina}” are acum titlul „${K.antet(ctx.loc, pagina).titlu}”`);
  C.scrieNota(ctx.loc, R, pagina, nota);
  ctx.leaga(nota.nume, disc);
  ctx.noi.add(nota.nume);
  if (vechea) {
    j.miscare('înlocuiește', nota.nume, `${undePagina(pagina)} (în locul lui ${vechea.nota.nume})`, scris, { ...detalii, conv: disc });
    C.mutaNota(ctx.loc, R, vechea.nota.nume, vechea.pagina, `istoric/${ctx.an}`);
    j.miscare('înlocuită', vechea.nota.nume, `în istoricul cunoașterii ${ctx.an} (de ${nota.nume})`, vechea.nota.text);
  } else j.miscare('adaugă', nota.nume, undePagina(pagina), scris, { ...detalii, conv: disc });
  if (deReverificat) {
    const { rand: _r, ...x } = deReverificat.nota;
    C.scrieNota(ctx.loc, R, deReverificat.pagina, { ...x, deReverificat: true });
    j.rand(`\`${x.nume}\` (spus de om) e „de reverificat”: o verificare în sursă spune altceva (\`${nota.nume}\`)`);
  }
  if (dupa) dupa(nota.nume);
  return true;
}

function aseazaHotarare(ctx, agent, { c, conv, convRel, data, prov, vorbe, scris, text, nume0, detalii, omConv, j }) {
  if (prov !== 'om' || !vorbe || !conv) { j.respins(text, 'o hotărâre se scrie doar cu vorbele omului, găsite în mesajele lui din discuție', convRel); return false; }
  let veche = null;
  for (const x of c.inlocuieste || []) {
    const h = H.lista(ctx.loc).find((y) => y.id === String(x).replace(/\.md$/, ''));
    if (h && !h.inlocuitaDe && !h.retrasa) { veche = h; break; }
    j.rand(`„înlocuiește ${x}” nu s-a luat în seamă: nu e o hotărâre valabilă`);
  }
  let r;
  try {
    r = H.scrie(ctx.loc, { data, titlu: c.titlu || scris, om: omConv ? omConv.id : null, numeOm: omConv ? omConv.nume : null, vorbe: faraGhilimele(vorbe), ceASchimbat: scris, conversatia: convRel, discutia: conv.titlu, inlocuieste: veche ? veche.id : null });
  } catch (e) { j.neasezat(text, `hotărârea nu s-a putut scrie: ${e.message}`); return false; }
  if (!r.nou) { j.miscare('aceeași', nume0, `în hotărârea \`${r.id}\`, deja scrisă`, scris, detalii); return true; }
  ctx.leaga(nume0, convRel);
  if (veche) {
    H.inlocuieste(ctx.loc, veche.id, r.fisier);
    j.miscare('înlocuiește', nume0, `în hotărârea \`${r.id}\` (în locul hotărârii \`${veche.id}\`)`, scris, detalii);
  } else j.miscare('adaugă', nume0, `în hotărârea \`${r.id}\``, scris, detalii);
  return true;
}

function aseazaNotaDiscutiei(ctx, { c, conv, convRel, data, scris, text, nume0, detalii, omConv, j }) {
  if (!conv || conv.fel !== 'om') { j.respins(text, 'nota discuției se scrie doar pentru o discuție cu omul, numită la „conversatia”', convRel); return false; }
  const randuri = (c.randuri || []).map((r) => note.textScris(r)).filter(Boolean);
  if (!randuri.length || randuri.length > T.MARGINI.randuriNotaDiscutiei) { j.respins(text, `nota discuției are cel mult ${T.MARGINI.randuriNotaDiscutiei} rânduri, nu ${randuri.length}`, convRel); return false; }
  const lung = randuri.find((r) => r.length > note.MAX_TEXT);
  if (lung) { j.respins(text, `un rând al notei discuției are ${lung.length} de caractere, peste ${note.MAX_TEXT}`, convRel); return false; }
  let r;
  try { r = D.scrieNotaDiscutiei(ctx.loc, { data, titlu: c.titlu || scris, randuri, conversatia: convRel, om: omConv ? omConv.id : null, numeOm: omConv ? omConv.nume : null, discutia: conv.titlu }); } catch (e) { j.neasezat(text, `nota discuției nu s-a putut scrie: ${e.message}`); return false; }
  if (!r.noua) { j.miscare('aceeași', nume0, 'în notele discuțiilor, discuția are deja notă', scris, detalii); return true; }
  j.miscare('adaugă', nume0, `în nota discuției \`${r.cale}\``, scris, detalii);
  return true;
}

// ---------- Locul personal: ce ține de o organizație a omului (memoria organizației §3) ----------

// Un fapt despre o organizație a omului, aflat într-o discuție personală: rămâne personal, în lista „Țin de
// <organizație>” (`memorie/tin-de.md`), până alege omul. Nu trece nimic singur și nu se scrie nimic în organizație.
function aseazaTinDe(ctx, { c, convRel, data, sursa, prov, citit, scris, text, nume0, detalii, j }) {
  const id = String(c.organizatie || '').trim();
  const org = ctx.organizatiileOmului.find((o) => o.id === id);
  if (!org) {
    j.neasezat(text, !id ? 'un fapt despre o organizație, fără organizația lui: în locul personal, ce s-a aflat e al omului' : `„${id}” nu e o organizație a omului de pe acest calculator`);
    return false;
  }
  const lista = TD.citeste(ctx.loc);
  const deja = (c.aceeasi && lista.find((x) => x.nume === c.aceeasi)) || lista.find((x) => x.nume === nume0);
  if (deja) {
    const stare = deja.stare === 'nehotarat' ? 'nehotărât' : deja.stare === 'dus' ? `dus pe ${deja.cand}` : `închis pe ${deja.cand}`;
    j.miscare('aceeași', deja.nume, `în „Țin de”, fără schimbare (${stare})`, deja.text, detalii);
    return true;
  }
  const nota = note.cuNume({ data, sursa: note.scurt(sursa, note.MAX_SURSA), provenienta: note.PROVENIENTE[prov], text: scris, alte: citit ? [CITIT] : [] }, new Set(lista.map((x) => x.nume)));
  const pb = note.probleme(nota);
  if (pb.length) { j.respins(text, pb.join('; '), convRel); return false; }
  TD.adauga(ctx.loc, { nota, organizatie: org.id, aflat: ctx.azi, conversatia: convRel });
  ctx.leaga(nota.nume, convRel);
  j.miscare('ține de', nota.nume, `în „Țin de ${org.nume}” (\`${cale.tinDe()}\`), nehotărât`, scris, detalii);
  return true;
}

// ---------- Memoria organizației: unde e o notă, închiderile aplicate ----------

// Unde e o notă din față: în caietul unui rol (pe de rost, o temă) sau pe o pagină de cunoaștere. → { fel, agent?, parte }
function gasesteNota(ctx, nume) {
  for (const p of K.pagini(ctx.loc)) if (C.citesteParte(ctx.loc, K.RADACINA, p).note.some((n) => n.nume === nume)) return { fel: 'pagina', parte: p };
  for (const r of ctx.roluri) {
    for (const p of ['pe-de-rost', ...C.teme(ctx.loc, r.id)]) if (C.citesteParte(ctx.loc, r.id, p).note.some((n) => n.nume === nume)) return { fel: 'caiet', agent: r.id, parte: p };
  }
  return null;
}

// Perechile notă–om ale unei observații de contrazicere, scrise de somn în textul ei: „`n-…` (om:<id>)”.
const NOTA_OM = /`(n-[a-z0-9]{4,16})` \(om:([a-z0-9][a-z0-9-]{0,63})\)/g;
const perechi = (o) => [...String(o.text || '').matchAll(NOTA_OM)].map((m) => ({ nume: m[1], om: m[2] }));

// Contrazicerile închise cu o alegere care țin încă în față o vorbă care a pierdut: [{ o, pierd: [{ nume, om }] }].
function inchideriDeAplicat(ctx) {
  if (!ctx.organizatie || !D.areJurnal(ctx.loc)) return [];
  const out = [];
  for (const o of require('./jurnal').lista(ctx.loc, { stare: 'inchisa' })) {
    const pp = perechi(o);
    if (!o.alegere || !pp.length || o.alegere === AMANDOUA) continue;
    const castiga = ctx.oameni.find((x) => alegereaOmului(x) === o.alegere);
    if (!castiga) continue;
    const pierd = pp.filter((p) => p.om !== castiga.id && gasesteNota(ctx, p.nume));
    if (pierd.length) out.push({ o, castiga, pierd });
  }
  return out;
}

// Închiderea aplicată (§4, §5): la somnul de după închidere, vorba aleasă rămâne, cealaltă trece în istoric.
function aplicaInchiderile(ctx, j) {
  const agenti = new Set();
  for (const { o, castiga, pierd } of inchideriDeAplicat(ctx)) {
    for (const p of pierd) {
      const u = gasesteNota(ctx, p.nume);
      if (u.agent) agenti.add(u.agent);
      const n = u.fel === 'pagina' ? C.citesteParte(ctx.loc, K.RADACINA, u.parte).note.find((x) => x.nume === p.nume) : C.citesteParte(ctx.loc, u.agent, u.parte).note.find((x) => x.nume === p.nume);
      if (u.fel === 'pagina') C.mutaNota(ctx.loc, K.RADACINA, p.nume, u.parte, `istoric/${ctx.an}`);
      else C.mutaNota(ctx.loc, u.agent, p.nume, u.parte, `istoric/${ctx.an}`);
      const unde = u.fel === 'pagina' ? `de pe pagina „${u.parte}” în istoricul cunoașterii ${ctx.an}` : `din caietul lui ${u.agent} (${u.parte === 'pe-de-rost' ? 'pe de rost' : `tema „${u.parte}”`}) în istoric ${ctx.an}`;
      j.miscare('înlocuită', p.nume, `${unde} (observația ${o.id}, închisă cu „${o.alegere}”: rămâne ce a spus ${castiga.nume})`, n ? n.text : p.nume);
    }
  }
  return agenti;
}

// Ce are organizația de lucru fără conversații noi: notele zilei ale locului sau o închidere de aplicat.
// În locul personal: notele zilei ale locului, scrise de sesiune, pe care le consumă somnul omului (raportul 93).
function areOrganizatia(loc) {
  if (felulLocului(loc) === 'personal') return randuriZilei(loc, K.RADACINA).randuri.length > 0;
  if (randuriZilei(loc, K.RADACINA).randuri.length) return true;
  const ctx = { loc, organizatie: true, oameni: S.membrii(loc).filter((x) => x && x.id).map((x) => ({ id: String(x.id), nume: x.nume ? String(x.nume) : String(x.id) })), roluri: roluriLoc(loc) };
  if (inchideriDeAplicat(ctx).length > 0) return true;
  return scrieriDeVazut({ ...ctx, singur: ctx.oameni.length === 1 }).length > 0;
}

// Regulile scrise ziua fără responsabil (raportul 93, plasa): commiturile de după ultimul somn care au schimbat
// `reguli.md` sau un `standard.md`, al căror autor nu răspunde de el. Într-o organizație cu un singur om, nimic.
function scrieriDeVazut(ctx) {
  if (!ctx.organizatie || ctx.singur || !D.areJurnal(ctx.loc)) return [];
  try { return require('./plasa-regulilor').deVazut(ctx.loc); } catch { return []; }
}

// Întreținerea paginilor: termenul unei note trecut → retrasă; o pagină peste margine → coboară cea mai de mult
// neîntărită (întâi cele care nu sunt spuse de om) în istoric.
function intretinePagini(ctx, j) {
  for (const p of K.pagini(ctx.loc)) {
    for (const n of C.citesteParte(ctx.loc, K.RADACINA, p).note) if (n.panaLa && n.panaLa < ctx.azi) retrageFapt(ctx, p, n, `termenul ${n.panaLa} a trecut`, j);
    for (;;) {
      const parte = C.citesteParte(ctx.loc, K.RADACINA, p);
      if (parte.caractere <= T.MARGINI.paginaCunoasterii) break;
      const n = deCoborat(parte.note, ctx.noi)[0];
      if (!n) break;
      C.mutaNota(ctx.loc, K.RADACINA, n.nume, p, `istoric/${ctx.an}`);
      j.miscare('coboară', n.nume, `de pe pagina „${p}” în istoricul cunoașterii ${ctx.an} (pagina trecea de margine)`, n.text);
    }
  }
}

// ---------- Notele rescrise de mână ----------
// Partea `caiet/` o ține somnul (D §3); un agent care rescrie de mână o notă păstrează numele ei, iar somnul ar vedea-o
// „aceeași” și ar întări-o, cu textul vechi pierdut (scenariul 5, raportul 80). Textul lăsat de somn e cel al ultimei
// mișcări a notei din notele somnului (o „aceeași” nu-l are în locul obișnuit, deci nu se ia). O notă din pe de rost
// sau dintr-o temă cu același nume și alt text (fără să conteze coada, spațiile, majusculele, diacriticele) e o
// înlocuire: textul vechi merge în istoric, iar cel nou rămâne pe rândul lui, cu nume nou și `înlocuiește`.
const acelasiText = (a, b) => note.fara(note.textFinal(a)) === note.fara(note.textFinal(b));

function rescrise(loc, agent, toate = miscarile(loc)) {
  const lasat = new Map();
  for (const m of toate) if (m.agent === agent && m.miscare !== 'aceeași') lasat.set(m.nume, m.text);
  const out = [];
  if (!lasat.size) return out;
  for (const parte of ['pe-de-rost', ...C.teme(loc, agent)]) {
    for (const n of C.citesteParte(loc, agent, parte).note) {
      if (n.nume && lasat.has(n.nume) && !acelasiText(lasat.get(n.nume), n.text)) out.push({ parte, nota: n, vechi: lasat.get(n.nume) });
    }
  }
  return out;
}

// Ziua rescrierii: a fișierului (scris ultima oară de agent, înaintea somnului), cel mult azi, cel puțin data notei.
function ziuaRescrierii(ctx, parte, agent, n) {
  let zi = ctx.azi;
  try { zi = ziLocala(fs.statSync(path.join(ctx.loc, C.caleParte(agent, parte))).mtime); } catch { /* azi */ }
  return [n.data, [zi, ctx.azi].sort()[0]].sort().pop();
}

function aseazaRescrise(ctx, agent, j) {
  const ist = `istoric/${ctx.an}`;
  for (const { parte, nota: n, vechi } of rescrise(ctx.loc, agent, ctx.toate)) {
    const { rand: _r, ...cur } = n;
    const ocupate = new Set([...inventar(ctx, agent).keys(), ...inIstoric(ctx, agent)]);
    // proveniența rămâne cum e scrisă pe rând: o rescriere nu are discuție în care să se caute vorbele omului
    const nou = note.cuNume({ ...cur, nume: null, intariri: null, ultima: null, data: ziuaRescrierii(ctx, parte, agent, n), inlocuieste: [n.nume], deReverificat: false }, ocupate);
    const veche = { ...cur, text: vechi, deReverificat: false };
    const pb = [...note.probleme(nou), ...note.probleme(veche)];
    if (pb.length) { j.rand(`\`${n.nume}\` a fost rescrisă de mână, dar nu se poate înlocui: ${pb.join('; ')}`); continue; }
    C.scrieNota(ctx.loc, agent, ist, veche);
    C.rescrieNota(ctx.loc, agent, parte, n.nume, nou);
    const tema = ctx.temaDe.get(n.nume) || (parte === 'pe-de-rost' ? null : parte);
    if (tema) ctx.temaDe.set(nou.nume, tema);
    ctx.noi.add(nou.nume);
    j.miscare('înlocuiește', nou.nume, `${undeText({ fel: 'caiet', parte })} (rescrisă de mână, în locul lui ${n.nume})`, nou.text, { prov: nou.provenienta });
    j.miscare('înlocuită', n.nume, `în istoric ${ctx.an} (de ${nou.nume}, rescrisă de mână)`, vechi);
  }
}

// ---------- 5. Întreținerea: retrage, coboară, contopește ----------

async function intretine(ctx, agent, j) {
  const m = T.margini(ctx.rol(agent).treapta);
  const ist = `istoric/${ctx.an}`;
  for (const parte of ['pe-de-rost', ...C.teme(ctx.loc, agent)]) {
    for (const n of C.citesteParte(ctx.loc, agent, parte).note) {
      if (n.panaLa && n.panaLa < ctx.azi) { C.mutaNota(ctx.loc, agent, n.nume, parte, ist); j.miscare('retrage', n.nume, `din ${parte === 'pe-de-rost' ? 'pe de rost' : `tema „${parte}”`} în istoric ${ctx.an} (termenul ${n.panaLa} a trecut)`, n.text); }
    }
  }
  for (;;) {
    const pdr = C.citesteParte(ctx.loc, agent, 'pe-de-rost');
    if (pdr.note.length <= m.peDeRost) break;
    coboaraDinPeDeRost(ctx, agent, deCoborat(pdr.note, ctx.noi)[0], j);
  }
  const coboaraUna = (tema) => {
    const n = deCoborat(C.citesteParte(ctx.loc, agent, tema).note, ctx.noi)[0];
    if (!n) return false;
    C.mutaNota(ctx.loc, agent, n.nume, tema, ist);
    j.miscare('coboară', n.nume, `din tema „${tema}” în istoric ${ctx.an} (tema trecea de pagină)`, n.text);
    return true;
  };
  // o temă peste pagină: întâi contopirea (cel mult un apel pe temă într-o rulare), apoi, dacă tot nu încape, coboară
  for (const tema of C.teme(ctx.loc, agent)) {
    if (C.citesteParte(ctx.loc, agent, tema).caractere <= m.paginaTemei) continue;
    const k = `${agent}/${tema}`;
    if (!ctx.contopite.has(k)) { ctx.contopite.add(k); await contopeste(ctx, agent, tema, j); }
    while (C.citesteParte(ctx.loc, agent, tema).caractere > m.paginaTemei && coboaraUna(tema)) { /* până încape */ }
  }
  const teme = C.teme(ctx.loc, agent);
  if (teme.length > m.teme) j.rand(`caietul are ${teme.length} teme, peste ${m.teme}: temele noi se resping până se strâng`);
}

async function contopeste(ctx, agent, tema, j) {
  const parte = C.citesteParte(ctx.loc, agent, tema);
  const cazuri = parte.note.filter((n) => cheie(n.provenienta) !== 'om');
  if (cazuri.length < 2) return;
  const r = await ctx.cheama({
    fel: 'contopire', clasa: T.clasaModelului(ctx.rol(agent).treapta), instructiuni: A.INSTRUCTIUNI_CONTOPIRE, schema: A.SCHEMA_CONTOPIRE,
    text: `Tema „${tema}” din caietul asistentului ${ctx.rol(agent).nume}.\n\n${cazuri.map((n) => `- ${n.nume}: ${n.text}`).join('\n')}\n`,
  });
  if (!r || !Array.isArray(r.generale)) { j.rand(`contopirea temei „${tema}” n-a întors forma cerută; tema se strânge doar prin coborâri`); return; }
  const folosite = new Set();
  for (const g of r.generale) {
    const t = note.textScris(g && g.text);
    const numite = [...new Set(Array.isArray(g && g.cazuri) ? g.cazuri.map(String) : [])];
    const acum = new Map(C.citesteParte(ctx.loc, agent, tema).note.map((n) => [n.nume, n]));
    const alese = numite.map((x) => acum.get(x)).filter(Boolean);
    let motiv = null;
    if (!t) motiv = 'fără text';
    else if (t.length > note.MAX_TEXT) motiv = `are ${t.length} de caractere, peste ${note.MAX_TEXT}`;
    else if (alese.length < 2 || alese.length !== numite.length) motiv = 'nu numește cel puțin două note ale temei';
    else if (alese.some((n) => cheie(n.provenienta) === 'om')) motiv = 'ce a spus omul nu se contopește';
    else if (alese.some((n) => folosite.has(n.nume))) motiv = 'un caz e deja într-o altă notă generală';
    else if (t.length >= alese.reduce((s, n) => s + n.text.length, 0)) motiv = 'nu e mai scurtă decât cazurile';
    if (motiv) { j.respins(t || '(gol)', `nota generală a temei „${tema}”: ${motiv}`); continue; }
    const ocupate = new Set([...inventar(ctx, agent).keys(), ...inIstoric(ctx, agent)]);
    const nota = note.cuNume({
      data: ctx.azi, sursa: 'contopirea somnului', provenienta: note.PROVENIENTE.dedus, text: t, inlocuieste: alese.map((n) => n.nume),
      carti: [...new Set(alese.flatMap((n) => n.carti || []))], alte: alese.some(dinCitit) ? [CITIT] : [],
    }, ocupate);
    nota.intariri = Math.max(...alese.map((n) => n.intariri || 1));
    nota.ultima = alese.map((n) => n.ultima || n.data).sort().pop();
    C.scrieNota(ctx.loc, agent, tema, nota);
    ctx.noi.add(nota.nume);
    j.miscare('contopește', nota.nume, `în tema „${tema}” (din ${alese.map((n) => n.nume).join(', ')})`, t, { prov: note.PROVENIENTE.dedus });
    for (const n of alese) {
      folosite.add(n.nume);
      C.mutaNota(ctx.loc, agent, n.nume, tema, `istoric/${ctx.an}`);
      j.miscare('contopită', n.nume, `din tema „${tema}” în istoric ${ctx.an} (în ${nota.nume})`, n.text);
    }
  }
}

// ---------- 2–4. Un lot ----------

// Notele existente din pachet (D §6 pasul 2): „pe de rost” întreg și, din teme (cu preferințele și „Aflat în lucru”
// din profil, unde e locul personal), cele apropiate de lot, cât încap în 12.000 de caractere. Apropierea: cuvinte
// comune, cu normalizarea căutării din `memorie.js` (fără diacritice, fără terminații, fără cuvintele de legătură).
const MARGINE_NOTE_LOT = 12000;
function radacini(text) {
  const { termeni, fara } = require('./memorie');
  const r = new Set();
  for (const w of new Set(fara(String(text)).split(/[^a-z0-9]+/))) if (w.length >= 3) for (const g of termeni(w)) for (const x of g) r.add(x);
  return r;
}

function textNote(ctx, agent, deLot) {
  const b = [];
  // într-o organizație, o notă spusă de om își arată omul: „- n-ab12 (Luciana Pop): …” (contrazicerile, §4)
  const cine = (n) => { const o = cheie(n.provenienta) === 'om' ? ctx.omulNotei(n) : null; return o ? ` (${o.nume})` : ''; };
  const rand = (n) => `- ${n.nume}${cine(n)}: ${n.text}`;
  if (agent) {
    const pdr = C.citesteParte(ctx.loc, agent, 'pe-de-rost').note;
    b.push('### Pe de rost', ...(pdr.length ? pdr.map(rand) : ['(nimic)']));
  } else b.push('(Lotul organizației: discuțiile fără asistent nu au caiet.)');
  const ale = radacini(deLot);
  const candidate = [];
  if (agent) for (const t of C.teme(ctx.loc, agent)) for (const n of C.citesteParte(ctx.loc, agent, t).note) candidate.push({ grup: `### Tema „${t}”`, n, rand: rand(n) });
  if (ctx.organizatie) for (const p of K.pagini(ctx.loc)) for (const n of C.citesteParte(ctx.loc, K.RADACINA, p).note) candidate.push({ grup: `### Cunoașterea locului, pagina „${p}”`, n, rand: rand(n) });
  if (ctx.personal) {
    for (const x of D.preferinte(ctx.personal).filter((p) => !p.inlocuita)) candidate.push({ grup: '### Preferințele omului', n: x.nota, rand: `- ${x.nota.nume}: ${x.nota.text}` });
    for (const x of D.noteProfil(ctx.personal, A.FISIERE_PROFIL)) candidate.push({ grup: '### Despre om (profil, „Aflat în lucru”)', n: x.nota, rand: `- ${x.nota.nume} (${x.fisier}): ${x.nota.text}` });
  }
  // ce ține deja de organizațiile omului, ca să nu fie pus a doua oară (și cele duse sau închise)
  if (ctx.personalLoc && ctx.organizatiileOmului.length) {
    for (const x of TD.citeste(ctx.loc)) candidate.push({ grup: `### Țin de organizațiile omului (\`${cale.tinDe()}\`)`, n: x.nota, rand: `- ${x.nume} (ține de ${x.organizatie}, ${x.stare === 'nehotarat' ? 'nehotărât' : x.stare === 'dus' ? 'dus' : 'închis'}): ${x.text}` });
  }
  for (const x of candidate) { let s = 0; for (const r of radacini(x.n.text)) if (ale.has(r)) s += 1; x.scor = s; }
  const alese = candidate.filter((x) => x.scor > 0)
    .sort((a, c) => c.scor - a.scor || (c.n.intariri || 1) - (a.n.intariri || 1) || String(c.n.ultima || c.n.data).localeCompare(String(a.n.ultima || a.n.data)));
  const grupuri = new Map();
  let caractere = 0;
  for (const x of alese) {
    const cost = x.rand.length + 1 + (grupuri.has(x.grup) ? 0 : x.grup.length + 2);
    if (caractere + cost > MARGINE_NOTE_LOT) continue;
    caractere += cost;
    if (!grupuri.has(x.grup)) grupuri.set(x.grup, []);
    grupuri.get(x.grup).push(x.rand);
  }
  for (const [g, r] of grupuri) b.push('', g, ...r);
  const ramase = candidate.length - [...grupuri.values()].reduce((s, r) => s + r.length, 0);
  if (ramase) b.push('', `(Alte ${ramase} note din teme nu sunt aici: nu par legate de aceste conversații.)`);
  return b.join('\n');
}

// Ce e deja scris în loc de agent, ziua (D §5): `reguli.md` și, în locul personal, fișierele profilului (oamenii,
// profilul, obiectivele, stilul de lucru, valorile), ca somnul să nu le scoată a doua oară (raportul 80: Sergiu în trei
// locuri, hotărârea și în `reguli.md`, și pe de rost). Notele cu nume din profil nu intră aici: sunt deja printre
// notele agentului. Cel mult 6.000 de caractere, peste marginea notelor; ce nu încape se taie de la început, deci
// rămâne ce e mai nou. Preferințele nu sunt aici: ele sunt note, în partea notelor.
const MARGINE_SCRIS_IN_LOC = 6000;
function observatiiDeVazut(ctx) {
  const prag = Date.parse(`${ctx.azi}T12:00:00`) - ZILE_INCHISA_DE_CURAND * 864e5;
  let toate = [];
  try { toate = require('./jurnal').lista(ctx.loc); } catch { return []; }
  return toate.filter((o) => o.stare !== 'inchisa' || (o.inchisaLa && Date.parse(o.inchisaLa) >= prag)).slice(-20);
}
const TAIAT = '(… începutul tăiat)';
function textScrisInLoc(ctx) {
  const fis = [cale.reguli(), ...(ctx.personalLoc ? A.FISIERE_PROFIL.map((f) => `${cale.profil()}/${f}.md`) : [])];
  const bucati = [];
  // într-o organizație (§5, „nu scoate ce e deja scris”): ce a aflat fiecare rol la onboarding, cuprinsul cunoașterii
  // și hotărârile valabile; înaintea regulamentului, ca tăietura de la început să-l lase pe el
  if (ctx.organizatie) {
    for (const r of ctx.roluri) {
      let t;
      try { t = fs.readFileSync(path.join(ctx.loc, cale.dirRol(r.id), 'organizatia.md'), 'utf8'); } catch { continue; }
      t = t.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').replace(/<!--[\s\S]*?-->/g, '').replace(/\n{3,}/g, '\n\n').trim().replace(/^(#{1,6}) /gm, '###$1 ');
      if (t) bucati.push(`### ${cale.dirRol(r.id)}/organizatia.md\n\n${t}`);
    }
    const pg = K.pagini(ctx.loc);
    if (pg.length) bucati.push(`### Cuprinsul cunoașterii (${K.CUPRINS})\n\n${pg.map((p) => { const a = K.antet(ctx.loc, p) || {}; return `- ${p}: ${a.titlu || p}, ${C.citesteParte(ctx.loc, K.RADACINA, p).note.length} note`; }).join('\n')}`);
    const h = H.valabile(ctx.loc).slice(-T.MARGINI.hotarariInLot);
    if (h.length) bucati.push(`### Hotărârile valabile (${cale.decizii()}/)\n\n${h.map((x) => `- ${x.id}: ${x.titlu}`).join('\n')}`);
    // observațiile deschise și cele închise de curând (raportul 93): una nouă pe același lucru se adună la ele
    const obs = D.areJurnal(ctx.loc) ? observatiiDeVazut(ctx) : [];
    if (obs.length) bucati.push(`### Observațiile din Jurnal (deschise și închise în ultimele ${ZILE_INCHISA_DE_CURAND} de zile)\n\n${obs.map((o) => `- ${o.id} (${o.stare === 'inchisa' ? `închisă pe ${ziLocala(new Date(o.inchisaLa))}` : 'deschisă'}${o.despre ? `, despre ${o.despre}` : ''}): ${note.scurt(o.subiect || o.text, 120)}`).join('\n')}`);
  }
  for (const rel of fis) {
    let t;
    try { t = fs.readFileSync(path.join(ctx.loc, rel), 'utf8'); } catch { continue; }
    t = t.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/)
      .filter((r) => !(note.citesteRand(r) || {}).coada).join('\n').replace(/\n{3,}/g, '\n\n').trim()
      .replace(/^(#{1,6}) /gm, '###$1 '); // titlurile fișierului rămân sub titlul lui, nu par părți ale lotului
    if (t) bucati.push(`### ${rel}\n\n${t}`);
  }
  // preferințele scrise de agent fără forma notei nu sunt printre note (proba din raportul 81: somnul a pus-o a doua
  // oară, în caiet): intră aici, cu titlul și textul
  if (ctx.personalLoc) {
    const dir = path.join(ctx.loc, cale.preferinte());
    const fara = [];
    let fis = [];
    try { fis = fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort(); } catch { /* fără preferințe */ }
    for (const f of fis) {
      let t;
      try { t = fs.readFileSync(path.join(dir, f), 'utf8'); } catch { continue; }
      const antet = (/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(t) || [])[1] || '';
      if (/^(inlocuita_de|retrasa):/m.test(antet) || note.citesteText(t).length) continue;
      const titlu = ((/^titlu:\s*(.*)$/m.exec(antet) || [])[1] || '').replace(/^["„]|["”]$/g, '').trim();
      const corp = note.textFinal(t.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '').replace(/<!--[\s\S]*?-->/g, ''));
      if (titlu || corp) fara.push(`- ${[titlu, corp].filter(Boolean).join(': ')}`);
    }
    if (fara.length) bucati.push(`### ${cale.preferinte()}/ (preferințe scrise fără forma notei)\n\n${fara.join('\n')}`);
  }
  let s = bucati.join('\n\n');
  if (s.length > MARGINE_SCRIS_IN_LOC) {
    s = s.slice(s.length - (MARGINE_SCRIS_IN_LOC - TAIAT.length - 1));
    s = `${TAIAT}\n${s.slice(s.indexOf('\n') + 1)}`;
  }
  return s;
}

function textLot(ctx, lot, zilei) {
  const r = ctx.rol(lot.agent);
  const m = T.margini(r.treapta);
  const unde = ctx.personalLoc ? 'locul personal al omului' : `organizația „${dateLoc(ctx.loc).nume || path.basename(ctx.loc)}”`;
  const scris = textScrisInLoc(ctx);
  const cap = lot.agent
    ? [`Asistentul: ${r.nume} (\`${r.id}\`)${r.functie ? `, ${r.functie}` : ''}, în ${unde}. Azi e ${ctx.azi}.`, ...(ctx.numeleOmului ? [`Omul: ${ctx.numeleOmului}.`] : []),
      (() => { const teme = C.teme(ctx.loc, lot.agent); return `Temele caietului (${teme.length} din cel mult ${m.teme}): ${teme.join(', ') || 'niciuna încă'}.`; })()]
    : [`Lotul organizației: discuțiile fără asistent din ${unde} și notele zilei ale locului. Azi e ${ctx.azi}.`, ...(ctx.organizatie && ctx.roluri.length ? [`Rolurile locului (id: nume): ${ctx.roluri.map((r) => `${r.id}: ${r.nume}${r.functie ? `, ${r.functie}` : ''}`).join('; ')}.`] : [])];
  if (ctx.organizatie) cap.push(`Oamenii: fiecare conversație își numește omul („omul: …”). ${ctx.singur ? 'Organizația are un singur om.' : `Organizația are ${ctx.oameni.length} oameni: ${ctx.oameni.map((o) => o.nume).join(', ')}.`}`);
  if (ctx.personalLoc && ctx.organizatiileOmului.length) cap.push(`Organizațiile omului de pe acest calculator (id: nume): ${ctx.organizatiileOmului.map((o) => `${o.id}: ${o.nume}`).join('; ')}.`);
  return [
    ...cap,
    '', lot.agent ? '## Notele pe care le are deja asistentul' : '## Notele pe care le are deja organizația', '', textNote(ctx, lot.agent, `${lot.text || ''}\n${zilei.map((z) => z.rand).join('\n')}`),
    ...(scris ? ['', '## Ce e deja scris în loc', '', scris] : []),
    ...(zilei.length ? ['', lot.zileiLocului ? '## Notele zilei ale locului personal de așezat (`cunoastere/notele-zilei.md`)' : lot.agent ? '## Notele zilei de așezat' : '## Notele zilei ale locului de așezat (`cunoastere/notele-zilei.md`)', '', ...zilei.map((z) => `- ${z.id}: ${z.rand.replace(/^\s*[-*]\s+/, '')}`)] : []),
    '', '## Conversațiile', '', lot.text || 'Nicio conversație nouă: doar notele zilei.', '',
  ].join('\n');
}

async function aseazaLot(ctx, lot, j) {
  const agent = lot.agent;
  // notele zilei: ale agentului (`caiet.md`) sau, la lotul organizației, ale locului (`cunoastere/notele-zilei.md`)
  const radZilei = lot.zileiLocului ? K.RADACINA : agent || K.RADACINA;
  const { doc, randuri: zilei } = lot.cuZilei ? randuriZilei(ctx.loc, radZilei) : { doc: null, randuri: [] };
  const r = await ctx.cheama({ fel: 'extragere', clasa: T.clasaModelului(ctx.rol(agent).treapta), instructiuni: ctx.organizatie ? A.instructiuniExtragere({ organizatie: true }) : ctx.organizatiileOmului.length ? A.instructiuniExtragere({ cuOrganizatii: true }) : A.INSTRUCTIUNI_EXTRAGERE, text: textLot(ctx, lot, zilei), schema: A.SCHEMA_EXTRAGERE });
  if (!r || !Array.isArray(r.candidati)) throw new Error('răspunsul extragerii nu are forma cerută (lipsește lista „candidati”)');
  const acoperite = new Set();
  for (const brut of r.candidati) {
    const { candidat: c, motiv } = A.curataCandidat(brut);
    if (!c) { j.respins(brut && typeof brut.text === 'string' ? brut.text : JSON.stringify(brut).slice(0, 120), `fără formă: ${motiv}`); continue; }
    let z = null;
    if (c.zilei) {
      z = zilei.find((x) => x.id === c.zilei) || null;
      if (z && acoperite.has(z.id)) { j.respins(c.text, `nota zilei ${z.id} e deja așezată`); continue; }
    }
    if (aseazaCandidat(ctx, agent, c, z, j) && z) acoperite.add(z.id);
  }
  if (!zilei.length) return;
  if (!agent) { golesteZileiLocului(ctx, zilei, acoperite, doc, j); return; }
  // notele zilei cărora modelul nu le-a găsit loc merg în tema `diverse`, ca să nu se piardă (un rând vechi care nu e
  // notă devine notă dedusă, cu data lui); doar unul care nu poate fi notă (sau fără loc de temă) ajunge în istoric.
  // Fișierul rămâne cu antetul lui.
  const brute = [];
  const tema = temaDeCoborare(ctx, agent, null);
  for (const z of zilei.filter((x) => !acoperite.has(x.id))) {
    const textRand = z.rand.replace(/^\s*[-*]\s+/, '').trim();
    const d = (textRand.match(DATA) || [])[0];
    const baza = z.nota || { data: d && note.eData(d) ? d : ctx.azi, sursa: 'caiet.md vechi', provenienta: note.PROVENIENTE.dedus, text: textRand };
    const n = note.cuNume(baza, new Set([...inventar(ctx, agent).keys(), ...inIstoric(ctx, agent)]));
    if (tema && !note.probleme(n).length && !areSecret(n.text)) {
      C.scrieNota(ctx.loc, agent, tema, n);
      ctx.temaDe.set(n.nume, tema);
      j.miscare('adaugă', n.nume, `în tema „${tema}” (nota zilei, fără loc găsit de model)`, n.text, { prov: n.provenienta });
    } else if (areSecret(textRand)) j.respins('[text cu un secret, nescris aici]', 'rând din notele zilei care pare să conțină un secret: scos');
    else { brute.push(z.rand.trim()); j.neasezat(textRand, `rând din notele zilei, pus în istoric ${ctx.an}${tema ? '' : ': caietul nu mai are loc de tema „diverse”'}`); }
  }
  D.adaugaInIstoric(ctx.loc, agent, ctx.an, brute);
  scoateZilei(ctx, radZilei, zilei, doc);
}

// Notele zilei citite ies din fișier; fișierul a putut primi rânduri noi între timp, deci se scot doar rândurile citite,
// după text. Antetul rămâne.
function scoateZilei(ctx, rad, zilei, doc) {
  const scoase = new Set(zilei.map((z) => z.i));
  const acum = C.citesteParte(ctx.loc, rad, 'zilei');
  const ramase = [...acum.randuri];
  for (const i of [...scoase].sort((a, b) => b - a)) if (ramase[i] === doc.randuri[i]) ramase.splice(i, 1);
  while (ramase.length && ramase[ramase.length - 1] === '') ramase.pop();
  const abs = path.join(ctx.loc, acum.cale);
  fs.writeFileSync(`${abs}.tmp`, `${ramase.join(acum.eol)}${acum.eol}`);
  fs.renameSync(`${abs}.tmp`, abs);
}

// Rândurile regulamentului și hotărârile valabile (titlul și „Ce a schimbat”), cu rădăcinile cuvintelor lor.
function scriseDeja(ctx) {
  const out = [];
  let reguli = '';
  try { reguli = fs.readFileSync(path.join(ctx.loc, cale.reguli()), 'utf8'); } catch { /* fără regulament */ }
  for (const r of reguli.split(/\r?\n/)) if (/^\s*[-*]\s+\S/.test(r)) out.push({ unde: 'în `reguli.md`', r: radacini(r) });
  for (const h of H.valabile(ctx.loc)) {
    const ce = (/## Ce a schimbat\s+([\s\S]*?)(?:\n## |$)/.exec(h.text || '') || [])[1] || '';
    out.push({ unde: `în hotărârea \`${h.id}\``, r: radacini(`${h.titlu}\n${ce}`) });
  }
  return out;
}
// O notă e deja scrisă când cel puțin 60% din cuvintele ei (rădăcinile, cel puțin trei) sunt într-un singur rând al
// regulamentului sau într-o singură hotărâre. → unde, sau null
function dejaScrisaCaText(scrise, text) {
  const ale = radacini(text);
  if (ale.size < 3) return null;
  for (const s of scrise) { let n = 0; for (const x of ale) if (s.r.has(x)) n += 1; if (n / ale.size >= 0.6) return s.unde; }
  return null;
}

// Notele zilei ale locului cărora modelul nu le-a găsit loc merg pe pagina `diverse`, ca fapte, ca să nu se piardă;
// un rând care nu poate fi notă ajunge, întocmai, în istoricul cunoașterii.
function golesteZileiLocului(ctx, zilei, acoperite, doc, j) {
  const brute = [];
  const scrise = scriseDeja(ctx);
  for (const z of zilei.filter((x) => !acoperite.has(x.id))) {
    const textRand = z.rand.replace(/^\s*[-*]\s+/, '').trim();
    // plasa, fără model (raportul 93): o notă care repetă un rând din regulament sau o hotărâre valabilă nu ajunge pe
    // `diverse`; se lasă deoparte, iar nota somnului o spune
    const dubla = dejaScrisaCaText(scrise, z.nota ? z.nota.text : textRand);
    if (dubla) { j.rand(`nota zilei „${note.scurt(z.nota ? z.nota.text : textRand, 120)}” spune ce e deja ${dubla}: lăsată deoparte, nescrisă pe „${PAGINA_IMPLICITA}”`); continue; }
    const d = (textRand.match(DATA) || [])[0];
    const baza = z.nota || { data: d && note.eData(d) ? d : ctx.azi, sursa: 'notele zilei ale locului', provenienta: note.PROVENIENTE.dedus, text: textRand };
    const n = note.cuNume(baza, new Set([...K.inventar(ctx.loc).keys(), ...inIstoricCunoastere(ctx)]));
    if (areSecret(textRand)) { j.respins('[text cu un secret, nescris aici]', 'rând din notele zilei ale locului care pare să conțină un secret: scos'); continue; }
    if (!note.probleme(n).length) {
      if (K.facePagina(ctx.loc, PAGINA_IMPLICITA, { proprietar: proprietarNou(ctx, null, null), azi: ctx.azi })) j.rand(`pagina nouă „${PAGINA_IMPLICITA}”, pentru faptele fără subiect`);
      C.scrieNota(ctx.loc, K.RADACINA, PAGINA_IMPLICITA, n);
      j.miscare('adaugă', n.nume, `${undePagina(PAGINA_IMPLICITA)} (nota zilei, fără loc găsit de model)`, n.text, { prov: n.provenienta });
    } else { brute.push(z.rand.trim()); j.neasezat(textRand, `rând din notele zilei ale locului, pus în istoricul cunoașterii ${ctx.an}`); }
  }
  if (brute.length) {
    const abs = path.join(ctx.loc, K.RADACINA.caleParte(`istoric/${ctx.an}`));
    let t = '';
    try { t = fs.readFileSync(abs, 'utf8'); } catch { t = `${K.RADACINA.cap(`istoric/${ctx.an}`).join('\n')}\n`; }
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, `${t.replace(/\s*$/, '\n')}\n${brute.join('\n')}\n`);
  }
  scoateZilei(ctx, K.RADACINA, zilei, doc);
}

// Dublurile lăsate de o mutare oprită la jumătate: nota rămâne în partea cea mai de sus (pe de rost, temă, istoric).
function faraDubluri(ctx, agent) {
  const parti = ['pe-de-rost', ...C.teme(ctx.loc, agent), ...C.aniIstoric(ctx.loc, agent).map((a) => `istoric/${a}`)];
  const unde = new Map();
  for (const p of parti) for (const n of C.citesteParte(ctx.loc, agent, p).note) if (n.nume) unde.set(n.nume, [...(unde.get(n.nume) || []), p]);
  const scoase = [];
  for (const [nume, ps] of unde) {
    if (ps.length < 2) continue;
    for (const p of ps.slice(1)) { C.scoateNote(ctx.loc, agent, p, nume); scoase.push(`\`${nume}\` era și în ${p}: rămâne în ${ps[0]}`); }
  }
  return scoase;
}

// ---------- 7. Extrasul din profil ----------

function amprentaProfilului(personal) {
  const h = crypto.createHash('sha256');
  let randuri = 0;
  for (const f of A.FISIERE_PROFIL) {
    let t = '';
    try { t = fs.readFileSync(path.join(personal, cale.profil(), `${f}.md`), 'utf8'); } catch { /* lipsește */ }
    t = t.replace(/<!--[\s\S]*?-->/g, '');
    randuri += (t.match(/^\s*[-*]\s+\S/gm) || []).length;
    h.update(`${f}\u0000${t}\u0000`);
  }
  return { amprenta: h.digest('hex').slice(0, 16), randuri };
}

async function extrasDinProfil(ctx, j) {
  const { amprenta, randuri } = amprentaProfilului(ctx.personal);
  if (!randuri) return;
  const abs = path.join(ctx.personal, cale.peScurt());
  let vechi = '';
  try { vechi = fs.readFileSync(abs, 'utf8'); } catch { /* nou */ }
  if ((/^amprenta_profilului:\s*(\S+)/m.exec(vechi) || [])[1] === amprenta) return;
  const text = A.FISIERE_PROFIL.map((f) => { try { return `## ${f}.md\n\n${fs.readFileSync(path.join(ctx.personal, cale.profil(), `${f}.md`), 'utf8').replace(/<!--[\s\S]*?-->/g, '').trim()}`; } catch { return ''; } }).filter(Boolean).join('\n\n');
  const asistent = (roluriLoc(ctx.personal).find((r) => r.id === 'personal-asistent') || {}).treapta;
  const r = await ctx.cheama({ fel: 'extras', clasa: T.clasaModelului(asistent), instructiuni: A.INSTRUCTIUNI_EXTRAS, text, schema: A.SCHEMA_EXTRAS });
  const t = String((r && r.text) || '').trim();
  if (!t) { j.respins('(extrasul din profil)', 'gol sau fără formă'); return; }
  if (t.length > T.MARGINI.extras) { j.respins(t, `extrasul din profil are ${t.length} de caractere, peste ${T.MARGINI.extras}`); return; }
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, `---\namprenta_profilului: ${amprenta}\n---\n\n${t}\n`);
  j.rand(`extrasul din profil (\`${cale.peScurt()}\`) refăcut: ${t.length} de caractere`);
}

// ---------- Rularea ----------

const ACUM = () => new Date().toTimeString().slice(0, 5);

// `agenti`: id-urile rolurilor de lucrat acum (de pildă fără un agent pe treapta mică, al cărui somn e săptămânal);
// lipsa listei înseamnă toți. Loturile și întreținerea celorlalți rămân pentru o rulare în care sunt aleși.
async function ruleaza(loc, { cheama, personal = null, azi = ziLocala(), maxLoturi = 4, om = null, numeOm = null, agenti = null } = {}) {
  if (typeof cheama !== 'function') throw new Error('Somnul cere modelul: `cheama({ fel, clasa, instructiuni, text, schema })`.');
  const zi = typeof azi === 'string' ? azi : ziLocala(azi);
  const ctx = context(loc, { cheama, personal, azi: zi, om, numeOm });
  const rez = { nimic: false, azi: zi, nota: cale.notaSomnului(zi), loturi: { asezate: 0, ramase: 0, cazute: 0 }, adaugate: 0, intarite: 0, inlocuite: 0, urcate: 0, coborate: 0, retrase: 0, contopite: 0, respinse: 0, neasezate: 0, tinDe: 0, semnMutat: [], eroare: null, miscari: [] };
  const alese_ = Array.isArray(agenti) ? new Set(agenti.map(String)) : null;
  const ales = (id) => !alese_ || alese_.has(id);

  // în locul personal, și discuțiile omului din organizațiile lui (memoria organizației §3)
  const conversatii = S.conversatiileSomnului(loc, { numeOm });
  for (const c of conversatii) ctx.conversatii.set(c.cale, c);
  const p = S.pachet(loc, { conversatii, numeOm });
  // lotul organizației (agent null) nu e al unui agent: îl ia orice rulare
  const loturiP = p.loturi.filter((l) => !l.agent || ales(l.agent));
  const deIntretinut = ctx.roluri.filter((r) => ales(r.id) && peste(loc, r.id, r.treapta).length).map((r) => r.id);
  const cuRescrise = ctx.roluri.filter((r) => ales(r.id) && rescrise(loc, r.id, ctx.toate).length).map((r) => r.id);
  // notele zilei ale locului: ale organizației sau, în locul personal, scrise de sesiune (raportul 93)
  const zileiLoc = randuriZilei(loc, K.RADACINA).randuri.length > 0;
  const deAplicat = inchideriDeAplicat(ctx);
  const scrieri = scrieriDeVazut(ctx);
  if (!loturiP.length && !p.doarSemn.length && !deIntretinut.length && !cuRescrise.length && !zileiLoc && !deAplicat.length && !scrieri.length) return { ...rez, nimic: true };

  const stareInainte = (() => { try { return fs.readFileSync(path.join(loc, cale.stare()), 'utf8'); } catch { return ''; } })();
  const general = [];
  if (p.doarSemn.length) { const s = S.scrieSemn(loc, p.doarSemn); rez.semnMutat.push(...s.mutate); }
  for (const r of ctx.roluri.filter((x) => ales(x.id))) for (const x of faraDubluri(ctx, r.id)) general.push(x);

  // loturile cu model: ale conversațiilor (primul lot al agentului ia și notele zilei); un agent cu note ale zilei și
  // fără nicio conversație nouă are un lot doar cu ele; la fel organizația, cu notele zilei ale locului
  const cuLot = new Set(p.loturi.map((l) => l.agent));
  const vazut = new Set();
  const loturi = loturiP.map((l) => { const cuZilei = !vazut.has(l.agent); vazut.add(l.agent); return { ...l, cuZilei }; });
  for (const id of deIntretinut) if (!cuLot.has(id) && randuriZilei(loc, id).randuri.length) loturi.push({ agent: id, text: '', bucati: [], cuZilei: true });
  if (zileiLoc && ctx.organizatie && !cuLot.has(null)) loturi.push({ agent: null, text: '', bucati: [], cuZilei: true });
  // în locul personal, notele zilei ale locului le așază asistentul, într-un lot al lor: ce e despre o organizație a
  // omului trece la „Țin de”, restul la profil sau la caiet
  if (zileiLoc && ctx.personalLoc) loturi.push({ agent: ASISTENT_PERSONAL, text: '', bucati: [], cuZilei: true, zileiLocului: true });
  const alese = loturi.slice(0, maxLoturi);
  rez.loturi.ramase = loturi.length - alese.length;
  const atinsi = new Set();
  const adauga = (j) => { for (const k of Object.keys(j.numar)) rez[k] += j.numar[k]; rez.miscari.push(...j.miscari.map((m) => ({ agent: j.agent, ...m }))); };
  const tranzactia = (agentii) => D.tranzactie(loc, { agenti: agentii, personal: ctx.personal, azi: zi, organizatie: ctx.organizatie });

  // închiderile contrazicerilor, alese de responsabil, se aplică întâi, fără model (memoria organizației §4)
  if (deAplicat.length) {
    const j = jurnalNou(ORGANIZATIA, `${ACUM()}, închiderile aplicate`);
    const tr = tranzactia(ctx.roluri.map((r) => r.id));
    try { for (const a of aplicaInchiderile(ctx, j)) atinsi.add(a); scrieJurnal(loc, zi, j); adauga(j); } catch (e) { tr.anuleaza(); rez.eroare = `închiderile aplicate au căzut: ${e.message}`; }
  }

  // regulile scrise ziua de cine nu răspunde de ele: o observație pentru responsabil, fără model; fișierul nu se atinge
  if (scrieri.length && !rez.eroare) {
    const j = jurnalNou(ORGANIZATIA, `${ACUM()}, regulile scrise fără responsabil`);
    const tr = tranzactia([]);
    try { rez.reguliFaraResponsabil = require('./plasa-regulilor').observa(loc, scrieri, j).length; scrieJurnal(loc, zi, j); adauga(j); } catch (e) { tr.anuleaza(); rez.eroare = `plasa regulilor a căzut: ${e.message}`; }
  }

  // notele rescrise de mână se înlocuiesc întâi, fără model, ca extragerea să vadă caietul cum e de fapt
  for (const id of rez.eroare ? [] : cuRescrise) {
    const j = jurnalNou(id, `${ACUM()}, notele rescrise de mână`);
    const tr = tranzactia([id]);
    try { aseazaRescrise(ctx, id, j); scrieJurnal(loc, zi, j); atinsi.add(id); adauga(j); } catch (e) { tr.anuleaza(); rez.eroare = `înlocuirea notelor rescrise de mână ale lui ${id} a căzut: ${e.message}`; break; }
  }

  let k = 0;
  let cunoasterea = false;
  if (rez.eroare) rez.loturi.ramase += alese.length;
  for (const lot of rez.eroare ? [] : alese) {
    k += 1;
    const j = jurnalNou(lot.agent || ORGANIZATIA, `${ACUM()}, lotul ${k}`);
    // lotul organizației poate scrie meseria din notele zilei ale locului în caietul unui rol: le ține pe toate
    const tr = tranzactia(lot.agent ? [lot.agent] : ctx.roluri.map((r) => r.id));
    try {
      await aseazaLot(ctx, lot, j);
      if (lot.agent) await intretine(ctx, lot.agent, j);
      if (ctx.organizatie) { intretinePagini(ctx, j); cunoasterea = true; }
      const antet = lot.bucati.length ? [`Conversațiile: ${lot.bucati.map((b) => `\`${b.cale}\` (mesajele ${b.de + 1}–${b.pana})`).join(', ')}.`] : ['Doar notele zilei.'];
      scrieJurnal(loc, zi, j, antet);
      const s = S.scrieSemn(loc, lot.bucati);
      rez.semnMutat.push(...s.mutate);
      rez.loturi.asezate += 1;
      if (lot.agent) atinsi.add(lot.agent);
      for (const id of ctx.atinsiZilei) atinsi.add(id);
      adauga(j);
    } catch (e) {
      tr.anuleaza();
      rez.loturi.cazute += 1;
      rez.loturi.ramase += alese.length - k;
      rez.eroare = `lotul ${k} (${lot.agent || 'organizația'}) a căzut: ${e.message}`;
      break;
    }
  }

  if (!rez.eroare) {
    for (const id of deIntretinut.filter((x) => !atinsi.has(x))) {
      const j = jurnalNou(id, `${ACUM()}, întreținere`);
      const tr = tranzactia([id]);
      try { await intretine(ctx, id, j); if (j.randuri.length) scrieJurnal(loc, zi, j); atinsi.add(id); adauga(j); } catch (e) { tr.anuleaza(); rez.eroare = `întreținerea lui ${id} a căzut: ${e.message}`; break; }
    }
  }
  if (!rez.eroare && ctx.personal && (atinsi.size || ctx.personalLoc)) {
    const j = jurnalNou('personal-asistent', `${ACUM()}, extrasul din profil`);
    const tr = D.tranzactie(loc, { agenti: [], personal: ctx.personal, azi: zi });
    try { await extrasDinProfil(ctx, j); if (j.randuri.length) scrieInNotaSomnului(loc, zi, ['## Extrasul din profil', '', ...j.randuri]); rez.respinse += j.numar.respinse; } catch (e) { tr.anuleaza(); rez.eroare = `extrasul din profil a căzut: ${e.message}`; }
  }
  for (const id of atinsi) C.faCuprins(loc, id);
  // cuprinsul cunoașterii îl face programul, când locul are pagini (§7)
  if (ctx.organizatie && (cunoasterea || deAplicat.length) && (K.pagini(loc).length || fs.existsSync(path.join(loc, K.CUPRINS)))) K.faCuprins(loc, { zi });

  // verificarea stării locului: doar verificare, fără rescriere (partea organizației are documentul ei)
  const { verificaStare } = require('./memorie');
  const stareAcum = (() => { try { return fs.readFileSync(path.join(loc, cale.stare()), 'utf8'); } catch { return ''; } })();
  let notaAzi = '';
  try { notaAzi = fs.readFileSync(path.join(loc, cale.notaSomnului(zi)), 'utf8'); } catch { /* încă nescrisă */ }
  const v = verificaStare(stareInainte, stareAcum, notaAzi);
  rez.stare = v;
  scrieInNotaSomnului(loc, zi, [
    `## Pe scurt · ${ACUM()}`, '',
    `- loturi: ${rez.loturi.asezate} așezate, ${rez.loturi.cazute} căzute, ${rez.loturi.ramase} rămase pentru somnul următor`,
    `- adăugate ${rez.adaugate}, întărite ${rez.intarite}, înlocuite ${rez.inlocuite}, urcate ${rez.urcate}, coborâte ${rez.coborate}, retrase ${rez.retrase}, contopite ${rez.contopite}, respinse ${rez.respinse}, neașezate ${rez.neasezate}${rez.tinDe ? `, țin de organizații ${rez.tinDe}` : ''}`,
    ...general.map((x) => `- ${x}`),
    ...(rez.eroare ? [`- **căzut**: ${rez.eroare}; ce lotul începuse s-a desfăcut, iar semnul a rămas pe loc`] : []),
    `- starea locului, verificată, nerescrisă: ${v.fire} fire active${v.pierdute.length ? `, pierdute: ${v.pierdute.join(', ')}` : ''}; ${v.caractere} de caractere${v.inLimita ? '' : ', peste limită'}`,
  ]);
  return rez;
}

module.exports = { areCeva, areOrganizatia, ruleaza, ceAmInvatat, drumulNotei, miscarile, randuriZilei, peste, rescrise, areSecret, deAnuntat, alegereaOmului, scrieInNotaSomnului, AMANDOUA, ORGANIZATIA };
