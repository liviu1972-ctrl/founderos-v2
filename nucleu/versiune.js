'use strict';
// Versiunea programului founderOS (hotărârea lui Liviu, 26 nov.: „2.0.276”, afișată discret jos în meniu). Primele două
// cifre sunt pasul mare al commitului, din `docs/pasi-mari.md` (12 dec.); fără el, din `package.json` (`version`, din
// care se iau doar major și minor), care ține și el cifrele pasului celui mai nou; ultima
// e numărul de commituri din istoria programului, numărat de Git, deci nimic de ținut de mână. Două instalări se
// compară dintr-o privire: „2.0.268” e cu 8 schimbări în urma lui „2.0.276”. Programul se instalează prin clonă
// (§22), deci istoria e acolo; fără Git, versiunea rămâne doar „2.0”.
//
// Jurnalul versiunilor (7 dec., varianta C aleasă de Liviu): ce s-a schimbat pentru om, din aceeași istorie. Un commit
// care schimbă ceva pentru om se încheie cu rânduri `Nou: …`, `Schimbat: …` sau `Scos: …`, în română simplă; cum
// ultima cifră a versiunii e numărul commitului, fiecare rând are versiunea lui exactă. Pentru commiturile de dinainte
// de regulă, rândurile stau o dată în `docs/versiuni-inainte.md`. Commitul fără rânduri e o schimbare internă.
// Contractul, pe scurt (`contract/pe-scurt.md`): ce vede și ce poate face aplicația, pe înțelesul omului.
//
//   versiune(dir?)        → { versiune: "2.0.276", baza: "2.0", numar: 276 | null, commit: "8851b65" | null, data: "2026-11-26" | null }
//   text(dir?)            → „founderOS 2.0.276”
//   jurnal(dir?, {cate})  → [{ numar, versiune, commit, data, subiect, schimbari: [{ fel: nou|schimbat|scos, text }] }], cel mai nou întâi
//   noutati(dir?, vazuta) → { noutati: <câte rânduri pentru om au versiunile de după `vazuta`>, ultimele: [{ fel, text, versiune }] (două) }
//   ziua(dir?, cale)      → ziua ultimei schimbări a unui fișier al programului („2026-12-01”) sau null
//   contractPeScurt(dir?) → { intro, grupe: [{ titlu, randuri: [{ text, din, fel: nou|schimbat|scos|null, inainte }] }] }
//
// Pașii mari (12 dec., §22): cifra din mijloc e un pas mare, cu nume și pagină, din `docs/pasi-mari.md`.
//   citestePasi(text)     → [{ id: "2.1", nume, deLa: 380, zi, anuntatLa: 404 | null, desen, peScurt, subtitlu, inJurnal, grupe: [{ titlu, fel, randuri }] }], cel mai nou întâi; [] dacă e stricat
//   pasi(dir?)            → aceiași, din fișierul programului
//   pasulLa(pasi, numar)  → pasul unui commit (cel mai mare `deLa` ≤ numar) sau null
//   eNou(pas, vazuta)     → omul a trecut de la pasul dinainte și n-a citit încă de atunci
//   pasulDeAcum(dir?, vazuta) → { id, nume, peScurt, nou, inainte: { id, nume } | null, pagina } sau null
//
// Semnul programului (13 dec., §13, „Serverul, după aducerea la zi a programului”): hash-ul commitului de pe disc,
// citit din fișierele Git, fără niciun proces, ca serverul unui loc să afle ieftin, o dată pe minut, dacă programul
// de pe disc e altul decât cel cu care a pornit.
//   semn(dir?)            → „a286bce31b…” (40 sau 64 de cifre hexa) sau null la orice îndoială (fără Git, HEAD stricat,
//                           ref negăsit). `.git/HEAD`; dacă e `ref: …`, fișierul ref-ului, altfel `packed-refs`; HEAD
//                           desprins e hash-ul însuși; `.git` ca fișier (`gitdir: …`, worktree) se urmează, cu
//                           `commondir` pentru ref-uri.

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const PROGRAM = path.resolve(__dirname, '..');

function git(dir, args) {
  const r = spawnSync('git', args, { cwd: dir, encoding: 'utf8', windowsHide: true, timeout: 10000 });
  return r.status === 0 ? String(r.stdout).trim() : null;
}

function baza(dir) {
  try {
    const v = String(JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version || '');
    const m = /^(\d+)\.(\d+)/.exec(v);
    if (m) return `${m[1]}.${m[2]}`;
  } catch { /* fără package.json */ }
  return '2.0';
}

// ---------- Pașii mari (12 dec., §22, „Pașii mari”; macheta q) ----------
// Cifra din mijloc e pasul mare, cu numele lui, din `docs/pasi-mari.md`: fiecare pas începe la un număr de commit
// (`de la`), iar versiunea unui commit poartă pasul cu cel mai mare `de la` care nu-l depășește („2.0.379”, apoi
// „2.1.380”); ultima cifră nu se reia. Fără fișier, sau cu el stricat, cifrele vin din `package.json`, ca înainte.
const CAMPURI_PAS = { 'de la': 'deLa', ziua: 'zi', 'anunțat la': 'anuntatLa', desen: 'desen', 'pe scurt': 'peScurt', subtitlu: 'subtitlu', 'în jurnal': 'inJurnal' };
const FELURI_GRUPA = ['merge', 'asteapta', 'faci'];
// Textul fișierului → pașii, cel mai nou întâi; [] dacă vreun pas e stricat (fără cifre, nume, `de la` sau zi; doi
// pași cu același `de la` sau cu aceleași cifre).
function citestePasi(t) {
  const sectiuni = String(t || '').replace(/<!--[\s\S]*?-->/g, '').split(/^## /m).slice(1);
  const pasi = [];
  for (const s of sectiuni) {
    const [cap, ...rest] = s.split(/\r?\n/);
    const m = /^(\d+\.\d+)\s*·\s*(\S.*?)\s*$/.exec(cap.trim());
    if (!m) return [];
    const pas = { id: m[1], nume: m[2], deLa: null, zi: null, anuntatLa: null, desen: null, peScurt: null, subtitlu: null, inJurnal: null, grupe: [] };
    let grupa = null;
    for (const l of rest) {
      const g = /^###\s+(\S.*?)\s*(?:\((merge|asteapta|faci)\))?\s*$/.exec(l);
      if (g) { grupa = { titlu: g[1], fel: g[2] || FELURI_GRUPA[pas.grupe.length] || null, randuri: [] }; pas.grupe.push(grupa); continue; }
      const r = /^-\s+(\S.*?)\s*$/.exec(l);
      if (!r) continue;
      if (grupa) { grupa.randuri.push(r[1]); continue; }
      const c = /^([^:]+):\s*(.*)$/.exec(r[1]);
      const cheie = c && CAMPURI_PAS[c[1].trim().toLowerCase()];
      if (!cheie) continue;
      pas[cheie] = ['deLa', 'anuntatLa'].includes(cheie) ? (/^\d+$/.test(c[2]) ? Number(c[2]) : NaN) : c[2] || null;
    }
    if (!(Number.isInteger(pas.deLa) && pas.deLa > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(pas.zi || '') || Number.isNaN(pas.anuntatLa)) return [];
    pas.grupe = pas.grupe.filter((x) => x.randuri.length);
    pasi.push(pas);
  }
  pasi.sort((a, b) => b.deLa - a.deLa);
  if (new Set(pasi.map((p) => p.deLa)).size !== pasi.length || new Set(pasi.map((p) => p.id)).size !== pasi.length) return [];
  return pasi;
}
function pasi(dir = PROGRAM) {
  try { return citestePasi(fs.readFileSync(path.join(dir, 'docs', 'pasi-mari.md'), 'utf8')); } catch { return []; }
}
// Pasul unui număr de commit: cel cu cel mai mare `de la` ≤ număr; null fără pași sau sub primul.
const pasulLa = (lista, numar) => (Number.isInteger(numar) ? (lista || []).find((p) => p.deLa <= numar) || null : null);
// Cifrele unei versiuni: ale pasului ei, altfel cele din `package.json`.
const cifreLa = (lista, numar, b) => { const p = pasulLa(lista, numar); return p ? p.id : b; };
// „Nou” pentru om: a citit jurnalul cândva (`vazuta` > 0), dar înainte de commitul care a adus pasul. Cine a venit direct
// pe pas (0) n-a trecut de nicăieri.
const eNou = (pas, vazuta) => { const v = Number(vazuta) || 0; return !!(pas && Number.isInteger(pas.anuntatLa) && v > 0 && v < pas.anuntatLa); };
// Pasul de acum al programului, pentru panoul versiunii: { id, nume, peScurt, nou, inainte: { id, nume } | null, pagina }.
function pasulDeAcum(dir = PROGRAM, vazuta = 0, lista = pasi(dir), numar = versiune(dir).numar) {
  const p = pasulLa(lista, numar);
  if (!p) return null;
  const vechi = lista[lista.indexOf(p) + 1] || null;
  return { id: p.id, nume: p.nume, peScurt: p.peScurt, nou: eNou(p, vazuta), inainte: vechi ? { id: vechi.id, nume: vechi.nume } : null, pagina: p.grupe.length > 0 };
}

function versiune(dir = PROGRAM) {
  const n = Number.parseInt(git(dir, ['rev-list', '--count', 'HEAD']) || '', 10);
  const ultim = git(dir, ['log', '-1', '--format=%h %cs']);
  const [commit, data] = ultim ? ultim.split(' ') : [null, null];
  const numar = Number.isInteger(n) && n > 0 ? n : null;
  const b = cifreLa(pasi(dir), numar, baza(dir));
  return { versiune: numar ? `${b}.${numar}` : b, baza: b, numar, commit: commit || null, data: /^\d{4}-\d{2}-\d{2}$/.test(data || '') ? data : null };
}

const text = (dir = PROGRAM) => `founderOS ${versiune(dir).versiune}`;

// ---------- Jurnalul versiunilor ----------

const FELURI = { Nou: 'nou', Schimbat: 'schimbat', Scos: 'scos' };
const RAND = /^\s*(?:-\s+)?(Nou|Schimbat|Scos):\s+(\S.*?)\s*$/;
// Rândurile pentru om dintr-un text (corpul unui commit sau o secțiune a fișierului de dinainte): fiecare rând care
// începe cu „Nou:”, „Schimbat:” sau „Scos:”, în ordinea lor; restul textului nu contează.
const randuri = (t) => String(t || '').split(/\r?\n/).map((l) => RAND.exec(l)).filter(Boolean).map((m) => ({ fel: FELURI[m[1]], text: m[2] }));

// `docs/versiuni-inainte.md`: „## <commit>” și rândurile lui; commitul se recunoaște după începutul hash-ului.
function inainte(dir) {
  let t = '';
  try { t = fs.readFileSync(path.join(dir, 'docs', 'versiuni-inainte.md'), 'utf8'); } catch { return []; }
  return t.split(/^## /m).slice(1).map((s) => {
    const [cap, ...rest] = s.split(/\r?\n/);
    return { prefix: cap.trim().toLowerCase(), schimbari: randuri(rest.join('\n')) };
  }).filter((x) => /^[0-9a-f]{7,40}$/.test(x.prefix) && x.schimbari.length);
}

// Ținute pe commitul de acum: jurnalul se schimbă doar cu programul.
const tinute = new Map();
function tinut(dir, cheie, fa) {
  const cap = git(dir, ['rev-parse', 'HEAD']);
  if (!cap) return fa(null);
  const k = `${dir}|${cap}|${cheie}`;
  if (!tinute.has(k)) { if (tinute.size > 50) tinute.clear(); tinute.set(k, fa(cap)); }
  return tinute.get(k);
}

function jurnal(dir = PROGRAM, { cate = 60 } = {}) {
  return tinut(dir, `jurnal:${cate}`, (cap) => {
    if (!cap) return [];
    const out = git(dir, ['log', `-n${cate}`, '--format=%H%x1f%cs%x1f%s%x1f%b%x1e']);
    const total = Number.parseInt(git(dir, ['rev-list', '--count', 'HEAD']) || '', 10);
    if (out === null || !Number.isInteger(total)) return [];
    const b = baza(dir);
    const lista = pasi(dir);
    // istoria e liniară (fără commituri de unire): numărul fiecăruia se socotește din cel de sus; altfel, întrebat
    const liniara = git(dir, ['rev-list', '--merges', '--count', 'HEAD']) === '0';
    const vechi = inainte(dir);
    return out.split('\x1e').map((x) => x.replace(/^\s+/, '')).filter(Boolean).map((x, i) => {
      const [hash, data, subiect, corp] = x.split('\x1f');
      const numar = liniara ? total - i : Number.parseInt(git(dir, ['rev-list', '--count', hash]) || '', 10) || null;
      const dinCommit = randuri(corp);
      const scrise = dinCommit.length ? dinCommit : (vechi.find((v) => hash.startsWith(v.prefix)) || { schimbari: [] }).schimbari;
      // fiecare versiune cu pasul ei: peste pragul unui pas, cifrele din mijloc se schimbă (12 dec.)
      const c = cifreLa(lista, numar, b);
      return { numar, versiune: numar ? `${c}.${numar}` : c, pas: c, commit: hash.slice(0, 7), data, subiect, schimbari: scrise };
    });
  });
}

// Pentru rândul de jos din meniu: câte rânduri pentru om au versiunile pe care omul nu le-a văzut încă (`vazuta` e
// numărul versiunii la care a deschis ultima dată jurnalul; 0, niciodată) și ultimele două.
function noutati(dir = PROGRAM, vazuta = 0) {
  const j = jurnal(dir);
  const pana = Number(vazuta) || 0;
  return {
    noutati: j.filter((x) => x.numar && x.numar > pana).reduce((s, x) => s + x.schimbari.length, 0),
    ultimele: j.flatMap((x) => x.schimbari.map((s) => ({ ...s, versiune: x.versiune }))).slice(0, 2),
  };
}

function ziua(dir = PROGRAM, cale) {
  return tinut(dir, `ziua:${cale}`, (cap) => {
    const z = cap ? git(dir, ['log', '-1', '--format=%cs', '--', cale]) : null;
    return /^\d{4}-\d{2}-\d{2}$/.test(z || '') ? z : null;
  });
}

// ---------- Contractul, pe scurt ----------

const RAND_CONTRACT = /^-\s+(.+?)\s+\((\d+\.\d+)(?:,\s*(nou|schimbat|scos))?(?:;\s*înainte:\s*(.+?))?\)\s*$/;
function contractPeScurt(dir = PROGRAM) {
  let t = '';
  try { t = fs.readFileSync(path.join(dir, 'contract', 'pe-scurt.md'), 'utf8'); } catch { return { intro: '', grupe: [] }; }
  t = t.replace(/<!--[\s\S]*?-->/g, '');
  const [inceput, ...sectiuni] = t.split(/^## /m);
  const intro = inceput.split(/\r?\n/).filter((l) => l.trim() && !/^#/.test(l)).join(' ').trim();
  const grupe = sectiuni.map((s) => {
    const [titlu, ...rest] = s.split(/\r?\n/);
    return {
      titlu: titlu.trim(),
      randuri: rest.map((l) => RAND_CONTRACT.exec(l.trim())).filter(Boolean).map((m) => ({ text: m[1], din: m[2], fel: m[3] || null, inainte: m[4] || null })),
    };
  }).filter((g) => g.randuri.length);
  return { intro, grupe };
}

// ---------- Semnul programului (13 dec.) ----------

const HASH = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/;
function semn(dir = PROGRAM) {
  try {
    let git = path.join(dir, '.git');
    if (fs.statSync(git).isFile()) {
      const m = /^gitdir:\s*(.+?)\s*$/m.exec(fs.readFileSync(git, 'utf8'));
      if (!m) return null;
      git = path.resolve(dir, m[1]);
    }
    let comun = git;
    try { const c = fs.readFileSync(path.join(git, 'commondir'), 'utf8').trim(); if (c) comun = path.resolve(git, c); } catch { /* fără worktree */ }
    const head = fs.readFileSync(path.join(git, 'HEAD'), 'utf8').trim();
    if (HASH.test(head)) return head;
    const r = /^ref:\s*(refs\/\S+)$/.exec(head);
    if (!r || r[1].split('/').includes('..')) return null;
    for (const d of new Set([git, comun])) {
      let v = null;
      try { v = fs.readFileSync(path.join(d, ...r[1].split('/')), 'utf8').trim(); } catch { continue; }
      return HASH.test(v) ? v : null;
    }
    let impachetate;
    try { impachetate = fs.readFileSync(path.join(comun, 'packed-refs'), 'utf8'); } catch { return null; }
    for (const l of impachetate.split(/\r?\n/)) {
      const m = /^([0-9a-f]{40}(?:[0-9a-f]{24})?) (\S+)$/.exec(l);
      if (m && m[2] === r[1]) return m[1];
    }
    return null;
  } catch { return null; }
}

module.exports = { semn, versiune, text, jurnal, noutati, ziua, contractPeScurt, randuri, citestePasi, pasi, pasulLa, eNou, pasulDeAcum, PROGRAM };
