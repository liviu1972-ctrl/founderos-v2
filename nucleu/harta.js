'use strict';
// Hărțile locului, la zi (§7): lista rolurilor, făcută din fișe (`roluri/harta.md`), harta organizației, făcută din
// model (`harta.md`: procesele și proiectele active), regulile de lucru ale programului din `AGENTS.md` și pagina
// metodologiei (`cunoastere/metodologie.md`). Sunt fișiere neutre, fără căi de calculator, pentru orice model;
// adaptorul doar le cere la pornirea sesiunii.

const fs = require('fs');
const path = require('path');
const { frontmatter } = require('./yaml');
const { cale, felulLocului } = require('./structura');
const { treapta } = require('./trepte');
const N = require('./numele');
const D = require('./asistentul-de-sistem');

const SABLON = path.join(__dirname, '..', 'sabloane', 'loc', 'AGENTS.md');
// Locul personal are varianta lui (hotărârea lui Liviu, 24 nov.): observațiile sunt propunerile de schimbare ale
// asistentului, iar problemele programului merg în Jurnalul atelierului, nu aici.
const SABLON_PERSONAL = path.join(__dirname, '..', 'sabloane', 'om', 'loc', 'AGENTS.md');
const SECTIUNE = '## Cum se lucrează aici';
const METODOLOGIE = cale.metodologie();
// Forma fișierelor pe care le scriu oamenii (fișa, procesul, activitatea…), pe o pagină: sesiunea n-o mai caută prin
// program (proba S18, 12 nov.: 8–10 pași ca să facă un rol sau un proces).
const FORMATE = cale.formate();
const DIAGRAMA = cale.diagrama();
// de la nevoie la probă: pașii după care se face un asistent sau un rol nou în loc (hotărârea lui Liviu, 27 dec.; §7)
const ASISTENT_NOU = cale.asistentNou();
// pagina de dinainte de 1 dec. (metodologia 1.3), cu același rost; a programului, deci se scoate când vine cea nouă
const SCHEMA_VECHE = 'cunoastere/schema.md';

// `titular` e un id sau o listă de id-uri (mai mulți titulari, 17 nov.); `titular` de aici e primul, `titulari` toți.
const titulariDin = (v) => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]).map((x) => String(x).trim()).filter(Boolean);

function citesteRoluri(loc) {
  const dir = path.join(loc, cale.roluri());
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(loc, cale.fisa(d.name))))
    .map((d) => d.name).sort()
    .map((nume) => {
      const { date } = frontmatter(fs.readFileSync(path.join(loc, cale.fisa(nume)), 'utf8'));
      // `agent: false`: rol doar al omului (titularul și de ce se ocupă); lipsa câmpului înseamnă că are agent
      // numele cu care e chemat: personajul, altfel numele canonic (la asistentul de sistem) sau id-ul (§19, 167)
      const id = date.id || nume;
      const personaj = D.personajul(D.eDeSistem(nume) ? nume : id, date);
      const raspundeLa = N.raspundeLa(date);
      return { id, dir: nume, nume: personaj || date.nume || (D.eDeSistem(id) || D.eDeSistem(nume) ? D.NUME : nume), personaj, raspundeLa, raspundeLaScris: date.raspunde_la, voce: date.voce || '', functie: D.functia(D.eDeSistem(nume) ? nume : id, date), semneaza: date.semneaza || '', seOcupaDe: String(date.se_ocupa_de || '').trim(), titular: titulariDin(date.titular)[0] || '', titulari: titulariDin(date.titular), pachet: date.pachet ? String(date.pachet) : '', faraAgent: date.agent === false, pregatit: date.stare === 'pregatit', capacitati: (Array.isArray(date.unelte) ? date.unelte : date.unelte ? [date.unelte] : []).map(String), onboarding: date.onboarding === 'de-facut', schimbari: date.schimbari === 'de-citit',
        // treapta de memorie (docs/memoria-agentilor.md §8): „medie” fără rând sau cu o valoare necunoscută
        treapta: treapta(date.memorie) };
    });
}

const peUnRand = (s) => String(s).replace(/\s+/g, ' ').trim();

function textHarta(roluri, { nume, fel }) {
  const titlu = fel === 'personal' ? `Rolurile lui ${nume}` : `Rolurile locului „${nume}”`;
  const rand = (r) => {
    const functie = N.functieDeSpus(r) ? `, ${r.functie}` : '';
    const treburi = r.seOcupaDe ? `: ${peUnRand(r.seOcupaDe)}` : '';
    // un rol fără agent e doar al omului: sesiunea nu-i încarcă priceperea, treaba e a titularului. Se numește prin
    // funcție, nu prin id (raportul 30a: „**operator-comenzi**”), fiindcă n-are personaj.
    if (r.faraAgent) {
      const cap = `- **${r.functie || r.nume}** (\`${cale.dirRol(r.dir)}/\`)${treburi}`;
      const cine = r.titulari.length ? ` (${r.titulari.map((t) => `\`${t}\``).join(', ')})` : '';
      return `${cap}${/[.!?]$/.test(cap) ? '' : '.'} Rol fără asistent: treaba e a ${r.titulari.length > 1 ? 'titularilor' : 'titularului'}${cine}; priceperea lui nu se încarcă.`;
    }
    // un rol venit din pachet nu știe încă locul: prima lui treabă e onboardingul (§7)
    // când sesiunea îi pomenește omului de onboarding, îi spune și cum cheamă agentul: pe nume (proba lui Liviu, 20 nov.:
    // la „bună”, omul afla de onboarding, dar nu și cum începe)
    // Scurtă (raportul 119: rândul intră în pornirea fiecărei sesiuni, iar asistentul de sistem e în orice organizație).
    const inceput = r.onboarding ? ` Onboardingul nu e făcut: întâi \`${cale.indrumari(r.dir)}/onboarding.md\`; omului îi spui că îl pornește pe nume („${r.nume}, hai să facem onboardingul”).` : '';
    // pachetul rolului a adus schimbări care privesc organizația (lege, formulare): întâi citește ce e nou și vede ce înseamnă aici (§7)
    // și în timpul onboardingului: o schimbare de formă a unui formular deja început nu trebuie să treacă neobservată (04c)
    const nou = r.schimbari ? ` Pachetul lui a adus schimbări: la prima treabă începe cu \`${cale.schimbariRol(r.dir)}\`, după \`${cale.indrumari(r.dir)}/schimbari.md\`.` : '';
    // o propoziție după `se_ocupa_de` cere punctul lui („…onboardingul lui. Onboardingul nu e făcut”, proba 10)
    // asistentul îi scrie omului pe canalele lui (22 nov., §11); regula ajunge așa și la locurile personale de dinainte
    const scrie = fel === 'personal' && r.id === 'personal-asistent' ? ` Îi scrie omului pe canalele lui (Slack, WhatsApp, email) cu \`anunta.js\`; când și cum: \`${cale.indrumari(r.dir)}/catre-om.md\`. Ceasul în cloud, la cerere: \`${cale.indrumari(r.dir)}/ceasul-in-cloud.md\`.` : '';
    // celelalte nume la care vine asistentul (§19, 167)
    const alte = r.raspundeLa.length ? ` Vine și la: ${r.raspundeLa.join(', ')}.` : '';
    const cap = `- **${r.nume}**${functie} (\`${cale.dirRol(r.dir)}/\`)${treburi}`;
    return `${cap}${(alte || inceput || nou || scrie) && !/[.!?]$/.test(cap) ? '.' : ''}${alte}${inceput}${nou}${scrie}`;
  };
  // În locul personal, rolurile personale merg cu omul în orice loc; celelalte lucrează doar aici și se spun separat,
  // ca o sesiune dintr-o organizație, care citește și harta aceasta, să nu le ia drept ale ei.
  const eAlLocului = (r) => fel === 'personal' && !r.id.startsWith('personal-');
  const pornite = roluri.filter((r) => !r.pregatit);
  const randuri = pornite.filter((r) => !eAlLocului(r)).map(rand);
  const aleLocului = pornite.filter(eAlLocului).map(rand);
  if (aleLocului.length) randuri.push('', 'Rolurile de mai jos lucrează doar în locul personal, nu și în organizații:', '', ...aleLocului);
  // Rolurile pregătite au fișa făcută, dar nu lucrează: un singur rând, ca sesiunea să nu le aleagă și omul să știe că le are.
  const pregatite = roluri.filter((r) => r.pregatit).map((r) => `**${r.nume}**${r.functie ? ` (${r.functie})` : ''}`);
  if (pregatite.length) {
    if (randuri.length) randuri.push('');
    randuri.push(`Pregătite, nepornite (nu primesc treburi și nu se cheamă; când omul cere pornirea unuia, se scoate \`stare: pregatit\` din fișa lui): ${pregatite.join(', ')}.`);
  }
  return `# ${titlu}

Lista e făcută din fișe la pornirea fiecărei sesiuni; nu se editează aici. De ce se ocupă un rol se schimbă în fișa lui, la \`se_ocupa_de\`.

${randuri.length ? randuri.join('\n') : 'Locul nu are încă roluri.'}
`;
}

function scrieDacaDifera(p, text) {
  if (fs.existsSync(p) && fs.readFileSync(p, 'utf8') === text) return;
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, text);
}

function scrieHarta(loc, roluri, date) {
  scrieDacaDifera(path.join(loc, cale.hartaRoluri()), textHarta(roluri, date));
}

// Harta organizației (`harta.md`, în rădăcina locului): procesele active pe macroprocese și proiectele active pe
// strategii, făcută din model la pornirea sesiunii. Un loc fără procese și fără proiecte nu are hartă: fișierul
// rămas de la o stare mai veche se șterge. Întoarce true dacă harta există după scriere.
function scrieHartaOrganizatiei(loc) {
  const p = path.join(loc, cale.harta());
  const text = String(require('./model').hartaOrganizatiei(loc) || '');
  if (!text.trim()) { fs.rmSync(p, { force: true }); return false; }
  scrieDacaDifera(p, text.endsWith('\n') ? text : `${text}\n`);
  return true;
}

// Unde începe și unde se termină secțiunea regulilor de lucru într-un `AGENTS.md`.
function sectiune(text) {
  const inceput = text.indexOf(SECTIUNE);
  if (inceput < 0) return null;
  const urmatoarea = text.slice(inceput + SECTIUNE.length).search(/^## /m);
  return { inceput, sfarsit: urmatoarea < 0 ? text.length : inceput + SECTIUNE.length + urmatoarea };
}

// Regulile de lucru sunt ale programului: secțiunea „Cum se lucrează aici” din `AGENTS.md` al locului
// se aduce la zi din șablon, cel al felului locului (personal sau organizație). Restul fișierului e al locului și nu
// se atinge.
function aduceReguli(loc) {
  const p = path.join(loc, 'AGENTS.md');
  if (!fs.existsSync(p)) return;
  const sablon = fs.readFileSync(felulLocului(loc) === 'personal' ? SABLON_PERSONAL : SABLON, 'utf8');
  const s = sectiune(sablon);
  const reguli = sablon.slice(s.inceput, s.sfarsit).trimEnd();
  // pagina programului `cunoastere/schema.md` se cheamă din 1 dec. `diagrama.md` (metodologia 1.4); trimiterea la ea
  // din „Ce e unde”, scrisă de program la facerea locului, se îndreaptă odată cu regulile
  const text = fs.readFileSync(p, 'utf8').split('`schema.md`').join('`diagrama.md`');
  const l = sectiune(text);
  const nou = l
    ? `${text.slice(0, l.inceput)}${reguli}\n${l.sfarsit < text.length ? `\n${text.slice(l.sfarsit)}` : ''}`
    : `${text.trimEnd()}\n\n${reguli}\n`;
  scrieDacaDifera(p, nou);
}

// Pagina cu numele metodologiei e și ea a programului, întreagă: se aduce la zi din șablon, ca agenții să vorbească
// la fel în orice loc. Un loc mai vechi, care n-o are, o primește.
// Paginile programului din fiecare loc: numele metodologiei și forma fișierelor, aduse la zi din șablon.
function aduceMetodologia(loc) {
  // diagrama.md (17 nov., până la 1 dec. schema.md): forma diagramei procesului, ca formate.md să rămână pe o pagină
  for (const pagina of [METODOLOGIE, FORMATE, DIAGRAMA, ASISTENT_NOU]) {
    fs.mkdirSync(path.dirname(path.join(loc, pagina)), { recursive: true });
    scrieDacaDifera(path.join(loc, pagina), fs.readFileSync(path.join(path.dirname(SABLON), pagina), 'utf8'));
  }
  // pagina veche e a programului („nu se editează aici”): doar cea scrisă de el, recunoscută după titlu, se scoate
  const veche = path.join(loc, SCHEMA_VECHE);
  try { if (/^# Schema procesului\b/.test(fs.readFileSync(veche, 'utf8'))) fs.unlinkSync(veche); } catch { /* lipsește */ }
  unesteCaietele(loc);
}

// Notele zilei (`roluri/<id>/caiet.md`, și ale locului, `cunoastere/notele-zilei.md`) le scriu mai mulți colegi în
// aceeași zi: Git le unește pe rânduri, fără conflict (docs/memoria-agentilor.md §3; memoria organizației §4). Rândurile
// sunt în `.gitattributes` din șablon; un loc făcut înainte le primește aici, la pornirea sesiunii, iar sincronizarea
// le salvează. Restul fișierului e al locului și nu se atinge. Întoarce true când a adăugat ceva.
const UNIRE_CAIETE = 'roluri/*/caiet.md merge=union';
const UNIRE_ZILEI_LOC = 'cunoastere/notele-zilei.md merge=union';
// Lista rulărilor ceasului (ceasul în cloud, §8a punctul 12): ceasul din cloud și cel de pe calculator scriu rânduri
// la sfârșitul aceleiași liste lunare; fără unire pe rânduri, al doilea dă variantă, iar rândurile ei nu se mai citesc.
const UNIRE_RULARI = 'memorie/rulari/*.md merge=union';
// Semnul zilei al ceasului din cloud (§8a punctul 14): scris doar de cloud, dar unit la fel, ca un rând nu se piardă.
const UNIRE_CEAS_CLOUD = 'memorie/ceas-cloud.md merge=union';
function unesteCaietele(loc) {
  const f = path.join(loc, '.gitattributes');
  let t = '';
  try { t = fs.readFileSync(f, 'utf8'); } catch { /* lipsește: se face */ }
  const lipsa = [UNIRE_CAIETE, UNIRE_ZILEI_LOC, UNIRE_RULARI, UNIRE_CEAS_CLOUD].filter((r) => !new RegExp(`^${r.split(' ')[0].replace(/[.*/]/g, (c) => `\\${c}`)}\\s+merge=union\\s*$`, 'm').test(t));
  if (!lipsa.length) return false;
  const aleCeasului = [UNIRE_RULARI, UNIRE_CEAS_CLOUD];
  const titlu = lipsa.every((r) => aleCeasului.includes(r)) ? (lipsa.length === 1 && lipsa[0] === UNIRE_CEAS_CLOUD ? 'Semnul zilei al ceasului din cloud: Git îl unește pe rânduri' : 'Lista rulărilor ceasului: Git o unește pe rânduri')
    : 'Notele zilei ale rolurilor și ale locului și lista rulărilor: Git le unește pe rânduri';
  fs.writeFileSync(f, `${t}${t && !t.endsWith('\n') ? '\n' : ''}${t ? '\n' : ''}# ${titlu}\n${lipsa.join('\n')}\n`);
  return true;
}

module.exports = { citesteRoluri, textHarta, scrieHarta, scrieHartaOrganizatiei, aduceReguli, aduceMetodologia, unesteCaietele, UNIRE_CAIETE, UNIRE_ZILEI_LOC, UNIRE_RULARI, UNIRE_CEAS_CLOUD, peUnRand, METODOLOGIE, FORMATE };
