'use strict';
// Conversația ca sursă a somnului (memoria agenților §6, pașii 1, 2 și 7). Neutru de platformă: citește transcrierile
// convertite din `memorie/conversatii/` (forma din `conversatii.js`), le desparte în mesaje, spune ce e nou față de
// semnul ultimului somn și face pachetul fiecărui lot. Nu cheamă modelul și nu scrie nimic în afară de semn, iar semnul
// îl scrie doar `scrieSemn`, chemat de somn după ce așezarea a reușit.

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { cale, felulLocului } = require('./structura');
const { felul, roluriChemabile, PLATFORMA } = require('./conversatii');
const { slug } = require('./om');

const LIMITA_LOT = 60000; // caractere de pachet pe lot (raportul 69 b)
const MAX_TINTA = 200;
const ASISTENT = 'personal-asistent';
const FELURI = ['om', 'rulare', 'ceas', 'subagent'];
const SESIUNEA = 'Sesiunea';

// Căile somnului vin din `structura.js`; până la P1 nu existau, iar D §6 le numește la fel.
const caleSemn = () => (typeof cale.semnSomn === 'function' ? cale.semnSomn() : 'memorie/somn/semn.json');
const caleConversatii = () => (typeof cale.conversatii === 'function' ? cale.conversatii() : 'memorie/conversatii');

const MESAJ = /^\*\*(.+?)\*\* \(([^)]*)\):$/;
const UNEALTA = /^> ([^:\s]+):(?: (.*))?$/;
// Ce nu e al omului, chiar dacă stă sub numele lui în transcrierile vechi: notificările, programările și rezumatul
// compactării, făcut de platformă (conversia de azi le desparte singură).
const NOTIFICARE = /^<(task-notification|scheduled-task|agent-message)\b/;
const REZUMAT = /^This session is being continued from a previous conversation/;

// Antetul YAML al unei transcrieri: `cheie: valoare`, cu valorile între ghilimele scrise ca JSON.
function antetul(linii) {
  const a = {};
  for (const l of linii) {
    const m = /^([a-z_]+):\s?(.*)$/.exec(l);
    if (!m) continue;
    let v = m[2];
    if (v.startsWith('"')) { try { v = JSON.parse(v); } catch { /* rămâne cum e */ } }
    a[m[1]] = v === 'null' ? null : v;
  }
  return a;
}

// Numele uneltei și ținta ei (fișierul, adresa, tiparul cu calea în care caută, calea sau comanda), din rândul
// `> Nume: {json}`. JSON-ul poate fi tăiat la 300 de caractere, deci ținta se scoate cu un tipar, nu cu JSON.parse.
// Restul intrării nu se păstrează.
const TINTE = ['file_path', 'notebook_path', 'url', 'pattern', 'path', 'command'];
function campul(rest, k) {
  const r = new RegExp(`"${k}":"((?:[^"\\\\]|\\\\.)*)(")?`).exec(rest);
  if (!r) return null;
  let v = r[1];
  if (!r[2]) v = v.replace(/…$/, '').replace(/\\$/, '');
  try { v = JSON.parse(`"${v}"`); } catch { /* rămâne textul brut */ }
  return v.replace(/\s+/g, ' ').trim() || null;
}
function tintaUnealtei(rand) {
  const m = UNEALTA.exec(String(rand));
  if (!m) return null;
  const rest = m[2] || '';
  for (const k of TINTE) {
    let v = campul(rest, k);
    if (!v) continue;
    if (k === 'pattern') { const unde = campul(rest, 'path'); if (unde) v = `${v} · ${unde}`; }
    return { unealta: m[1], tinta: v.length > MAX_TINTA ? `${v.slice(0, MAX_TINTA)}…` : v };
  }
  return { unealta: m[1], tinta: null };
}

// Cine e omul în transcriere: numele lui (dat, din `membri.yaml` sau id-ul din antet); altfel cel care vorbește primul,
// dacă nu e platforma sau sesiunea (cererea către un subagent).
function numeleOmului(antet, blocuri, { numeOm = null, membri = [] } = {}) {
  const id = slug(String(antet.om || ''));
  const nume = new Set([numeOm, antet.om, ...membri.filter((m) => m && slug(String(m.id || '')) === id).map((m) => m.nume)].filter(Boolean).map((x) => slug(String(x))));
  const vorbitori = [...new Set(blocuri.filter((b) => b.vorbitor).map((b) => b.vorbitor))];
  const potrivit = vorbitori.filter((v) => nume.has(slug(v)) || (id && slug(v).startsWith(`${id}-`)));
  if (potrivit.length) return new Set(potrivit);
  const primul = blocuri.find((b) => b.vorbitor);
  return new Set(primul && primul.vorbitor !== PLATFORMA && primul.vorbitor !== SESIUNEA ? [primul.vorbitor] : []);
}

// Textul unei transcrieri convertite → { antet, titlu, fel, mesaje }. Un mesaj: { rol, vorbitor, ora, text } sau, la
// unelte, { rol: 'unealta', unealta, tinta, text }. Rolurile: `om` (scris de om), `agent` (răspunsul agentului),
// `unealta`, `program` (textul dat unei rulări sau ceasului), `platforma` (notificări, rezumate), `sesiune` (cererea
// către un subagent). Fișierele de dinainte de `fel:` se clasifică după `agent:` și după primul mesaj.
function desparte(md, optiuni = {}) {
  const linii = String(md).replace(/\r\n/g, '\n').split('\n');
  let i = 0;
  let antet = {};
  if (linii[0] === '---') {
    const sfarsit = linii.indexOf('---', 1);
    if (sfarsit > 0) { antet = antetul(linii.slice(1, sfarsit)); i = sfarsit + 1; }
  }
  let titlu = null;
  for (; i < linii.length; i += 1) {
    if (linii[i].startsWith('# ')) { titlu = linii[i].slice(2); i += 1; break; }
    if (linii[i].trim()) break;
  }
  const blocuri = [];
  let curent = null;
  const inchide = () => { if (curent) { curent.text = curent.linii.join('\n').replace(/\s+$/, ''); delete curent.linii; blocuri.push(curent); curent = null; } };
  // rândul unei unelte e `> Nume: {json}`; un citat din textul agentului („> Notă: …”) nu e unealtă. Conversațiile
  // aduse din v1 (`atribuire: v1`) au după nume textul intrării, nu JSON.
  const eUnealta = antet.atribuire === 'v1' ? (l) => UNEALTA.test(l) : (l) => UNEALTA.test(l) && /^> [^:\s]+: \{/.test(l);
  for (; i < linii.length; i += 1) {
    const l = linii[i];
    const dupaGol = !linii[i - 1] || !linii[i - 1].trim();
    const m = dupaGol ? MESAJ.exec(l) : null;
    if (m) { inchide(); curent = { vorbitor: m[1], ora: m[2], linii: [] }; continue; }
    if (dupaGol && eUnealta(l)) {
      inchide();
      blocuri.push({ rol: 'unealta', ...tintaUnealtei(l), text: l.replace(/^> /, '') });
      continue;
    }
    if (curent) curent.linii.push(l);
  }
  inchide();

  const subagent = Boolean(antet.agent);
  const primul = blocuri.find((b) => b.vorbitor);
  const fel = FELURI.includes(antet.fel) ? antet.fel : felul({ subagent, primul: primul && primul.text });
  const alOmului = subagent ? new Set() : numeleOmului(antet, blocuri, optiuni);
  const mesaje = blocuri.map((b) => {
    if (b.rol === 'unealta') return b;
    const { vorbitor, ora, text } = b;
    let rol;
    if (vorbitor === PLATFORMA) rol = 'platforma';
    else if (vorbitor === SESIUNEA && (subagent || !alOmului.has(vorbitor))) rol = 'sesiune';
    else if (alOmului.has(vorbitor)) {
      if (fel !== 'om') rol = 'program';
      else rol = NOTIFICARE.test(text) || REZUMAT.test(text) ? 'platforma' : 'om';
    } else rol = 'agent';
    return { rol, vorbitor, ora, text };
  });
  return { antet, titlu, fel, mesaje };
}

// Ce a scris omul în conversație, ca șiruri (pentru `verificaVorbele`).
const mesajeleOmului = (conversatie) => conversatie.mesaje.filter((m) => m.rol === 'om').map((m) => m.text);

// ---------- Vorbele omului (din v1: `tools/lib/asistent-personal.js` `verificaTemei`) ----------

const MIN_CITAT = 8;
const CITATE = /„([^”]{3,})”|"([^"]{3,})"/g;
const fara = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const norm = (s) => fara(s).replace(/[„”"«»“]/g, '').replace(/\s+/g, ' ').trim();
// Din mesajul omului ies textele încărcate de client și textul lipit: un citat de acolo nu arată cine l-a scris.
const curat = (t) => String(t || '')
  .replace(/<(system-reminder|task-notification|agent-message|user-prompt-submit-hook|scheduled-task|bash-[\w-]+|command-[\w-]+|local-command-[\w-]+|environment_context|user_instructions)\b[^>]*>[\s\S]*?<\/\1>/g, ' ')
  .replace(/<pasted_content\b[^>]*>[\s\S]*?<\/pasted_content[^>]*>/g, ' ');

// Textul adus din altă parte și lipit de om în mesaj, scos înainte de căutarea vorbelor. O plasă simplă, nu un zid:
// prinde rândurile citate cu „>” și tot ce urmează după un antet de email („From:”/„De la:”, „Subject:”/„Subiect:”,
// „To:”/„Către:”, „-----Original Message-----”, „---------- Forwarded message ---------”, „On … wrote:”,
// „În data de … a scris:”), la începutul unui rând. Nu prinde un email lipit fără antet, o pagină sau un document
// lipit ca text simplu, nici un antet scris altfel; pentru ele ține doar instrucțiunea extragerii (temeiul „citit”).
// Și invers: dacă omul scrie el însuși un rând care începe cu „Subiect:”, ce urmează nu mai e luat ca vorba lui.
const ANTET_EMAIL = /^\s*(?:(?:from|de la|subject|subiect|to|c[aă]tre|sent|trimis)\s*:\s*\S|-{2,}\s*(?:original message|forwarded message|mesaj (?:original|redirec[tț]ionat))\s*-{2,}|on\s.+\swrote:\s*$|[iî]n data de\s.+\sa scris:\s*$)/i;
function faraTextAdus(t) {
  const out = [];
  for (const r of String(t).split(/\r?\n/)) {
    if (ANTET_EMAIL.test(r)) break;
    if (/^\s*>/.test(r)) continue;
    out.push(r);
  }
  return out.join('\n');
}

// Vorbele țin doar dacă fiecare citat din ele („…” sau "…"; fără ghilimele, tot textul) apare într-un mesaj scris de
// om în acea conversație, în afara textului adus din altă parte (`faraTextAdus`). `mesajeleOmului`: șirurile omului
// sau mesajele despărțite (se iau doar cele cu `rol: om`); un răspuns al agentului, un rând de unealtă sau textul unei
// rulări nu țin. → { ok, vorbe, lipsa, motiv }
function verificaVorbele(vorbe, mesajeleOmului) {
  const t = String(vorbe == null ? '' : vorbe);
  const parti = [...t.matchAll(CITATE)].map((m) => m[1] || m[2]);
  const deVerificat = parti.length ? parti : [t];
  const scrise = (mesajeleOmului || [])
    .map((m) => (typeof m === 'string' ? m : m && m.rol === 'om' ? m.text : null))
    .filter((m) => typeof m === 'string').map((m) => norm(faraTextAdus(curat(m))));
  const lipsa = [];
  let motiv = null;
  for (const p of deVerificat) {
    const n = norm(p);
    if (n.length < MIN_CITAT) { lipsa.push(p); motiv = motiv || `citatul „${p}” e prea scurt ca să dovedească ceva (cel puțin ${MIN_CITAT} litere)`; continue; }
    if (!scrise.some((m) => m.includes(n))) { lipsa.push(p); motiv = motiv || `omul nu a scris „${p}” în această conversație`; }
  }
  return { ok: lipsa.length === 0, vorbe: deVerificat, lipsa, motiv };
}

// ---------- Semnul ----------

// Amprenta primelor `n` mesaje: textul lor, nu numele vorbitorului (semnătura se poate schimba la o reconversie).
function amprenta(mesaje, n = mesaje.length) {
  const h = crypto.createHash('sha256');
  for (const m of mesaje.slice(0, n)) h.update(`${m.rol === 'unealta' ? '>' : '*'}${m.text}\u0000`);
  return h.digest('hex').slice(0, 16);
}

// `fisier`: semnul locului (implicit) sau, în locul personal, semnul pe conversațiile omului dintr-o organizație.
function citesteSemn(loc, fisier = caleSemn()) {
  try {
    const s = JSON.parse(fs.readFileSync(path.join(loc, fisier), 'utf8'));
    return { conversatii: s && typeof s.conversatii === 'object' && s.conversatii ? s.conversatii : {} };
  } catch { return { conversatii: {} }; }
}

// O conversație a omului dintr-o organizație, citită de somnul lui: în pachet și în semn are calea
// `organizatii/<org>/memorie/conversatii/…`; semnul ei stă în locul personal, într-un fișier al organizației, cu calea
// din organizație (memoria organizației §3: „cu un semn pe organizație ținut în locul personal”).
const DIN_ORGANIZATIE = /^organizatii\/([a-z0-9][a-z0-9-]{0,63})\/(memorie\/conversatii\/.+)$/;

// Mută semnul pentru bucățile unui lot așezat: { cale, de, pana, amprenta }. O bucată se pune doar peste semnul din
// care a fost făcută (`de` e numărul de acolo; 0 la o conversație nouă sau reluată), deci o a doua chemare cu același
// lot nu schimbă nimic, iar o bucată a cărei bucată dinainte n-a fost așezată nu sare peste ea. Bucățile conversațiilor
// dintr-o organizație merg în semnul organizației lor. → { mutate, sarite }
function scrieSemn(loc, bucati) {
  const grupe = new Map();
  for (const b of bucati || []) {
    const m = DIN_ORGANIZATIE.exec(b.cale);
    const fisier = m ? (cale.semnSomnOrganizatiei ? cale.semnSomnOrganizatiei(m[1]) : `memorie/somn/organizatii/${m[1]}.json`) : caleSemn();
    if (!grupe.has(fisier)) grupe.set(fisier, []);
    grupe.get(fisier).push({ b, cheie: m ? m[2] : b.cale });
  }
  const mutate = [];
  const sarite = [];
  for (const [fisier, lista] of grupe) {
    const semn = citesteSemn(loc, fisier);
    let schimbat = false;
    for (const { b, cheie } of lista) {
      const acum = semn.conversatii[cheie];
      const aceeasi = acum && acum.mesaje === b.pana && acum.amprenta === b.amprenta;
      if (aceeasi) continue;
      if (b.de !== 0 && !(acum && acum.mesaje === b.de)) { sarite.push(b.cale); continue; }
      semn.conversatii[cheie] = { mesaje: b.pana, amprenta: b.amprenta };
      mutate.push(b.cale);
      schimbat = true;
    }
    if (schimbat) {
      const ordonat = Object.fromEntries(Object.keys(semn.conversatii).sort().map((k) => [k, semn.conversatii[k]]));
      const p = path.join(loc, fisier);
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, `${JSON.stringify({ conversatii: ordonat }, null, 2)}\n`);
    }
  }
  return { mutate, sarite };
}

// ---------- Ce e nou ----------

function listaConversatii(loc) {
  const radacina = path.join(loc, caleConversatii());
  const r = [];
  const umbla = (d) => {
    let intrari;
    try { intrari = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const x of intrari) {
      const p = path.join(d, x.name);
      if (x.isDirectory()) umbla(p);
      else if (x.isFile() && x.name.endsWith('.md')) r.push(path.relative(loc, p).split(path.sep).join('/'));
    }
  };
  umbla(radacina);
  return r.sort();
}

function membrii(loc) {
  try { return require('./yaml').parseaza(fs.readFileSync(path.join(loc, 'membri.yaml'), 'utf8')).membri || []; } catch { return []; }
}

// Conversațiile locului, fiecare cu partea nouă față de semn: { cale, antet, titlu, fel, mesaje, de, nou, reluata }.
// O conversație continuată (același prefix) dă doar mesajele de după semn; una cu prefixul schimbat se reia întreagă.
// `filtru(md)`: doar conversațiile al căror text trece (omul din antet, la conversațiile dintr-o organizație).
function ceENou(loc, { semn = citesteSemn(loc), numeOm = null, filtru = null } = {}) {
  const membri = membrii(loc);
  const r = [];
  for (const rel of listaConversatii(loc)) {
    let md;
    try { md = fs.readFileSync(path.join(loc, rel), 'utf8'); } catch { continue; }
    if (filtru && !filtru(md)) continue;
    const c = desparte(md, { numeOm, membri });
    const s = semn.conversatii[rel];
    const tine = s && Number.isInteger(s.mesaje) && s.mesaje <= c.mesaje.length && amprenta(c.mesaje, s.mesaje) === s.amprenta;
    const de = tine ? s.mesaje : 0;
    r.push({ cale: rel, ...c, de, nou: c.mesaje.slice(de), reluata: Boolean(s) && !tine });
  }
  return r;
}

// ---------- Discuțiile omului din organizațiile lui (memoria organizației §3) ----------

// Omul locului personal: { id, nume }, din `membri.yaml` (primul membru), altfel din `admin_agenti`; sau null.
function omulLocului(personal) {
  const m = membrii(personal).find((x) => x && x.id);
  if (m) return { id: String(m.id), nume: m.nume ? String(m.nume) : String(m.id) };
  const a = require('./structura').dateLoc(personal).admin_agenti;
  return a ? { id: String(a), nume: String(a) } : null;
}

// Organizațiile omului de pe acest calculator, adică clonele de sub `<rădăcină>\organizatii\` în care omul e membru
// (după id sau după nume): [{ id, nume, loc, membru: { id, nume } }]. Doar pentru locul personal al unei rădăcini.
function organizatiileOmului(personal, { om = null, numeOm = null } = {}) {
  const { locPersonal, locurile, dateLoc } = require('./structura');
  if (path.resolve(locPersonal(personal)) !== path.resolve(personal)) return [];
  const eu = om ? { id: String(om), nume: numeOm ? String(numeOm) : null } : omulLocului(personal);
  if (!eu) return [];
  const out = [];
  for (const loc of locurile(personal)) {
    if (path.resolve(loc) === path.resolve(personal) || felulLocului(loc) === 'personal') continue;
    const lista = membrii(loc).filter((x) => x && x.id);
    const m = lista.find((x) => String(x.id) === eu.id) || (eu.nume ? lista.find((x) => x.nume && slug(String(x.nume)) === slug(eu.nume)) : null);
    if (!m) continue;
    const id = path.basename(loc);
    out.push({ id, nume: String(dateLoc(loc).nume || id), loc, membru: { id: String(m.id), nume: m.nume ? String(m.nume) : String(m.id) } });
  }
  return out;
}

// Omul din antetul unei conversații (`om: …`), citit fără să se despartă conversația.
const omulDinAntet = (md) => {
  const cap = /^---\r?\n([\s\S]*?)\r?\n---/.exec(String(md));
  const r = cap && /^om:[ \t]*"?([^"\r\n]*?)"?[ \t]*$/m.exec(cap[1]);
  return r ? r[1].trim() : null;
};

// Conversațiile omului din organizațiile lui de pe acest calculator, cu partea nouă față de semnul organizației din
// locul personal. Doar discuțiile lui cu agenții (`fel: om`, `om:` din antet), nu ale colegilor, nici rulările.
// Calea fiecăreia e `organizatii/<org>/memorie/conversatii/…`, iar `organizatie` îi numește organizația.
function ceENouDinOrganizatii(personal, { om = null, numeOm = null } = {}) {
  const out = [];
  for (const org of organizatiileOmului(personal, { om, numeOm })) {
    const semn = citesteSemn(personal, cale.semnSomnOrganizatiei(org.id));
    const filtru = (md) => omulDinAntet(md) === org.membru.id;
    for (const c of ceENou(org.loc, { semn, numeOm: org.membru.nume, filtru })) {
      if (c.fel !== 'om') continue;
      out.push({ ...c, cale: `organizatii/${org.id}/${c.cale}`, organizatie: { id: org.id, nume: org.nume, loc: org.loc } });
    }
  }
  return out;
}

// Conversațiile somnului unui loc: ale locului și, în locul personal, ale omului din organizațiile lui.
function conversatiileSomnului(loc, { semn, numeOm = null } = {}) {
  const ale = ceENou(loc, { semn, numeOm });
  if (felulLocului(loc) !== 'personal') return ale;
  const eu = omulLocului(loc);
  return eu ? [...ale, ...ceENouDinOrganizatii(loc, { om: eu.id, numeOm: numeOm || eu.nume })] : ale;
}

// ---------- Pachetul ----------

// Al cui e conversația: responsabilul (id, apoi semnătura), la subagent rolul lui; în locul personal, una fără
// responsabil e a asistentului; într-o organizație rămâne a nimănui (doar pentru căutare).
function alCui(loc, c, { personal, esteRol, dupaSemnatura }) {
  // discuția omului dintr-o organizație, citită de somnul lui: a asistentului, care culege doar ce ține de om
  if (c.organizatie) return ASISTENT;
  const a = c.antet;
  let id = null;
  if (c.fel === 'subagent') id = esteRol(a.agent) ? a.agent : null;
  else if (a.responsabil_id && esteRol(a.responsabil_id)) id = a.responsabil_id;
  else if (a.responsabil) id = dupaSemnatura(a.responsabil);
  return id || (personal ? ASISTENT : null);
}

// Numele uneltei în pachet: id-ul unui conector fără nume (`mcp__<uuid>__…`) nu-i spune nimic modelului.
const numeUnealta = (n) => String(n).replace(/^mcp__[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}__/, 'mcp__');

// Căile scurtate în pachet (raportul 80: modelul a luat numele omului din `C:\Users\<cont>\…`): cele de sub loc,
// relative la loc; cele de sub folderul de acasă al contului, `~\…`. O cale se recunoaște cu `\` sau `/` (și dublați),
// fără să conteze majusculele, iar discul și ca `/c/…` (Git Bash).
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function tiparCale(abs) {
  const parti = path.resolve(abs).split(/[\\/]+/).filter(Boolean);
  if (!parti.length) return null;
  const disc = /^([A-Za-z]):$/.exec(parti[0]);
  const cap = disc ? `(?:${disc[1]}:|/${disc[1]})` : `/${escRe(parti[0])}`;
  return new RegExp(`${cap}${parti.slice(1).map((x) => `[\\\\/]+${escRe(x)}`).join('')}(?:([\\\\/]+)|(?![^\\s"'\`),;]))`, 'gi');
}
function scurtatorCai(loc, acasa) {
  const l = loc ? tiparCale(loc) : null;
  const a = acasa ? tiparCale(acasa) : null;
  return (t) => {
    let s = String(t);
    if (l) s = s.replace(l, (_, sep) => (sep ? '' : '.'));
    if (a) s = s.replace(a, (_, sep) => (sep ? `~${sep[0]}` : '~'));
    return s;
  };
}

// Rândurile de pachet ale unui mesaj: ce a spus omul, ce a răspuns agentul, unealta cu ținta ei. Restul nu intră.
// Căile din răspunsurile agentului și din ținta uneltelor se scurtează (`scurt`); mesajele omului rămân întocmai.
function randPachet(m, scurt = (x) => x) {
  if (m.rol === 'om') return `**Omul** (${m.ora}): ${m.text}`;
  if (m.rol === 'agent') return `**Asistentul** (${m.ora}): ${scurt(m.text)}`;
  if (m.rol === 'unealta') return `> ${numeUnealta(m.unealta)}${m.tinta ? `: ${scurt(m.tinta)}` : ''}`;
  return null;
}

// Ce i s-a cerut unei rulări sau muncii delegate (textul programului, cererea sesiunii): intră doar începutul, ca
// modelul să știe ce s-a cerut, marcat ca text al programului; nu e niciodată vorba omului (`verificaVorbele` ia doar
// mesajele cu `rol: om`).
const MAX_CERERE = 300;
const randCerere = (m) => `**Cererea programului, nu a omului** (${m.ora}): ${m.text.length > MAX_CERERE ? `${m.text.slice(0, MAX_CERERE).replace(/\s+\S*$/, '')}…` : m.text}`;

// Rândurile noi ale unei conversații, cu indexul mesajului; aceeași unealtă pe aceeași țintă (sau, fără țintă, doar cu
// numele), de mai multe ori la rând, devine un singur rând cu `×N` (o căutare în emailuri repetată nu umple lotul).
// Tăietura cade doar înaintea unui rând.
function randuriNoi(c, scurt) {
  const r = [];
  const cuCerere = c.fel === 'rulare' || c.fel === 'subagent';
  const prima = cuCerere ? c.mesaje.findIndex((m) => m.rol === 'program' || m.rol === 'sesiune') : -1;
  c.nou.forEach((m, k) => {
    if (prima >= 0 && c.de + k === prima) { r.push({ index: c.de + k, rand: randCerere(m), unealta: null, ori: 1, cerere: true }); return; }
    const rand = randPachet(m, scurt);
    const ultim = r[r.length - 1];
    if (rand && m.rol === 'unealta' && ultim && ultim.unealta === rand) {
      ultim.ori += 1;
      ultim.rand = `${rand} ×${ultim.ori}`;
      return;
    }
    r.push({ index: c.de + k, rand, unealta: m.rol === 'unealta' ? rand : null, ori: 1 });
  });
  return r;
}

const ziua = (c) => String(c.antet.inceput || '').slice(0, 10) || (/\/(\d{4}-\d{2}-\d{2})-/.exec(c.cale) || [])[1] || '';
// `extra`: ce mai spune capul, într-o organizație: omul conversației și „fără notă” la o discuție care n-are notă.
const capConversatie = (c, de, extra = '') => `## ${c.titlu || 'Fără titlu'}\nconversația: ${c.cale} · ${c.fel} · ${ziua(c)}${extra}${de ? ` · continuare, de la mesajul ${de + 1}` : ''}\n`;

// Conversațiile care au notă (memoria organizației §11): cele numite la `conversatia:` în antetul unei note din
// `memorie/sesiuni/`, ca valoare sau ca listă.
function conversatiiCuNota(loc) {
  const dir = path.join(loc, cale.sesiuni());
  const out = new Set();
  let fis = [];
  try { fis = fs.readdirSync(dir).filter((f) => f.endsWith('.md')); } catch { return out; }
  for (const f of fis) {
    let t;
    try { t = fs.readFileSync(path.join(dir, f), 'utf8'); } catch { continue; }
    const cap = /^---\r?\n([\s\S]*?)\r?\n---/.exec(t);
    const r = cap && /^conversatia:[ \t]*(.+)$/m.exec(cap[1]);
    if (!r) continue;
    const v = r[1].trim();
    for (const x of (v.startsWith('[') ? v.replace(/^\[|\]$/g, '').split(',') : [v])) { const c = x.trim().replace(/^["']|["']$/g, ''); if (c) out.add(c); }
  }
  return out;
}

// Omul unei conversații, într-o organizație: id-ul din antet și numele din `membri.yaml` al locului.
function omulConversatiei(c, membri) {
  const id = String((c.antet && c.antet.om) || '').trim();
  if (!id) return null;
  const m = membri.find((x) => x && String(x.id) === id);
  return { id, nume: m && m.nume ? String(m.nume) : id };
}

// Pachetele somnului: conversațiile de după semn, grupate pe agent, cele mai vechi întâi, în loturi de cel mult
// `limita` caractere; o conversație mai mare decât un lot se taie la granița unui mesaj. Bătăile ceasului nu intră;
// rulările și subagenții intră cu răspunsurile agentului și uneltele. Fiecare lot are bucățile lui, pentru `scrieSemn`.
// Într-o organizație, discuțiile fără agent fac lotul organizației (`agent: null`; memoria organizației §5), iar capul
// fiecărei conversații îi numește omul și spune dacă e o discuție fără notă.
// → { loturi: [{ agent, text, caractere, bucati }], doarSemn, ramase, numarate }
function pachet(loc, { limita = LIMITA_LOT, maxLoturi = Infinity, semn, numeOm = null, conversatii = null, acasa = os.homedir() } = {}) {
  const personal = felulLocului(loc) === 'personal';
  const membri = personal ? [] : membrii(loc);
  const cuNota = personal ? null : conversatiiCuNota(loc);
  const extra = (c) => {
    if (c.organizatie) return ` · din organizația „${c.organizatie.nume}” (${c.organizatie.id})`;
    if (personal) return '';
    const om = omulConversatiei(c, membri);
    return `${om ? ` · omul: ${om.nume}` : ''}${c.fel === 'om' && !cuNota.has(c.cale) ? ' · fără notă' : ''}`;
  };
  const scurt = scurtatorCai(loc, acasa);
  // la o conversație dintr-o organizație, căile se scurtează față de locul ei
  const scurtOrg = new Map();
  const scurtPentru = (c) => {
    if (!c.organizatie) return scurt;
    if (!scurtOrg.has(c.organizatie.id)) scurtOrg.set(c.organizatie.id, scurtatorCai(c.organizatie.loc, acasa));
    return scurtOrg.get(c.organizatie.id);
  };
  const esteRol = (id) => Boolean(id) && /^[\w-]{1,64}$/.test(id) && fs.existsSync(path.join(loc, cale.fisa(id)));
  let chemabile = null;
  const dupaSemnatura = (s) => {
    if (!chemabile) { try { chemabile = roluriChemabile(loc).filter((r) => esteRol(r.id)); } catch { chemabile = []; } }
    const D = require('./asistentul-de-sistem');
    // conversațiile de dinainte de 30 dec. au asistentul de sistem semnat „Yobi”
    const r = chemabile.find((x) => x.semnatura === s) || (s === D.PERSONAJ_VECHI && chemabile.find((x) => D.eDeSistem(x.id)));
    return r ? r.id : null;
  };
  const toate = conversatii || conversatiileSomnului(loc, { semn, numeOm });
  const numarate = { conversatii: toate.length, feluri: {}, nimicNou: 0, ceas: 0, faraAgent: 0, intra: 0 };
  const peAgent = new Map();
  const doarSemn = [];
  for (const c of toate) {
    numarate.feluri[c.fel] = (numarate.feluri[c.fel] || 0) + 1;
    if (c.fel === 'ceas') { numarate.ceas += 1; continue; }
    if (!c.nou.length) { numarate.nimicNou += 1; continue; }
    const agent = alCui(loc, c, { personal, esteRol, dupaSemnatura });
    if (!agent) numarate.faraAgent += 1;
    const randuri = randuriNoi(c, scurtPentru(c));
    if (!randuri.some((x) => x.rand && !x.cerere)) { doarSemn.push({ cale: c.cale, de: c.de, pana: c.mesaje.length, amprenta: amprenta(c.mesaje) }); continue; }
    numarate.intra += 1;
    if (!peAgent.has(agent)) peAgent.set(agent, []);
    peAgent.get(agent).push({ c, randuri });
  }

  const loturi = [];
  for (const [agent, lista] of peAgent) {
    lista.sort((x, y) => String(x.c.antet.inceput || ziua(x.c)).localeCompare(String(y.c.antet.inceput || ziua(y.c))) || x.c.cale.localeCompare(y.c.cale));
    let lot = null;
    const lotNou = (cand) => { lot = { agent, text: '', caractere: 0, bucati: [], cand }; loturi.push(lot); };
    for (const { c, randuri } of lista) {
      const cand = String(c.antet.inceput || ziua(c));
      const x = extra(c);
      const marime = capConversatie(c, c.de, x).length + randuri.reduce((s, y) => s + (y.rand ? y.rand.length + 2 : 0), 0) + 1;
      if (!lot || (lot.caractere && lot.caractere + marime > limita)) lotNou(cand);
      let de = c.de;
      let bucata = capConversatie(c, de, x);
      for (const { index, rand } of randuri) {
        const adaos = rand ? `${rand}\n\n` : '';
        // conversația nu mai încape: se taie aici, la granița mesajului, și merge mai departe în lotul următor
        if (adaos && lot.caractere + bucata.length + adaos.length + 1 > limita && bucata.length > capConversatie(c, de, x).length) {
          lot.text += `${bucata}\n`; lot.caractere = lot.text.length;
          lot.bucati.push({ cale: c.cale, de, pana: index, amprenta: amprenta(c.mesaje, index) });
          lotNou(cand);
          de = index;
          bucata = capConversatie(c, de, x);
        }
        bucata += adaos;
      }
      lot.text += `${bucata}\n`; lot.caractere = lot.text.length;
      lot.bucati.push({ cale: c.cale, de, pana: c.mesaje.length, amprenta: amprenta(c.mesaje) });
    }
  }
  loturi.sort((x, y) => x.cand.localeCompare(y.cand));
  const alese = loturi.slice(0, maxLoturi).map(({ cand, ...l }) => l);
  return { loturi: alese, doarSemn, ramase: loturi.length - alese.length, numarate };
}

module.exports = {
  desparte, tintaUnealtei, mesajeleOmului, verificaVorbele, faraTextAdus, amprenta, citesteSemn, scrieSemn, listaConversatii, ceENou, pachet, scurtatorCai,
  conversatiiCuNota, omulConversatiei, membrii, omulLocului, organizatiileOmului, ceENouDinOrganizatii, conversatiileSomnului, LIMITA_LOT,
};
