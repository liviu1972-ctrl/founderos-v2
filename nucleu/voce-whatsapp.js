'use strict';
// Onboardingul de WhatsApp (E): ce grupuri are omul, cum le folosește (unde scrie des, unde mai mult citește, unde e
// tăcere), cu cine vorbește cel mai des și vocea lui de pe WhatsApp (registrul informal), pe lângă cea din emailuri.
//
// Citește arhiva locală a conectorului WhatsApp (SQLite, `server/arhiva.js` al pachetului; calea o dă `server/locuri.js`
// al copiei instalate în locul personal, altfel al celei din program), doar în citire: baza se deschide `readOnly`,
// iar pachetul conectorului nu se schimbă. Ce oferă arhiva și se folosește: tabelele `conversatii` (nume, grup),
// `mesaje` (ts, eu, text, redirectionat, sters) și `contacte` (numele din agendă).
//
//   inventar(personal)          doar din metadate, fără niciun text: de când e arhiva, grupurile cu felul lor,
//                               conversațiile în doi cele mai dese, orele la care scrie omul; cifrele, în `cifre.yaml`
//   importa(personal, { fara }) doar mesajele OMULUI (`eu = 1`), curățate ca în v1, în `.founderos/voce/whatsapp.md`
//                               (local, în afara Git, șters cu `voce.js sterge`), măsurate cu stilometria; ce a scos omul
//                               (grupuri sau persoane, pe nume) nu intră deloc, nici în cifre
//
// Din v1 (`tools/whatsapp-autor.js`, testul „WhatsApp: doar mesajele autorului…”): doar mesajele autorului; mesajele
// redirecționate ies întregi; citatele (rândurile „>”), mențiunile (@…) și marcajele de fișiere ies din text; mesajele
// fără text scris de om (fișiere, șterse, notificări) nu intră. Ce s-a schimbat: sursa e arhiva conectorului, nu un
// export Markdown; „autorul” e coloana `eu`, nu o etichetă din export; corpusul e un singur fișier, nu un fișier pe zi.
//
// Pragurile felului unui grup, pe ultimele 90 de zile (hotărâte la construire, raportul 47a):
//   „tăcut”: sub 10 mesaje în grup; „scrii des”: cel puțin 10 mesaje ale omului și cel puțin 10% din mesajele grupului;
//   altfel „mai mult citești”.

const fs = require('fs');
const path = require('path');
const cifre = require('./cifre');
const stilometrie = require('./stilometrie');
const { curataPentruImport } = require('./invizibile');
const VO = require('./voce-oameni');
const { ascundeConturi } = require('./conturi');
const { ziLocala } = require('./structura');

const ZILE = 90;
const PRAG_TACUT = 10;
const PRAG_SCRII_MESAJE = 10;
const PRAG_SCRII_PARTE = 0.1;
const MAX_GRUPURI = 60;
const MAX_CONVERSATII = 10;
const PRAGURI = { zile: ZILE, tacut_sub: PRAG_TACUT, scrii_des_mesaje: PRAG_SCRII_MESAJE, scrii_des_procent: PRAG_SCRII_PARTE * 100 };
// Notificările de sistem din arhivă (coloana `tip`, cum o dă WhatsApp Web) nu sunt mesaje: cine intră sau iese din grup
// (`gp2`), apelurile, cheile de criptare, mesajele fixate, cele retrase. Conectorul le marchează `eu = 1` când e vorba
// de om, deci numărate ar face din omul care doar citește unul care „scrie des” (observația din 30 nov., la Liviu:
// Părinți CMDP, 89 de mesaje „ale tale”, toate `gp2`). Inventarul le lasă afară; importul le lasă oricum, fiindcă n-au text.
const TIPURI_SISTEM = ['gp2', 'call_log', 'e2e_notification', 'notification', 'notification_template', 'broadcast_notification',
  'newsletter_notification', 'pinned_message', 'revoked', 'protocol', 'ciphertext', 'debug'];
const DOAR_MESAJE = `sters = 0 AND (tip IS NULL OR tip NOT IN (${TIPURI_SISTEM.map((t) => `'${t}'`).join(', ')}))`;

// ---------- Arhiva ----------

function locuri(personal) {
  const instalat = path.join(personal, 'conectori', 'whatsapp', 'server', 'locuri.js');
  return require(fs.existsSync(instalat) ? instalat : path.join(__dirname, '..', 'sabloane', 'conectori', 'whatsapp', 'server', 'locuri.js'));
}

function fisierArhiva(personal, env = process.env) {
  const L = locuri(personal);
  return path.join(L.aleOmului(L.CONT, env).arhiva, 'whatsapp.db');
}

function deschide(fisier) {
  if (!fs.existsSync(fisier)) throw new Error(`Nu găsesc arhiva WhatsApp (${fisier}). WhatsApp e legat pe acest calculator? Îl leagă adminul cu conector.js instaleaza whatsapp, apoi omul scanează codul.`);
  const { DatabaseSync } = require('node:sqlite');
  return new DatabaseSync(fisier, { readOnly: true });
}

const faraDiacritice = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[şș]/g, 's').replace(/[ţț]/g, 't').toLowerCase().replace(/\s+/g, ' ').replace(/\s*,\s*/g, ',').trim();
// Un nume de afișat: niciodată un număr de telefon sau un id (`…@c.us`).
function numeAfisat(...variante) {
  for (const v of variante) {
    const s = String(v || '').trim();
    if (s && !/@/.test(s) && !/^[+\d\s().-]{6,}$/.test(s)) return s.slice(0, 80);
  }
  return null;
}

// Conversațiile arhivei: id → { id, nume (de afișat, poate fi null), grup }.
function conversatiile(db) {
  const agenda = new Map();
  try { for (const c of db.prepare('SELECT id, nume, push FROM contacte').all()) agenda.set(c.id, c); } catch { /* arhivă fără contacte */ }
  const r = new Map();
  for (const c of db.prepare('SELECT id, nume, grup FROM conversatii').all()) {
    const k = agenda.get(c.id) || {};
    const grup = Boolean(c.grup) || /@g\.us$/.test(c.id);
    r.set(c.id, { id: c.id, nume: grup ? numeAfisat(c.nume) : numeAfisat(k.nume, c.nume, k.push), grup });
  }
  return r;
}
const conversatia = (conv, id) => conv.get(id) || { id, nume: null, grup: /@g\.us$/.test(id) };

const zi = (ts) => (ts ? ziLocala(new Date(ts * 1000)) : null);

// ---------- Inventarul (doar metadate) ----------

function felul(g) {
  if (g.mesaje_90 < PRAG_TACUT) return 'tacut';
  if (g.ale_tale_90 >= PRAG_SCRII_MESAJE && g.ale_tale_90 / g.mesaje_90 >= PRAG_SCRII_PARTE) return 'scrii-des';
  return 'citesti';
}

function inventarDin(db, { acum = new Date(), fara = [] } = {}) {
  const prag = Math.floor(acum.getTime() / 1000) - ZILE * 86400;
  const conv = conversatiile(db);
  const scoase = new Set(potrivite(conv, fara));
  // ce a scos omul rămâne doar ca nume, cu felul: panoul le arată stinse („nu o citesc”), fără nicio cifră
  const scoaseNume = [...scoase].map((id) => conversatia(conv, id)).map((c) => ({ nume: c.nume || 'fără nume', fel: c.grup ? 'grup' : 'in-doi' }));
  const pe = db.prepare(`SELECT conversatie, COUNT(*) n, SUM(eu) eu, MAX(ts) ultima,
    SUM(CASE WHEN ts >= ? THEN 1 ELSE 0 END) n90, SUM(CASE WHEN ts >= ? AND eu = 1 THEN 1 ELSE 0 END) eu90
    FROM mesaje WHERE ${DOAR_MESAJE} GROUP BY conversatie`).all(prag, prag).filter((x) => !scoase.has(x.conversatie));
  const grupuri = [];
  const doi = [];
  for (const x of pe) {
    const c = conversatia(conv, x.conversatie);
    const rand = { nume: c.nume, mesaje: x.n, ale_tale: x.eu || 0, mesaje_90: x.n90 || 0, ale_tale_90: x.eu90 || 0, ultima: zi(x.ultima) };
    // „tăcut de N luni”: lunile întregi de la ultimul mesaj, doar la cele tăcute
    if (c.grup) grupuri.push({ ...rand, fel: felul(rand), tacut_de_luni: felul(rand) === 'tacut' && x.ultima ? Math.floor((acum.getTime() / 1000 - x.ultima) / (30.44 * 86400)) : null });
    else doi.push({ nume: c.nume, mesaje: x.n, ale_tale: x.eu || 0, mesaje_90: x.n90 || 0, ultima: zi(x.ultima) });
  }
  const dupa = (a, b) => b.mesaje_90 - a.mesaje_90 || b.mesaje - a.mesaje || String(a.nume || '').localeCompare(String(b.nume || ''));
  grupuri.sort(dupa);
  doi.sort(dupa);
  const ore = Array(24).fill(0);
  let aleTale = 0;
  let mesaje = 0;
  let primul = null;
  for (const m of db.prepare(`SELECT conversatie, ts, eu FROM mesaje WHERE ${DOAR_MESAJE}`).all()) {
    if (scoase.has(m.conversatie)) continue;
    mesaje += 1;
    if (primul === null || m.ts < primul) primul = m.ts;
    if (m.eu) { aleTale += 1; ore[new Date(m.ts * 1000).getHours()] += 1; }
  }
  return {
    la: ziLocala(acum), de_la: zi(primul), conversatii_total: pe.length, grupuri_total: grupuri.length, mesaje, ale_tale: aleTale,
    grupuri: grupuri.slice(0, MAX_GRUPURI), conversatii: doi.slice(0, MAX_CONVERSATII).map(({ mesaje_90: _, ...x }) => x),
    ore: aleTale ? ore : null, praguri: PRAGURI, scoase: scoaseNume,
  };
}

// Ce a scos omul la o citire de dinainte (numele, în cifre): rămâne scos și la inventarul și la importul următor.
const scoaseDeja = (personal) => lista((cifre.citeste(personal).whatsapp || {}).scoase).map((x) => x && x.nume).filter((n) => n && n !== 'fără nume');
function lista(v) { return Array.isArray(v) ? v : []; }

function inventar(personal, { fisier = fisierArhiva(personal), acum = new Date() } = {}) {
  const db = deschide(fisier);
  try {
    const r = inventarDin(db, { acum, fara: scoaseDeja(personal) });
    cifre.scrie(personal, { whatsapp: r });
    return r;
  } finally { db.close(); }
}

// ---------- Ce a scos omul ----------

// Numele date de om („Atelier Nord, echipa,Andrei”), despărțite la virgulă; o virgulă care face parte dintr-un nume
// de conversație se recunoaște, cel mai lung nume întâi. Întoarce id-urile conversațiilor potrivite.
function potrivite(conv, fara) {
  return desparte(conv, fara).gasite;
}
function desparte(conv, fara) {
  const bucati = (Array.isArray(fara) ? fara : [fara]).flatMap((x) => String(x || '').split(',')).map((x) => x.trim());
  const dupaNume = new Map();
  for (const c of conv.values()) {
    for (const n of [c.nume, c.id]) if (n) { const k = faraDiacritice(n); if (!dupaNume.has(k)) dupaNume.set(k, []); dupaNume.get(k).push(c.id); }
  }
  const gasite = [];
  const negasite = [];
  for (let i = 0; i < bucati.length; i++) {
    if (!bucati[i]) continue;
    let j = bucati.length - 1;
    for (; j >= i; j--) if (dupaNume.has(faraDiacritice(bucati.slice(i, j + 1).join(',')))) break;
    if (j >= i) { gasite.push(...dupaNume.get(faraDiacritice(bucati.slice(i, j + 1).join(',')))); i = j; } else negasite.push(bucati[i]);
  }
  return { gasite: [...new Set(gasite)], negasite };
}

// ---------- Importul mesajelor omului ----------

// Din v1: mesajele fără text scris de om; marcajele de fișiere; textul altora dintr-un mesaj al omului.
const FARA_TEXT = /^(<?(media|image|video|audio|sticker|gif|document|photo|file)\b.*omitted>?|this message was deleted|you deleted this message|mesaj șters|null|‎?<attached:.*>)$/i;
const REDIRECTIONAT = /\[(redirec[tţț]ionat|forwarded)\]/i;
const MARCAJ = /\[(imagine|image|clip video|video|gif|audio|document|sticker|fotografie|photo)\]\s*:?/gi;
function curata(text) {
  return String(text || '').split('\n').filter((l) => !/^\s*>/.test(l)).join('\n')
    .replace(MARCAJ, ' ').replace(/^\s*(imagine|image|video|clip video):\s*/gim, '').replace(/@[\p{L}\p{N}_.-]+/gu, ' ')
    .replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim();
}

function mesajeleOmului(db, { fara = [] } = {}) {
  const conv = conversatiile(db);
  const { gasite, negasite } = desparte(conv, fara);
  const scoase = new Set(gasite);
  const lista = [];
  for (const m of db.prepare('SELECT conversatie, ts, text FROM mesaje WHERE eu = 1 AND sters = 0 AND redirectionat = 0 ORDER BY ts').all()) {
    if (scoase.has(m.conversatie) || REDIRECTIONAT.test(m.text || '')) continue;
    const text = curata(m.text);
    if (!/\p{L}/u.test(text) || FARA_TEXT.test(text)) continue;
    const c = conversatia(conv, m.conversatie);
    lista.push({ conversatie: m.conversatie, nume: c.nume, grup: c.grup, ts: m.ts, text });
  }
  return { lista, scoase: gasite.map((id) => conversatia(conv, id).nume || 'fără nume'), negasite };
}

function importa(personal, { fara: dati = [], fisier = fisierArhiva(personal), acum = new Date() } = {}) {
  const fara = [...scoaseDeja(personal), ...(Array.isArray(dati) ? dati : [dati])];
  const db = deschide(fisier);
  let r;
  let inv;
  try {
    r = mesajeleOmului(db, { fara });
    inv = inventarDin(db, { acum, fara });
  } finally { db.close(); }
  const V = require('./voce');
  const v = V.pregatesteDirVoce(personal);
  // Caracterele invizibile (din v1): mesajele și numele conversațiilor ajung la asistent marcate, nu decodate, iar
  // locul se spune omului; arhiva rămâne neatinsă. Numerele de cont și de card devin „[cont]” (`nucleu/conturi.js`).
  const invizibile = [];
  let conturi = 0;
  for (const m of r.lista) {
    const c = ascundeConturi(m.text);
    m.text = c.text;
    conturi += c.inlocuite;
    const n = curataPentruImport(m.nume || '', 'numele conversației');
    const t = curataPentruImport(m.text, 'mesajul');
    for (const x of [n, t].filter((y) => y.semnal)) invizibile.push({ conversatie: n.text || 'fără nume', zi: zi(m.ts), unde: x.semnal.unde, rezumat: x.semnal.rezumat });
    if (n.semnal) m.nume = n.text;
    if (t.semnal) m.text = t.text;
  }
  const pe = new Map();
  for (const m of r.lista) {
    const k = m.conversatie;
    if (!pe.has(k)) pe.set(k, { nume: m.nume || 'fără nume', grup: m.grup, zile: new Map() });
    const z = zi(m.ts);
    if (!pe.get(k).zile.has(z)) pe.get(k).zile.set(z, []);
    pe.get(k).zile.get(z).push(m.text);
  }
  const blocuri = [...pe.values()].map((c) => `## ${c.nume} · ${c.grup ? 'grup' : 'în doi'}\n\n${[...c.zile.entries()].map(([z, t]) => `### ${z}\n\n${t.join('\n\n')}\n`).join('\n')}`);
  const fCorpus = path.join(v, 'whatsapp.md');
  fs.writeFileSync(fCorpus, `# Mesajele tale de pe WhatsApp (local, se șterge după test)\n\nDoar ce ai scris tu, necorectat; fără mesajele altora, fără citate și fără ce ai redirecționat.${r.scoase.length ? ` Nu se citesc: ${r.scoase.length}.` : ''}\n\n${blocuri.join('\n')}`);
  const m = stilometrie.masoara(r.lista.map((x) => ({ text: x.text, sursa: 'whatsapp', ora: new Date(x.ts * 1000).getHours(), grup: x.conversatie, categorie: x.grup ? 'grupuri' : 'în doi' })), { nume: require('./voce').numeleOmului(personal) });
  const azi = ziLocala(acum);
  cifre.scrie(personal, { whatsapp: { ...inv, importat: { la: azi, mesaje: r.lista.length, conversatii: pe.size, scoase: r.scoase.length }, voce: m ? { la: azi, ...m } : null } }, { inlocuieste: ['whatsapp.voce'] });
  // Vocea pe oameni (`nucleu/voce-oameni.js`): pentru oamenii aleși la inventar, zilele de mesaje ale omului din
  // conversația în doi cu fiecare (un text pe zi), apoi măsurarea pe om, cu emailurile citite deja.
  let oameni = null;
  const alesi = VO.alesii(personal);
  if (alesi) {
    const texte = new Map();
    for (const o of [...alesi.alesi, ...alesi.rezerve]) {
      const ids = new Set((o.conversatii || []).map((c) => c.id));
      const zile = new Map();
      for (const x of r.lista.filter((y) => ids.has(y.conversatie))) {
        const z = zi(x.ts);
        zile.set(z, [...(zile.get(z) || []), x.text]);
      }
      texte.set(o.nume, [...zile.entries()].map(([data, t]) => ({ data, text: t.join('\n') })));
    }
    VO.scrieTexte(personal, 'whatsapp', texte);
    oameni = VO.masoara(personal);
  }
  return { mesaje: r.lista.length, conversatii: pe.size, scoase: r.scoase, negasite: r.negasite, stilometrie: m, invizibile, conturi, oameni, fisier: fCorpus };
}

module.exports = { inventar, inventarDin, importa, mesajeleOmului, curata, fisierArhiva, deschide, scoaseDeja, felul, PRAGURI, TIPURI_SISTEM };
