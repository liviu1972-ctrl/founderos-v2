'use strict';
// Quiz-ul vocii: logica (fără intrare/ieșire pe terminal). Alege fire reale din afara eșantionului, ține calupurile
// de 10, normalizează mecanic toate textele la fel, ține notele 1–5, calculează scorul și scrie rezultatul în vocea
// detaliată. Preluat din v1 (tools/lib/quiz-voce.js); folosit de `voce.js quiz`.
//
// Un „fir” e un mesaj primit de proprietar plus răspunsul lui real: { id, categorie, persoana?, data?, primit,
// raspuns_om, in_esantion? }. OS-ul primește doar `primit`; răspunsul real nu-i ajunge niciodată (`pentruOs`).
const fs = require('node:fs');
const path = require('node:path');
const { aleator } = require('./esantion');

const DIM_CALUP = 10;
const PRAG_TRECE = 85;
const PRAG_INCA = 60;

// ---------------------------------------------------------------- normalizarea mecanică

// Cuvinte frecvente, fără omografe româneşti uzuale („va”, „ca”, „fata”, „luna” lipsesc intenționat). Se completează
// din corpusul omului (`invata`) și cu un fișier de corecturi aprobate de el.
const DICTIONAR_IMPLICIT = {
  si: 'și', sa: 'să', in: 'în', intr: 'într', intre: 'între', pana: 'până', dupa: 'după', fara: 'fără', daca: 'dacă',
  cand: 'când', cat: 'cât', cata: 'câtă', cate: 'câte', asa: 'așa', totusi: 'totuși', inca: 'încă', incat: 'încât',
  inainte: 'înainte', intai: 'întâi', incepe: 'începe', inceput: 'început', imi: 'îmi', iti: 'îți', isi: 'își',
  multumesc: 'mulțumesc', multumim: 'mulțumim', buna: 'bună', maine: 'mâine', stiu: 'știu', stim: 'știm', stie: 'știe',
  astept: 'aștept', asteptam: 'așteptăm', raspuns: 'răspuns', raspund: 'răspund', raspundem: 'răspundem',
  oferta: 'ofertă', echipa: 'echipă', factura: 'factură', sedinta: 'ședință', saptamana: 'săptămâna',
  saptamani: 'săptămâni', pret: 'preț', preturi: 'prețuri', informatii: 'informații', informatie: 'informație',
  solutie: 'soluție', situatie: 'situație', tara: 'țară', tari: 'țări', sunteti: 'sunteți', puteti: 'puteți',
  doriti: 'doriți', trebuie: 'trebuie', cateva: 'câteva', romana: 'română', lasa: 'lasă', mesajul: 'mesajul',
};
const DUPA_VA = '(rog|multumesc|mulțumesc|trimit|propun|confirm|anunt|informez|astept|aștept|ofer|spun|scriu|mentionez|comunic|salut|urez|rugam|rugăm|multumim|mulțumim|invit|doresc|pot)';

const fara = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[şș]/g, 's').replace(/[ţț]/g, 't').toLowerCase();
const areDiacritice = (w) => /[ăâîșțşţ]/i.test(w);
const cedila = (s) => s.replace(/ş/g, 'ș').replace(/Ş/g, 'Ș').replace(/ţ/g, 'ț').replace(/Ţ/g, 'Ț');

// Din textele omului care au diacritice: cuvintele cu o singură variantă diacritică și care apar rar fără.
function invata(texte, baza = {}) {
  const variante = new Map();
  const goale = new Map();
  for (const t of texte) {
    for (const w of cedila(String(t)).toLowerCase().match(/[\p{L}]+/gu) || []) {
      const k = fara(w);
      if (areDiacritice(w)) {
        if (!variante.has(k)) variante.set(k, new Map());
        variante.get(k).set(w, (variante.get(k).get(w) || 0) + 1);
      } else {
        goale.set(k, (goale.get(k) || 0) + 1);
      }
    }
  }
  const dict = { ...baza };
  for (const [k, v] of variante) {
    if (v.size !== 1) continue;
    const [[w, n]] = [...v];
    if (n >= 2 && (goale.get(k) || 0) <= n * 0.5) dict[k] = w;
  }
  return dict;
}

function potrivesteCaz(original, nou) {
  if (original.length > 1 && original === original.toUpperCase()) return nou.toUpperCase();
  if (original[0] !== original[0].toLowerCase()) return nou[0].toUpperCase() + nou.slice(1);
  return nou;
}

// Un text care are deja diacritice e scris de cineva care le pune: un cuvânt fără ele e alt cuvânt, nu o scăpare
// („a doua”, „proba o aveți”, „factura pe octombrie”). Raportul 20: dicționarul învățat din corpus le făcea „a două”,
// „probă” la un om care scrie cu diacritice peste tot. Restaurarea rămâne pentru textele scrise fără ele.
function restaureazaDiacritice(text, dict) {
  let t = cedila(text);
  if (/[ăâîșțĂÂÎȘȚ]/.test(t)) return t;
  t = t.replace(new RegExp(`\\b([Vv])a (?=${DUPA_VA}\\b)`, 'g'), (m, v) => `${v}ă `);
  // Adresele, linkurile și căile nu se ating.
  return t.replace(/\S+/g, (tok) => (esteSpecial(tok) ? tok : tok.replace(/[\p{L}]+/gu, (w) => {
    if (areDiacritice(w)) return w;
    const k = w.toLowerCase();
    return Object.prototype.hasOwnProperty.call(dict, k) && dict[k] !== k ? potrivesteCaz(w, dict[k]) : w;
  })));
}

const esteSpecial = (tok) => /@|:\/\/|www\.|\/|\\|\d\.\d|\.\w{2,}\b/.test(tok);

// Aceeași normalizare pentru toate textele unui calup: spații, punctuație, majuscula de la început de frază, diacritice.
function normalizeaza(text, { dictionar = DICTIONAR_IMPLICIT, corectii = {} } = {}) {
  let t = String(text || '').replace(/\r\n?/g, '\n').replace(/\t/g, ' ');
  t = t.split('\n').map((linie) => {
    const tokeni = linie.replace(/ +([,.;:!?])/g, '$1').split(/ +/).filter((x) => x !== '');
    return tokeni.map((tok) => {
      if (esteSpecial(tok)) return tok;
      let x = tok.replace(/,,+/g, ',').replace(/!!+/g, '!').replace(/\?\?+/g, '?').replace(/(?<!\.)\.\.(?!\.)/g, '.');
      x = x.replace(/([\p{L}])([,;:])(?=[\p{L}])/gu, '$1$2 ').replace(/([\p{Ll}])\.(?=\p{Lu})/gu, '$1. ');
      return x;
    }).join(' ').replace(/ +([,.;:!?])/g, '$1').trim();
  }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  // Corecturile date de mână (`--corectii`, din v1): ce nu poate ști dicționarul. Pe cuvânt întreg, ca „sa” → „să” să
  // nu atingă „casa”, și cu majuscula cuvântului păstrată („Inapoi” → „Înapoi”).
  for (const [de, la] of Object.entries(corectii)) {
    if (!de) continue;
    const tipar = new RegExp(`(?<![\\p{L}\\p{N}])${String(de).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'giu');
    t = t.replace(tipar, (m) => (m === String(de) ? String(la) : potrivesteCaz(m, String(la))));
  }
  t = restaureazaDiacritice(t, dictionar);
  t = t.replace(/^(\P{L}*)(\p{Ll})/u, (m, p, c) => p + c.toUpperCase());
  t = t.replace(/([.!?]\s+)(\p{Ll})/gu, (m, p, c) => p + c.toUpperCase());
  return t;
}

// ---------------------------------------------------------------- măsurători (forma)

const cuvinte = (t) => String(t).match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || [];

// Câte diacritice păstrează textul față de cele pe care le-ar avea: cuvinte cu diacritice / (cu diacritice +
// cuvinte care ar trebui să aibă, după dicționar). 1 = scrie cu toate; 0 = fără niciuna. null: nimic de măsurat.
function densitateDiacritice(texte, dictionar = DICTIONAR_IMPLICIT) {
  let cu = 0;
  let lipsa = 0;
  for (const t of texte) {
    for (const w of cuvinte(cedila(String(t)))) {
      if (areDiacritice(w)) cu += 1;
      else if (Object.prototype.hasOwnProperty.call(dictionar, w.toLowerCase()) && dictionar[w.toLowerCase()] !== w.toLowerCase()) lipsa += 1;
    }
  }
  return cu + lipsa ? cu / (cu + lipsa) : null;
}

// Greșeli mici la 100 de cuvinte: majuscule lipsă la început de frază, spații duble sau în fața punctuației, lipsa
// spațiului după virgulă, cuvinte dublate. Un indicator al formei, nu un corector.
function greseliLa100(texte) {
  let g = 0;
  let c = 0;
  for (const t of texte.map(String)) {
    c += cuvinte(t).length;
    g += (t.match(/(^|[.!?]\s+)\p{Ll}/gu) || []).length;
    g += (t.match(/ {2,}| +[,.;:!?]/g) || []).length;
    g += (t.match(/[\p{L}],[\p{L}]/gu) || []).length;
    g += (t.match(/\b(\p{L}{2,}) \1\b/giu) || []).length;
  }
  return c ? (g / c) * 100 : 0;
}

// Amprenta de formă a unei categorii: cifrele pe care le confirmă omul.
function amprenta(texte, dictionar = DICTIONAR_IMPLICIT) {
  return { texte: texte.length, diacritice: densitateDiacritice(texte, dictionar), greseli_la_100: Math.round(greseliLa100(texte) * 100) / 100 };
}

// Cât din amprentă imită OS-ul: greșelile mici, de 10 ori mai discret; lipsa diacriticelor, de 5 ori mai discretă
// (factorii se pot regla pe om). Zero în categoriile curate sau neconfirmate de om. Niciodată ortografie, nume,
// sume, date sau adrese: cifrele spun doar „cât de des”, iar locurile permise sunt cele din regula vocii.
function rataImitata(a, { factorGreseli = 10, factorDiacritice = 5, confirmata = true, pragCurat = { greseli: 0.3, diacritice: 0.98 } } = {}) {
  const curat = !confirmata || !a || ((a.greseli_la_100 || 0) < pragCurat.greseli && (a.diacritice == null || a.diacritice >= pragCurat.diacritice));
  if (curat) return { greseli_la_100: 0, diacritice_omise: 0, curat: true };
  const omise = a.diacritice == null ? 0 : (1 - a.diacritice) / factorDiacritice;
  return { greseli_la_100: Math.round(((a.greseli_la_100 || 0) / factorGreseli) * 1000) / 1000, diacritice_omise: Math.round(omise * 1000) / 1000, curat: false };
}

// ---------------------------------------------------------------- alegerea și construirea calupului

function amesteca(lista, rnd) {
  const a = lista.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function validFir(f) {
  return f && f.id && f.categorie && String(f.primit || '').trim() && String(f.raspuns_om || '').trim();
}

// Alege 10 fire diferite, din afara eșantionului și nefolosite până acum. Cu `categorie`, firele ei au prioritate
// (calupul „pe clienți”); fără, categoriile se iau pe rând, egal. Fiecare fir apare o singură dată.
function alegeFire(fire, { exclude = [], folosite = [], categorie = null, samanta = 'quiz', dim = DIM_CALUP } = {}) {
  const interzise = new Set([...exclude, ...folosite]);
  const bune = fire.filter((f) => validFir(f) && !f.in_esantion && !interzise.has(f.id));
  const rnd = aleator(`${samanta}|alege|${folosite.length}`);
  const pe = new Map();
  for (const f of amesteca(bune, rnd)) {
    if (!pe.has(f.categorie)) pe.set(f.categorie, []);
    pe.get(f.categorie).push(f);
  }
  const alese = [];
  if (categorie) {
    alese.push(...(pe.get(categorie) || []).slice(0, dim));
    pe.delete(categorie);
  }
  const ordine = amesteca([...pe.keys()], rnd);
  while (alese.length < dim && ordine.some((c) => pe.get(c).length)) {
    for (const c of ordine) {
      if (alese.length >= dim) break;
      if (pe.get(c).length) alese.push(pe.get(c).shift());
    }
  }
  if (alese.length < dim) throw new Error(`nu sunt destule fire noi (${alese.length} din ${dim}); mai trebuie fire din afara eșantionului`);
  return alese;
}

// Cine scrie fiecare text: 5 ai omului și 5 ai OS-ului; în fiecare jumătate 2–3 ai omului; în fiecare categorie,
// pe cât se poate, jumătate și jumătate. Ordinea e amestecată în interiorul fiecărei jumătăți.
function distribuie(alese, samanta) {
  const rnd = aleator(`${samanta}|distribuie`);
  const pe = new Map();
  for (const f of amesteca(alese, rnd)) {
    if (!pe.has(f.categorie)) pe.set(f.categorie, []);
    pe.get(f.categorie).push(f);
  }
  const sir = [...pe.values()].flat();
  const jumatate = alese.length / 2;
  let porneste = rnd() < 0.5 ? 'om' : 'os';
  const autori = new Map();
  for (const lista of pe.values()) {
    lista.forEach((f, i) => autori.set(f.id, i % 2 === 0 ? porneste : porneste === 'om' ? 'os' : 'om'));
    if (lista.length % 2) porneste = porneste === 'om' ? 'os' : 'om';
  }
  const omul = () => sir.filter((f) => autori.get(f.id) === 'om');
  // Corectează dacă totalul nu e egal (categorii cu număr impar).
  while (omul().length > jumatate) autori.set(omul().pop().id, 'os');
  while (omul().length < jumatate) autori.set(sir.filter((f) => autori.get(f.id) === 'os').pop().id, 'om');
  const idealeOm = (a, b) => [a, b].every((x) => x >= Math.floor(jumatate / 2) && x <= Math.ceil(jumatate / 2));
  for (let incercare = 0; incercare < 500; incercare++) {
    const ordine = amesteca(sir, rnd);
    const j1 = ordine.slice(0, jumatate);
    const j2 = ordine.slice(jumatate);
    const o1 = j1.filter((f) => autori.get(f.id) === 'om').length;
    const o2 = j2.filter((f) => autori.get(f.id) === 'om').length;
    if (idealeOm(o1, o2)) return ordine.map((f, i) => ({ fir: f.id, categorie: f.categorie, autor: autori.get(f.id), jumatate: i < jumatate ? 1 : 2 }));
  }
  throw new Error('nu s-a putut echilibra calupul pe jumătăți');
}

// ---------------------------------------------------------------- scorul, titlul

const medie = (v) => (v.length ? v.reduce((s, x) => s + x, 0) / v.length : null);
const rotunjeste = (x, z = 2) => (x == null ? null : Math.round(x * 10 ** z) / 10 ** z);

function scor(itemi) {
  const om = itemi.filter((i) => i.autor === 'om' && i.nota != null).map((i) => i.nota);
  const os = itemi.filter((i) => i.autor === 'os' && i.nota != null).map((i) => i.nota);
  const mo = medie(om);
  const ms = medie(os);
  const pacalit = mo && ms != null ? (ms / mo) * 100 : null;
  let verdict = null;
  if (pacalit != null) verdict = pacalit >= PRAG_TRECE ? 'trece' : pacalit >= PRAG_INCA ? 'inca-un-calup' : 'mai-e-de-lucru';
  return {
    media_om: rotunjeste(mo), media_os: rotunjeste(ms), pacalit_procent: rotunjeste(pacalit, 1), verdict,
    forma: mo != null && mo < 3 ? 'Textele lui reale primesc sub 3 stele: problema e forma (textul curat sună a AI), nu vocea.' : null,
  };
}

function titlu(procent) {
  if (procent == null) return null;
  if (procent >= 95) return 'Gemenul de cerneală';
  if (procent >= PRAG_TRECE) return 'Dubla de încredere';
  if (procent >= PRAG_INCA) return 'Ucenicul de condei';
  return 'Începătorul cu răbdare';
}

// Hotărârea pe toate calupurile (din v1, `docs/tehnic/voce.md`): după un calup, verdictul lui (între 60% și 85%,
// „încă un calup”); de la al doilea, hotărârea e pe media lor: trece de la 85%, altfel vocea mai e de lucru (fără
// calupuri la nesfârșit).
function hotarare(procente) {
  if (!procente.length) return null;
  const m = medie(procente);
  if (procente.length === 1) return m >= PRAG_TRECE ? 'trece' : m >= PRAG_INCA ? 'inca-un-calup' : 'mai-e-de-lucru';
  return m >= PRAG_TRECE ? 'trece' : 'mai-e-de-lucru';
}

// Rezultatul pe toate calupurile dezvăluite: media păcălirii, calupurile, titlul, hotărârea.
function rezumat(stare) {
  const gata = stare.calupuri.filter((c) => c.stare === 'dezvaluit');
  const procente = gata.map((c) => c.scor.pacalit_procent).filter((x) => x != null);
  const medieProcent = procente.length ? rotunjeste(medie(procente), 1) : null;
  return { calupuri: gata.length, pacalit_mediu: medieProcent, titlu: titlu(medieProcent), hotarare: hotarare(procente) };
}

// ---------------------------------------------------------------- starea pe disc

const DIR_IMPLICIT = path.join('data', 'import', 'voce', 'quiz');
const cale = (dir, f) => path.join(dir, f);
const citesteJson = (f, implicit) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : implicit);
const scrieJson = (f, v) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, `${JSON.stringify(v, null, 2)}\n`);
};

function citesteStare(dir) {
  return citesteJson(cale(dir, 'stare.json'), { versiune: 1, samanta: 'quiz', calupuri: [], folosite: [], tradari: [] });
}
const scrieStare = (dir, s) => scrieJson(cale(dir, 'stare.json'), s);
const calupul = (stare, nr) => {
  const c = stare.calupuri.find((x) => x.nr === Number(nr));
  if (!c) throw new Error(`nu există calupul ${nr}`);
  return c;
};

// Pasul 1: alege firele și pregătește pentru OS DOAR mesajele primite la care trebuie să scrie.
function pregateste(dir, { categorie = null, samanta, exclude = [] } = {}) {
  const fire = citesteJson(cale(dir, 'fire.json'), null);
  if (!Array.isArray(fire)) throw new Error(`lipsește ${cale(dir, 'fire.json')}: firele reale (mesaj primit și răspunsul omului), aduse de rolul care citește sursa`);
  const stare = citesteStare(dir);
  if (samanta) stare.samanta = samanta;
  if (stare.calupuri.some((c) => c.stare !== 'dezvaluit')) throw new Error('există un calup nedezvăluit; îl termini întâi');
  const nr = stare.calupuri.length + 1;
  const sam = `${stare.samanta}|calup${nr}`;
  const alese = alegeFire(fire, { exclude, folosite: stare.folosite, categorie, samanta: sam });
  const plan = distribuie(alese, sam);
  const dupaId = new Map(alese.map((f) => [f.id, f]));
  const itemi = plan.map((p) => ({ fir: p.fir, categorie: p.categorie, autor: p.autor, jumatate: p.jumatate, primit: dupaId.get(p.fir).primit, nota: null }));
  const calup = { nr, categorie, stare: 'asteapta-os', itemi, valid: null, avertismente: [] };
  stare.calupuri.push(calup);
  stare.folosite.push(...alese.map((f) => f.id));
  scrieStare(dir, stare);
  const pentruOs = plan.filter((p) => p.autor === 'os').map((p) => ({ id: p.fir, categorie: p.categorie, primit: dupaId.get(p.fir).primit }));
  scrieJson(cale(dir, `pentru-os-${nr}.json`), pentruOs);
  return { calup: nr, pentru_os: pentruOs.length, fisier: cale(dir, `pentru-os-${nr}.json`) };
}

// Pasul 2: după ce OS-ul a scris răspunsurile, normalizează toate textele la fel și închide calupul.
function construieste(dir, nr, { corectii = {} } = {}) {
  const stare = citesteStare(dir);
  const calup = calupul(stare, nr);
  // Se poate reconstrui cât n-a primit nicio notă: după avertismente sau cu corecturi de mână (proba 49a).
  const fataNote = calup.stare === 'in-curs' && !calup.itemi.some((i) => i.nota != null);
  if (calup.stare !== 'asteapta-os' && !fataNote) throw new Error(`calupul ${nr} e deja construit și a primit note: nu se mai reface`);
  const fire = new Map(citesteJson(cale(dir, 'fire.json'), []).map((f) => [f.id, f]));
  const raspunsuri = citesteJson(cale(dir, `raspunsuri-os-${nr}.json`), null);
  if (!raspunsuri) throw new Error(`lipsește ${cale(dir, `raspunsuri-os-${nr}.json`)}: răspunsurile asistentului personal, ca { "<id fir>": "text" }`);
  const dictionar = invata([...fire.values()].map((f) => f.raspuns_om), DICTIONAR_IMPLICIT);
  for (const i of calup.itemi) {
    const brut = i.autor === 'om' ? fire.get(i.fir).raspuns_om : raspunsuri[i.fir];
    if (!String(brut || '').trim()) throw new Error(`lipsește răspunsul asistentului personal pentru firul ${i.fir}`);
    if (i.autor === 'os' && String(brut).trim() === String(fire.get(i.fir).raspuns_om).trim()) throw new Error(`răspunsul asistentului personal pentru ${i.fir} e identic cu cel real: asistentul personal n-avea voie să-l vadă`);
    i.text = normalizeaza(brut, { dictionar, corectii });
  }
  calup.itemi = calup.itemi.map((i, k) => ({ ...i, nr: k + 1 }));
  // Verificarea uniformității: după normalizare, forma nu mai are voie să deosebească autorii.
  const pe = (a) => calup.itemi.filter((i) => i.autor === a).map((i) => i.text);
  const dO = densitateDiacritice(pe('om'), dictionar);
  const dS = densitateDiacritice(pe('os'), dictionar);
  const gO = greseliLa100(pe('om'));
  const gS = greseliLa100(pe('os'));
  const av = [];
  const parteDiac = (texte) => {
    const c = texte.flatMap((t) => cuvinte(cedila(t)));
    return c.length ? c.filter(areDiacritice).length / c.length : 0;
  };
  const diferentaParte = Math.abs(parteDiac(pe('om')) - parteDiac(pe('os')));
  if (diferentaParte > 0.3 || (dO != null && dS != null && Math.abs(dO - dS) > 0.1)) av.push(`diacriticele diferă între autori (păstrate: ${dO == null ? '-' : rotunjeste(dO)} față de ${dS == null ? '-' : rotunjeste(dS)}; ponderea cuvintelor cu diacritice diferă cu ${rotunjeste(diferentaParte)}): completezi dicționarul sau corecturile și refaci calupul`);
  if (gO > 1 || gS > 1) av.push(`au rămas greșeli mici de formă (om ${rotunjeste(gO)} / OS ${rotunjeste(gS)} la 100 de cuvinte): calupul nu e valid până nu se curăță la fel`);
  calup.valid = av.length === 0;
  calup.avertismente = av;
  calup.stare = 'in-curs';
  scrieStare(dir, stare);
  return { calup: calup.nr, valid: calup.valid, avertismente: av };
}

// Ce vede ecranul: textele, fără autor, până la dezvăluire. Contractul de date pentru o interfață.
function vedere(dir, nr) {
  const stare = citesteStare(dir);
  const calup = calupul(stare, nr);
  const dezvaluit = calup.stare === 'dezvaluit';
  return {
    calup: calup.nr, categorie: calup.categorie, stare: calup.stare, valid: calup.valid, total: calup.itemi.length,
    notate: calup.itemi.filter((i) => i.nota != null).length,
    itemi: calup.itemi.filter((i) => i.text).map((i) => ({
      nr: i.nr, categorie: i.categorie, jumatate: i.jumatate, primit: i.primit, text: i.text, nota: i.nota,
      ...(dezvaluit ? { autor: i.autor } : {}),
    })),
    scor: dezvaluit ? calup.scor : null,
    tradari: dezvaluit ? stare.tradari.filter((t) => t.calup === calup.nr) : [],
    categorii_urmatoare: [...new Set(stare.calupuri.flatMap((c) => c.itemi.map((i) => i.categorie)))],
    rezumat: rezumat(stare),
  };
}

function noteaza(dir, nr, itemNr, nota) {
  const n = Number(nota);
  if (!Number.isInteger(n) || n < 1 || n > 5) throw new Error('nota e un număr întreg de la 1 la 5');
  const stare = citesteStare(dir);
  const calup = calupul(stare, nr);
  if (calup.stare !== 'in-curs') throw new Error(`calupul ${nr} nu e în curs (${calup.stare})`);
  const item = calup.itemi.find((i) => i.nr === Number(itemNr));
  if (!item) throw new Error(`calupul ${nr} nu are textul ${itemNr}`);
  item.nota = n;
  scrieStare(dir, stare);
  return { calup: calup.nr, text: item.nr, nota: n, notate: calup.itemi.filter((i) => i.nota != null).length };
}

// La finalul calupului: scorul și dezvăluirea. Doar când toate cele 10 au notă.
function dezvaluie(dir, nr) {
  const stare = citesteStare(dir);
  const calup = calupul(stare, nr);
  if (calup.stare === 'dezvaluit') return vedere(dir, nr);
  if (calup.stare !== 'in-curs') throw new Error(`calupul ${nr} nu e în curs (${calup.stare})`);
  const lipsa = calup.itemi.filter((i) => i.nota == null).map((i) => i.nr);
  if (lipsa.length) throw new Error(`mai lipsesc notele pentru textele: ${lipsa.join(', ')}`);
  calup.scor = scor(calup.itemi);
  calup.stare = 'dezvaluit';
  scrieStare(dir, stare);
  return vedere(dir, nr);
}

// „Ce m-a dat de gol”: confirmat de om dintr-un click (sau o frază) după dezvăluire.
function tradare(dir, nr, text) {
  const stare = citesteStare(dir);
  const calup = calupul(stare, nr);
  if (calup.stare !== 'dezvaluit') throw new Error('„ce m-a dat de gol” se confirmă după dezvăluire');
  const t = String(text || '').trim();
  if (!t) throw new Error('lipsește textul');
  stare.tradari.push({ calup: calup.nr, text: t });
  scrieStare(dir, stare);
  return { calup: calup.nr, tradari: stare.tradari.filter((x) => x.calup === calup.nr).length };
}

// ---------------------------------------------------------------- scrierea în vocea detaliată

const INCEPUT = '<!-- quiz-voce:inceput -->';
const SFARSIT = '<!-- quiz-voce:sfarsit -->';

function sectiune(stare) {
  const r = rezumat(stare);
  const linii = ['## Quiz-ul vocii', '', 'Rezultatele calupurilor, scrise de instrumentul de quiz; „ce a trădat-o” e confirmat de om. Un calup are 10 texte, jumătate ale lui, jumătate ale asistentului personal, toate normalizate la fel.', ''];
  if (!r.calupuri) {
    linii.push('Niciun calup dezvăluit încă.');
  } else {
    linii.push('| Calup | Categoria | Media lui | Media asistentului personal | Păcălit | Verdict |', '|---|---|---|---|---|---|');
    for (const c of stare.calupuri.filter((x) => x.stare === 'dezvaluit')) {
      const v = { trece: 'trece', 'inca-un-calup': 'încă un calup', 'mai-e-de-lucru': 'mai e de lucru' }[c.scor.verdict] || '';
      linii.push(`| ${c.nr} | ${c.categorie || 'amestecat'} | ${c.scor.media_om} | ${c.scor.media_os} | ${c.scor.pacalit_procent}% | ${v} |`);
    }
    linii.push('', `Păcălit în medie: ${r.pacalit_mediu}% (pragurile: ${PRAG_TRECE}% trece, ${PRAG_INCA}–${PRAG_TRECE}% încă un calup, apoi hotărârea pe media lor, sub ${PRAG_INCA}% mai e de lucru). Titlu: ${r.titlu}.`);
    linii.push('', `Hotărârea: ${{ trece: 'trece', 'inca-un-calup': 'încă un calup', 'mai-e-de-lucru': 'vocea mai e de lucru' }[r.hotarare]}.`);
    const forme = stare.calupuri.filter((x) => x.stare === 'dezvaluit' && x.scor.forma).map((x) => `calupul ${x.nr}`);
    if (forme.length) linii.push('', `Atenție: la ${forme.join(', ')} textele reale ale lui au primit sub 3 stele în medie; problema e forma, nu vocea.`);
    linii.push('', '### Ce a trădat-o');
    if (stare.tradari.length) for (const t of stare.tradari) linii.push(`- ${t.text} (calupul ${t.calup}; confirmat de om)`);
    else linii.push('- (nimic confirmat încă)');
  }
  return `${INCEPUT}\n${linii.join('\n')}\n${SFARSIT}`;
}

function scrieVoce(dir, fisier) {
  if (!fs.existsSync(fisier)) throw new Error(`nu există ${fisier} (vocea detaliată se creează întâi din șablon)`);
  const stare = citesteStare(dir);
  const bloc = sectiune(stare);
  let t = fs.readFileSync(fisier, 'utf8');
  const a = t.indexOf(INCEPUT);
  const b = t.indexOf(SFARSIT);
  t = a >= 0 && b > a ? t.slice(0, a) + bloc + t.slice(b + SFARSIT.length) : `${t.replace(/\s+$/, '')}\n\n${bloc}\n`;
  fs.writeFileSync(fisier, t);
  return rezumat(stare);
}

module.exports = {
  DICTIONAR_IMPLICIT, DIM_CALUP, PRAG_TRECE, PRAG_INCA, DIR_IMPLICIT,
  normalizeaza, invata, densitateDiacritice, greseliLa100, amprenta, rataImitata,
  alegeFire, distribuie, scor, titlu, rezumat, hotarare,
  citesteStare, pregateste, construieste, vedere, noteaza, dezvaluie, tradare, scrieVoce, sectiune,
};
