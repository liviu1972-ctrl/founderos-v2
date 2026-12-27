'use strict';
// Setările omului în aplicații (§5): `personal\setari.yaml`, în locul personal al omului de la calculator, nu în browser
// și nu în organizație. Aceeași alegere în orice organizație și, prin Git-ul locului personal, pe orice calculator al
// omului. Scrierea comite doar fișierul setărilor, ca operațiile interfeței (pachetul 17). Setările de azi:
//  - `prima_pagina` (contractul 1.4, §13): vederea primei pagini în founderOS, `cerere` (implicită) sau `placi`;
//  - `vedere_proces` (contractul 1.5, diagrama procesului): pagina unui proces, `lista` (implicită) sau `diagrama`;
//    `schema`, numele de dinainte de 1 dec. (metodologia 1.3), se citește ca `diagrama`;
//  - `canal_catre_om` (22 nov.; §10, „Canalele către om”): pe ce canale îi scrie asistentul omului, o listă de canale
//    (`[slack, whatsapp, email]`; id-ul unui conector cu `catre_om`, sau `email`) sau `primul` (implicit: primul
//    instalat, în ordinea Slack, WhatsApp, email). Mesajul pleacă pe fiecare canal ales.
//  - `ateliere` (22 nov.; §13): `ascunse` (implicit) sau `aratate`, pe Pagina omului.
//  - `recitire` (2 dec.; §13, „Recitirea”): cât de des recitește pagina locul cât omul lucrează în ea, `2-minute`
//    (implicit), `40-secunde` sau `5-minute`. După 10 minute fără mouse și tastatură, pagina recitește la 10 minute.
//  - `versiune_vazuta` (7 dec.; §22, „Jurnalul versiunilor”): numărul versiunii programului la care omul a deschis
//    ultima dată „Ce s-a schimbat” (0, niciodată); un număr, nu o alegere din listă.
//  - `deschidere` (7 dec.; §13): unde se deschide aplicația la chatul nou, `claude` (implicit: lângă chat, în panoul
//    Browser al aplicației Claude, deschis de agent la primul mesaj, `nucleu/deschidere.js`) sau `browser` (al calculatorului).

const fs = require('fs');
const path = require('path');
const { parseaza } = require('./yaml');
const { locPersonal } = require('./structura');

// Fiecare setare: valorile ei (prima e cea implicită) și rândul scris în fișier, cu explicația pentru om.
const SETARI = {
  prima_pagina: { valori: ['cerere', 'placi'], explicatie: 'prima pagină în founderOS: cerere (o cerere mare) sau placi (patru plăci)' },
  vedere_proces: { valori: ['lista', 'diagrama'], vechi: { schema: 'diagrama' }, explicatie: 'pagina unui proces în founderOS: lista sau diagrama' },
  // o listă deschisă: canalele vin cu conectorii instalați; unul ales, dar neinstalat, se spune la trimitere
  canal_catre_om: { valori: ['primul'], lista: /^[a-z0-9][a-z0-9-]{0,63}$/, explicatie: 'unde îți scrie asistentul personal: primul (Slack, apoi WhatsApp, apoi email) sau lista canalelor, de exemplu [slack, whatsapp]' },
};
// atelierele (22 nov.; §13): locurile cu `atelier: true`, cum e locul pachetelor. Ascunse, Pagina omului nu le numără la
// „Organizațiile mele”; arătate, le arată ca pe orice organizație. O are de ales doar omul care e membru într-un atelier.
SETARI.ateliere = { valori: ['ascunse', 'aratate'], explicatie: 'atelierele (locul pachetelor) pe pagina ta: ascunse sau aratate la „Organizațiile mele”' };
SETARI.recitire = { valori: ['2-minute', '40-secunde', '5-minute'], explicatie: 'cât de des se recitește pagina cât lucrezi în ea: 40-secunde, 2-minute sau 5-minute (fără mouse și tastatură 10 minute, la 10 minute)' };
// jurnalul versiunilor (7 dec.; §22): numărul versiunii programului la care omul a deschis ultima dată „Ce s-a schimbat”;
// până la el, rândul de jos din meniu nu mai arată semnul noutăților. O scrie aplicația, la deschiderea jurnalului.
SETARI.versiune_vazuta = { valori: [0], numar: true, explicatie: 'versiunea programului la care ai citit ultima dată „Ce s-a schimbat” (o scrie aplicația)' };
// unde se deschide aplicația la chatul nou (7 dec., hotărârea lui Liviu; §13, §19, 100): lângă chat, în panoul Browser
// al aplicației Claude (implicit, mai bine pe un laptop sau pe un singur ecran), sau în browserul calculatorului
SETARI.deschidere = { valori: ['claude', 'browser'], explicatie: 'unde se deschide aplicația la chatul nou: claude (lângă chat, în aplicația Claude) sau browser (Chrome, browserul calculatorului)' };
const PRIMA_PAGINA = SETARI.prima_pagina.valori;
const VEDERE_PROCES = SETARI.vedere_proces.valori;
const FISIER = 'setari.yaml';
const NUME = { prima_pagina: 'prima pagină', vedere_proces: 'pagina procesului', canal_catre_om: 'canalele asistentului personal', ateliere: 'atelierele', recitire: 'recitirea paginii', versiune_vazuta: 'versiunea citită', deschidere: 'deschiderea aplicației' };

const eroare = (cod, mesaj, camp) => Object.assign(new Error(mesaj), { cod, camp });
const caleSetari = (loc) => path.join(locPersonal(loc), FISIER);

// Valoarea unei setări, adusă la forma ei, sau null dacă nu e bună. La o setare cu `lista`, o listă de id-uri (și un
// text „slack, whatsapp” sau un singur id devin listă), fără dubluri; „primul” rămâne text. O valoare cu numele vechi
// (`vechi`) se citește cu cel nou.
function forma(s, v) {
  if (s.numar) { const n = typeof v === 'string' && v.trim() ? Number(v) : v; return Number.isInteger(n) && n >= 0 ? n : null; }
  if (s.valori.includes(v)) return v;
  if (s.vechi && typeof v === 'string' && Object.hasOwn(s.vechi, v)) return s.vechi[v];
  if (!s.lista) return null;
  const l = (Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : []).map((x) => String(x).trim()).filter(Boolean);
  return l.length && l.every((x) => s.lista.test(x)) ? [...new Set(l)] : null;
}
const scris = (v) => (Array.isArray(v) ? `[${v.join(', ')}]` : v);

// Toate setările, cu valorile implicite pentru ce lipsește sau e greșit.
function citeste(loc) {
  let d = {};
  try { d = parseaza(fs.readFileSync(caleSetari(loc), 'utf8')) || {}; } catch { d = {}; }
  return Object.fromEntries(Object.entries(SETARI).map(([k, s]) => { const v = forma(s, d[k]); return [k, v === null ? s.valori[0] : v]; }));
}

// Scrie una sau mai multe setări; întoarce setările de acum. Locul personal trebuie să existe (cine n-are loc personal
// nu are unde ține alegerea, deci rămâne la cea implicită).
function scrie(loc, cerute = {}) {
  const chei = Object.keys(cerute);
  if (!chei.length) throw eroare('validare', `Spune o setare: ${Object.keys(SETARI).join(', ')}.`, null);
  const noi = {};
  for (const k of chei) {
    if (!SETARI[k]) throw eroare('validare', `Setare necunoscută: „${k}”.`, k);
    noi[k] = forma(SETARI[k], cerute[k]);
    if (noi[k] === null) throw eroare('validare', SETARI[k].numar ? `„${k}” e un număr întreg, de la 0.` : `„${k}” e una dintre: ${SETARI[k].valori.join(', ')}${SETARI[k].lista ? ' sau o listă de canale (id-uri)' : ''}.`, k);
  }
  const personal = locPersonal(loc);
  if (!fs.existsSync(path.join(personal, 'loc.yaml'))) throw eroare('indisponibil', 'Nu ai un loc personal pe acest calculator: alegerea nu are unde să se țină.', null);
  const acum = citeste(loc);
  if (chei.every((k) => JSON.stringify(acum[k]) === JSON.stringify(noi[k])) && fs.existsSync(caleSetari(loc))) return acum;
  let text = fs.existsSync(caleSetari(loc)) ? fs.readFileSync(caleSetari(loc), 'utf8') : '# Setările mele în aplicațiile founderOS (§5). Le scrie aplicația; se pot schimba și de mână.\n';
  for (const k of chei) {
    const rand = `${k}: ${scris(noi[k])}                # ${SETARI[k].explicatie}`;
    const re = new RegExp(`^${k}:.*$`, 'm');
    text = re.test(text) ? text.replace(re, () => rand) : `${text.replace(/\s*$/, '\n')}${rand}\n`;
  }
  fs.writeFileSync(caleSetari(loc), text);
  if (fs.existsSync(path.join(personal, '.git'))) {
    try { require('./sincronizare').salveazaCai(personal, `Setările: ${chei.map((k) => `${NUME[k]} „${scris(noi[k])}”`).join(', ')}`, [FISIER]); } catch { /* rămâne pentru salvarea următoare */ }
  }
  return citeste(loc);
}

// ---------- Numele organizațiilor omului, ținute minte (19 dec., arhitectura cazului fără activități, punctul 6) ----------
// `organizatii: [{ id, nume }]`, pe un rând, în același `setari.yaml`: le scrie programul la pornirea sesiunii pe
// calculator, când lista s-a schimbat, ca rularea din cloud (unde organizațiile nu sunt pe disc) să pună și ea locul
// propunerilor și „Păstrează” să știe numele. Nu e o setare a omului: pagina n-o scrie (`SETARI` n-o are).
// După proba pe viu (raportul 180, alegerea arhitectului 16.11): și `procese`, numele proceselor ei care primesc cazuri
// (`{ id, nume, procese: ["Comandă", "Livrarea"] }`), ca rularea din cloud să le dea și ea asistentului; fără ele, [].
const ID_ORG = /^[a-z0-9][a-z0-9-]{0,63}$/;
const unRandS = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const numeProcese = (l) => (Array.isArray(l) ? l : []).map(unRandS).filter(Boolean).slice(0, 30);
function organizatiiTinute(loc) {
  let d = {};
  try { d = parseaza(fs.readFileSync(caleSetari(loc), 'utf8')) || {}; } catch { d = {}; }
  return (Array.isArray(d.organizatii) ? d.organizatii : [])
    .filter((x) => x && typeof x === 'object' && ID_ORG.test(String(x.id || '')))
    .map((x) => ({ id: String(x.id), nume: String(x.nume == null || String(x.nume).trim() === '' ? x.id : x.nume).trim(), procese: numeProcese(x.procese) }));
}
// Scrie lista, dacă s-a schimbat față de cea ținută minte, și o comite în locul personal (doar `setari.yaml`).
// → true dacă a scris. Fără loc personal, nimic.
function tineMinteOrganizatiile(loc, lista) {
  const personal = locPersonal(loc);
  if (!fs.existsSync(path.join(personal, 'loc.yaml'))) return false;
  const noua = (lista || []).filter((x) => x && ID_ORG.test(String(x.id || ''))).map((x) => ({ id: String(x.id), nume: unRandS(x.nume || x.id), procese: numeProcese(x.procese) }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const veche = organizatiiTinute(loc).sort((a, b) => a.id.localeCompare(b.id));
  if (JSON.stringify(noua) === JSON.stringify(veche)) return false;
  const rand = `organizatii: [${noua.map((x) => `{ id: ${x.id}, nume: ${JSON.stringify(x.nume)}${x.procese.length ? `, procese: [${x.procese.map((p) => JSON.stringify(p)).join(', ')}]` : ''} }`).join(', ')}]                # organizațiile tale, ținute minte de program (le scrie el)`;
  let text = fs.existsSync(caleSetari(loc)) ? fs.readFileSync(caleSetari(loc), 'utf8') : '# Setările mele în aplicațiile founderOS (§5). Le scrie aplicația; se pot schimba și de mână.\n';
  text = /^organizatii:.*$/m.test(text) ? text.replace(/^organizatii:.*$/m, () => rand) : `${text.replace(/\s*$/, '\n')}${rand}\n`;
  fs.writeFileSync(caleSetari(loc), text);
  if (fs.existsSync(path.join(personal, '.git'))) {
    try { require('./sincronizare').salveazaCai(personal, `Organizațiile mele: ${noua.map((x) => x.nume).join(', ') || 'niciuna'}`, [FISIER]); } catch { /* rămâne pentru salvarea următoare */ }
  }
  return true;
}

module.exports = { citeste, scrie, SETARI, PRIMA_PAGINA, VEDERE_PROCES, FISIER, organizatiiTinute, tineMinteOrganizatiile };
