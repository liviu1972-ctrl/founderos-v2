'use strict';
// Verificarea lunară de securitate (§11), fără model. Perechea din v1: analiza săptămânală a conexiunilor (rutina
// `analiza-conexiuni` a rolului de risc, LiviuOS) compara conectorii cu registrul și cu firewall-ul; o făcea un agent,
// care rămânea pe deducții când nu avea datele (raportul din 11 nov. 2026: „căutarea completă a expirat”, „nu am
// session_connectors_status”). Aici datele le strânge programul, iar agentul doar pornește comanda. Registrul,
// firewall-ul, poarta și ștampila de securitate nu se preiau (§15). Raportează, nu oprește și nu aprobă nimic.
//
// Ce verifică: secretele din repo-ul locului (tiparele cheilor cunoscute, valorile cheilor din `.env` personal, fișierele
// `.env` urmărite), conectorii și conturile de serviciu, procesele cu declanșator automat și gazdele lor, uneltele pe
// care gazda nu le are (§8), regulile „allow” care ar trece într-o rulare autonomă, cine a schimbat modelul, fișele și
// regulamentul. Valorile cheilor nu apar niciodată în ieșire: doar numele cheii și locul.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const C = require('./conectori');
const model = require('./model');
const ceas = require('./ceas');
const gazda = require('./gazda');
const raport = require('./raport');
const { clasifica } = require('./verbe');
const { cale, dateLoc, locPersonal, citesteYaml } = require('./structura');

// ---------- Secretele din repo ----------

// Tiparele cheilor cunoscute; un tipar nu-și arată potrivirea, doar numele.
const TIPARE = [
  ['cheie Anthropic', /sk-ant-[A-Za-z0-9_-]{20,}/],
  ['cheie OpenAI', /\bsk-(?:proj-)?[A-Za-z0-9]{32,}/],
  ['token GitHub', /\b(?:ghp|gho|ghs|ghu)_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{40,}/],
  ['cheie AWS', /\bAKIA[0-9A-Z]{16}\b/],
  ['cheie Google', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['token Slack', /\bxox[abposr]-[A-Za-z0-9-]{10,}/],
  ['token Airtable', /\bpat[A-Za-z0-9]{14}\.[a-f0-9]{64}\b/],
  ['cheie privată', /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/],
];
const ENV = /(^|\/)\.env(\.[^/]+)?$/;
const binar = (buf) => buf.subarray(0, 8000).includes(0);

const git = (loc, args) => execFileSync('git', ['-c', 'core.quotepath=false', ...args], { cwd: loc, encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024 });

// Fișierele care sunt sau ar ajunge în repo: cele urmărite și cele noi, neignorate. Fără Git: null.
function fisiereRepo(loc) {
  try {
    return [...new Set(git(loc, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']).split('\0').filter(Boolean))].sort();
  } catch { return null; }
}

// Valorile cheilor din `.env` personal: { NUME: valoare }, doar cele de cel puțin 8 caractere (altfel ar da potriviri
// întâmplătoare). Le citește programul, nu sesiunea (§10, §11).
function cheiPersonale(personal) {
  const env = personal ? C.citesteEnv(path.join(personal, '.env')) : {};
  return Object.fromEntries(Object.entries(env).filter(([, v]) => typeof v === 'string' && v.length >= 8));
}

function secrete(loc, { chei = {} } = {}) {
  const lista = fisiereRepo(loc);
  if (!lista) return { fara_git: true, gasite: [] };
  const gasite = [];
  for (const f of lista) {
    if (ENV.test(f) && !/\.example$/.test(f)) gasite.push({ fisier: f, rand: null, ce: 'fișier .env în repo' });
    const p = path.join(loc, f);
    let buf;
    try { buf = fs.readFileSync(p); } catch { continue; }
    if (binar(buf)) continue;
    buf.toString('utf8').split(/\r?\n/).forEach((linie, i) => {
      for (const [nume, re] of TIPARE) if (re.test(linie)) gasite.push({ fisier: f, rand: i + 1, ce: nume });
      for (const [nume, v] of Object.entries(chei)) if (linie.includes(v)) gasite.push({ fisier: f, rand: i + 1, ce: `valoarea cheii ${nume} din .env personal` });
    });
  }
  return { fara_git: false, gasite, fisiere: lista.length };
}

// ---------- Regulile „allow” ----------

// Setările de utilizator ale aplicației; o rulare autonomă le încarcă (`--setting-sources user,project`, §8).
function setariUtilizator() {
  const p = process.env.FOUNDEROS_SETARI_UTILIZATOR || path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'settings.json');
  try { return { cale: p, setari: JSON.parse(fs.readFileSync(p, 'utf8')) }; } catch { return { cale: p, setari: {} }; }
}

// Ce ar lăsa să treacă o regulă „allow” într-o rulare autonomă, pe lângă uneltele activității.
function ceLasa(regula) {
  const r = String(regula);
  let m = /^(Bash|PowerShell)(?:\((.*)\))?$/.exec(r);
  if (m) {
    const c = (m[2] || '').replace(/:?\*$/, '').trim();
    return c ? `comanda de shell „${c}”, în orice rulare` : 'orice comandă de shell, în orice rulare: și ce ar scoate cheile sau ar trimite în afară';
  }
  m = /^(Write|Edit|MultiEdit|NotebookEdit)(?:\((.*)\))?$/.exec(r);
  if (m) return m[2] ? `scrierea în ${m[2]}` : 'scrierea oricărui fișier, și în model';
  if (/^(WebFetch|WebSearch)/.test(r)) return 'ieșirea pe internet';
  if (/^(Read|Glob|Grep)(\(|$)/.test(r)) return 'citirea (o are oricum orice rulare)';
  m = /^mcp__([^_]+(?:_[^_]+)*?)(?:__(.+))?$/.exec(r);
  if (m) {
    if (!m[2] || m[2] === '*') return `toate uneltele serverului „${m[1]}”, și cele care trimit sau șterg`;
    const k = clasifica(m[2]);
    return k === 'citire' ? `unealta „${m[2]}” (citire)` : `unealta „${m[2]}”, care după nume face ${k}`;
  }
  return `unealta „${r}”`;
}

// Regulile „allow” din setările de utilizator și cele din setările locului pe care nu le-a scris programul.
function permise(loc, { program }) {
  const u = setariUtilizator();
  const user = ((u.setari.permissions || {}).allow || []).map((r) => ({ unde: 'setările de utilizator', regula: r, lasa: ceLasa(r) }));
  let proiect = [];
  try {
    const s = JSON.parse(fs.readFileSync(path.join(loc, '.claude', 'settings.json'), 'utf8'));
    const prog = String(program || '').replace(/\\/g, '/').toLowerCase();
    proiect = ((s.permissions || {}).allow || []).filter((r) => !prog || !String(r).toLowerCase().includes(prog))
      .map((r) => ({ unde: '.claude/settings.json al locului', regula: r, lasa: ceLasa(r) }));
  } catch { /* fără setări */ }
  return [...user, ...proiect];
}

// ---------- Conectorii, procesele, rolurile ----------

function conectorii(loc, { pachete, config }) {
  const conectati = pachete.filter((p) => C.conectat(p, config)).map((p) => ({ id: p.id, forma: p.forma, capacitati: p.capacitati, al: p.al }));
  const conturi = Array.isArray(dateLoc(loc).conturi_de_serviciu) ? dateLoc(loc).conturi_de_serviciu : [];
  return { conectati, conturi_de_serviciu: conturi };
}

function proceseAutomate(loc) {
  return ceas.citesteProcese(loc).map((r) => ({
    id: r.id, stare: r.stare, fel: r.fel, gazda: ceas.omulActivitatii(loc, r, r.activitate) || null, rol: r.rol, unelte: r.unelte,
    citeste_din_afara: !!(r.activitate && r.activitate.citesteDinAfara), trimit: r.unelte.filter(model.TRIMITE),
  }));
}

// Rolurile: titularul, agentul, dacă e pornit și câte activități autonome are.
function rolurile(loc) {
  const dir = path.join(loc, cale.roluri());
  if (!fs.existsSync(dir)) return [];
  const autonome = {};
  for (const p of model.procese(loc)) for (const id of p.activitati) {
    try { const a = model.activitate(loc, p.id, id); if (a && a.felDeLucru === 'autonom' && a.rol) autonome[a.rol] = (autonome[a.rol] || 0) + 1; } catch { /* lipsa apare la verifica */ }
  }
  return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(loc, cale.fisa(e.name))))
    .map((e) => ({ id: e.name, titular: model.titulari(loc, e.name).join(', ') || null, pregatit: model.pregatit(loc, e.name), autonome: autonome[e.name] || 0 }));
}

const adminii = (loc) => (citesteYaml(path.join(loc, 'membri.yaml')).membri || []).filter((m) => m.nivel === 'admin').map((m) => String(m.id));

// ---------- Verificarea ----------

function verifica(loc, { luna, om, programul = [], program = '', personal = locPersonal(loc), pachete = C.toate(personal), config = C.configClaude() } = {}) {
  const s = secrete(loc, { chei: cheiPersonale(personal) });
  const r = raport.raport(loc, { luna });
  const schimbari = r.schimbari;
  return {
    luna, om, admini: adminii(loc), admin_agenti: dateLoc(loc).admin_agenti || null,
    secrete: s, conectori: conectorii(loc, { pachete, config }), procese: proceseAutomate(loc),
    unelte_lipsa: gazda.unelteLipsa(loc, { om, program: programul, pachete, config }),
    allow: permise(loc, { program }), model: { schimbari, fara_git: r.fara_git },
    fise_si_reguli: schimbari.map((x) => ({ ...x, fisiere: x.fisiere.filter((f) => /\/fisa\.md$|^reguli\.md$|^membri\.yaml$/.test(f.fisier)) })).filter((x) => x.fisiere.length),
    roluri: rolurile(loc),
    catre_om: canaleCatreOm(personal, config),
    destinatari: destinatariiOmului(personal, luna),
  };
}

// Destinatarii omului (22 nov., §11): cui îi scrie asistentul fără acord și cine a schimbat lista în lună (Git-ul locului
// personal), lângă membri.yaml. Inventar, nu găsire: lista o schimbă omul, cu acordul din fereastra aplicației.
function destinatariiOmului(personal, luna) {
  const gol = { permite: [], refuza: [], schimbari: [] };
  if (!personal || !fs.existsSync(path.join(personal, 'loc.yaml'))) return gol;
  try {
    const D = require('./destinatari');
    const l = D.citeste(personal);
    let schimbari = [];
    if (/^\d{4}-\d{2}$/.test(String(luna || '')) && fs.existsSync(path.join(personal, '.git'))) {
      const [an, ll] = luna.split('-').map(Number);
      const urm = ll === 12 ? `${an + 1}-01` : `${an}-${String(ll + 1).padStart(2, '0')}`;
      const out = require('child_process').execFileSync('git', ['-c', 'core.quotepath=false', 'log', `--since=${luna}-01T00:00:00`, `--until=${urm}-01T00:00:00`, '--format=%aI%x09%an%x09%s', '--', D.FISIER], { cwd: personal, encoding: 'utf8', windowsHide: true });
      schimbari = out.split('\n').filter(Boolean).map((x) => { const [la, cine, ...s] = x.split('\t'); return { la, cine, subiect: s.join('\t') }; }).reverse();
    }
    return { permite: l.filter((x) => x.regula === 'permite').map((x) => x.nume), refuza: l.filter((x) => x.regula === 'refuza').map((x) => x.nume), schimbari };
  } catch { return gol; }
}

// Canalele către om (22 nov., §11): pe ce ajunge asistentul la omul lui fără acord. Nu sunt „unelte care trimit în
// afară”: destinatarul e fix (conversația omului, adresele lui), iar emailul trece prin paza pe destinatar.
function canaleCatreOm(personal, config) {
  if (!personal || !fs.existsSync(path.join(personal, 'loc.yaml'))) return { canale: [], alese: [], adrese: [] };
  try {
    const O = require('./catre-om');
    const a = O.alege(personal, { config });
    return { canale: a.lista.map((x) => x.id), alese: a.canale.map((x) => x.id), adrese: O.adreseOm(personal) };
  } catch { return { canale: [], alese: [], adrese: [] }; }
}

// Găsirile: ce cere atenția unui admin. Restul e inventar.
// Găsirile: [{ fel, text }], felurile: secrete, allow, unelte, procese, model.
function gasiri(v) {
  const g = [];
  const pune = (fel, t) => g.push({ fel, text: t });
  for (const x of v.secrete.gasite) pune('secrete', `secret: ${x.ce} în \`${x.fisier}\`${x.rand ? `, rândul ${x.rand}` : ''}`);
  for (const x of v.allow) pune('allow', `allow: \`${x.regula}\` (${x.unde}) lasă într-o rulare autonomă ${x.lasa}`);
  for (const x of v.unelte_lipsa) pune('unelte', gazda.text(x));
  for (const p of v.procese) if (p.citeste_din_afara && p.trimit.length) pune('procese', `procesul ${p.id} citește din afară și are unelte care trimit (${p.trimit.join(', ')})`);
  for (const x of v.model.schimbari.filter((y) => y.autonom)) pune('model', `model schimbat de ${x.cine}: ${x.fisiere.map((f) => f.fisier).join(', ')}`);
  return g;
}

function text(v, numeLoc = '') {
  const g = gasiri(v);
  const o = [`# Verificarea de securitate${numeLoc ? `, ${numeLoc}` : ''}, ${v.luna}`, '',
    `Scrisă de program, fără model, pe calculatorul lui ${v.om}, gazda ei: verificarea cere calculator, deci nu rulează niciodată în cloud. Raportează, nu oprește nimic. Valorile cheilor nu apar aici, doar numele lor.`, '',
    `## Găsirile (${g.length})`, '', ...(g.length ? g.map((x) => `- ${x.text}`) : ['Niciuna.']), ''];
  o.push('## Secretele în repo', '', v.secrete.fara_git ? 'Locul nu are Git: n-am avut ce verifica.'
    : `Am trecut prin ${v.secrete.fisiere} fișiere (urmărite și noi, neignorate), după tiparele cheilor cunoscute și după valorile cheilor din \`.env\` personal: ${v.secrete.gasite.length ? `${v.secrete.gasite.length} găsiri, mai sus` : 'nimic'}.`, '');
  o.push('## Conectorii', '', v.conectori.conectati.length ? `Conectați pe acest calculator (la cei de cont: conectați vreodată, §14): ${v.conectori.conectati.map((c) => `${c.id} (${c.forma}${c.al === 'organizatie' ? ', al organizației' : ''})`).join(', ')}.` : 'Niciun conector conectat pe acest calculator.');
  o.push(v.conectori.conturi_de_serviciu.length ? `Conturi de serviciu declarate: ${v.conectori.conturi_de_serviciu.map((c) => `${c.conector} la ${c.la}${c.din ? ` din ${c.din}` : ''}`).join(', ')}.` : 'Niciun cont de serviciu declarat.', '');
  const co = v.catre_om || { canale: [], alese: [], adrese: [] };
  o.push('## Canalele către om', '', co.canale.length
    ? `Asistentul personal îi scrie omului, fără acord, pe: ${co.alese.join(', ') || 'niciunul ales'} (are: ${co.canale.join(', ')}). Nu se socotesc unelte care trimit în afară: destinatarul e fix (conversația omului cu asistentul personal, conversația lui cu sine${co.adrese.length ? `, adresele lui: ${co.adrese.join(', ')}` : ''}), iar emailul trece prin paza pe destinatar (hook-ul paza-email.js): altă adresă, într-o rulare fără om, e refuzată.`
    : 'Niciun canal către om: mesajele asistentului personal rămân pe placă.', '');
  o.push('## Rutinele', '');
  if (!v.procese.length) o.push('Niciuna.');
  for (const p of v.procese) o.push(`- ${p.id} · ${p.stare} · ${p.fel} · gazda ${p.gazda || 'nestiută'} · rolul ${p.rol || '—'} · unelte: ${p.unelte.join(', ') || 'doar ale programului'}${p.citeste_din_afara ? ' · citește din afară' : ''}`);
  o.push('', '## Regulile „allow” într-o rulare autonomă', '', v.allow.length ? `${v.allow.length} reguli, la găsiri.` : 'Nicio regulă „allow” în setările de utilizator sau în cele ale locului: o rulare autonomă are doar uneltele activității.', '');
  o.push('## Cine a schimbat modelul', '');
  if (v.model.fara_git) o.push('Locul nu are istoric Git.');
  else if (!v.model.schimbari.length) o.push('Nimeni, în lună.');
  else {
    const peCine = {};
    for (const x of v.model.schimbari) peCine[x.cine] = (peCine[x.cine] || 0) + 1;
    o.push(`${v.model.schimbari.length} schimbări: ${Object.entries(peCine).map(([k, n]) => `${k} ${n}`).join(', ')}. Lista întreagă e în raportul lunar.`);
  }
  o.push('', '## Fișele, membrii și regulamentul', '');
  o.push(`Adminii: ${v.admini.join(', ') || 'niciunul'}; administratorul agenților: ${v.admin_agenti || 'nespus'}.`);
  for (const r of v.roluri) o.push(`- ${r.id} · titular ${r.titular || 'niciunul'}${r.pregatit ? ' · pregătit, nepornit' : ''} · ${r.autonome} activități autonome`);
  if (v.fise_si_reguli.length) o.push('', 'Schimbate în lună:', ...v.fise_si_reguli.map((x) => `- ${x.la.slice(0, 10)} · ${x.cine} · ${raport.elemente(x.fisiere)}`));
  const de = v.destinatari || { permite: [], refuza: [], schimbari: [] };
  o.push('', `Destinatarii omului (destinatari.yaml): asistentul personal scrie fără acord ${de.permite.length ? `omului și acestora: ${de.permite.join(', ')}` : 'doar omului însuși'}${de.refuza.length ? `; niciodată: ${de.refuza.join(', ')}` : ''}.`);
  if (de.schimbari.length) o.push('Lista, schimbată în lună:', ...de.schimbari.map((x) => `- ${String(x.la).slice(0, 10)} · ${x.cine} · ${x.subiect}`));
  return `${o.join('\n')}\n`;
}

const rezumat = (v) => {
  const g = gasiri(v);
  return `${v.luna}: ${g.length ? `${g.length} găsiri (${[...new Set(g.map((x) => x.fel))].join(', ')})` : 'nicio găsire'}; ${v.procese.length} procese automate, ${v.conectori.conectati.length} conectori conectați, ${v.model.schimbari.length} schimbări de model`;
};

module.exports = { verifica, gasiri, text, rezumat, secrete, ceLasa, permise, setariUtilizator, cheiPersonale, destinatariiOmului, TIPARE };
