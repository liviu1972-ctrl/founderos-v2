'use strict';
// Procesul `consolidare` al unui loc (docs/memoria-agentilor.md §6 „Reguli de mers”): somnul locului, un proces al
// programului (`grup: founderos`), cu declanșator pe timp, zilnic, noaptea, și o activitate autonomă făcută `prin: somn`.
// Somnul e al locului, peste tot, niciodată al unui rol (hotărârea lui Liviu, 24 nov.): activitatea n-are `rol:`, în
// locul personal ca într-o organizație, cu sau fără agenți. Șablonul stă în program (`sabloane/procese/consolidare/`);
// aici e așezarea lui într-un loc.
//
//   instaleaza(loc)         scrie procesul și activitatea din șablon, cu gazda completată
//   punePeLoc(loc)          o singură dată, fără să strice: îl pune unde lipsește; aduce la forma nouă procesul de
//                           dinainte (care pornea un agent cu unelte), păstrând starea și gazda; la o activitate de somn
//                           făcută înainte de 24 nov., scoate `rol:` și aduce titlul la zi, fără să atingă altceva
//   salveaza(loc, r)        commitul programului pentru ce a schimbat `punePeLoc`, doar cu fișierele lui
//   rand(loc, r)            rândul pentru om

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { cale, dateLoc, felulLocului } = require('./structura');
const { frontmatter } = require('./yaml');

const SABLON = path.join(__dirname, '..', 'sabloane', 'procese', 'consolidare');
const ID = 'consolidare';
const TITLU = 'Somnul locului';

// Gazda (contul și calculatorul pe care rulează): în locul personal, omul lui; într-o organizație, organizația, adică
// administratorul agenților.
const gazdaPentru = (loc) => (felulLocului(loc) === 'personal' ? String(dateLoc(loc).admin_agenti || 'organizatie') : 'organizatie');

function scrie(loc, rel, text) {
  fs.mkdirSync(path.dirname(path.join(loc, rel)), { recursive: true });
  fs.writeFileSync(path.join(loc, rel), text);
  return rel;
}

function instaleaza(loc, { gazda = null, stare = null } = {}) {
  const valori = { gazda: gazda || gazdaPentru(loc) };
  const din = (sursa) => fs.readFileSync(path.join(SABLON, sursa), 'utf8').replace(/\{\{(\w+)\}\}/g, (m, k) => (k in valori ? valori[k] : m));
  let proces = din('proces.md');
  if (stare && stare !== 'activ') proces = proces.replace(/^stare: activ$/m, `stare: ${stare}`);
  return { proces: scrie(loc, cale.proces(ID), proces), activitate: scrie(loc, cale.activitate(ID, ID), din(`activitati/${ID}.md`)) };
}

const citeste = (loc, rel) => { try { return frontmatter(fs.readFileSync(path.join(loc, rel), 'utf8')).date || {}; } catch { return null; } };

// Antetul activității de somn adus la zi: fără rândul `rol:`, cu titlul de acum. Restul textului rămâne literă cu literă.
function antetLaZi(text) {
  const m = /^---\r?\n[\s\S]*?\r?\n---/.exec(text);
  if (!m) return text;
  const a = m[0].replace(/^rol:[^\n]*\n/m, '').replace(/^titlu:[^\r\n]*/m, () => `titlu: "${TITLU}"`);
  return a + text.slice(m[0].length);
}

// → { pus | adus | laZi | deja | altul: true, rolVechi?, fisiere? }
function punePeLoc(loc) {
  const p = citeste(loc, cale.proces(ID));
  if (!p) return { pus: true, fisiere: instaleaza(loc) };
  // un proces `consolidare` care nu e al programului (altul decât grupul founderos) rămâne neatins
  if (String(p.grup || '') !== 'founderos') return { altul: true };
  const relA = cale.activitate(ID, ID);
  const a = citeste(loc, relA);
  if (a && String(a.prin || '') === 'somn') {
    const text = fs.readFileSync(path.join(loc, relA), 'utf8');
    const nou = antetLaZi(text);
    if (nou === text) return { deja: true };
    fs.writeFileSync(path.join(loc, relA), nou);
    return { laZi: true, rolVechi: a.rol ? String(a.rol) : null, fisiere: { activitate: relA } };
  }
  // forma de dinainte (un agent cu unelte, săptămânal): activitățile ei pleacă, starea și gazda rămân
  for (const f of fs.readdirSync(path.join(loc, cale.activitati(ID))).filter((x) => x.endsWith('.md') && x !== `${ID}.md`)) {
    fs.rmSync(path.join(loc, cale.activitati(ID), f), { force: true });
  }
  const fisiere = instaleaza(loc, { gazda: p.gazda ? String(p.gazda) : null, stare: p.stare ? String(p.stare) : null });
  return { adus: true, fisiere };
}

const MESAJ = {
  pus: 'Somnul locului (procesul consolidare), pus de program',
  adus: 'Consolidarea, adusă la forma nouă: somnul locului',
  laZi: 'Somnul locului: activitatea de somn e a locului, fără rol',
};

// Commitul programului, doar cu fișierele procesului: ce e în lucru în loc rămâne neatins. Un loc fără Git nu are
// commit. → null (nimic de salvat) | { ok: true } | { ok: false, eroare }
function salveaza(loc, r, { env = process.env } = {}) {
  const fel = Object.keys(MESAJ).find((k) => r && r[k]);
  if (!fel || !fs.existsSync(path.join(loc, '.git'))) return null;
  const dir = path.dirname(cale.proces(ID));
  const git = (args) => spawnSync('git', args, { cwd: loc, env, encoding: 'utf8', windowsHide: true, timeout: 30000 });
  git(['add', '-A', '--', dir]);
  const c = git(['commit', '-q', '-m', MESAJ[fel], '--', dir]);
  return c.status === 0 ? { ok: true } : { ok: false, eroare: String(c.stderr || c.stdout || '').trim().slice(0, 200) };
}

// Rândul pentru om, după `punePeLoc`; null când n-a fost nimic de făcut.
function rand(loc, r) {
  const nume = path.basename(loc);
  if (r.pus) return `Somnul locului e pus în ${nume}: founderOS pune memoria în ordine în fiecare noapte, între 1 și 5.`;
  if (r.adus) return `Consolidarea din ${nume} e adusă la forma nouă: somnul locului, în fiecare noapte, făcut de founderOS.`;
  if (r.laZi) return `Somnul din ${nume} e acum al locului${r.rolVechi ? `, nu al rolului ${r.rolVechi}` : ''}: founderOS pune memoria în ordine în fiecare noapte.`;
  return null;
}

module.exports = { ID, SABLON, TITLU, gazdaPentru, instaleaza, punePeLoc, salveaza, rand };
