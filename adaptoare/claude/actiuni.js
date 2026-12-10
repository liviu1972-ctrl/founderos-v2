'use strict';
// Harta acțiunilor: numele scurte din `drepturi.yaml` al omului (și, ca îndrumare, din fișele rolurilor) → uneltele
// conectorilor. Harta se face din pachetele de conector cunoscute pe calculator (`nucleu/conectori.js`, `actiuni.yaml`
// al fiecăruia): Gmail, Calendar și Drive vin cu programul, iar ce instalează omul stă în locul lui personal. Un nume
// care nu e în nicio hartă rămâne text pentru model.

const C = require('../../nucleu/conectori');

// Regulile din aplicație (§7): uneltele acțiunilor de la „întreabă” și „refuză”, plus uneltele neclasificate ale unui
// conector propriu, la „întreabă”. La un conector de cont, numele generic de server (`mcp__*__send_message`), care
// ține și după o reconectare; la unul propriu, numele întreg. Pentru „permite” nu se scrie nicio regulă, dar lista
// contează: acțiunile unui conector instalat pe care omul nu le numește nicăieri merg la „întreabă”, afară de citiri.
// Uneltele de trimitere pe email ale conectorilor de cont (`trimite-email`, cu numele generic) nu primesc reguli: le
// păzește hook-ul `paza-email.js` (22 nov., §11), care lasă emailul către om fără acord și aplică regula omului pentru
// restul. O regulă `ask` sau `deny` ar trece peste el (documentația Claude Code: regulile bat „allow” al unui hook).
// La fel execuția unei operații WhatsApp pregătite (`trimite-whatsapp` a conectorilor proprii, cu numele întreg), dar
// doar când omul are cel puțin un destinatar de WhatsApp la „permite” (`whatsappPermis`, 22 nov., §11, „Destinatarii
// omului”). Altfel regula din setări rămâne, ca până atunci: o sesiune deschisă înaintea aducerii la zi are matcherul
// vechi al pazei (fără `execute_operation`), iar regula `ask` din setări e cea probată cu fereastra adevărată.
// Din 7 dec. (Gmail secundar; §11), și uneltele `trimite-email` ale conectorilor proprii cu capacitatea `email`, cu numele
// întreg (`mcp__gmail-secundar__send_message`): fără asta, regula `ask` a omului ar trece peste „allow” al pazei la
// emailul către el însuși.
const pazite = (pachete, { whatsappPermis = false } = {}) => new Set([
  ...C.reguli({ intreaba: [], refuza: ['trimite-email'] }, pachete.filter((p) => p.forma === 'cont' || p.capacitati.includes('email'))).deny,
  ...(whatsappPermis ? C.reguli({ intreaba: [], refuza: ['trimite-whatsapp'] }, pachete.filter((p) => p.forma === 'propriu')).deny : []),
]);
function reguli(drepturi, pachete = C.alProgramului(), o = {}) {
  const r = C.reguli({ permite: drepturi.permite || [], intreaba: drepturi.intreaba || [], refuza: drepturi.refuza || [] }, pachete);
  const p = pazite(pachete, o);
  return { ask: r.ask.filter((u) => !p.has(u)), deny: r.deny.filter((u) => !p.has(u)) };
}

// Ce refuză omul, pentru o rulare fără om (`--disallowedTools`, §8): aceleași nume ca în aplicație, fără cele păzite.
const refuzate = (actiuni, pachete = C.alProgramului(), o = {}) => { const p = pazite(pachete, o); return C.reguli({ intreaba: [], refuza: actiuni || [] }, pachete).deny.filter((u) => !p.has(u)); };

// Semnul pentru cele de mai sus: lista omului are un destinatar de WhatsApp la „permite”.
const whatsappPermis = (personal) => { try { return require('../../nucleu/destinatari').citeste(personal).some((x) => x.regula === 'permite' && x.whatsapp.length > 0); } catch { return false; } };

// O rulare autonomă, pornită de ceas (§8), merge în `dontAsk`: trece doar ce e numit aici, restul e refuzat pe loc.
// Uneltele de fișiere sunt ale platformei; uneltele conectorilor intră cu numele întreg din `claude -p`
// (`mcp__claude_ai_Gmail__search_threads` la un conector de cont, numele înregistrat la unul propriu).
const FISIERE = { 'citire-fisiere': ['Read', 'Glob', 'Grep'], 'scriere-fisiere': ['Edit', 'Write'] };
// Comenzile programului care ies pe internet sau publică, date doar activității care le numește: verificarea cărților
// la sursa pachetelor (procesul lunar al locului pachetelor, §7). Celelalte rulări nu le au.
// Raportul lunar și verificarea de securitate (§11) scriu doar în folderul cazului lor; verificarea citește setările
// de utilizator și caută valorile cheilor din `.env` personal fără să le arate, deci o au doar activitățile care o numesc.
const COMENZI_NUMITE = {
  'verifica-carti': ['carti.js" verifica', 'pachet.js" verifica', 'pachet.js" publica', 'pachet.js" lista'],
  'raport-lunar': ['raport.js" lunar'],
  'verificare-securitate': ['securitate.js" verifica'],
  // ce s-a publicat pe npm după bibliotecile fixate ale unui conector (27 nov., așteptarea whatsapp-web.js); doar citește
  'verifica-biblioteci': ['conector.js" biblioteca'],
};
// Internetul (27 nov., §11; paza e `C.problemeWeb`): căutarea, mereu, și citirea paginilor doar de pe site-urile din
// `surse_web` ale activității (`WebFetch(domain:…)`); fără site-uri, doar căutarea.
const web = (surse) => ['WebSearch', ...(surse || []).map((s) => `WebFetch(domain:${s})`)];
// Acțiunile din `unelte_permise` pe care le dă programul oricărei gazde, fără conector.
const ALE_PROGRAMULUI = [...Object.keys(FISIERE), ...Object.keys(COMENZI_NUMITE), C.CITESTE_WEB];

// Comenzile programului pe care le are orice rulare: execuția (taskul rulării, cazul lui, observațiile din Jurnalul
// Operațional), căutarea în memorie și consolidarea. Modelul nu e aici: agentul lucrează în execuție, nu în model.
// Consolidarea doar citește și verifică: `consolidare.js instaleaza` scrie în model (un proces), deci nu e al rulării.
// `consolidare.js invatat` (ce a notat somnul) îl citește pagina dimineții, pentru „Ce am învățat ieri” (raportul 76);
// `consolidare.js dimineata` (rândurile omului din organizațiile lui și „Țin de”), la fel: doar citește (memoria
// organizației §6). Închiderea unui rând (`raspunde`) o rulează asistentul cu omul de față, nu rularea.
const COMENZI_RULARE = ['task.js', 'caz.js', 'jurnal.js', 'cauta.js', 'consolidare.js" ce-e-nou', 'consolidare.js" verifica', 'consolidare.js" invatat', 'consolidare.js" dimineata', 'rol.js', 'limba.js'];

// Uneltele permise ale unei rulări: citirea locului și comenzile programului mereu, plus ce numește `unelte_permise`
// al activității. Un nume necunoscut nu dă nimic. `pachete`: conectorii cunoscuți (cei ai programului, dacă nu se
// spune altfel); ceasul dă și pe cei instalați de omul de la calculator, care merg doar pe calculatorul lui (§8).
// Cu `rol` și `caz`, agentul scrie și unde scrie orice rulare (§11: „în materialele unui caz … și în caietul lui”):
// notele zilei ale rolului (`caiet.md`; restul caietului îl ține somnul, D §3) și folderul de materiale al cazului, doar
// acolo, cu căi față de loc. Fără ele, o activitate fără `scriere-fisiere` îi refuza caietul, deși textul rulării i-l
// cere (proba S11, 12 nov.).
// `catreOm` (rulările asistentului personal, în locul personal; 22 nov., §11): mesajul către om, adică `anunta.js` și
// trimiterea nouă pe email a conectorilor de cont (send_message), pe care paza pe destinatar o lasă doar către om.
function pentruRulare(unelte, program, { rol = null, caz = null, pachete = C.alProgramului(), catreOm = false, surseWeb = [] } = {}) {
  // Pe Windows, rolul cheamă comenzile prin PowerShell la fel de des ca prin Bash (proba ceasului, 11 nov.): ambele.
  const comenzi = [...COMENZI_RULARE, ...(catreOm ? ['anunta.js'] : [])].flatMap((c) => ['Bash', 'PowerShell'].map((u) => `${u}(node "${program}/${c}${c.includes('"') ? '' : '"'}:*)`));
  if (catreOm) comenzi.push(...pachete.filter((p) => p.forma === 'cont' && (p.actiuni['trimite-email'] || []).includes('send_message')).map((p) => `mcp__${p.server}__send_message`));
  const proprii = [...(rol ? [`roluri/${rol}/caiet.md`] : []), ...(caz ? [`operational/cazuri/*/${caz}/**`] : [])]
    .flatMap((p) => [`Edit(${p})`, `Write(${p})`]);
  const lista = ['Read', 'Glob', 'Grep', ...comenzi, ...proprii];
  for (const x of unelte || []) {
    lista.push(...(FISIERE[x] || []));
    if (x === C.CITESTE_WEB) lista.push(...web(surseWeb));
    for (const c of COMENZI_NUMITE[x] || []) lista.push(...['Bash', 'PowerShell'].map((u) => `${u}(node "${program}/${c}:*)`));
    lista.push(...C.pentruRulare([x], pachete));
  }
  return [...new Set(lista)];
}

// Fișierele omului care hotărăsc cui scrie asistentul (22 nov., §11, „Destinatarii omului”): lista destinatarilor,
// drepturile și adresele lui. Plasă, nu zid: în sesiune, `Edit` pe ele cere acordul omului (regula `ask` acoperă și
// `Write`, raportul 54a); într-o rulare autonomă, în locul personal, sunt refuzate. Calea e a acestui calculator,
// întreagă (`//c/…`), ca regula să țină din orice loc al omului.
const FISIERE_OM = ['destinatari.yaml', 'drepturi.yaml', 'membri.yaml'];
const absolut = (p) => `//${String(p).replace(/\\/g, '/').replace(/^([A-Za-z]):/, (_, l) => l.toLowerCase()).replace(/^\/+/, '')}`;
const fisiereOm = (personal) => FISIERE_OM.map((f) => `Edit(${absolut(personal)}/${f})`);
// Lista destinatarilor unei organizații (10 dec.; §11, „Destinatarii organizației”), la fel: în sesiune cere acordul,
// într-o rulare fără om a organizației e refuzată. O schimbă doar responsabilul ei, cu `destinatari.js … --organizatie`.
const fisiereOrganizatie = (loc) => [`Edit(${absolut(loc)}/destinatari.yaml)`];
// Shell-ul (Bash și PowerShell), la „întreabă”: orice comandă care pomenește `destinatari.js`, `destinatari.yaml` sau
// `drepturi.yaml`, oricum ar fi scrisă (cu sau fără ghilimele, cu `cd` înainte, cu `node -e`), fiindcă `*` merge oriunde
// în regulă și regulile `ask` se potrivesc pe orice parte a unei comenzi compuse (documentația Claude Code,
// „permissions”). `membri.yaml` doar în locul personal: într-o organizație e fișierul ei, de lucru obișnuit. Plasă, nu
// zid: prinde numele, nu orice ocoliș (o cale construită din bucăți, un script scris întâi într-un fișier).
const NUME_SHELL = ['destinatari.js', 'destinatari.yaml', 'drepturi.yaml'];
const comenziOm = ({ personal = false } = {}) => [...NUME_SHELL, ...(personal ? ['membri.yaml'] : [])]
  .flatMap((n) => ['Bash', 'PowerShell'].map((s) => `${s}(*${n}*)`));

// Uneltele unei rulări fără om (§8), întregi: `permise` merg lui `claude -p` ca `--allowedTools`, iar `refuzate` ca
// `--disallowedTools` (`ceas.js agent`); în cloud, când rularea o face sesiunea însăși, aceeași listă o ține paza
// uneltelor (`paza-unelte.js`, §8a punctul 9). O singură funcție pentru amândouă, ca lista să nu se despartă.
// `l` e lacătul rulării (rolul, cazul, uneltele activității, site-urile ei), `program` calea programului, cu „/”.
// Locul personal e locul însuși când e personal (în cloud, clona lui stă singură, fără rădăcină), altfel cel de lângă.
// Conectorii: ai programului și cei instalați de omul de la acest calculator (un conector propriu merge doar aici, §8).
// Ce refuză omul (`drepturi.yaml`) rămâne refuzat; în locul personal, fișierele care hotărăsc cui scrie asistentul
// (destinatarii, drepturile, adresele omului) nu se ating într-o rulare fără om (22 nov., §11, „Destinatarii omului”).
function listaRularii(loc, l, program) {
  const fs = require('fs');
  const path = require('path');
  const { locPersonal, dateLoc } = require('../../nucleu/structura');
  const { parseaza } = require('../../nucleu/yaml');
  const personalAici = dateLoc(loc).fel === 'personal';
  const personal = personalAici ? loc : locPersonal(loc);
  const pachete = C.toate(personal);
  let refuza = [];
  try { refuza = parseaza(fs.readFileSync(path.join(personal, 'drepturi.yaml'), 'utf8')).refuza || []; } catch { /* fără drepturi: doar ce refuză locul */ }
  // mesajul către om (22 nov., §11): rulările asistentului personal, în locul personal
  const catreOm = l.rol === 'personal-asistent' && personalAici;
  const permise = pentruRulare(l.unelte, program, { rol: l.rol, caz: l.caz, pachete, catreOm, surseWeb: l.surseWeb || [] });
  const nu = [...refuzate(refuza, pachete, { whatsappPermis: whatsappPermis(personal) }), ...(personalAici ? fisiereOm(personal) : fisiereOrganizatie(loc))];
  return { permise, refuzate: nu };
}

module.exports = { reguli, refuzate, pentruRulare, fisiereOm, fisiereOrganizatie, comenziOm, whatsappPermis, listaRularii, FISIERE_OM, ALE_PROGRAMULUI, COMENZI_RULARE };
