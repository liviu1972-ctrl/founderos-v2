'use strict';
// Versiunea programului founderOS (hotărârea lui Liviu, 26 nov.: „2.0.276”, afișată discret jos în meniu). Primele două
// cifre le schimbă Liviu, la un pas mare, în `package.json` (`version`, din care se iau doar major și minor); ultima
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

function versiune(dir = PROGRAM) {
  const b = baza(dir);
  const n = Number.parseInt(git(dir, ['rev-list', '--count', 'HEAD']) || '', 10);
  const ultim = git(dir, ['log', '-1', '--format=%h %cs']);
  const [commit, data] = ultim ? ultim.split(' ') : [null, null];
  const numar = Number.isInteger(n) && n > 0 ? n : null;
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
    // istoria e liniară (fără commituri de unire): numărul fiecăruia se socotește din cel de sus; altfel, întrebat
    const liniara = git(dir, ['rev-list', '--merges', '--count', 'HEAD']) === '0';
    const vechi = inainte(dir);
    return out.split('\x1e').map((x) => x.replace(/^\s+/, '')).filter(Boolean).map((x, i) => {
      const [hash, data, subiect, corp] = x.split('\x1f');
      const numar = liniara ? total - i : Number.parseInt(git(dir, ['rev-list', '--count', hash]) || '', 10) || null;
      const dinCommit = randuri(corp);
      const scrise = dinCommit.length ? dinCommit : (vechi.find((v) => hash.startsWith(v.prefix)) || { schimbari: [] }).schimbari;
      return { numar, versiune: numar ? `${b}.${numar}` : b, commit: hash.slice(0, 7), data, subiect, schimbari: scrise };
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

module.exports = { versiune, text, jurnal, noutati, ziua, contractPeScurt, randuri, PROGRAM };
