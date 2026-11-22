#!/usr/bin/env node
'use strict';
// Adaptorul Claude (§12): din nucleul neutru al unui loc scrie `.claude/` al lui.
// Rolurile din `roluri/<id>/fisa.md` devin agenți; agentul doar trimite la fișă și la caiet,
// așa că o fișă schimbată se vede la sesiunea următoare fără să regenerăm nimic (S2). Un rol fără agent
// (`agent: false`) e doar al omului și nu devine agent.
// Rolurile personale (`personal-<functie>`) ale locului personal devin agenți la nivel de utilizator,
// ca să fie disponibili în orice loc (§5, §7).
// Folosire: node genereaza.js [<loc>]   (implicit: CLAUDE_PROJECT_DIR sau folderul curent)

const fs = require('fs');
const os = require('os');
const path = require('path');
const { parseaza } = require('../../nucleu/yaml');
const { locPersonal, radacina, cale } = require('../../nucleu/structura');
const { citesteRoluri, scrieHarta, aduceReguli } = require('../../nucleu/harta');
const { scrieCuprinsuri } = require('../../nucleu/biblioteca');
const actiuni = require('./actiuni');
const conectori = require('../../nucleu/conectori');

const MARCA = 'Fișierul acesta e generat';
const unix = (p) => p.replace(/\\/g, '/');
// Ce intră în Git e la fel pe orice calculator: căile se scriu față de loc, după așezarea din §5
// (`program\` și `personal\` lângă `organizatii\`), nu cu calea calculatorului care generează.
const relativ = (loc, tinta) => unix(path.relative(loc, tinta)) || '.';
const programRelativ = (loc) => relativ(loc, path.join(radacina(loc), 'program'));
const comanda = (loc, fel) => ({ hooks: [{ type: 'command', command: `node "$CLAUDE_PROJECT_DIR/${programRelativ(loc)}/adaptoare/claude/hook.js" ${fel}` }] });
// Frâna ceasului (§8, §18), un script mic care lasă să treacă pe loc orice alt mesaj.
const frana = (loc) => ({ hooks: [{ type: 'command', timeout: 10, command: `node "$CLAUDE_PROJECT_DIR/${programRelativ(loc)}/adaptoare/claude/frana.js"` }] });
// Paza pe destinatar (22 nov., §11): pe uneltele de trimitere pe email ale conectorilor de cont, oricum s-ar numi
// serverul (în aplicație, numele lui se schimbă la o reconectare), și pe execuția unei operații WhatsApp pregătite
// („Destinatarii omului”). O eroare a hook-ului blochează (`onFailure`).
const pazaEmail = (loc) => ({ matcher: `^mcp__.*__(${PAZITE.join('|')})$`, hooks: [{ type: 'command', timeout: 10, onFailure: 'block', command: `node "$CLAUDE_PROJECT_DIR/${programRelativ(loc)}/adaptoare/claude/paza-email.js"` }] });
const PAZITE = [...require('./paza-email').unelte(conectori.alProgramului()), 'execute_operation'];
// Profilul Claude al omului; în teste, altul.
const dirUtilizator = () => process.env.FOUNDEROS_CLAUDE_HOME || path.join(os.homedir(), '.claude');

// Limitele sunt ale omului (§7): `drepturi.yaml` din locul lui personal, pe acțiuni, devine regulile native
// din `.claude/settings.local.json` al fiecărui loc v2 de pe calculatorul lui, după harta conectorilor cunoscuți
// (ai programului și ai omului). La conectorii de cont, „întreabă” și „refuză” merg cu numele generic de server, deci
// țin și după o reconectare; la cei proprii, cu numele întreg, iar uneltele lor neclasificate merg la „întreabă”.
// „Permite” rămâne text pentru om: ce nu e la „întreabă” sau „refuză” trece după modul sesiunii.
// Uneltele de trimitere pe email ale conectorilor de cont nu primesc reguli: o regulă `ask` sau `deny` ar trece peste
// „allow” al pazei pe destinatar (emailul către om), deci regula omului pentru ele o aplică hook-ul `paza-email.js`.
function reguli(drepturi, pachete, o = {}) {
  const r = actiuni.reguli(drepturi, pachete, o);
  return { allow: [], ask: r.ask, deny: r.deny };
}

// Comenzile programului care doar citesc locul (§9) merg fără fereastră, cu calea programului care rulează, aceeași
// pe care o dă sesiunii hook-ul de pornire: căutarea, sertarele rolului, verificarea limbii, modelul (`model.js` doar
// citește) și, la comenzile execuției, subcomenzile care doar arată (`lista`, `arata`, `ajutor`). Subcomenzile care
// scriu (un task creat, un caz deschis, o observație, un proiect) nu primesc nicio regulă: trec după modul sesiunii,
// ca toate scrierile de până acum.
const PROGRAM = unix(path.resolve(__dirname, '..', '..'));
const ARATA = ['lista', 'arata', 'ajutor'];
const COMENZI_CITIRE = [
  'cauta.js"', 'rol.js"', 'limba.js"', 'model.js"', 'consolidare.js" ce-e-nou', 'consolidare.js" verifica',
  ...['task.js', 'caz.js', 'proiect.js', 'jurnal.js', 'contract.js'].flatMap((c) => ARATA.map((s) => `${c}" ${s}`)),
];
// Modelul alege singur shell-ul (pe Windows, de obicei PowerShell), deci fiecare regulă se scrie pentru amândouă.
// Folderul programului se citește fără fereastră: acolo sunt ghidul de scriere și șabloanele programului.
const CITIRI = [
  ...['Bash', 'PowerShell'].flatMap((shell) => COMENZI_CITIRE.map((c) => `${shell}(node "${PROGRAM}/${c}:*)`)),
  `Read(//${PROGRAM.replace(/^([A-Za-z]):/, (_, l) => l.toLowerCase())}/**)`,
];

// Un om fără `drepturi.yaml` (fără loc personal, de exemplu) primește modelul prudent: trimiterea, partajarea și
// ștergerea cer acordul din fereastra aplicației (§5).
const PRUDENT = { intreaba: ['trimite-email', 'trimite-whatsapp', 'partajeaza', 'sterge', 'sterge-definitiv'], refuza: [] };

function citesteDrepturi(personal) {
  const p = path.join(personal, 'drepturi.yaml');
  const date = fs.existsSync(p) ? parseaza(fs.readFileSync(p, 'utf8')) : PRUDENT;
  const lista = (k) => (Array.isArray(date[k]) ? date[k] : []);
  return { permite: lista('permite'), intreaba: lista('intreaba'), refuza: lista('refuza') };
}

// Regulile omului se adaugă lângă ce a aprobat el din aplicație („permite mereu”), fără să-l șteargă.
// Ce am scris data trecută ținem în `drepturi.local.json`, ca să știm ce e al nostru.
function scrieSetariOm(loc, generate, directoare) {
  const p = path.join(loc, '.claude', 'settings.local.json');
  const urma = path.join(loc, '.claude', 'drepturi.local.json');
  const s = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : {};
  const vechi = fs.existsSync(urma) ? JSON.parse(fs.readFileSync(urma, 'utf8')) : {};
  s.permissions = s.permissions || {};
  for (const k of ['allow', 'ask', 'deny']) {
    const aleOmului = (s.permissions[k] || []).filter((u) => !(vechi[k] || []).includes(u) && !generate[k].includes(u));
    const toti = [...aleOmului, ...generate[k]];
    if (toti.length) s.permissions[k] = toti; else delete s.permissions[k];
  }
  // Rolurile personale își citesc și își scriu caietele din locul personal, din orice loc v2.
  // Calea e a acestui calculator, deci stă aici, nu în setările comune.
  if (directoare.length) s.permissions.additionalDirectories = directoare; else delete s.permissions.additionalDirectories;
  scrieDacaDifera(p, JSON.stringify(s, null, 2) + '\n');
  scrieDacaDifera(urma, JSON.stringify(generate, null, 2) + '\n');
}

// Comenzile Git distructive se refuză în fiecare shell al aplicației; pe Windows are și PowerShell.
const GIT_DISTRUCTIV = ['git reset --hard:*', 'git push --force:*', 'git push -f:*', 'git clean:*'];

function setari(loc) {
  return {
    permissions: {
      deny: [
        'Read(**/.env)',
        'Read(**/.env.*)',
        ...['Bash', 'PowerShell'].flatMap((unealta) => GIT_DISTRUCTIV.map((c) => `${unealta}(${c})`)),
      ],
    },
    hooks: {
      SessionStart: [comanda(loc, 'start')],
      SessionEnd: [comanda(loc, 'end')],
      UserPromptSubmit: [frana(loc)],
      PreToolUse: [pazaEmail(loc)],
    },
  };
}

// Agentul unui rol e colegul adus separat (§7): o bucată de muncă delegată, în contextul lui, cu rezultatul scurt.
// Conversația o poartă sesiunea, cu priceperea responsabilului.
const DELEGAT = 'Folosește-l doar ca să-i dai rolului o bucată de muncă delegată, când e nevoie de priceperea lui; nu pentru conversație și nu pentru responsabilul discuției, cu a cărui pricepere lucrează sesiunea.';
const SCURT = 'Lucrezi o bucată de muncă delegată de sesiune. Rezultatul îl aduci în câteva rânduri: ce ai aflat sau ce ai făcut, cu sursa. Nu povestești drumul.';

function textAgent(rol, numeLoc) {
  const functie = rol.functie ? ` (${rol.functie})` : '';
  return `---
name: ${rol.id}
description: Rolul „${rol.nume}”${functie} al locului ${numeLoc}. ${DELEGAT}
---

Ești „${rol.nume}”${functie}, rolul locului ${numeLoc}. ${MARCA}; adevărul despre tine e în fișă și în caiet.${rol.voce ? `\n\nVocea ta: ${rol.voce}.` : ''}

La începutul fiecărei cereri citește, din rădăcina locului:

1. \`${cale.fisa(rol.dir)}\`: mandatul tău, ce faci singur, ce întrebi omul, ce nu faci.
2. \`roluri/${rol.dir}/caiet.md\` și notele din \`roluri/${rol.dir}/caiet/\`, dacă există: ce ai învățat.
3. Standardul procesului sau al proiectului de care ține cererea, dacă există: \`${cale.standardProces('<proces>')}\` sau \`${cale.standardProiect('<proiect>')}\`.
4. Preferințele omului de față, din locul lui personal, dacă le ai la îndemână.

Urmează \`AGENTS.md\` și \`reguli.md\` ale locului: lucrezi în execuție (taskuri, cazuri, livrabile), iar modelul îl schimbă oamenii. Ce înveți despre meserie scrii în caietul tău, cu data, sursa și proveniența.

${SCURT}
`;
}

// Folderul locurilor founderOS v1, pe calculatorul unde mai există (până la trecerea LiviuOS, F5): doar acolo
// descrierea agentului personal spune să nu fie folosit în v1. Altfel nu apare nicio cale bătută în cod.
const V1 = 'C:\\Claude projects';

// Un rol personal: merge cu omul în orice loc v2. În v1, până la trecerea LiviuOS (F5), are încă rolul lui de proiect.
function textAgentPersonal(rol, personal, numeOm) {
  const functie = rol.functie ? ` (${rol.functie})` : '';
  const r = `${unix(personal)}/roluri/${rol.dir}`;
  return `---
name: ${rol.id}
description: Rolul personal „${rol.nume}”${functie} pentru ${numeOm}; însoțește omul în orice loc founderOS v2 (${path.resolve(radacina(personal))}\\…). ${DELEGAT}${fs.existsSync(V1) ? ` Nu-l folosi în folderele founderOS v1 (${V1}\\…): acolo rolul acesta e încă agentul de proiect al locului.` : ''}
---

Ești „${rol.nume}”${functie}, rolul personal pentru ${numeOm}. ${MARCA}; adevărul despre tine e în fișă și în caiet, în locul personal al omului (${numeOm}).${rol.voce ? `\n\nVocea ta: ${rol.voce}.` : ''}

La începutul fiecărei cereri citește:

1. \`${r}/fisa.md\`: mandatul tău, ce faci singur, ce întrebi, ce nu faci.
2. \`${r}/caiet.md\` și notele din \`${r}/caiet/\`, dacă există: ce ai învățat despre ${numeOm}.
3. Profilul, vocea, obiectivele și preferințele omului (${numeOm}), din \`${unix(personal)}/cunoastere/profil/\`.

Ce înveți despre ${numeOm} scrii în caietul tău din locul personal, nu în locul în care lucrați. Ce înveți despre meseria unui loc rămâne în acel loc.
În fișierele unei organizații (taskuri, conversații, caiete) semnezi „${rol.semneaza || rol.nume}”; numele tehnic \`${rol.id}\` nu apare în texte citite de om.

${SCURT}
`;
}

// Partea legată de Claude a regulilor din §7. Regulile înseși sunt în `AGENTS.md` al locului, pe limba oricărui model.
const ROLURI = (personal) => `## Rolurile, în Claude

- Regulile de lucru sunt în \`AGENTS.md\`, la „Cum se lucrează aici”. Lista rolurilor locului e mai sus, lângă harta organizației, unde locul are procese sau proiecte. Sertarele responsabilului (fișa, caietul, standardul procesului sau al proiectului) le deschizi cu comanda \`rol.js\` din contextul sesiunii.
- Rolurile personale ale omului de față (\`personal-…\`) sunt în locul lui personal: lista în \`${unix(personal)}/roluri/harta.md\`, fișele și caietele în \`${unix(personal)}/roluri/\`. Pentru ele citești și profilul omului (cine e, vocea, obiectivele, preferințele), din \`${unix(personal)}/cunoastere/profil/\`.
- Un text pe care omul îl trimite în numele lui (email, mesaj), cerut oricui, îl scrii în vocea lui: \`${unix(personal)}/${cale.voce()}\`, dacă există; la un text delicat, și \`${unix(personal)}/${cale.voceDetaliat()}\`.
- Un coleg adus separat e agentul rolului lui: îl găsești în lista ta de agenți, după numele tehnic al rolului. Îi dai bucata de muncă și ce trebuie să știe din discuție, iar rezultatul i-l spui omului în câteva rânduri. Agenții nu se folosesc pentru conversație și nici pentru responsabilul discuției: cu priceperea lui lucrezi tu.
- Discuția nouă o propui cu unealta aplicației pentru sesiuni noi, dacă o ai, cu ce s-a stabilit ca text de pornire. Dacă nu o ai, îi dai omului primul mesaj al discuției noi, gata de lipit.
- Ce scrie în fișă la \`face_singur\`, \`intreaba_omul\` și \`nu_face\` urmezi ca îndrumare. Rândul \`unelte\` e lista capacităților rolului (email, calendar, fisiere, crm…): când îi lipsește una, rolul lucrează fără ea și spune ce nu poate face, fără ocolișuri. Limita tehnică e a omului: când o unealtă cere acordul, aplicația îl cere în fereastra ei; nu-l înlocuiești cu un „da” în conversație.
- Responsabilul nu semnează în conversație. În fișierele unei organizații (taskuri, caiete, conversații) semnezi cu \`semneaza\` din fișă. În comenzile programului (\`task.js\`, \`caz.js\`, \`proiect.js\`, \`jurnal.js\`) dai \`"de": "rol:<id>"\`, inclusiv \`rol:personal-…\`; semnătura o pune programul.`;

// `CLAUDE.md` al locului: harta neutră, regulamentul, harta organizației (doar unde locul are procese sau proiecte:
// un import spre un fișier care lipsește ar fi o eroare la fiecare pornire), lista rolurilor, starea curentă (§9: ce
// e în lucru e în fața sesiunii de la primul răspuns și după compactare), partea legată de Claude și, cât locul e o
// repetiție (§16), regula primului rând.
function textClaude(date, loc) {
  const harta = fs.existsSync(path.join(loc, cale.harta())) ? [`@${cale.harta()}`] : [];
  const parti = ['@AGENTS.md', '@reguli.md', ...harta, '@roluri/harta.md', '@memorie/stare.md', ROLURI(relativ(loc, locPersonal(loc)))];
  if (date.repetitie === true) {
    const rand = `Repetiție: ce lucrezi aici se pierde la refacerea copiei.${date.fel === 'personal' ? ' Rămân doar fișele și caietele rolurilor personale.' : ''}`;
    parti.push(`Locul acesta e o repetiție a unui OS din founderOS v1. Primul tău răspuns din fiecare sesiune începe, pe un rând separat, cu: „${rand}”`);
  }
  return `${parti.join('\n\n')}\n`;
}

function scrieAgenti(dir, dorite, filtru) {
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) {
    // agenții generați de noi au marca noastră; restul nu se ating
    const p = path.join(dir, f);
    if (filtru(f) && !dorite.has(f) && fs.statSync(p).isFile() && fs.readFileSync(p, 'utf8').includes(MARCA)) fs.unlinkSync(p);
  }
  for (const [f, text] of dorite) scrieDacaDifera(path.join(dir, f), text);
}

// Al doilea loc personal pe același calculator (13; probele 10 și 11): agenții personali stau în `~/.claude/agents`,
// comuni calculatorului. Dacă acolo sunt agenții generați ai altui loc personal, încă existent, scrierea e refuzată:
// i-ar înlocui asistentul omului de la calculator. Întoarce mesajul refuzului sau null.
function refuzPersonal(loc) {
  const dir = path.join(dirUtilizator(), 'agents');
  if (!fs.existsSync(dir)) return null;
  const aici = unix(path.resolve(loc)).toLowerCase();
  for (const f of fs.readdirSync(dir).filter((x) => x.startsWith('personal-') && x.endsWith('.md'))) {
    let text = '';
    try { text = fs.readFileSync(path.join(dir, f), 'utf8'); } catch { continue; }
    if (!text.includes(MARCA)) continue;
    const m = /`([^`]+)\/roluri\/[^/`]+\/fisa\.md`/.exec(text);
    if (!m || m[1].toLowerCase() === aici || !fs.existsSync(path.join(m[1], 'loc.yaml'))) continue;
    return `founderOS: agenții personali ai acestui loc (${unix(path.resolve(loc))}) nu se scriu în ${unix(dir)}: acolo sunt deja agenții locului personal ${m[1]} (${f}), care ar fi înlocuiți. Pe un calculator e un singur loc personal; un al doilea se folosește doar cu FOUNDEROS_CLAUDE_HOME separat.`;
  }
  return null;
}

function genereaza(loc) {
  const date = fs.existsSync(path.join(loc, 'loc.yaml'))
    ? parseaza(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8'))
    : {};
  const numeLoc = date.nume || path.basename(loc);
  const roluri = citesteRoluri(loc);
  // un rol pregătit (`stare: pregatit`) nu are agent: apare doar în hartă, pe rândul celor nepornite;
  // nici rolul doar al omului (`agent: false`), care apare în hartă cu titularul lui
  const pornite = roluri.filter((r) => !r.pregatit && !r.faraAgent);
  const personale = date.fel === 'personal' ? pornite.filter((r) => r.id.startsWith('personal-')) : [];
  const aleLocului = pornite.filter((r) => !personale.includes(r));

  scrieAgenti(path.join(loc, '.claude', 'agents'), new Map(aleLocului.map((r) => [`${r.id}.md`, textAgent(r, numeLoc)])), () => true);
  if (date.fel === 'personal' && !refuzPersonal(loc)) {
    const numeOm = numeLoc;
    scrieAgenti(path.join(dirUtilizator(), 'agents'), new Map(personale.map((r) => [`${r.id}.md`, textAgentPersonal(r, loc, numeOm)])), (f) => f.startsWith('personal-'));
  }
  // harta rolurilor și regulile de lucru, neutre, la zi la pornirea fiecărei sesiuni (§7)
  scrieHarta(loc, roluri, { nume: numeLoc, fel: date.fel });
  // cuprinsul bibliotecii fiecărui rol, din antetele cărților; aici se vede și o carte rămasă veche (§7)
  scrieCuprinsuri(loc);
  aduceReguli(loc);
  const personal = locPersonal(loc);
  scrieDacaDifera(path.join(loc, '.claude', 'settings.json'), JSON.stringify(setari(loc), null, 2) + '\n');
  // regulile omului de la acest calculator, din locul lui personal
  const directoare = path.resolve(personal) !== path.resolve(loc) && fs.existsSync(path.join(personal, 'loc.yaml')) ? [unix(personal)] : [];
  // în locul personal, mesajul asistentului către om (§11) trece fără fereastră: nu e acțiune externă
  const allow = date.fel === 'personal' ? [...CITIRI, ...['Bash', 'PowerShell'].map((s) => `${s}(node "${PROGRAM}/anunta.js":*)`)] : CITIRI;
  const r = reguli(citesteDrepturi(personal), conectori.toate(personal), { whatsappPermis: actiuni.whatsappPermis(personal) });
  // destinatarii omului (22 nov., §11): comanda care îi schimbă și, ca plasă, fișierele lui cer acordul, în orice loc
  const plasa = [...actiuni.comenziOm({ personal: date.fel === 'personal' }), ...(fs.existsSync(path.join(personal, 'loc.yaml')) ? actiuni.fisiereOm(personal) : [])];
  scrieSetariOm(loc, { ...r, ask: [...r.ask, ...plasa], allow }, directoare);
  scrieDacaDifera(path.join(loc, 'CLAUDE.md'), textClaude(date, loc));
  return roluri;
}

function scrieDacaDifera(p, text) {
  if (fs.existsSync(p) && fs.readFileSync(p, 'utf8') === text) return;
  fs.writeFileSync(p, text);
}

if (require.main === module) {
  const loc = path.resolve(process.argv[2] || process.env.CLAUDE_PROJECT_DIR || process.cwd());
  if (!fs.existsSync(path.join(loc, 'loc.yaml'))) process.exit(0); // nu e un loc founderOS
  genereaza(loc);
  const refuz = refuzPersonal(loc);
  if (refuz && parseaza(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8')).fel === 'personal') console.error(refuz);
}

module.exports = { genereaza, textAgent, textAgentPersonal, refuzPersonal, citesteDrepturi };
