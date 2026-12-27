'use strict';
// Destinatarii omului (22 nov.; §11, „Destinatarii omului”; §19, 77). Drepturile omului rămân pe acțiuni
// (`drepturi.yaml`); lângă ele, în locul personal, omul ține o listă de destinatari, cu aceleași trei cuvinte:
// `permite` (asistentul le scrie fără acord), `intreaba` (cu acord) și `refuza` (deloc). Programul, nu modelul,
// verifică destinatarul la fiecare trimitere, în paza care există deja (`adaptoare/claude/paza-email.js`). Lista o
// schimbă doar omul, cu acordul din fereastra aplicației (`destinatari.js`, pusă întreagă la „întreabă”).
//
// Nu e un sistem nou de drepturi: fără numărători, fără urcare automată, fără plafoane (§15, §21). Regula unui grup de
// destinatari (către, cc, bcc) e cea mai strictă: o trimitere e „la permite” doar dacă TOȚI destinatarii sunt ai
// omului sau la `permite` (regula „țintelor permise” din v1, `hooks/lib/mandate.js`).
//
// `destinatari.yaml`:
//   destinatari:
//     - nume: "Mădălina Ionescu"
//       regula: permite
//       email: ["madalina@exemplu.ro"]
//       whatsapp: ["40700000001@c.us"]
//       pentru: "confirmări de primire, programări"
// `pentru` e îndrumare pentru model, nu o verifică programul. Adresele omului însuși rămân în `membri.yaml`.
//
// Jurnalul trimiterilor fără acord: un rând JSON pe trimitere lăsată să plece pe temeiul listei, pe calculator, în afara
// Git, lângă cheile mesajelor către om (`~/.founderos/v2/catre-om/fara-acord.jsonl`; `FOUNDEROS_CATRE_OM_DIR` îl mută).

const fs = require('fs');
const path = require('path');
const { parseaza } = require('./yaml');

const FISIER = 'destinatari.yaml';
const REGULI = ['permite', 'intreaba', 'refuza'];
// de la cea mai îngăduitoare la cea mai strictă; „nelistat” = regula acțiunii din drepturi.yaml
const STRICT = { om: 0, permite: 1, intreaba: 2, nelistat: 3, refuza: 4 };
const ADRESA = /^[^\s@<>,;"'[\]{}]+@[^\s@<>,;"'[\]{}]+\.[^\s@<>,;"'[\]{}]+$/;
const WHATSAPP = /^[0-9a-z._-]+@(c\.us|g\.us|lid)$/;
const JURNAL = 'fara-acord.jsonl';
const PASTRATE = 500;
const MAX_DESPRE = 80;
const eroare = (cod, mesaj, camp = null) => Object.assign(new Error(mesaj), { cod, camp });
const unRand = (s, max = 200) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max); // eslint-disable-line no-control-regex
const cheieNume = (s) => unRand(s).toLowerCase();

const caleFisier = (personal) => path.join(personal, FISIER);

// ---------- Forma ----------

// O adresă de email, cu litere mici; aruncă dacă nu e una.
function email(x) {
  const a = String(x || '').trim().toLowerCase();
  if (!ADRESA.test(a)) throw eroare('validare', `„${unRand(x, 80)}” nu e o adresă de email.`, 'email');
  return a;
}
// Un id de conversație WhatsApp (`…@c.us`, `…@g.us`, `…@lid`), cu litere mici; un număr dat cu cifre (cel puțin 8,
// cu „+”, spații sau cratime) devine `<cifre>@c.us`, cum îl ține operația pregătită.
function whatsapp(x) {
  const s = String(x || '').trim().toLowerCase();
  if (WHATSAPP.test(s)) return s;
  const cifre = s.replace(/[\s+().-]/g, '');
  // un număr scris ca în țară (0728…) n-ar semăna niciodată cu id-ul din operația pregătită (40728…@c.us): destinatarul
  // ar rămâne la „întreabă” fără să se vadă de ce (Liviu, 22 nov.)
  if (/^0\d{7,14}$/.test(cifre)) throw eroare('validare', `„${unRand(x, 80)}” e scris fără prefixul țării: scrie-l întreg, de pildă +40 728 000 000, sau dă id-ul conversației din WhatsApp.`, 'whatsapp');
  if (/^\d{8,15}$/.test(cifre)) return `${cifre}@c.us`;
  throw eroare('validare', `„${unRand(x, 80)}” nu e un număr de telefon sau un id de conversație WhatsApp (…@c.us, …@g.us, …@lid).`, 'whatsapp');
}
const lista = (v) => (Array.isArray(v) ? v : v === undefined || v === null || v === '' ? [] : String(v).split(',')).map((x) => String(x).trim()).filter(Boolean);

// O intrare citită din fișier, adusă la formă; null dacă nu se poate folosi (fără nume sau cu altă regulă).
function intrare(x) {
  if (!x || typeof x !== 'object' || !unRand(x.nume) || !REGULI.includes(x.regula)) return null;
  const sigur = (f, v) => lista(v).flatMap((y) => { try { return [f(y)]; } catch { return []; } });
  return { nume: unRand(x.nume, 80), regula: x.regula, email: [...new Set(sigur(email, x.email))], whatsapp: [...new Set(sigur(whatsapp, x.whatsapp))], ...(unRand(x.pentru) ? { pentru: unRand(x.pentru, 200) } : {}) };
}

// ---------- Citirea și scrierea ----------

// Lista omului; [] dacă fișierul lipsește sau nu se citește.
function citeste(personal) {
  let d = {};
  try { d = parseaza(fs.readFileSync(caleFisier(personal), 'utf8')) || {}; } catch { return []; }
  return (Array.isArray(d.destinatari) ? d.destinatari : []).map(intrare).filter(Boolean);
}

const ANTET = `# Destinatarii mei (§11, „Destinatarii omului”): cui îi scrie asistentul personal și cum, lângă drepturile din drepturi.yaml.
# permite: îi scrie fără să mă întrebe (doar ce spune „pentru”); intreaba: cu acordul meu, în fereastra aplicației;
# refuza: niciodată, nici cu acord. Cine nu e aici urmează drepturile pe acțiuni (trimite-email, trimite-whatsapp).
# Un email cu mai mulți destinatari trece fără acord doar dacă toți sunt ai mei sau la permite.
# Lista o schimb eu: node destinatari.js pune|scoate, cu acordul din fereastra aplicației. Adresele mele: destinatari.js eu.
`;
// Lista unei organizații (10 dec.; §11, „Destinatarii organizației”): aceeași formă, în rădăcina organizației.
const ANTET_ORG = `# Destinatarii organizației (§11, „Destinatarii organizației”): cui le scriu rolurile ei când lucrează singure, fără om.
# permite: îi scriu fără om (doar ce spune „pentru”); intreaba și cei care nu sunt aici: doar cu un om de față;
# refuza: niciodată. Un email cu mai mulți destinatari pleacă fără om doar dacă toți sunt la permite.
# Lista o schimbă doar responsabilul organizației: node destinatari.js pune|scoate … --organizatie, cu acordul din fereastra aplicației.
`;
const q = (s) => JSON.stringify(String(s));

// Textul fișierului, din listă (aceeași ordine); `organizatie`: antetul listei unei organizații.
function text(l, { organizatie = false } = {}) {
  const antet = organizatie ? ANTET_ORG : ANTET;
  if (!l.length) return `${antet}destinatari: []\n`;
  const r = [antet, 'destinatari:'];
  for (const x of l) {
    r.push(`  - nume: ${q(x.nume)}`, `    regula: ${x.regula}`);
    if (x.email.length) r.push(`    email: [${x.email.map(q).join(', ')}]`);
    if (x.whatsapp.length) r.push(`    whatsapp: [${x.whatsapp.map(q).join(', ')}]`);
    if (x.pentru) r.push(`    pentru: ${q(x.pentru)}`);
  }
  return `${r.join('\n')}\n`;
}

// Scrie lista și comite doar fișierul ei, ca `setari.js`.
function scrie(personal, l, mesaj) {
  if (!fs.existsSync(path.join(personal, 'loc.yaml'))) throw eroare('indisponibil', 'Nu există locul personal al omului pe acest calculator: lista n-are unde să se țină.');
  let organizatie = false;
  try { organizatie = require('./structura').felulLocului(personal) === 'organizatie'; } catch { organizatie = false; }
  fs.writeFileSync(caleFisier(personal), text(l, { organizatie }));
  if (fs.existsSync(path.join(personal, '.git'))) {
    try { require('./sincronizare').salveazaCai(personal, mesaj, [FISIER]); } catch { /* rămâne pentru salvarea următoare */ }
  }
  return citeste(personal);
}

// Pune un destinatar sau îl schimbă (același nume, fără să conteze literele mari). Ce nu se dă (email, whatsapp, pentru)
// rămâne cum era. O adresă sau un id care e deja la alt nume se refuză: apare o singură dată în listă.
function pune(personal, { nume, regula, email: e, whatsapp: w, pentru } = {}) {
  const n = unRand(nume, 80);
  if (!n) throw eroare('validare', 'Lipsește numele destinatarului.', 'nume');
  if (!REGULI.includes(regula)) throw eroare('validare', `--regula e una dintre: ${REGULI.join(', ')}.`, 'regula');
  const l = citeste(personal);
  const i = l.findIndex((x) => cheieNume(x.nume) === cheieNume(n));
  const vechi = i >= 0 ? l[i] : { email: [], whatsapp: [] };
  const nou = {
    nume: n, regula,
    email: e === undefined ? vechi.email : [...new Set(lista(e).map(email))],
    whatsapp: w === undefined ? vechi.whatsapp : [...new Set(lista(w).map(whatsapp))],
  };
  const p = pentru === undefined ? vechi.pentru : unRand(pentru, 200);
  if (p) nou.pentru = p;
  if (!nou.email.length && !nou.whatsapp.length) throw eroare('validare', 'Un destinatar are cel puțin o adresă de email (--email) sau un număr ori id WhatsApp (--whatsapp).', 'email');
  for (const [k, x] of l.entries()) {
    if (k === i) continue;
    const comun = [...nou.email.filter((a) => x.email.includes(a)), ...nou.whatsapp.filter((a) => x.whatsapp.includes(a))];
    if (comun.length) throw eroare('validare', `${comun.join(', ')} e deja la „${x.nume}”: o adresă apare o singură dată în listă.`, 'email');
  }
  if (i >= 0) l[i] = nou; else l.push(nou);
  return { lista: scrie(personal, l, `Destinatarii: „${n}” la ${regula}`), destinatar: nou, nou: i < 0 };
}

function scoate(personal, nume) {
  const l = citeste(personal);
  const i = l.findIndex((x) => cheieNume(x.nume) === cheieNume(nume));
  if (i < 0) throw eroare('inexistent', `„${unRand(nume, 80)}” nu e în lista destinatarilor.`, 'nume');
  const [scos] = l.splice(i, 1);
  return { lista: scrie(personal, l, `Destinatarii: „${scos.nume}” scos`), scos };
}

// ---------- Hotărârea ----------

// Intrarea listei pentru un destinatar (o adresă de email sau un id WhatsApp), sau null.
function gaseste(l, canal, id) {
  const k = String(id || '').trim().toLowerCase();
  return l.find((x) => (canal === 'whatsapp' ? x.whatsapp : x.email).includes(k)) || null;
}

// Regula unui grup de destinatari, cea mai strictă: { regula: om|permite|intreaba|nelistat|refuza, fiecare, nume,
// refuzati, nelistati }. `adreseOm`: adresele omului însuși (doar la email), care sunt „om”, nu „permite”.
function hotaraste(l, { canal, destinatari = [], adreseOm = [] }) {
  const fiecare = destinatari.map((id) => {
    const k = String(id).toLowerCase();
    if (canal === 'email' && adreseOm.includes(k)) return { id: k, regula: 'om', nume: null };
    const x = gaseste(l, canal, k);
    return x ? { id: k, regula: x.regula, nume: x.nume } : { id: k, regula: 'nelistat', nume: null };
  });
  const regula = fiecare.reduce((r, x) => (STRICT[x.regula] > STRICT[r] ? x.regula : r), 'om');
  return {
    regula, fiecare,
    nume: [...new Set(fiecare.filter((x) => x.nume).map((x) => x.nume))],
    refuzati: [...new Set(fiecare.filter((x) => x.regula === 'refuza').map((x) => x.nume))],
    nelistati: fiecare.filter((x) => x.regula === 'nelistat').map((x) => x.id),
  };
}

// Ce vede asistentul (`anunta.js --canale`) și pagina: numele pe reguli, cu `pentru` la cei de la „permite”. Cu
// `canale`, pentru pagină (22 nov.): pe ce canale are fiecare (`email`, `whatsapp`, adevărat sau fals), fără adrese.
const peReguli = (l, { canale = false } = {}) => Object.fromEntries(REGULI.map((r) => [r, l.filter((x) => x.regula === r).map((x) => ({
  nume: x.nume, ...(x.pentru ? { pentru: x.pentru } : {}), ...(canale ? { email: x.email.length > 0, whatsapp: x.whatsapp.length > 0 } : {}),
}))]));

// ---------- Jurnalul trimiterilor fără acord ----------

const dirJurnal = (env = process.env) => require('./catre-om').dirStare(env);
const fisierJurnal = (env) => path.join(dirJurnal(env), JURNAL);

// Locul din care a plecat: folderul cu `loc.yaml` de deasupra lui `cwd`, cu numele lui de folder.
function loculDin(cwd) {
  for (let d = path.resolve(String(cwd || '.')); d !== path.dirname(d); d = path.dirname(d)) if (fs.existsSync(path.join(d, 'loc.yaml'))) return path.basename(d);
  return null;
}

// Rândul jurnalului: { la, canal, cui: [nume], despre, loc }; `despre`: subiectul sau primele cuvinte, cel mult 80.
function rand({ canal, cui = [], despre = '', loc = null }, acum = new Date()) {
  const d = unRand(despre, 400);
  return { la: acum.toISOString(), canal, cui: cui.map((x) => unRand(x, 80)), despre: d.length > MAX_DESPRE ? `${d.slice(0, MAX_DESPRE - 1)}…` : d, loc };
}

// Scrie un rând; păstrează ultimele PASTRATE.
function noteaza(r, env = process.env) {
  fs.mkdirSync(dirJurnal(env), { recursive: true });
  const f = fisierJurnal(env);
  let vechi = [];
  try { vechi = fs.readFileSync(f, 'utf8').split('\n').filter(Boolean); } catch { vechi = []; }
  const toate = [...vechi, JSON.stringify(r)].slice(-PASTRATE);
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${toate.join('\n')}\n`);
  fs.renameSync(tmp, f);
}

// Trimiterile fără acord din ultimele `zile`, cele mai noi întâi.
function trimiterile(env = process.env, { zile = 30, acum = new Date() } = {}) {
  let l = [];
  try { l = fs.readFileSync(fisierJurnal(env), 'utf8').split('\n').filter(Boolean).flatMap((x) => { try { return [JSON.parse(x)]; } catch { return []; } }); } catch { return []; }
  const de = acum.getTime() - zile * 86400000;
  return l.filter((x) => Date.parse(x.la) >= de).reverse();
}

module.exports = {
  FISIER, REGULI, ADRESA, email, whatsapp, citeste, text, scrie, pune, scoate, gaseste, hotaraste, peReguli,
  loculDin, rand, noteaza, trimiterile, dirJurnal,
};
