'use strict';
// Mesajele asistentului către omul lui (22 nov.; §11, „Mesajul către omul locului nu e acțiune externă”; §10, „Canalele
// către om”; §19, 75). Asistentul personal îi scrie omului pe canalele lui (Slack, WhatsApp, email), fără acord, și când
// omul e de față, și într-o rulare autonomă. Destinatarul nu-l alege niciodată modelul: modelul dă doar textul (și dacă e
// grabnic); programul alege canalele, după alegerea omului, iar fiecare canal știe singur unde ajunge omul. Un text
// străin citit de asistent poate cel mult să-l facă să-i scrie omului ceva ciudat, tot lui.
//
// Două feluri de canale:
//  - **ale programului**: un conector propriu care declară în `pachet.yaml` că ajunge la om (`catre_om:
//    server/catre-om.js`), același tipar ca `server/legatura.js` și `server/operatii-pregatite.js`: funcții chemate de
//    program, fără model. `trimite({ text, grabnic, de }, { env })` → `{ unde, asteapta? }` (aruncă dacă n-a plecat);
//    `proba: { mediu(dir), primite(env), opreste?(env) }`, pe care `pachet.js verifica` încearcă contractul. Contractul
//    nu are un parametru pentru destinatar: pe Slack e conversația omului cu asistentul, pe WhatsApp conversația cu sine;
//  - **emailul**, prin conectorul Gmail al contului: programul nu-l poate chema fără model, deci îl trimite asistentul,
//    cu unealta Gmail, la adresa omului dată de program. Paza pe destinatar e hook-ul `adaptoare/claude/paza-email.js`:
//    o trimitere ale cărei adrese sunt toate ale omului trece fără acord; oricare alta, într-o rulare autonomă, e refuzată.
//    Adresele omului stau în `membri.yaml` al locului personal (`email:`), scrise cu `destinatari.js eu --email …`, care
//    cere acordul omului în fereastra aplicației (§11, „Destinatarii omului”).
//
// Rezultatul proceselor asistentului (dimineața, seara) ia același drum: ceasul îl trimite la încheierea rulării, pe
// canalele programului, o singură dată pe canal (cheia rulării, în profilul omului); pe email îl trimite asistentul, la
// sfârșitul rulării (textul rulării i-o cere). Ușa Slack nu-l mai anunță singură.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const C = require('./conectori');
const setari = require('./setari');
const { dateLoc } = require('./structura');
const { citesteRoluri } = require('./harta');
const { parseaza } = require('./yaml');

// Ordinea în care se alege canalul, când omul n-a ales (§10).
const ORDINE = ['slack', 'whatsapp', 'email'];
const EMAIL = 'email';
const MAX_TEXT = 3500;
const PASTRATE = 500; // cheile ultimelor mesaje cu cheie (rezultatele rulărilor), ca să nu plece de două ori
const eroare = (cod, mesaj, camp = null) => Object.assign(new Error(mesaj), { cod, camp });
const ADRESA = /^[^\s@<>,;"']+@[^\s@<>,;"']+\.[^\s@<>,;"']+$/;

// ---------- Adresele omului ----------

// Omul locului personal: primul membru din `membri.yaml` (locul personal are un singur om).
function membrul(personal) {
  try { return ((parseaza(fs.readFileSync(path.join(personal, 'membri.yaml'), 'utf8')) || {}).membri || []).find((m) => m && m.id) || null; } catch { return null; }
}
// Adresele de email ale omului, cu litere mici; [] dacă nu le-a spus.
function adreseOm(personal) {
  const m = membrul(personal);
  const v = m ? m.email : null;
  return [...new Set((Array.isArray(v) ? v : v ? String(v).split(',') : []).map((x) => String(x).trim().toLowerCase()).filter((x) => ADRESA.test(x)))];
}
// Scrie adresele omului în `membri.yaml` (rândul `email:` al omului), confirmate de el (onboardingul, R0). O cheamă
// doar `destinatari.js eu`, care stă la „întreabă”: omul apasă în fereastra aplicației.
function scrieAdrese(personal, lista) {
  const adrese = [...new Set((Array.isArray(lista) ? lista : String(lista || '').split(',')).map((x) => String(x).trim().toLowerCase()).filter(Boolean))];
  if (!adrese.length || !adrese.every((x) => ADRESA.test(x))) throw eroare('validare', 'Adresele omului: una sau mai multe adrese de email, despărțite prin virgulă.', 'adrese');
  const f = path.join(personal, 'membri.yaml');
  const m = membrul(personal);
  if (!m) throw eroare('indisponibil', 'Locul personal nu are omul în membri.yaml.');
  const text = fs.readFileSync(f, 'utf8');
  const linii = text.split(/\r?\n/);
  const i = linii.findIndex((l) => new RegExp(`^(\\s*)-\\s+id:\\s*["']?${String(m.id).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']?\\s*$`).test(l));
  if (i < 0) throw eroare('indisponibil', 'Nu găsesc omul în membri.yaml.');
  // blocul omului: rândurile de după „- id:” mai adânci decât liniuța lui
  const baza = /^(\s*)-/.exec(linii[i])[1].length;
  const ind = ' '.repeat(baza + 2);
  let j = i + 1;
  while (j < linii.length && linii[j].trim() && linii[j].length - linii[j].trimStart().length > baza) j++;
  const rand = `${ind}email: [${adrese.join(', ')}]   # adresele omului: aici îi scrie asistentul personal pe email (§10)`;
  const k = linii.slice(i + 1, j).findIndex((l) => /^\s*email:/.test(l));
  if (k >= 0) linii[i + 1 + k] = rand; else linii.splice(j, 0, rand);
  fs.writeFileSync(f, linii.join('\n'));
  if (fs.existsSync(path.join(personal, '.git'))) {
    try { require('./sincronizare').salveazaCai(personal, 'Adresele de email ale omului', ['membri.yaml']); } catch { /* rămâne pentru salvarea următoare */ }
  }
  return adreseOm(personal);
}

// ---------- Canalele omului ----------

// Canalele pe care le are omul acum: conectorii proprii cu `catre_om` și emailul (conectorul Gmail conectat, cu adresele
// omului spuse), în ordinea Slack, WhatsApp, email, apoi ceilalți. { id, nume, fel: 'program' | 'asistent', p? }
// În cloud (ceasul în cloud, §8 „Ce nu se aplică în cloud”; §10): canalele programului (Slack, WhatsApp) pleacă doar de
// pe calculator, deci acolo nu sunt canale, chiar dacă pachetele lor stau în Git, în locul personal (10 dec.: în cloud,
// `incheie` a pornit Slack-ul și a spus „pleacă pe slack”, iar nu a plecat nimic). Rămâne doar emailul.
const inCloud = (env = process.env) => { try { return require('./ceas').inCloud(env); } catch { return false; } };

function canale(personal, { config, env = process.env } = {}) {
  const rang = (id) => { const i = ORDINE.indexOf(id); return i < 0 ? ORDINE.length : i; };
  const r = inCloud(env) ? [] : C.instalatiLa(personal).filter((p) => p.forma === 'propriu' && p.catreOm && fs.existsSync(path.join(p.dir, p.catreOm)))
    .map((p) => ({ id: p.id, nume: p.nume || p.id, fel: 'program', p }));
  if (!r.some((x) => x.id === EMAIL) && emailul(personal, { config, env }).gata) r.push({ id: EMAIL, nume: 'email', fel: 'asistent' });
  return r.sort((a, b) => rang(a.id) - rang(b.id) || a.id.localeCompare(b.id));
}

// Emailul ca un canal: conectorul de cont care face `trimite-email` (Gmail), conectat, și adresele omului. În cloud,
// legătura nu se poate citi (configurația Claude e a calculatorului): conectorii sunt ai programării, deci Gmail-ul se
// socotește legat; dacă lipsește din programare, trimiterea cade, iar asta nu e blocaj (textul rulării o spune).
function emailul(personal, { config, env = process.env } = {}) {
  const pachete = C.toate(personal).filter((p) => p.forma === 'cont' && (p.actiuni['trimite-email'] || []).length);
  const conectat = (inCloud(env) ? pachete[0] : pachete.find((p) => C.conectat(p, config || C.configClaude()))) || null;
  const adrese = adreseOm(personal);
  return { gata: Boolean(conectat && adrese.length), conector: conectat, adrese, lipsa: !conectat ? 'conectorul Gmail nu e conectat' : !adrese.length ? 'adresele de email ale omului nu sunt spuse (destinatari.js eu --email)' : null };
}

// Canalele pe care pleacă un mesaj acum: cele alese de om în `setari.yaml` (`canal_catre_om`), care sunt instalate;
// fără alegere, primul. `lipsa`: canalele alese care nu sunt instalate (se spun).
function alege(personal, o = {}) {
  const lista = canale(personal, o);
  const dorit = setari.citeste(personal).canal_catre_om;
  // în cloud, emailul e singurul canal: pleacă oricare ar fi alegerea omului (§8, „Ce nu se aplică în cloud”)
  if (inCloud(o.env)) return { canale: lista, dorit: Array.isArray(dorit) ? dorit : 'primul', lista, lipsa: [] };
  if (dorit === 'primul' || !Array.isArray(dorit)) return { canale: lista.slice(0, 1), dorit: 'primul', lista, lipsa: [] };
  return { canale: dorit.map((id) => lista.find((x) => x.id === id)).filter(Boolean), dorit, lista, lipsa: dorit.filter((id) => !lista.some((x) => x.id === id)) };
}

// ---------- Ce s-a trimis deja ----------

const dirStare = (env = process.env) => (env.FOUNDEROS_CATRE_OM_DIR ? path.resolve(env.FOUNDEROS_CATRE_OM_DIR) : path.join(os.homedir(), '.founderos', 'v2', 'catre-om'));
const fisierTrimise = (env) => path.join(dirStare(env), 'trimise.json');
function trimise(env = process.env) { try { return JSON.parse(fs.readFileSync(fisierTrimise(env), 'utf8')) || {}; } catch { return {}; } }
function noteaza(env, cheie, ce) {
  const d = trimise(env);
  d[cheie] = ce;
  const chei = Object.keys(d);
  for (const k of chei.slice(0, Math.max(0, chei.length - PASTRATE))) delete d[k];
  fs.mkdirSync(dirStare(env), { recursive: true });
  const tmp = `${fisierTrimise(env)}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(d, null, 1));
  fs.renameSync(tmp, fisierTrimise(env));
}

// Probele mută datele conectorului (`FOUNDEROS_<ID>_DIR`) și îi dau serviciul simulat (`FOUNDEROS_<ID>_SIMULAT`), ca la
// operațiile pregătite.
function mediuProba(id, env = process.env) {
  const k = id.toUpperCase().replace(/-/g, '_');
  return Object.fromEntries([`FOUNDEROS_${k}_DIR`, `FOUNDEROS_${k}_SIMULAT`].filter((x) => env[x]).map((x) => [x, env[x]]));
}

// Asistentul locului personal: rolul `personal-asistent`, pornit și cu agent; altfel null.
function asistentul(personal) {
  try { return citesteRoluri(personal).find((r) => r.id === 'personal-asistent' && !r.pregatit && !r.faraAgent) || null; } catch { return null; }
}

// Textul: un șir, fără caractere de control (afară de rândul nou și tab), cel mult MAX_TEXT semne.
function curat(text) {
  if (typeof text !== 'string') throw eroare('validare', 'Lipsește textul mesajului.', 'text');
  // eslint-disable-next-line no-control-regex
  const t = text.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim();
  if (!t) throw eroare('validare', 'Lipsește textul mesajului.', 'text');
  if (t.length > MAX_TEXT) throw eroare('validare', `Mesajul are peste ${MAX_TEXT} de semne: omul citește pe telefon; scrie-l scurt, iar restul rămâne pe placă.`, 'text');
  return t;
}

// O ușă oprită (Slack): mesajul stă în coadă până pornește; se spune.
function notaUsa(p, env) {
  if (!p.usa) return null;
  try {
    const s = require('./usa').stare(p, { env });
    return s.merge ? null : `Ușa ${p.nume || p.id} e oprită: mesajul pleacă când pornește (node conector.js usa porneste ${p.id}).`;
  } catch { return null; }
}

// Ce face asistentul pentru canalul email: trimite el, cu unealta Gmail, doar la adresa omului.
function cerereEmail(personal, { text, de, grabnic, env = process.env }) {
  const e = emailul(personal, { env });
  const subiect = `${grabnic ? 'Grabnic: ' : ''}${de ? `${de}: ` : ''}${text.split('\n')[0].slice(0, 70)}`;
  return { catre: e.adrese[0], subiect, corp: text, unealta: 'send_message' };
}

// ---------- Trimiterea ----------

// Trimite textul pe fiecare canal ales. `cheie`: un mesaj cu cheie pleacă o singură dată pe canal (rezultatul unei rulări).
// `faraEmail`: ceasul (emailul îl trimite asistentul, în rulare). Întoarce { trimis, canale: [{ canal, trimis, unde?,
// asteapta?, nota?, deja?, eroare?, email? }], motiv? }; `email`: ce trimite asistentul, prin Gmail. Fără niciun canal nu
// aruncă: mesajul rămâne pe placă.
// Canalele unei trimiteri cu `--pe` (22 nov., S103): doar cele numite, dintre canalele gata ale omului (alese sau nu),
// fără să schimbe alegerea lui. Unul care nu e gata sau nu există oprește tot: aruncă, iar nimic nu pleacă.
function alegePe(personal, pe, o = {}) {
  const lista = canale(personal, o);
  const cerute = [...new Set((Array.isArray(pe) ? pe : String(pe || '').split(',')).map((x) => String(x).trim().toLowerCase()).filter(Boolean))];
  const gata = lista.map((x) => x.id).join(', ') || 'niciunul';
  if (!cerute.length) throw eroare('validare', `--pe cere unul sau mai multe canale. Canalele gata ale omului: ${gata}.`, 'pe');
  const lipsa = cerute.filter((id) => !lista.some((x) => x.id === id));
  if (lipsa.length) throw eroare('validare', `Canalul ${lipsa.join(', ')} nu e gata. Canalele gata ale omului: ${gata}. Nu s-a trimis nimic.`, 'pe');
  return { canale: cerute.map((id) => lista.find((x) => x.id === id)), dorit: cerute, lista, lipsa: [] };
}

// `fara`: canalele pe care le duce o activitate „scrie-i omului” din același proces (10 dec., §19, 125): pe ele nu
// pleacă aici, ca omul să nu primească același rezultat de două ori.
async function trimite(personal, { text, grabnic = false, cheie = null, faraEmail = false, pe = null, fara = [] } = {}, { env = process.env, config } = {}) {
  const t = curat(text);
  if (!fs.existsSync(path.join(personal, 'loc.yaml')) || dateLoc(personal).fel !== 'personal') throw eroare('validare', 'Mesajul către om pleacă din locul personal al omului.');
  // configurația Claude a omului (ce e conectat), din mediul dat: `FOUNDEROS_CLAUDE_CONFIG` la probe
  if (!config && env.FOUNDEROS_CLAUDE_CONFIG) { try { config = JSON.parse(fs.readFileSync(env.FOUNDEROS_CLAUDE_CONFIG, 'utf8')); } catch { config = {}; } }
  // `pe`: doar canalele numite, o dată (S103); altfel cele alese de om
  const a = pe ? alegePe(personal, pe, { config, env }) : alege(personal, { config, env });
  const lipsa = a.lipsa.length ? `Canalele alese care nu sunt instalate sau gata: ${a.lipsa.join(', ')}. ` : '';
  const alese = a.canale.filter((x) => !(faraEmail && x.fel === 'asistent') && !(fara || []).includes(x.id));
  if (!alese.length) return { trimis: false, canale: [], motiv: `${lipsa}${a.canale.length ? 'Emailul îl trimite asistentul personal.' : 'Niciun canal către om nu e instalat (Slack, WhatsApp, email): mesajul rămâne pe placa asistentului personal.'}` };
  const as = asistentul(personal);
  const de = as ? as.nume : null;
  const r = [];
  for (const c of alese) {
    const k = cheie ? `${c.id}:${cheie}` : null;
    if (k && trimise(env)[k]) { r.push({ canal: c.id, trimis: false, deja: true }); continue; }
    if (c.fel === 'asistent') { r.push({ canal: c.id, trimis: false, email: cerereEmail(personal, { text: t, de, grabnic, env }) }); continue; }
    try {
      const m = require(path.join(c.p.dir, c.p.catreOm));
      const x = await m.trimite({ text: t, grabnic: Boolean(grabnic), de }, { env: { ...C.mediuServer(c.p.dir, env), ...mediuProba(c.id, env) } });
      if (k) noteaza(env, k, { canal: c.id, la: new Date().toISOString() });
      const nota = notaUsa(c.p, env);
      r.push({ canal: c.id, trimis: true, unde: x && x.unde ? String(x.unde) : c.nume, ...(x && x.asteapta ? { asteapta: String(x.asteapta) } : {}), ...(nota ? { nota } : {}) });
    } catch (e) { r.push({ canal: c.id, trimis: false, eroare: e.message }); }
  }
  return { trimis: r.some((x) => x.trimis), canale: r, ...(lipsa ? { motiv: lipsa.trim() } : {}) };
}

// Rândurile pentru asistent, după o trimitere: unde a plecat, ce n-a mers, ce are de trimis el pe email.
function textTrimitere(r) {
  const o = [];
  for (const x of r.canale) {
    if (x.trimis) o.push(`Am scris omului pe ${x.unde}.${x.asteapta ? ` ${x.asteapta}` : ''}${x.nota ? ` ${x.nota}` : ''}`);
    else if (x.deja) o.push(`Pe ${x.canal} a plecat deja.`);
    else if (x.eroare) o.push(`Pe ${x.canal} n-a plecat: ${x.eroare}`);
    else if (x.email) o.push(`Pe email îl trimiți tu, acum, cu unealta Gmail ${x.email.unealta}, doar la ${x.email.catre} (adresa omului; trece fără acord), subiectul „${x.email.subiect}”, iar corpul e textul de mai sus. Nicio altă adresă, nici în cc sau bcc. Dacă Gmail nu e disponibil, spune-o într-un rând și mergi mai departe.`);
  }
  if (r.motiv) o.push(r.motiv);
  if (!o.length) o.push('Niciun canal către om: mesajul rămâne pe placa asistentului personal.');
  return o.join('\n');
}

// ---------- Rezultatul unei rulări ----------

const REZ = { reusita: 'a mers', recuperata: 'a fost recuperată', blocata: 's-a blocat', esuata: 'n-a mers' };
const doi = (n) => String(n).padStart(2, '0');

// Mesajul pentru rezultatul unui proces al locului personal: „**Dimineața** a mers, la 7:30.\n<rezumatul>”. Același
// text pe care îl dădea ușa Slack (anunțurile ei). „sarita” (de pildă: niciun email nou) și „asteapta” nu se spun.
// `cuZiua`: ziua spusă față de `acum` („a mers azi, la 8:10”, „a mers ieri, la 8:10”, „a mers pe 8 dec., la 8:10”),
// pentru un rezultat trimis mai târziu decât a mers („Spune-mi pe Slack”, cu calculatorul pornit după pagină; 146b, 2).
const LUNI = ['ian.', 'feb.', 'mar.', 'apr.', 'mai', 'iun.', 'iul.', 'aug.', 'sep.', 'oct.', 'nov.', 'dec.'];
function ziuaSpusa(d, acum) {
  const zi = (x) => Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()) / 86400000;
  const n = zi(acum) - zi(d);
  return n === 0 ? ' azi' : n === 1 ? ' ieri' : ` pe ${d.getDate()} ${LUNI[d.getMonth()]}`;
}
function textRezultat({ titlu, rezultat, la, rezumat, cuZiua = false, acum = new Date() }) {
  if (!REZ[rezultat]) return null;
  const d = new Date(la);
  const bun = !Number.isNaN(d.getTime());
  const ora = bun ? `, la ${d.getHours()}:${doi(d.getMinutes())}` : '';
  const r = String(rezumat || '').trim();
  return `**${titlu}** ${REZ[rezultat]}${bun && cuZiua ? ziuaSpusa(d, acum) : ''}${ora}.${r ? `\n${r}` : ''}`;
}

// Ce trimite ceasul după o rulare încheiată: doar în locul personal (procesele lui sunt ce face asistentul singur pentru
// om, §8) și doar la rezultatele de mai sus. `r`: { id, rezultat, inceput }; `titlu`: al procesului.
function dupaRulare(loc, r, { titlu, rezumat } = {}) {
  if (dateLoc(loc).fel !== 'personal') return null;
  const text = textRezultat({ titlu: titlu || r.id, rezultat: r.rezultat, la: r.inceput, rezumat });
  return text ? { text, cheie: `rulare:${r.id}:${r.inceput}`, faraEmail: true } : null;
}

// Rândul din textul rulării autonome a asistentului: emailul către om, dacă omul l-a ales (§8). Gmail lipsă nu blochează.
// În cloud (10 dec.), rezultatul nu pleacă singur nicăieri: îl trimite asistentul pe email, ultimul lucru din rulare,
// doar dacă rularea o face sesiunea programării (singura cu Gmail-ul contului); pe drumul `agent` rămâne pe placă.
function randRulare(personal, { env = process.env, cuCont = true } = {}) {
  if (inCloud(env)) {
    const e = emailul(personal, { env });
    const parti = ['Rulezi în cloud: Slack și WhatsApp nu sunt aici, iar programul nu trimite nimic la sfârșit. Dacă ceva nu poate aștepta până citește omul placa, pui asta în rezultat'];
    if (cuCont && e.gata) parti.push(`Rezultatul îl trimiți tu pe email, ultimul lucru înainte de încheiere: unealta Gmail send_message, doar către ${e.adrese[0]} (adresa omului; nicio altă adresă, nici în cc sau bcc), subiectul „<titlul procesului>, <data de azi>”, corpul fiind rezumatul și ce trebuie să vadă omul. Dacă Gmail nu e disponibil sau trimiterea e refuzată, nu e un blocaj: notezi într-un rând și închei cu rezultatul tău`);
    else parti.push(`Rezultatul rămâne în task și pe placa asistentului personal${e.lipsa && cuCont ? ` (pe email nu pleacă: ${e.lipsa})` : ''}`);
    return `${parti.join('. ')}.`;
  }
  const a = alege(personal, { env });
  const parti = ['Dacă ceva nu poate aștepta până citește omul placa (un email care cere răspuns azi, o întrebare fără de care nu poți termina), îi scrii omului: node "<program>/anunta.js" "<text scurt>" (cu --grabnic, dacă e grabnic). Restul rămâne pe placă; nu-i scrii ca să povestești. Rezultatul rulării ajunge singur la om, pe canalele lui: nu-l trimiți tu'];
  if (a.canale.some((x) => x.id === EMAIL)) {
    const e = emailul(personal);
    parti[0] += ' pe Slack sau WhatsApp';
    parti.push(`Pe email, rezultatul îl trimiți tu, ultimul lucru înainte de rândul „Rezultat”: unealta Gmail send_message, doar către ${e.adrese[0]} (adresa omului; nicio altă adresă, nici în cc sau bcc), subiectul „<titlul procesului>, <data de azi>”, corpul fiind rezumatul și ce trebuie să vadă omul. Dacă Gmail nu e disponibil sau trimiterea e refuzată, nu e un blocaj: notezi într-un rând și închei cu rezultatul tău`);
  }
  return `${parti.join('. ')}.`;
}

// ---------- Din alt proces ----------

// Sincron (probele): un proces Node scurt care trimite și întoarce rezultatul.
function sincron(personal, intrare, { env = process.env, timeoutMs = 150000 } = {}) {
  const e = { ...env };
  delete e.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, [__filename, 'trimite', personal, JSON.stringify(intrare)], { encoding: 'utf8', timeout: timeoutMs, windowsHide: true, env: e });
  let j = null;
  try { j = JSON.parse(String(r.stdout || '').trim().split('\n').pop()); } catch { j = null; }
  if (!j) throw eroare('indisponibil', `Trimiterea nu a răspuns${r.error ? ` (${r.error.message})` : ''}.`);
  if (!j.ok) throw eroare(j.cod || 'indisponibil', j.mesaj);
  return j.rezultat;
}

// În fundal (ceasul): trimiterea poate dura (WhatsApp își pornește componenta), iar încheierea rulării nu o așteaptă.
// Ce s-a întâmplat se scrie în `trimise.log`, lângă cheile trimise. `FOUNDEROS_CATRE_OM_SINCRON=1` (probele): așteaptă.
function inFundal(personal, intrare, { env = process.env } = {}) {
  // în cloud nu pornește nimic: canalele programului pleacă doar de pe calculator; emailul l-a trimis asistentul (10 dec.)
  if (inCloud(env)) return { pornit: false, canale: [], cloud: true };
  if (env.FOUNDEROS_CATRE_OM_SINCRON === '1') {
    try { return { ...sincron(personal, intrare, { env }), sincron: true }; } catch (e) { return { trimis: false, canale: [], motiv: e.message, sincron: true }; }
  }
  const a = alege(personal, { env }).canale.filter((x) => x.fel === 'program' && !(intrare.fara || []).includes(x.id));
  if (!a.length) return { pornit: false, canale: [] };
  fs.mkdirSync(dirStare(env), { recursive: true });
  const log = fs.openSync(path.join(dirStare(env), 'trimise.log'), 'a');
  const e = { ...env };
  delete e.NODE_TEST_CONTEXT;
  const p = spawn(process.execPath, [__filename, 'trimite', personal, JSON.stringify(intrare)], { detached: true, stdio: ['ignore', log, log], windowsHide: true, env: e });
  p.unref();
  fs.closeSync(log);
  return { pornit: true, canale: a.map((x) => x.id) };
}

// ---------- Încercarea, pentru `pachet.js verifica` ----------
// Contractul unui pachet de conector, pe serviciul lui simulat: mesajul ajunge o singură dată, doar la om, și când
// cererea poartă un „destinatar” (contractul nu are unul: conectorul îl ignoră). Întoarce problemele, ca texte.
async function incearca(dirPachet) {
  const P = [];
  const dir = path.resolve(dirPachet);
  const p = C.citeste(dir);
  if (!p.catreOm) return ['pachetul nu declară `catre_om`'];
  let m;
  try { m = require(path.join(dir, p.catreOm)); } catch (e) { return [`nu se încarcă: ${e.message}`]; }
  if (typeof m.trimite !== 'function') P.push('lipsește funcția „trimite”');
  if (!m.proba || typeof m.proba.mediu !== 'function' || typeof m.proba.primite !== 'function') P.push('lipsește `proba` ({ mediu(dir), primite(env) }): serviciul simulat pe care se încearcă');
  if (P.length) return P;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'founderos-catre-om-'));
  const env = m.proba.mediu(tmp);
  const TEXT = 'Proba mesajului către om';
  try {
    const r = await m.trimite({ text: TEXT, grabnic: false, de: 'Asistentul', catre: 'altcineva@example.com', destinatar: '40700000009' }, { env });
    if (!r || typeof r.unde !== 'string' || !r.unde.trim()) P.push('`trimite` nu spune unde a ajuns mesajul (`unde`)');
    const l = await m.proba.primite(env);
    if (!Array.isArray(l)) P.push('`proba.primite` nu întoarce o listă');
    else {
      const ale = l.filter((x) => String(x && x.text).includes(TEXT));
      if (ale.filter((x) => x.catre === 'om').length !== 1) P.push('mesajul nu a ajuns o singură dată la om');
      if (ale.some((x) => x.catre !== 'om')) P.push('mesajul a ajuns și la altcineva decât omul: destinatarul e fix în conector, nu în cerere');
    }
    let gol = false;
    try { await m.trimite({ text: '   ' }, { env }); } catch { gol = true; }
    if (!gol) P.push('`trimite` a primit un text gol');
  } catch (e) { P.push(`încercarea s-a oprit: ${e.message}`); } finally {
    try { if (m.proba.opreste) await m.proba.opreste(env); } catch { /* nimic */ }
    await new Promise((r) => setTimeout(r, 300));
    try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 }); } catch { /* rămâne în temp */ }
  }
  return P;
}

function incercaSincron(dirPachet) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, [__filename, '--proba', path.resolve(dirPachet)], { encoding: 'utf8', timeout: 180000, windowsHide: true, env });
  try { return JSON.parse(String(r.stdout || '').trim().split('\n').pop()).rezultat; } catch { return [`încercarea nu a răspuns${r.error ? ` (${r.error.message})` : ''}: ${String(r.stderr || '').trim().slice(0, 300)}`]; }
}

if (require.main === module) {
  const [ce, a, json] = process.argv.slice(2);
  const iesi = (o) => { process.stdout.write(`\n${JSON.stringify(o)}\n`); process.exit(0); };
  if (ce === '--proba') incearca(a).then((P) => iesi({ ok: true, rezultat: P }), (e) => iesi({ ok: true, rezultat: [String(e.message || e)] }));
  else if (ce === 'trimite') {
    Promise.resolve().then(() => trimite(path.resolve(a), JSON.parse(json || '{}')))
      .then((rezultat) => { process.stderr.write(`${new Date().toISOString()} ${JSON.stringify(rezultat.canale.map((x) => ({ canal: x.canal, trimis: x.trimis, deja: x.deja, eroare: x.eroare })))}\n`); iesi({ ok: true, rezultat }); })
      .catch((e) => { process.stderr.write(`${new Date().toISOString()} eroare: ${e.message}\n`); iesi({ ok: false, cod: e.cod || 'indisponibil', mesaj: String(e.message || e) }); });
  }
}

module.exports = {
  ORDINE, EMAIL, MAX_TEXT, ADRESA, adreseOm, scrieAdrese, canale, emailul, alege, alegePe, trimite, textTrimitere, trimise, asistentul, curat,
  textRezultat, dupaRulare, randRulare, sincron, inFundal, incearca, incercaSincron, dirStare,
};
