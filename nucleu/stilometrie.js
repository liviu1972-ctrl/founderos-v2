'use strict';
// Stilometria vocii: măsurători deterministe pe textele scrise de om (emailuri sau mesaje de WhatsApp), pentru zona
// „Cum scrii” a panoului de onboarding și pentru asistent. Ieșirea are doar cifre și expresii scurte, cu numele
// celorlalți mascate: niciodată textul întreg.
//
// Din v1 (`tools/stilometrie.js`, testele din `tests/voce.test.js`): mascarea numelor, legarea rândurilor rupte ale
// emailului, cuvintele pe frază, diacriticele, registrul (formal / informal), saluturile, încheierile și expresiile
// recurente (2–3 cuvinte, în cel puțin 3 texte și 2 grupuri, cu un cuvânt funcțional și unul nefuncțional).
// Ce s-a schimbat: intrarea e o listă de texte în memorie (corpusul îl face `voce.js importa`), nu un director cu antet
// pe fiecare fișier; „cât la sută din texte au diacritice” se socotește pe textele care au măcar un cuvânt ce le cere
// (după dicționarul testului vocii), nu doar pe cele lungi; salutul și încheierea se dau cu diacriticele omului și fără
// nume; s-au adăugat distribuția frazelor pe lungimi și orele la care scrie omul. Numele omului (`nume`) nu se mascează,
// ca încheierea „Mulțumesc, Ilinca” să rămână a omului. Nu s-au preluat: distanța Delta, curba de saturație și benzile
// de vechime (v2 nu le folosește).
//
// Un text: { text, categorie?, grup?, ora?, sursa: 'email' | 'whatsapp' }. `grup` ține expresiile pe grupuri (implicit
// categoria); `ora` (0–23) e ora la care a scris omul, când se știe.
//
// Ieșirea lui `masoara` (forma din `cunoastere/profil/cifre.yaml`, `voce` și `whatsapp.voce`):
//   texte, cuvinte, cuvinte_pe_text (lungimea unui mesaj), cuvinte_pe_fraza, fraze: [≤5, 6–10, 11–15, 16–20, >20] (procente), diacritice_texte_procent,
//   diacritice_cuvinte_procent, litera_mica_procent, formal_la_1000, informal_la_1000, exclamari_la_100,
//   intrebari_la_100, emoji_la_100, engleza_procent, incepe: [{ text, procent }], incheie: [{ text, procent }]
//   (`text` null: fără salut, fără încheiere), expresii: [{ text, de }], ore: [24 de numere] | null,
//   pe_categorii: [{ categorie, texte, cuvinte_pe_fraza, diacritice_texte_procent, litera_mica_procent,
//   formal_la_1000, informal_la_1000, incepe }], cele cu mai multe texte întâi

const { DICTIONAR_IMPLICIT } = require('./quiz-voce');

const fara = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[şș]/g, 's').replace(/[ţț]/g, 't');

// Cuvintele funcționale românești (fără diacritice), din v1: „amprenta” stilometrică, puțin dependentă de subiect.
const FUNCTIONALE = ('si in de la cu pe ca sa nu se este e a o un una care mai pentru din ce dar sau daca pana dupa fara prin ' +
  'sunt am ai are avem au va te ma ne le lui ei acest aceasta asta aici acum doar deja inca foarte bine poate trebuie ' +
  'vreau cred deci apoi insa totusi adica cand unde cum cat tot toate nici chiar iar decat atunci').split(' ');
const RO = new Set(('si in de la cu pe ca sa nu se este e sunt care mai pentru din ce dar sau daca pana dupa fara ' +
  'va te ma ne le lui acest aceasta asta aici acum doar deja inca foarte bine poate trebuie am avem').split(' '));
const EN = new Set(('the and of to is for with you we it this that be have has will would can could should please thanks ' +
  'thank sorry ok okay deadline feedback meeting call update email mail link file files task tasks check team brief ' +
  'design mockup layout workflow app setup business marketing sales manager management board cost costs budget ' +
  'report status follow up asap best regards hi hello dear cheers job issue issues fix done ready start stop order ' +
  'delivery invoice offer price pricing target meeting online share folder drive sheet template').split(' '));
const SALUT = /^(buna|salut|hello|hi|hey|hei|dear|stimat|neata|servus|ziua|seara|dimineata|draga|ciao|sarut)/;
// Cuvintele unei încheieri care încep cu majusculă fără să fie nume.
const INCHEIERE = /^(multumesc|multumim|mersi|merci|pa|salut|toate|numai|cu|o|zi|ziua|seara|weekend|thanks|thank|best|regards|cheers|va|iti|te|imbratisari|pupici|sanatate|spor)$/;

// Din v1: cuvintele cu majusculă care nu încep o propoziție devin <nume>, la fel mențiunile (@…) și ce urmează după
// o formulă de adresare prescurtată („dl.”, „dna.”). `pastreaza`: numele omului, care nu se mascează.
const ADRESARE = /^(dl|dna|dra|d-l|d-na|d-ra|dnul|dnei|ing|dr|mr|mrs|ms)\.?$/i;
function mascheaza(linie, pastreaza = new Set()) {
  let inceput = true;
  let dupaAdresare = false;
  return String(linie).replace(/@[\p{L}\p{N}_.-]+/gu, '<nume>').split(/(\s+)/).map((t) => {
    if (/^\s+$/.test(t)) {
      if (t.includes('\n')) inceput = true;
      return t;
    }
    const curat = t.replace(/^[^\p{L}<>]+|[^\p{L}<>]+$/gu, '');
    const nume = /^\p{Lu}/u.test(curat) && !/^\p{Lu}+$/u.test(curat) && (!inceput || dupaAdresare) && !pastreaza.has(fara(curat).toLowerCase());
    const rezultat = nume ? t.replace(curat, '<nume>') : t;
    dupaAdresare = ADRESARE.test(curat);
    inceput = /[.!?:]$/.test(t) && !dupaAdresare;
    return rezultat;
  }).join('');
}

const cuvinte = (s) => (String(s).match(/[\p{L}][\p{L}\p{M}'’-]*/gu) || []);
const areDiacritice = (w) => /[ăâîșțşţ]/i.test(w);
const ceRDiacritice = (w) => {
  const k = w.toLowerCase();
  return Object.prototype.hasOwnProperty.call(DICTIONAR_IMPLICIT, k) && DICTIONAR_IMPLICIT[k] !== k;
};

// O formulă scurtă (salut, încheiere), fără nume și fără punctuația de la capete: „Bună ziua <nume>,” → „Bună ziua”.
function formula(linie) {
  return linie.replace(/<nume>/g, ' ').replace(/\s+([,.!?;:])/g, '$1').replace(/[,;:]\s*(?=[,;:]|$)/g, '')
    .replace(/\s+/g, ' ').replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '').trim();
}

// Încheierea: ultimul rând scurt (cel mult 5 cuvinte), ca în v1; când ultimul rând e doar semnătura (un cuvânt) și
// rândul dinainte e scurt, amândouă („Mulțumesc, Ilinca”). Un cuvânt cu majusculă care nu e al omului și nu e al unei
// formule de încheiere e un nume și pleacă.
// Rândurile de semnătură de la coadă (funcția cu numele organizației, telefonul, adresa de web) nu sunt încheierea
// omului: proba 49a număra „SRL” drept încheiere, din „Administrator, Atelier Nord SRL”.
const SEMNATURA = (l) => /\b(S\.?R\.?L\.?|S\.A\.|SA|PFA)(?![\p{L}])/u.test(l) || /\b(tel|telefon|mobil|www)\b|https?:|@|\d{6,}/i.test(l);
function incheierea(toate, pastreaza) {
  const linii = [...toate];
  while (linii.length > 1 && SEMNATURA(linii[linii.length - 1])) linii.pop();
  if (linii.length < 2) return null;
  const ultima = linii[linii.length - 1];
  const n = cuvinte(ultima).length;
  if (n > 5) return null;
  let parti = [ultima];
  const penultima = linii[linii.length - 2];
  if (n === 1 && linii.length > 2 && cuvinte(penultima).length <= 4) parti = [penultima.replace(/[,\s]+$/, ''), ultima];
  const curat = parti.map((l) => l.split(/(\s+)/).map((t) => {
    const w = t.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
    if (!w || !/^\p{Lu}/u.test(w) || /^\p{Lu}+$/u.test(w)) return t;
    const k = fara(w).toLowerCase();
    return pastreaza.has(k) || INCHEIERE.test(k) ? t : t.replace(w, '<nume>');
  }).join('')).join(', ');
  return formula(curat) || null;
}

const LIMITE_FRAZE = [5, 10, 15, 20];

function masoaraUnul(t, pastreaza) {
  const text = String(t.text || '');
  const c = cuvinte(text);
  const mici = c.map((w) => fara(w.toLowerCase()));
  // Din v1: emailurile în text simplu au rândurile rupte la ~70–78 de caractere: un rând lung continuă fraza, unul
  // scurt (salut, listă) o încheie, la fel ca rândul gol și punctuația finală. În chat, fiecare rând e un mesaj.
  const legat = t.sursa === 'whatsapp' ? text
    : text.split('\n').map((l, j, toate) => (j < toate.length - 1 && l.trim().length >= 60 ? `${l} ` : `${l}\n`)).join('');
  const fraze = legat.split(/[.!?…]+|\n+/).map((p) => cuvinte(p).length).filter((n) => n > 0);
  const linii = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const ro = mici.filter((w) => RO.has(w)).length;
  const en = mici.filter((w) => EN.has(w)).length;
  const limba = en > ro ? 'en' : 'ro';
  const joasa = fara(text.toLowerCase());
  const prima = linii[0] ? mascheaza(linii[0], pastreaza) : '';
  const scurt = (l) => fara(l.toLowerCase()).replace(/[^\p{L}<> ]/gu, ' ').replace(/\s+/g, ' ').trim();
  const salut = prima && cuvinte(prima).length <= 6 && SALUT.test(scurt(prima)) ? formula(prima).split(' ').slice(0, 3).join(' ') : null;
  const cuDiacritice = c.filter(areDiacritice).length;
  return {
    categorie: t.categorie || null,
    grup: t.grup || t.categorie || '-',
    ora: Number.isInteger(t.ora) && t.ora >= 0 && t.ora < 24 ? t.ora : null,
    n: c.length,
    limba,
    fraze,
    cuDiacritice,
    // textul are măcar un cuvânt care cere diacritice: unul scris cu ele sau unul din dicționar scris fără
    oportunitate: cuDiacritice > 0 || c.some(ceRDiacritice),
    engleza: limba === 'ro' ? en : 0,
    formal: (joasa.match(/\b(dumneavoastr[a]|dvs|d-voastra|dumneata|va rog|va multumesc|va doresc)\b/g) || []).length,
    informal: (joasa.match(/\b(te rog|iti multumesc|mersi|tu|tie|poti|ai putea)\b/g) || []).length,
    exclamari: (text.match(/!/g) || []).length,
    intrebari: (text.match(/\?/g) || []).length,
    emoji: (text.match(/\p{Extended_Pictographic}|[:;]-?[)(DP]/gu) || []).length,
    litereMici: /^\p{Ll}/u.test(text.replace(/^[^\p{L}]+/u, '')),
    salut: salut || null,
    incheiere: t.sursa === 'whatsapp' ? null : incheierea(linii, pastreaza),
    // pentru expresii: cuvintele fără diacritice (cheia) și cum le scrie omul (cum se arată)
    tokeni: cuvinte(mascheaza(text, pastreaza)).map((w) => (w === 'nume' ? { k: '<nume>', o: '<nume>' } : { k: fara(w.toLowerCase()), o: w.toLowerCase() })),
  };
}

const medie = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const r1 = (x) => Math.round(x * 10) / 10;
const procent = (a, b) => (b ? Math.round((a / b) * 100) : null);

// Cele mai dese forme (salut, încheiere): cheia fără diacritice, arătată cum o scrie omul cel mai des. `null` = fără.
function forme(valori, total, k = 3) {
  const pe = new Map();
  for (const v of valori) {
    const cheie = v === null ? '' : fara(v.toLowerCase());
    if (!pe.has(cheie)) pe.set(cheie, { n: 0, variante: new Map() });
    const x = pe.get(cheie);
    x.n += 1;
    if (v !== null) x.variante.set(v, (x.variante.get(v) || 0) + 1);
  }
  const cu = [...pe.entries()].filter(([c]) => c !== '').sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0])).slice(0, k)
    .map(([, x]) => ({ text: [...x.variante.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0], procent: procent(x.n, total) }));
  const fara_ = pe.get('');
  return fara_ ? [...cu, { text: null, procent: procent(fara_.n, total) }] : cu;
}

function profil(m) {
  const cuv = m.reduce((s, x) => s + x.n, 0);
  const la = (k, baza = 100) => (cuv ? r1((m.reduce((s, x) => s + x[k], 0) / cuv) * baza) : 0);
  const ro = m.filter((x) => x.limba === 'ro');
  const cuvRo = ro.reduce((s, x) => s + x.n, 0);
  const toateFrazele = m.flatMap((x) => x.fraze);
  const pe = [0, 0, 0, 0, 0];
  for (const f of toateFrazele) pe[LIMITE_FRAZE.findIndex((l) => f <= l) < 0 ? 4 : LIMITE_FRAZE.findIndex((l) => f <= l)] += 1;
  const cuOport = m.filter((x) => x.oportunitate);
  return {
    texte: m.length,
    cuvinte: cuv,
    cuvinte_pe_text: r1(medie(m.map((x) => x.n))),
    cuvinte_pe_fraza: r1(medie(toateFrazele)),
    fraze: pe.map((n) => procent(n, toateFrazele.length) || 0),
    diacritice_texte_procent: procent(cuOport.filter((x) => x.cuDiacritice > 0).length, cuOport.length),
    diacritice_cuvinte_procent: la('cuDiacritice'),
    litera_mica_procent: procent(m.filter((x) => x.litereMici).length, m.length),
    formal_la_1000: la('formal', 1000),
    informal_la_1000: la('informal', 1000),
    exclamari_la_100: la('exclamari'),
    intrebari_la_100: la('intrebari'),
    emoji_la_100: la('emoji'),
    engleza_procent: cuvRo ? r1((ro.reduce((s, x) => s + x.engleza, 0) / cuvRo) * 100) : 0,
    incepe: forme(m.map((x) => x.salut), m.length),
    incheie: forme(m.map((x) => x.incheiere), m.length),
  };
}

// Din v1: expresiile recurente, 2–3 cuvinte, în cel puțin 3 texte și 2 grupuri, fără nume. Stilul, nu subiectul: măcar
// un cuvânt funcțional și măcar unul nefuncțional („să fie”, „vă rog frumos”). Cu un singur grup în tot corpusul,
// condiția grupurilor cade (altfel n-ar ieși nimic). Se arată cu diacriticele omului.
function expresii(m, { maxim = 10 } = {}) {
  const grupuriToate = new Set(m.map((x) => x.grup));
  const minGrupuri = grupuriToate.size >= 2 ? 2 : 1;
  const gasite = new Map();
  for (const x of m) {
    const vazute = new Set();
    for (let n = 2; n <= 3; n++) {
      for (let i = 0; i + n <= x.tokeni.length; i++) {
        const g = x.tokeni.slice(i, i + n);
        const k = g.map((w) => w.k);
        if (k.includes('<nume>') || k.every((w) => FUNCTIONALE.includes(w)) || !k.some((w) => FUNCTIONALE.includes(w)) || k.some((w) => w.length < 2 || /\d/.test(w))) continue;
        const e = k.join(' ');
        if (vazute.has(e)) continue;
        vazute.add(e);
        if (!gasite.has(e)) gasite.set(e, { texte: 0, grupuri: new Set(), forme: new Map() });
        const v = gasite.get(e);
        v.texte += 1;
        v.grupuri.add(x.grup);
        const o = g.map((w) => w.o).join(' ');
        v.forme.set(o, (v.forme.get(o) || 0) + 1);
      }
    }
  }
  return [...gasite.entries()].filter(([, v]) => v.texte >= 3 && v.grupuri.size >= minGrupuri)
    .sort((a, b) => b[1].texte - a[1].texte || a[0].localeCompare(b[0])).slice(0, maxim)
    .map(([, v]) => ({ text: [...v.forme.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0], de: v.texte }));
}

function ore(m) {
  const cu = m.filter((x) => x.ora !== null);
  if (!cu.length) return null;
  const o = Array(24).fill(0);
  for (const x of cu) o[x.ora] += 1;
  return o;
}

// Măsurătorile unui corpus: cifrele pe tot, pe categorii, expresiile și orele. `nume`: numele omului (nu se mascează).
function masoara(texte, { nume = [] } = {}) {
  const pastreaza = new Set(nume.flatMap((x) => String(x).split(/\s+/)).filter(Boolean).map((x) => fara(x).toLowerCase()));
  const m = texte.filter((t) => t && String(t.text || '').trim()).map((t) => masoaraUnul(t, pastreaza));
  if (!m.length) return null;
  const pe = {};
  for (const x of m) if (x.categorie) (pe[x.categorie] ||= []).push(x);
  const peCategorii = Object.entries(pe).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])).map(([c, l]) => {
    const p = profil(l);
    return { categorie: c, texte: p.texte, cuvinte_pe_fraza: p.cuvinte_pe_fraza, diacritice_texte_procent: p.diacritice_texte_procent, litera_mica_procent: p.litera_mica_procent, formal_la_1000: p.formal_la_1000, informal_la_1000: p.informal_la_1000, incepe: (p.incepe[0] && p.incepe[0].text) || null };
  });
  return { ...profil(m), expresii: expresii(m), ore: ore(m), pe_categorii: peCategorii };
}

module.exports = { masoara, mascheaza, expresii, profil, FUNCTIONALE, LIMITE_FRAZE };
