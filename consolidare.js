#!/usr/bin/env node
'use strict';
// Consolidarea memoriei unui loc: somnul locului (docs/memoria-agentilor.md §6) și ce verifică programul în jurul lui.
// Somnul îl pornește noaptea ceasul (procesul `consolidare`, `prin: somn`); aici se rulează și de mână.
//
//   somn [--proba]              somnul acum, cu modelul adevărat (adaptoare/claude/model.js); --proba îl rulează pe o
//                               copie a locului, în temp: nu mută semnul, nu scrie nimic în loc și arată ce ar face.
//                               Într-o organizație, o dată pe săptămână, și verificarea memoriei; apoi starea locului
//                               refăcută de program
//   invatat [--de-la <data>]    rândurile „Ce am învățat ieri” din nota somnului (implicit somnul de azi-noapte), pentru
//                               mesajul de dimineață; cu --de-la, de la acea zi până azi
//   tin-de [--organizatie <id>] [--de-la <data>]
//                               „Țin de <organizație>”, din locul personal: ce a aflat somnul omului despre organizațiile
//                               lui în discuțiile personale, nehotărât; cele noi (de la --de-la, implicit somnul de azi-
//                               noapte) rând cu rând, cele din zilele trecute într-un singur rând adunat
//   du <n-…|toate> [--organizatie <id>] [--din noi|vechi]
//                               duce în organizație textul notei (nu conversația), în `cunoastere/notele-zilei.md`, cu
//                               omul în sursă; se comite și se sincronizează; somnul organizației îl așază
//   inchide <n-…|toate> [--organizatie <id>] [--din noi|vechi]
//                               rămâne personal și nu mai e arătat
//   dimineata [--om <id>] [--de-la <data>]
//                               rândurile de dimineață ale omului, din toate organizațiile lui de pe calculator și din locul
//                               lui personal: ce are de închis cu un cuvânt (contrazicerile la care e responsabil,
//                               constatările verificării memoriei), ce are de aflat, „Țin de”; cele din zilele trecute,
//                               nehotărâte, într-un rând adunat (memoria organizației §6)
//   raspunde <cheia|toate> "<alegerea>" [--om <id>] [--organizatie <id>]
//                               închide un rând cu un cuvânt, în locul organizației lui, din orice loc: alegerea la o
//                               contrazicere (textul sau numărul ei), „E tot așa” / „Nu mai e așa” la o pagină veche sau o
//                               notă de reverificat, „am văzut” la restul (cu `toate`, la toate cele care se închid așa)
//   ce-e-nou                    fișierele de memorie schimbate de la ultima consolidare
//   verifica                    starea scurtată și legăturile din ce s-a scris, după ultimul commit
//   instaleaza                  somnul locului (procesul de consolidare), fără rol: îl pune unde lipsește, aduce la forma
//                               nouă pe cel vechi și scoate `rol:` de pe activitatea de somn făcută înainte de 24 nov.;
//                               schimbarea are commitul ei. A doua oară nu mai schimbă nimic.
// Comun: --loc <cale> (implicit folderul curent), --json.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { deLaConsolidare, verificaStare, ultimaConsolidare } = require('./nucleu/memorie');
const { verificaLegaturi } = require('./nucleu/migrare');
const { cale, felulLocului, locPersonal, radacina, ziLocala } = require('./nucleu/structura');

// Starea de dinainte e cea din ultimul commit; nota consolidării e ce s-a scris de atunci în `memorie/sesiuni/`.
// Legăturile se verifică, ca în v1 (`tools/legaturi.js`), doar în fișierele schimbate de la ultimul commit.
function verifica(loc) {
  // fără core.quotepath, Git scrie căile cu diacritice escapate în octal și fișierul n-ar mai fi găsit
  const git = (...a) => execFileSync('git', ['-c', 'core.quotepath=false', ...a], { cwd: loc, stdio: 'pipe', windowsHide: true }).toString();
  const vechi = git('show', 'HEAD:memorie/stare.md');
  const nou = fs.readFileSync(path.join(loc, 'memorie', 'stare.md'), 'utf8');
  const schimbate = git('status', '--porcelain', '--untracked-files=all').split('\n').filter(Boolean)
    .map((l) => l.slice(3).replace(/^"|"$/g, '')).filter((f) => f.endsWith('.md') && fs.existsSync(path.join(loc, f)));
  const nota = schimbate.filter((f) => f.startsWith(`${cale.sesiuni()}/`)).map((f) => fs.readFileSync(path.join(loc, f), 'utf8')).join('\n');
  const rupte = verificaLegaturi(loc, schimbate).filter((x) => !/în afara locului/.test(x.motiv)).map((x) => `${x.fisier} → ${x.tinta}`);
  return { ...verificaStare(vechi, nou, nota), legaturiRupte: rupte, consolidat: ultimaConsolidare(loc) };
}

// ---------- Somnul, de mână ----------

const FARA = new Set(['.git', 'node_modules', '.founderos']);
const copiaza = (din, in_) => fs.cpSync(din, in_, { recursive: true, filter: (s) => !FARA.has(path.basename(s)) });

// Fișierele dintr-un folder, relative, fără ce nu se copiază.
function fisiere(dir, rel = '') {
  let out = [];
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    if (FARA.has(e.name)) continue;
    const r = rel ? `${rel}/${e.name}` : e.name;
    out = e.isDirectory() ? out.concat(fisiere(dir, r)) : out.concat(r);
  }
  return out;
}

// Ce s-a schimbat în copie față de original: { noi, schimbate, sterse }.
function diferente(original, copie) {
  const a = new Set(fisiere(original));
  const b = new Set(fisiere(copie));
  const egal = (r) => fs.readFileSync(path.join(original, r)).equals(fs.readFileSync(path.join(copie, r)));
  return { noi: [...b].filter((r) => !a.has(r)).sort(), schimbate: [...b].filter((r) => a.has(r) && !egal(r)).sort(), sterse: [...a].filter((r) => !b.has(r)).sort() };
}

// Somnul unui loc, cu modelul adevărat. Cu `proba`, pe o copie: locul (și, la o organizație, locul personal, unde merg
// preferințele omului) se copiază într-un folder temporar, cu aceeași așezare, somnul lucrează acolo, apoi copia se
// șterge; rămâne doar ce ar fi făcut. `cheama` se poate da (teste); altfel, adaptorul Claude.
async function somn(loc, { proba = false, cheama = null, azi = ziLocala() } = {}) {
  const S = require('./nucleu/somn');
  const personal = felulLocului(loc) === 'personal' ? loc : locPersonal(loc);
  let tinta = loc;
  let pers = fs.existsSync(path.join(personal, 'loc.yaml')) ? personal : null;
  let temp = null;
  if (proba) {
    temp = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-somn-proba-'));
    const rel = (x) => path.relative(radacina(loc), x);
    tinta = path.join(temp, rel(loc));
    copiaza(loc, tinta);
    if (pers && pers !== loc) { const p = path.join(temp, rel(pers)); copiaza(pers, p); pers = p; } else if (pers) pers = tinta;
  }
  const model = cheama || require('./adaptoare/claude/model').pentruSomn(tinta);
  const t0 = Date.now();
  try {
    const r = await S.ruleaza(tinta, { cheama: model, personal: pers, azi });
    // o dată pe săptămână, într-o organizație, și verificarea memoriei (memoria organizației §6), ca pe ceas
    if (!r.eroare && model.oprit !== 'limita') r.verificare = await require('./nucleu/verificare-memorie').dupaSomn(tinta, { cheama: model, azi });
    // starea locului o face programul după somn, ca la sfârșitul unei rulări a ceasului (§10)
    if (!proba) { try { r.stareLocului = require('./nucleu/stare').refa(loc) ? 'refăcută' : null; } catch (e) { r.stareLocului = `nerefăcută: ${e.message}`; } }
    const out = { loc, proba, ms: Date.now() - t0, ...r, apeluri: model.apeluri || [], cost: typeof model.cost === 'function' ? model.cost() : null, oprit: model.oprit || null };
    if (proba) {
      out.arVrea = diferente(loc, tinta);
      if (pers && pers !== tinta) out.arVreaPersonal = diferente(personal, pers);
      try { out.notaSomnului = fs.readFileSync(path.join(tinta, cale.notaSomnului(r.azi)), 'utf8'); } catch { out.notaSomnului = null; }
    }
    return out;
  } finally {
    if (temp) fs.rmSync(temp, { recursive: true, force: true });
  }
}

function textSomn(r) {
  const v = r.verificare && r.verificare.facuta ? `Verificarea memoriei (săptămâna ${r.verificare.saptamana}): ${r.verificare.constatari.length === 1 ? 'o constatare' : `${r.verificare.constatari.length} constatări`}, în rândurile de dimineață ale oamenilor lor.` : r.verificare && r.verificare.eroare ? `Verificarea memoriei a căzut: ${r.verificare.eroare}; se reia la somnul următor.` : null;
  if (r.nimic) return v ? `Nimic nou pentru somn.\n${v}` : 'Nimic nou: modelul nu a pornit.';
  const l = [
    `${r.proba ? 'Proba somnului (pe o copie; locul nu s-a schimbat)' : 'Somnul'}, ${path.basename(r.loc)}, ${Math.round(r.ms / 1000)} s${Number.isFinite(r.cost) ? `, ${r.cost.toFixed(3)} $` : ''}:`,
    `- loturi: ${r.loturi.asezate} așezate, ${r.loturi.cazute} căzute, ${r.loturi.ramase} rămase pentru somnul următor`,
    `- adăugate ${r.adaugate}, întărite ${r.intarite}, înlocuite ${r.inlocuite}, urcate ${r.urcate}, coborâte ${r.coborate}, retrase ${r.retrase}, contopite ${r.contopite}, respinse ${r.respinse}, neașezate ${r.neasezate}${r.tinDe ? `, țin de organizații ${r.tinDe}` : ''}`,
    ...r.apeluri.map((a) => `- apelul ${a.fel} (${a.model}${a.ms ? `, ${(a.ms / 1000).toFixed(1)} s` : ''}${Number.isFinite(a.cost) ? `, ${a.cost.toFixed(3)} $` : ''}, ${a.caractere} de caractere${a.eroare ? `, ${a.eroare}` : ''})`),
    ...(r.eroare ? [`- căzut: ${r.eroare}`] : []),
    ...(v ? [`- ${v}`] : []),
  ];
  if (r.proba) {
    const d = (x, unde) => [...x.noi.map((f) => `  + ${unde}${f}`), ...x.schimbate.map((f) => `  ~ ${unde}${f}`), ...x.sterse.map((f) => `  - ${unde}${f}`)];
    l.push('', 'Ce ar scrie:', ...d(r.arVrea, ''), ...(r.arVreaPersonal ? d(r.arVreaPersonal, 'personal/') : []));
    if (r.notaSomnului) l.push('', r.notaSomnului.trim());
  } else l.push(`- nota somnului: ${r.nota}`);
  return l.join('\n');
}

// „Ce am învățat ieri”: rândurile din nota somnului, cele spuse de om întâi.
function invatat(loc, { deLa = null } = {}) {
  const S = require('./nucleu/somn');
  const azi = ziLocala();
  return S.ceAmInvatat(loc, deLa ? { de: deLa, pana: azi } : {});
}

const textInvatat = (r) => (r.n ? r.randuri.map((x) => `- ${x.text} (${x.provenienta || 'dedus de model'}; ${x.unde})`).join('\n') : 'Somnul n-a notat nimic nou.');

// ---------- „Țin de <organizație>” (memoria organizației §3) ----------

// Comenzile se rulează din orice loc al omului: lista stă în locul lui personal.
const personalul = (loc) => (felulLocului(loc) === 'personal' ? loc : locPersonal(loc));

function textAlegere(r) {
  const verb = r.ce === 'du' ? 'Dus' : 'Închis';
  const l = r.alese.map((x) => `- ${verb}: „${x.text}”${r.ce === 'du' ? `, în ${(r.organizatii.find((o) => o.id === x.organizatie) || {}).nume || x.organizatie}, ca spus de tine; discuția rămâne a ta` : ': rămâne doar al tău'}.`);
  for (const s of r.sarite) l.push(`- \`${s.nume}\`: ${s.motiv}.`);
  for (const o of r.organizatii) if (o.sincronizare && !['sincronizat', 'la-zi', 'local'].includes(o.sincronizare)) l.push(`- ${o.nume}: scris și salvat aici; pleacă la sincronizarea următoare (${o.sincronizare}).`);
  return l.length ? l.join('\n') : 'Nimic de ales.';
}

// ---------- Rândurile de dimineață (memoria organizației §6, `nucleu/dimineata.js`) ----------

// Organizațiile omului de pe acest calculator, aduse la zi înainte de rândurile de dimineață (proba 92): constatările
// verificării, observațiile și „de anunțat” le scrie somnul pe calculatorul administratorului, iar clona omului le are
// doar după o sincronizare. Fără salvare (lucrul nesalvat rămâne al sesiunii lui), ca înaintea somnului; o aducere care
// nu merge (fără depozit, fără internet) nu oprește nimic. → [{ id, rezultat }]
function aduOrganizatiile(loc, om) {
  const out = [];
  let orgs = [];
  try {
    const S = require('./nucleu/sursa-somnului');
    const personal = felulLocului(loc) === 'personal' ? loc : locPersonal(loc);
    const eu = om ? { om: String(om) } : { om: (S.omulLocului(personal) || {}).id || null };
    orgs = fs.existsSync(path.join(personal, 'loc.yaml')) ? S.organizatiileOmului(personal, eu.om ? { om: eu.om } : {}) : [];
    if (felulLocului(loc) !== 'personal' && !orgs.some((o) => path.resolve(o.loc) === path.resolve(loc))) orgs.push({ id: path.basename(loc), loc });
  } catch { return out; }
  const { sincronizeaza } = require('./nucleu/sincronizare');
  for (const o of orgs) {
    let r;
    try { r = sincronizeaza(o.loc, { om: om || 'necunoscut', cuSalvare: false, mesaj: 'Înaintea rândurilor de dimineață: depozitul adus', timeoutRetea: 15000 }); } catch (e) { r = { rezultat: 'eroare', motiv: e.message }; }
    out.push({ id: o.id, rezultat: r ? r.rezultat : null });
  }
  return out;
}

function textRaspuns(r) {
  const l = r.facute.map((x) => `- ${x.text}`);
  for (const o of r.organizatii) if (o.sincronizare && !['sincronizat', 'la-zi', 'local'].includes(o.sincronizare)) l.push(`- ${o.nume}: scris și salvat aici; pleacă la sincronizarea următoare (${o.sincronizare}).`);
  return l.length ? l.join('\n') : 'Nimic de închis.';
}

// ---------- Comanda ----------

async function main(argv) {
  const ia = (n) => { const i = argv.indexOf(n); return i < 0 ? null : argv.splice(i, 2)[1]; };
  const are = (n) => { const i = argv.indexOf(n); if (i < 0) return false; argv.splice(i, 1); return true; };
  const loc = path.resolve(ia('--loc') || process.cwd());
  const deLa = ia('--de-la');
  const organizatie = ia('--organizatie');
  const din = ia('--din');
  const om = ia('--om');
  const json = are('--json');
  const proba = are('--proba');
  const [cmd] = argv;
  const arata = (r, text) => console.log(json || !text ? JSON.stringify(r, null, 1) : text);
  if (cmd === 'somn') {
    const r = await somn(loc, { proba });
    arata(r, textSomn(r));
    if (r.eroare && !['timp'].includes(r.oprit)) process.exitCode = 2;
    return;
  }
  if (cmd === 'invatat') {
    if (deLa && !/^\d{4}-\d{2}-\d{2}$/.test(deLa)) throw new Error('--de-la e o zi: AAAA-LL-ZZ');
    const r = invatat(loc, { deLa });
    return arata(r, textInvatat(r));
  }
  if (['tin-de', 'du', 'inchide'].includes(cmd)) {
    if (deLa && !/^\d{4}-\d{2}-\d{2}$/.test(deLa)) throw new Error('--de-la e o zi: AAAA-LL-ZZ');
    const TD = require('./nucleu/tin-de');
    const personal = personalul(loc);
    if (cmd === 'tin-de') { const r = TD.lista(personal, { organizatie, ...(deLa ? { deLa } : {}) }); return arata(r, TD.text(r)); }
    const ce = argv.slice(1);
    const r = TD.alege(personal, cmd, { toate: ce.includes('toate'), nume: ce.filter((x) => x !== 'toate'), organizatie, din, ...(deLa ? { deLa } : {}) });
    return arata(r, textAlegere(r));
  }
  if (cmd === 'dimineata') {
    if (deLa && !/^\d{4}-\d{2}-\d{2}$/.test(deLa)) throw new Error('--de-la e o zi: AAAA-LL-ZZ');
    const D = require('./nucleu/dimineata');
    // în cloud, clona locului personal n-are organizațiile alături: nu se aduc și nu se spune că n-au nimic (146c)
    const cloud = require('./nucleu/ceas').inCloud();
    if (!cloud) aduOrganizatiile(loc, om);
    const r = D.dimineata(loc, { om, ...(deLa ? { deLa } : {}) });
    return arata(cloud ? { ...r, inCloud: true } : r, D.text(r, { inCloud: cloud }));
  }
  if (cmd === 'raspunde') {
    const [cheie, ...rest] = argv.slice(1);
    if (!cheie || !rest.length) throw new Error('Folosire: consolidare.js raspunde <cheia rândului | toate> "<alegerea>" [--om <id>] [--organizatie <id>]');
    const D = require('./nucleu/dimineata');
    aduOrganizatiile(loc, om);
    const r = D.raspunde(loc, cheie, rest.join(' '), { om, organizatie });
    return arata(r, textRaspuns(r));
  }
  if (cmd === 'ce-e-nou') return arata(deLaConsolidare(loc));
  if (cmd === 'verifica') {
    const r = verifica(loc);
    arata(r);
    if (r.pierdute.length || !r.inLimita || r.legaturiRupte.length) process.exitCode = 2;
    return;
  }
  if (cmd === 'instaleaza') {
    const C = require('./nucleu/consolidare');
    const r = C.punePeLoc(loc);
    const s = C.salveaza(loc, r);
    return arata({ ...r, ...(s ? { salvat: s.ok, ...(s.eroare ? { eroare: s.eroare } : {}) } : {}) }, C.rand(loc, r) || 'Somnul locului e deja la zi.');
  }
  throw new Error('Folosire: node consolidare.js somn [--proba] | invatat [--de-la <data>] | dimineata [--om <id>] [--de-la <data>] | raspunde <cheia|toate> "<alegerea>" [--om <id>] | tin-de [--organizatie <id>] | du <n-…|toate> | inchide <n-…|toate> [--organizatie <id>] [--din noi|vechi] | ce-e-nou | verifica | instaleaza   [--loc <cale>] [--json]');
}

if (require.main === module) main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });

module.exports = { somn, invatat, textSomn, textInvatat, textAlegere, diferente, verifica };
