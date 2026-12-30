'use strict';
// Captarea conversațiilor (§9): transcrierea brută a unei sesiuni devine text în
// `memorie/conversatii/<an>/<luna>/<data>-<om>-<titlu>-<id>.md`, fără ieșirile uneltelor.
// Formatul brut e intern platformei și se poate schimba, așa că citirea e tolerantă:
// un rând necunoscut se sare, nu oprește conversia.

const fs = require('fs');
const path = require('path');
const { locPersonal } = require('./structura');
const { citesteRoluri } = require('./harta');
const { rolulDupaNume } = require('./numele');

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

// Mesajele `user` care nu sunt scrise de om, în transcrierile fără `origin`: notificarea unei sarcini, o programare.
const NOTIFICARE = /^<(task-notification|scheduled-task|agent-message)\b/;
// Primul rând al textului ceasului (`ceas.js`, `frana.js`) și al textului dat unei rulări (`nucleu/ceas.js` `textRulare`).
const MARCAJ_CEAS = 'Ești ceasul founderOS.';
// Numele sub care stă în text ce a spus platforma (o notificare, o programare): nu e al omului.
const PLATFORMA = 'Platforma';
const INCEPUT_RULARE = 'Te pornește ceasul founderOS';

// Felul conversației (memoria agenților §6): `om` (omul de față), `rulare` (o rulare autonomă, pornită de ceas cu
// textul programului), `ceas` (o bătaie a ceasului), `subagent` (munca delegată unui coleg). Se ia după transcrierea
// subagentului și după primul mesaj care nu e al agentului. Rolul cu care a pornit sesiunea (`agent-setting`) nu ajunge:
// îl au și discuțiile omului pornite din aplicație cu un agent ales.
function felul({ subagent = false, primul = '' } = {}) {
  if (subagent) return 'subagent';
  const p = String(primul || '');
  if (p.includes(MARCAJ_CEAS)) return 'ceas';
  if (p.trimStart().startsWith(INCEPUT_RULARE)) return 'rulare';
  return 'om';
}

// Din textul unei transcrieri brute: { info, mesaje }. Transcrierea unui subagent (colegul adus separat, §7) stă
// în fișierul ei, `<sesiune>/subagents/agent-<id>.jsonl`: acolo cererea vine de la sesiune, nu de la om.
function extrage(brut, { subagent = false } = {}) {
  const info = { sesiune: null, inceput: null, sfarsit: null, cwd: null, modele: new Set(), titlu: null, agentSesiune: null };
  const mesaje = [];
  for (const linie of String(brut).split('\n')) {
    if (!linie.trim()) continue;
    let e;
    try { e = JSON.parse(linie); } catch { continue; }
    if ((e.type === 'custom-title' || e.type === 'ai-title') && typeof (e.customTitle || e.aiTitle) === 'string') {
      if (e.type === 'custom-title' || !info.titlu) info.titlu = e.customTitle || e.aiTitle;
    }
    // sesiunea pornită cu `claude --agent <rol>` (o rulare autonomă, pornită de ceas): rolul ei, ca în v1 (`tools/lib/arhiva.js`)
    if (e.type === 'agent-setting' && typeof e.agentSetting === 'string' && /^[\w-]{1,64}$/.test(e.agentSetting)) info.agentSesiune = e.agentSetting;
    if (e.type !== 'user' && e.type !== 'assistant') continue;
    if (e.isSidechain && !subagent) continue; // subagenții au transcrierile lor, captate separat
    if (!info.sesiune && e.sessionId) info.sesiune = e.sessionId;
    if (!info.cwd && e.cwd) info.cwd = e.cwd;
    const t = typeof e.timestamp === 'string' ? e.timestamp : null;
    if (t) { if (!info.inceput || t < info.inceput) info.inceput = t; if (!info.sfarsit || t > info.sfarsit) info.sfarsit = t; }
    const m = e.message || {};
    if (e.type === 'assistant' && m.model && m.model !== '<synthetic>') info.modele.add(m.model);
    // Un mesaj `user` e al omului doar când platforma spune că l-a scris un om (`origin.kind: human`) sau nu spune nimic
    // (transcrieri vechi). Notificările (`task-notification`, o programare), rapoartele colegilor (`peer`) și altele
    // sunt ale platformei (memoria agenților §4; din v1, `tools/lib/asistent-personal.js` `mesajeOm`).
    const dePlatforma = e.type === 'user' && e.origin && typeof e.origin === 'object' && e.origin.kind && e.origin.kind !== 'human';
    const rol = e.type === 'user' ? (subagent ? 'sesiune' : dePlatforma ? 'platforma' : 'om') : 'model';
    if (e.isMeta) continue; // texte injectate de platformă, nu spuse de om
    if (e.isCompactSummary) continue; // rezumatul compactării îl face platforma: nu e al omului și nu se repetă
    const continut = typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : Array.isArray(m.content) ? m.content : [];
    for (const b of continut) {
      if (!b || typeof b !== 'object') continue;
      if (b.type === 'text' && typeof b.text === 'string' && b.text.trim()) {
        if (rol !== 'model' && /^<(command-|local-command|system-reminder)/.test(b.text.trim())) continue;
        let tx = b.text.trim();
        // fără `origin` (transcrieri vechi), notificarea se recunoaște după eticheta cu care începe
        const r = rol === 'om' && NOTIFICARE.test(tx) ? 'platforma' : rol;
        // Discuția de la distanță (§10): primul mesaj al omului începe cu fața de pe care a scris („[din Slack] …”);
        // semnul trece în antet, iar mesajul rămâne cum l-a scris omul.
        const din = r === 'om' && !mesaje.some((x) => x.rol === 'om') ? /^\[din ([\p{L} ]{1,30})\]\s*/u.exec(tx) : null;
        if (din) { info.din = din[1]; tx = tx.slice(din[0].length); }
        mesaje.push({ t, rol: r, text: redacteaza(tx) });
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
    const primul = mesaje.find((x) => x.rol === 'om' || x.rol === 'sesiune') || mesaje.find((x) => x.rol === 'platforma');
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

const norm = (s) => String(s).toLowerCase().replace(/’/g, "'");

// Rolurile de aici, după numele cu care apar în discuție: ale locului și cele personale ale omului, cu semnătura lor (§7).
// Un rol fără agent e doar al omului: nu răspunde în nicio discuție.
function roluriChemabile(loc) {
  const din = (l, dinPersonal) => citesteRoluri(l)
    .filter((r) => !r.pregatit && !r.faraAgent && (!dinPersonal || r.id.startsWith('personal-')))
    .map((r) => {
      // „asistentul de sistem” se recunoaște după „sistem”: „asistentul” e al oricărui rol (§19, 167)
      const parti = norm(r.nume).split(/\s+/).filter((c) => c && !/^(asistent|agent)/.test(c));
      const lungi = parti.filter((c) => c.length > 2);
      return { id: r.id, nume: lungi.length ? lungi : parti, semnatura: (dinPersonal && r.semneaza) || r.nume, personal: r.id.startsWith('personal-'), rol: r };
    });
  const personal = locPersonal(loc);
  return [...din(loc, false), ...(path.resolve(personal) === path.resolve(loc) ? [] : din(personal, true))];
}

// Rolul după un nume întreg: personajul, celelalte nume la care vine, funcția (`nucleu/numele.js`).
function dupaNumeleIntreg(nume, roluri) {
  const { rol } = rolulDupaNume(roluri.filter((r) => r.rol).map((r) => r.rol), nume);
  return (rol && roluri.find((r) => r.rol === rol)) || null;
}

// Rolul numit de om la începutul mesajului („Janice, …”, „Obi Wan, …”, „asistent sistem, …”).
function numit(text, roluri) {
  const m = /^\s*([\p{L}\d'’-]+(?: [\p{L}\d'’-]+){0,3})\s*,/u.exec(text);
  if (!m) return null;
  return roluri.find((r) => r.nume.includes(norm(m[1]))) || dupaNumeleIntreg(m[1], roluri);
}

// Rolul anunțat de sesiune, pe rândul cu formă fixă: „De asta se ocupă O'Brien, de la Airtable.”
function anuntat(text, roluri) {
  const m = /^\s*De asta se ocupă\s+([^,\n]+)/mu.exec(text);
  if (!m) return null;
  const cuvinte = norm(m[1]).split(/[^\p{L}'-]+/u).filter(Boolean);
  return dupaNumeleIntreg(m[1], roluri) || roluri.find((r) => r.nume.some((n) => cuvinte.includes(n))) || null;
}

// Al cui e fiecare răspuns (§7). Discuția are un responsabil, stabilit o dată, la început: rolul numit de om
// în primul mesaj sau cel anunțat de sesiune. După aceea nu se mai schimbă. Un rol personal chemat pe nume
// la mijloc semnează doar răspunsul la acel mesaj.
function cineVorbeste(mesaje, roluri) {
  let responsabil = null;
  let ajutor = null;
  let primul = true;
  const cine = mesaje.map((x) => {
    if (x.rol === 'om') {
      const r = numit(x.text, roluri);
      ajutor = !primul && r && r.personal && r !== responsabil ? r : null;
      if (primul) { responsabil = r; primul = false; }
      return null;
    }
    if (x.rol !== 'model') return null;
    if (!responsabil) responsabil = anuntat(x.text, roluri);
    return ajutor || responsabil;
  });
  return { cine, responsabil };
}

// `agent` ({ id, tip, descriere }) e dat la transcrierea unui subagent: cererile sunt ale sesiunii, răspunsurile ale rolului.
function text({ info, mesaje }, { loc, om, numeOm, sursa, roluri = [], agent = null }) {
  const vorbire = cineVorbeste(mesaje, roluri);
  const dupaId = (id) => (id && roluri.find((r) => r.id === id)) || null;
  const rolAgent = agent ? dupaId(agent.tip) : null;
  // o rulare autonomă pornește sesiunea cu rolul ei: el e responsabilul, chiar dacă nu s-a anunțat
  const responsabil = agent ? null : vorbire.responsabil || dupaId(info.agentSesiune);
  const cine = vorbire.responsabil ? vorbire.cine : vorbire.cine.map((c, i) => c || (mesaje[i].rol === 'model' ? responsabil : null));
  const numeAgent = agent ? (rolAgent ? rolAgent.semnatura : agent.tip || 'Subagent') : null;
  const primul = mesaje.find((x) => x.rol !== 'model' && x.rol !== 'unealta');
  const fel = felul({ subagent: Boolean(agent), primul: primul && primul.text });
  const cap = [
    '---',
    `sesiune: ${info.sesiune}`,
    ...(agent ? [`agent: ${agent.tip || 'necunoscut'}`, `agent_id: ${agent.id}`, ...(agent.descriere ? [`descriere: ${JSON.stringify(redacteaza(taie(agent.descriere, 300)))}`] : [])] : []),
    `loc: ${loc}`,
    `om: ${om}`,
    // responsabilul: semnătura, pentru oameni, și id-ul rolului, pentru program (somnul face loturile după el)
    ...(responsabil ? [`responsabil: ${JSON.stringify(responsabil.semnatura)}`, ...(responsabil.id ? [`responsabil_id: ${responsabil.id}`] : [])] : []),
    `fel: ${fel}`,
    `inceput: ${info.inceput}`,
    `sfarsit: ${info.sfarsit}`,
    `modele: [${info.modele.join(', ')}]`,
    // Proveniența (§15): de unde vine textul și de ce e al acestui loc. În v2 o sesiune e a locului în al cărui folder pornește.
    'client: claude-code',
    ...(info.din ? [`din: ${JSON.stringify(info.din)}`] : []),
    'atribuire: folder',
    `sursa: ${sursa}`,
    '---',
    '',
    `# ${info.titlu.replace(/\n/g, ' ')}`,
    '',
    '',
  ];
  const corp = mesaje.map((x, i) => {
    if (x.rol === 'unealta') return `> ${x.text.replace(/\n/g, ' ')}`;
    const nume = x.rol === 'om' ? numeOm : x.rol === 'sesiune' ? 'Sesiunea' : x.rol === 'platforma' ? PLATFORMA : agent ? numeAgent : cine[i] ? cine[i].semnatura : 'Claude';
    return `**${nume}** (${ora(x.t)}):\n${x.text}`;
  });
  return `${cap.join('\n')}${corp.join('\n\n')}\n`;
}

// Scrie (sau rescrie, dacă sesiunea a continuat) textul unei transcrieri în memoria locului.
// Întoarce calea relativă scrisă sau null dacă sesiunea n-are niciun mesaj al omului (sau al platformei, care o
// pornește la o programare, ca ceasul). Cu `agent`, transcrierea e a unui subagent: fișier separat, lângă al sesiunii,
// cu `-agent-<id>` la sfârșitul numelui (ca în v1); se scrie dacă rolul a răspuns ceva.
function capteaza(caleBrut, { loc, om, numeOm, sursa, agent = null }) {
  const extras = extrage(fs.readFileSync(caleBrut, 'utf8'), { subagent: Boolean(agent) });
  const porneste = agent ? (x) => x.rol === 'model' : (x) => x.rol === 'om' || x.rol === 'platforma';
  if (!extras.info.sesiune || !extras.info.inceput || !extras.mesaje.some(porneste)) return null;
  if (agent && agent.descriere) extras.info.titlu = agent.descriere;
  const zi = ziua(extras.info.inceput);
  const dir = path.join(loc, 'memorie', 'conversatii', zi.slice(0, 4), zi.slice(5, 7));
  const scurt = `${extras.info.sesiune.slice(0, 8)}${agent ? `-agent-${String(agent.id).slice(0, 8)}` : ''}`;
  fs.mkdirSync(dir, { recursive: true });
  const existent = fs.readdirSync(dir).find((f) => f.endsWith(`-${scurt}.md`));
  const nume = existent || `${zi}-${om}-${slug(extras.info.titlu)}-${scurt}.md`;
  const continut = text(extras, { loc: path.basename(loc), om, numeOm: numeOm || om, sursa, roluri: roluriChemabile(loc), agent });
  const p = path.join(dir, nume);
  if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== continut) fs.writeFileSync(p, continut);
  return path.relative(loc, p).split(path.sep).join('/');
}

// Notele discuției (`memorie/sesiuni/<data>-<subiect>.md`) scrise în sesiune (memoria organizației §11): fișierele pe
// care sesiunea însăși (nu un subagent) le-a scris sau schimbat cu uneltele de editare, în acest loc. Agentul nu are
// nimic de făcut în plus: nota se recunoaște după unealta care a scris-o. → [calea față de loc, cu „/”].
const UNELTE_DE_SCRIS = new Set(['Write', 'Edit', 'MultiEdit']);
function noteleScrise(brut, loc) {
  const gasite = new Set();
  let cwd = null;
  for (const linie of String(brut).split('\n')) {
    if (!linie.trim()) continue;
    let e;
    try { e = JSON.parse(linie); } catch { continue; }
    if (!cwd && typeof e.cwd === 'string') cwd = e.cwd;
    if (e.type !== 'assistant' || e.isSidechain || !e.message || !Array.isArray(e.message.content)) continue;
    for (const b of e.message.content) {
      if (!b || b.type !== 'tool_use' || !UNELTE_DE_SCRIS.has(b.name) || !b.input || typeof b.input.file_path !== 'string') continue;
      const abs = path.resolve(cwd || loc, b.input.file_path);
      const rel = path.relative(loc, abs).split(path.sep).join('/');
      if (/^memorie\/sesiuni\/[^/]+\.md$/.test(rel) && !/\/README\.md$/i.test(rel)) gasite.add(rel);
    }
  }
  return [...gasite];
}

// Antetul notei discuției primește `conversatia: <fișierul conversației>`, ca somnul să afle care discuție nu are notă.
// O notă scrisă în mai multe sesiuni le numește pe toate (`conversatia: [a, b]`). Restul notei rămâne cum e.
// → true dacă nota s-a schimbat.
function leagaNota(loc, relNota, relConversatie) {
  const p = path.join(loc, relNota);
  if (!fs.existsSync(p)) return false;
  const text = fs.readFileSync(p, 'utf8');
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  const cap = /^---\r?\n([\s\S]*?)\r?\n---(\r?\n|$)/.exec(text);
  let nou;
  if (!cap) nou = `---${nl}conversatia: ${relConversatie}${nl}---${nl}${text}`;
  else {
    const linii = cap[1].split(/\r?\n/);
    const i = linii.findIndex((l) => /^conversatia:/.test(l));
    if (i < 0) linii.push(`conversatia: ${relConversatie}`);
    else {
      const v = linii[i].replace(/^conversatia:\s*/, '').trim();
      const are = v.startsWith('[') ? v.replace(/^\[|\]$/g, '').split(',').map((x) => x.trim().replace(/^["']|["']$/g, '')).filter(Boolean) : [v.replace(/^["']|["']$/g, '')].filter(Boolean);
      if (are.includes(relConversatie)) return false;
      linii[i] = `conversatia: [${[...are, relConversatie].join(', ')}]`;
    }
    nou = `---${nl}${linii.join(nl)}${nl}---${cap[2] || nl}${text.slice(cap[0].length)}`;
  }
  if (nou === text) return false;
  fs.writeFileSync(p, nou);
  return true;
}

// O conversație din arhiva v1 (`memory/arhiva/conversatii/*.ndjson`: un antet, apoi câte un mesaj pe rând) ca text,
// în forma conversațiilor v2: ce a spus omul și ce a răspuns modelul, cu uneltele pe un rând scurt și fără
// rezultatele lor. Brutul rămâne în OS-ul v1, la calea din `sursa`. Un rând necunoscut se sare.
function dinV1(ndjson, { sursa }) {
  let antet = {};
  const mesaje = [];
  for (const linie of String(ndjson).split('\n')) {
    if (!linie.trim()) continue;
    let e;
    try { e = JSON.parse(linie); } catch { continue; }
    if (e.tip === 'antet') { antet = e; continue; }
    if (typeof e.text !== 'string' || !e.text.trim()) continue;
    if (e.rol === 'om' || e.rol === 'model') mesaje.push({ t: e.t, rol: e.rol, text: redacteaza(e.text.trim()) });
    else if (e.rol === 'unealta') mesaje.push({ t: e.t, rol: 'unealta', text: `${e.unealta || 'unealtă'}: ${redacteaza(taie(e.text, MAX_INTRARE))}` });
  }
  const primul = mesaje.find((x) => x.rol === 'om');
  const titlu = antet.titlu || (primul ? taie(primul.text.split('\n')[0], 60) : 'fără titlu');
  const client = antet.client === 'codex' ? 'Codex' : 'Claude';
  const cap = ['---', `sesiune: ${antet.sesiune || null}`, `loc: ${antet.os || null}`, `om: ${antet.om || null}`, `inceput: ${antet.inceput || null}`, `sfarsit: ${antet.sfarsit || null}`,
    `modele: [${(antet.modele || []).join(', ')}]`, `client: ${antet.client || 'necunoscut'}`, 'atribuire: v1', `sursa: ${sursa}`, '---', '', `# ${String(titlu).replace(/\n/g, ' ')}`, '', ''];
  const corp = mesaje.map((x) => (x.rol === 'unealta' ? `> ${x.text.replace(/\n/g, ' ')}` : `**${x.rol === 'om' ? antet.om || 'Omul' : client}** (${ora(x.t)}):\n${x.text}`));
  return `${cap.join('\n')}${corp.join('\n\n')}\n`;
}

module.exports = { extrage, text, capteaza, redacteaza, slug, dinV1, felul, roluriChemabile, cineVorbeste, noteleScrise, leagaNota, PLATFORMA };
