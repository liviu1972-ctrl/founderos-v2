#!/usr/bin/env node
'use strict';
// UserPromptSubmit: frâna la intrare a ceasului (§8), cea din v1 (`hooks/ceas-rutine.js`, pe viu din 16 oct.).
//  - mesajul nu e al ceasului → trece, fără să citească sau să scrie ceva;
//  - e al ceasului și nu e nimic de rulat → oprit ({decision: block}), cu motivul: modelul nu pornește, 0 tokeni (S21);
//  - e al ceasului și e ceva de rulat (o scadență sau un task de ștafetă) → trece neschimbat, iar sesiunea ceasului lucrează.
// La eroare, mesajul trece (fail-open): frâna doar economisește, iar ceasul își face singur verificarea.
// Modul de permisiuni (23 nov., raportul 69b) îl verifică frâna, din `permission_mode` al intrării, nu modelul: o
// programare care nu e în „Auto” ar aștepta un acord pe care nu-l dă nimeni (tura de noapte din v1, 3 oct.), deci
// bătaia se oprește aici, cu ce are omul de făcut. Fără câmp, bătaia trece. Modul primit (sau „lipsa”) se notează la
// fiecare bătaie, în `.git/founderos-batai.ndjson`. Modelul nu-și mai judecă singur modul: pe 23 nov., în „Auto”,
// rularea de la 08:11 s-a oprit fiindcă modelul n-a văzut în context că e în „Auto”.
//
// Al doilea rost, pe același mesaj (29 nov., contextul treburii, §9): un mesaj al omului care numește un task
// (`t-AAAALLZZ-xxxxxxxx`) primește, adăugat de program, contextul treburii lui și standardul (`nucleu/treaba.js`).
// La proba din 29 nov., sesiunea n-a cerut sertarele cu `rol.js --task`: a citit singură șase fișiere. Rezultatul a fost
// bun, dar a depins de cât a căutat modelul. Fără task în mesaj, hook-ul nu citește nimic. La eroare, mesajul trece.
//
// Al treilea, tot pe mesajul omului (1 dec., lucrul pregătit, raportul 105, §4.3): subiectul ales pe pagină cu „Discut
// în chat” (`nucleu/subiect.js`), dat o singură dată primului mesaj, după contextul treburii. Nu-l iau mesajul ceasului
// (altă ramură), rulările lui (`FOUNDEROS_CEAS`) și sesiunile pornite din pagină (`FOUNDEROS_SURSA=pagina`). Nu
// oprește și nu întârzie mesajul: orice eroare înseamnă „nimic în context”.
const MOD_CEAS = 'auto';
const TASK = /\bt-\d{8}-[a-z0-9]{8}\b/g;

// Contextul taskurilor numite în mesaj (cel mult două), gata de adăugat; '' când nu e niciunul sau n-au nimic deasupra.
function contextDinMesaj(loc, prompt) {
  const ids = [...new Set(String(prompt || '').match(TASK) || [])].slice(0, 2);
  if (!ids.length) return '';
  const treaba = require('../../nucleu/treaba');
  const parti = ids.map((id) => { try { const t = treaba.text(loc, { task: id }); return t ? `Taskul ${id}:\n\n${t}` : ''; } catch { return ''; } }).filter(Boolean);
  return parti.length ? `founderOS, contextul treburii (dat de program; nu-l mai cauți în fișiere):\n\n${parti.join('\n\n')}` : '';
}

// Subiectul pentru chat, consumat o dată; '' în sesiunile din pagină și în rulările ceasului, sau la orice eroare.
function subiectDinMesaj(loc, env = process.env) {
  if (env.FOUNDEROS_SURSA === 'pagina' || env.FOUNDEROS_CEAS === '1') return '';
  try { return require('../../nucleu/subiect').ia(loc, { program: require('path').resolve(__dirname, '..', '..') }); } catch { return ''; }
}

// Al cincilea, tot pe mesajul omului (7 dec., hotărârea lui Liviu; `nucleu/deschidere.js`): cu setarea `deschidere: claude`,
// la primul mesaj din sesiune, rândul care îi cere agentului să deschidă aplicația lângă chat, în panoul Browser al
// aplicației Claude. Cererea o pune hook-ul de pornire, cu adresa; aici doar se ia, o dată. Locul e cel al hook-ului
// de pornire (se urcă până la `loc.yaml`). Nu-l iau sesiunile din pagină, rulările ceasului și execuțiile fără om.
function panouDinMesaj(dir, intrare = {}, env = process.env) {
  if (env.FOUNDEROS_SURSA === 'pagina' || env.FOUNDEROS_CEAS === '1' || env.CLAUDE_CODE_SESSION_ATTENDED === '0' || intrare.permission_mode === 'dontAsk') return '';
  try {
    const loc = require('./hook').loculDin(dir);
    return loc ? require('../../nucleu/deschidere').ia(loc, { sesiune: intrare.session_id }) : '';
  } catch { return ''; }
}

const MARCAJ = 'Ești ceasul founderOS.';
// Marcajul de dinaintea rescrierii pe metodologie (11 nov. 2026). O programare rămasă cu textul vechi ar chema o
// comandă care nu mai există și ar consuma o sesiune la fiecare oră: se oprește aici, cu ce are omul de făcut.
const MARCAJ_VECHI = 'Ești ceasul rutinelor founderOS.';

// NFC, ș/ț cu virgulă, rândurile fără spații la capete; marcajul e la început sau pe un rând al unei programări din aplicație.
const normalizat = (t) => String(t).normalize('NFC').replace(/ş/g, 'ș').replace(/Ş/g, 'Ș').replace(/ţ/g, 'ț').replace(/Ţ/g, 'Ț').replace(/\r\n?/g, '\n');
function areMarcajul(text, marcaj) {
  const t = normalizat(text).trimStart();
  if (t.startsWith(marcaj)) return true;
  return /^<scheduled-task[\s>]/.test(t) && t.split('\n').some((r) => r.trim().startsWith(marcaj));
}
const esteCeasul = (text) => areMarcajul(text, MARCAJ);
const esteCeasulVechi = (text) => areMarcajul(text, MARCAJ_VECHI);

// Al patrulea rost, pe mesajul ceasului (7 dec.): la fiecare bătaie, pe calculatorul ceasului, ușile căzute se
// repornesc, fără model (`nucleu/usa.js`, `reporneste`). Ușa Slack a lui Liviu a stat moartă două zile, din noaptea de
// 4 spre 5 dec. Orice eroare lasă bătaia să meargă mai departe.
function reporneUsile(loc, { env = process.env, porneste = null } = {}) {
  try {
    const R = require('../../nucleu/ceas');
    // în cloud nu sunt uși de repornit: ele stau pe calculatorul omului (§8a punctul 3)
    if (R.inCloud(env)) return [];
    const { locPersonal, dateLoc } = require('../../nucleu/structura');
    const personal = locPersonal(loc);
    if (String(dateLoc(personal).calculator_ceas || '') !== R.calculatorul(env)) return [];
    const r = require('../../nucleu/usa').reporneste(personal, { env, porneste });
    if (r.length) R.noteazaBataia(personal, { comanda: 'usi', origine: 'frana', usi: r });
    return r;
  } catch { return []; }
}

// Al șaselea, tot pe mesajul ceasului, doar în cloud (9 dec.; §8a punctul 14): la prima bătaie a zilei, în fusul locului,
// semnul zilei în `memorie/ceas-cloud.md`, trimis pe GitHub fără model. E singurul semn că ceasul din cloud trăiește într-un
// loc fără nimic de rulat; restul bătăilor goale nu scriu nimic. Orice eroare lasă bătaia să meargă mai departe.
function semnulZilei(loc, { env = process.env, acum = new Date() } = {}) {
  try {
    const R = require('../../nucleu/ceas');
    const l = require('../../nucleu/structura').loculCareCuprinde(loc);
    if (!l || !R.semnulZilei(l, { acum, env })) return null;
    const om = R.omulCeasului(l, env);
    return require('../../nucleu/sincronizare').sincronizeaza(l, { om, mesaj: `Ceasul din cloud: semnul zilei, ${R.cheieZi(acum)}`, timeoutRetea: 15000 });
  } catch { return null; }
}

// Al șaptelea, tot pe mesajul ceasului, doar în cloud (11 dec.; §8 „Discuția omului în cloud”): semnul sesiunii ceasului,
// `session_id` al ei într-un fișier mic din `.git/` al locului, pus înaintea oricărei ieșiri (și când frâna oprește
// bătaia). Sfârșitul sesiunii și salvarea de la sfârșitul răspunsului îl citesc: sesiunea e a ceasului doar când id-ul
// ei e cel din semn; altfel e discuția omului, pornită de el din Claude Code pe web. Orice eroare: fără semn.
const SEMN_CEAS = 'founderos-sesiunea-ceasului';
function loculSemnului(dir) {
  try { return require('./hook').loculDin(dir); } catch { return null; }
}
function puneSemnulCeasului(dir, sesiune, env = process.env) {
  try {
    if (!sesiune || !require('../../nucleu/ceas').inCloud(env)) return false;
    const loc = loculSemnului(dir) || dir;
    const fs = require('fs');
    const path = require('path');
    if (!fs.existsSync(path.join(loc, '.git'))) return false;
    fs.writeFileSync(path.join(loc, '.git', SEMN_CEAS), String(sesiune));
    return true;
  } catch { return false; }
}
// Sesiunea e a ceasului: o rulare pornită de el (`FOUNDEROS_CEAS=1`), sesiunea cu id-ul din semn, sau, fără id în
// intrare, ca înainte de 11 dec. (cloudul cunoștea doar sesiunea ceasului).
function eSesiuneaCeasului(loc, intrare = {}, env = process.env) {
  if (env.FOUNDEROS_CEAS === '1') return true;
  if (!intrare.session_id) return true;
  try { return require('fs').readFileSync(require('path').join(loc, '.git', SEMN_CEAS), 'utf8').trim() === String(intrare.session_id); } catch { return false; }
}

function iesi(obiect) {
  if (obiect) process.stdout.write(JSON.stringify(obiect));
  process.exit(0);
}

function main() {
  let intrare;
  try { intrare = JSON.parse(require('fs').readFileSync(0, 'utf8')); } catch { iesi(null); }
  const dirSesiune = () => require('path').resolve(process.env.CLAUDE_PROJECT_DIR || intrare.cwd || process.cwd());
  if (intrare && (esteCeasul(intrare.prompt || '') || esteCeasulVechi(intrare.prompt || ''))) puneSemnulCeasului(dirSesiune(), intrare.session_id);
  if (intrare && esteCeasulVechi(intrare.prompt || '')) iesi({ decision: 'block', reason: 'Programarea ceasului are textul de dinaintea rescrierii pe metodologie. Înlocuiește-l în aplicație, la „Scheduled”, cu cel dat de `node ceas.js ceas --programare` din folderul programului. (Frâna a oprit bătaia fără model; 0 tokeni.)' });
  if (!intrare) iesi(null);
  if (!esteCeasul(intrare.prompt || '')) {
    let context = '';
    let subiect = '';
    try {
      const loc = require('path').resolve(process.env.CLAUDE_PROJECT_DIR || intrare.cwd || process.cwd());
      try { context = contextDinMesaj(loc, intrare.prompt); } catch { context = ''; }
      subiect = subiectDinMesaj(loc);
    } catch { subiect = ''; }
    let panou = '';
    try { panou = panouDinMesaj(require('path').resolve(process.env.CLAUDE_PROJECT_DIR || intrare.cwd || process.cwd()), intrare); } catch { panou = ''; }
    const tot = [panou, context, subiect].filter(Boolean).join('\n\n');
    iesi(tot ? { hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: tot } } : null);
  }
  try {
    const path = require('path');
    const R = require('../../nucleu/ceas');
    const loc = path.resolve(process.env.CLAUDE_PROJECT_DIR || intrare.cwd || process.cwd());
    reporneUsile(loc);
    const mod = intrare.permission_mode == null || intrare.permission_mode === '' ? 'lipsa' : String(intrare.permission_mode);
    if (mod !== MOD_CEAS && mod !== 'lipsa') {
      const motiv = `programarea ceasului rulează în modul „${mod}”, nu în „Auto”`;
      R.noteazaBataia(loc, { comanda: 'frana', origine: 'frana', mod, rulari: 0, motiv });
      iesi({ decision: 'block', reason: `Ceasul nu pornește: ${motiv}, deci ar aștepta acorduri pe care nu le dă nimeni. Schimbă modul programării în „Auto”, în aplicația Claude, la „Scheduled”. (Frâna a oprit bătaia fără model; 0 tokeni.)` });
    }
    semnulZilei(loc);
    const r = R.scadente(loc, { sesiune: intrare.session_id || null, origine: 'frana', nota: { mod } });
    if (r.rulari.length) iesi(null);
    const proba = r.proba.length ? ` În probă (nu rulează): ${r.proba.map((x) => x.ref).join(', ')}.` : '';
    iesi({ decision: 'block', reason: `Nimic de rulat: ${r.motiv}.${proba} (Frâna ceasului a verificat fără model; 0 tokeni.)` });
  } catch (e) {
    iesi({ systemMessage: `Frâna ceasului nu a putut verifica ce e de rulat (${String(e && e.message).slice(0, 200)}); mesajul trece, iar ceasul verifică singur.` });
  }
}

if (require.main === module) main();

module.exports = { MARCAJ, MARCAJ_VECHI, SEMN_CEAS, esteCeasul, esteCeasulVechi, contextDinMesaj, subiectDinMesaj, panouDinMesaj, reporneUsile, semnulZilei, puneSemnulCeasului, eSesiuneaCeasului };
