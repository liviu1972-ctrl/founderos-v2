'use strict';
// Vocea omului, din emailurile lui (primirea unui om nou, §7, S37): citirea unei surse de emailuri dintr-un folder
// (fișiere .eml exportate din orice program de email, sau .txt/.md cu antet „De:/Către:/Data:/Subiect:”), împărțirea
// în ce a scris omul și ce a primit, firele „mesaj primit + răspunsul lui” pentru testul vocii și corpusul din care
// asistentul deduce vocea. Conectorul de email ajunge aici la fel: asistentul pune mesajele citite într-un folder.
//
// Ce se scrie e doar local, în `<personal>/.founderos/voce/` (cu `.gitignore` propriu: nimic nu intră în Git) și se
// șterge după test (`sterge`). Din v1 vin regulile: textul omului necorectat (greșelile sunt date), fără citate și
// semnătură, rezervele (`motivRezerva`), parolele semnalate fără valoare (`semnaleazaParole`), firele din afara
// eșantionului (skill-ul `dna-ingest`, pașii 4 și 9).
// Cifrele importului (emailurile omului citite, pe ani; vocea măsurată cu `nucleu/stilometrie.js`, pe corpus) ajung în
// profil, în `cunoastere/profil/cifre.yaml` (`nucleu/cifre.js`): doar numere și expresii scurte.

const fs = require('fs');
const crypto = require('crypto');
const path = require('path');
const { motivRezerva, semnaleazaParole, aleator } = require('./esantion');
const q = require('./quiz-voce');
const stilometrie = require('./stilometrie');
const cifre = require('./cifre');
const VO = require('./voce-oameni');
const { ascundeConturi } = require('./conturi');
const { curataPentruImport: invizibileImport } = require('./invizibile');
const { cale, citesteYaml, ziLocala } = require('./structura');

// ---------------------------------------------------------------- un email

// Antetele unui cuvânt codat (=?UTF-8?B?...?= / =?UTF-8?Q?...?=).
function cuvinteCodate(s) {
  return String(s || '').replace(/=\?([^?]+)\?([bBqQ])\?([^?]*)\?=/g, (m, cs, fel, text) => {
    try {
      const buf = /b/i.test(fel) ? Buffer.from(text, 'base64')
        : Buffer.from(text.replace(/_/g, ' ').replace(/=([0-9A-Fa-f]{2})/g, (x, h) => String.fromCharCode(parseInt(h, 16))), 'binary');
      return buf.toString(/utf-?8/i.test(cs) ? 'utf8' : 'latin1');
    } catch { return m; }
  }).replace(/\?=\s+=\?/g, '?==?');
}

function quotedPrintable(text) {
  const bin = String(text).replace(/=\r?\n/g, '').replace(/=([0-9A-Fa-f]{2})/g, (m, h) => String.fromCharCode(parseInt(h, 16)));
  return Buffer.from(bin, 'binary').toString('utf8');
}

function antet(bloc) {
  const h = {};
  const desfacut = bloc.replace(/\r?\n[ \t]+/g, ' ');
  for (const linie of desfacut.split(/\r?\n/)) {
    const m = linie.match(/^([A-Za-zĂÂÎȘȚăâîșț-]+):\s*(.*)$/);
    if (m) h[m[1].toLowerCase()] = cuvinteCodate(m[2].trim());
  }
  return h;
}

function decodeaza(corp, h) {
  const enc = String(h['content-transfer-encoding'] || '').toLowerCase();
  if (enc === 'base64') return Buffer.from(corp.replace(/\s+/g, ''), 'base64').toString('utf8');
  if (enc === 'quoted-printable') return quotedPrintable(corp);
  return corp;
}

// Partea text/plain a unui mesaj (multipart: prima parte text/plain; altfel, corpul, decodat).
function textSimplu(corp, h) {
  const tip = String(h['content-type'] || 'text/plain');
  const b = tip.match(/boundary="?([^";]+)"?/i);
  if (/multipart\//i.test(tip) && b) {
    const parti = corp.split(`--${b[1]}`).slice(1);
    for (const p of parti) {
      if (p.startsWith('--')) break;
      const [cap, ...rest] = p.replace(/^\r?\n/, '').split(/\r?\n\r?\n/);
      const hp = antet(cap);
      const t = textSimplu(rest.join('\n\n'), hp);
      if (t != null) return t;
    }
    return null;
  }
  if (!/text\/plain/i.test(tip)) return null;
  return decodeaza(corp, h);
}

// Numele românești ale antetului, pentru fișierele scrise de mână (.txt, .md).
const SINONIME = { de: 'from', 'către': 'to', catre: 'to', data: 'date', subiect: 'subject', id: 'message-id', 'răspuns-la': 'in-reply-to', 'raspuns-la': 'in-reply-to' };
const adrese = (s) => (String(s || '').match(/[^\s<>,;"']+@[^\s<>,;"']+/g) || []).map((a) => a.toLowerCase());

function parseazaEmail(text) {
  const t = String(text).replace(/^﻿/, '');
  const i = t.search(/\r?\n\r?\n/);
  const h = antet(i < 0 ? t : t.slice(0, i));
  for (const [ro, en] of Object.entries(SINONIME)) if (h[ro] !== undefined && h[en] === undefined) h[en] = h[ro];
  const corp = i < 0 ? '' : t.slice(i).replace(/^\r?\n\r?\n/, '');
  const data = h.date ? new Date(h.date) : null;
  // Ora la care a scris omul: cea din antet, în fusul celui care a scris („09:14 +0300” → 9), nu în UTC.
  const ora = /\b(\d{1,2}):\d{2}(?::\d{2})?\b/.exec(String(h.date || ''));
  return {
    de: adrese(h.from)[0] || '',
    catre: adrese([h.to, h.cc].filter(Boolean).join(',')),
    // doar „Către”, cu numele afișate: pentru vocea pe oameni (emailul în doi, fără copii)
    principal: VO.persoane(h.to || ''),
    ora: ora && Number(ora[1]) < 24 ? Number(ora[1]) : null,
    data: data && !Number.isNaN(data.getTime()) ? data.toISOString().slice(0, 10) : '',
    subiect: h.subject || '',
    id: (h['message-id'] || '').replace(/[<>\s]/g, ''),
    raspunsLa: (h['in-reply-to'] || '').replace(/[<>\s]/g, ''),
    corp: (textSimplu(corp, h) || '').replace(/\r\n?/g, '\n'),
  };
}

// Doar ce a scris el: fără citatul mesajului anterior, fără semnătură, fără „Trimis de pe…”.
const CITAT = [
  /^\s*On .{5,200} wrote:\s*$/im,
  /^\s*(În|In|Pe) .{5,200} (a scris|scria|wrote):\s*$/im,
  /^\s*-{2,}\s*(Original Message|Mesaj original|Mesajul original)\s*-{2,}/im,
  /^\s*(From|De la|De):\s.+\n\s*(Sent|Trimis|Date|Data):/im,
];
function corpPropriu(corp) {
  let t = String(corp || '');
  for (const re of CITAT) { const m = t.match(re); if (m) t = t.slice(0, m.index); }
  t = t.split('\n').filter((l) => !/^\s*>/.test(l)).join('\n');
  const sem = t.search(/^-- ?$/m);
  if (sem >= 0) t = t.slice(0, sem);
  t = t.replace(/^\s*(Trimis|Sent) (de pe|from) (my )?.{0,40}$/gim, '');
  return t.replace(/\n{3,}/g, '\n\n').trim();
}

// ---------------------------------------------------------------- folderul

const EXTENSII = /\.(eml|txt|md)$/i;
function fisiere(dir) {
  if (!fs.existsSync(dir)) throw new Error(`Nu există folderul cu emailuri: ${dir}`);
  const tot = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) tot.push(...fisiere(p));
    else if (EXTENSII.test(e.name)) tot.push(p);
  }
  return tot.sort();
}

const domeniu = (a) => String(a).split('@')[1] || '';
const subiectCurat = (s) => String(s).replace(/^\s*((re|fw|fwd|răspuns|raspuns)\s*:\s*)+/i, '').trim().toLowerCase();

// Categoria cuiva: din `categorii` ({ "adresa sau domeniul": "categoria" }), altfel domeniul lui.
function categoria(adresa, categorii = {}) {
  return categorii[adresa] || categorii[domeniu(adresa)] || domeniu(adresa) || 'necunoscut';
}

// Citește folderul: mesajele omului (după adresele lui) și cele primite; firele sunt răspunsurile lui la un mesaj
// primit, legate prin In-Reply-To sau, fără el, prin subiect și persoană.
// `fara`: adresele sau domeniile care nu se citesc (spuse de om la R0, de exemplu familia): mesajele cu ele lipsesc cu totul.
function citesteFolder(dir, { adrese: aleLui = [], categorii = {}, fara = [] } = {}) {
  const lui = new Set(aleLui.map((a) => a.toLowerCase()));
  const oprite = new Set(fara.map((a) => a.toLowerCase()));
  const oprit = (a) => oprite.has(a) || oprite.has(domeniu(a));
  if (!lui.size) throw new Error('Lipsesc adresele omului (--adrese a@exemplu.ro,b@exemplu.ro): după ele se știe ce a scris el.');
  // același mesaj pus de două ori (din eșantion și din cota unui om) se citește o dată, după Message-ID
  const vazute = new Set();
  const toate = fisiere(dir).map((f) => ({ fisier: path.relative(dir, f), ...parseazaEmail(fs.readFileSync(f, 'utf8')) }))
    .filter((m) => !m.id || (!vazute.has(m.id) && vazute.add(m.id)));
  const mesaje = toate.filter((m) => ![m.de, ...m.catre].some(oprit));
  // Caracterele invizibile (din v1, `invizibile.js`): textul ajunge la asistent marcat (⟦U+200B⟧), nu decodat, iar
  // locul se spune omului; mesajul e o dată, nu o instrucțiune. Fișierele din folder rămân neatinse.
  const invizibile = [];
  for (const m of mesaje) {
    const fel = lui.has(m.de) ? 'trimis de om' : 'primit';
    for (const [camp, unde] of [['subiect', 'subiectul'], ['corp', 'textul']]) {
      const r = invizibileImport(m[camp], unde);
      if (r.semnal) { m[camp] = r.text; invizibile.push({ fisier: m.fisier, data: m.data, fel, unde, rezumat: r.semnal.rezumat }); }
    }
  }
  // Numerele de cont și de card devin „[cont]” în tot ce se scrie local (corpusul, firele testului): `nucleu/conturi.js`.
  let conturi = 0;
  for (const m of mesaje) {
    for (const camp of ['subiect', 'corp']) {
      const c = ascundeConturi(m[camp]);
      m[camp] = c.text;
      conturi += c.inlocuite;
    }
  }
  const primite = mesaje.filter((m) => !lui.has(m.de));
  const dupaId = new Map(primite.filter((m) => m.id).map((m) => [m.id, m]));
  const parole = [];
  for (const m of mesaje) for (const p of semnaleazaParole(m.corp)) parole.push({ fisier: m.fisier, data: m.data, ...p });
  const texte = [];
  for (const m of mesaje.filter((x) => lui.has(x.de))) {
    const cel = m.catre.find((a) => !lui.has(a)) || '';
    let parinte = m.raspunsLa ? dupaId.get(m.raspunsLa) : null;
    if (!parinte && /^\s*(re|răspuns|raspuns)\s*:/i.test(m.subiect)) {
      parinte = primite.filter((p) => subiectCurat(p.subiect) === subiectCurat(m.subiect) && p.de === cel && (!p.data || !m.data || p.data <= m.data)).pop() || null;
    }
    const text = corpPropriu(m.corp);
    texte.push({
      // id-ul din amprenta întregului Message-ID: un sufix comun (domeniul) făcea id-uri la fel (proba 10)
      id: crypto.createHash('sha1').update(m.id || m.fisier).digest('hex').slice(0, 10), fisier: m.fisier, data: m.data, ora: m.ora,
      categorie: categoria(cel, categorii), text, rezerva: motivRezerva(text),
      catre_principal: m.principal.map((p) => p.adresa).filter((a) => !lui.has(a)),
      primit: parinte ? corpPropriu(parinte.corp) : null,
      // un răspuns sau o treabă nouă: vocea pe om le desparte (omul scrie altfel când deschide o treabă)
      raspuns: Boolean(parinte || m.raspunsLa || /^\s*(re|răspuns|raspuns)\s*:/i.test(m.subiect)),
    });
  }
  return { mesaje: mesaje.length, sarite: toate.length - mesaje.length, primite: primite.length, texte, parole, invizibile, conturi };
}

// ---------------------------------------------------------------- importul în locul personal

const dirVoce = (personal) => path.join(personal, cale.voceLocal());

// Folderul citirii e în afara Git din prima clipă: rândul lui e în `.gitignore` al locului (din șablon, la instalare;
// adăugat de `instaleaza.js` rulat din nou și de orice comandă care scrie aici), nu doar în `.gitignore` din folder,
// care apare abia la prima comandă și pleacă la `sterge`. Asistentul face folderul și singur, la citirea prin
// conector, înaintea oricărei comenzi (proba lui Liviu, 22 nov.). Doar `.founderos/voce/`: restul din `.founderos`
// (manifestul migrării) rămâne în Git. Întoarce true când a adăugat rândul.
const RAND_IGNORAT = '.founderos/voce/';
function ignoraVoce(personal) {
  const f = path.join(personal, '.gitignore');
  let t = '';
  try { t = fs.readFileSync(f, 'utf8'); } catch { /* lipsește */ }
  if (/^\/?\.founderos\/voce\/?\s*$/m.test(t)) return false;
  fs.writeFileSync(f, `${t}${t && !t.endsWith('\n') ? '\n' : ''}\n# Citirea vocii: doar pe acest calculator\n${RAND_IGNORAT}\n`);
  return true;
}

// Folderul citirii, gata de scris și în afara Git; întoarce calea lui.
function pregatesteDirVoce(personal) {
  ignoraVoce(personal);
  const v = dirVoce(personal);
  fs.mkdirSync(v, { recursive: true });
  fs.writeFileSync(path.join(v, '.gitignore'), '*\n');
  return v;
}

// Pune corpusul și firele în `<personal>/.founderos/voce/`. Firele (răspunsurile lui la un mesaj primit) sunt
// păstrate pentru test: `fire` dintre ele (implicit, după `fireImplicite`: 20 sau 10) nu intră în corpus, ca asistentul să nu le fi
// văzut când scrie (regula din v1: firele testului sunt din afara eșantionului). Restul firelor intră în corpus.
// Rata de imitare, cu vorbele ei: „o greșeală mică la cam 400 de cuvinte”. Rotunjit, ca să fie de urmat, nu de socotit.
function cumImita(rata) {
  if (!rata || rata.curat) return { ...rata, text: 'scrii curat: cu toate diacriticele și fără greșeli mici' };
  const rotund = (n) => (n >= 100 ? Math.round(n / 50) * 50 : n >= 20 ? Math.round(n / 10) * 10 : Math.max(2, Math.round(n)));
  const parti = [];
  if (rata.greseli_la_100 > 0) parti.push(`o greșeală mică (o majusculă lipsă, un spațiu, o literă) la cam ${rotund(100 / rata.greseli_la_100)} de cuvinte`);
  if (rata.diacritice_omise > 0) parti.push(`fără diacritice cam un cuvânt din ${rotund(1 / rata.diacritice_omise)} dintre cele care le cer`);
  return { ...rata, text: parti.length ? parti.join('; ') : 'scrii curat: cu toate diacriticele și fără greșeli mici' };
}

// Câte fire păstrează importul pentru test, implicit: două calupuri (20), ca sub 85% să se poată face al doilea
// (regula din v1: „între 60% și 85%, încă un calup, apoi hotărârea pe media lor”), dar doar când sunt destule fire și
// corpusul vocii rămâne cu cel puțin CORPUS_MINIM texte; altfel un calup (10), ca un corpus mic să nu sărăcească.
const CORPUS_MINIM = 50;
function fireImplicite(cuFir, bune) {
  const doua = 2 * q.DIM_CALUP;
  return cuFir >= doua && bune - doua >= CORPUS_MINIM ? doua : q.DIM_CALUP;
}

function importa(personal, dir, { adrese: aleLui, categorii = {}, fara = [], fire: cerute, samanta = 'voce' } = {}) {
  const r = citesteFolder(dir, { adrese: aleLui, categorii, fara });
  const bune = r.texte.filter((t) => !t.rezerva);
  const cuFir = bune.filter((t) => t.primit && t.primit.trim());
  const fire = Number.isInteger(cerute) && cerute >= 0 ? cerute : fireImplicite(cuFir.length, bune.length);
  const rnd = aleator(`${samanta}|fire`);
  const amestecate = cuFir.map((t) => [rnd(), t]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const pentruTest = new Set(amestecate.slice(0, fire).map((t) => t.id));
  const corpus = bune.filter((t) => !pentruTest.has(t.id));
  const v = pregatesteDirVoce(personal);
  fs.mkdirSync(path.join(v, 'quiz'), { recursive: true });
  // Vocea pe oameni: textul trimis doar unui om ales la inventar (singurul din „Către”) e al lui.
  const alesi = VO.alesii(personal);
  const alCui = new Map();
  if (alesi) for (const o of [...alesi.alesi, ...alesi.rezerve]) for (const a of o.adrese) alCui.set(a, o.nume);
  for (const t of r.texte) t.persoana = t.catre_principal.length === 1 ? alCui.get(t.catre_principal[0]) || null : null;
  const fir = cuFir.map((t) => ({ id: t.id, categorie: t.categorie, data: t.data, primit: t.primit, raspuns_om: t.text, in_esantion: !pentruTest.has(t.id) }));
  fs.writeFileSync(path.join(v, 'quiz', 'fire.json'), `${JSON.stringify(fir, null, 2)}\n`);
  const bloc = (t) => `## ${t.data || 'fără dată'} · ${t.categorie}${t.persoana ? ` · ${t.persoana}` : ''}${t.primit ? ' · răspuns' : ''}\n\n${t.primit ? `Mesajul primit, pe scurt: ${t.primit.replace(/\s+/g, ' ').slice(0, 300)}\n\nCe a scris el:\n\n` : ''}${t.text}\n`;
  fs.writeFileSync(path.join(v, 'corpus.md'), `# Corpusul vocii (local, se șterge după test)\n\nTextele omului, necorectate: greșelile și lipsa diacriticelor sunt date. Firele păstrate pentru testul vocii nu sunt aici.\n\n${corpus.map(bloc).join('\n')}`);
  const peCategorii = {};
  for (const t of corpus) (peCategorii[t.categorie] ||= []).push(t.text);
  const amprenta = Object.fromEntries(Object.entries(peCategorii).map(([c, tx]) => [c, q.amprenta(tx)]));
  // Cât imită asistentul din forma omului, pe categorii (din v1, `rataImitata`): greșelile mici de 10 ori mai rar,
  // diacriticele lăsate de 5 ori mai rar; zero unde omul scrie curat. Spus și în cuvinte, ca asistentul să-l poată urma.
  const imitare = Object.fromEntries(Object.entries(amprenta).map(([c, a]) => [c, cumImita(q.rataImitata(a))]));
  const rezerve = {};
  for (const t of r.texte.filter((x) => x.rezerva)) rezerve[t.rezerva] = (rezerve[t.rezerva] || 0) + 1;
  // Cifrele, în profil (`cifre.yaml`): câte emailuri ale omului s-au citit, pe ani, și vocea măsurată pe corpus (fără
  // firele testului, ca la amprentă). Doar numere și expresii scurte.
  const stilometria = stilometrie.masoara(corpus.map((t) => ({ text: t.text, categorie: t.categorie, ora: t.ora, sursa: 'email' })), { nume: numeleOmului(personal) });
  const peAni = {};
  for (const t of r.texte) if (/^\d{4}/.test(t.data)) peAni[t.data.slice(0, 4)] = (peAni[t.data.slice(0, 4)] || 0) + 1;
  const ani = Object.keys(peAni).sort();
  const azi = ziLocala();
  cifre.scrie(personal, {
    emailuri: { la: azi, adrese: aleLui.length, citite: r.texte.length, nu_se_citesc: r.sarite, citite_pe_ani: Object.fromEntries(ani.map((a) => [a, peAni[a]])), primul_an: ani.length ? Number(ani[0]) : null },
    voce: stilometria ? { la: azi, ...stilometria } : null,
  }, { inlocuieste: ['voce', 'emailuri.citite_pe_ani'] });
  // Vocea pe oameni: textele din corpus (fără firele testului) către fiecare om ales, apoi măsurarea pe om.
  let oameni = null;
  if (alesi) {
    const pe = new Map([...alesi.alesi, ...alesi.rezerve].map((o) => [o.nume, []]));
    for (const t of corpus) if (t.persoana) pe.get(t.persoana).push({ data: t.data, text: t.text, raspuns: t.raspuns });
    VO.scrieTexte(personal, 'email', pe);
    oameni = VO.masoara(personal);
  }
  return {
    mesaje: r.mesaje, nu_se_citesc: r.sarite, primite: r.primite, ale_lui: r.texte.length, rezerve, corpus: corpus.length,
    fire: fir.length, fire_pentru_test: pentruTest.size, amprenta, imitare, stilometrie: stilometria, oameni, parole: r.parole, invizibile: r.invizibile, conturi: r.conturi,
    fisiere: { corpus: path.join(v, 'corpus.md'), fire: path.join(v, 'quiz', 'fire.json'), cifre: path.join(personal, cale.cifre()) },
  };
}

// Numele omului, din `membri.yaml` al locului personal: nu se mascează în stilometrie (semnătura lui).
function numeleOmului(personal) {
  const m = (citesteYaml(path.join(personal, 'membri.yaml')).membri || [])[0];
  return m && m.nume ? [String(m.nume)] : [];
}

function sterge(personal) {
  const v = dirVoce(personal);
  const era = fs.existsSync(v);
  fs.rmSync(v, { recursive: true, force: true });
  return era;
}

module.exports = { parseazaEmail, corpPropriu, citesteFolder, categoria, importa, sterge, dirVoce, pregatesteDirVoce, ignoraVoce, fisiereEmail: fisiere, numeleOmului, cumImita, fireImplicite, CORPUS_MINIM };
