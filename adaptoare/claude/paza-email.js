#!/usr/bin/env node
'use strict';
// Paza pe destinatar a trimiterilor către oameni (22 nov.; §11, „Mesajul către omul locului nu e acțiune externă” și
// „Destinatarii omului”; §10, „Canalele către om”). Un hook `PreToolUse` al programului, în orice sesiune și în rulările
// autonome, pe uneltele de trimitere: emailul conectorilor de cont și al celor proprii cu capacitatea `email`
// (`trimite-email` din `actiuni.yaml`: la Gmail și la Gmail secundar, send_message, reply, forward) și execuția unei
// operații WhatsApp pregătite (`trimite-whatsapp`: execute_operation).
// Își păstrează numele și înregistrarea de la început (un nume nou ar lăsa setările vechi fără hook).
//
// Destinatarul nu-l alege modelul: îl verifică programul, cu lista omului (`destinatari.yaml`, `nucleu/destinatari.js`)
// și cu adresele lui (`membri.yaml`). Pentru o trimitere ale cărei destinatari se pot citi din cerere, în ordine:
//  1. un destinatar la „refuză” în listă → refuz, oriunde (și cu omul de față, și într-o activitate care are voie);
//  2. toți destinatarii sunt ai omului (emailul) → trece fără acord: nu e acțiune externă; nu și într-o rulare fără om
//     a unei organizații (hotărârea lui Liviu, 10 dec.), unde contează doar lista organizației (pasul 3);
//  3. rulare autonomă (`dontAsk`, ceasul): trece doar dacă activitatea are acțiunea de trimitere în `unelte_permise`
//     (semnul ceasului: FOUNDEROS_EMAIL_PERMIS, FOUNDEROS_WHATSAPP_PERMIS) și dreptul omului nu e „refuză”; lista nu
//     lărgește nimic aici, deci §11 punctul 2 rămâne întreg; într-o organizație (10 dec.), și atunci doar către
//     destinatarii organizației la „permite” (`destinatari.yaml` din rădăcina ei; pornește goală), pe calculator și în
//     cloud la fel: administratorul agenților, gazda și titularul nu trec ca „ai omului”;
//  4. sesiune, toți ai omului sau la „permite” → trece fără acord, iar paza scrie un rând în jurnalul trimiterilor;
//  5. sesiune, altfel: toți ceilalți la „întreabă” în listă → acord; unul nelistat → regula acțiunii din drepturi.yaml
//     („refuză” refuză, „întreabă” cere acordul; nenumită: emailul după modul sesiunii, WhatsApp cere acordul, ca orice
//     acțiune nenumită a unui conector instalat).
// Nu se socotesc niciodată „cu destinatari citiți” (rămân la regula acțiunii): un `reply` (destinatarii vin din fir), o
// ciornă trimisă (`draftId`) și, la WhatsApp, orice operație în afară de `trimite` sau al cărei fișier nu se citește.
//
// Regulile din setări (`ask`, `deny`) trec peste orice „allow” al unui hook (documentația Claude Code), de aceea pentru
// aceste unelte programul nu mai scrie reguli: regula omului o aplică hook-ul, cu aceeași acțiune. O unealtă
// `send_message`/`reply`/`forward` a altui server (o sesiune a aplicației, un Slack) nu e email: se recunoaște după cerere
// și paza n-o atinge. O eroare a pazei nu lasă trimiterea să plece: într-o rulare autonomă o refuză, în sesiune cere acordul.

const fs = require('fs');
const os = require('os');
const path = require('path');
const D = require('../../nucleu/destinatari');

const AUTONOM = (intrare, env) => intrare.permission_mode === 'dontAsk' || env.FOUNDEROS_CEAS === '1';
const TOATE = /^mcp__.*__(send_message|reply|forward|execute_operation)$/;

// Uneltele de email păzite: numele scurte ale uneltelor de trimitere (`trimite-email`) ale conectorilor de cont și ale
// celor proprii cu capacitatea `email` (Gmail secundar, 7 dec.; §11), cu aceleași nume.
const deEmail = (p) => p.forma === 'cont' || p.capacitati.includes('email');
function unelte(pachete) {
  return [...new Set(pachete.filter(deEmail).flatMap((p) => p.actiuni['trimite-email'] || []))].sort();
}
// Serverele conectorilor proprii de email: la ei, o trimitere pe care drepturile omului nu o numesc cere acordul, ca
// orice acțiune nenumită a unui conector instalat (nucleu/conectori.js, `nenumite`).
const emailProprii = (pachete) => pachete.filter((p) => p.forma === 'propriu' && deEmail(p) && (p.actiuni['trimite-email'] || []).length).map((p) => p.server);
// Uneltele WhatsApp păzite: numele întregi ale uneltelor `trimite-whatsapp` ale conectorilor proprii.
function unelteWhatsapp(pachete) {
  return [...new Set(pachete.filter((p) => p.forma === 'propriu').flatMap((p) => (p.actiuni['trimite-whatsapp'] || []).map((u) => `mcp__${p.server}__${u}`)))].sort();
}
// Serverele conectorilor proprii care nu trimit email: o unealtă `send_message` a lor nu e email.
const straine = (pachete) => pachete.filter((p) => p.forma === 'propriu' && !(p.actiuni['trimite-email'] || []).length).map((p) => p.server);
const scurt = (nume) => String(nume || '').replace(/^mcp__.*?__/, '');
const serverul = (nume) => (/^mcp__(.*?)__/.exec(String(nume || '')) || [])[1] || '';

// E email? Cererea are câmpuri de email (subiect, corp, cc, bcc, ciornă, mesaj, fir) sau `to` cu adrese. Altfel (o
// sesiune a aplicației: `session_id`, `message`; un Slack: `channel`, `text`, `to: "#canal"`) nu e (S102).
const CHEI_EMAIL = ['cc', 'bcc', 'subject', 'body', 'htmlBody', 'draftId', 'messageId', 'threadId', 'replyThreadId', 'replyToMessageId'];
function eEmail(input, server, serverStraine = []) {
  if (serverStraine.includes(server)) return false;
  if (!input || typeof input !== 'object') return true;
  if (CHEI_EMAIL.some((k) => k in input)) return true;
  const to = input.to;
  return (Array.isArray(to) ? to : [to]).some((x) => typeof x === 'string' && x.includes('@'));
}

// Adresele unei trimiteri de email (către, cc, bcc), cu litere mici; null dacă nu se pot ști din cerere.
function destinatari(unealta, input) {
  if (!['send_message', 'forward'].includes(unealta) || !input || typeof input !== 'object' || input.draftId) return null;
  const toate = [];
  for (const k of ['to', 'cc', 'bcc']) {
    const v = input[k];
    if (v === undefined || v === null) continue;
    const l = Array.isArray(v) ? v : [v];
    for (const x of l) {
      if (typeof x !== 'string') return null;
      // „Nume <adresa>” sau mai multe adrese într-un șir: fiecare adresă contează
      const m = x.match(/[^\s<>,;"']+@[^\s<>,;"']+/g);
      if (!m) return null;
      toate.push(...m.map((a) => a.toLowerCase()));
    }
  }
  return toate.length ? toate : null;
}

// Destinatarul unei operații WhatsApp pregătite: doar la `trimite`, id-ul rezolvat la pregătire (`parametri.catre`).
function destinatariWhatsapp(op) {
  if (!op || op.operatie !== 'trimite' || !op.parametri || typeof op.parametri.catre !== 'string' || !op.parametri.catre.trim()) return null;
  return [op.parametri.catre.trim().toLowerCase()];
}

// Operația pregătită, citită după id din profilul omului (fișierul `pregatite\<id>.json` al conectorului); null dacă nu
// se poate citi. Calea o dă `server/locuri.js` al conectorului instalat; altfel, cea știută (FOUNDEROS_WHATSAPP_DIR).
function operatia(id, { pachet = null, env = process.env } = {}) {
  if (!/^wa-[a-z0-9]{6,12}$/.test(String(id || ''))) return null;
  let dir = null;
  try { if (pachet) dir = require(path.join(pachet.dir, 'server', 'locuri.js')).aleOmului(undefined, env).pregatite; } catch { dir = null; }
  if (!dir) dir = path.join(env.FOUNDEROS_WHATSAPP_DIR ? path.resolve(env.FOUNDEROS_WHATSAPP_DIR) : path.join(os.homedir(), '.founderos', 'v2', 'whatsapp'), 'cont', 'pregatite');
  try { return JSON.parse(fs.readFileSync(path.join(dir, `${id}.json`), 'utf8')); } catch { return null; }
}

// Regula acțiunii din drepturi.yaml: 'refuza' | 'intreaba' | null (permite sau nenumită, după modul sesiunii).
function dreptul(act, drepturi, { nenumitIntreaba = false } = {}) {
  if ((drepturi.refuza || []).includes(act)) return 'refuza';
  if ((drepturi.intreaba || []).includes(act)) return 'intreaba';
  if (nenumitIntreaba && !(drepturi.permite || []).includes(act)) return 'intreaba';
  return null;
}

const CANAL = { email: { act: 'trimite-email', semn: 'FOUNDEROS_EMAIL_PERMIS', cum: 'pe email' }, whatsapp: { act: 'trimite-whatsapp', semn: 'FOUNDEROS_WHATSAPP_PERMIS', cum: 'pe WhatsApp' } };

// Semnele unei rulări după uneltele activității (`unelte_permise`): ce pune ceasul în mediul lui `claude -p`
// (`ceas.js`, `mediuRulare`) și ce își pune paza singură când rularea o face sesiunea din cloud.
const semne = (unelte) => Object.fromEntries(Object.values(CANAL).filter((c) => (unelte || []).includes(c.act)).map((c) => [c.semn, '1']));

// Ceasul în cloud (§8a punctul 8): o rulare făcută de sesiunea programării nu are mediul lui `claude -p` (variabilele nu
// se pot pune din programare), iar modul e „auto”, nu `dontAsk`. Cât lacătul locului spune `prin: sesiune`, paza o
// socotește rulare fără om, cu semnele luate din uneltele din lacăt. Altfel, mediul rămâne cum e.
function mediulRularii(cwd, env = process.env) {
  try {
    const loc = require('../../nucleu/structura').loculCareCuprinde(env.CLAUDE_PROJECT_DIR || cwd);
    const l = loc ? require('../../nucleu/ceas').rulareaSesiunii(loc) : null;
    if (!l) return env;
    const e = { ...env, FOUNDEROS_CEAS: '1' };
    for (const c of Object.values(CANAL)) delete e[c.semn];
    return { ...e, ...semne(l.unelte) };
  } catch { return env; }
}

// Locul personal al omului: locul însuși, când e personal (în cloud, clona lui stă singură), altfel cel de lângă.
function personalul(cwd) {
  const S = require('../../nucleu/structura');
  const loc = S.loculCareCuprinde(cwd);
  return loc && S.felulLocului(loc) === 'personal' ? loc : S.locPersonal(cwd);
}

// Organizația în care lucrează rularea, cu lista ei (`destinatari.yaml` din rădăcina organizației), sau null în locul
// personal. Contează doar într-o rulare fără om (`decide`).
function organizatiaRularii(cwd) {
  const S = require('../../nucleu/structura');
  const loc = S.loculCareCuprinde(cwd);
  return loc && S.felulLocului(loc) === 'organizatie' ? { lista: D.citeste(loc) } : null;
}

// Hotărârea, fără efecte: { decizie: 'allow' | 'deny' | 'ask' | null, motiv, jurnal? }. `jurnal`: rândul de scris când
// trimiterea pleacă fără acord pe temeiul listei (cazul 4). `operatie`: operația WhatsApp pregătită, citită de `ruleaza`.
// `organizatie`: { lista } când trimiterea pleacă dintr-o rulare fără om a unei organizații (10 dec.; §11, „Destinatarii
// organizației”): acolo, chiar și o activitate cu acțiunea de trimitere scrie doar destinatarilor organizației la
// „permite”; lista pornește goală, deci implicit rămâne „ciorne și taskuri”. Pasul 2 („ai omului”) nu se aplică acolo
// (hotărârea lui Liviu, 10 dec., §19 130): nici pentru administratorul agenților, nici pentru gazdă, nici pentru
// titular, la fel pe calculator (unde adresele omului vin din locul lui personal, de alături) și în cloud (unde clona
// organizației n-are locul personal); ce are agentul de spus oamenilor lui lasă ca task.
function decide(intrare, { adrese = [], drepturi = { refuza: [], intreaba: [] }, pazite = [], whatsapp = [], strainele = [], proprii = [], lista = [], organizatie = null, operatie = null, env = process.env } = {}) {
  const nume = String(intrare.tool_name || '');
  const nimic = { decizie: null, motiv: 'nu e o trimitere păzită' };
  if (!/^mcp__/.test(nume)) return nimic;
  const input = intrare.tool_input;
  let canal;
  let d;
  let despre = '';
  if (whatsapp.includes(nume)) {
    canal = 'whatsapp';
    d = destinatariWhatsapp(operatie);
    despre = operatie && operatie.parametri ? operatie.parametri.text : '';
  } else if (pazite.includes(scurt(nume)) && eEmail(input, serverul(nume), strainele)) {
    canal = 'email';
    d = destinatari(scurt(nume), input);
    despre = input && typeof input === 'object' ? input.subject || input.body || '' : '';
  } else return nimic;
  const C = CANAL[canal];
  const h = d ? D.hotaraste(lista, { canal, destinatari: d, adreseOm: canal === 'email' ? adrese : [] }) : null;
  // Într-o rulare fără om a unei organizații contează doar lista organizației, la fel pe calculator și în cloud
  // (hotărârea lui Liviu, 10 dec., „Da, doar lista ei”; §19 130): lista și drepturile din locul personal de alături sunt
  // ale omului de la calculator, iar în cloud nici nu există; nu se aplică acolo (pașii 1, 2 și dreptul de la 3).
  const faraOmOrg = !!organizatie && AUTONOM(intrare, env);
  // 1. „refuză” în lista omului: oriunde, afară de rularea fără om a unei organizații
  if (h && h.regula === 'refuza' && !faraOmOrg) return { decizie: 'deny', motiv: `founderOS: ${h.refuzati.join(', ')} e la „refuză” în destinatarii omului (destinatari.yaml): nu i se scrie, nici cu acord. Nu încerca altă cale.` };
  // 2. doar omul însuși; nu într-o rulare fără om a unei organizații (10 dec.): acolo doar lista organizației
  if (h && h.regula === 'om' && !faraOmOrg) return { decizie: 'allow', motiv: 'founderOS: emailul merge doar la omul locului (adresele lui din membri.yaml), deci nu e o trimitere în afară (§11).' };
  const drept = dreptul(C.act, drepturi, { nenumitIntreaba: canal === 'whatsapp' || proprii.includes(serverul(nume)) });
  // 3. rulare autonomă: doar activitatea care are voie; lista nu lărgește nimic
  if (AUTONOM(intrare, env)) {
    if (env[C.semn] === '1' && organizatie) {
      const ho = d ? D.hotaraste(organizatie.lista, { canal, destinatari: d }) : null;
      if (ho && ho.regula === 'permite') return { decizie: null, motiv: `${ho.nume.join(', ')} e la „permite” în destinatarii organizației`, jurnal: { canal, cui: ho.nume, despre } };
      return { decizie: 'deny', motiv: `founderOS: o rulare fără om a organizației scrie doar destinatarilor organizației la „permite” (destinatari.yaml al organizației, pus de responsabilul ei); ${d ? `aici: ${ho.refuzati.length ? `${ho.refuzati.join(', ')} la „refuză”` : ho.nelistati.length ? `${ho.nelistati.join(', ')} nu e la „permite”` : `${ho.nume.join(', ')} nu e la „permite”`}` : 'aici destinatarii nu se pot verifica din cerere'}. Nu încerca altă cale: fă ciornă și un task pentru titular.` };
    }
    if (env[C.semn] === '1' && drept !== 'refuza') return { decizie: null, motiv: `activitatea are ${C.act} în unelte_permise` };
    if (canal === 'email' && organizatie) return { decizie: 'deny', motiv: `founderOS: într-o rulare fără om a organizației, emailul pleacă doar dintr-o activitate care are trimite-email în unelte_permise, și atunci doar destinatarilor organizației la „permite”; ${d ? `aici: ${d.join(', ')}` : 'aici destinatarii nu se pot verifica din cerere'}. Nu încerca altă cale: fă ciornă și un task pentru titular.` };
    if (canal === 'email') return { decizie: 'deny', motiv: `founderOS: într-o rulare fără om, emailul pleacă doar la omul locului${adrese.length ? ` (${adrese.join(', ')})` : ''}; ${d ? `aici: ${d.join(', ')}` : 'aici destinatarii nu se pot verifica din cerere'}. Nu încerca altă cale: notează ce n-ai trimis.` };
    return { decizie: 'deny', motiv: 'founderOS: într-o rulare fără om, pe WhatsApp nu pleacă nimic, afară de o activitate care are trimite-whatsapp. Nu încerca altă cale: notează ce n-ai trimis.' };
  }
  // 4. sesiune: toți ai omului sau la „permite”
  if (h && h.regula === 'permite') {
    return { decizie: 'allow', motiv: `founderOS: ${h.nume.join(', ')} e la „permite” în destinatarii omului (destinatari.yaml): trimiterea ${C.cum} pleacă fără acord și se vede pe pagina asistentului personal.`, jurnal: { canal, cui: h.nume, despre } };
  }
  // 5. sesiune, altfel
  if (h && h.regula === 'intreaba') return { decizie: 'ask', motiv: `founderOS: ${h.nume.join(', ')} e la „întreabă” în destinatarii omului (destinatari.yaml): cere acordul.` };
  if (drept === 'refuza') return { decizie: 'deny', motiv: canal === 'email' ? 'founderOS: trimiterea pe email e la „refuză” în drepturile omului (drepturi.yaml); doar emailurile către el însuși și către destinatarii lui la „permite” trec.' : 'founderOS: trimiterea pe WhatsApp e la „refuză” în drepturile omului (drepturi.yaml).' };
  if (drept === 'intreaba') return { decizie: 'ask', motiv: `founderOS: trimiterea ${C.cum} cere acordul omului (drepturi.yaml${h && h.nelistati.length ? `; nu sunt în destinatarii lui: ${h.nelistati.join(', ')}` : ''}).` };
  return { decizie: null, motiv: `${C.act} nu e numit în drepturi: după modul sesiunii` };
}

function iesire(decizie, motiv) {
  if (!decizie) return '';
  return JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decizie, permissionDecisionReason: motiv } });
}

function ruleaza(text, envDat = process.env) {
  let intrare = {};
  let env = envDat;
  try { intrare = JSON.parse(text || '{}'); } catch { intrare = {}; }
  try {
    if (!TOATE.test(String(intrare.tool_name || ''))) return { cod: 0, iesire: '' };
    const C = require('../../nucleu/conectori');
    const O = require('../../nucleu/catre-om');
    const { citesteDrepturi } = require('./genereaza');
    const cwd = intrare.cwd || process.cwd();
    env = mediulRularii(cwd, envDat);
    const personal = personalul(cwd);
    const exista = fs.existsSync(path.join(personal, 'loc.yaml'));
    const pachete = C.toate(exista ? personal : null);
    // fără pachetul WhatsApp citit (alt loc personal, un pachet stricat), unealta lui știută rămâne păzită
    const wa = [...new Set([...unelteWhatsapp(pachete), 'mcp__whatsapp__execute_operation'])];
    let operatie = null;
    if (wa.includes(intrare.tool_name)) {
      const pachet = pachete.find((p) => p.forma === 'propriu' && p.server === serverul(intrare.tool_name)) || null;
      operatie = operatia(intrare.tool_input && intrare.tool_input.id, { pachet, env });
    }
    const r = decide(intrare, {
      adrese: exista ? O.adreseOm(personal) : [], drepturi: citesteDrepturi(personal), pazite: unelte(pachete), whatsapp: wa, strainele: straine(pachete), proprii: emailProprii(pachete),
      lista: exista ? D.citeste(personal) : [], organizatie: organizatiaRularii(cwd), operatie, env,
    });
    if (r.jurnal) {
      // ce pleacă fără acord se vede: fără rândul în jurnal, nu pleacă fără acord
      try { D.noteaza(D.rand({ ...r.jurnal, loc: D.loculDin(cwd) }), env); } catch (e) { return { cod: 0, iesire: iesire('ask', `founderOS: jurnalul trimiterilor fără acord nu s-a putut scrie (${e.message}); cere acordul.`) }; }
    }
    return { cod: 0, iesire: iesire(r.decizie, r.motiv) };
  } catch (e) {
    // o eroare nu lasă trimiterea să treacă: refuz într-o rulare fără om, acord într-o sesiune
    if (!TOATE.test(String(intrare.tool_name || ''))) return { cod: 0, iesire: '' };
    if (AUTONOM(intrare, env)) return { cod: 2, eroare: `founderOS: paza trimiterilor n-a putut verifica destinatarii (${e.message}); trimiterea nu pleacă.` };
    return { cod: 0, iesire: iesire('ask', `founderOS: paza trimiterilor n-a putut verifica destinatarii (${e.message}); cere acordul.`) };
  }
}

if (require.main === module) {
  let t = '';
  process.stdin.on('data', (d) => { t += d; });
  process.stdin.on('end', () => {
    const r = ruleaza(t);
    if (r.eroare) process.stderr.write(`${r.eroare}\n`);
    if (r.iesire) process.stdout.write(`${r.iesire}\n`);
    process.exit(r.cod);
  });
}

module.exports = { decide, organizatiaRularii, destinatari, destinatariWhatsapp, operatia, unelte, unelteWhatsapp, straine, emailProprii, eEmail, dreptul, ruleaza, scurt, semne, mediulRularii };
