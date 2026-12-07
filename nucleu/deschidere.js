'use strict';
// Aplicația lângă chat (7 dec., hotărârea lui Liviu: „e mult mai bine pentru cine lucrează pe laptop sau nu are două
// monitoare”; §13, §19, 100): cu setarea `deschidere: claude` (implicită, `nucleu/setari.js`), aplicația locului se
// deschide în panoul Browser al aplicației Claude, nu în browserul calculatorului. Programul nu poate deschide panoul
// (nicio setare, niciun hook, nicio legătură a aplicației Claude, verificat în documentație pe 7 dec.): îl deschide
// agentul, cu uneltele panoului. De aceea cererea e în două timpi:
//   - hook-ul de pornire (`adaptoare/claude/hook.js`, `interfataLaPornire`) o pune, cu adresa serverului, pe sesiune;
//   - frâna de la intrare (`adaptoare/claude/frana.js`), la primul mesaj al omului din acea sesiune, o ia o singură
//     dată și dă agentului rândul de mai jos.
// Perechea din v1: rândul „Deschide Puntea în chatul nou” (`hooks/lib/punte-context.js`, 18 oct.): la primul
// `UserPromptSubmit` al chatului, o dată, cu uneltele numite (`navigate`, apoi `show_pane`; `preview_start` lasă în chat
// o fișă cu poza paginii), tăcut. Încercarea din v2 de pe 23 nov., retrasă (agentul a dat doar un link), punea rugămintea
// la pornirea sesiunii, „la primul tău răspuns”, fără unelte numite.
//
//   CALE                         `.git/founderos-deschidere.json`: al calculatorului, nu pleacă în Git (ca subiectul)
//   cere(loc, { sesiune, url })  pune cererea pe sesiune; aceeași sesiune (după compactare) n-o mai pune o dată
//   ia(loc, { sesiune })         rândul pentru agent, o singură dată pe sesiune, sau ''; nu aruncă niciodată
//   rand(url)                    textul rândului

const fs = require('fs');
const path = require('path');

const CALE = '.git/founderos-deschidere.json';
const PASTREAZA_MS = 24 * 3600 * 1000;
const MAX_SESIUNI = 50;

const cale = (loc) => path.join(loc, ...CALE.split('/'));
const areGit = (loc) => { try { return fs.statSync(path.join(loc, '.git')).isDirectory(); } catch { return false; } };
const idSesiune = (s) => (typeof s === 'string' && /^[A-Za-z0-9_-]{1,200}$/.test(s) ? s : null);
const adresaBuna = (u) => typeof u === 'string' && /^http:\/\/127\.0\.0\.1:\d{2,5}\/$/.test(u);

function citeste(loc) {
  try {
    const j = JSON.parse(fs.readFileSync(cale(loc), 'utf8'));
    return j && j.v === 1 && j.sesiuni && typeof j.sesiuni === 'object' && !Array.isArray(j.sesiuni) ? j : { v: 1, sesiuni: {} };
  } catch { return { v: 1, sesiuni: {} }; }
}

// Scrie atomic, fără sesiunile mai vechi de o zi și cel mult ultimele 50.
function scrie(loc, j, acum) {
  const vii = Object.entries(j.sesiuni).filter(([, s]) => s && acum - Date.parse(s.la) < PASTREAZA_MS)
    .sort((a, b) => Date.parse(a[1].la) - Date.parse(b[1].la)).slice(-MAX_SESIUNI);
  const tmp = `${cale(loc)}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify({ v: 1, sesiuni: Object.fromEntries(vii) }));
  fs.renameSync(tmp, cale(loc));
}

// Cererea, pusă de hook-ul de pornire. Fără Git în loc, fără sesiune sau cu o adresă ciudată: nimic.
function cere(loc, { sesiune, url, acum = Date.now() } = {}) {
  const id = idSesiune(sesiune);
  if (!id || !adresaBuna(url) || !areGit(loc)) return false;
  const j = citeste(loc);
  if (j.sesiuni[id]) return false;
  j.sesiuni[id] = { url, la: new Date(acum).toISOString(), luat: false };
  scrie(loc, j, acum);
  return true;
}

function rand(url) {
  return `founderOS: omul vrea aplicația founderOS deschisă lângă chat (setarea lui „deschidere: claude”). În acest răspuns, înainte de orice altceva, o deschizi în panoul Browser al aplicației Claude: unealta \`navigate\` a panoului (\`mcp__Claude_Browser__navigate\`), cu url ${url}; apoi arăți panoul cu \`mcp__ccd_view__show_pane\`, pane „preview” (dacă e doar amânată, o încarci întâi cu ToolSearch, „select:mcp__ccd_view__show_pane”). Nu folosești \`preview_start\` (lasă în chat o fișă cu poza paginii) și nu deschizi browserul calculatorului. Deschiderea e tăcută: nu o pomenești; răspunzi doar la mesaj. Fără aceste unelte (telefon, web, terminal), nu deschizi nimic și nu dai adresa.`;
}

// Rândul pentru primul mesaj al omului din sesiune, consumat; '' altfel.
function ia(loc, { sesiune, acum = Date.now() } = {}) {
  try {
    const id = idSesiune(sesiune);
    if (!id) return '';
    const j = citeste(loc);
    const s = j.sesiuni[id];
    if (!s || s.luat === true || !adresaBuna(s.url)) return '';
    s.luat = true;
    scrie(loc, j, acum);
    return rand(s.url);
  } catch { return ''; }
}

module.exports = { CALE, cere, ia, rand };
