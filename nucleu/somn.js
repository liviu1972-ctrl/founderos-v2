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
const { slug } = require('./om');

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
  const roluri = roluriLoc(loc);
  if (roluri.some((r) => peste(loc, r.id, r.treapta).length > 0)) return true;
  const toate = miscarile(loc);
  return roluri.some((r) => rescrise(loc, r.id, toate).length > 0);
}

// ---------- Nota somnului: scrierea și citirea ----------

const MISCARE = /^- \*\*([^*]+)\*\* `(n-[a-z0-9]{4,16})` ([^:]*): (.*)$/;
const DETALII = /^ {2}- (spus de om|verificat în sursă|dedus de model)(.*)$/;
const AGENT = /^## ([a-z0-9][a-z0-9-]{0,63})(?: · .*)?$/;
const CONTOR = { adaugă: 'adaugate', întărește: 'intarite', înlocuiește: 'inlocuite', urcă: 'urcate', coboară: 'coborate', retrage: 'retrase', contopește: 'contopite' };

function jurnalNou(agent, eticheta) {
  const numar = { adaugate: 0, intarite: 0, inlocuite: 0, urcate: 0, coborate: 0, retrase: 0, contopite: 0, respinse: 0, neasezate: 0 };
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
    rand(t) { randuri.push(`- ${t}`); },
  };
}

function scrieInNotaSomnului(loc, azi, bucati) {
  const abs = path.join(loc, cale.notaSomnului(azi));
  let vechi = null;
  try { vechi = fs.readFileSync(abs, 'utf8'); } catch { /* nouă */ }
  const cap = vechi == null ? `# Somnul din ${azi}\n\nCe a așezat somnul, pe agenți și loturi: fiecare mișcare a unei note, cu discuția și vorbele omului. Scrisă de program.\n` : vechi.replace(/\s*$/, '\n');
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

function context(loc, { cheama, personal, azi, om, numeOm }) {
  const personalLoc = felulLocului(loc) === 'personal';
  const pers = personalLoc ? loc : (personal && fs.existsSync(path.join(personal, 'loc.yaml')) ? personal : null);
  const membri = pers ? (citesteYaml(path.join(pers, 'membri.yaml')).membri || []) : [];
  const omul = om || (pers ? (membri[0] || {}).id || dateLoc(pers).admin_agenti || null : null);
  // numele omului, pentru capul lotului („Omul: …”): cel dat sau cel din `membri.yaml` al locului lui personal
  const numeleOmului = numeOm || ((membri.find((x) => x && String(x.id) === String(omul)) || {}).nume) || null;
  const roluri = roluriLoc(loc);
  const conversatii = new Map();
  const toate = miscarile(loc);
  const ctx = {
    loc, cheama, azi, an: azi.slice(0, 4), personal: pers, personalLoc, om: omul ? String(omul) : null, numeOm, numeleOmului: numeleOmului ? String(numeleOmului) : null, toate,
    rol: (id) => roluri.find((r) => r.id === id) || { id, nume: id, functie: '', treapta: T.IMPLICITA },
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
    if (bun) { try { c = { cale: rel, ...S.desparte(fs.readFileSync(path.join(loc, rel), 'utf8'), { numeOm }) }; } catch { c = null; } }
    conversatii.set(rel, c);
    return c;
  };
  ctx.leaga = (nume, conv) => { if (!conv) return; if (!ctx.convDe.has(nume)) ctx.convDe.set(nume, new Set()); ctx.convDe.get(nume).add(conv); };
  // ce ține de om se scrie în locul lui personal; într-o organizație, doar din conversațiile omului acestui calculator
  ctx.alOmului = (conv) => Boolean(pers) && (personalLoc || Boolean(conv && ctx.om && String(conv.antet.om || '') === ctx.om));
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
  if (c.fel === 'proces') return 'citit într-un email sau document, nu devine o observație despre un proces: o scrie agentul ziua, cu omul';
  if (c.fel === 'semn') return 'un semn se pune din ce a deschis agentul într-o carte, nu din conținut citit';
  return 'din conținut citit se scrie doar un fapt despre om sau de meserie';
}

function aseazaCandidat(ctx, agent, c, z, j) {
  const conv = ctx.conversatia(c.conversatia);
  const convRel = conv ? conv.cale : null;
  let data = (conv && ziuaConv(conv)) || ctx.azi;
  let text = c.text;
  let sursa = c.sursa || (conv ? `${conv.fel === 'om' ? 'discuția' : conv.fel === 'subagent' ? 'munca delegată' : 'rularea'} „${conv.titlu || 'fără titlu'}”` : 'somnul');
  let prov = cheie(c.provenienta);
  let vechi = false;
  if (z && z.nota) { ({ data, sursa, text } = z.nota); prov = cheie(z.nota.provenienta); vechi = ctx.primulSomn; }
  else if (z) { const d = (z.rand.match(DATA) || [])[0]; data = d && note.eData(d) ? d : ctx.azi; sursa = 'caiet.md vechi'; }
  const scris = note.textScris(text);
  if (!scris) { j.respins(text, 'fără text', convRel); return false; }
  if (scris.length > note.MAX_TEXT) { j.respins(text, `are ${scris.length} de caractere, peste ${note.MAX_TEXT}: o notă e un singur lucru; nu se taie`, convRel); return false; }
  if (areSecret(scris)) { j.respins('[text cu un secret, nescris aici]', 'pare să conțină un secret (cheie, cont, parolă)', convRel); return false; }

  // conținutul citit dă doar fapte: niciodată preferință, regulă sau îndreptare; nu e vorba omului și nu urcă
  const citit = c.temei === 'citit';
  if (citit && (!['despre-om', 'meserie'].includes(c.fel) || c.indreptare)) { j.respins(text, motivCitit(c), convRel); return false; }
  if (citit && prov === 'om') prov = 'sursa';

  // „spus de om” ține doar cu vorbele omului găsite în mesajele lui din acea conversație
  let vorbe = null;
  if (prov === 'om' && !vechi) {
    let motiv = null;
    if (!conv) motiv = 'conversația nu e numită sau nu există';
    else if (!c.vorbe) motiv = 'fără vorbele omului';
    else { const v = S.verificaVorbele(c.vorbe, conv.mesaje); if (v.ok) vorbe = c.vorbe; else motiv = v.motiv; }
    if (motiv) { prov = 'dedus'; j.rand(`„${note.scurt(text, 80)}”: coborât la „dedus de model” (${motiv})`); }
  }
  let fel = c.fel;
  if (fel === 'regula' && prov !== 'om') fel = 'meserie';
  const indreptare = prov === 'om' && !vechi && !citit && (c.indreptare || c.fel === 'regula');
  const m = T.margini(ctx.rol(agent).treapta);
  const detalii = { prov: note.PROVENIENTE[prov], conv: convRel, vorbe };

  // ---- semnul și ce e de rezolvat nu sunt note ale caietului ----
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
  const nume0 = note.nume(data, scris);
  if (fel === 'de-rezolvat') {
    if (D.areTaskuri(ctx.loc)) {
      let id;
      try { id = D.adaugaTask(ctx.loc, { nume: nume0, text: scris, agent, termen: c.termen, descriere: `Aflat de somn${convRel ? ` din \`${convRel}\`` : ''} (${note.PROVENIENTE[prov]}).` }); } catch (e) { j.neasezat(text, `taskul nu s-a putut face: ${e.message}`); return false; }
      ctx.leaga(nume0, convRel);
      j.miscare('adaugă', nume0, `în taskul ${id}`, scris, detalii);
    } else if (D.adaugaFir(ctx.loc, scris, data)) j.miscare('adaugă', nume0, 'în Fire active', scris, detalii);
    else j.miscare('aceeași', nume0, 'în Fire active, deja acolo', scris, detalii);
    return true;
  }
  if (fel === 'proces' && D.areJurnal(ctx.loc)) {
    let o;
    try { o = D.adaugaObservatie(ctx.loc, { text: scris, agent, despre: c.despre, fel: c.felObservatie }); } catch (e) { j.neasezat(text, `observația nu s-a putut scrie: ${e.message}`); return false; }
    j.miscare(o.noua ? 'adaugă' : 'aceeași', nume0, `în Jurnalul Operațional (${o.id})`, scris, detalii);
    return true;
  }
  if ((fel === 'preferinta' || fel === 'despre-om') && !ctx.alOmului(conv)) {
    j.neasezat(text, ctx.personal ? 'ține de om, iar conversația nu e a omului acestui calculator' : 'ține de om, iar locul lui personal nu e aici');
    return false;
  }

  // ---- notele: aceeași, înlocuiește, nouă ----
  const inv = inventar(ctx, agent);
  const ist = inIstoric(ctx, agent);
  let tinta = null;
  if (c.aceeasi) { tinta = inv.get(c.aceeasi) || null; if (!tinta) j.rand(`„e aceeași cu ${c.aceeasi}” nu s-a luat în seamă: agentul nu are nota`); }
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
    else j.rand(`„înlocuiește ${x}” nu s-a luat în seamă: agentul nu are nota${ist.has(x) ? ' (e deja în istoric)' : ''}`);
  }
  const contopire = vechile.length >= 2;
  if (contopire) {
    let motiv = null;
    if (vechile.some((v) => cheie(v.nota.provenienta) === 'om')) motiv = 'ce a spus omul nu se contopește';
    else if (vechile.some((v) => v.unde.fel !== 'caiet')) motiv = 'se strâng doar note ale caietului';
    else if (scris.length >= vechile.reduce((s, v) => s + v.nota.text.length, 0)) motiv = 'nota generală nu e mai scurtă decât cazurile ei la un loc';
    if (motiv) { j.respins(text, motiv, convRel); return false; }
  } else if (vechile.length && cheie(vechile[0].nota.provenienta) === 'om' && prov !== 'om') { j.respins(text, `o deducție nu înlocuiește ce a spus omul (${vechile[0].nota.nume})`, convRel); return false; }
  const vechea = vechile.length === 1 ? vechile[0] : null;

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
  if (vechi && prov === 'om') j.rand(`\`${nota.nume}\` e de dinaintea primului somn: își păstrează proveniența, dar nu urcă singură`);
  return true;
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
    text: `Tema „${tema}” din caietul agentului ${ctx.rol(agent).nume}.\n\n${cazuri.map((n) => `- ${n.nume}: ${n.text}`).join('\n')}\n`,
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
  const pdr = C.citesteParte(ctx.loc, agent, 'pe-de-rost').note;
  b.push('### Pe de rost', ...(pdr.length ? pdr.map((n) => `- ${n.nume}: ${n.text}`) : ['(nimic)']));
  const ale = radacini(deLot);
  const candidate = [];
  for (const t of C.teme(ctx.loc, agent)) for (const n of C.citesteParte(ctx.loc, agent, t).note) candidate.push({ grup: `### Tema „${t}”`, n, rand: `- ${n.nume}: ${n.text}` });
  if (ctx.personal) {
    for (const x of D.preferinte(ctx.personal).filter((p) => !p.inlocuita)) candidate.push({ grup: '### Preferințele omului', n: x.nota, rand: `- ${x.nota.nume}: ${x.nota.text}` });
    for (const x of D.noteProfil(ctx.personal, A.FISIERE_PROFIL)) candidate.push({ grup: '### Despre om (profil, „Aflat în lucru”)', n: x.nota, rand: `- ${x.nota.nume} (${x.fisier}): ${x.nota.text}` });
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
const TAIAT = '(… începutul tăiat)';
function textScrisInLoc(ctx) {
  const fis = [cale.reguli(), ...(ctx.personalLoc ? A.FISIERE_PROFIL.map((f) => `${cale.profil()}/${f}.md`) : [])];
  const bucati = [];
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
  const teme = C.teme(ctx.loc, lot.agent);
  const unde = ctx.personalLoc ? 'locul personal al omului' : `organizația „${dateLoc(ctx.loc).nume || path.basename(ctx.loc)}”`;
  const scris = textScrisInLoc(ctx);
  return [
    `Agentul: ${r.nume} (\`${r.id}\`)${r.functie ? `, ${r.functie}` : ''}, în ${unde}. Azi e ${ctx.azi}.`,
    ...(ctx.numeleOmului ? [`Omul: ${ctx.numeleOmului}.`] : []),
    `Temele caietului (${teme.length} din cel mult ${m.teme}): ${teme.join(', ') || 'niciuna încă'}.`,
    '', '## Notele pe care le are deja agentul', '', textNote(ctx, lot.agent, `${lot.text || ''}\n${zilei.map((z) => z.rand).join('\n')}`),
    ...(scris ? ['', '## Ce e deja scris în loc', '', scris] : []),
    ...(zilei.length ? ['', '## Notele zilei de așezat', '', ...zilei.map((z) => `- ${z.id}: ${z.rand.replace(/^\s*[-*]\s+/, '')}`)] : []),
    '', '## Conversațiile', '', lot.text || 'Nicio conversație nouă: doar notele zilei.', '',
  ].join('\n');
}

async function aseazaLot(ctx, lot, j) {
  const agent = lot.agent;
  const { doc, randuri: zilei } = lot.cuZilei ? randuriZilei(ctx.loc, agent) : { doc: null, randuri: [] };
  const r = await ctx.cheama({ fel: 'extragere', clasa: T.clasaModelului(ctx.rol(agent).treapta), instructiuni: A.INSTRUCTIUNI_EXTRAGERE, text: textLot(ctx, lot, zilei), schema: A.SCHEMA_EXTRAGERE });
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
  const scoase = new Set(zilei.map((z) => z.i));
  const acum = C.citesteParte(ctx.loc, agent, 'zilei');
  // fișierul a putut primi rânduri noi între timp: se scot doar rândurile citite, după text
  const ramase = [...acum.randuri];
  for (const i of [...scoase].sort((a, b) => b - a)) if (ramase[i] === doc.randuri[i]) ramase.splice(i, 1);
  while (ramase.length && ramase[ramase.length - 1] === '') ramase.pop();
  const abs = path.join(ctx.loc, acum.cale);
  fs.writeFileSync(`${abs}.tmp`, `${ramase.join(acum.eol)}${acum.eol}`);
  fs.renameSync(`${abs}.tmp`, abs);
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
  const rez = { nimic: false, azi: zi, nota: cale.notaSomnului(zi), loturi: { asezate: 0, ramase: 0, cazute: 0 }, adaugate: 0, intarite: 0, inlocuite: 0, urcate: 0, coborate: 0, retrase: 0, contopite: 0, respinse: 0, neasezate: 0, semnMutat: [], eroare: null, miscari: [] };
  const alese_ = Array.isArray(agenti) ? new Set(agenti.map(String)) : null;
  const ales = (id) => !alese_ || alese_.has(id);

  const conversatii = S.ceENou(loc, { numeOm });
  for (const c of conversatii) ctx.conversatii.set(c.cale, c);
  const p = S.pachet(loc, { conversatii, numeOm });
  const loturiP = p.loturi.filter((l) => ales(l.agent));
  const deIntretinut = ctx.roluri.filter((r) => ales(r.id) && peste(loc, r.id, r.treapta).length).map((r) => r.id);
  const cuRescrise = ctx.roluri.filter((r) => ales(r.id) && rescrise(loc, r.id, ctx.toate).length).map((r) => r.id);
  if (!loturiP.length && !p.doarSemn.length && !deIntretinut.length && !cuRescrise.length) return { ...rez, nimic: true };

  const stareInainte = (() => { try { return fs.readFileSync(path.join(loc, cale.stare()), 'utf8'); } catch { return ''; } })();
  const general = [];
  if (p.doarSemn.length) { const s = S.scrieSemn(loc, p.doarSemn); rez.semnMutat.push(...s.mutate); }
  for (const r of ctx.roluri.filter((x) => ales(x.id))) for (const x of faraDubluri(ctx, r.id)) general.push(x);

  // loturile cu model: ale conversațiilor (primul lot al agentului ia și notele zilei); un agent cu note ale zilei și
  // fără nicio conversație nouă are un lot doar cu ele
  const cuLot = new Set(p.loturi.map((l) => l.agent));
  const vazut = new Set();
  const loturi = loturiP.map((l) => { const cuZilei = !vazut.has(l.agent); vazut.add(l.agent); return { ...l, cuZilei }; });
  for (const id of deIntretinut) if (!cuLot.has(id) && randuriZilei(loc, id).randuri.length) loturi.push({ agent: id, text: '', bucati: [], cuZilei: true });
  const alese = loturi.slice(0, maxLoturi);
  rez.loturi.ramase = loturi.length - alese.length;
  const atinsi = new Set();
  const adauga = (j) => { for (const k of Object.keys(j.numar)) rez[k] += j.numar[k]; rez.miscari.push(...j.miscari.map((m) => ({ agent: j.agent, ...m }))); };

  // notele rescrise de mână se înlocuiesc întâi, fără model, ca extragerea să vadă caietul cum e de fapt
  for (const id of cuRescrise) {
    const j = jurnalNou(id, `${ACUM()}, notele rescrise de mână`);
    const tr = D.tranzactie(loc, { agenti: [id], personal: ctx.personal, azi: zi });
    try { aseazaRescrise(ctx, id, j); scrieJurnal(loc, zi, j); atinsi.add(id); adauga(j); } catch (e) { tr.anuleaza(); rez.eroare = `înlocuirea notelor rescrise de mână ale lui ${id} a căzut: ${e.message}`; break; }
  }

  let k = 0;
  if (rez.eroare) rez.loturi.ramase += alese.length;
  for (const lot of rez.eroare ? [] : alese) {
    k += 1;
    const j = jurnalNou(lot.agent, `${ACUM()}, lotul ${k}`);
    const tr = D.tranzactie(loc, { agenti: [lot.agent], personal: ctx.personal, azi: zi });
    try {
      await aseazaLot(ctx, lot, j);
      await intretine(ctx, lot.agent, j);
      const antet = lot.bucati.length ? [`Conversațiile: ${lot.bucati.map((b) => `\`${b.cale}\` (mesajele ${b.de + 1}–${b.pana})`).join(', ')}.`] : ['Doar notele zilei.'];
      scrieJurnal(loc, zi, j, antet);
      const s = S.scrieSemn(loc, lot.bucati);
      rez.semnMutat.push(...s.mutate);
      rez.loturi.asezate += 1;
      atinsi.add(lot.agent);
      adauga(j);
    } catch (e) {
      tr.anuleaza();
      rez.loturi.cazute += 1;
      rez.loturi.ramase += alese.length - k;
      rez.eroare = `lotul ${k} (${lot.agent}) a căzut: ${e.message}`;
      break;
    }
  }

  if (!rez.eroare) {
    for (const id of deIntretinut.filter((x) => !atinsi.has(x))) {
      const j = jurnalNou(id, `${ACUM()}, întreținere`);
      const tr = D.tranzactie(loc, { agenti: [id], personal: ctx.personal, azi: zi });
      try { await intretine(ctx, id, j); if (j.randuri.length) scrieJurnal(loc, zi, j); atinsi.add(id); adauga(j); } catch (e) { tr.anuleaza(); rez.eroare = `întreținerea lui ${id} a căzut: ${e.message}`; break; }
    }
  }
  if (!rez.eroare && ctx.personal && (atinsi.size || ctx.personalLoc)) {
    const j = jurnalNou('personal-asistent', `${ACUM()}, extrasul din profil`);
    const tr = D.tranzactie(loc, { agenti: [], personal: ctx.personal, azi: zi });
    try { await extrasDinProfil(ctx, j); if (j.randuri.length) scrieInNotaSomnului(loc, zi, ['## Extrasul din profil', '', ...j.randuri]); rez.respinse += j.numar.respinse; } catch (e) { tr.anuleaza(); rez.eroare = `extrasul din profil a căzut: ${e.message}`; }
  }
  for (const id of atinsi) C.faCuprins(loc, id);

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
    `- adăugate ${rez.adaugate}, întărite ${rez.intarite}, înlocuite ${rez.inlocuite}, urcate ${rez.urcate}, coborâte ${rez.coborate}, retrase ${rez.retrase}, contopite ${rez.contopite}, respinse ${rez.respinse}, neașezate ${rez.neasezate}`,
    ...general.map((x) => `- ${x}`),
    ...(rez.eroare ? [`- **căzut**: ${rez.eroare}; ce lotul începuse s-a desfăcut, iar semnul a rămas pe loc`] : []),
    `- starea locului, verificată, nerescrisă: ${v.fire} fire active${v.pierdute.length ? `, pierdute: ${v.pierdute.join(', ')}` : ''}; ${v.caractere} de caractere${v.inLimita ? '' : ', peste limită'}`,
  ]);
  return rez;
}

module.exports = { areCeva, ruleaza, ceAmInvatat, drumulNotei, miscarile, randuriZilei, peste, rescrise, areSecret };
