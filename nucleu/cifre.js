'use strict';
// Cifrele profilului omului, în `cunoastere/profil/cifre.yaml` al locului personal (panoul de onboarding, zonele „Ce am
// citit”, „Cum scrii”, „Unde îți merge timpul”, WhatsApp, testul vocii). Afirmațiile rămân în fișierele `.md` ale
// profilului (o singură sursă, citibilă de om); aici stau doar numere și expresii scurte, fără texte întregi și fără
// numerele de telefon ale altora. Fișierul îl scriu numai comenzile programului (`voce.js importa`, `voce.js noteaza`,
// `voce.js whatsapp`, `voce.js quiz`); asistentul nu scrie YAML cu mâna. Un fișier stricat se citește ca gol.
//
// Forma (fiecare parte o scrie o singură comandă; o scriere nouă a unei părți o înlocuiește, cheie cu cheie):
//   emailuri:   la, adrese, citite, nu_se_citesc, citite_pe_ani: { <an>: n }, primul_an  (voce.js importa)
//               trimise, trimise_pe_ani: { <an>: n }                                     (voce.js noteaza inventar)
//   calendar:   intalniri, zile, de_la, pana_la                                         (voce.js noteaza calendar)
//   timp:       zile, ore, parti: [{ nume, procent }]                                   (voce.js noteaza timp)
//   cost:       tokeni (totalul), minute, sursa (sesiune | asistent), pe_surse: { emailuri, whatsapp } (tokenii
//               fiecărei citiri), inceput: { la, sesiune, tokeni, surse } cât ține o citire
//                                                                                       (voce.js noteaza citire | cost)
//   voce:       la, plus măsurătorile din `nucleu/stilometrie.js`, pe emailurile omului (voce.js importa)
//   whatsapp:   la, de_la, conversatii_total, grupuri_total, mesaje, ale_tale, grupuri: [{ nume, mesaje, ale_tale,
//               mesaje_90, ale_tale_90, ultima, fel (scrii-des | citesti | tacut), tacut_de_luni }], conversatii:
//               [{ nume, mesaje, ale_tale, ultima }], ore, praguri, scoase: [{ nume, fel (grup | in-doi) }] (ce a scos
//               omul: doar numele; rămâne scos la citirile următoare) (voce.js whatsapp inventar);
//               importat: { la, mesaje, conversatii, scoase }, voce: { … } (voce.js whatsapp importa)
//   oameni_voce: la, mod (zile | medie-canale), n, candidati, prag_texte, alesi: [{ nume, zile, pondere, emailuri,
//               whatsapp }], rezerve: [nume], sariti: [{ nume, motiv }], scoase           (voce.js oameni alege);
//               masurat_la, masurat: [{ nume, emailuri, whatsapp, rezerva, comun, canale: { email, whatsapp },
//               email_feluri: { raspuns, nou } | null, pe_canal: { diferente } | null, sursa }], sariti_la_citire                                    (voce.js importa | whatsapp importa)
//   test_vocii: calupuri, pacalit, titlu, media_ta, media_asistent, note: [{ nr, nota, autor, categorie }], tradari
//               (voce.js quiz dezvaluie | scrie-voce)

const fs = require('fs');
const path = require('path');
const { parseaza } = require('./yaml');
const { cale } = require('./structura');

const ANTET = [
  '# Cifrele profilului: le scriu doar comenzile programului (voce.js importa, noteaza, whatsapp, quiz).',
  '# Nu se editează de mână. Afirmațiile despre om stau în fișierele .md de lângă.',
];

const eHarta = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const fisier = (personal) => path.join(personal, cale.cifre());

function citeste(personal) {
  try { const v = parseaza(fs.readFileSync(fisier(personal), 'utf8')); return eHarta(v) ? v : {}; } catch { return {}; }
}

// O valoare pe un rând, în YAML-ul simplu al programului (`nucleu/yaml.js` o citește înapoi întocmai).
function scalar(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'null';
  if (typeof v === 'boolean') return String(v);
  return JSON.stringify(String(v));
}
function peUnRand(v) {
  if (Array.isArray(v)) return `[${v.map(peUnRand).join(', ')}]`;
  if (eHarta(v)) {
    const k = Object.keys(v);
    return k.length ? `{ ${k.map((c) => `${c}: ${peUnRand(v[c])}`).join(', ')} }` : '{}';
  }
  return scalar(v);
}
const cheieBuna = (k) => /^[A-Za-z0-9_]+$/.test(k);

// Hărțile de pe primul nivel, pe rânduri; mai jos, o hartă de scalari pe un rând; o listă de hărți, câte una pe rând.
function serializeaza(obiect, ind = 0) {
  const sp = ' '.repeat(ind);
  const r = [];
  for (const [k, v] of Object.entries(obiect)) {
    if (v === undefined) continue;
    if (!cheieBuna(k)) throw new Error(`cifre.yaml: cheia „${k}” nu se poate scrie (doar litere, cifre și _)`);
    if (Array.isArray(v) && v.length && v.every(eHarta)) {
      r.push(`${sp}${k}:`);
      for (const x of v) r.push(`${sp}  - ${peUnRand(x)}`);
    } else if (eHarta(v) && Object.keys(v).length && (ind === 0 || Object.values(v).some((x) => eHarta(x) || (Array.isArray(x) && x.some(eHarta))))) {
      r.push(`${sp}${k}:`);
      r.push(serializeaza(v, ind + 2));
    } else r.push(`${sp}${k}: ${peUnRand(v)}`);
  }
  return r.join('\n');
}

// Unirea: hărțile se unesc cheie cu cheie; o listă sau un scalar se înlocuiește; `undefined` nu schimbă nimic.
function uneste(vechi, nou) {
  if (!eHarta(vechi) || !eHarta(nou)) return nou === undefined ? vechi : nou;
  const r = { ...vechi };
  for (const [k, v] of Object.entries(nou)) {
    if (v === undefined) continue;
    r[k] = eHarta(v) && eHarta(vechi[k]) ? uneste(vechi[k], v) : v;
  }
  return r;
}

// Scrie o schimbare în cifre și întoarce cifrele întregi. `inlocuieste`: părțile date („voce”, „emailuri.citite_pe_ani”)
// se scriu de la zero, nu se unesc cu ce era.
function scrie(personal, schimbare, { inlocuieste = [] } = {}) {
  if (!fs.existsSync(path.join(personal, 'loc.yaml'))) throw new Error(`Nu există locul personal: ${personal}`);
  const vechi = citeste(personal);
  for (const p of inlocuieste) {
    const [a, b] = p.split('.');
    if (!b) delete vechi[a];
    else if (eHarta(vechi[a])) delete vechi[a][b];
  }
  const toate = uneste(vechi, schimbare);
  const f = fisier(personal);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, `${ANTET.join('\n')}\n${serializeaza(toate)}\n`);
  return toate;
}

// ---------- Ce notează asistentul (`voce.js noteaza`) ----------
// Cifrele pe care programul nu le poate măsura singur: le știe doar asistentul, din conectori (calendarul, antetele
// căsuței) sau din concluziile lui (timpul pe proiecte). Costul citirii se măsoară, când se poate, din transcrierea
// sesiunii (tokenii fiecărui răspuns al modelului), între `citire --porneste` și `citire --gata`.

const intreg = (v, ce) => {
  const n = Number(String(v).replace(/[\s.]/g, ''));
  if (!Number.isInteger(n) || n < 0) throw new Error(`${ce} e un număr întreg, de la 0 în sus („${v}”).`);
  return n;
};
const zi = (v, ce) => {
  if (v === undefined || v === null) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v))) throw new Error(`${ce} e o zi, AAAA-LL-ZZ („${v}”).`);
  return String(v);
};
// „2007=60,2008=120” sau ["Clienți și oferte=32", …] → [[cheie, număr]]
function perechi(lista, ce) {
  const l = (Array.isArray(lista) ? lista : String(lista || '').split(',')).map((x) => String(x).trim()).filter(Boolean);
  if (!l.length) throw new Error(`Lipsesc ${ce}, ca „<nume>=<număr>”.`);
  return l.map((x) => {
    const i = x.lastIndexOf('=');
    if (i <= 0) throw new Error(`„${x}” nu e „<nume>=<număr>”.`);
    return [x.slice(0, i).trim(), intreg(x.slice(i + 1), `„${x.slice(0, i).trim()}”`)];
  });
}

// Tokenii sesiunii celei mai noi a locului personal, din transcrierea ei (`~/.claude/projects/<loc>/<sesiune>.jsonl`):
// suma tokenilor de intrare (cu cei din memoria de prompt) și de ieșire ai fiecărui răspuns, o dată pe răspuns.
// null când nu se găsește transcrierea.
function tokeniSesiune(personal, { acasa = process.env.FOUNDEROS_CLAUDE_HOME || path.join(require('os').homedir(), '.claude') } = {}) {
  const dir = path.join(acasa, 'projects', require('./ceas').codProiect(personal));
  let f;
  try {
    f = fs.readdirSync(dir).filter((x) => x.endsWith('.jsonl')).map((x) => ({ x, t: fs.statSync(path.join(dir, x)).mtimeMs })).sort((a, b) => b.t - a.t)[0];
  } catch { return null; }
  if (!f) return null;
  const vazute = new Set();
  let tokeni = 0;
  for (const l of fs.readFileSync(path.join(dir, f.x), 'utf8').split('\n')) {
    let o;
    try { o = JSON.parse(l); } catch { continue; }
    const m = o && o.message;
    const u = m && m.usage;
    if (!u) continue;
    const cheie = m.id || o.requestId || o.uuid;
    if (cheie && vazute.has(cheie)) continue;
    if (cheie) vazute.add(cheie);
    tokeni += ['input_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens', 'output_tokens'].reduce((s, k) => s + (Number(u[k]) || 0), 0);
  }
  return { sesiune: f.x.replace(/\.jsonl$/, ''), tokeni };
}

// Notează o cifră a asistentului. `ce`: inventar | calendar | timp | citire | cost. Întoarce partea scrisă.
function noteaza(personal, ce, o = {}, { acum = new Date(), acasa } = {}) {
  const azi = require('./structura').ziLocala(acum);
  if (ce === 'inventar') {
    const p = perechi(o.trimisePeAni, 'emailurile trimise pe ani (--trimise-pe-ani "2007=60,2008=120")');
    for (const [an] of p) if (!/^\d{4}$/.test(an)) throw new Error(`„${an}” nu e un an.`);
    p.sort((a, b) => a[0].localeCompare(b[0]));
    return scrie(personal, { emailuri: { trimise: p.reduce((s, x) => s + x[1], 0), trimise_pe_ani: Object.fromEntries(p) } }, { inlocuieste: ['emailuri.trimise_pe_ani'] }).emailuri;
  }
  if (ce === 'calendar') {
    return scrie(personal, { calendar: { la: azi, intalniri: intreg(o.intalniri, '--intalniri'), zile: intreg(o.zile, '--zile'), de_la: zi(o.deLa, '--de-la'), pana_la: zi(o.panaLa, '--pana-la') } }, { inlocuieste: ['calendar'] }).calendar;
  }
  if (ce === 'timp') {
    const p = perechi(o.parti, 'părțile timpului („Clienți și oferte=32” …)');
    if (p.some(([, n]) => n > 100)) throw new Error('Un procent e cel mult 100.');
    const total = p.reduce((s, x) => s + x[1], 0);
    if (total > 102) throw new Error(`Procentele fac ${total}: cel mult 100.`);
    return scrie(personal, { timp: { la: azi, zile: intreg(o.zile, '--zile'), ore: o.ore === undefined ? null : intreg(o.ore, '--ore'), parti: p.map(([nume, procent]) => ({ nume, procent })) } }, { inlocuieste: ['timp'] }).timp;
  }
  // Costul, pe surse: `emailuri` (emailurile, calendarul, documentele; implicit) sau `whatsapp`. Totalul e suma lor.
  const sursaCost = o.sursa === undefined || o.sursa === null ? 'emailuri' : String(o.sursa);
  if (['cost', 'citire'].includes(ce) && !['emailuri', 'whatsapp'].includes(sursaCost)) throw new Error(`--sursa e emailuri sau whatsapp („${sursaCost}”).`);
  const cuSursa = (vechi, tokeni, minute, sursa) => {
    const pe = { ...((vechi && vechi.pe_surse) || {}), [sursaCost]: tokeni };
    return { pe_surse: pe, tokeni: Object.values(pe).reduce((s, x) => s + (Number(x) || 0), 0), minute, sursa, inceput: null };
  };
  if (ce === 'cost') {
    const vechi = citeste(personal).cost || {};
    const minute = o.minute === undefined ? (vechi.minute ?? null) : intreg(o.minute, '--minute');
    return scrie(personal, { cost: cuSursa(vechi, intreg(o.tokeni, '--tokeni'), minute, 'asistent') }).cost;
  }
  if (ce === 'citire') {
    const s = tokeniSesiune(personal, acasa ? { acasa } : undefined);
    const vechi = citeste(personal).cost || {};
    if (o.porneste) return scrie(personal, { cost: { inceput: { la: acum.toISOString(), sesiune: s ? s.sesiune : null, tokeni: s ? s.tokeni : null, surse: sursaCost } } }).cost;
    if (!o.gata) throw new Error('citire --porneste (la începutul citirii) sau --gata (la sfârșit).');
    const i = vechi.inceput;
    if (!i || !i.la) throw new Error('Citirea n-a fost pornită: rulezi întâi `voce.js noteaza citire --porneste`.');
    if (!s) throw new Error('Nu găsesc transcrierea sesiunii, deci nici tokenii. Notezi ce știi: `voce.js noteaza cost --tokeni <număr> --minute <număr>`.');
    const tokeni = s.sesiune === i.sesiune && Number.isFinite(i.tokeni) ? Math.max(0, s.tokeni - i.tokeni) : s.tokeni;
    const minute = Math.max(0, Math.round((acum - new Date(i.la)) / 60000));
    const deja = Number(((vechi.pe_surse) || {})[sursaCost]) || 0;
    return scrie(personal, { cost: cuSursa(vechi, deja + tokeni, (Number(vechi.minute) || 0) + minute, 'sesiune') }).cost;
  }
  throw new Error(`„${ce}” nu se notează; se notează: inventar, calendar, timp, citire, cost.`);
}

module.exports = { citeste, scrie, serializeaza, uneste, noteaza, tokeniSesiune };
