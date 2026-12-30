'use strict';
// Modelul organizației, doar citire (planul rescrierii, §4): Sistemul Operațional (macroprocese, procese, activități)
// și Sistemul de Creștere (strategii, proiecte, livrabile), plus diviziile. Ierarhia e în antet, nu în foldere: un
// părinte poate lipsi oricând (proces fără macroproces, activitate fără pași, organizație fără nimic definit).
// Id-ul unui element e numele fișierului sau al folderului lui, fiindcă de acolo se compun căile; ce scrie antetul
// altfel apare la `verifica`. Un fișier care nu se poate citi nu oprește lista: apare tot la `verifica`.
// Din ceasul v1 vin cititul cadenței și al lui `verifica_la`, pașii de sub „## Pașii” și verificările registrului
// (rol fără fișă, gazdă care nu e om al locului), mutate pe proces și pe activitățile lui.

const fs = require('fs');
const path = require('path');
const { frontmatter } = require('./yaml');
const { ID, cale, dateLoc, membri, felulLocului } = require('./structura');

const FELURI_DE_LUCRU = ['manual', 'asistat', 'autonom'];
// Cine face o activitate în locul agentului cu unelte (`prin:`): programul somnului și, din 10 dec. (§19, 125),
// `scrie-omului`, programul care îi scrie omului pe un canal (`canal: slack | whatsapp`) rezultatul activității de dinainte.
const PRIN = ['somn', 'scrie-omului'];
const CANALE_PROGRAM = ['slack', 'whatsapp'];
const { cunoscuta, ORDINE, IMPLICITA } = require('./trepte');
const STARI_PROCES = ['activ', 'pauza', 'proba'];
const DECLANSATOARE = ['om', 'timp', 'email'];
const AUTOMATE = ['timp', 'email'];
const FERESTRE = { 'zi-lucratoare': 'în zi lucrătoare', noaptea: 'noaptea', oricand: 'oricând' };
const STARI_PROIECT = ['propus', 'activ', 'incheiat', 'oprit'];
const STARI_PROIECT_DESCHISE = ['propus', 'activ'];
// 1.17 (lucrul pregătit, raportul 105, §4.2): `propus`, doar într-un proiect propus pregătit de un agent; nu e o stare
// deschisă, deci livrabilul propus nu intră în nicio vedere de lucru până pornește proiectul.
const STARI_LIVRABIL = ['de_facut', 'in_lucru', 'de_acceptat', 'acceptat', 'anulat', 'propus'];
const STARI_LIVRABIL_DESCHISE = ['de_facut', 'in_lucru', 'de_acceptat'];
// Acțiunile care scot ceva din organizație: o activitate care citește din afară nu le poate avea (ce citește poate
// fi scris de oricine, iar agentul lucrează fără om de față).
// Acțiunile care trimit în afară, din orice pachet de conector: `trimite-…` și partajarea (§11).
const { trimiteInAfara: TRIMITE, problemeWeb } = require('./conectori');
const LIMITA_HARTA = 2500;
// Sistemul de lucru de bază (§3, §7) și singurul grup de procese de azi, cel al proceselor despre founderOS.
const BAZA = 'baza';
const GRUPURI = ['founderos'];

const eroare = (cod, mesaj) => Object.assign(new Error(mesaj), { cod });
// Obiectele organizației și promisiunea (metodologia 1.4), cerute la folosire: `obiecte.js` cere și el modelul.
const obiecte = () => require('./obiecte');
const eHarta = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const text = (v) => (v === null || v === undefined || eHarta(v) || Array.isArray(v) || String(v).trim() === '' ? null : String(v).trim());
const lista = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]).map(text).filter(Boolean);
const curat = (s, max = 600) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max);
const peRand = (s) => curat(s, 200);

// ---------- Cadența și verificarea emailului, ca în ceasul v1 ----------

// Rețeta 3 (1 dec.): și frecvențele pe luni mai rare (`luni`: din câte în câte luni) și „niciodata”, felul în care se
// oprește un proces periodic care nu se aplică organizației (hotărârea lui Liviu, 1 dec.): procesul rămâne în model, cu
// motivul lui (`declansator.motiv`), iar ceasul nu-l socotește niciodată scadent. Se repornește schimbându-i frecvența.
const PE_LUNI = { lunar: 1, trimestrial: 3, semestrial: 6, anual: 12 };
const CADENTE = ['zilnic', 'saptamanal', ...Object.keys(PE_LUNI), 'la-N-zile', 'niciodata'];
function cadenta(v) {
  if (v === 'zilnic') return { tip: 'zilnic', n: 1 };
  if (v === 'saptamanal') return { tip: 'saptamanal', n: 7 };
  if (Object.hasOwn(PE_LUNI, v)) return { tip: v, n: 30 * PE_LUNI[v], luni: PE_LUNI[v] };
  if (v === 'niciodata') return { tip: 'niciodata', n: null };
  const m = /^la-(\d{1,3})-zile$/.exec(String(v || ''));
  if (m && Number(m[1]) >= 2 && Number(m[1]) <= 365) return { tip: 'zile', n: Number(m[1]) };
  return null;
}
const peLuni = (c) => !!(c && c.luni);
// Frecvența pe limba omului: „lunar”, „la 3 zile”, „niciodată (nu rulează)”.
const TEXT_CADENTA = { zilnic: 'zilnic', saptamanal: 'săptămânal', lunar: 'lunar', trimestrial: 'trimestrial', semestrial: 'semestrial', anual: 'anual', niciodata: 'niciodată (nu rulează)' };
const textCadenta = (c) => (!c ? null : c.tip === 'zile' ? `la ${c.n} zile` : TEXT_CADENTA[c.tip]);

// Intervalul de ore al unui proces pe timp („7-9”: între 7 și 9; hotărârea arhitectului, 09) → { de, pana } sau null.
// Cel puțin o oră, în aceeași zi.
function ore(v) {
  const m = /^\s*(\d{1,2})\s*-\s*(\d{1,2})\s*$/.exec(String(v || ''));
  if (!m) return null;
  const de = Number(m[1]);
  const pana = Number(m[2]);
  return de >= 0 && pana <= 24 && pana > de ? { de, pana } : null;
}

// Ziua fixă a unui proces lunar („ziua: 1”; hotărârea arhitectului, 13) → 1–28 sau null.
function ziua(v) {
  const n = /^\s*\d{1,2}\s*$/.test(String(v == null ? '' : v)) ? Number(v) : NaN;
  return n >= 1 && n <= 28 ? n : null;
}

// „30m”, „4h”, „1d” → minute; cel puțin o oră, cât bate ceasul.
function minute(v) {
  const m = /^\s*(\d{1,4})\s*([mhd])\s*$/.exec(String(v || ''));
  if (!m) return null;
  const n = Number(m[1]) * { m: 1, h: 60, d: 1440 }[m[2]];
  return n >= 60 ? n : null;
}

// ---------- Corpul: secțiuni și pași ----------

// Textul de sub un titlu „## …”, până la următorul titlu de nivelul unu sau doi.
function sectiune(corp, tipar) {
  const m = new RegExp(`^##[ \\t]+(?:${tipar})[ \\t]*\\r?\\n([\\s\\S]*?)(?=^#{1,2}[ \\t]|$(?![\\s\\S]))`, 'm').exec(String(corp || '').normalize('NFC'));
  return m ? m[1].trim() : '';
}

const faraSectiune = (corp, tipar) => String(corp || '').normalize('NFC')
  .replace(new RegExp(`^##[ \\t]+(?:${tipar})[ \\t]*(?:\\r?\\n[\\s\\S]*?)?(?=^#{1,2}[ \\t]|$(?![\\s\\S]))`, 'm'), '').trim();

const TITLU_PASI = /^##[ \t]+Pa[sșş]ii?[ \t]*$/;
const PAS = /^\s*(?:[-*]|\d+[.)])\s+(?:\[[ xX]?\]\s+)?(.*\S)\s*$/;

// Desparte corpul în pașii de sub „## Pași” (sau „## Pașii”, cum le scria v1) și restul textului. Pași sunt rândurile
// secțiunii care încep cu „-”, „*” sau un număr; un rând indentat, imediat sub un pas, îl continuă. Orice alt rând,
// din secțiune sau din afara ei, e text. Fără secțiune, lista e goală: o activitate fără pași e permisă.
function desparte(corp) {
  const pasii = [];
  const rest = [];
  let gasita = false;
  let inSectiune = false;
  let inPas = false;
  for (const l of String(corp || '').normalize('NFC').split(/\r?\n/)) {
    if (/^#{1,2}[ \t]/.test(l)) {
      inSectiune = !gasita && TITLU_PASI.test(l);
      inPas = false;
      if (inSectiune) { gasita = true; continue; }
    }
    if (inSectiune) {
      const m = PAS.exec(l);
      if (m) { pasii.push(m[1]); inPas = true; continue; }
      if (inPas && /^\s+\S/.test(l)) { pasii[pasii.length - 1] += ` ${l.trim()}`; continue; }
      inPas = false;
    }
    rest.push(l);
  }
  return { pasi: pasii.map((x) => curat(x, 300)), rest: rest.join('\n').replace(/\n{3,}/g, '\n\n').trim() };
}

// Pașii unei activități sau ai unui livrabil: devin checklistul taskului.
const pasi = (corp) => desparte(corp).pasi;

// ---------- Cititul fișierelor ----------

// Suprapunerea (diagrama procesului, partea a doua; docs/diagrama-procesului.md): câteva fișiere ale modelului citite
// din altă parte decât din loc, doar cât ține o citire. Așa se citește o propunere (copia procesului pe care o schimbă
// agentul, ținută în afara locului) și procesul de la o dată din trecut (fișierele lui din Git). `null` înseamnă că
// fișierul nu există în varianta citită. Citirea e sincronă, deci suprapunerea nu se amestecă cu altă citire.
let SUPRA = null;
const cheieLoc = (loc) => { const r = path.resolve(loc); return process.platform === 'win32' ? r.toLowerCase() : r; };
const suprapuse = (loc) => (SUPRA && SUPRA.loc === cheieLoc(loc) ? SUPRA.fisiere : null);

// `fisiere`: { '<cale relativă, cu />': text | null }. Întoarce ce întoarce `fn`.
function cuSuprapunere(loc, fisiere_, fn) {
  const inainte = SUPRA;
  SUPRA = { loc: cheieLoc(loc), fisiere: new Map(Object.entries(fisiere_ || {}).map(([k, v]) => [String(k).replace(/\\/g, '/'), v === null || v === undefined ? null : String(v)])) };
  try { return fn(); } finally { SUPRA = inainte; }
}

function citesteText(loc, rel) {
  const s = suprapuse(loc);
  if (s && s.has(rel)) { if (s.get(rel) === null) throw new Error('fișierul nu există'); return s.get(rel); }
  return fs.readFileSync(path.join(loc, rel), 'utf8');
}

// Elementele unui folder: fișierele `.md`. Varianta lăsată de sincronizare (`<id>.varianta-<om>-<zi>.md`) nu e un
// al doilea element.
function fisiere(loc, rel) {
  const dir = path.join(loc, rel);
  const bun = (nume) => nume.endsWith('.md') && !nume.includes('.varianta-');
  const out = new Set(fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).filter((f) => f.isFile() && bun(f.name)).map((f) => f.name.slice(0, -3)) : []);
  const s = suprapuse(loc);
  if (s) for (const [k, v] of s) {
    if (path.posix.dirname(k) !== rel || !bun(path.posix.basename(k))) continue;
    if (v === null) out.delete(path.posix.basename(k).slice(0, -3)); else out.add(path.posix.basename(k).slice(0, -3));
  }
  return [...out].sort();
}

function foldere(loc, rel) {
  const dir = path.join(loc, rel);
  const out = new Set(fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).filter((f) => f.isDirectory()).map((f) => f.name) : []);
  const s = suprapuse(loc);
  if (s) for (const [k, v] of s) if (v !== null && k.startsWith(`${rel}/`) && k.slice(rel.length + 1).includes('/')) out.add(k.slice(rel.length + 1).split('/')[0]);
  return [...out].sort();
}

function exista(loc, rel) {
  const s = suprapuse(loc);
  if (s && s.has(rel)) return s.get(rel) !== null;
  if (s && [...s].some(([k, v]) => v !== null && k.startsWith(`${rel}/`))) return true;
  return fs.existsSync(path.join(loc, rel));
}

// Antetul așa cum e scris, ținut lângă element pentru `verifica` (id-ul din antet, câmpurile necitite), fără să
// încarce forma pe care o văd ceilalți.
const BRUT = new WeakMap();

// Citește un element; `face` îi dă forma. Un fișier care nu se poate citi se adună la `erori` și lista merge mai departe.
function unul(loc, rel, face, erori) {
  try {
    const { date, corp } = frontmatter(citesteText(loc, rel));
    const d = eHarta(date) ? date : {};
    const el = face(d, corp || '');
    BRUT.set(el, d);
    return el;
  } catch (e) {
    if (erori) erori.push(`${rel}: nu se poate citi (${e.message})`);
    return null;
  }
}

// ---------- Macroprocese, divizii, strategii ----------

const simple = (dir, caleDe, face) => (loc, erori) => fisiere(loc, dir)
  .map((id) => unul(loc, caleDe(id), (d, corp) => ({ id, titlu: text(d.titlu) || id, ...face(d, corp), cale: caleDe(id) }), erori)).filter(Boolean);

// `responsabil` (metodologia 1.3, §2; memoria organizației, P1): `om:<id>` sau `rol:<id>`, null când nu e scris;
// cel mai apropiat responsabil, cu urcarea, îl socotește `responsabil.js`
// `procese` (hotărârea lui Liviu, 13 dec., macheta s; §7): procesele macroprocesului, în ordinea fluxului, scrise de om;
// opțional. Fără listă (sau cu una goală), null: macroprocesul rămâne cum era (harta cu trimiteri). Ce se deduce din
// listă (obiectul de pe săgeată, nepotrivirile) e în `flux.js`.
const citesteMacroprocese = simple(cale.macroprocese(), cale.macroproces, (d, corp) => ({ cod: text(d.cod), responsabil: text(d.responsabil), procese: lista(d.procese).length ? lista(d.procese) : null, scop: corp.trim() }));
const citesteDivizii = simple('divizii', cale.divizie, (d) => ({ responsabil: text(d.responsabil) }));
// 1.4: strategia se scrie și prin contract, deci are versiune (un fișier scris de mână, fără ea, e la 1).
// Elementele din metodologia 1.3, §7 (29 nov.): obiectivul cu măsura, ținta și orizontul, revizuirea și starea, în antet;
// „De ce” și „Direcția”, secțiuni în corp. Toate opționale: un fișier vechi, doar cu titlul și descrierea, rămâne valid.
// `descriere` e textul corpului din afara celor două secțiuni.
const SECTIUNE_DE_CE = 'De ce';
const SECTIUNE_DIRECTIA = 'Direc[țţt]ia';
const STARI_STRATEGIE = ['activa', 'pauza', 'incheiata'];
const REVIZUIRI = ['lunar', 'trimestrial', 'semestrial', 'anual'];
const formaStrategie = (d, corp) => ({
  responsabil: text(d.responsabil), obiectiv: text(d.obiectiv), masura: text(d.masura), tinta: text(d.tinta), orizont: text(d.orizont),
  revizuire: text(d.revizuire), stare: text(d.stare) || 'activa',
  deCe: sectiune(corp, SECTIUNE_DE_CE), directia: sectiune(corp, SECTIUNE_DIRECTIA),
  descriere: faraSectiune(faraSectiune(corp, SECTIUNE_DE_CE), SECTIUNE_DIRECTIA), versiune: versiunea(d),
});
const citesteStrategii = simple(cale.strategii(), cale.strategie, formaStrategie);

// Responsabilul organizației, din `loc.yaml` (`responsabil: om:<id>`); null când nu e scris.
const responsabilOrganizatie = (loc) => text(dateLoc(loc).responsabil);

// Macroprocesele, în ordinea codului lor (MP01…), apoi a id-ului.
const macroprocese = (loc) => citesteMacroprocese(loc).sort((a, b) => (a.cod || '~').localeCompare(b.cod || '~') || a.id.localeCompare(b.id));
const divizii = (loc) => citesteDivizii(loc);
const strategii = (loc) => citesteStrategii(loc);

// ---------- Procese și activități ----------

function declansator(v) {
  const d = eHarta(v) ? v : { fel: v };
  return {
    fel: text(d.fel) || 'om', cadenta: text(d.cadenta), fereastra: text(d.fereastra), ore: text(d.ore), ziua: text(d.ziua), de_la: text(d.de_la),
    subiect_contine: text(d.subiect_contine), verifica_la: text(d.verifica_la), casuta: text(d.casuta),
    // rețeta 3: la timp, rularea pornește modelul doar când măsurătoarea numită dă ceva (`nucleu/masuratori.js`)
    // o listă (`[goluri-model, de-discutat]`, raportul 119) se ține ca text cu virgule: „goluri-model, de-discutat”
    doar_daca: Array.isArray(d.doar_daca) ? (d.doar_daca.map(text).filter(Boolean).join(', ') || null) : text(d.doar_daca),
    // rețeta 3: de ce frecvența asta (la „niciodata”, de ce nu rulează), într-un rând; al locului, ca frecvența
    motiv: text(d.motiv),
  };
}

// ---------- Diagrama procesului (docs/diagrama-procesului.md, punctul 5; 17 nov.) ----------
// Doar adăugiri: un proces scris înainte rămâne valid. Cei din afară (`din_afara`), sfârșiturile (`sfarsituri`),
// fazele (`faze`), la subproces responsabilul, rezultatul și eticheta; la activitate `asteapta` și `decizie`.

const FELURI_SFARSIT = ['rezultat', 'fara-rezultat'];
const FELURI_IESIRE = ['mai-departe', 'subproces', 'sfarsit', 'proces', 'decizie', 'cheama'];
const harti = (v) => (Array.isArray(v) ? v : []).filter(eHarta);

// Unde duce o ieșire a unei decizii, scrisă `duce: mai-departe | subproces:<id> | sfarsit:<id> | proces:<id> | cheama:<id>`.
// Una necitită are `fel: null` și textul scris, ca `verifica` s-o poată spune.
function duce(v) {
  const s = text(v);
  if (s === 'mai-departe') return { fel: 'mai-departe', id: null, scris: s };
  const m = /^(subproces|sfarsit|proces|cheama):([a-z0-9][a-z0-9-]*)$/.exec(s || '');
  return m ? { fel: m[1], id: m[2], scris: s } : { fel: null, id: null, scris: s };
}

// 30 dec. (granița cu cei din afară, §19, 163; metodologia 1.10): ce pleacă la cineva din afară, de la o activitate sau, ca
// gest mic, de pe ieșirea unei decizii: `trimite: { cui: <din_afara>, ce: "…" }` sau `{ cui, obiect, stare }`. Null fără el;
// o formă necitită rămâne cu ce s-a înțeles, ca `verifica` s-o poată spune.
function trimite(v) {
  if (v === null || v === undefined) return null;
  const d = eHarta(v) ? v : { ce: v };
  return { cui: text(d.cui), ce: text(d.ce), obiect: text(d.obiect), stare: text(d.stare) };
}
// Ce se trimite, ca text de arătat: textul scris, altfel obiectul, cu numele lui („Mostre”, „Ofertă (trimisă)”).
function ceTrimite(loc, t) {
  if (!t) return null;
  return t.ce || (t.obiect ? obiecte().rezolva(obiecte().obiecte(loc), t).text : null);
}
// Unde se încheie un subproces, scris în `apoi`: o activitate principală sau, din 30 dec., un sfârșit (`sfarsit:<id>`).
const sfarsitDin = (v) => { const m = /^sfarsit:([a-z0-9][a-z0-9-]*)$/.exec(text(v) || ''); return m ? m[1] : null; };

// 20 dec. (decizie după decizie, §19, 157): o ieșire poate duce la altă decizie, scrisă sub ea (`decizie:` în locul lui
// `duce:`), cu întrebarea, cine o ia și ieșirile ei; cel mult trei romburi la rând.
const ROMBURI_LA_RAND = 3;
function decizie(v, nivel = 0) {
  if (!eHarta(v)) return null;
  // `criteriu` (metodologia 1.4, §3): după ce se alege, ca decizia să se ia acolo unde e informația; opțional
  return {
    intrebare: text(v.intrebare), ia: text(v.ia), criteriu: text(v.criteriu),
    iesiri: harti(v.iesiri).map((e) => {
      const urm = eHarta(e.decizie) && nivel < ROMBURI_LA_RAND - 1 ? decizie(e.decizie, nivel + 1) : null;
      const gest = trimite(e.trimite);
      const plus = gest ? { trimite: gest } : {};
      if (urm) return { eticheta: text(e.eticheta), duce: { fel: 'decizie', id: null, scris: 'decizie' }, decizie: urm, ...plus };
      return { eticheta: text(e.eticheta), duce: eHarta(e.decizie) ? { fel: null, id: null, scris: 'decizie (prea multe romburi la rând)' } : duce(e.duce), ...plus };
    }),
  };
}

// Deciziile unei activități: prima și cele de după ea, în ordine.
function deciziile(d) {
  return !d ? [] : [d, ...d.iesiri.flatMap((e) => (e.duce.fel === 'decizie' ? deciziile(e.decizie) : []))];
}
// Ieșirile de la capăt ale unei decizii (cele care nu duc la altă decizie), fiecare cu drumul ei de răspunsuri:
// eticheta e drumul întreg, „da › nu”; la o singură decizie, eticheta ei, ca până acum. Asta alege cine închide taskul.
const SEP_DRUM = ' › ';
// 30 dec.: `gesturi`, ce se trimite cuiva din afară pe drumul acesta (`trimite` al fiecărei ieșiri de pe el), doar când e ceva.
function iesiriFinale(d, drum = [], gesturi = []) {
  if (!d) return [];
  return d.iesiri.flatMap((e) => {
    const g = e.trimite ? [...gesturi, e.trimite] : gesturi;
    return e.duce.fel === 'decizie'
      ? iesiriFinale(e.decizie, [...drum, e.eticheta], g)
      : [{ ...e, eticheta: [...drum, e.eticheta].join(SEP_DRUM), drum: [...drum, e.eticheta], ...(g.length ? { gesturi: g } : {}) }];
  });
}

// Procedura împărțită pe pași (raportul 31a): sub „## Procedura”, câte un „### 1. Titlu” pe pas, cu același număr ca
// pasul din „## Pași”, ca un clic pe pas să ducă la partea lui. Fără asemenea titluri, lista e goală.
function pasiProcedurii(procedura) {
  const out = [];
  let cur = null;
  for (const l of String(procedura || '').split(/\r?\n/)) {
    const m = /^###[ \t]+(?:(\d{1,3})[.)][ \t]*)?(.*\S)?[ \t]*$/.exec(l);
    if (m) { cur = { numar: m[1] ? Number(m[1]) : out.length + 1, titlu: curat(m[2] || '', 200), text: '' }; out.push(cur); continue; }
    if (cur) cur.text += `${l}\n`;
  }
  return out.map((x) => ({ ...x, text: x.text.trim() }));
}

function formaProces(id, d) {
  const dec = declansator(d.declansator);
  return {
    id, titlu: text(d.titlu) || id, macroproces: text(d.macroproces), divizie: text(d.divizie), responsabil: text(d.responsabil), stare: text(d.stare) || 'activ',
    rezultat: text(d.rezultat), declansator: dec,
    // 30 dec. (§19, 163): prin ce poate porni procesul, fiecare cu cel care îl pornește (cineva din afară sau un rol), pentru
    // oameni și pentru diagramă; `declansator` rămâne al programului și al ceasului, singurul care poate fi automat
    declansatoare: harti(d.declansatoare).map((x) => ({ id: text(x.id), titlu: text(x.titlu) || text(x.id), cine: text(x.cine) })),
    // §7 (17 nov.): unde îi stau cazurile; lipsa înseamnă sistemul de lucru de bază. `grup: founderos`: proces despre program.
    sistemDeLucru: text(d.sistem_de_lucru) || BAZA, adresaCazuri: text(d.adresa_cazuri), grup: text(d.grup),
    // modelul cu care ceasul rulează activitățile autonome ale procesului (13); fără el, cel din loc.yaml, apoi al contului
    model: text(d.model),
    // data apariției în loc (ceasul în cloud, §8a punctul 12), pusă de program la primul commit al procesului
    creatLa: d.creat_la instanceof Date ? d.creat_la.toISOString() : text(d.creat_la),
    // gazda are sens doar la declanșator automat; nespusă, e organizația (administratorul agenților)
    gazda: text(d.gazda) || (AUTOMATE.includes(dec.fel) ? 'organizatie' : null),
    activitati: [...new Set(lista(d.activitati))],
    subprocese: (Array.isArray(d.subprocese) ? d.subprocese : []).filter(eHarta)
      .map((s) => ({
        id: text(s.id), titlu: text(s.titlu), dupa: text(s.dupa), cand: text(s.cand), activitati: [...new Set(lista(s.activitati))],
        // `apoi`: activitatea principală la care se întoarce; `sfarsit` (30 dec., `apoi: sfarsit:<id>`): sfârșitul la care
        // se încheie cazul după ultima lui activitate, fără o decizie de umplutură
        apoi: sfarsitDin(s.apoi) ? null : text(s.apoi), sfarsit: sfarsitDin(s.apoi),
        // diagrama (17 nov.): cine răspunde de subproces (un rol), rezultatul lui intermediar, textul scurt de pe săgeată
        responsabil: text(s.responsabil), rezultat: text(s.rezultat), eticheta: text(s.eticheta),
      })),
    // 30 dec. (§19, 164; metodologia 1.11): procesele chemate: există și singure, cu responsabilul și cazurile lor, iar cazul
    // de aici le așteaptă rezultatul. `dupa` (activitatea principală după care se cheamă; din ieșirea unei decizii,
    // `duce: cheama:<id>`, lipsește), `cand` (doar când o cere cine închide taskul; fără el, de fiecare dată), `apoi` ca la
    // subproces (fără el, activitatea următoare) și `trimite`, ce primește cineva din afară de la procesul chemat.
    chemate: harti(d.procese_chemate).map((x) => ({
      id: text(x.id) || text(x.proces), proces: text(x.proces), dupa: text(x.dupa), cand: text(x.cand), eticheta: text(x.eticheta),
      apoi: sfarsitDin(x.apoi) ? null : text(x.apoi), sfarsit: sfarsitDin(x.apoi), trimite: trimite(x.trimite),
    })),
    dinAfara: harti(d.din_afara).map((x) => ({ id: text(x.id), titlu: text(x.titlu) || text(x.id) })),
    sfarsituri: harti(d.sfarsituri).map((x) => ({ id: text(x.id), titlu: text(x.titlu) || text(x.id), fel: text(x.fel) || 'fara-rezultat', proces: text(x.proces) })),
    faze: harti(d.faze).map((x) => ({ id: text(x.id), titlu: text(x.titlu) || text(x.id), activitati: [...new Set(lista(x.activitati))] })),
    // 2.42.0 (contractul 1.27; docs/diagrama-procesului.md, punctul 3): ordinea benzilor rolurilor pe diagramă, scrisă de
    // program la prima schimbare făcută cu mouse-ul, ca benzile să nu se mute singure; rolurile nescrise vin după ea
    benzi: [...new Set(lista(d.benzi))].filter((x) => ID.test(x)),
    // partea a doua (17 nov.): ce a ghicit agentul, cu întrebarea lui; `la` e `subproces:<id>`, `activitate:<id>` sau lipsește (procesul)
    nesigur: nesiguranta(d.nesigur, true),
    cale: cale.proces(id),
  };
}

const citesteProcese = (loc, erori) => foldere(loc, cale.procese()).filter((id) => exista(loc, cale.proces(id)))
  .map((id) => unul(loc, cale.proces(id), (d) => formaProces(id, d), erori)).filter(Boolean);

const procese = (loc) => citesteProcese(loc);

function proces(loc, id) {
  const rel = ID.test(String(id)) ? cale.proces(id) : null;
  if (!rel || !exista(loc, rel)) throw eroare('lipsa', `Nu există procesul „${id}”.`);
  const erori = [];
  const p = unul(loc, rel, (d) => formaProces(id, d), erori);
  if (!p) throw eroare('validare', erori[0]);
  return p;
}

// Sistemele de lucru declarate în `loc.yaml` (treapta „știe unde”, tranșa A, §7): { <id>: { nume, adresa } }.
function sistemeDeLucru(loc) {
  const s = dateLoc(loc).sisteme_de_lucru;
  const out = {};
  if (!eHarta(s)) return out;
  for (const [id, v] of Object.entries(s)) {
    const d = eHarta(v) ? v : { nume: v };
    out[id] = { nume: text(d.nume) || id, adresa: text(d.adresa) };
  }
  return out;
}

// Unde se lucrează cazurile unui proces: { id, nume, adresa, declarat }. La baza, Zona de lucru (sau chatul);
// la altul, numele și adresa din `loc.yaml`, cu adresa procesului înaintea celei a sistemului.
function sistemulProcesului(loc, p, sisteme = sistemeDeLucru(loc)) {
  if (p.sistemDeLucru === BAZA) return { id: BAZA, nume: 'Zona de lucru', adresa: null, declarat: true };
  const s = sisteme[p.sistemDeLucru];
  return { id: p.sistemDeLucru, nume: s ? s.nume : p.sistemDeLucru, adresa: p.adresaCazuri || (s ? s.adresa : null), declarat: !!s };
}

// Activitățile numite în proces, în ordine: principalele, apoi ale subproceselor. [{ id, subproces }]
function ordinea(p) {
  const vazute = new Set();
  const out = [];
  const pune = (id, subproces) => { if (!vazute.has(id)) { vazute.add(id); out.push({ id, subproces }); } };
  for (const a of p.activitati) pune(a, null);
  for (const s of p.subprocese) for (const a of s.activitati) pune(a, s.id);
  return out;
}

function formaActivitate(procesId, id, subproces, d, corp) {
  return {
    id, proces: procesId, subproces, titlu: text(d.titlu) || id, rol: text(d.rol),
    // metodologia 1.4, §3a: `intrare` și `rezultat` pot numi obiecte (`intrari`, `rezultate`: [{ obiect, stare }]), iar
    // rezultatul predat altui rol are `criteriuPredare`; textul liber rămâne (nucleu/obiecte.js)
    felDeLucru: text(d.fel_de_lucru) || 'asistat', ...obiecte().campuriActivitate(d),
    // `unelte_daca_exista` (26 nov.) e retras din 10 dec. (hotărârea lui Liviu, §19, 123): o unealtă e cerută sau nu e.
    // Rulării nu i se dă nicio unealtă din el; `dacaExistaRetras` îl ține doar ca `verifica` să-l spună.
    unelte: lista(d.unelte_permise), dacaExistaRetras: lista(d.unelte_daca_exista),
    citesteDinAfara: d.citeste_din_afara === true,
    // site-urile de pe care activitatea cu `citeste-web` deschide pagini (27 nov.); căutarea pe internet nu le cere
    surseWeb: lista(d.surse_web).map((s) => String(s).trim().toLowerCase()),
    termenZile: Number.isInteger(d.termen_zile) && d.termen_zile >= 0 ? d.termen_zile : null,
    pasi: pasi(corp), procedura: sectiune(corp, 'Procedura'), cale: cale.activitate(procesId, id),
    // diagrama (17 nov.): pe cine din afară așteaptă activitatea, decizia ei și procedura împărțită pe pași
    // 30 dec.: și ce primește cineva din afară de la ea
    asteapta: text(d.asteapta), trimite: trimite(d.trimite), decizie: decizie(d.decizie), pasiProcedurii: pasiProcedurii(sectiune(corp, 'Procedura')),
    nesigur: nesiguranta(d.nesigur, false),
    // cine face activitatea autonomă în locul agentului cu unelte (docs/memoria-agentilor.md §6): `somn`, programul
    // somnului, care cheamă modelul ca pe o funcție
    prin: text(d.prin),
    canal: text(d.canal),
  };
}

// `nesigur` (diagrama, partea a doua): ce a scris agentul fără să i se fi spus, ghicit, fiecare cu întrebarea pentru om:
// `[{ parte: rol | loc | decizie | titlu | …, intrebare, la }]`. Un rând fără întrebare nu e o nesiguranță.
function nesiguranta(v, cuLa) {
  return harti(v).map((x) => ({ parte: text(x.parte), intrebare: text(x.intrebare), ...(cuLa ? { la: text(x.la) } : {}) })).filter((x) => x.intrebare);
}

// Unde duce, în proces, ieșirea `e` a deciziei activității `a` (pentru ștafetă și pentru aplicații): subprocesul,
// sfârșitul sau procesul numit, ori null când ieșirea nu se citește sau trimite la ceva ce nu există.
function tintaIesirii(p, e) {
  const d = e && e.duce;
  if (!d || !d.fel) return null;
  if (d.fel === 'mai-departe') return { fel: d.fel };
  if (d.fel === 'subproces') { const s = p.subprocese.find((x) => x.id === d.id); return s ? { fel: d.fel, subproces: s } : null; }
  if (d.fel === 'sfarsit') { const s = p.sfarsituri.find((x) => x.id === d.id); return s ? { fel: d.fel, sfarsit: s } : null; }
  if (d.fel === 'cheama') { const c = p.chemate.find((x) => x.id === d.id); return c && c.proces && c.proces !== p.id ? { fel: d.fel, chemat: c } : null; }
  return d.id && d.id !== p.id ? { fel: d.fel, proces: d.id } : null;
}

// Golurile unui proces (docs/diagrama-procesului.md, punctul 4): ce nu spune modelul, calculat din el. Un proces cu
// goluri e valid; „opreste” sunt cele care opresc lucrul unui caz (nu se știe cine face sau unde merge cazul), celelalte
// sunt „de lămurit”. Fiecare are elementul la care stă (cheia din contract), partea lui (`decizie`, `rol`) și o
// singură întrebare, în cuvinte obișnuite. `activ` sunt activitățile procesului deja citite (altfel se citesc).
// 19 dec.: și golurile citite din cazurile procesului (`goluriCazuri`); `executie` ({ cazuri, taskuri }) sunt cazurile și
// taskurile locului, când sunt deja citite; `false`, fără ele.
function goluri(loc, p, activ = activitatileProcesului(loc, p), executie = null) {
  const G = [];
  const pune = (grav, element, parte, intrebare) => G.push({ grav, element, parte, intrebare });
  const A = new Map(activ.map((a) => [a.id, a]));
  const afara = new Set(p.dinAfara.map((x) => x.id));
  const roluri = new Map();
  const folosit = (rol, deOm) => { if (rol && !afara.has(rol)) roluri.set(rol, roluri.get(rol) || deOm); };
  for (const x of ordinea(p)) {
    const a = A.get(x.id);
    if (!a) continue;
    const ka = `activitate:${p.id}/${a.id}`;
    // într-un proces despre founderOS, activitatea fără rol e a administratorului agenților, cu voie (§8): nu oprește
    if (!a.rol) pune(p.grup === 'founderos' ? 'lamurit' : 'opreste', ka, 'rol', `Cine face „${a.titlu}”?`);
    else folosit(a.rol, a.felDeLucru !== 'autonom');
    if (a.felDeLucru === 'autonom' && !a.unelte.length) pune('lamurit', ka, null, `Cu ce unelte lucrează asistentul la „${a.titlu}”?`);
    const primeste = (t, parte, unde) => { if (t && t.cui && !t.ce && !t.obiect) pune('lamurit', ka, parte, `Ce primește „${(p.dinAfara.find((y) => y.id === t.cui) || { titlu: t.cui }).titlu}” ${unde}?`); };
    primeste(a.trimite, null, `de la „${a.titlu}”`);
    if (!a.decizie) continue;
    for (const d of deciziile(a.decizie)) for (const e of d.iesiri) primeste(e.trimite, 'decizie', `la răspunsul „${e.eticheta || '?'}”`);
    for (const d of deciziile(a.decizie)) {
      if (d.ia) folosit(d.ia, false);
      // 30 dec.: decizia de umplutură de la capătul unui subproces, cu o singură ieșire, spre un sfârșit
      const sfU = d.iesiri.length === 1 && d === a.decizie ? tintaIesirii(p, d.iesiri[0]) : null;
      const subU = sfU && sfU.fel === 'sfarsit' ? p.subprocese.find((s) => s.activitati[s.activitati.length - 1] === a.id) : null;
      if (subU) pune('lamurit', ka, 'decizie', `„${d.intrebare || a.titlu}” are o singură ieșire, spre „${sfU.sfarsit.titlu}”. Scoatem decizia și lăsăm subprocesul să se încheie acolo?`);
      else if (d.iesiri.length < 2) pune('lamurit', ka, 'decizie', `Ce se întâmplă dacă răspunsul la „${d.intrebare || a.titlu}” nu e „${(d.iesiri[0] || {}).eticheta || 'da'}”?`);
      // regula rombului (§19, 157): o singură întrebare; răspunsurile la ea pot fi mai multe („Ce răspunde clientul?”)
      if ((String(d.intrebare || '').match(/\?/g) || []).length >= 2) pune('lamurit', ka, 'decizie', `„${d.intrebare}” pune două întrebări într-un romb. Le despărțim în două decizii, una după alta?`);
      for (const e of d.iesiri) if (e.duce.fel !== 'decizie' && !tintaIesirii(p, e)) pune('opreste', ka, 'decizie', `Unde duce ieșirea „${e.eticheta || '?'}” a deciziei „${d.intrebare || a.titlu}”?`);
    }
  }
  const dinDecizii = new Set(activ.flatMap((a) => iesiriFinale(a.decizie)).filter((e) => e.duce.fel === 'subproces').map((e) => e.duce.id));
  for (const s of p.subprocese.filter((x) => x.id)) {
    const ks = `subproces:${p.id}/${s.id}`;
    const nume = s.titlu || s.cand || s.id;
    if (!s.responsabil) pune('lamurit', ks, 'rol', `Cine răspunde de subprocesul „${nume}”?`);
    else folosit(s.responsabil, false);
    if (!s.cand) pune('lamurit', ks, null, `Când se aplică subprocesul „${nume}”?`);
    if (!s.apoi && !s.sfarsit && !s.dupa && !dinDecizii.has(s.id)) pune('lamurit', ks, null, `De unde pleacă și unde se întoarce cazul după subprocesul „${nume}”?`);
  }
  // procesele chemate (30 dec.): de unde se cheamă și cine răspunde de ele
  const chemateDinDecizii = new Set(activ.flatMap((a) => iesiriFinale(a.decizie)).filter((e) => e.duce.fel === 'cheama').map((e) => e.duce.id));
  for (const c of p.chemate) {
    const q = c.proces && ID.test(c.proces) && exista(loc, cale.proces(c.proces)) ? unul(loc, cale.proces(c.proces), (d) => formaProces(c.proces, d), []) : null;
    if (!q) continue;
    if (!c.dupa && !chemateDinDecizii.has(c.id)) pune('lamurit', `proces:${p.id}`, null, `După ce activitate chemăm procesul „${q.titlu}”?`);
    if (!q.responsabil) pune('lamurit', `proces:${p.id}`, null, `Cine răspunde de procesul „${q.titlu}”, pe care îl chemăm de aici?`);
    if (c.trimite && c.trimite.cui && !c.trimite.ce && !c.trimite.obiect) pune('lamurit', `proces:${p.id}`, null, `Ce primește „${(p.dinAfara.find((y) => y.id === c.trimite.cui) || { titlu: c.trimite.cui }).titlu}” de la procesul „${q.titlu}”?`);
  }
  for (const [rol, deOm] of roluri) {
    const f = fisa(loc, rol);
    if (!f) pune('opreste', `rol:${rol}`, 'rol', `Rolul „${rol}” nu are fișă. Cine e și ce face?`);
    else if (!titulari(loc, rol).length) pune(deOm ? 'opreste' : 'lamurit', `rol:${rol}`, 'rol', `Cine e titularul rolului „${text(f.functie) || rol}”?`);
  }
  for (const x of p.declansatoare) if (x.id && !x.cine) pune('lamurit', `proces:${p.id}`, null, `Cine pornește „${p.titlu}” prin „${x.titlu}”?`);
  if (!p.rezultat && !p.sfarsituri.some((s) => s.fel === 'rezultat')) pune('lamurit', `proces:${p.id}`, null, `Cu ce se termină „${p.titlu}” când merge bine?`);
  // partea a doua: ce a ghicit agentul („nesigur”), cu întrebarea lui; pe diagramă tot „?”
  const parte = (x) => (['rol', 'decizie'].includes(x) ? x : null);
  for (const x of ordinea(p)) for (const n of (A.get(x.id) || { nesigur: [] }).nesigur) pune('nesigur', `activitate:${p.id}/${x.id}`, parte(n.parte), n.intrebare);
  for (const n of p.nesigur) {
    const m = /^(subproces|activitate):([a-z0-9][a-z0-9-]*)$/.exec(n.la || '');
    pune('nesigur', m ? `${m[1]}:${p.id}/${m[2]}` : `proces:${p.id}`, parte(n.parte), n.intrebare);
  }
  // metodologia 1.4, §3a: obiectele activităților și predările dintre roluri (nucleu/obiecte.js), tot „de lămurit”
  G.push(...obiecte().goluriProces(loc, p, activ));
  if (executie !== false) G.push(...goluriCazuri(loc, p, executie || undefined));
  return G;
}

// 19 dec. (arhitectura cazului fără activități, punctele 5, 8 și 9): ce spun cazurile despre proces, „de lămurit”, la
// proces. Pragurile sunt ale programului, nu setări (alegerea arhitectului, 16.1).
const PRAG_CAZURI_INCHISE = 5;
const PRAG_IN_AFARA = 3;
const ZILE_IN_AFARA = 30;
// „3 cazuri”, „20 de cazuri”: după 20, numărul cere „de”.
const cazuriText = (n) => `${n} ${n % 100 >= 20 || (n >= 100 && n % 100 === 0) ? 'de ' : ''}cazuri`;
function goluriCazuri(loc, p, { cazuri: toate, taskuri: taskurile, acum = new Date() } = {}) {
  let C = toate;
  let T = taskurile;
  try {
    if (!C) C = require('./cazuri').toate(loc);
    if (!T) T = require('./taskuri').toate(loc);
  } catch { return []; }
  const ale = C.filter((c) => c.proces === p.id);
  if (!ale.length) return [];
  const G = [];
  const pune = (intrebare) => G.push({ grav: 'lamurit', element: `proces:${p.id}`, parte: null, intrebare });
  const inchise = ale.filter((c) => c.stare === 'inchis').length;
  if (!p.activitati.length && inchise >= PRAG_CAZURI_INCHISE) pune(`${cazuriText(inchise)} închise și nicio activitate: procesul se poate scrie din ele.`);
  const prag = acum.getTime() - ZILE_IN_AFARA * 86400000;
  const afara = ale.filter((c) => c.in_afara && c.in_afara.raspuns !== 'trecut' && Date.parse(c.deschis_la) >= prag);
  if (afara.length >= PRAG_IN_AFARA) {
    const s = sistemeDeLucru(loc)[afara[0].in_afara.sistem];
    pune(`${cazuriText(afara.length)} lucrate în afara ${s ? s.nume : afara[0].in_afara.sistem} în ultimele ${ZILE_IN_AFARA} de zile: de hotărât unde stă procesul.`);
  }
  // un caz deschis care stă pe o activitate care nu mai e numită în proces: un task deschis al ei sau, fără niciun task
  // deschis al unei activități, ultimul încheiat (S266: taskul activității scoase s-a închis, cazul a rămas deschis)
  const numite = new Set(ordinea(p).map((x) => x.id));
  const DESCHIS = ['de_facut', 'in_lucru', 'asteapta', 'de_verificat'];
  const stePeScoasa = (c) => {
    const ale_ = T.filter((t) => t.caz === c.id && t.activitate && !t.cos);
    const deschise = ale_.filter((t) => DESCHIS.includes(t.stare));
    if (deschise.length) return deschise.some((t) => !numite.has(t.activitate));
    const ultimul = [...ale_].sort((a, b) => String(a.creataLa).localeCompare(String(b.creataLa))).pop();
    return !!ultimul && !numite.has(ultimul.activitate);
  };
  const scoase = ale.filter((c) => c.stare === 'deschis' && stePeScoasa(c)).length;
  if (scoase === 1) pune('Un caz deschis stă pe o activitate care nu mai e în proces.');
  else if (scoase > 1) pune(`${cazuriText(scoase)} deschise stau pe o activitate care nu mai e în proces.`);
  return G;
}

// Golurile din cazuri ale tuturor proceselor organizației (fără cele despre founderOS), pentru `model.js verifica`.
function goluriDinCazuri(loc, executie) {
  let date = executie;
  try { date = date || { cazuri: require('./cazuri').toate(loc), taskuri: require('./taskuri').toate(loc) }; } catch { return []; }
  return procese(loc).filter((p) => p.grup !== 'founderos').flatMap((p) => goluriCazuri(loc, p, date));
}

// Când activitatea numește obiecte, `intrare` și `rezultat` sunt textul lor gata de arătat („Ofertă (ciornă)”).
const citesteActivitate = (loc, procesId, id, subproces, erori) => obiecte().cuTexte(loc, unul(loc, cale.activitate(procesId, id), (d, corp) => formaActivitate(procesId, id, subproces, d, corp), erori));

// Activitățile unui proces, în ordinea din `proces.md`. Una numită acolo, dar fără fișier, lipsește din listă (și
// apare la `verifica`).
function activitatileProcesului(loc, p, erori) {
  return ordinea(p).filter((x) => ID.test(x.id) && exista(loc, cale.activitate(p.id, x.id)))
    .map((x) => citesteActivitate(loc, p.id, x.id, x.subproces, erori)).filter(Boolean);
}

// `procesul` e id-ul procesului (sau procesul deja citit).
const activitati = (loc, procesul) => activitatileProcesului(loc, eHarta(procesul) ? procesul : proces(loc, procesul));

function activitate(loc, procesId, id) {
  const rel = ID.test(String(procesId)) && ID.test(String(id)) ? cale.activitate(procesId, id) : null;
  if (!rel || !exista(loc, rel)) throw eroare('lipsa', `Nu există activitatea „${id}” în procesul „${procesId}”.`);
  let subproces = null;
  try { subproces = (ordinea(proces(loc, procesId)).find((x) => x.id === id) || {}).subproces || null; } catch { /* activitatea se citește și fără proces */ }
  const erori = [];
  const a = citesteActivitate(loc, procesId, id, subproces, erori);
  if (!a) throw eroare('validare', erori[0]);
  return a;
}

// Activitățile unui proces care doar duc rezultatul la om (`prin: scrie-omului`, ca „Spune-mi pe Slack”): taskul lor nu
// e niciodată rezultatul cazului, nici pe placă, nici la închidere (raportul 146b, 1). → Set de id-uri; gol la orice eroare.
function activitatiFaraRezultat(loc, procesId) {
  const r = new Set();
  let p;
  try { p = proces(loc, procesId); } catch { return r; }
  for (const id of new Set([...p.activitati, ...p.subprocese.flatMap((s) => s.activitati)])) {
    try { if (activitate(loc, procesId, id).prin === 'scrie-omului') r.add(id); } catch { /* lipsa ei o spune verifica */ }
  }
  return r;
}

// ---------- Proiecte și livrabile ----------

// Versiunea unui fișier scris prin comenzi (proiect, livrabil, observație), verificată la scriere ca la task (§13).
// Un fișier de dinainte, fără ea, e la versiunea 1.
const versiunea = (d) => (Number.isInteger(d.versiune) && d.versiune > 0 ? d.versiune : 1);

// 1.17 (lucrul pregătit, raportul 105, §4.2): vorbele omului din care a pornit un proiect pregătit, sub „## Din ce”,
// scrise ca citat („> ”, ca un rând care începe cu „#” să nu fie citit ca titlu); se citesc fără semnul citatului.
const dinCe = (corp) => sectiune(corp, 'Din ce').split('\n').map((l) => l.replace(/^> ?/, '')).join('\n').trim() || null;
const numarSau = (v) => (Number.isInteger(v) && v > 0 ? v : null);
// `pornit`: versiunile părților la „Pornește proiectul”, ca „Mă răzgândesc” să știe dacă s-a lucrat între timp.
function pornitDin(v) {
  if (!eHarta(v) || !text(v.la)) return null;
  const versiuni = (h) => Object.fromEntries(Object.entries(eHarta(h) ? h : {}).filter(([k, n]) => ID.test(k) && numarSau(n)));
  return { la: text(v.la), de: text(v.de), inceput: text(v.inceput), livrabile: versiuni(v.livrabile), taskuri: versiuni(v.taskuri) };
}

function formaProiect(id, d, corp) {
  return {
    id, titlu: text(d.titlu) || id, strategie: text(d.strategie), divizie: text(d.divizie), responsabil: text(d.responsabil),
    stare: text(d.stare) || 'activ', inceput: text(d.inceput), conditii: text(d.conditii_finalizare),
    // o etapă e scrisă cu id-ul sau, din contractul 1.4, ca { id, titlu }
    etape: [...new Set((Array.isArray(d.etape) ? d.etape : d.etape == null ? [] : [d.etape]).map((e) => text(eHarta(e) ? e.id : e)).filter(Boolean))],
    titluriEtape: Object.fromEntries((Array.isArray(d.etape) ? d.etape : []).filter((e) => eHarta(e) && text(e.id) && text(e.titlu)).map((e) => [text(e.id), text(e.titlu)])),
    inchisLa: text(d.inchis_la), decizie: text(d.decizie), obiectiv: sectiune(corp, 'Obiectiv'), versiune: versiunea(d), cale: cale.proiect(id),
    // 1.17: termenul promis; cine l-a pregătit și din ce; „Nu acum” (`revine`), „Nu e cazul” (`lasat`), pornirea și
    // istoricul gesturilor (`alegeri`), toate opționale: un proiect de dinainte le are null
    termen: text(d.termen),
    pregatit: eHarta(d.pregatit) && text(d.pregatit.de) ? { de: text(d.pregatit.de), la: text(d.pregatit.la), din: text(d.pregatit.din) || 'chat', sesiune: text(d.pregatit.sesiune) } : null,
    revine: text(d.revine),
    lasat: eHarta(d.lasat) && text(d.lasat.alegere) ? { alegere: text(d.lasat.alegere), motiv: text(d.lasat.motiv), la: text(d.lasat.la), de: text(d.lasat.de) } : null,
    pornit: pornitDin(d.pornit),
    alegeri: (Array.isArray(d.alegeri) ? d.alegeri : []).filter((a) => eHarta(a) && text(a.gest) && text(a.la)),
    din: dinCe(corp),
  };
}

const citesteProiecte = (loc, erori) => foldere(loc, cale.proiecte()).filter((id) => exista(loc, cale.proiect(id)))
  .map((id) => unul(loc, cale.proiect(id), (d, corp) => formaProiect(id, d, corp), erori)).filter(Boolean);

const proiecte = (loc) => citesteProiecte(loc);

function proiect(loc, id) {
  const rel = ID.test(String(id)) ? cale.proiect(id) : null;
  if (!rel || !exista(loc, rel)) throw eroare('lipsa', `Nu există proiectul „${id}”.`);
  const erori = [];
  const p = unul(loc, rel, (d, corp) => formaProiect(id, d, corp), erori);
  if (!p) throw eroare('validare', erori[0]);
  return p;
}

function formaLivrabil(proiectId, id, d, corp) {
  return {
    id, proiect: proiectId, titlu: text(d.titlu) || id, etapa: text(d.etapa), responsabil: text(d.responsabil), termen: text(d.termen),
    stare: text(d.stare) || 'de_facut', criterii: text(d.criterii_acceptare), ...(({ pasi: ps, rest }) => ({ pasi: ps, text: rest }))(desparte(corp)),
    versiune: versiunea(d), cale: cale.livrabil(proiectId, id),
  };
}

const citesteLivrabile = (loc, proiectId, erori) => fisiere(loc, cale.livrabile(proiectId))
  .map((id) => unul(loc, cale.livrabil(proiectId, id), (d, corp) => formaLivrabil(proiectId, id, d, corp), erori)).filter(Boolean);

function livrabile(loc, proiectId) {
  if (!ID.test(String(proiectId)) || !exista(loc, cale.proiect(proiectId))) throw eroare('lipsa', `Nu există proiectul „${proiectId}”.`);
  return citesteLivrabile(loc, proiectId);
}

function livrabil(loc, proiectId, id) {
  const l = ID.test(String(id)) ? livrabile(loc, proiectId).find((x) => x.id === id) : null;
  if (!l) throw eroare('lipsa', `Nu există livrabilul „${id}” în proiectul „${proiectId}”.`);
  return l;
}

// ---------- Rolurile ----------

// Antetul fișei unui rol. Ținut minte după cale, cât fișierul are aceeași dată și mărime (36a: un instantaneu citea
// aceeași fișă de până la 29 de ori; o schimbare a fișei se vede la citirea următoare). Fișele nu intră în propuneri.
const FISE = new Map();
function fisa(loc, rol) {
  if (!ID.test(String(rol))) return null;
  const f = path.join(loc, cale.fisa(rol));
  try {
    const st = fs.statSync(f);
    const t = FISE.get(f);
    if (t && t.mtimeMs === st.mtimeMs && t.size === st.size) return t.date;
    const date = frontmatter(fs.readFileSync(f, 'utf8')).date || {};
    FISE.set(f, { mtimeMs: st.mtimeMs, size: st.size, date });
    return date;
  } catch { FISE.delete(f); return null; }
}

// Titularii rolului (hotărârea lui Liviu, 17 nov.): oamenii care ocupă rolul, în ordinea din fișă. `titular` e un
// id sau o listă de id-uri (`titular: [andreea, cristina]`); formatul cu unul singur rămâne valabil. `[]` fără fișă.
const titulariDin = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]).map((x) => text(x)).filter((x) => x && ID.test(x));
function titulari(loc, rol) {
  const d = fisa(loc, rol);
  return d ? [...new Set(titulariDin(d.titular))] : [];
}

// Titularul rolului: primul titular, care primește excepțiile. `null` când rolul nu are fișă sau titular.
function titular(loc, rol) { return titulari(loc, rol)[0] || null; }

// Titularul care primește taskul unui caz (§8, hotărârea lui Liviu, 17 nov.): la un rol cu mai mulți titulari, cel care
// a deschis cazul, dacă e titular al rolului; altfel primul. Ceilalți titulari îl văd și îl pot lua.
function titularPentru(loc, rol, om) {
  const t = titulari(loc, rol);
  return om && t.includes(om) ? om : t[0] || null;
}

// Un rol pregătit (`stare: pregatit` în fișă) e făcut, dar nepornit: nu primește treburi și nu are agent (§7).
const pregatit = (loc, rol) => { const d = fisa(loc, rol); return !!d && d.stare === 'pregatit'; };

// Gazda agentului unui rol al organizației (hotărârea lui Liviu, 10 dec., revizuită în aceeași zi; §3, §8 „Gazda și
// conturile”): `gazda: <id om>` în fișă, omul pe al cărui calculator, cu contul și conectorii lui, rulează ce cere
// calculator din activitățile agentului. Nescrisă: null (organizația, adică administratorul agenților). Nu se ia din
// `titular`: schimbarea titularului nu mută agentul. În locul personal câmpul nu are rost (gazda e omul locului):
// `verifica` îl spune, iar aici nu se ia în seamă.
function gazdaRolului(loc, rol) {
  if (felulLocului(loc) === 'personal') return null;
  const d = fisa(loc, rol);
  return d ? text(d.gazda) : null;
}

// Gazda unei activități (§8, „Gazda și conturile”; hotărârea lui Liviu, 10 dec., revizuită în aceeași zi): omul pe al
// cărui calculator rulează activitatea, dacă cere calculator. Restul activităților rulează pe ceasul organizației,
// oricare ar fi gazda (`ceas.omulActivitatii`). În ordine: (a) un om scris pe proces (`gazda: <id>`); (b) altfel gazda
// agentului rolului activității (`gazdaRolului`); (c) altfel organizația. Un om egal cu administratorul agenților
// înseamnă organizația. Alegerea e pe activitate: un proces cu pași ai unor agenți cu gazde diferite nu e o problemă.
// → { gazda: '<id om>' | 'organizatie', din: 'proces' | 'rol' | 'organizatie' }. `p`: procesul citit (sau doar
// `{ gazda }`); lipsă, se citește din `a.proces`. În locul personal, doar ce e scris pe proces.
function gazdaActivitatii(loc, a, p = null) {
  const admin = text(dateLoc(loc).admin_agenti);
  const org = (g) => (!g || g === 'organizatie' || (admin && g === admin) ? 'organizatie' : g);
  let pr = p;
  if (!pr && a && a.proces) { try { pr = proces(loc, a.proces); } catch { pr = null; } }
  const scrisa = org(text(pr && pr.gazda));
  if (scrisa !== 'organizatie') return { gazda: scrisa, din: 'proces' };
  if (felulLocului(loc) === 'personal' || !a || !a.rol) return { gazda: 'organizatie', din: 'organizatie' };
  const r = org(gazdaRolului(loc, a.rol));
  return r !== 'organizatie' ? { gazda: r, din: 'rol' } : { gazda: 'organizatie', din: 'organizatie' };
}

// ---------- Verificarea ----------

// Ce ar face programul să greșească sau să ghicească. Mesajele: „<cale>: <ce e greșit>”.
function verifica(loc) {
  const probleme = [];
  const brut = (el) => BRUT.get(el) || {};
  // id-ul din antet, când e scris, e numele fișierului; iar numele are forma id-urilor
  const id = (el, nume) => {
    const scris = brut(el).id;
    if (!ID.test(el.id)) probleme.push(`${el.cale}: numele ${nume} („${el.id}”) nu e un id: litere mici, cifre și cratimă`);
    if (scris !== undefined && scris !== null && String(scris) !== el.id) probleme.push(`${el.cale}: id-ul din antet („${scris}”) nu e numele ${nume} („${el.id}”)`);
  };

  const mp = citesteMacroprocese(loc, probleme);
  const dv = citesteDivizii(loc, probleme);
  const st = citesteStrategii(loc, probleme);
  for (const x of [...mp, ...dv, ...st]) id(x, 'fișierului');
  // strategia (metodologia 1.3, §7): starea și revizuirea din listele lor, orizontul o dată
  for (const s of st) {
    if (!STARI_STRATEGIE.includes(s.stare)) probleme.push(`${s.cale}: stare „${s.stare}”: ${STARI_STRATEGIE.join(', ')}`);
    if (s.revizuire && !REVIZUIRI.includes(s.revizuire)) probleme.push(`${s.cale}: revizuire „${s.revizuire}”: ${REVIZUIRI.join(', ')}`);
    if (s.orizont && !/^\d{4}-\d{2}-\d{2}$/.test(s.orizont)) probleme.push(`${s.cale}: orizontul „${s.orizont}” nu e o dată (AAAA-LL-ZZ)`);
  }
  const are = (lista_, x) => lista_.some((y) => y.id === x);
  const trimiteri = (el) => {
    if (el.macroproces && !are(mp, el.macroproces)) probleme.push(`${el.cale}: macroprocesul „${el.macroproces}” nu există`);
    if (el.strategie && !are(st, el.strategie)) probleme.push(`${el.cale}: strategia „${el.strategie}” nu există`);
    if (el.divizie && !are(dv, el.divizie)) probleme.push(`${el.cale}: divizia „${el.divizie}” nu există`);
  };

  // --- Sistemul Operațional ---
  for (const f of foldere(loc, cale.procese())) if (!exista(loc, cale.proces(f))) probleme.push(`${cale.dirProces(f)}: lipsește proces.md`);
  const dl = dateLoc(loc);
  const sisteme = sistemeDeLucru(loc);
  if (dl.sisteme_de_lucru !== undefined && dl.sisteme_de_lucru !== null && !eHarta(dl.sisteme_de_lucru)) probleme.push('loc.yaml: sisteme_de_lucru e o listă de forma „<id>: { nume, adresa }”');
  for (const [sid, s] of Object.entries(sisteme)) {
    if (!ID.test(sid) || sid === BAZA) probleme.push(`loc.yaml: sistemul de lucru „${sid}” are nevoie de un id (litere mici, cifre și cratimă), altul decât „${BAZA}”`);
    if (s.adresa && !/^https?:\/\//.test(s.adresa)) probleme.push(`loc.yaml: adresa sistemului de lucru „${sid}” („${s.adresa}”) nu începe cu http:// sau https://`);
  }
  for (const p of citesteProcese(loc, probleme)) {
    const pb = (m) => probleme.push(`${p.cale}: ${m}`);
    id(p, 'folderului');
    trimiteri(p);
    if (!STARI_PROCES.includes(p.stare)) pb(`stare „${p.stare}”: ${STARI_PROCES.join(', ')}`);
    if (!DECLANSATOARE.includes(p.declansator.fel)) pb(`declansator.fel „${p.declansator.fel}”: ${DECLANSATOARE.join(', ')}`);
    // §7 (17 nov.): sistemul de lucru și grupul proceselor despre founderOS
    if (!ID.test(p.sistemDeLucru)) pb(`sistem_de_lucru „${p.sistemDeLucru}” nu e un id: litere mici, cifre și cratimă`);
    else if (p.sistemDeLucru !== BAZA && !sisteme[p.sistemDeLucru]) pb(`sistem_de_lucru „${p.sistemDeLucru}” nu e declarat în loc.yaml, la sisteme_de_lucru (numele și adresa), și nu e „${BAZA}”`);
    if (p.adresaCazuri && p.sistemDeLucru === BAZA) pb('adresa_cazuri are rost doar la un proces din alt sistem de lucru decât baza');
    if (p.adresaCazuri && !/^https?:\/\//.test(p.adresaCazuri)) pb(`adresa_cazuri („${p.adresaCazuri}”) nu începe cu http:// sau https://`);
    if (p.grup && !GRUPURI.includes(p.grup)) pb(`grup „${p.grup}”: ${GRUPURI.join(', ')}`);
    if (p.grup === 'founderos' && p.macroproces) pb('un proces despre founderOS (grup: founderos) nu are macroproces: stă în grupul lui');
    if (p.grup === 'founderos' && p.sistemDeLucru !== BAZA) pb(`un proces despre founderOS (grup: founderos) are mereu sistemul de lucru de bază, nu „${p.sistemDeLucru}”`);

    const numite = ordinea(p);
    const activ = new Map();
    for (const x of numite) {
      if (!ID.test(x.id) || !exista(loc, cale.activitate(p.id, x.id))) { pb(`activitatea „${x.id}” nu are fișier în activitati/`); continue; }
      const a = citesteActivitate(loc, p.id, x.id, x.subproces, probleme);
      if (a) activ.set(x.id, a);
    }
    for (const f of fisiere(loc, cale.activitati(p.id))) {
      if (numite.some((x) => x.id === f)) continue;
      probleme.push(`${cale.activitate(p.id, f)}: activitatea nu e numită în proces.md (la activitati sau la un subproces)`);
      const a = citesteActivitate(loc, p.id, f, null, probleme);
      if (a) activ.set(f, a);
    }

    for (const a of activ.values()) {
      const ab = (m) => probleme.push(`${a.cale}: ${m}`);
      id(a, 'fișierului');
      const f = a.rol ? fisa(loc, a.rol) : null;
      if (a.rol && !f) ab(`rolul „${a.rol}” nu are fișă în loc (${cale.fisa(a.rol)})`);
      if (!FELURI_DE_LUCRU.includes(a.felDeLucru)) ab(`fel_de_lucru „${a.felDeLucru}”: ${FELURI_DE_LUCRU.join(', ')}`);
      if (a.prin && !PRIN.includes(a.prin)) ab(`prin „${a.prin}”: ${PRIN.join(', ')}`);
      // somnul organizației (`prin: somn`) îl face programul, nu un agent: merge și fără rol (memoria organizației §5)
      if (a.felDeLucru === 'autonom' && !a.rol && a.prin !== 'somn') ab('o activitate autonomă are nevoie de un rol, al cărui asistent o face');
      if (a.prin === 'scrie-omului') {
        if (!CANALE_PROGRAM.includes(a.canal)) ab(`prin scrie-omului: canal „${a.canal || ''}”: ${CANALE_PROGRAM.join(', ')}`);
        if (a.felDeLucru !== 'autonom') ab('prin scrie-omului: activitatea o face programul, deci e autonomă');
        if (a.unelte.length) ab('prin scrie-omului: programul nu folosește unelte_permise');
        // canalele programului sunt ale omului, în locul lui personal (`catre-om.trimite`); într-o organizație activitatea
        // s-ar bloca la fiecare caz (raportul 146b, 8)
        if (felulLocului(loc) !== 'personal') ab('prin scrie-omului: merge doar în locul personal, unde sunt canalele omului; într-o organizație rezultatul unei rulări rămâne în caz și în task, deci scoți activitatea din proces');
      } else if (a.canal) ab('canal: doar la prin: scrie-omului');
      if (a.felDeLucru === 'autonom' && f && f.agent === false) ab(`rolul „${a.rol}” nu are asistent (agent: false), deci activitatea nu poate fi autonomă`);
      if (a.dacaExistaRetras.length) ab(`unelte_daca_exista: câmp retras din 10 dec.: unealta e cerută (unelte_permise) sau nu e; pentru amândouă, două activități sau două rutine (${a.dacaExistaRetras.join(', ')} nu se dă rulării)`);
      const trimit = a.unelte.filter(TRIMITE);
      if (a.citesteDinAfara && trimit.length) ab(`citește din afară, deci nu poate avea în unelte_permise acțiuni care trimit în afară (${trimit.join(', ')})`);
      for (const m of problemeWeb(a.unelte, { citesteDinAfara: a.citesteDinAfara, surse: a.surseWeb })) ab(m);
      // `unelte_permise` are acțiuni din harta conectorilor (§8), nu nume de unelte: un nume `mcp__…` nu dă nicio unealtă
      // rulării, iar paza din cloud l-ar refuza (proba din 9 dec.)
      const brute = a.unelte.filter((u) => /^mcp__/.test(u));
      if (brute.length) ab(`unelte_permise: ${brute.map((u) => `„${u}”`).join(', ')} ${brute.length > 1 ? 'sunt nume de unelte' : 'e numele unei unelte'}, nu o acțiune; scrii acțiunea din harta conectorului (de exemplu citeste-calendar), iar programul pune uneltele ei`);
    }

    for (const s of p.subprocese) {
      if (!s.id || !ID.test(s.id)) pb(`subprocesul „${s.id || ''}” nu are un id: litere mici, cifre și cratimă`);
      if (s.dupa && !p.activitati.includes(s.dupa)) pb(`subprocesul „${s.id || ''}”: „dupa: ${s.dupa}” nu e o activitate principală a procesului`);
      // pachetul 22: după ultima activitate a subprocesului, ștafeta continuă de la „apoi”, o activitate principală
      if (s.apoi && !p.activitati.includes(s.apoi)) pb(`subprocesul „${s.id || ''}”: „apoi: ${s.apoi}” nu e o activitate principală a procesului și nici un sfârșit (sfarsit:<id>)`);
      if (s.sfarsit && !p.sfarsituri.some((x) => x.id === s.sfarsit)) pb(`subprocesul „${s.id || ''}”: „apoi: sfarsit:${s.sfarsit}” duce la un sfârșit care nu e în sfarsituri`);
      if ((s.apoi || s.sfarsit) && s.activitati.some((a) => p.activitati.includes(a))) pb(`subprocesul „${s.id || ''}” are „apoi”, deci activitățile lui sunt doar ale lui, nu și principale`);
      // fără activități, subprocesul n-ar face nimic
      if (!s.activitati.length) pb(`subprocesul „${s.id || ''}” nu are activități`);
      if (s.id && p.subprocese.filter((x) => x.id === s.id).length > 1 && p.subprocese.find((x) => x.id === s.id) === s) pb(`subprocesul „${s.id}” e scris de mai multe ori`);
      // diagrama (17 nov.): responsabilul subprocesului e un rol al locului
      if (s.responsabil && !fisa(loc, s.responsabil)) pb(`subprocesul „${s.id || ''}”: responsabilul „${s.responsabil}” nu e un rol cu fișă în loc (${cale.fisa(s.responsabil)})`);
    }
    verificaDiagrama(loc, p, activ, pb);

    // la alt sistem de lucru, declanșatorul automat nu rulează în tranșa A: e avertisment (`avertismente`), nu eroare
    if (AUTOMATE.includes(p.declansator.fel) && p.sistemDeLucru === BAZA) {
      const dec = p.declansator;
      const prima = p.activitati[0];
      if (!prima) pb('la declanșator automat e nevoie de o primă activitate');
      // pe timp, prima activitate poate fi a unui om: la scadență, ceasul deschide cazul și îi dă taskul (§19, 134); pe
      // email, „a sosit emailul” îl hotărăște agentul primei activități, deci ea rămâne autonomă
      else if (dec.fel === 'email' && activ.has(prima) && activ.get(prima).felDeLucru !== 'autonom') pb(`la declanșatorul pe email, prima activitate („${prima}”) trebuie să fie autonomă, nu „${activ.get(prima).felDeLucru}”: asistentul ei caută emailul`);
      if (dec.fel === 'timp' && !cadenta(dec.cadenta)) pb(`cadența „${dec.cadenta || ''}” nu se citește (${CADENTE.join(', ')})`);
      if (dec.fel === 'timp' && !(dec.ore && !dec.fereastra) && !Object.hasOwn(FERESTRE, dec.fereastra || '')) pb(`fereastra „${dec.fereastra || ''}”: ${Object.keys(FERESTRE).join(', ')}, sau un interval de ore (ore: 7-9)`);
      if (dec.fel === 'timp' && dec.ore && !ore(dec.ore)) pb(`orele „${dec.ore}”: un interval în aceeași zi, de exemplu 7-9`);
      // la „niciodata”, ziua rămasă de dinainte nu e greșită: procesul se repornește schimbându-i doar frecvența
      if (dec.fel === 'timp' && dec.ziua && (!ziua(dec.ziua) || !(peLuni(cadenta(dec.cadenta)) || dec.cadenta === 'niciodata'))) pb(`ziua „${dec.ziua}”: doar la cadențele pe luni (${Object.keys(PE_LUNI).join(', ')}), între 1 și 28`);
      if (dec.doar_daca && dec.fel !== 'timp') pb(`doar_daca are rost doar la declanșatorul pe timp, nu la „${dec.fel}”`);
      else if (dec.doar_daca) { const m = require('./masuratori').problema(dec.doar_daca); if (m) pb(`doar_daca „${dec.doar_daca}”: ${m}`); }
      if (dec.fel === 'email' && !dec.de_la) pb('lipsește de_la (adresa exactă a expeditorului)');
      if (dec.fel === 'email' && !minute(dec.verifica_la)) pb(`verifica_la „${dec.verifica_la || ''}”: de exemplu 4h sau 1d, cel puțin o oră`);
      // din v1: o gazdă care nu e om al locului nu rulează niciodată și nu apare nicăieri
      const om = p.gazda && p.gazda !== 'organizatie' ? p.gazda : text(dl.admin_agenti);
      // în spațiul personal, fără gazdă spusă, rulează omul locului (§8)
      if (!om && dl.fel === 'personal') { /* omul locului */ }
      else if (!om) pb('nu se știe pe contul cui rulează (gazda, sau admin_agenti în loc.yaml)');
      else if (exista(loc, 'membri.yaml') && !membri(loc).includes(om)) pb(`gazda „${om}” nu e un om al locului (membri.yaml)`);
    }
  }

  // --- Sistemul de Creștere ---
  for (const f of foldere(loc, cale.proiecte())) if (!exista(loc, cale.proiect(f))) probleme.push(`${cale.dirProiect(f)}: lipsește proiect.md`);
  for (const p of citesteProiecte(loc, probleme)) {
    id(p, 'folderului');
    trimiteri(p);
    if (!STARI_PROIECT.includes(p.stare)) probleme.push(`${p.cale}: stare „${p.stare}”: ${STARI_PROIECT.join(', ')}`);
    for (const l of citesteLivrabile(loc, p.id, probleme)) {
      id(l, 'fișierului');
      if (!STARI_LIVRABIL.includes(l.stare)) probleme.push(`${l.cale}: stare „${l.stare}”: ${STARI_LIVRABIL.join(', ')}`);
      if (l.etapa && p.etape.length && !p.etape.includes(l.etapa)) probleme.push(`${l.cale}: etapa „${l.etapa}” nu e numită în proiect (etape: ${p.etape.join(', ')})`);
    }
  }
  // §7: rolul fără agent e al omului; n-are personaj și voce (raportul 20: Orion i le dăduse)
  for (const r of foldere(loc, 'roluri')) {
    const f = fisa(loc, r);
    // treapta de memorie (docs/memoria-agentilor.md §8): una necunoscută lucrează ca „medie”, dar se spune
    if (f && text(f.memorie) && !cunoscuta(f.memorie)) probleme.push(`${cale.fisa(r)}: memorie „${text(f.memorie)}”: ${ORDINE.join(', ')} (fără rând, „${IMPLICITA}”)`);
    // §7: titularii sunt oameni din membri.yaml (unul sau o listă, 17 nov.)
    if (f && exista(loc, 'membri.yaml')) for (const om of titulariDin(f.titular).filter((x) => !membri(loc).includes(x))) probleme.push(`${cale.fisa(r)}: titularul „${om}” nu e un om al locului (membri.yaml)`);
    // gazda agentului (10 dec., §7): un membru al organizației; în locul personal gazda e omul locului, deci rândul e greșit
    const gz = f ? text(f.gazda) : null;
    if (gz && felulLocului(loc) === 'personal') probleme.push(`${cale.fisa(r)}: gazda: în locul personal gazda e omul locului; scoate rândul „gazda:”`);
    else if (gz && gz !== 'organizatie' && exista(loc, 'membri.yaml') && !membri(loc).includes(gz)) probleme.push(`${cale.fisa(r)}: gazda „${gz}” nu e un om al organizației (membri.yaml)`);
    if (!f || f.agent !== false) continue;
    const cu = ['personaj', 'voce', 'raspunde_la'].filter((k) => (k === 'raspunde_la' ? f[k] != null && f[k] !== '' : text(f[k])));
    if (cu.length) probleme.push(`${cale.fisa(r)}: rolul e fără asistent (agent: false), deci n-are ${cu.join(' și ')}; scoate ${cu.length > 1 ? 'rândurile' : 'rândul'} ${cu.map((k) => `„${k}:”`).join(' și ')} și lasă „functie:”`);
  }
  // numele la care vin asistenții (30 dec.; §19, 167): unul la două roluri nu duce nicăieri
  probleme.push(...require('./numele').probleme(require('./harta').citesteRoluri(loc), cale.fisa));
  // ordinea fluxului (13 dec.): un id din `procese:` care nu e proces; restul nepotrivirilor sunt „de lămurit” (flux.js)
  probleme.push(...require('./flux').probleme(mp, foldere(loc, cale.procese()).filter((f) => exista(loc, cale.proces(f)))));
  // obiectele organizației, formele lor din activități și promisiunea de valoare (metodologia 1.4)
  probleme.push(...obiecte().verifica(loc));
  probleme.push(...randuriNecitite(loc));
  return probleme;
}

// Procesul `id` îl cheamă pe `tinta`, direct sau prin alte procese chemate.
function cheamaPe(loc, id, tinta, vazute = new Set()) {
  if (vazute.has(id) || !ID.test(String(id)) || !exista(loc, cale.proces(id))) return false;
  vazute.add(id);
  const p = unul(loc, cale.proces(id), (d) => formaProces(id, d), []);
  return !!p && p.chemate.some((c) => c.proces && (c.proces === tinta || cheamaPe(loc, c.proces, tinta, vazute)));
}

// Verificările adăugirilor pentru diagramă (docs/diagrama-procesului.md, punctul 5): cei din afară, sfârșiturile, fazele,
// „asteapta” și decizia fiecărei activități. Ce lipsește (un rol, o a doua ieșire) nu e greșit: e un gol (`goluri`).
function verificaDiagrama(loc, p, activ, pb) {
  const unic = (lista_, ce) => {
    const vazute = new Set();
    for (const x of lista_) {
      if (!x.id || !ID.test(x.id)) pb(`${ce} „${x.id || ''}” nu are un id: litere mici, cifre și cratimă`);
      else if (vazute.has(x.id)) pb(`${ce} „${x.id}” e scris de mai multe ori`);
      vazute.add(x.id);
    }
  };
  unic(p.dinAfara, 'cel din afară');
  unic(p.sfarsituri, 'sfârșitul');
  unic(p.declansatoare, 'declanșatorul');
  unic(p.faze, 'faza');
  const afara = new Set(p.dinAfara.map((x) => x.id));
  for (const x of p.dinAfara) if (x.id && fisa(loc, x.id)) pb(`cel din afară „${x.id}” are același id cu un rol al locului: numește-l altfel`);
  const procesExista = (id) => ID.test(String(id)) && exista(loc, cale.proces(id));
  // 30 dec. (§19, 164): procesele chemate. Un proces care se cheamă pe sine, direct sau prin altele, ar deschide cazuri la nesfârșit.
  unic(p.chemate, 'procesul chemat');
  for (const c of p.chemate) {
    const cc = (m) => pb(`procesul chemat „${c.id || ''}”: ${m}`);
    if (!c.proces) { cc('„proces” lipsește: id-ul procesului chemat'); continue; }
    if (c.proces === p.id) { cc('e chiar acesta: un proces nu se cheamă pe sine'); continue; }
    if (!procesExista(c.proces)) { cc(`procesul „${c.proces}” nu există`); continue; }
    if (cheamaPe(loc, c.proces, p.id)) cc(`„${c.proces}” îl cheamă, la rândul lui, pe „${p.id}”: cazurile s-ar deschide în cerc`);
    if (c.dupa && !p.activitati.includes(c.dupa)) cc(`„dupa: ${c.dupa}” nu e o activitate principală a procesului`);
    if (c.apoi && !p.activitati.includes(c.apoi)) cc(`„apoi: ${c.apoi}” nu e o activitate principală a procesului și nici un sfârșit (sfarsit:<id>)`);
    if (c.sfarsit && !p.sfarsituri.some((x) => x.id === c.sfarsit)) cc(`„apoi: sfarsit:${c.sfarsit}” duce la un sfârșit care nu e în sfarsituri`);
    if (c.dupa && !c.cand && p.chemate.some((x) => x !== c && x.dupa === c.dupa && !x.cand && x.id < c.id)) cc(`după „${c.dupa}” se cheamă deja alt proces de fiecare dată: unul singur odată; celuilalt spune-i „cand”`);
  }
  for (const s of p.sfarsituri) {
    if (!FELURI_SFARSIT.includes(s.fel)) pb(`sfârșitul „${s.id}”: fel „${s.fel}”: ${FELURI_SFARSIT.join(', ')}`);
    if (s.proces && (s.proces === p.id || !procesExista(s.proces))) pb(`sfârșitul „${s.id}”: procesul „${s.proces}” nu există${s.proces === p.id ? ' (e chiar acesta)' : ''}`);
  }
  if (p.sfarsituri.filter((s) => s.fel === 'rezultat').length > 1) pb('are mai multe sfârșituri cu rezultat: unul singur e rezultatul procesului; celelalte sunt „fara-rezultat”');
  // o fază: activități principale la rând, fără să se suprapună cu alta
  const inFaza = new Map();
  for (const f of p.faze) {
    if (!f.activitati.length) { pb(`faza „${f.id}” nu are activități`); continue; }
    const loc_ = f.activitati.map((a) => p.activitati.indexOf(a));
    if (loc_.some((i) => i < 0)) { pb(`faza „${f.id}”: ${f.activitati.filter((a, i) => loc_[i] < 0).map((a) => `„${a}”`).join(', ')} nu e o activitate principală a procesului`); continue; }
    if (loc_.some((i, k) => k && i !== loc_[k - 1] + 1)) pb(`faza „${f.id}”: activitățile ei sunt la rând, în ordinea procesului (${f.activitati.join(', ')})`);
    for (const a of f.activitati) {
      if (inFaza.has(a)) pb(`faza „${f.id}”: „${a}” e deja în faza „${inFaza.get(a)}”`);
      inFaza.set(a, f.id);
    }
  }
  // „nesigur” la proces: `la` numește un subproces sau o activitate a procesului
  for (const n of p.nesigur) {
    const m = /^(subproces|activitate):([a-z0-9][a-z0-9-]*)$/.exec(n.la || '');
    if (n.la && !m) pb(`nesigur: „la: ${n.la}” nu se citește (subproces:<id> sau activitate:<id>)`);
    else if (m && m[1] === 'subproces' && !p.subprocese.some((s) => s.id === m[2])) pb(`nesigur: subprocesul „${m[2]}” nu e în proces`);
    else if (m && m[1] === 'activitate' && !ordinea(p).some((x) => x.id === m[2])) pb(`nesigur: activitatea „${m[2]}” nu e în proces`);
  }
  // 30 dec. (§19, 163): cine pornește e cineva din afară sau un rol; ce pleacă din organizație pleacă doar la cineva din afară
  for (const x of p.declansatoare) if (x.cine && !afara.has(x.cine) && !fisa(loc, x.cine)) pb(`declanșatorul „${x.id}”: „cine: ${x.cine}” nu e unul din cei din afară (din_afara) și nici un rol cu fișă`);
  const gest = (t, unde, spune) => {
    if (!t) return;
    if (!t.cui) spune(`${unde}: „trimite” spune cui, unul singur: { cui: <din_afara>, ce: "…" } sau { cui: <din_afara>, obiect: <obiect> }`);
    else if (!afara.has(t.cui)) spune(`${unde}: „trimite” la „${t.cui}”, care nu e unul din cei din afară ai procesului (din_afara); între roluri se predă prin „rezultat”`);
  };
  for (const c of p.chemate) gest(c.trimite, 'ce pleacă', (m) => pb(`procesul chemat „${c.id || ''}”: ${m}`));
  const dinDecizie = new Map();
  for (const a of activ.values()) {
    const ab = (m) => pb(`activitatea „${a.id}”: ${m}`);
    if (a.asteapta && !afara.has(a.asteapta)) ab(`„asteapta: ${a.asteapta}” nu e unul din cei din afară ai procesului (din_afara)`);
    gest(a.trimite, 'ce pleacă', ab);
    if (!a.decizie) continue;
    for (const d of deciziile(a.decizie)) for (const e of d.iesiri) gest(e.trimite, `ieșirea „${e.eticheta || ''}”`, ab);
    for (const d of deciziile(a.decizie)) {
      const cu = d === a.decizie ? 'decizia' : `decizia „${d.intrebare || '?'}”`;
      if (!d.intrebare) ab(`${cu} are nevoie de întrebare`);
      if (d.ia && !afara.has(d.ia) && !fisa(loc, d.ia)) ab(`${cu} o ia „${d.ia}”, care nu e un rol cu fișă și nici unul din cei din afară`);
      if (!d.iesiri.length) ab(`${cu} nu are ieșiri`);
      const etichete = new Set();
      for (const e of d.iesiri) {
        if (!e.eticheta) ab(`o ieșire a ${d === a.decizie ? 'deciziei' : `deciziei „${d.intrebare || '?'}”`} nu are etichetă`);
        else if (etichete.has(e.eticheta)) ab(`ieșirea „${e.eticheta}” e scrisă de mai multe ori`);
        else if (e.eticheta.includes(SEP_DRUM.trim())) ab(`ieșirea „${e.eticheta}”: semnul „${SEP_DRUM.trim()}” e al drumului dintre două decizii, nu al unei etichete`);
        etichete.add(e.eticheta);
      }
    }
    const d = a.decizie;
    const principala = p.activitati.includes(a.id);
    for (const e of iesiriFinale(d)) {
      const t = e.duce;
      if (!t.fel) { ab(`ieșirea „${e.eticheta || ''}”: „duce: ${t.scris || ''}” nu se citește (mai-departe, subproces:<id>, sfarsit:<id>, proces:<id>, cheama:<id>, sau o decizie scrisă sub ea, cel mult ${ROMBURI_LA_RAND} la rând)`); continue; }
      if (t.fel === 'subproces') {
        const s = p.subprocese.find((x) => x.id === t.id);
        if (!s) { ab(`ieșirea „${e.eticheta}” duce la subprocesul „${t.id}”, care nu e în proces`); continue; }
        if (!principala) ab(`ieșirea „${e.eticheta}” duce la un subproces, dar activitatea e într-un subproces: un subproces în subproces nu se poate`);
        if (s.dupa && s.dupa !== a.id) ab(`ieșirea „${e.eticheta}” duce la subprocesul „${t.id}”, care are „dupa: ${s.dupa}”; ieșirea îi ține locul lui „dupa”`);
        if (dinDecizie.has(t.id) && dinDecizie.get(t.id) !== a.id) ab(`subprocesul „${t.id}” e deja ieșirea deciziei activității „${dinDecizie.get(t.id)}”`);
        dinDecizie.set(t.id, a.id);
      }
      if (t.fel === 'cheama') {
        const c = p.chemate.find((x) => x.id === t.id);
        if (!c) { ab(`ieșirea „${e.eticheta}” cheamă „${t.id}”, care nu e în procese_chemate`); continue; }
        if (!principala) ab(`ieșirea „${e.eticheta}” cheamă un proces, dar activitatea e într-un subproces: un proces se cheamă de pe o activitate principală`);
        if (c.dupa && c.dupa !== a.id) ab(`ieșirea „${e.eticheta}” cheamă „${t.id}”, care are „dupa: ${c.dupa}”; ieșirea îi ține locul lui „dupa”`);
      }
      if (t.fel === 'sfarsit' && !p.sfarsituri.some((x) => x.id === t.id)) ab(`ieșirea „${e.eticheta}” duce la sfârșitul „${t.id}”, care nu e în sfarsituri`);
      if (t.fel === 'proces' && (t.id === p.id || !procesExista(t.id))) ab(`ieșirea „${e.eticheta}” duce la procesul „${t.id}”, care nu există${t.id === p.id ? ' (e chiar acesta)' : ''}`);
    }
    if (iesiriFinale(d).filter((e) => e.duce.fel === 'mai-departe').length > 1) ab('decizia are mai multe ieșiri „mai-departe”: una singură merge pe drumul principal');
  }
}

// Ce nu e greșit, dar nu se întâmplă (tranșa A, §7, §19 hotărârea 29): la un proces din alt sistem de lucru, o
// activitate autonomă sau un declanșator automat nu rulează, fiindcă ceasul nu lucrează încă în alt sistem.
// Mesajele au forma celor din `verifica` („<cale>: <ce>”); nu schimbă codul de ieșire al verificării.
function avertismente(loc) {
  const out = [];
  const sisteme = sistemeDeLucru(loc);
  for (const p of citesteProcese(loc)) {
    if (p.sistemDeLucru === BAZA) continue;
    const s = sistemulProcesului(loc, p, sisteme);
    if (AUTOMATE.includes(p.declansator.fel)) out.push(`${p.cale}: declanșatorul automat nu rulează: cazurile procesului se lucrează în ${s.nume}, iar ceasul nu deschide cazuri acolo`);
    for (const a of activitatileProcesului(loc, p)) {
      if (a.felDeLucru === 'autonom') out.push(`${a.cale}: activitatea autonomă nu rulează: cazurile procesului se lucrează în ${s.nume}, iar asistentul lucrează acolo abia cu legătura care lucrează (tranșa B); până atunci, o face titularul`);
    }
  }
  return out;
}

// Rândurile din antetele modelului pe care parserul le-a sărit sau le-a citit doar în parte (un text după o valoare
// între ghilimele, o indentare greșită): parserul nu se oprește la ele, dar ce au spus n-a ajuns în model.
function randuriNecitite(loc) {
  const rel = [
    ...fisiere(loc, 'divizii').map((f) => cale.divizie(f)),
    ...fisiere(loc, cale.macroprocese()).map((f) => cale.macroproces(f)),
    ...fisiere(loc, cale.strategii()).map((f) => cale.strategie(f)),
    ...foldere(loc, cale.procese()).flatMap((p) => [cale.proces(p), ...fisiere(loc, cale.activitati(p)).map((a) => cale.activitate(p, a))]),
    ...foldere(loc, cale.proiecte()).flatMap((p) => [cale.proiect(p), ...fisiere(loc, cale.livrabile(p)).map((l) => cale.livrabil(p, l))]),
    ...foldere(loc, 'roluri').map((r) => cale.fisa(r)),
  ].filter((r) => exista(loc, r));
  const out = [];
  for (const r of rel) {
    const av = [];
    try { frontmatter(citesteText(loc, r), { avertismente: av }); } catch { continue; } // ilizibilul îl spun citirile de mai sus
    for (const x of av) out.push(`${r}, rândul ${x.rand}: ${x.motiv} („${x.text}”)`);
  }
  return out;
}

// ---------- Harta organizației ----------

// „un proces”, „4 procese”, „20 de procese”
function cate(n, unu, multe) {
  if (n === 1) return unu;
  const z = n % 100;
  return `${n} ${z >= 1 && z <= 19 ? '' : 'de '}${multe}`;
}

// Declanșatorul, pe limba omului: „pornit de om”, „lunar, în zi lucrătoare”, „la email de la …”.
function declansatorText(dec) {
  if (dec.fel === 'timp') {
    const c = cadenta(dec.cadenta);
    if (c && c.tip === 'niciodata') return dec.motiv ? `niciodată (nu rulează: ${dec.motiv})` : textCadenta(c);
    const cand = !c ? `cadență necitită („${dec.cadenta || ''}”)` : textCadenta(c);
    const o = ore(dec.ore);
    const z = ziua(dec.ziua);
    const doar = dec.doar_daca || dec.doarDaca;
    return `${cand}${z ? `, pe ${z}` : ''}${Object.hasOwn(FERESTRE, dec.fereastra || '') ? `, ${FERESTRE[dec.fereastra]}` : ''}${o ? `, între ${o.de} și ${o.pana}` : ''}${doar ? `, ${require('./masuratori').cand(doar)}` : ''}`;
  }
  if (dec.fel === 'email') return `la email de la ${dec.de_la || 'un expeditor nespus'}`;
  return 'pornit de om';
}

// O secțiune a hărții, în limita de caractere: ce nu încape se numără („Și încă 4 procese.”).
function sectiuneHarta(titlu, grupuri, buget, unu, multe) {
  const linii = [`## ${titlu}`];
  let lung = linii[0].length + 1;
  let ramase = 0;
  let puse = 0;
  for (const g of grupuri) {
    let cuTitlu = false;
    for (const r of g.randuri) {
      const cost = r.length + 1 + (cuTitlu ? 0 : g.titlu.length + 7);
      // 30 de caractere rămân pentru rândul care numără restul
      if (puse && (ramase || lung + cost > buget - 30)) { ramase++; continue; }
      if (!cuTitlu) { linii.push('', `### ${g.titlu}`, ''); cuTitlu = true; }
      linii.push(r);
      lung += cost;
      puse++;
    }
  }
  if (ramase) linii.push('', `Și încă ${cate(ramase, unu, multe)}.`);
  return linii.join('\n');
}

// Grupează elementele după un părinte opțional: grupurile cunoscute în ordinea lor, apoi cele la care se trimite
// fără să existe (cu id-ul drept titlu), iar la urmă cele fără părinte.
function grupeaza(elemente, camp, parinti, faraParinte, rand) {
  const grupuri = [];
  for (const p of parinti) grupuri.push({ id: p.id, titlu: peRand(p.titlu), randuri: [] });
  for (const id of [...new Set(elemente.map((e) => e[camp]).filter(Boolean))].sort()) if (!parinti.some((p) => p.id === id)) grupuri.push({ id, titlu: id, randuri: [] });
  grupuri.push({ id: null, titlu: faraParinte, randuri: [] });
  for (const e of elemente) grupuri.find((g) => g.id === (e[camp] || null)).randuri.push(rand(e));
  return grupuri.filter((g) => g.randuri.length);
}

// Textul Markdown al `harta.md`: procesele active pe macroprocese, cu declanșatorul, activitățile, rolurile și felul
// de lucru; proiectele active și propuse pe strategii. Scurt și fără căi de calculator, pentru orice model.
// `''` când locul nu are nimic de arătat.
function hartaOrganizatiei(loc) {
  const diviziile = divizii(loc);
  const divizia = (e) => {
    if (!e.divizie) return '';
    const d = diviziile.find((x) => x.id === e.divizie);
    return `, divizia ${peRand(d ? d.titlu : e.divizie)}`;
  };

  // §7: doar ce e activ; procesele în probă sau pe pauză și proiectele propuse nu intră
  const active = procese(loc).filter((p) => p.stare === 'activ');
  const randProces = (p) => {
    const act = new Map(activitatileProcesului(loc, p).map((a) => [a.id, a]));
    const una = (id) => {
      const a = act.get(id);
      return a ? `${peRand(a.titlu)} (${a.rol || 'fără rol'}, ${a.felDeLucru})` : `${id} (lipsește)`;
    };
    const principale = p.activitati.length ? p.activitati.map(una).join(' → ') : 'fără activități';
    const sub = p.subprocese.filter((s) => s.id).map((s) => ` Subproces \`${s.id}\`${s.cand ? ` (${peRand(s.cand)})` : ''}: ${s.activitati.map(una).join(' → ') || 'fără activități'}.`).join('');
    // 30 dec.: procesele chemate, al căror rezultat e așteptat aici
    const chemate = p.chemate.filter((c) => c.proces).map((c) => ` Cheamă procesul \`${c.proces}\`${c.dupa && act.get(c.dupa) ? ` după „${peRand(act.get(c.dupa).titlu)}”` : ''}${c.cand ? ` (${peRand(c.cand)})` : ''} și îi așteaptă rezultatul.`).join('');
    // §7 (17 nov.): sistemul de lucru se spune doar când nu e cel de bază
    const unde = p.sistemDeLucru === BAZA ? '' : `, cazurile în ${peRand(sistemulProcesului(loc, p, sisteme).nume)}`;
    return `- **${peRand(p.titlu)}** (\`${p.id}\`${divizia(p)}), ${pornirea(p)}${unde}: ${principale}${sub || chemate ? '.' : ''}${sub}${chemate}`;
  };
  // 30 dec.: cu `declansatoare`, prin ce pornește, cu numele lor, ca asistentul să știe ce să întrebe la deschiderea cazului
  const pornirea = (p) => {
    const prin = p.declansatoare.length ? `prin ${p.declansatoare.map((x) => `„${peRand(x.titlu)}”`).join(' sau ')}` : '';
    return !prin ? declansatorText(p.declansator) : p.declansator.fel === 'om' ? `pornit ${prin}` : `${declansatorText(p.declansator)}, sau ${prin}`;
  };
  const sisteme = sistemeDeLucru(loc);
  // Procesele despre founderOS stau pe rândul lor, „founderOS”, nu printre procesele organizației (§7, hotărârea 25).
  const operational = grupeaza(active.filter((p) => p.grup !== 'founderos'), 'macroproces', macroprocese(loc), 'Fără macroproces', randProces);
  const despreProgram = active.filter((p) => p.grup === 'founderos');
  if (despreProgram.length) operational.push({ id: 'grup:founderos', titlu: 'founderOS (procesele despre program, rulează singure)', randuri: despreProgram.map(randProces) });

  const deschise = proiecte(loc).filter((p) => p.stare === 'activ');
  const randProiect = (p) => {
    const n = citesteLivrabile(loc, p.id).filter((l) => STARI_LIVRABIL_DESCHISE.includes(l.stare)).length;
    const livr = n === 0 ? 'niciun livrabil deschis' : n === 1 ? 'un livrabil deschis' : `${cate(n, '', 'livrabile')} deschise`;
    return `- **${peRand(p.titlu)}** (\`${p.id}\`${divizia(p)}), ${p.stare}, responsabil ${p.responsabil || 'nespus'}, ${livr}`;
  };
  const crestere = grupeaza(deschise, 'strategie', strategii(loc), 'Fără strategie', randProiect);

  // Macroprocesele se văd mereu, și într-un loc fără procese, ca sesiunea să le spună la „ce e locul acesta” (12 nov.)
  const mp = macroprocese(loc);
  if (!operational.length && !crestere.length && !mp.length) return '';
  // O organizație de probă (`proba: true` în loc.yaml, pachetul 17) se spune sus, ca agenții să nu mai întrebe dacă e reală.
  const proba = dateLoc(loc).proba === true ? '\n\n**Organizație de probă**: inventată, nu reală (`proba: true` în loc.yaml). Instalările și probele se fac aici fără să mai întrebi dacă e o organizație reală.' : '';
  const antet = `# ${felulLocului(loc) === 'personal' ? 'Harta spațiului personal' : 'Harta organizației'}\n\nFăcută din procese și proiecte la pornirea fiecărei sesiuni; nu se editează aici.${proba}${mp.length ? `\n\nMacroprocesele organizației (${mp.length}): ${mp.map((m) => peRand(m.titlu)).join(', ')}. Când omul întreabă ce e locul, le spui și pe ele.` : ''}${(() => { const o = obiecte().randHarta(loc); return o ? `\n\n${o}` : ''; })()}`;
  if (!operational.length && !crestere.length) return `${antet}\n\nNu are încă procese sau proiecte active.\n`;
  // Sistemul de Creștere își păstrează o parte din loc, oricât de multe ar fi procesele.
  const lungime = (grupuri) => grupuri.reduce((n, g) => n + g.titlu.length + 7 + g.randuri.reduce((m, r) => m + r.length + 1, 0), 30);
  const liber = LIMITA_HARTA - antet.length - 4;
  const parti = [antet];
  let folosit = 0;
  if (operational.length) {
    const s = sectiuneHarta('Sistemul Operațional', operational, liber - (crestere.length ? Math.min(lungime(crestere), Math.floor(liber / 3)) : 0), 'un proces', 'procese');
    parti.push(s);
    folosit = s.length + 2;
  }
  if (crestere.length) parti.push(sectiuneHarta('Sistemul de Creștere', crestere, liber - folosit, 'un proiect', 'proiecte'));
  return `${parti.join('\n\n')}\n`;
}

module.exports = {
  cuSuprapunere, macroprocese, divizii, strategii, responsabilOrganizatie, procese, proces, activitati, activitate, activitatiFaraRezultat, proiecte, proiect, livrabile, livrabil, titular, titulari, titularPentru, titulariDin, pregatit, fisa,
  gazdaRolului, gazdaActivitatii,
  verifica, avertismente, goluri, goluriCazuri, goluriDinCazuri, PRAG_CAZURI_INCHISE, PRAG_IN_AFARA, ZILE_IN_AFARA, tintaIesirii, iesiriFinale, ceTrimite, deciziile, SEP_DRUM, ROMBURI_LA_RAND, pasiProcedurii, FELURI_SFARSIT, FELURI_IESIRE, sistemeDeLucru, sistemulProcesului, BAZA, GRUPURI, hartaOrganizatiei, versiunea, pasi, desparte, sectiune, faraSectiune, cadenta, minute, ore, ziua, declansatorText,
  CADENTE, PE_LUNI, peLuni, textCadenta,
  FELURI_DE_LUCRU, PRIN, STARI_PROCES, DECLANSATOARE, FERESTRE, STARI_PROIECT, STARI_PROIECT_DESCHISE, STARI_LIVRABIL, STARI_LIVRABIL_DESCHISE, TRIMITE,
  STARI_STRATEGIE, REVIZUIRI,
};
