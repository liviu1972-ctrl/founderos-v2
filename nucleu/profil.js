'use strict';
// Profilul omului, citit de program: rândurile cu formă fixă din `cunoastere/profil/*.md` și modelul panoului de
// onboarding („Ce a învățat <asistentul> despre tine”, contractul 1.9, `GET /server/profil`).
//
// Afirmațiile stau în fișierele `.md` ale profilului (scrise de asistent, citibile de om); cifrele, în `cifre.yaml`
// (scris doar de comenzile programului, `nucleu/cifre.js`). Panoul nu scrie nimic: se umple pe măsură ce asistentul
// scrie profilul, iar o zonă fără date e null.
//
// Forma unui rând (o afirmație): un element de listă („- ” sau „1. ”), cu adnotarea la capăt:
//   (dedus; sursa: …)                                până la răspunsul omului
//   (confirmat, AAAA-LL-ZZ)                          sau (confirmat, AAAA-LL-ZZ; sursa: …)
//   (corectat, AAAA-LL-ZZ; era: „<textul dinainte>”) omul a corectat; textul rândului e cel nou
//   (spus de om, AAAA-LL-ZZ)                         omul a spus-o, nu a fost dedusă
//   (respins, AAAA-LL-ZZ)                            cu textul tăiat: ~~…~~
//   (făcut, AAAA-LL-ZZ)                              o promisiune ținută, primul câștig făcut
// Câmpurile unui rând se despart cu „ · ”; unele au o etichetă („categoria: echipa”, „cui: …”, „până la: …”). Formele
// fiecărui fișier sunt în șabloanele din `sabloane/om/loc/cunoastere/profil/`, ca exemple între `<!-- -->`.
// Un rând care nu respectă forma nu strică nimic: apare ca text simplu, cu `stare` null. Comentariile HTML nu se citesc.

const fs = require('fs');
const path = require('path');
const { frontmatter } = require('./yaml');
const { cale, citesteYaml } = require('./structura');
const cifre = require('./cifre');

// versiunea contractului de acum (1.9 a adus panoul; 1.10 doar a adăugat afișarea, panoul rămâne la fel)
const CONTRACT = require('../contract/verifica').VERSIUNE;
const STARI = ['dedus', 'confirmat', 'corectat', 'spus', 'respins', 'facut'];
const fara = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[şș]/g, 's').replace(/[ţț]/g, 't').toLowerCase().trim();

// ---------- Rândurile ----------

const CUVANT = { dedus: 'dedus', confirmat: 'confirmat', corectat: 'corectat', 'spus de om': 'spus', 'spus de tine': 'spus', respins: 'respins', facut: 'facut', 'făcut': 'facut' };
const ADNOTARE = /\((dedus|confirmat|corectat|spus de om|spus de tine|respins|făcut|facut)\b/gi;

// O afirmație din textul unui rând: { text, stare, sursa, la, vechi }. Fără adnotare: stare null, textul întreg.
function afirmatie(rand) {
  let t = String(rand || '').trim();
  let gasita = null;
  for (const m of t.matchAll(ADNOTARE)) if (t.endsWith(')')) gasita = m;
  const a = { text: t, stare: null, sursa: null, la: null, vechi: null };
  if (!gasita) return { ...a, text: t.replace(/^~~(.*)~~$/, '$1').trim() };
  const interior = t.slice(gasita.index + gasita[0].length, -1);
  t = t.slice(0, gasita.index).trim();
  const stare = CUVANT[gasita[1].toLowerCase()];
  const la = /\b(\d{4}-\d{2}-\d{2})\b/.exec(interior);
  const sursa = /sursa:\s*(.+?)\s*(?:;\s*(?:era|dovada):|$)/.exec(interior);
  const vechi = /era:\s*(?:„([^”]*)”|"([^"]*)"|(.+?))\s*(?:;|$)/.exec(interior);
  return {
    text: t.replace(/^~~(.*)~~$/, '$1').trim(), stare, sursa: sursa ? sursa[1].trim() : null, la: la ? la[1] : null,
    vechi: vechi ? (vechi[1] ?? vechi[2] ?? vechi[3]).trim() : null,
  };
}

// Câmpurile unui text („Oana, comenzi și documente · Atelier Nord · categoria: echipa”): { pozitionale, etichete }.
function campuri(text, etichete = []) {
  const poz = [];
  const et = {};
  for (const bucata of String(text).split(/\s+·\s+/)) {
    const m = /^([^:]{1,30}):\s*(.*)$/.exec(bucata);
    const e = m ? etichete.find((x) => fara(x) === fara(m[1])) : null;
    if (e) et[e] = m[2].trim();
    else poz.push(bucata.trim());
  }
  return { poz, et };
}

// Un fișier Markdown pe secțiuni: [{ titlu (fără diacritice, litere mici), randuri: [{ text, nr }] }]. Prima secțiune
// (înaintea oricărui titlu de nivel 2–3) are titlul ''. Doar elementele de listă sunt rânduri; restul e text liber.
function sectiuni(text) {
  const curat = String(text || '').replace(/<!--[\s\S]*?-->/g, '');
  const s = [{ titlu: '', randuri: [] }];
  for (const linie of curat.split(/\r?\n/)) {
    const h = /^#{2,3}\s+(.*)$/.exec(linie);
    if (h) { s.push({ titlu: fara(h[1]), randuri: [] }); continue; }
    const r = /^(\s*)(?:[-*]|(\d+)[.)])\s+(?!\[[ xX]\])(.+)$/.exec(linie);
    // `sub`: un rând sub altul (indentat), ca vocea unui om sub rândul lui din „Oamenii”
    if (r) s[s.length - 1].randuri.push({ text: r[3].trim(), nr: r[2] ? Number(r[2]) : null, sub: r[1].replace(/\t/g, '  ').length >= 2 });
  }
  return s;
}
const citesteMd = (personal, rel) => { try { return fs.readFileSync(path.join(personal, rel), 'utf8'); } catch { return ''; } };
const dinProfil = (personal, f) => sectiuni(citesteMd(personal, `${cale.profil()}/${f}`));
const randuriDin = (s, cheie) => s.filter((x) => cheie(x.titlu)).flatMap((x) => x.randuri);

// ---------- Fișierele, pe forme ----------

// profil.md: „## Organizațiile și proiectele”: „<nume> · organizație | proiect[, <al cui>] · <ce faci acolo>”;
// „## Fundația”: „Limba: …”, „Tonul: …”, „Nu fac niciodată: …”, „Doar pe calculator: …”; restul, afirmații.
function cine(personal) {
  const s = dinProfil(personal, 'profil.md');
  // Un rând fără „organizație” sau „proiect” în al doilea câmp, pus sub aceeași secțiune („Faci mobilier pe comandă…”),
  // e o afirmație despre om, nu o organizație (proba 49: ieșeau bule cu fraze întregi).
  const dinSectiune = randuriDin(s, (t) => /organizatii|proiect/.test(t)).map((r) => {
    const a = afirmatie(r.text);
    const { poz } = campuri(a.text);
    const f = /^(organizatie|proiect)\b\s*,?\s*(.*)$/.exec(fara(poz[1] || ''));
    if (!f) return { afirmatie: a };
    const alCui = f[2] ? poz[1].slice(poz[1].length - f[2].length).trim() : null;
    return { ...a, nume: poz[0] || a.text, fel: f[1], alCui, ce: poz[2] || null };
  });
  const organizatii = dinSectiune.filter((x) => !x.afirmatie);
  const M = miza(personal, s);
  const afirmatii = [...dinSectiune.filter((x) => x.afirmatie).map((x) => x.afirmatie), ...randuriDin(s, (t) => !/organizatii|proiect|fundati|miza|misiun/.test(t)).map((r) => afirmatie(r.text)), ...M.altele];
  return organizatii.length || afirmatii.length || M.miza || M.misiunea ? { afirmatii, organizatii, miza: M.miza, misiunea: M.misiunea } : null;
}

// profil.md, „## Miza și Misiunea” (metodologia 1.6; contractul 1.24): „Miza: …” și „Misiunea: …”, cu vorbele omului și
// adnotarea la capăt, ca orice rând. { miza, misiunea, altele }: fiecare o afirmație cu textul de după etichetă, sau
// null; la mai multe rânduri cu aceeași etichetă, ultimul nerespins (altfel ultimul). Un rând fără etichetă, pus în
// secțiune, e o afirmație simplă (`altele`). Un profil fără secțiune dă gol; programul nu-l rescrie.
function miza(personal, s = dinProfil(personal, 'profil.md')) {
  const r = randuriDin(s, (t) => /miza|misiun/.test(t)).map((x) => afirmatie(x.text));
  const eticheta = (a) => { const m = /^(miza|misiunea)\s*:/.exec(fara(a.text)); return m ? m[1] : null; };
  const cu = (e) => {
    const l = r.filter((a) => eticheta(a) === e).map((a) => ({ ...a, text: a.text.slice(a.text.indexOf(':') + 1).trim() })).filter((a) => a.text);
    return [...l].reverse().find((a) => a.stare !== 'respins') || l[l.length - 1] || null;
  };
  return { miza: cu('miza'), misiunea: cu('misiunea'), altele: r.filter((a) => !eticheta(a)) };
}

function fundatie(personal) {
  const r = randuriDin(dinProfil(personal, 'profil.md'), (t) => /fundati/.test(t)).map((x) => afirmatie(x.text));
  if (!r.length) return null;
  const cu = (eticheta) => r.filter((a) => fara(a.text).startsWith(`${eticheta}:`)).map((a) => ({ ...a, text: a.text.slice(a.text.indexOf(':') + 1).trim() }));
  return { limba: cu('limba')[0] || null, ton: cu('tonul')[0] || null, nuFac: cu('nu fac niciodata'), local: cu('doar pe calculator') };
}

// oameni.md: „Categoriile: echipa · clienții · …” și, pe rând, „<Nume>, <rol> · <organizația> · categoria: <c> ·
// <n> de emailuri, <an>–<an> · vă scrieți: … · cum îi scrii: …”.
const ETICHETE_OM = ['categoria', 'vă scrieți', 'cum îi scrii'];
function oameni(personal) {
  const r = dinProfil(personal, 'oameni.md').flatMap((x) => x.randuri);
  let categorii = null;
  const lista = [];
  for (const x of r) {
    const a = afirmatie(x.text);
    // Vocea pe om, sub rândul lui: „cum îi scrii: …” (ce e la fel pe orice canal) și „pe email: …” / „pe WhatsApp: …”
    // (vocea pe canal); panoul le arată împreună, la „Cum îi scrii”.
    const v = /^(cum ii scrii|pe whatsapp|pe email)\s*:/.exec(fara(a.text));
    if (x.sub && v && lista.length) {
      const o = lista[lista.length - 1];
      const t = v[1] === 'cum ii scrii' ? a.text.slice(a.text.indexOf(':') + 1).trim() : a.text;
      o.cum = v[1] === 'cum ii scrii' ? (o.cum ? `${t}; ${o.cum}` : t) : (o.cum ? `${o.cum}; ${t}` : t);
      continue;
    }
    if (/^categoriile( de destinatari)?:/.test(fara(a.text))) {
      categorii = { ...a, lista: a.text.slice(a.text.indexOf(':') + 1).split(/\s+·\s+|,\s+/).map((c) => c.trim()).filter(Boolean) };
      continue;
    }
    const { poz, et } = campuri(a.text, ETICHETE_OM);
    let emailuri = null;
    let ani = null;
    const rest = [];
    for (const p of poz.slice(1)) {
      const m = /^(\d[\d .]*)\s+(?:de\s+)?emailuri(?:,\s*(\d{4})(?:\s*[–-]\s*(\d{4}))?)?$/.exec(p);
      if (m) { emailuri = Number(m[1].replace(/[ .]/g, '')); ani = m[2] ? { de: Number(m[2]), pana: Number(m[3] || m[2]) } : null; } else rest.push(p);
    }
    const virgula = (poz[0] || '').indexOf(',');
    lista.push({
      ...a, nume: virgula > 0 ? poz[0].slice(0, virgula).trim() : (poz[0] || a.text), rol: virgula > 0 ? poz[0].slice(virgula + 1).trim() : null,
      organizatie: rest[0] || null, categorie: et.categoria || null, emailuri, ani, ce: et['vă scrieți'] || null, cum: et['cum îi scrii'] || null,
    });
  }
  return categorii || lista.length ? { categorii, oameni: lista } : null;
}

// stil-de-lucru.md: „## Ce ai promis”: „<ce> · cui: <nume, rol> · până la: AAAA-LL-ZZ”; „## Unde îți merge timpul”:
// observații; restul, cum lucrează omul.
function lucrul(personal) {
  const s = dinProfil(personal, 'stil-de-lucru.md');
  const promisiuni = randuriDin(s, (t) => /promis/.test(t)).map((r) => {
    const a = afirmatie(r.text);
    const { poz, et } = campuri(a.text, ['cui', 'până la']);
    const pana = et['până la'] && /^\d{4}-\d{2}-\d{2}$/.test(et['până la']) ? et['până la'] : null;
    return { ...a, text: poz.join(' · ') || a.text, cui: et.cui || null, panaLa: pana };
  });
  const observatii = randuriDin(s, (t) => /timpul/.test(t)).map((r) => afirmatie(r.text));
  const afirmatii = randuriDin(s, (t) => !/promis|timpul/.test(t)).map((r) => afirmatie(r.text));
  return { promisiuni, observatii, afirmatii };
}

// obiective.md: „## În 1–3 luni”, listă numerotată în ordinea omului; „## În anul ce vine”.
function prioritati(personal) {
  const s = dinProfil(personal, 'obiective.md');
  const an = randuriDin(s, (t) => /\ban\b|\banul\b/.test(t) && !/luni/.test(t)).map((r) => afirmatie(r.text));
  const luni = randuriDin(s, (t) => !(/\ban\b|\banul\b/.test(t) && !/luni/.test(t))).map((r, i) => ({ loc: r.nr || i + 1, ...afirmatie(r.text) }));
  luni.sort((a, b) => a.loc - b.loc);
  return luni.length || an.length ? { luni, an } : null;
}

// voce-detaliat.md: „## Pe categorii de destinatari”: „<categoria> · <cum îi scrie>”; „## Mostre”; „## Forma”;
// „## Pe WhatsApp”; „### Ce a trădat-o” (scris de `voce.js quiz scrie-voce`).
function voceDinText(personal) {
  const s = dinProfil(personal, 'voce-detaliat.md');
  const categorii = randuriDin(s, (t) => /categorii/.test(t)).map((r) => {
    const a = afirmatie(r.text);
    const { poz } = campuri(a.text);
    return poz.length > 1 ? { ...a, categorie: poz[0], text: poz.slice(1).join(' · ') } : { ...a, categorie: null };
  });
  // o mostră: „email · <fraza>” sau „whatsapp · <mesajul>”; fără registru, e din emailuri
  const mostre = randuriDin(s, (t) => /^mostre/.test(t)).map((r) => {
    const { poz } = campuri(afirmatie(r.text).text);
    const reg = poz.length > 1 && /^(email|whatsapp)$/.test(fara(poz[0])) ? fara(poz[0]) : null;
    return { registru: reg || 'email', text: (reg ? poz.slice(1) : poz).join(' · ').replace(/^[„"]|[”"]$/g, '') };
  });
  const forma = randuriDin(s, (t) => /^forma/.test(t)).map((r) => afirmatie(r.text));
  const peWhatsapp = randuriDin(s, (t) => /whatsapp/.test(t)).map((r) => afirmatie(r.text));
  const tradari = randuriDin(s, (t) => /tradat/.test(t)).map((r) => r.text.replace(/\s*\(calupul \d+;[^)]*\)\s*$/, '').trim()).filter((x) => x && !/^\(nimic/.test(x));
  return { categorii, mostre, forma, peWhatsapp, tradari };
}

// whatsapp.md: „## Grupurile” și „## Conversațiile în doi”: „<nume> · <la ce îl folosești>”; „## Nu se citesc”: „<nume>”.
function whatsappDinText(personal) {
  const s = sectiuni(citesteMd(personal, cale.whatsapp()));
  const folosire = new Map();
  for (const r of randuriDin(s, (t) => /grupuri|conversatii/.test(t))) {
    const a = afirmatie(r.text);
    const { poz } = campuri(a.text);
    if (poz.length > 1) folosire.set(fara(poz[0]), { ...a, text: poz.slice(1).join(' · ') });
  }
  const scoase = randuriDin(s, (t) => /nu se citesc/.test(t)).map((r) => afirmatie(r.text).text);
  return { folosire, scoase };
}

// de-confirmat.md: „## Primul câștig”: „Propus: <ce> · <cât durează>”, „Ales: …”, „Făcut: …”.
function castigDinText(personal) {
  const r = randuriDin(sectiuni(citesteMd(personal, cale.deConfirmat())), (t) => /primul castig/.test(t)).map((x) => afirmatie(x.text));
  const cu = (e) => r.filter((a) => fara(a.text).startsWith(`${e}:`)).map((a) => ({ ...a, text: a.text.slice(a.text.indexOf(':') + 1).trim() }));
  return {
    propuse: cu('propus').map((a) => { const { poz } = campuri(a.text); return { text: poz[0] || a.text, nota: poz.slice(1).join(' · ') || null }; }),
    ales: cu('ales')[0] || null, facut: cu('facut')[0] || null,
  };
}

// ---------- Cifrele, în cheile contractului ----------

const sau = (v) => (v === undefined ? null : v);
const lista = (v) => (Array.isArray(v) ? v : []);
function masurat(v) {
  if (!v || typeof v !== 'object') return null;
  const forme = (l) => lista(l).map((x) => ({ text: sau(x.text), procent: sau(x.procent) }));
  return {
    la: sau(v.la), texte: sau(v.texte), cuvinte: sau(v.cuvinte), cuvintePeText: sau(v.cuvinte_pe_text), cuvintePeFraza: sau(v.cuvinte_pe_fraza), fraze: lista(v.fraze),
    diacriticeTexte: sau(v.diacritice_texte_procent), diacriticeCuvinte: sau(v.diacritice_cuvinte_procent), literaMica: sau(v.litera_mica_procent),
    formalLa1000: sau(v.formal_la_1000), informalLa1000: sau(v.informal_la_1000), exclamariLa100: sau(v.exclamari_la_100), intrebariLa100: sau(v.intrebari_la_100),
    emojiLa100: sau(v.emoji_la_100), englezaProcent: sau(v.engleza_procent), incepe: forme(v.incepe), incheie: forme(v.incheie),
    expresii: lista(v.expresii).map((x) => ({ text: String(x.text), de: sau(x.de) })), ore: Array.isArray(v.ore) ? v.ore : null,
    peCategorii: lista(v.pe_categorii).map((x) => ({ categorie: String(x.categorie), texte: sau(x.texte), cuvintePeFraza: sau(x.cuvinte_pe_fraza), diacriticeTexte: sau(x.diacritice_texte_procent), literaMica: sau(x.litera_mica_procent), incepe: sau(x.incepe) })),
  };
}

// ---------- Zonele ----------

const PASI = [
  { id: 'surse', titlu: 'Sursele', re: /^surse/ }, { id: 'cine', titlu: 'Cine ești', re: /^cine/ }, { id: 'lucru', titlu: 'Cum lucrezi', re: /lucr/ },
  { id: 'prioritati', titlu: 'Prioritățile', re: /prioritat/ }, { id: 'test', titlu: 'Testul vocii', re: /testul vocii/ },
  { id: 'fundatie', titlu: 'Fundația', re: /fundati/ }, { id: 'castig', titlu: 'Primul câștig', re: /primul castig/ },
];

function minim(personal, inceput) {
  const din = require('./agentul').mersulOnboardingului(personal) || [];
  const facut = PASI.map((p, i) => {
    const gasit = din.find((x) => p.re.test(fara(x.titlu))) || (din.length === PASI.length ? din[i] : null);
    return Boolean(gasit && gasit.facut);
  });
  const acum = facut.indexOf(false);
  const pasi = PASI.map((p, i) => ({ id: p.id, titlu: p.titlu, stare: facut[i] ? 'gata' : inceput && i === acum ? 'acum' : 'nu' }));
  return { gata: facut.filter(Boolean).length, total: PASI.length, pasi };
}

const UNELTE = [['email', 'Gmail'], ['calendar', 'Calendar'], ['drive', 'Drive'], ['whatsapp', 'WhatsApp']];
function unelte(personal) {
  const I = require('./instalare');
  const note = I.note(personal);
  let wa = false;
  try { wa = I.areWhatsapp(personal); } catch { /* fără conectori */ }
  const doi = alDoileaEmail(personal);
  return UNELTE.map(([id, titlu]) => {
    const n = note[id];
    const stare = n && n.merge === true ? 'merge' : n && n.merge === false ? 'nu-merge' : 'nelegat';
    let text = n && n.text ? String(n.text) : id === 'whatsapp' && stare === 'nelegat' && !wa ? 'îl leagă administratorul' : null;
    // al doilea cont de email (Gmail secundar, 7 dec.), în același rând, fără rând nou: forma rămâne de patru
    if (id === 'email' && doi) text = text ? `${text}; ${doi}` : doi;
    return { id, titlu, stare, la: n && n.la ? String(n.la) : null, text };
  });
}

// Al doilea cont de email al omului: un conector propriu de email, instalat, cu autorizare (Gmail secundar), spus pe
// limba omului, cu adresa; null dacă nu e. Starea vine din funcția `stare` a conectorului, fără rețea.
function alDoileaEmail(personal) {
  try {
    const p = require('./conectori').instalatiLa(personal).find((x) => x.forma === 'propriu' && x.capacitati.includes('email') && x.autorizare);
    if (!p) return null;
    const s = require(path.join(p.dir, p.autorizare)).stare({});
    if (s.legat) return `și ${p.nume}${s.cont ? `, ${s.cont}` : ''}`;
    return s.niciodata ? `${p.nume}: instalat, nelegat încă` : `${p.nume}${s.cont ? ` (${s.cont})` : ''}: de reconectat`;
  } catch { return null; }
}

function citit(c, surse) {
  const e = c.emailuri || null;
  const cal = c.calendar || null;
  const cost = c.cost || null;
  const w = c.whatsapp || null;
  if (!e && !cal && !w && !(cost && (cost.tokeni != null || cost.inceput)) && !surse.length) return null;
  const ani = new Set([...Object.keys((e && e.citite_pe_ani) || {}), ...Object.keys((e && e.trimise_pe_ani) || {})]);
  return {
    emailuri: e ? {
      citite: sau(e.citite), adrese: sau(e.adrese), nuSeCitesc: sau(e.nu_se_citesc), primulAn: sau(e.primul_an), trimise: sau(e.trimise), la: sau(e.la),
      peAni: [...ani].sort().map((an) => ({ an: Number(an), citite: sau((e.citite_pe_ani || {})[an]), trimise: sau((e.trimise_pe_ani || {})[an]) })),
    } : null,
    calendar: cal ? { intalniri: sau(cal.intalniri), zile: sau(cal.zile), deLa: sau(cal.de_la), panaLa: sau(cal.pana_la) } : null,
    cost: cost && (cost.tokeni != null || cost.inceput) ? {
      tokeni: sau(cost.tokeni), minute: sau(cost.minute), sursa: sau(cost.sursa), inCurs: Boolean(cost.inceput),
      peSurse: { emailuri: sau((cost.pe_surse || {}).emailuri), whatsapp: sau((cost.pe_surse || {}).whatsapp) },
    } : null,
    // inventarul WhatsApp (fără conținut) apare aici înainte de citire; `citit` spune dacă s-au citit mesajele omului
    whatsapp: w ? { deLa: sau(w.de_la), mesaje: sau(w.mesaje), aleTale: sau(w.ale_tale), grupuri: sau(w.grupuri_total), conversatii: sau(w.conversatii_total), citit: Boolean(w.importat) } : null,
    limite: surse,
  };
}

function testul(personal, c, tradari) {
  const q = require('./quiz-voce');
  const dir = path.join(personal, cale.voceLocal(), 'quiz');
  if (fs.existsSync(path.join(dir, 'stare.json'))) {
    let s;
    try { s = q.citesteStare(dir); } catch { s = null; }
    const u = s && s.calupuri.length ? s.calupuri[s.calupuri.length - 1] : null;
    if (u) {
      const r = q.rezumat(s);
      const dezv = u.stare === 'dezvaluit';
      return {
        inCurs: !dezv, calupuri: r.calupuri, pacalit: r.pacalit_mediu, titlu: r.titlu, mediaTa: dezv ? u.scor.media_om : null, mediaAsistent: dezv ? u.scor.media_os : null,
        texte: u.itemi.filter((i) => i.text).map((i) => ({ nr: i.nr, nota: sau(i.nota), autor: dezv ? (i.autor === 'om' ? 'tu' : 'asistent') : null, categorie: sau(i.categorie), primit: i.primit ? String(i.primit).slice(0, 300) : null, text: i.text })),
        tradari: dezv ? s.tradari.map((t) => t.text) : [],
      };
    }
  }
  const t = c.test_vocii;
  if (!t) return null;
  return {
    inCurs: false, calupuri: sau(t.calupuri), pacalit: sau(t.pacalit), titlu: sau(t.titlu), mediaTa: sau(t.media_ta), mediaAsistent: sau(t.media_asistent),
    texte: lista(t.note).map((n) => ({ nr: n.nr, nota: sau(n.nota), autor: sau(n.autor), categorie: sau(n.categorie), primit: null, text: null })), tradari,
  };
}

// Omul din „Oamenii” cu același prenume ca o conversație în doi (numele din agenda WhatsApp poate avea și nume de familie).
const prenume = (n) => fara(String(n || '').split(/[\s,]+/)[0]);
function peNume(oameniLista, nume) {
  if (!nume) return null;
  return oameniLista.find((o) => fara(o.nume) === fara(nume)) || oameniLista.find((o) => prenume(o.nume) && prenume(o.nume) === prenume(nume)) || null;
}

function whatsapp(c, din, peWhatsapp, oameniLista) {
  const w = c.whatsapp;
  if (!w && !peWhatsapp.length && !din.scoase.length) return null;
  const cu = (x) => ({ folosire: din.folosire.get(fara(x.nume)) || null });
  // ce nu se citește: din cifre (scris de import, cu felul) și din whatsapp.md (scris de asistent), o dată fiecare
  const scoase = lista(w && w.scoase).map((x) => ({ nume: String(x.nume), fel: sau(x.fel) }));
  for (const n of din.scoase) if (!scoase.some((x) => fara(x.nume) === fara(n))) scoase.push({ nume: n, fel: null });
  return {
    la: sau(w && w.la), deLa: sau(w && w.de_la), mesaje: sau(w && w.mesaje), aleTale: sau(w && w.ale_tale), conversatiiTotal: sau(w && w.conversatii_total), grupuriTotal: sau(w && w.grupuri_total),
    grupuri: lista(w && w.grupuri).map((g) => ({ nume: sau(g.nume), mesaje: sau(g.mesaje), aleTale: sau(g.ale_tale), mesaje90: sau(g.mesaje_90), aleTale90: sau(g.ale_tale_90), ultima: sau(g.ultima), fel: sau(g.fel), tacutDeLuni: sau(g.tacut_de_luni), ...cu(g) })),
    conversatii: lista(w && w.conversatii).map((g) => {
      const o = peNume(oameniLista, g.nume);
      return { nume: sau(g.nume), rol: o ? o.rol : null, categorie: o ? o.categorie : null, mesaje: sau(g.mesaje), aleTale: sau(g.ale_tale), ultima: sau(g.ultima), ...cu(g) };
    }),
    ore: w && Array.isArray(w.ore) ? w.ore : null,
    praguri: w && w.praguri ? { zile: sau(w.praguri.zile), tacutSub: sau(w.praguri.tacut_sub), scriiDesMesaje: sau(w.praguri.scrii_des_mesaje), scriiDesProcent: sau(w.praguri.scrii_des_procent) } : null,
    scoase,
    importat: w && w.importat ? { la: sau(w.importat.la), mesaje: sau(w.importat.mesaje), conversatii: sau(w.importat.conversatii), scoase: sau(w.importat.scoase) } : null,
    masurat: masurat(w && w.voce),
    afirmatii: peWhatsapp,
  };
}

// Modelul panoului de onboarding: un obiect, pe zone, citit doar din fișierele locului personal. Funcție pură (doar
// citește); o zonă fără date e null, o listă fără rânduri e goală.
function panou(personal) {
  const c = cifre.citeste(personal);
  let fisa = {};
  try { fisa = frontmatter(fs.readFileSync(path.join(personal, cale.fisa('personal-asistent')), 'utf8')).date || {}; } catch { /* fără asistent */ }
  const membru = (citesteYaml(path.join(personal, 'membri.yaml')).membri || [])[0] || {};
  const surse = dinProfil(personal, 'surse.md').flatMap((x) => x.randuri).map((r) => afirmatie(r.text));
  const L = lucrul(personal);
  const V = voceDinText(personal);
  const W = whatsappDinText(personal);
  const K = castigDinText(personal);
  let singur = [];
  try { singur = require('./instalare').proceseleAsistentului(personal).map((p) => p.titlu); } catch { /* fără procese */ }

  // „și pe WhatsApp”: omul din „Oamenii” care e și între conversațiile în doi cele mai dese
  const O = oameni(personal);
  const doi = lista(c.whatsapp && c.whatsapp.conversatii);
  if (O) for (const o of O.oameni) { const d = doi.find((x) => peNume([o], x.nume)); o.whatsapp = d ? { mesaje: sau(d.mesaje) } : null; }
  const zone = {
    unelte: unelte(personal),
    citit: citit(c, surse),
    cine: cine(personal),
    oameni: O,
    timp: c.timp || L.observatii.length || L.promisiuni.length ? {
      zile: sau(c.timp && c.timp.zile), ore: sau(c.timp && c.timp.ore), parti: lista(c.timp && c.timp.parti).map((p) => ({ nume: String(p.nume), procent: sau(p.procent) })),
      observatii: L.observatii, promisiuni: L.promisiuni,
    } : null,
    lucru: L.afirmatii.length || (c.voce && Array.isArray(c.voce.ore)) ? { afirmatii: L.afirmatii, ore: c.voce && Array.isArray(c.voce.ore) ? c.voce.ore : null } : null,
    voce: c.voce || V.categorii.length || V.mostre.length || V.forma.length ? { masurat: masurat(c.voce), categorii: V.categorii, mostre: V.mostre, forma: V.forma } : null,
    whatsapp: whatsapp(c, W, V.peWhatsapp, O ? O.oameni : []),
    prioritati: prioritati(personal),
    test: testul(personal, c, V.tradari),
    fundatie: fundatie(personal),
    castig: K.propuse.length || K.ales || K.facut ? { ...K, singur } : null,
  };
  const note = require('./instalare').note(personal);
  const cuDate = ['citit', 'cine', 'oameni', 'timp', 'lucru', 'voce', 'whatsapp', 'prioritati', 'test', 'fundatie', 'castig'].some((z) => zone[z] !== null);
  const inceput = cuDate || Object.values(note).some((n) => n && n.merge === true) || (fisa.onboarding && fisa.onboarding !== 'de-facut');
  const m = minim(personal, inceput);
  return {
    contract: CONTRACT,
    asistent: { personaj: fisa.personaj ? String(fisa.personaj) : null },
    om: { nume: membru.nume ? String(membru.nume) : null },
    // o unealtă încercată (merge sau nu) e deja ceva de arătat: panoul nu mai e gol (proba paginii, 48a)
    gol: !cuDate && !m.gata && !['email', 'calendar', 'drive', 'whatsapp'].some((u) => note[u]),
    final: m.gata === m.total,
    minim: m,
    ...zone,
  };
}

module.exports = { panou, afirmatie, campuri, sectiuni, oameni, cine, miza, prioritati, lucrul, fundatie, STARI, PASI, CONTRACT };
