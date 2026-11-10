'use strict';
// Captarea conversațiilor (§9): transcrierea brută a unei sesiuni devine text în
// `memorie/conversatii/<an>/<luna>/<data>-<om>-<titlu>-<id>.md`, fără ieșirile uneltelor.
// Formatul brut e intern platformei și se poate schimba, așa că citirea e tolerantă:
// un rând necunoscut se sare, nu oprește conversia.

const fs = require('fs');
const path = require('path');
const { frontmatter } = require('./yaml');
const { locPersonal } = require('./locuri');

const MAX_INTRARE = 300;

// Valori care arată a secret: atribuiri (TOKEN=..., "api_key": "...", password: ...), antete Bearer,
// chei cu prefixe cunoscute. E plasă, nu zid: conversațiile urcă pe GitHub.
const ASCUNS = '[secret ascuns]';
const SECRETE = [
  [/\b(sk-[A-Za-z0-9_-]{16,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[abpr]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{30,})/g, () => ASCUNS],
  [/\b(Bearer\s+)([A-Za-z0-9._~+/-]{16,}=*)/g, (m, cheie) => `${cheie}${ASCUNS}`],
  [/(\b[A-Za-z0-9_]*(?:token|secret|password|passwd|api_?key|private_?key|access_?key|credentials?)[A-Za-z0-9_]*["']?\s*[=:]\s*["']?)([^\s"',[][^\s"',]{5,})/gi, (m, cheie) => `${cheie}${ASCUNS}`],
];

function redacteaza(text) {
  return SECRETE.reduce((t, [re, cu]) => t.replace(re, cu), text);
}

const taie = (s, max) => (s.length <= max ? s : `${s.slice(0, max)}…`);

// Din textul unei transcrieri brute: { info, mesaje }.
function extrage(brut) {
  const info = { sesiune: null, inceput: null, sfarsit: null, cwd: null, modele: new Set(), titlu: null };
  const mesaje = [];
  for (const linie of String(brut).split('\n')) {
    if (!linie.trim()) continue;
    let e;
    try { e = JSON.parse(linie); } catch { continue; }
    if ((e.type === 'custom-title' || e.type === 'ai-title') && typeof (e.customTitle || e.aiTitle) === 'string') {
      if (e.type === 'custom-title' || !info.titlu) info.titlu = e.customTitle || e.aiTitle;
    }
    if (e.type !== 'user' && e.type !== 'assistant') continue;
    if (e.isSidechain) continue; // subagenții au transcrierile lor
    if (!info.sesiune && e.sessionId) info.sesiune = e.sessionId;
    if (!info.cwd && e.cwd) info.cwd = e.cwd;
    const t = typeof e.timestamp === 'string' ? e.timestamp : null;
    if (t) { if (!info.inceput || t < info.inceput) info.inceput = t; if (!info.sfarsit || t > info.sfarsit) info.sfarsit = t; }
    const m = e.message || {};
    if (e.type === 'assistant' && m.model && m.model !== '<synthetic>') info.modele.add(m.model);
    const rol = e.type === 'user' ? 'om' : 'model';
    if (e.isMeta) continue; // texte injectate de platformă, nu spuse de om
    const continut = typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : Array.isArray(m.content) ? m.content : [];
    for (const b of continut) {
      if (!b || typeof b !== 'object') continue;
      if (b.type === 'text' && typeof b.text === 'string' && b.text.trim()) {
        if (rol === 'om' && /^<(command-|local-command|system-reminder)/.test(b.text.trim())) continue;
        mesaje.push({ t, rol, text: redacteaza(b.text.trim()) });
      } else if (b.type === 'tool_use') {
        mesaje.push({ t, rol: 'unealta', text: `${b.name}: ${redacteaza(taie(JSON.stringify(b.input || {}), MAX_INTRARE))}` });
      } else if (b.type === 'image') {
        mesaje.push({ t, rol, text: '[imagine]' });
      }
      // rezultatele uneltelor și raționamentul ascuns nu intră în text
    }
  }
  info.modele = [...info.modele].sort();
  if (!info.titlu) {
    const primul = mesaje.find((x) => x.rol === 'om');
    info.titlu = primul ? taie(primul.text.split('\n')[0], 60) : 'fara-titlu';
  }
  return { info, mesaje };
}

function slug(text) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50).replace(/-+$/, '') || 'fara-titlu';
}

const ora = (t) => (t ? new Date(t).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Bucharest' }) : '');
const ziua = (t) => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/Bucharest' }); // AAAA-LL-ZZ

// Rolurile care pot fi chemate pe nume aici: ale locului și cele personale ale omului, cu semnătura lor (§7).
function roluriChemabile(loc) {
  const din = (dir, personale) => (fs.existsSync(dir) ? fs.readdirSync(dir) : [])
    .filter((d) => fs.existsSync(path.join(dir, d, 'fisa.md')) && (!personale || d.startsWith('personal-')))
    .map((d) => frontmatter(fs.readFileSync(path.join(dir, d, 'fisa.md'), 'utf8')).date)
    .filter((x) => x.personaj)
    .map((x) => ({ nume: String(x.personaj).toLowerCase().split(/\s+/).filter((c) => c.length > 2), semnatura: (personale && x.semneaza) || x.personaj }));
  const personal = locPersonal(loc);
  return [...din(path.join(loc, 'roluri'), false), ...(path.resolve(personal) === path.resolve(loc) ? [] : din(path.join(personal, 'roluri'), true))];
}

// Cine vorbește: rolul chemat pe nume („Janice, …”) rămâne până la alt rol sau „gata”.
function chemat(text, roluri, actual) {
  if (/^gata[.!]?$/i.test(text.trim())) return null;
  const m = /^\s*([\p{L}-]+)\s*,/u.exec(text);
  return (m && roluri.find((r) => r.nume.includes(m[1].toLowerCase()))) || actual;
}

function text({ info, mesaje }, { loc, om, numeOm, sursa, roluri = [] }) {
  const cap = [
    '---',
    `sesiune: ${info.sesiune}`,
    `loc: ${loc}`,
    `om: ${om}`,
    `inceput: ${info.inceput}`,
    `sfarsit: ${info.sfarsit}`,
    `modele: [${info.modele.join(', ')}]`,
    `sursa: ${sursa}`,
    '---',
    '',
    `# ${info.titlu.replace(/\n/g, ' ')}`,
    '',
    '',
  ];
  let rol = null;
  const corp = mesaje.map((x) => {
    if (x.rol === 'unealta') return `> ${x.text.replace(/\n/g, ' ')}`;
    if (x.rol === 'om') rol = chemat(x.text, roluri, rol);
    const cine = x.rol === 'om' ? numeOm : rol ? rol.semnatura : 'Claude';
    return `**${cine}** (${ora(x.t)}):\n${x.text}`;
  });
  return `${cap.join('\n')}${corp.join('\n\n')}\n`;
}

// Scrie (sau rescrie, dacă sesiunea a continuat) textul unei transcrieri în memoria locului.
// Întoarce calea relativă scrisă sau null dacă sesiunea n-are niciun mesaj al omului.
function capteaza(caleBrut, { loc, om, numeOm, sursa }) {
  const extras = extrage(fs.readFileSync(caleBrut, 'utf8'));
  if (!extras.info.sesiune || !extras.info.inceput || !extras.mesaje.some((x) => x.rol === 'om')) return null;
  const zi = ziua(extras.info.inceput);
  const dir = path.join(loc, 'memorie', 'conversatii', zi.slice(0, 4), zi.slice(5, 7));
  const scurt = extras.info.sesiune.slice(0, 8);
  fs.mkdirSync(dir, { recursive: true });
  const existent = fs.readdirSync(dir).find((f) => f.endsWith(`-${scurt}.md`));
  const nume = existent || `${zi}-${om}-${slug(extras.info.titlu)}-${scurt}.md`;
  const continut = text(extras, { loc: path.basename(loc), om, numeOm: numeOm || om, sursa, roluri: roluriChemabile(loc) });
  const p = path.join(dir, nume);
  if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== continut) fs.writeFileSync(p, continut);
  return path.relative(loc, p).split(path.sep).join('/');
}

module.exports = { extrage, text, capteaza, redacteaza, slug };
